import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site.mjs';
import { getAllEntries, sectionOf, urlOf } from '../lib/wiki';

// 此条目的标题本身交代了第 51 话的赠物情节。
const spoilerTitles = new Set(['artifacts/sedonas-jewelry']);

export async function GET({ site }: APIContext) {
  const articles = await getCollection('research', ({ data }) => !data.draft);
  const entries = await getAllEntries();
  const items = [
    ...articles.map(e => ({
      title: e.data.title, description: e.data.summary, link: urlOf(e),
      pubDate: e.data.published, categories: ['访谈考据', e.data.category],
    })),
    ...entries.filter(e =>
      e.data.status === 'verified' && !e.data.sample && !spoilerTitles.has(`${e.collection}/${e.id}`),
    ).map(e => ({
      title: e.data.title, description: e.data.summary, link: urlOf(e),
      pubDate: e.data.updated, categories: [sectionOf(e).name],
    })),
  ].sort((a, b) => Number(b.pubDate ?? 0) - Number(a.pubDate ?? 0) || a.link.localeCompare(b.link));
  return rss({ site: site ?? SITE.url, title: SITE.name, description: '访谈考据与馆藏条目更新', items });
}
