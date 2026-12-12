/**
 * 动效工具：与 tokens.css 共用同一套时长与曲线。
 * 只用 Web Animations API 驱动 transform / opacity，不碰会引起重排的属性。
 */

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const css = () => getComputedStyle(document.documentElement);

/** 读取时长令牌（ms） */
export function dur(name: 'press' | 'fast' | 'base' | 'slow' | 'exit'): number {
  const v = css().getPropertyValue(`--dur-${name}`).trim();
  return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000 || 200;
}

const FALLBACK: Record<string, string> = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  in: 'cubic-bezier(0.4, 0, 1, 1)',
  move: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.22, 1, 0.36, 1)',
};
let springOk: boolean | null = null;

/** 读取曲线令牌；浏览器不支持 linear() 时退回 ease-out */
export function ease(name: 'out' | 'in' | 'move' | 'spring'): string {
  const v = css().getPropertyValue(`--ease-${name}`).trim();
  if (name === 'spring') {
    if (springOk === null) springOk = CSS.supports('transition-timing-function', 'linear(0, 1)');
    if (!springOk) return FALLBACK.spring;
  }
  return v || FALLBACK[name];
}

/** 位移距离随“减弱动态效果”归零 */
export const px = (n: number) => (reduced() ? 0 : n);

// ── 元素进入视口（一次） ───────────────────────────────────
export function onceInView(el: Element, cb: () => void, rootMargin = '0px 0px -10% 0px') {
  if (!('IntersectionObserver' in window)) return cb();
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        cb();
      }
    },
    { rootMargin },
  );
  io.observe(el);
}

// ── FLIP：在 DOM 改变前后记录位置，用 transform 补间 ───────────
export function flip(els: HTMLElement[], mutate: () => void, opts: { duration?: number } = {}) {
  const first = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
  mutate();
  if (reduced()) return;
  const duration = opts.duration ?? dur('slow');
  for (const el of els) {
    if (el.hidden || !el.isConnected || el.offsetParent === null) continue;
    const a = first.get(el)!;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
      duration,
      easing: ease('move'),
    });
  }
}

// ── 文字替换：旧字上移淡出，新字自下浮入 ─────────────────────
const swapping = new WeakMap<HTMLElement, Animation[]>();
export function swapText(el: HTMLElement, next: string) {
  if (el.textContent === next) return;
  swapping.get(el)?.forEach((a) => a.finish());
  if (reduced() || !el.isConnected) {
    el.textContent = next;
    return;
  }
  const prev = el.textContent ?? '';
  const oldSpan = document.createElement('span');
  const newSpan = document.createElement('span');
  oldSpan.textContent = prev;
  newSpan.textContent = next;
  oldSpan.setAttribute('aria-hidden', 'true');
  el.textContent = '';
  el.classList.add('swap');
  el.append(oldSpan, newSpan);
  const d = dur('base');
  const a1 = oldSpan.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateY(${-0.45}em)` },
    ],
    { duration: d * 0.6, easing: ease('in'), fill: 'forwards' },
  );
  const a2 = newSpan.animate(
    [
      { opacity: 0, transform: `translateY(0.45em)` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: d, delay: d * 0.25, easing: ease('out'), fill: 'backwards' },
  );
  swapping.set(el, [a1, a2]);
  a2.finished
    .then(() => {
      el.classList.remove('swap');
      el.textContent = next;
    })
    .catch(() => {});
}

// ── 数值跳动：从 0 平滑计到目标值 ───────────────────────────
export function countUp(el: HTMLElement, to = parseFloat(el.textContent ?? '0'), duration = 700) {
  if (reduced() || !Number.isFinite(to) || to === 0) return;
  const decimals = String(to).includes('.') ? String(to).split('.')[1].length : 0;
  const start = performance.now();
  // 预留最终宽度，避免数字变宽时挤动周围文字
  el.style.minWidth = `${el.getBoundingClientRect().width}px`;
  el.style.display ||= 'inline-block';
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const k = 1 - Math.pow(1 - t, 3);
    el.textContent = (to * k).toFixed(decimals);
    if (t < 1) requestAnimationFrame(tick);
    else el.textContent = String(to);
  };
  el.textContent = (0).toFixed(decimals);
  requestAnimationFrame(tick);
}

// ── 弹层开关（配合 motion.css 的 .pop） ───────────────────────
export function setOpen(el: HTMLElement, open: boolean) {
  if (open) {
    el.setAttribute('data-open', '');
    el.inert = false;
  } else {
    el.removeAttribute('data-open');
    el.inert = true;
  }
}

// ── 落点提示 ─────────────────────────────────────────────
export function landing(el: Element | null) {
  if (!el || reduced()) return;
  el.classList.remove('is-landing');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('is-landing');
  el.addEventListener('animationend', () => el.classList.remove('is-landing'), { once: true });
}

// ── 环境动效：离屏暂停 ─────────────────────────────────────
export function pauseWhenOffscreen(root: Element) {
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('ambient-off', !e.isIntersecting);
  }).observe(root);
}

// ── 抖动：表示输入无效 ─────────────────────────────────────
export function shake(el: HTMLElement) {
  if (reduced()) return;
  el.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(4px)' },
      { transform: 'translateX(-2px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: 320, easing: ease('out') },
  );
}
