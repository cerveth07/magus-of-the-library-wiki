/**
 * 检索结果列表的“有身份”更新：
 *   - 同一条目（按 URL）在两次检索之间保持同一个 DOM 节点，位置变化用 FLIP 平移过去；
 *   - 新出现的条目依次浮入（错开 24ms，最多错开 8 个）；
 *   - 消失的条目直接移除（避免旧内容拖尾，输入时更跟手）。
 */
import { renderItem, type SearchItem } from './search';
import { dur, ease, px, reduced } from './motion';

const markup = new WeakMap<HTMLElement, string>();

export function syncResults(list: HTMLElement, items: SearchItem[]) {
  const animate = !reduced();
  const old = new Map<string, HTMLElement>();
  list.querySelectorAll<HTMLElement>('.search-result').forEach((li) => old.set(li.dataset.url!, li));
  const before = new Map<string, DOMRect>();
  if (animate) old.forEach((li, url) => before.set(url, li.getBoundingClientRect()));

  const next: HTMLElement[] = [];
  const fresh = new Set<HTMLElement>();
  const tpl = document.createElement('template');
  for (const it of items) {
    const html = renderItem(it);
    const keep = old.get(it.url);
    if (keep) {
      if (markup.get(keep) !== html) {
        tpl.innerHTML = html;
        keep.innerHTML = tpl.content.firstElementChild!.innerHTML;
        keep.classList.toggle('is-direct', Boolean(it.direct));
        markup.set(keep, html);
      }
      old.delete(it.url);
      next.push(keep);
    } else {
      tpl.innerHTML = html;
      const built = tpl.content.firstElementChild as HTMLElement;
      markup.set(built, html);
      fresh.add(built);
      next.push(built);
    }
  }
  old.forEach((li) => li.remove());
  let current = list.firstElementChild;
  for (const li of next) {
    if (current === li) current = current.nextElementSibling;
    else list.insertBefore(li, current);
  }

  if (!animate) return;
  const changes = next.flatMap((li) => {
    const previous = before.get(li.dataset.url!);
    if (!previous) return [];
    const dy = previous.top - li.getBoundingClientRect().top;
    return Math.abs(dy) > 0.5 ? [{ li, dy }] : [];
  });

  const d = dur('base');
  let k = 0;
  for (const li of fresh) {
    li.animate(
      [
        { opacity: 0, transform: `translateY(${px(6)}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: d, delay: Math.min(k++, 8) * 24, easing: ease('out'), fill: 'backwards' },
    );
  }
  for (const { li, dy } of changes) {
    li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: d, easing: ease('move') });
  }
}
