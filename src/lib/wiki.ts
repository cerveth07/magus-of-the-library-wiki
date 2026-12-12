/**
 * 页面侧的条目工具函数：取全部条目、反向链接、名称解析、拼音分组等。
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { pinyin } from 'pinyin-pro';
import { CONTENT_COLLECTIONS, SECTIONS, getCatalogPlacement } from '../config/sections.mjs';
import { SITE } from '../config/site.mjs';
import { chapterIndexNumber, chapterLabel } from './chapter-index.mjs';
import { resolveName, extractWikilinks, entryUrl, withoutSpoilers, WIKI_REFERENCE_FIELDS } from './wiki-index.mjs';

type WikiCollection = (typeof CONTENT_COLLECTIONS)[number];
export type WikiEntry = CollectionEntry<WikiCollection>;
export type Section = (typeof SECTIONS)[number];
export type SectionKey = Section['key'];

const collator = new Intl.Collator('zh-Hans-CN-u-co-pinyin');

let allCache: Promise<WikiEntry[]> | undefined;

async function readAllEntries() {
  const lists = await Promise.all(
    CONTENT_COLLECTIONS.map((collection) => getCollection(collection, ({ data }) => !data.mergedInto)),
  );
  return lists.flat();
}

/** 构建期间共享条目集合；开发预览由 Astro 刷新内容。 */
export function getAllEntries() {
  return import.meta.env.DEV ? readAllEntries() : (allCache ??= readAllEntries());
}

export async function getCollectionEntries<K extends WikiCollection>(
  key: K,
  { includeMerged = false } = {},
): Promise<CollectionEntry<K>[]> {
  return sortEntries(await getCollection(key, ({ data }) => includeMerged || !data.mergedInto));
}

async function readCatalog() {
  const entries = await getAllEntries();
  const sections = Object.fromEntries<WikiEntry[]>(SECTIONS.map(({ key }) => [key, []])) as Record<SectionKey, WikiEntry[]>;
  for (const entry of entries) sections[sectionOf(entry).key].push(entry);
  for (const list of Object.values(sections)) {
    list.sort((a, b) => (a.data.catalogOrder ?? Infinity) - (b.data.catalogOrder ?? Infinity) ||
      (a.data.order ?? Infinity) - (b.data.order ?? Infinity) ||
      collator.compare(a.data.title, b.data.title));
  }
  return { entries, sections };
}

let catalogCache: ReturnType<typeof readCatalog> | undefined;

/** 首页、页眉和目录共用按志分组的条目。 */
export function getCatalog() {
  return import.meta.env.DEV ? readCatalog() : (catalogCache ??= readCatalog());
}

export function urlOf(e: WikiEntry | CollectionEntry<'research'>) {
  return entryUrl(e.collection === 'research' ? e.collection : sectionOf(e).key, e.id);
}

/** 目录卡与条目肖像共用的 CSS 标识，支持中文及多级条目路径。 */
export function vtName(e: WikiEntry) {
  return `entry-${Buffer.from(urlOf(e)).toString('hex')}`;
}

export function placementOf(e: WikiEntry) {
  return getCatalogPlacement(e.collection, e.data.catalogGroup);
}

export function sectionOf(e: WikiEntry): Section {
  return placementOf(e).section;
}

// ── 名称解析 ─────────────────────────────────────────────

export type Linked = { text: string; url?: string; section?: string; summary?: string };

/** 把 frontmatter 里的名称变成 { text, url }；找不到条目时只返回文本 */
export function linkName(name: string | undefined | null): Linked | null {
  if (!name) return null;
  const hit = resolveName(name);
  return hit
    ? { text: name, url: hit.url, section: hit.section, summary: hit.summary }
    : { text: name };
}

export function linkNames(names: (string | undefined)[] = []): Linked[] {
  return names.map((n) => linkName(n)).filter((x): x is Linked => !!x);
}

// ── 反向链接 ─────────────────────────────────────────────

function frontmatterRefs(e: WikiEntry): string[] {
  const d = e.data as Record<string, unknown>;
  const refs: string[] = [];
  const push = (v: unknown) => {
    if (typeof v === 'string') refs.push(v);
    else if (Array.isArray(v)) v.forEach(push);
  };
  for (const k of WIKI_REFERENCE_FIELDS) {
    if (Object.hasOwn(e.data.infoboxSpoilers, k)) continue;
    if (k === 'peoples' && e.collection === 'characters' && e.data.infoboxItemSpoilers.peoples) {
      const spoilers = e.data.infoboxItemSpoilers.peoples;
      push(e.data.peoples.filter((name) => !Object.hasOwn(spoilers, name)));
    } else {
      push(d[k]);
    }
  }
  if (e.collection === 'characters') {
    for (const r of e.data.relations) if (r.spoiler === undefined) push(r.to);
  }
  return refs;
}

async function buildBacklinks() {
  const backlinks = new Map<string, WikiEntry[]>();
  for (const e of await getAllEntries()) {
    const names = [...extractWikilinks(withoutSpoilers(e.body ?? '')), ...frontmatterRefs(e)];
    const source = `${e.collection}/${e.id}`;
    const seen = new Set([source]);
    for (const n of names) {
      const hit = resolveName(n);
      if (!hit) continue;
      const key = `${hit.collection}/${hit.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const refs = backlinks.get(key) ?? [];
      refs.push(e);
      backlinks.set(key, refs);
    }
  }
  return backlinks;
}

let backlinkCache: ReturnType<typeof buildBacklinks> | undefined;

export async function getBacklinks(target: { collection: string; id: string }) {
  const index = import.meta.env.DEV ? buildBacklinks() : (backlinkCache ??= buildBacklinks());
  return (await index).get(`${target.collection}/${target.id}`) ?? [];
}

// ── 排序与拼音 ───────────────────────────────────────────

function sortEntries<T extends { data: { title: string; order?: number } }>(list: T[]): T[] {
  return list.sort((a, b) => {
    const oa = a.data.order ?? Number.POSITIVE_INFINITY;
    const ob = b.data.order ?? Number.POSITIVE_INFINITY;
    if (oa !== ob) return oa - ob;
    return collator.compare(a.data.title, b.data.title);
  });
}

export function sortByTitle<T extends { data: { title: string } }>(list: T[]): T[] {
  return list.toSorted((a, b) => collator.compare(a.data.title, b.data.title));
}

export function pinyinOf(title: string) {
  return pinyin(title, { toneType: 'none', separator: ' ' });
}

/** 检索可以命中已并入的条目名，信息栏仍只显示本条的译名和别名。 */
export function entrySearchNames(entry: WikiEntry): string[] {
  return resolveName(`${entry.collection}/${entry.id}`)?.searchNames ?? [entry.data.title];
}

export function entrySearchText(entry: WikiEntry) {
  const { data } = entry;
  const terms = [
    data.title, data.original, data.romaji,
    entry.collection === 'glossary' ? entry.data.reading : undefined,
    ...data.aliases, ...data.otherTranslations, ...data.translations.map(({ name }) => name),
  ].filter((term): term is string => Boolean(term));
  const transliterations = terms.map(pinyinOf);
  return [...terms, ...transliterations, ...transliterations.map((term) => term.replaceAll(' ', '')), data.summary]
    .filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
}

// ── 格式 ───────────────────────────────────────────

export { chapterLabel };

let chapterVolumes: Promise<Map<number, number>> | undefined;

/** 单行本目录所载的卷次。 */
export function getChapterVolumes() {
  chapterVolumes ??= getCollection('volumes').then((volumes) => new Map(
    volumes.flatMap(({ data }) => data.chapters.map(({ no }) => [Number(no), data.no] as const)),
  ));
  return chapterVolumes;
}

export function chapterAnchor(ch: string | number) {
  return `/volumes/#ch-${chapterIndexNumber(ch)}`;
}

export function publicSourceLocator(page: WikiEntry['data']['sources'][number]['page']) {
  const locator = String(page ?? '').split('；')[0].trim();
  return /\bPDF\b|\.pdf|OCR/i.test(locator) ? '' : locator;
}

/** 规范化条目配图的公开图源署名，剥离内部整理注记，保留卷话与附页出处。 */
export function publicImageCredit(credit?: string, src?: string) {
  const raw = credit?.trim() ?? '';
  const isMangaEntryImage = Boolean(src?.startsWith('/images/entries/'));
  if (!raw) return isMangaEntryImage ? '泉光／讲谈社《图书馆的大魔法师》' : '';
  if (!/PDF|\.pdf|私用|合卷|阅读本|阅读用|单本|物理第|所供/iu.test(raw)) {
    return raw.replace(/[。．\s]+$/u, '');
  }
  const owner = /泉光[／/]讲谈社/u.test(raw) || isMangaEntryImage ? '泉光／讲谈社' : '';
  const volMatch = /(?:第\s*(\d+)\s*卷|(?<![\d.])卷\s*(\d+))/u.exec(raw);
  const vol = volMatch ? `第${volMatch[1] ?? volMatch[2]}卷` : '';
  const chMatch = /(?:本站)?第\s*(\d+(?:\.\d+)?)\s*话(?:\s*(前篇|中篇\s*2|中篇|后篇))?/u.exec(raw);
  const ch = chMatch ? chapterLabel(chMatch[1], chMatch[2]?.replace(/\s+/gu, ' ')) : '';
  const extraMatch = /(?:附页|卷末)《([^》]+)》/u.exec(raw);
  const extra = extraMatch ? `附页《${extraMatch[1]}》` : /章间独立设定页/u.test(raw) ? '章间设定页' : '';
  const locator = [vol, ch, extra].filter(Boolean).join(' ');
  const work = `${owner}《图书馆的大魔法师》`;
  return locator ? `${work}${locator}` : work;
}

export function repoEntryUrl(e: WikiEntry, action: 'edit' | 'commits') {
  const file = (e as { filePath?: string }).filePath ?? `${SITE.repo.contentDir}/${e.collection}/${e.id}.md`;
  return `${SITE.repo.url}/${action}/${SITE.repo.branch}/${file}`;
}

export function formatDate(d?: Date) {
  if (!d) return '';
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

/** 待补缺卷（红链汇总）：统计被引用次数最多但尚未入藏的名称。 */
export async function getWantedEntries() {
  const entries = new Map<string, { name: string; refs: Set<string> }>();
  for (const entry of await getAllEntries()) {
    const names = [...extractWikilinks(entry.body ?? ''), ...frontmatterRefs(entry)];
    for (const raw of names) {
      const name = raw.trim();
      if (!name || resolveName(name)) continue;
      const key = name.toLowerCase();
      const wanted = entries.get(key) ?? { name, refs: new Set<string>() };
      wanted.refs.add(entry.data.title);
      entries.set(key, wanted);
    }
  }
  return [...entries.values()]
    .map(({ name, refs }) => ({ name, count: refs.size, refs: [...refs] }))
    .sort((a, b) => b.count - a.count || collator.compare(a.name, b.name));
}
