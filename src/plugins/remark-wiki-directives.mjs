/**
 * remark 插件：本站的 Markdown 扩展指令（基于 remark-directive）。
 *
 * 块级
 *   :::spoiler{ch=41}            剧透块：读者阅读进度未到第 41 话时遮盖
 *   :::note / :::note{title=…}   编者按
 *   :::kafna{title=…}            卡夫那手记（趣闻、考据）
 *   :::verify                    待核验：明确标出尚未确认的内容
 *   :::quote{by=… ch=…}          原作引文（请保持简短并注明出处）
 *
 * 行内
 *   :spoiler[文字]{ch=41}        行内剧透
 *   :ch[20.5]                    话数引用 → 链接到出版志
 *   :vol[3]                      卷数引用 → 链接到出版志
 *   :verify[文字]                行内待核验标记
 *
 * 未识别的行内指令会还原成原文（例如 “Re:Zero” 不会被误吞）。
 */
import { visit } from 'unist-util-visit';
import { chapterIndexNumber, chapterLabel } from '../lib/chapter-index.mjs';

const h = (node, tagName, properties = {}) => {
  const data = node.data || (node.data = {});
  data.hName = tagName;
  data.hProperties = properties;
};

const textNode = (value) => ({ type: 'text', value });
const el = (tagName, properties, children) => ({
  type: 'wikiElement',
  data: { hName: tagName, hProperties: properties },
  children,
});

function chapterOf(attrs = {}) {
  return attrs.ch ?? attrs.chapter ?? attrs.c ?? null;
}

function toText(node) {
  if (!node) return '';
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  return (node.children || []).map(toText).join('');
}

function groupChapterNotes(paragraph) {
  const children = paragraph.children;
  let start = children.length;
  while (start > 0) {
    const prev = children[start - 1];
    if (prev.type === 'textDirective' && prev.name === 'ch') start--;
    else if (prev.type === 'text' && !prev.value.trim()) start--;
    else break;
  }
  const notes = children.slice(start).filter(child => child.type === 'textDirective');
  if (notes.length) children.splice(start, children.length - start, el('span', { className: ['chapter-notes'] }, notes));
}

const CALLOUTS = {
  note: { label: '编者按', cls: 'callout--note' },
  kafna: { label: '卡夫那手记', cls: 'callout--kafna' },
  verify: { label: '待核验', cls: 'callout--verify' },
};

export default function remarkWikiDirectives() {
  return (tree) => {
    visit(tree, (node, index, parent) => {
      if (node.type === 'paragraph') groupChapterNotes(node);
      if (
        node.type !== 'containerDirective' &&
        node.type !== 'leafDirective' &&
        node.type !== 'textDirective'
      )
        return;
      const name = node.name;
      const attrs = node.attributes || {};

      // ── 块级 ─────────────────────────────────────────
      if (node.type === 'containerDirective') {
        if (name === 'spoiler') {
          const ch = chapterOf(attrs);
          const vol = attrs.vol ?? attrs.volume ?? null;
          const scope = ch ? chapterLabel(ch) : vol ? `第${vol}卷` : '';
          const revealLabel = scope ? `读至${scope}揭示` : '点击揭示';
          const body = node.children.filter((c) => !(c.data && c.data.directiveLabel));
          node.children = [
            el('button', { type: 'button', className: ['spoiler__veil', 'spoiler__veil--banner'], 'aria-expanded': 'false' }, [
              el('span', { className: ['spoiler__tag'] }, [textNode('剧透')]),
              el('span', {}, [textNode(revealLabel)]),
              ...(scope ? [el('span', { className: ['spoiler__action'] }, [textNode('点击展开')])] : []),
            ]),
            el('div', { className: ['spoiler__body'] }, body),
          ];
          h(node, 'div', {
            className: ['spoiler'],
            'data-spoiler': '',
            ...(ch ? { 'data-ch': String(ch) } : {}),
            ...(vol ? { 'data-vol': String(vol) } : {}),
            'data-pagefind-ignore': 'all',
          });
          return;
        }
        if (CALLOUTS[name]) {
          const c = CALLOUTS[name];
          const labelNode = node.children.find((ch) => ch.data && ch.data.directiveLabel);
          const title = attrs.title || (labelNode ? toText(labelNode) : c.label);
          const body = node.children.filter((ch) => !(ch.data && ch.data.directiveLabel));
          node.children = [
            el('p', { className: ['callout__title'] }, [textNode(title)]),
            el('div', { className: ['callout__body'] }, body),
          ];
          h(node, 'aside', { className: ['callout', c.cls] });
          return;
        }
        if (name === 'quote') {
          const by = attrs.by || attrs.author || '';
          const ch = chapterOf(attrs);
          const body = node.children.filter((c) => !(c.data && c.data.directiveLabel));
          const cite = [by && `—— ${by}`, chapterLabel(ch)].filter(Boolean).join(' · ');
          node.children = [
            el('blockquote', {}, body),
            ...(cite ? [el('figcaption', {}, [textNode(cite)])] : []),
          ];
          h(node, 'figure', { className: ['wiki-quote'] });
          return;
        }
        // 未知块级指令：保留内容
        h(node, 'div', { className: ['directive', `directive--${name}`] });
        return;
      }

      // ── 行内 ─────────────────────────────────────────
      if (node.type === 'textDirective') {
        if (name === 'spoiler') {
          const ch = chapterOf(attrs);
          const revealLabel = ch ? `读至${chapterLabel(ch)}揭示` : '揭示剧透';
          node.children = [
            el('button', { type: 'button', className: ['spoiler__veil'], 'aria-expanded': 'false' }, [textNode(revealLabel)]),
            el('span', { className: ['spoiler__body'] }, node.children),
          ];
          h(node, 'span', {
            className: ['spoiler-inline'],
            'data-spoiler': '',
            ...(ch ? { 'data-ch': String(ch) } : {}),
            'data-pagefind-ignore': 'all',
          });
          return;
        }
        if (name === 'ch' || name === 'vol') {
          const n = toText(node).trim();
          const isCh = name === 'ch';
          const label = isCh ? chapterLabel(n) : `第${n}卷`;
          const note = isCh && parent.data?.hProperties?.className?.includes('chapter-notes');
          node.children = note && /^\d+$/.test(n)
            ? [el('span', {}, [textNode('第')]), textNode(n), el('span', {}, [textNode('话')])]
            : [textNode(label)];
          h(node, 'a', {
            className: note ? ['chref', 'chref--note'] : ['chref'],
            href: isCh ? `/volumes/#ch-${chapterIndexNumber(n)}` : `/volumes/#vol-${n}`,
            [note ? 'aria-label' : 'title']: isCh ? `原作${label}` : `单行本${label}`,
          });
          return;
        }
        if (name === 'verify') {
          h(node, 'span', { className: ['needs-verify'], title: '此处内容待核验' });
          return;
        }
        // 未知行内指令 → 还原为文本（避免误吞“Re:Zero”之类的写法）
        const label = node.children && node.children.length ? `[${toText(node)}]` : '';
        parent.children.splice(index, 1, textNode(`:${name}${label}`));
        return index;
      }

      // 叶级指令（::name）暂未使用 → 还原为文本
      if (node.type === 'leafDirective') {
        const label = node.children && node.children.length ? `[${toText(node)}]` : '';
        parent.children.splice(index, 1, { type: 'paragraph', children: [textNode(`::${name}${label}`)] });
        return index;
      }
    });
  };
}
