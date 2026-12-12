/**
 * 维基链接索引（构建期）。
 *
 * 扫描 src/content/<分类>/ 下所有 .md / .mdx 文件的 frontmatter，
 * 把 标题 / 别名 / 他译 / 原名 / 各版本译名 / 文件 id 映射到条目 URL。
 *
 * 构建重定向、页面链接与内容体检共用同一份索引。
 *
 * 纯 JS 实现，不依赖 Astro 运行时。
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { CONTENT_COLLECTIONS, LEGACY_CATALOGS, getCatalogPlacement } from '../config/sections.mjs';
import { normalizeName } from './wiki-name.mjs';

/**
 * 项目根目录：由 astro.config.mjs 写入 MAGUS_ROOT；脚本直接运行时退回当前目录。
 * 必须在调用时读取（ES import 会先于配置文件中的赋值执行）。
 */
const projectRoot = () => process.env.MAGUS_ROOT || process.cwd();
const EXT = /\.(md|mdx)$/i;
// Astro 配置与 Vite 渲染模块可能各自加载此文件；共享缓存以便开发服务器在编辑后失效。
const cacheKey = Symbol.for('magus.wiki-index');

export const WIKI_REFERENCE_FIELDS = [
  'related', 'peoples', 'affiliation', 'assignment', 'abilities', 'region', 'leader', 'parent', 'seat',
  'members', 'users', 'author', 'heldBy', 'places', 'participants', 'habitat', 'location', 'owner',
];

/**
 * @typedef {{
 *   collection: import('../config/sections.mjs').WikiCollection,
 *   section: import('../config/sections.mjs').Section['key'],
 *   id: string,
 *   title: string,
 *   url: string,
 *   names: string[],
 *   searchNames: string[],
 *   summary?: string,
 *   data: Record<string, unknown>,
 *   body: string,
 *   file: string,
 * }} IndexEntry
 */

/** 与 content.config.ts 中 glob loader 的 generateId 保持一致 */
export function idFromPath(rel) {
  return rel.replace(/\\/g, '/').replace(EXT, '');
}

export function entryUrl(section, id) {
  return `/${section}/${id.split('/').map(encodeURIComponent).join('/')}/`;
}

/** @returns {Generator<string>} */
export function* wikiDocumentPaths(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.name.startsWith('_') || item.name.startsWith('.')) continue;
    const file = path.join(dir, item.name);
    if (item.isDirectory()) yield* wikiDocumentPaths(file);
    else if (EXT.test(item.name)) yield file;
  }
}

export function readWikiDocument(file) {
  const src = fs.readFileSync(file, 'utf8');
  const match = /^---\r?\n([\s\S]*?)^---[ \t]*(?=\r?$)/m.exec(src);
  if (match?.index !== 0) return { data: {}, body: src };
  try {
    return { data: YAML.parse(match[1]) ?? {}, body: src.slice(match[0].length) };
  } catch (cause) {
    throw new Error(`${file}：frontmatter 不是合法的 YAML`, { cause });
  }
}

/** @param {import('vite').ViteDevServer['watcher']} watcher */
export function watchWikiIndex(watcher) {
  const contentRoot = path.resolve(projectRoot(), 'src/content') + path.sep;
  watcher.on('all', (event, file) => {
    if (path.resolve(file).startsWith(contentRoot) && (EXT.test(file) || event === 'unlinkDir')) {
      delete globalThis[cacheKey];
    }
  });
}

/** @returns {ReturnType<typeof buildWikiIndex>} */
export function getWikiIndex() {
  const root = projectRoot();
  const cached = globalThis[cacheKey];
  if (cached?.root === root) return cached.value;

  const value = buildWikiIndex(root);
  globalThis[cacheKey] = { root, value };
  return value;
}

function buildWikiIndex(root) {
  /** @type {IndexEntry[]} */
  const entries = [];
  /** @type {Array<{ entry: IndexEntry, destination: string }>} */
  const mergedEntries = [];
  /** @type {Map<string, IndexEntry>} */
  const byName = new Map();
  const collisions = [];

  for (const collection of CONTENT_COLLECTIONS) {
    const dir = path.resolve(root, 'src/content', collection);
    if (!fs.existsSync(dir)) continue;
    for (const abs of wikiDocumentPaths(dir)) {
      const file = path.relative(root, abs).replaceAll(path.sep, '/');
      const id = idFromPath(path.relative(dir, abs));
      const { data, body } = readWikiDocument(abs);
      const { section } = getCatalogPlacement(collection, data.catalogGroup);
      const title = String(data.title ?? id);
      const searchNames = [
        title,
        data.original,
        data.romaji,
        ...(Array.isArray(data.aliases) ? data.aliases : []),
        ...(Array.isArray(data.otherTranslations) ? data.otherTranslations : []),
        ...(Array.isArray(data.translations) ? data.translations.map((t) => t?.name) : []),
      ].filter(Boolean).map(String);
      const entry = {
        collection, section: section.key, id, title, file, data, body, searchNames,
        url: entryUrl(section.key, id),
        names: [...searchNames, id, `${collection}/${id}`, `${section.key}/${id}`],
        summary: data.summary,
      };
      if (data.mergedInto) mergedEntries.push({ entry, destination: data.mergedInto });
      else entries.push(entry);
    }
  }

  // 先登记标题，再登记别名，保证“标题”优先于其他条目的“别名”
  for (const primary of [true, false]) {
    for (const e of entries) {
      const names = primary ? [e.title, `${e.collection}/${e.id}`, `${e.section}/${e.id}`] : e.names;
      for (const n of names) {
        const key = normalizeName(n);
        if (!key) continue;
        const prev = byName.get(key);
        if (!prev) byName.set(key, e);
        else if (prev !== e && primary) collisions.push({ name: n, a: prev, b: e });
      }
    }
  }

  const activeUrls = new Set(entries.flatMap((entry) => [entry.url, entryUrl(entry.collection, entry.id)]));
  /** @type {Record<string, string>} */
  const mergedRedirects = {};
  for (const { entry, destination } of mergedEntries) {
    const target = byName.get(normalizeName(destination));
    if (!target || `${target.collection}/${target.id}` !== destination) {
      throw new Error(`${entry.file}: mergedInto 必须指向仍独立收录的条目，找不到 ${destination}`);
    }
    for (const oldUrl of new Set([entry.url, entryUrl(entry.collection, entry.id)])) {
      if (activeUrls.has(oldUrl) || Object.hasOwn(mergedRedirects, oldUrl)) {
        throw new Error(`${entry.file}: 合并条目的旧地址冲突 ${oldUrl}`);
      }
      mergedRedirects[oldUrl] = target.url;
    }
    for (const name of entry.names) {
      const key = normalizeName(name);
      if (key && !byName.has(key)) byName.set(key, target);
    }
    target.searchNames.push(...entry.searchNames);
  }

  return { entries, byName, collisions, mergedRedirects };
}

/** @returns {Record<string, string>} */
export function getCatalogRedirects() {
  const { entries, mergedRedirects } = getWikiIndex();
  const redirects = { ...LEGACY_CATALOGS, ...mergedRedirects };
  for (const entry of entries) {
    const oldUrl = entryUrl(entry.collection, entry.id);
    if (oldUrl !== entry.url) redirects[oldUrl] = entry.url;
  }
  return redirects;
}

/**
 * 解析一个名称 → 条目（找不到返回 undefined）。
 * 支持 “分类/id”、标题、别名、原名、译名。
 * @param {string} name
 */
export function resolveName(name) {
  if (!name) return undefined;
  const { byName } = getWikiIndex();
  const key = normalizeName(name);
  return byName.get(key) ?? byName.get(key.replace(/(?<=族)\([^()]+\)$/u, ''));
}

/** [[目标#小节|显示文字]] */
export const WIKILINK_RE = /\[\[([^\[\]|#\n]+)(?:#([^\[\]|\n]+))?(?:\|([^\[\]\n]+))?\]\]/g;

/** 引见只收录出现在公开正文中的链接。 */
export function withoutSpoilers(markdown) {
  return markdown
    .replace(/^[ \t]*(:{3,})spoiler(?=[{\[ \t\r\n])[^\r\n]*\r?\n[\s\S]*?^[ \t]*\1:*[ \t]*(?=\r?$)/gm, '')
    .replace(/:spoiler\[(?:\[\[[^\r\n]*?\]\]|[^\]\r\n])*\](?:\{[^}\r\n]*\})?/g, '');
}

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * 把 remark 插件输出的占位链接（<a … data-wl="目标">）解析为真实链接。
 * 在页面渲染时调用，因此总是基于当前最新的条目集合。
 * @param {string} html
 */
export function resolveWikilinksInHtml(html) {
  return String(html).replace(/<a\b([^>]*\bdata-wl="[^"]*"[^>]*)>/g, (_, attrs) => {
    const target = decode(/\bdata-wl="([^"]*)"/.exec(attrs)?.[1] ?? '');
    const hash = decode(/\bdata-wl-hash="([^"]*)"/.exec(attrs)?.[1] ?? '');
    const hit = resolveName(target);
    if (!hit) {
      return `<a href="/contribute/?missing=${escAttr(encodeURIComponent(target))}" class="wikilink is-missing" rel="nofollow" title="${escAttr(`“${target}”尚未入藏，欢迎撰写`)}">`;
    }
    const href = hit.url + (hash ? `#${encodeURIComponent(hash.toLowerCase().replace(/\s+/g, '-'))}` : '');
    const summary = hit.summary ? ` title="${escAttr(hit.summary)}"` : '';
    return `<a href="${escAttr(href)}" class="wikilink" data-section="${hit.section}"${summary}>`;
  });
}

/** 从原始 Markdown 中提取所有维基链接目标（用于反向链接） */
export function extractWikilinks(markdown) {
  const out = [];
  for (const m of String(markdown).matchAll(WIKILINK_RE)) out.push(m[1].trim());
  return out;
}
