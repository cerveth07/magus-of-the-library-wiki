/**
 * 检索：先在名称索引中做“条目直达”匹配，再用 Pagefind 做全文检索，合并去重。
 * 检索对话框与检索页共用。
 */
import { escapeHtml } from '../lib/html';
import { normalizeName } from '../lib/wiki-name.mjs';
import { loadEntryIndex, type EntryIndexRow } from './entry-index';

type PagefindResultData = {
  url: string;
  meta: Record<string, string>;
};
type Pagefind = {
  init: () => Promise<void>;
  debouncedSearch: (
    q: string,
    opts?: Record<string, unknown>,
    ms?: number,
  ) => Promise<{ results: { data: () => Promise<PagefindResultData> }[] } | null>;
  search: (
    q: string | null,
    opts?: Record<string, unknown>,
  ) => Promise<{ results: { data: () => Promise<PagefindResultData> }[] }>;
};

export type SearchItem = {
  url: string;
  title: string;
  section: string;
  code: string;
  original?: string;
  summary: string;
  direct?: boolean;
};

// ── Pagefind ───────────────────────────────────────────
let pf: Promise<Pagefind | null> | null = null;
function loadPagefind() {
  if (!pf) {
    const url = '/pagefind/pagefind.js';
    pf = import(/* @vite-ignore */ url)
      .then(async (m: Pagefind) => {
        await m.init();
        return m;
      })
      .catch(() => {
        pf = null;
        return null;
      });
  }
  return pf;
}

// ── 名称索引 ───────────────────────────────────────────
type SearchNames = { row: EntryIndexRow; terms: string[] };
let catalog: Promise<{ names: SearchNames[]; entriesByUrl: Map<string, EntryIndexRow> }> | undefined;

function loadSearchCatalog() {
  if (!catalog) {
    catalog = loadEntryIndex().then((rows) => {
      if (!rows.length) catalog = undefined;
      return {
        names: rows.map((row) => ({ row, terms: [...new Set(row.n.map(normalizeName))] })),
        entriesByUrl: new Map(rows.map((row) => [row.u, row])),
      };
    });
  }
  return catalog;
}

function nameMatches(names: SearchNames[], q: string, section?: string): SearchItem[] {
  const nq = normalizeName(q);
  if (!nq) return [];
  const scored: { row: EntryIndexRow; score: number }[] = [];
  for (const { row, terms } of names) {
    if (section && row.s !== section) continue;
    let best = 0;
    for (const term of terms) {
      if (term === nq) {
        best = 3;
        break;
      }
      if (term.startsWith(nq)) best = 2;
      else if (!best && term.includes(nq)) best = 1;
    }
    if (best) scored.push({ row, score: best });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.row.t.length - b.row.t.length)
    .slice(0, 5)
    .map(({ row }) => ({
      url: row.u,
      title: row.t,
      section: row.s,
      code: row.c,
      original: row.o,
      summary: row.m ?? '',
      direct: true,
    }));
}

// ── 合并检索 ───────────────────────────────────────────
export async function runSearch(
  q: string,
  limit = 20,
  filters?: Record<string, string>,
): Promise<{ items: SearchItem[]; total: number; error?: string }> {
  const [{ names, entriesByUrl }, m] = await Promise.all([loadSearchCatalog(), loadPagefind()]);
  const direct = nameMatches(names, q, filters?.['分类']);
  if (!m) {
    if (direct.length) return { items: direct, total: direct.length };
    return {
      items: [],
      total: 0,
      error: '全文检索不可用。可按条目名称、别名或日文原名检索。',
    };
  }
  const res = filters ? await m.search(q, { filters }) : await m.debouncedSearch(q, {}, 160);
  if (!res) return { items: direct, total: direct.length };
  const data = await Promise.all(res.results.slice(0, limit).map((r) => r.data()));
  const seen = new Set(direct.map((d) => d.url));
  const full = data
    .filter((d) => !seen.has(d.url))
    .map((d) => ({
      url: d.url,
      title: d.meta.title ?? d.url,
      section: d.meta.section ?? '',
      code: d.meta.code ?? '圕',
      original: d.meta.original,
      // 全文可检索公开正文，结果预览统一使用经过编纂的公开摘要。
      summary: entriesByUrl.get(d.url)?.m ?? '',
    }));
  const items = [...direct, ...full].slice(0, limit);
  // 总数 = 直达条目 + 全文结果（扣除与直达重复的部分）
  return { items, total: direct.length + res.results.length - (data.length - full.length) };
}

export function renderItem(it: SearchItem, optionId?: string) {
  const url = escapeHtml(it.url);
  const option = optionId ? ` id="${escapeHtml(optionId)}" role="option" aria-selected="false" tabindex="-1"` : '';
  return `<li class="search-result${it.direct ? ' is-direct' : ''}" data-url="${url}"${optionId ? ' role="presentation"' : ''}>
  <a href="${url}"${option}>
    <span class="search-result__sec" aria-hidden="true"><span>${escapeHtml(it.code)}</span></span>
    <span class="search-result__title">${escapeHtml(it.title)}<small>${escapeHtml(it.section)}${it.original ? ' · ' + escapeHtml(it.original) : ''}</small></span>
    ${it.summary ? `<span class="search-result__excerpt">${escapeHtml(it.summary)}</span>` : ''}
  </a>
</li>`;
}
