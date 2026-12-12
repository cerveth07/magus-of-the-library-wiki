/** @param {number | string} chapter */
export function chapterIndexNumber(chapter) {
  return Math.trunc(Number(chapter));
}

/**
 * @param {number | string | null | undefined} chapter
 * @returns {[chapter: number, part: number] | null}
 */
export function parseChapterId(chapter) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(chapter ?? '').trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const part = Number(match[2] ?? 0);
  return Number.isSafeInteger(whole) && Number.isSafeInteger(part) ? [whole, part] : null;
}

/**
 * @param {number | string | null | undefined} a
 * @param {number | string | null | undefined} b
 * @returns {number} 无法比较时返回 NaN。
 */
export function compareChapter(a, b) {
  const left = parseChapterId(a);
  const right = parseChapterId(b);
  if (!left || !right) return NaN;
  return left[0] - right[0] || left[1] - right[1];
}

// 小数索引随本站底本分篇，篇别据原作题签。
const chapterParts = new Map([
  ['50.2', '中篇'],
  ['51.1', '前篇'], ['51.2', '后篇'],
  ['52.1', '前篇'], ['52.2', '后篇'],
  ['53.1', '前篇'],
]);

/** @param {number} chapter */
export function legacyChapterAnchors(chapter) {
  return [...chapterParts.keys()].filter(id => chapterIndexNumber(id) === chapter);
}

/**
 * @param {number | string | null | undefined} chapter
 * @param {string} [part]
 */
export function chapterLabel(chapter, part) {
  if (chapter === undefined || chapter === null || chapter === '') return '';
  const suffix = part ?? chapterParts.get(parseChapterId(chapter)?.join('.') ?? '');
  return suffix ? `第${chapterIndexNumber(chapter)}话${suffix}` : `第${chapter}话`;
}
