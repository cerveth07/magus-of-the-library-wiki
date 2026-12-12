/**
 * remark 插件：维基链接。
 *
 *   [[西奥·弗密斯]]            → 链接到条目，显示标题原文
 *   [[西奥·弗密斯|西奥]]       → 自定义显示文字
 *   [[阿法察克#中央图书馆]]     → 链接到条目内的小节
 *
 * 这里只输出“占位链接”（data-wl 记录目标名称），真正的解析在页面渲染时完成
 * （见 wiki-index.mjs 的 resolveWikilinksInHtml）。原因：Astro 会缓存每个条目
 * 渲染后的 HTML，若在此处解析，新增条目后旧条目里的红链不会自动变蓝。
 */
import { visit, SKIP } from 'unist-util-visit';
import { WIKILINK_RE } from '../lib/wiki-index.mjs';

export default function remarkWikilinks() {
  return (tree) => {
    visit(tree, 'text', (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (parent.type === 'link' || parent.type === 'linkReference') return;
      const value = node.value;
      if (!value.includes('[[')) return;

      const parts = [];
      let last = 0;
      for (const m of value.matchAll(WIKILINK_RE)) {
        const [raw, target, hash, label] = m;
        if (m.index > last) parts.push({ type: 'text', value: value.slice(last, m.index) });
        const t = target.trim();
        parts.push({
          type: 'link',
          url: `/contribute/?missing=${encodeURIComponent(t)}`,
          title: null,
          data: {
            hProperties: {
              className: ['wikilink', 'is-missing'],
              rel: 'nofollow',
              'data-wl': t,
              ...(hash ? { 'data-wl-hash': hash.trim() } : {}),
            },
          },
          children: [{ type: 'text', value: (label ?? target).trim() }],
        });
        last = m.index + raw.length;
      }
      if (!parts.length) return;
      if (last < value.length) parts.push({ type: 'text', value: value.slice(last) });
      parent.children.splice(index, 1, ...parts);
      return [SKIP, index + parts.length];
    });
  };
}
