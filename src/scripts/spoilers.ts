import { chapterLabel, compareChapter, parseChapterId } from '../lib/chapter-index.mjs';

/**
 * 防剧透：依据读者在页眉设置的阅读进度（localStorage: magus:progress），
 * 揭示或遮盖带 data-spoiler 的内容，并收起 / 展开条目页首的剧透提示条。
 *
 *   data-ch="41"  → 进度 ≥ 41 话时自动揭示
 *   未标话数       → 仅在“已追平”或读者手动点击时揭示
 *
 * 首次应用时不播放过渡（页面一出现就是正确状态）；之后进度改变才有动画。
 */
const KEY = 'magus:progress';

export function getProgress(): string | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'all' || parseChapterId(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveProgress(value: string | null) {
  try {
    if (value === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch {}
  return apply();
}

export function reaches(progress: string | null, chapter: string | undefined) {
  return progress === 'all' || (progress !== null && compareChapter(progress, chapter) >= 0);
}

function apply(first = false) {
  const p = getProgress();
  const touched: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>('[data-spoiler]').forEach((el) => {
    const hide = !reaches(p, el.dataset.ch);
    if (first) {
      el.classList.add('no-anim');
      touched.push(el);
    }
    el.classList.toggle('is-revealed', !hide);
    el.querySelector('.spoiler__veil')?.setAttribute('aria-expanded', String(!hide));
  });
  document.querySelectorAll<HTMLElement>('[data-spoiler-banner]').forEach((el) => {
    el.hidden = reaches(p, el.dataset.ch);
    const now = el.querySelector('[data-progress-now]');
    if (now) now.textContent = p === null ? '未设置' : p === 'all' ? '已读至最新' : chapterLabel(p);
  });
  if (touched.length) {
    // 两帧后再恢复过渡：确保首帧样式已经落定
    requestAnimationFrame(() => requestAnimationFrame(() => touched.forEach((el) => el.classList.remove('no-anim'))));
  }
  document.dispatchEvent(new CustomEvent('magus:progress-applied', { detail: p }));
  return p;
}

function reveal(el: HTMLElement) {
  const veil = el.querySelector('.spoiler__veil');
  const moveFocus = veil === document.activeElement;
  el.classList.add('is-revealed', 'is-just-revealed');
  setTimeout(() => el.classList.remove('is-just-revealed'), 520);
  veil?.setAttribute('aria-expanded', 'true');
  const body = el.querySelector<HTMLElement>('.spoiler__body');
  if (moveFocus && body) {
    body.tabIndex = -1;
    body.focus({ preventScroll: true });
  }
}

export function initSpoilers() {
  apply(true);
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === null) apply();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) apply(true);
  });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const veil = t.closest('.spoiler__veil');
    if (veil) {
      const box = veil.closest<HTMLElement>('[data-spoiler]');
      if (box) reveal(box);
      return;
    }
    if (t.closest('[data-open-progress]')) {
      e.stopPropagation();
      document.dispatchEvent(new CustomEvent('magus:open-progress'));
    }
  });
}
