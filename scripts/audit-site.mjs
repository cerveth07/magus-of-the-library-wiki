// Build first, then run against astro preview: npm run audit:site -- http://127.0.0.1:4321
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { thumbUrlFor } from './entry-thumbs.mjs';
import { SITE } from '../src/config/site.mjs';
import { getCatalogRedirects } from '../src/lib/wiki-index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = (await readdir(path.join(root, 'dist'), { recursive: true, withFileTypes: true }))
  .filter(e => e.isFile()).map(e => path.relative(path.join(root, 'dist'), path.join(e.parentPath, e.name)).split(path.sep).join('/'));
const routes = files.filter(f => f.endsWith('.html')).map(f => '/' + f.replace(/(^|\/)index\.html$/, '$1')).sort();
assert(routes.includes('/') && routes.includes('/research/'), 'Build the site before running the audit');
const assets = new Set(files.map(f => '/' + f));
const address = process.argv.slice(2).find(a => !a.startsWith('--'));
const base = new URL(address || 'http://127.0.0.1:4321').origin;
const widths = [1440, 1024, 390];
const reportPath = process.env.AUDIT_REPORT || path.join(tmpdir(), 'magus-site-audit.json');
const report = { origin: base, pages: routes.length, viewports: widths, visited: 0, layouts: 0, contrastChecks: 0,
  problems: [], contrastManual: {}, paintedContrast: [], external: {}, flows: [] };
const fail = (page, check, detail) => {
  if (report.problems.length < 10) console.warn(page, check, detail);
  report.problems.push({ page, check, detail });
};
const ext = new Set(), ids = new Map(), links = new Map();
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' });
const paths = new Set(routes);
const catalogRedirects = getCatalogRedirects();
const auditRoutes = routes.filter(r => !Object.hasOwn(catalogRedirects, r)
  && (!process.env.AUDIT_MATCH || new RegExp(process.env.AUDIT_MATCH).test(r)));
assert(auditRoutes.length, 'No matching built pages');
const sections = new Map();

async function inspect(page, route) {
  const response = await page.goto(base + route, { waitUntil: 'load' });
  assert(response.ok() || (route === '/404.html' && response.status() === 404), 'HTTP ' + response.status());
  await page.evaluate(async () => {
    for (const image of document.images) {
      image.loading = 'eager';
      if (!image.hasAttribute('src') && image.dataset.deferredSrc) image.src = image.dataset.deferredSrc;
    }
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
    await document.fonts.ready;
  });
  const info = await page.evaluate(() => ({
    title: document.querySelector('h1')?.textContent.trim(), main: document.querySelector('main')?.innerText.trim().length,
    ids: [...document.querySelectorAll('[id]')].map(n => n.id),
    hrefs: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
    images: [...document.images].filter(i => !i.naturalWidth).map(i => i.currentSrc || i.src),
    overlay: !!document.querySelector('vite-error-overlay, astro-error-overlay'),
  }));
  assert(info.title && info.main && !info.overlay, 'missing title, empty main or framework error overlay');
  if (route.startsWith('/characters/')) {
    assert.equal(await page.locator('.ecard[data-section="characters"] .mono__art, .infobox__mono .mono__art').count(), 0,
      'character placeholders must not reuse section artwork');
    if (route !== '/characters/') {
      const head = page.locator('.entry-head');
      const portrait = await page.locator('.entry-grid__side .infobox__figure').evaluate(figure => figure.querySelector('img')?.getAttribute('src'));
      const images = await head.locator('img').evaluateAll(els => els.map(el => el.getAttribute('src')));
      assert.deepEqual(images, portrait ? [thumbUrlFor(portrait)] : [], 'only the existing character portrait belongs in the heading');
      assert.equal(await head.locator('.crumbs a[href="/characters/"]').count(), 1, 'missing character directory link');
      assert.equal(await head.locator('.emblem, .entry-head__sec-pill').count(), 0, 'do not repeat the section label or add a personal emblem');
    }
  }
  ids.set(route, new Set(info.ids));
  links.set(route, info.hrefs);
  if (route.startsWith('/research/') && route !== '/research/' && route !== '/research/mysteries/') sections.set(route, info.title);
  for (const img of info.images) fail(route, 'image', img);
  for (const theme of ['light', 'dark']) {
    if (await page.locator('html').getAttribute('data-theme') !== theme) {
      await page.locator('[data-theme-toggle]').click();
      await page.waitForFunction(t => document.documentElement.dataset.theme === t, theme);
    }
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const size = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      }));
      if (size.content > size.viewport + 1) fail(route, 'horizontal overflow', { theme, width, ...size });
      report.layouts++;
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axePath });
      const results = await page.evaluate(async () => {
        const { violations, incomplete } = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          resultTypes: ['violations', 'incomplete'],
        });
        return {
          violations: violations.flatMap(r => r.nodes.map(n => [r.id, n.target.join(' '), n.any[0]?.data ?? n.failureSummary])),
          manual: incomplete.filter(r => r.id === 'color-contrast').flatMap(r => r.nodes.map(n => n.target.join(' '))),
        };
      });
      for (const v of results.violations) fail(route, v[0] === 'color-contrast' ? 'contrast' : 'a11y:' + v[0], { theme, width, target: v[1], detail: v[2] });
      if (results.manual.length) report.contrastManual[route + ' ' + theme + ' ' + width] = results.manual;
      report.contrastChecks++;
    }
  }
}

async function worker(queue) {
  const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light', viewport: { width: 1440, height: 900 } });
  let route;
  page.on('pageerror', e => fail(route, 'pageerror', e.message));
  page.on('console', m => { if (m.type() === 'error') fail(route, 'console', m.text()); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base + '/') && !r.url().endsWith('/404.html')) fail(route, 'resource', [r.status(), r.url()]); });
  try {
    while ((route = queue.shift()) !== undefined) {
      try { await inspect(page, route); } catch (e) { fail(route, 'browser', e.message); }
      if (++report.visited % 25 === 0) console.log('Pages checked:', report.visited, '/', auditRoutes.length);
    }
  } finally { await page.close(); }
}

async function checkLinks() {
  for (const [route, hrefs] of links) for (const href of new Set(hrefs)) {
    const u = new URL(href, base + route);
    if (!['https:', 'http:'].includes(u.protocol)) continue;
    if (u.origin !== base) { ext.add(u.href); continue; }
    const raw = decodeURIComponent(u.pathname);
    const target = paths.has(raw + '/') ? raw + '/' : raw;
    if (!paths.has(target) && !assets.has(raw)) { fail(route, 'missing link', href); continue; }
    if (u.hash.length > 1 && ids.has(target) && !ids.get(target).has(decodeURIComponent(u.hash.slice(1)))) fail(route, 'missing anchor', href);
  }
  for (const href of ext) {
    const u = new URL(href);
    if (href === SITE.repo.url || href.startsWith(SITE.repo.url + '/')) {
      const relative = decodeURIComponent(u.pathname.slice(new URL(SITE.repo.url).pathname.length));
      const source = relative.match(/^\/(?:blob|tree|edit|commits)\/[^/]+\/(.+)$/)?.[1];
      const template = u.searchParams.get('template');
      if (source && !existsSync(path.resolve(root, source))) fail(href, 'GitHub file', source);
      if (template && !existsSync(path.join(root, '.github/ISSUE_TEMPLATE', template))) fail(href, 'GitHub form', template);
      report.external[href] = 'repository link (local target)';
      continue;
    }
    report.external[href] = 'not probed';
  }
  if (!process.argv.includes('--external')) return;
  const queue = [...ext].filter(h => report.external[h] === 'not probed');
  async function probe() {
    while (queue.length) {
      const href = queue.shift();
      try {
        const r = await fetch(href, { signal: AbortSignal.timeout(15000) });
        await r.body?.cancel();
        report.external[href] = r.status;
        if (r.status === 404 || r.status === 410) fail(href, 'external HTTP', r.status);
      } catch (e) { report.external[href] = e.cause?.code || e.message; }
    }
  }
  await Promise.all(Array.from({ length: 5 }, probe));
}

async function navigationMotion() {
  const page = await browser.newPage({ reducedMotion: 'no-preference', viewport: { width: 844, height: 390 } });
  page.on('pageerror', e => fail(page.url(), 'navigation', e.message));
  try {
    await page.goto(base + '/');
    await page.locator('[data-stage-search] input').fill('西奥');
    await page.locator('[data-stage-search] button').click();
    await page.locator('[data-sq-results] a[href="/characters/shio-fumis/"]').first().click();
    await page.waitForURL(base + '/characters/shio-fumis/');
    await page.locator('.entry-head a[href="/"]').click();
    await page.waitForURL(base + '/');
    await page.locator('[data-stage-search]').waitFor();
    report.flows.push('home to search, entry and back with motion enabled');

    await page.setViewportSize({ width: 1440, height: 900 });
    const books = page.locator('.spine[data-volume="books"]');
    await books.hover();
    await page.locator('[data-shelf-desk][data-section="books"]').waitFor();
    await page.locator('[data-bookshelf].is-leafing').waitFor({ timeout: 3000 });
    for (const target of [books, page.locator('[data-desk-thumb-link]')]) {
      assert.notEqual(await target.evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-bookshelf].is-leafing').waitFor({ state: 'detached' });
    await page.locator('.spine[data-volume="magic"]').hover();
    await page.locator('[data-shelf-desk][data-section="magic"]').waitFor();
    assert.equal(await page.locator('[data-desk-thumb-link]').evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
    report.flows.push('shelf preview and gilt, live reduced motion switch keeps selection active');
  } finally { await page.close(); }
}

async function readingFlows() {
  const context = await browser.newContext({ reducedMotion: 'reduce', hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => fail(page.url(), 'pageerror', e.message));
  try {
    await page.goto(base + '/');
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 740], [768, 1024], [1366, 768], [1440, 821], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const rects = await page.locator('[data-stage-search] button, .spine__title').evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().toJSON()));
      assert.equal(rects.length, 9);
      assert(rects.every(r => r.width && r.left >= 0 && r.right <= width), 'clipped search or book at ' + width);
      if (width >= 1366) assert(rects.every(r => r.top < height), 'books below fold at ' + height);
    }
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.locator('[data-volume="characters"]').tap();
    await page.waitForURL(base + '/characters/');
    report.flows.push('small-screen search, tablet bookshelf and laptop first view');

    await page.setViewportSize({ width: 390, height: 844 });
    for (const view of ['cards', 'roster']) {
      await page.locator(`[data-view-toggle="${view}"]`).tap();
      await page.locator(`#character-directory[data-roster-view="${view}"]`).waitFor();
      assert(await page.locator('.lib-plate .ecard__fig').first().isVisible());
    }
    report.flows.push('mobile character cards and roster round trip');

    const filter = page.locator('[data-filter-input]');
    await filter.fill('西奥弗密斯');
    const hit = page.locator('[data-filter-item] a[href="/characters/shio-fumis/"]:visible').first();
    await hit.waitFor();
    await filter.fill('无此词条 & ?');
    assert.equal(new URL(await page.locator('[data-filter-search]').evaluate(a => a.href)).searchParams.get('q'), '无此词条 & ?');
    await page.locator('[data-filter-clear]').click();
    assert.equal(await filter.inputValue(), '');
    assert(await filter.evaluate(el => document.activeElement === el));
    await filter.fill('西奥·弗密斯');
    await hit.click();
    report.flows.push('catalogue spelling variants, no-match search and filter reset');

    const toc = page.locator('[data-toc-fold]');
    for (const width of [390, 1024]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 1500));
      const header = await page.locator('[data-header]').boundingBox();
      const summary = toc.locator('summary');
      const bar = await summary.boundingBox();
      assert(Math.abs(bar.y - header.y - header.height) <= 3, 'TOC must remain below header at ' + width);
      await summary.click();
      await summary.press('Escape');
      assert(!await toc.evaluate(el => el.open));
      await summary.click();
      const link = toc.locator('a').nth(width === 390 ? 1 : 2);
      const heading = await link.getAttribute('data-toc-link');
      await link.click();
      await page.waitForFunction(id => decodeURIComponent(location.hash.slice(1)) === id, heading);
      const y = await page.evaluate(id => document.getElementById(id).getBoundingClientRect().top, heading);
      assert(y >= bar.y + bar.height && y < 844, 'anchor underneath TOC at ' + width);
      assert(!await toc.evaluate(el => el.open));
    }
    report.flows.push('phone and tablet sticky TOC, Escape and section navigation');

    const other = await context.newPage();
    await other.goto(base + '/');
    await other.locator('[data-progress-toggle]').click();
    await other.locator('[data-progress-all]').click();
    await page.locator('[data-progress-toggle].has-progress').waitFor();
    assert.equal(await page.locator('[data-spoiler]:not(.is-revealed)').count(), 0);
    await other.locator('[data-progress-toggle]').click();
    await other.locator('[data-progress-clear]').click();
    await page.locator('[data-progress-toggle].has-progress').waitFor({ state: 'detached' });
    assert(await page.locator('[data-spoiler]:not(.is-revealed)').count() > 0);
    report.flows.push('reading progress and reset across tabs');
    await page.setViewportSize({ width: 390, height: 844 });
    const note = page.locator('.prose .chapter-notes').first().getByRole('link', { name: '原作第14话' });
    assert.equal(await note.innerText(), '第14话');
    await note.tap();
    await page.waitForURL(base + '/volumes/#ch-14');
    assert(await page.locator('#ch-14').isVisible());
    report.flows.push('touch chapter label and direct lookup');

    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(base + '/characters/komako-kaurike/');
    await page.evaluate(() => document.fonts.ready);
    const portrait = await page.locator('.entry-head__portrait').boundingBox();
    const title = await page.locator('.entry-head__title').boundingBox();
    assert(portrait && title && portrait.x + portrait.width <= title.x, 'portrait overlaps the character name');
    await page.goto(base + '/atlas/');
    for (const target of ['/chronicle/', '/atlas/']) {
      await page.evaluate(() => document.fonts.ready);
      const link = page.locator('.phero__leaf');
      const tab = await link.boundingBox();
      assert(tab.y + tab.height <= (await page.locator('.phero__latin').boundingBox()).y);
      await link.tap();
      await page.waitForURL(base + target);
    }
    report.flows.push('narrow portrait clear of name, spread titles clear of bookmarks, two-way touch navigation');
  } finally { await context.close(); }
}

async function userFlows() {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', e => fail(page.url(), 'pageerror', e.message));
  page.on('console', m => { if (m.type() === 'error') fail(page.url(), 'console', m.text()); });
  try {
    await page.goto(base + '/');
    const recent = page.locator('.recent-list a');
    assert.equal(await recent.count(), 6);
    const gap = await page.locator('.desk-recent').evaluate(el =>
      el.getBoundingClientRect().top - document.querySelector('.featured').getBoundingClientRect().bottom);
    assert(gap > 0 && gap < 64, 'recent entries should directly follow the featured entry');
    const detail = await recent.first().getAttribute('href');
    await recent.first().click();
    await page.waitForURL(base + detail);
    await page.goto(base + '/');
    report.flows.push('featured entry, recent list spacing and navigation');

    const bays = await page.locator('.bookshelf__bay').evaluateAll(nodes => nodes.map(bay =>
      [...bay.querySelectorAll('[data-volume]')].map(spine => spine.dataset.volume)));
    assert.deepEqual(bays, [['places', 'culture'], ['characters', 'society', 'books', 'history'], ['magic', 'creatures']]);
    assert.equal(await page.locator('[data-bookshelf] .spine.is-active').getAttribute('data-volume'), 'characters');
    await page.locator('[data-volume="society"]').focus();
    await page.locator('[data-desk-all][href="/society/"]').waitFor();
    await page.locator('[data-desk-all]').click();
    await page.waitForURL(base + '/society/');
    assert.equal(await page.locator('h1').textContent(), '社会志');
    const craft = page.locator('[id="制书与修复"]');
    await craft.getByRole('link', { name: /木版印刷/ }).click();
    await page.waitForURL(base + '/society/woodblock-printing/');
    report.flows.push('eight spines in three bays, keyboard selection and book craft');

    await page.goto(base + '/atlas/');
    await page.locator('[data-zoom-overview]').click();
    await page.locator('[data-zoom-overview][aria-pressed="true"]').waitFor();
    await page.locator('[data-zoom-reset]').click();
    await page.locator('[data-zoom-reset][aria-pressed="true"]').waitFor();
    const hero = page.locator('.phero');
    const height = await hero.evaluate(el => el.offsetHeight);
    await hero.getByRole('link', { name: '大陆年表' }).press('Enter');
    await page.waitForURL(base + '/chronicle/');
    assert.equal(await hero.evaluate(el => el.offsetHeight), height);
    const era = page.locator('.era-nav a').last();
    await era.click();
    await page.waitForURL(base + '/chronicle/' + await era.getAttribute('href'));
    await hero.getByRole('link', { name: '舆图' }).click();
    await page.waitForURL(base + '/atlas/');
    report.flows.push('matching atlas and chronicle headings, return link, map framing and era navigation');

    const bookmark = '?from=bookmark#' + encodeURIComponent('十二室');
    await page.goto(base + '/organizations/central-library/' + bookmark, { waitUntil: 'commit' });
    await page.waitForURL(base + '/society/central-library/' + bookmark);
    assert(await page.evaluate(() => !!document.getElementById(decodeURIComponent(location.hash.slice(1)))));
    const query = '?' + new URLSearchParams({ q: 'シオ' });
    for (const route of ['/catalog-index/', '/glossary/']) {
      await page.goto(base + route + query, { waitUntil: 'commit' });
      await page.waitForURL(base + '/search/' + query);
      await page.locator('[data-sq-results] a[href="/characters/shio-fumis/"]').first().waitFor();
      assert.equal(await page.locator('a[href="/catalog-index/"]').count(), 0);
    }
    report.flows.push('legacy catalogues reach search and legacy entry keeps its query and heading');

    await page.goto(base + '/research/');
    assert.equal(await page.locator('h1').innerText(), '馆外拾遗');
    assert.deepEqual(await page.locator('.research section h2').allTextContents(), ['作者档案', '剧情疑点', '访谈考据', '同人馆']);
    await page.getByRole('link', { name: '同人馆', exact: true }).click();
    await page.waitForURL(base + '/research/#fanworks');
    const player = page.locator('#fanworks iframe');
    assert.equal(await player.getAttribute('src'), null);
    await page.route('https://player.bilibili.com/**', route => route.fulfill({ contentType: 'text/html', body: '<video></video>' }), { times: 1 });
    await page.locator('#fanworks .film__poster').press('Enter');
    await player.waitFor({ state: 'visible' });
    assert.equal(new URL(await player.getAttribute('src')).searchParams.get('bvid'), 'BV1LSUYzZEsg');
    report.flows.push('fan gallery anchor and keyboard activation of on-demand player');
    const firstMystery = page.locator('#plot-mysteries li a').first();
    const deepLink = await firstMystery.getAttribute('href');
    await firstMystery.click();
    assert.equal(new URL(page.url()).pathname, '/research/mysteries/');
    assert(await page.evaluate(() => !!document.getElementById(decodeURIComponent(location.hash.slice(1)))));
    await page.goto(base + deepLink.replace('/research/mysteries/', '/mysteries/'));
    await page.waitForURL(base + deepLink);
    await page.getByRole('link', { name: '返回馆外拾遗' }).click();
    await page.waitForURL(base + '/research/#plot-mysteries');
    report.flows.push('research mysteries section and legacy deep link');
    await page.goto(base + '/characters/shio-fumis/');
    const notes = page.locator('.prose .chapter-notes').first().getByRole('link');
    assert.deepEqual(await notes.allInnerTexts(), ['1', '3', '4', '14']);
    const note = notes.last();
    await note.focus();
    assert.match(await note.evaluate(a => getComputedStyle(a, '::after').content), /原作第14话/);
    await note.press('Enter');
    await page.waitForURL(base + '/volumes/#ch-14');
    report.flows.push('grouped chapter notes, keyboard label and navigation');

    await page.goto(base + '/characters/shio-fumis/');
    const pair = page.locator('.prose .spoiler:has(+ .spoiler)').first();
    const next = page.locator('.prose .spoiler + .spoiler').first();
    assert.equal(await pair.evaluate(el => getComputedStyle(el.nextElementSibling).marginTop), '0px');
    await pair.locator('> .spoiler__veil').click();
    assert(await pair.locator('> .spoiler__body').isVisible());
    assert(await next.locator('> .spoiler__veil').isVisible());
    assert(!await next.locator('> .spoiler__body').isVisible());
    report.flows.push('adjacent spoiler notices reveal independently');

    for (const route of ['/research/mysteries/', '/characters/shio-fumis/', '/research/bnf-reviews-of-shio/']) {
      await page.goto(base + route);
      for (const level of [0, 3, 8, 12, 19, 29, 'all', 0]) {
        await page.locator('[data-progress-toggle]').click();
        if (level === 'all') await page.locator('[data-progress-all]').click();
        else {
          await page.locator('[data-progress-form] input').fill(String(level));
          await page.locator('[data-progress-form] button').click();
        }
        const states = await page.locator('[data-spoiler][data-ch]').evaluateAll(nodes => nodes.map(n =>
          [Number(n.dataset.ch), !!n.querySelector('.spoiler__body')?.getClientRects().length,
            n.querySelector('.spoiler__veil')?.getAttribute('aria-expanded'), !!n.getClientRects().length]));
        assert(states.length > 0, 'no spoiler blocks at ' + route);
        for (const [ch, visible, expanded, onScreen] of states) {
          const expected = level === 'all' || ch <= level;
          assert((!onScreen || visible === expected) && expanded === String(expected), route + ' progress ' + level + ' chapter ' + ch);
        }
      }
      const veil = await page.locator('[data-spoiler]:not(.is-revealed) > .spoiler__veil:visible').first().elementHandle();
      await veil.click();
      assert(await veil.evaluate(button => button.getAttribute('aria-expanded') === 'true'
        && button.parentElement.querySelector('.spoiler__body')?.getClientRects().length > 0));
      await page.locator('[data-progress-toggle]').click();
      await page.locator('[data-progress-clear]').click();
      assert.equal(await veil.getAttribute('aria-expanded'), 'false', 'manual reveal still visible after reset on ' + route);
      report.flows.push('read progress + individual reveal and reset ' + route);
    }
    await page.goto(base + '/volumes/');
    for (const no of [1, 4, 6]) {
      const anchor = page.locator('#vol-' + no + ' .vol__chapters a').first();
      await anchor.click();
      assert(await page.evaluate(() => !!document.getElementById(decodeURIComponent(location.hash.slice(1)))));
      await page.goBack();
    }
    report.flows.push('volume chapter links');
    const staticPage = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      await staticPage.goto(base + '/volumes/');
      const lookup = staticPage.locator('#volume-index');
      const books = lookup.locator('summary', { hasText: '按卷查找' });
      const chapters = lookup.locator('summary', { hasText: '按话查找' });
      await books.click();
      const lastBook = lookup.locator('a[href^="#vol-"]').last();
      const lastTarget = await lastBook.getAttribute('href');
      await lastBook.click();
      assert.equal(new URL(staticPage.url()).hash, lastTarget);
      await staticPage.locator('a[href="#volume-index"]').first().click();
      await chapters.click();
      assert(await lastBook.isHidden(), 'opening the chapter index should close the volume index');
      await lookup.locator('a[href="#ch-12"]').click();
      const volume = staticPage.locator('.ch:target .ch__vol');
      const target = await volume.getAttribute('href');
      await volume.click();
      assert.equal(new URL(staticPage.url()).hash, target);
      report.flows.push('mobile volume and chapter lookup, switching and return without JavaScript');
      await staticPage.goto(base + '/volumes/?from=bookmark#ch-53.1');
      assert(await staticPage.locator('#ch-53 > #ch-53\\.1:target').evaluate(anchor => {
        const bounds = anchor.parentElement.getBoundingClientRect();
        return bounds.top >= 0 && bounds.top < innerHeight;
      }));
    } finally { await staticPage.close(); }
    report.flows.push('legacy chapter bookmark without JavaScript');
    await page.goto(base + '/research/bnf-reviews-of-shio/');
    const articleFeedback = page.getByRole('main').getByRole('link', { name: '提交勘误 / 反馈', exact: true });
    const feedback = new URL(await articleFeedback.getAttribute('href'));
    assert.equal(feedback.searchParams.get('template'), 'correction.yml');
    assert.equal(feedback.searchParams.get('page'), await page.locator('h1').innerText());
    assert.equal(new URL(feedback.searchParams.get('page_url')).pathname, '/research/bnf-reviews-of-shio/');
    report.flows.push('article correction form parameters');
    for (const [route, title] of [...sections, ['/research/mysteries/', '剧情疑点']]) {
      await page.goto(base + '/search/?q=' + encodeURIComponent(title));
      await page.locator('[data-sq-results] a[href="' + route + '"]').first().waitFor({ timeout: 12000 });
    }
    report.flows.push('site search: ' + (sections.size + 1) + ' results');
    // Test the generated full-text index separately from the title autocomplete dataset.
    const hits = await page.evaluate(async () => {
      const pf = await import('/pagefind/pagefind.js');
      async function urls(query, category) {
        const response = await pf.search(query, { filters: { 分类: category } });
        return Promise.all(response.results.map(async h => (await h.data()).url));
      }
      return {
        articles: await urls(null, '访谈考据'),
        mysteries: await urls('剧情疑点', '剧情疑点'),
        context: await urls('巴别塔', '访谈考据'),
        protected: await urls('声望极高的选拔', '访谈考据'),
      };
    });
    assert([...sections.keys()].every(r => hits.articles.includes(r)), 'missing Pagefind article');
    assert(hits.mysteries.includes('/research/mysteries/'), 'missing Pagefind mysteries');
    assert(hits.context.includes('/research/bnf-reviews-of-shio/'), 'ordinary context excluded from Pagefind');
    assert(!hits.protected.includes('/research/bnf-reviews-of-shio/'), 'spoiler indexed');
    report.flows.push('Pagefind category filters and spoiler exclusion');

    await page.goto(base + '/search/?q=' + encodeURIComponent('大三幻'));
    const fullHits = page.locator('[data-sq-results] .search-result:not(.is-direct)');
    await fullHits.first().waitFor();
    assert(await fullHits.evaluateAll(async nodes => {
      const rows = await (await fetch('/search-index.json')).json();
      const publicSummaries = new Map(rows.map(row => [row.u, row.m]));
      return nodes.every(node => (node.querySelector('.search-result__excerpt')?.textContent ?? '')
        === (publicSummaries.get(node.dataset.url) ?? ''));
    }), 'full-text results must show the public summary');
    await page.locator('[data-sq-input]').fill('');
    assert(!new URL(page.url()).searchParams.has('q'));
    assert.equal(await page.locator('[data-sq-results] li').count(), 0);
    await page.goBack();
    await fullHits.first().waitFor();
    report.flows.push('search clear and browser history');
    const opener = page.locator('[data-search-open]');
    await opener.click();
    const search = page.getByRole('combobox', { name: '检索关键词' });
    await search.fill('大三幻');
    const options = page.getByRole('listbox').getByRole('option');
    await options.first().waitFor();
    await search.press('ArrowDown');
    assert.equal(await search.getAttribute('aria-activedescendant'), await options.first().getAttribute('id'));
    assert.equal(await options.first().getAttribute('aria-selected'), 'true');
    await search.press('Escape');
    assert(await opener.evaluate(button => button === document.activeElement));
    await opener.click();
    await search.fill('シオ');
    await search.press('Enter');
    await page.waitForURL(base + '/characters/shio-fumis/');
    report.flows.push('public search summaries, keyboard options and Enter before results');

    await page.goto(base + '/rss.xml');
    const feed = await page.evaluate(async () => {
      const doc = new DOMParser().parseFromString(await (await fetch('/rss.xml')).text(), 'application/xml');
      return Array.from(doc.querySelectorAll('rss channel item'), i => new URL(i.querySelector('link').textContent).pathname);
    });
    assert([...sections.keys()].every(r => feed.includes(r)) && feed.some(r => r.startsWith('/characters/')));
    assert.equal(new Set(feed).size, feed.length);
    report.flows.push('RSS: ' + feed.length + ' unique items');
  } finally { await page.close(); }
}

// Axe cannot infer contrast over artwork. Sample the actual painted backgrounds of
// representative text using the same Chromium renderer at each supported width.
async function checkPaintedText() {
  const characters = ['shio-fumis', 'sedona-blue', 'shios-sister', 'ouga', 'aya-guenjiao', 'komako-kaurike', 'fumis-teacher']
    .map(id => `/characters/${id}/`);
  const spreadText = ['.phero__title', '.phero__latin', '.phero__desc', '.phero__leaf'];
  const samples = {
    '/volumes/': ['.vol__title', '.vol__dates', '.vol__kicker', '.vol__chapters a', '.vol-index__books small'],
    '/research/bnf-reviews-of-shio/': ['.metadata span', '.prose p', '.entry-sources summary', '.reading__feedback a'],
    '/research/mysteries/': ['h1', '.inquiry__summary'],
    '/': ['.stage__title', '.stage__motto', '.stage__quick a', '.site-footer__h'],
    '/characters/': ['.shelf-head__desc'],
    ...Object.fromEntries(characters.map(route => [route, [
      '.entry-head__title', '.crumbs a[href="/characters/"]', '.entry-head__meta-line [lang="ja"]', '.entry-head__meta-line .latin', '.entry-head__jump',
    ]])),
    '/atlas/': spreadText,
    '/chronicle/': spreadText,
  };
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme: theme, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    try {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const [route, selectors] of Object.entries(samples)) {
          await page.goto(base + route);
          await page.evaluate(() => document.fonts.ready);
          for (const selector of selectors) {
            if (selector === '.vol-index__books small') {
              await page.locator('#volume-index summary', { hasText: '按卷查找' }).click();
              await page.evaluate(() => document.fonts.ready);
            }
            const loc = page.locator(selector);
            const elements = ['.vol__dates', '.vol__kicker', '.vol-index__books small', '.stage__quick a'].includes(selector)
              ? await loc.all()
              : [loc.first()];
            for (const element of elements) {
              if (!await element.isVisible()) continue;
              const sample = await element.evaluate(el => {
                el.scrollIntoView({ block: 'center', behavior: 'instant' });
                const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                let node = walker.nextNode();
                while (node && !node.textContent.trim()) node = walker.nextNode();
                if (!node) return null;
                const range = document.createRange();
                range.selectNodeContents(node);
                const rect = range.getClientRects()[0];
                if (!rect) return null;
                const x = Math.max(0, Math.ceil(rect.x)), y = Math.max(0, Math.ceil(rect.y));
                const w = Math.min(innerWidth, Math.floor(rect.right)) - x;
                const h = Math.min(innerHeight, Math.floor(rect.bottom)) - y;
                if (w < 2 || h < 2) return null;
                const style = getComputedStyle(node.parentElement);
                const ctx = document.createElement('canvas').getContext('2d');
                ctx.fillStyle = style.color;
                ctx.fillRect(0, 0, 1, 1);
                const size = parseFloat(style.fontSize);
                const large = size >= 24 || (size >= 18.66 && parseInt(style.fontWeight) >= 700);
                return { clip: { x, y, width: w, height: h }, fg: [...ctx.getImageData(0, 0, 1, 1).data], limit: large ? 3 : 4.5 };
              });
              if (!sample) continue;
              const pixels = await page.screenshot({ clip: sample.clip,
                style: '* { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }' });
              const ratio = await page.evaluate(async ({ data, fg }) => {
                const img = new Image();
                img.src = 'data:image/png;base64,' + data;
                await img.decode();
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0);
                function luminance(rgb) {
                  return rgb.slice(0, 3).reduce((sum, value, i) => {
                    const v = value / 255;
                    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
                  }, 0);
                }
                const ratios = [];
                for (let i = 1; i <= 9; i++) {
                  const bg = [...ctx.getImageData(Math.floor(img.width * i / 10), Math.floor(img.height / 2), 1, 1).data];
                  const ink = fg.map((c, j) => (c * fg[3] + bg[j] * (255 - fg[3])) / 255);
                  const a = luminance(bg), b = luminance(ink);
                  ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
                }
                return Math.min(...ratios);
              }, { data: pixels.toString('base64'), fg: sample.fg });
              report.paintedContrast.push({ route, selector, width, theme, ratio, limit: sample.limit });
              if (ratio < sample.limit) fail(route, 'painted contrast', { selector, width, theme, ratio, required: sample.limit });
            }
          }
        }
      }
    } finally { await page.close(); }
  }
}

try {
  const queue = [...auditRoutes];
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, () => worker(queue)));
  await checkLinks();
  await navigationMotion();
  await readingFlows();
  await userFlows();
  await checkPaintedText();
} catch (e) { fail('site', 'flow', e.stack); }
finally {
  await browser.close();
  await writeFile(reportPath, JSON.stringify(report, null, 2));
}
console.log(report.visited, 'pages;', report.layouts, 'layouts;', report.contrastChecks, 'contrast scans;', report.problems.length, 'findings.', reportPath);
if (report.problems.length) process.exitCode = 1;
