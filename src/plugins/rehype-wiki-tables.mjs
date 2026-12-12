/**
 * rehype 插件：把正文表格包进可横向滚动的容器，避免窄屏撑破版面。
 */
import { visit } from 'unist-util-visit';

export default function rehypeWikiTables() {
  return (tree) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'table' || !parent || index === undefined) return;
      if (parent.type === 'element' && parent.properties?.className?.includes?.('table-wrap')) return;
      parent.children[index] = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['table-wrap'] },
        children: [node],
      };
    });
  };
}
