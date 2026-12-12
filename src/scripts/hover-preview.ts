/**
 * 维基链接悬浮预览卡（Wikilink Hover Card）。
 * 指针悬停或键盘聚焦馆藏链接时，显示公开摘要。
 */

import { escapeHtml } from '../lib/html';
import { loadEntryIndex, type EntryIndexRow } from './entry-index';

let byPath: Promise<Map<string, EntryIndexRow>> | undefined;
const previewLink = 'a.wikilink:not(.is-missing), a.wl, a[data-entry-preview]';
const tooltipId = 'wiki-link-preview';

interface Preview {
  link: HTMLAnchorElement;
  via: 'pointer' | 'focus';
  title?: string;
}

function normPath(url: string) {
  try {
    const p = new URL(url, location.origin).pathname;
    return p.endsWith('/') ? p : p + '/';
  } catch {
    return url;
  }
}

function loadByPath() {
  if (!byPath) {
    byPath = loadEntryIndex().then((rows) => {
      if (!rows.length) byPath = undefined;
      return new Map(rows.map((row) => [normPath(row.u), row]));
    });
  }
  return byPath;
}

export function initHoverPreviews() {
  let card: HTMLElement | null = null;
  let showTimer = 0;
  let hideTimer = 0;
  let active: Preview | undefined;

  function ensureCard() {
    if (!card) {
      card = document.createElement('div');
      card.id = tooltipId;
      card.className = 'wl-card paper-card paper-card--manuscript';
      card.setAttribute('role', 'tooltip');
      card.hidden = true;
      card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
      card.addEventListener('pointerleave', (event) => {
        if (active?.via !== 'pointer') return;
        if (!(event.relatedTarget instanceof Node) || !active.link.contains(event.relatedTarget)) scheduleHide();
      });
      document.body.appendChild(card);
    }
    return card;
  }

  function hideNow() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (active) {
      const { link, title } = active;
      if (title !== undefined) link.title = title;
      const description = link.getAttribute('aria-describedby')?.split(/\s+/).filter(id => id !== tooltipId).join(' ');
      if (description) link.setAttribute('aria-describedby', description);
      else link.removeAttribute('aria-describedby');
      active = undefined;
    }
    if (!card) return;
    card.classList.remove('is-open');
    card.hidden = true;
  }

  function scheduleHide() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hideNow, 180);
  }

  function positionCard(el: HTMLElement, rect: DOMRect) {
    const pad = 12;
    el.hidden = false;
    const cw = el.offsetWidth;
    const ch = el.offsetHeight;
    let left = rect.left + rect.width / 2 - cw / 2;
    left = Math.max(pad, Math.min(window.innerWidth - cw - pad, left));
    let top = rect.bottom + 10;
    if (top + ch > window.innerHeight - pad && rect.top - ch - 10 > pad) {
      top = rect.top - ch - 10;
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  async function openFor(preview: Preview) {
    const { link } = preview;
    const path = normPath(link.href);
    if (path === normPath(location.href)) return;
    const map = await loadByPath();
    if (active !== preview || !link.matches(preview.via === 'focus' ? ':focus-visible' : ':hover')) return;
    const row = map.get(path);
    if (!row) return;

    const el = ensureCard();
    // 暂时移除原生 title，避免与预览卡重叠
    if (link.title) {
      preview.title = link.title;
      link.removeAttribute('title');
    }

    el.dataset.section = row.k ?? '';

    el.innerHTML = `
      <span class="folio-corners" aria-hidden="true"></span>
      <div class="wl-card__section catalog-section">
        <span class="catalog-dot" aria-hidden="true"></span>${escapeHtml(row.s)}
      </div>
      <div class="catalog-name">
        <p class="catalog-title">${escapeHtml(row.t)}</p>
        ${row.o ? `<p class="catalog-original" lang="ja">${escapeHtml(row.o)}</p>` : ''}
      </div>
      ${row.m ? `<span class="durak" aria-hidden="true"></span><p class="catalog-summary">${escapeHtml(row.m)}</p>` : ''}
      ${row.f ? `<div class="catalog-foot"><span class="catalog-chapter tnum">初登场 ${escapeHtml(row.f)}</span></div>` : ''}
    `;
    positionCard(el, link.getBoundingClientRect());
    const description = link.getAttribute('aria-describedby');
    link.setAttribute('aria-describedby', description ? `${description} ${tooltipId}` : tooltipId);
    requestAnimationFrame(() => {
      if (active === preview) el.classList.add('is-open');
    });
  }

  function scheduleOpen(link: HTMLAnchorElement, via: Preview['via']) {
    clearTimeout(hideTimer);
    if (active?.link === link && active.via === via && card && !card.hidden) return;
    hideNow();
    const preview = { link, via };
    active = preview;
    showTimer = window.setTimeout(() => openFor(preview), via === 'focus' ? 450 : 260);
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !(e.target instanceof Element) || active?.via === 'focus') return;
    const link = e.target.closest<HTMLAnchorElement>(previewLink);
    const from = e.relatedTarget;
    if (!link || (from instanceof Node && link.contains(from))) return;
    scheduleOpen(link, 'pointer');
  });

  document.addEventListener('pointerout', (e) => {
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest<HTMLAnchorElement>(previewLink);
    if (e.pointerType !== 'mouse' || active?.via !== 'pointer' || link !== active.link) return;
    const to = e.relatedTarget;
    if (to instanceof Node && (link.contains(to) || card?.contains(to))) return;
    scheduleHide();
  });

  document.addEventListener('focusin', (event) => {
    if (!(event.target instanceof HTMLAnchorElement) || !event.target.matches(previewLink)
      || !event.target.matches(':focus-visible')) return;
    scheduleOpen(event.target, 'focus');
  });
  document.addEventListener('focusout', (event) => {
    if (active?.via === 'focus' && event.target === active.link) hideNow();
  });
  let followFrame = 0;
  function followFocus() {
    if (active?.via === 'pointer') {
      hideNow();
      return;
    }
    if (!active || !card || card.hidden || followFrame) return;
    followFrame = requestAnimationFrame(() => {
      followFrame = 0;
      if (!active || !card || card.hidden) return;
      const rect = active.link.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) hideNow();
      else positionCard(card, rect);
    });
  }
  window.addEventListener('scroll', followFocus, { passive: true, capture: true });
  window.addEventListener('resize', followFocus);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideNow();
  });
}
