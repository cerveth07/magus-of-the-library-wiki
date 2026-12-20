/**
 * 名称索引与条目摘要（/search-index.json）：
 * 供两处共用：
 *   1. 全站检索框与高级检索页的“条目直达”匹配（支持中文、假名、罗马字、别名）；
 *   2. 正文与信息栏维基链接的悬浮预览卡（Hover Preview Card）。
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { chapterLabel, entrySearchNames, getAllEntries, urlOf, sectionOf } from '../lib/wiki';
import type { EntryIndexRow } from '../scripts/entry-index';
import { fanVideo } from '../config/research';

export const GET: APIRoute = async () => {
  const [all, articles] = await Promise.all([
    getAllEntries(),
    getCollection('research', ({ data }) => !data.draft),
  ]);
  const rows: EntryIndexRow[] = all.map((e) => {
    const d = e.data;
    const sec = sectionOf(e);
    return {
      t: d.title,
      u: urlOf(e),
      s: sec.name,
      c: sec.code,
      k: sec.key,
      o: d.original ?? undefined,
      r: d.romaji ?? undefined,
      f: d.firstAppearance === undefined ? undefined : chapterLabel(d.firstAppearance),
      m: d.summary ?? undefined,
      n: entrySearchNames(e),
    };
  });
  const features: EntryIndexRow[] = articles.map(e => ({
    t: e.data.title, u: urlOf(e), s: '访谈考据', c: '研', m: e.data.summary,
    n: [e.data.title, e.data.author, e.data.translator, e.data.category].filter((x): x is string => Boolean(x)),
  }));
  features.push({ t: '剧情疑点', u: '/research/mysteries/', s: '剧情疑点', c: '考',
    m: '汇整原作尚未揭晓的伏笔与已出现的线索，按阅读进度渐次展开。', n: ['剧情疑点', '馆藏待考录', '待考录'] });
  features.push({ t: '馆外拾遗', u: '/research/', s: '专题', c: '拾',
    m: '作者档案、剧情疑点、访谈考据与同人馆。', n: ['馆外拾遗', '访谈考据', '作者档案'] });
  features.push({ t: fanVideo.title, u: '/research/#fanworks', s: '同人馆', c: '创',
    m: `${fanVideo.creator} 的静止系 MAD，含轻微主线剧透。`, n: [fanVideo.title, fanVideo.creator, '同人馆', '同人创作', '静止系MAD', fanVideo.bvid] });
  return new Response(JSON.stringify([...rows, ...features]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
