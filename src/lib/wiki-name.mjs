/**
 * 忽略空格、常见分隔符和大小写，以同一规则匹配维基链接与检索名称。
 * @param {string} name
 */
export function normalizeName(name) {
  return String(name)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·・•‧=＝\-_‐–—'"“”「」『』]/g, '');
}
