/**
 * 原作气质轻量氛围脚本：
 * 1. 烫金光标追光（[data-foil-card]）：鼠标滑过卡片与精装书封时产生柔和金箔反光；
 * 2. 皮影纸幕微视差（[data-puppet-stage]）：仅用于《大陆年表》《史事志》的皮影戏幕，营造灯影错位感；
 * 3. 天窗书尘微光（canvas[data-dust-canvas]）：取意原作第 1、2 卷穹顶天窗尘光与阅览室微尘，
 *    自动尊重 prefers-reduced-motion 并在离屏/后台时暂停。
 */

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canHover = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** 烫金光标追光 */
export function initFoilCards() {
  if (prefersReduced() || !canHover()) return;
  document.querySelectorAll<HTMLElement>('[data-foil-card]').forEach((card) => {
    let raf = 0;
    let lastX = 0;
    let lastY = 0;
    card.addEventListener(
      'pointermove',
      (e) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${(lastX - r.left).toFixed(1)}px`);
          card.style.setProperty('--my', `${(lastY - r.top).toFixed(1)}px`);
        });
      },
      { passive: true },
    );
  });
}

/** 皮影戏幕错位投影视差（仅在局部皮影剧场头图启用） */
export function initPuppetParallax() {
  if (prefersReduced() || !canHover()) return;
  document.querySelectorAll<HTMLElement>('[data-puppet-stage]').forEach((stage) => {
    let raf = 0;
    let lastX = 0;
    let lastY = 0;
    stage.addEventListener(
      'pointermove',
      (e) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = stage.getBoundingClientRect();
          const nx = (lastX - r.left) / Math.max(1, r.width) - 0.5;
          const ny = (lastY - r.top) / Math.max(1, r.height) - 0.5;
          stage.style.setProperty('--px', `${(-nx * 14).toFixed(2)}px`);
          stage.style.setProperty('--py', `${(-ny * 8).toFixed(2)}px`);
        });
      },
      { passive: true },
    );
    stage.addEventListener(
      'pointerleave',
      () => {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        stage.style.setProperty('--px', '0px');
        stage.style.setProperty('--py', '0px');
      },
      { passive: true },
    );
  });
}

type Mote = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  alpha: number;
  bokeh: boolean;
  tone: 'gold' | 'ivory' | 'teal';
};

type StarSparkle = {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  alpha: number;
  tone: 'silver' | 'ice' | 'gold';
};

/** 穹顶天窗微尘与柔和光斑（夜间升级为星夜微芒与四芒星闪烁，离屏自动暂停） */
export function initSkylightDust() {
  if (prefersReduced()) return;
  const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas[data-dust-canvas]');
  if (!canvases.length) return;

  canvases.forEach((canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const host = canvas.parentElement ?? canvas;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    let pointerX = 0;
    let pointerY = 0;

    const motes: Mote[] = [];
    const stars: StarSparkle[] = [];

    const rebuild = () => {
      const rect = host.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(42, Math.max(18, Math.round(w / 32)));
      motes.length = 0;
      for (let i = 0; i < count; i++) {
        const bokeh = i < 6;
        const r = bokeh ? 16 + Math.random() * 28 : 0.85 + Math.random() * 1.9;
        const roll = Math.random();
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r,
          vx: (Math.random() - 0.5) * (bokeh ? 0.08 : 0.16),
          vy: -(0.06 + Math.random() * (bokeh ? 0.08 : 0.2)),
          phase: Math.random() * Math.PI * 2,
          speed: 0.006 + Math.random() * 0.012,
          alpha: bokeh ? 0.045 + Math.random() * 0.055 : 0.22 + Math.random() * 0.44,
          bokeh,
          tone: roll > 0.82 ? 'teal' : roll > 0.42 ? 'gold' : 'ivory',
        });
      }

      // 夜间星芒：按 hero-library.webp（1376×768, object-position: center 46%）的三联尖拱窗真实夜空区域映射，
      // 严守物理结构，星光只出现在窗外真实夜空中，绝不落到室内书架或石柱上
      const imgW = 1376;
      const imgH = 768;
      const coverScale = Math.max(w / imgW, h / imgH);
      const drawW = imgW * coverScale;
      const drawH = imgH * coverScale;
      const offsetX = (w - drawW) * 0.5;
      const offsetY = (h - drawH) * 0.46;

      const skyArches: Array<{ uMin: number; uMax: number; vMin: number; vMax: number; count: number }> = [
        { uMin: 0.23, uMax: 0.335, vMin: 0.28, vMax: 0.55, count: 6 },
        { uMin: 0.405, uMax: 0.595, vMin: 0.22, vMax: 0.62, count: 14 },
        { uMin: 0.665, uMax: 0.77, vMin: 0.28, vMax: 0.55, count: 6 },
      ];

      stars.length = 0;
      for (const arch of skyArches) {
        let added = 0;
        let guard = 0;
        while (added < arch.count && guard < arch.count * 8) {
          guard++;
          const lu = Math.random();
          const lv = Math.random();
          // 尖拱顶角内缩，避免靠近雕花石拱边缘
          const halfWidthAtV = lv < 0.36 ? 0.22 + (lv / 0.36) * 0.28 : 0.5;
          if (Math.abs(lu - 0.5) > halfWidthAtV) continue;

          const u = arch.uMin + lu * (arch.uMax - arch.uMin);
          const v = arch.vMin + lv * (arch.vMax - arch.vMin);
          const sx = offsetX + u * drawW;
          const sy = offsetY + v * drawH;
          if (sx < 8 || sx > w - 8 || sy < 8 || sy > h - 8) continue;

          const roll = Math.random();
          const bright = added < Math.max(2, Math.round(arch.count * 0.28));
          stars.push({
            x: sx,
            y: sy,
            size: bright ? 3.0 + Math.random() * 2.4 : 1.5 + Math.random() * 1.6,
            phase: Math.random() * Math.PI * 2,
            speed: 0.012 + Math.random() * 0.02,
            alpha: bright ? 0.62 + Math.random() * 0.32 : 0.34 + Math.random() * 0.36,
            tone: roll > 0.78 ? 'gold' : roll > 0.34 ? 'ice' : 'silver',
          });
          added++;
        }
      }
    };

    const colorFor = (tone: Mote['tone'], dark: boolean) => {
      if (dark) {
        if (tone === 'teal') return '138, 206, 255';
        return tone === 'gold' ? '248, 212, 132' : '232, 242, 255';
      }
      // 日间阅览室：柔和日光金尘与象牙白光斑
      if (tone === 'teal') return '186, 224, 218';
      return tone === 'gold' ? '245, 215, 138' : '255, 248, 228';
    };

    const starColorFor = (tone: StarSparkle['tone']) => {
      if (tone === 'gold') return '255, 224, 152';
      if (tone === 'ice') return '178, 218, 255';
      return '242, 248, 255';
    };

    const drawStar = (x: number, y: number, size: number, rgb: string, alpha: number) => {
      if (alpha < 0.04) return;
      // 柔和星晕
      const halo = ctx.createRadialGradient(x, y, 0, x, y, size * 2.3);
      halo.addColorStop(0, `rgba(${rgb}, ${(alpha * 0.42).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(${rgb}, ${(alpha * 0.14).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, size * 2.3, 0, Math.PI * 2);
      ctx.fill();

      // 纤细四芒星尖
      const inner = Math.max(0.55, size * 0.14);
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.quadraticCurveTo(x + inner * 0.55, y - inner * 0.55, x + size, y);
      ctx.quadraticCurveTo(x + inner * 0.55, y + inner * 0.55, x, y + size);
      ctx.quadraticCurveTo(x - inner * 0.55, y + inner * 0.55, x - size, y);
      ctx.quadraticCurveTo(x - inner * 0.55, y - inner * 0.55, x, y - size);
      ctx.closePath();
      ctx.fill();

      // 中心星核微亮点
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.65, size * 0.16), 0, Math.PI * 2);
      ctx.fill();
    };

    const draw = () => {
      raf = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      const dark = document.documentElement.dataset.theme === 'dark';

      for (const m of motes) {
        m.phase += m.speed;
        m.x += m.vx + Math.sin(m.phase) * (m.bokeh ? 0.06 : 0.14);
        m.y += m.vy;
        if (m.y < -m.r * 2) {
          m.y = h + m.r * 2;
          m.x = Math.random() * w;
        }
        if (m.x < -m.r * 2) m.x = w + m.r * 2;
        if (m.x > w + m.r * 2) m.x = -m.r * 2;

        const px = m.x + pointerX * (m.bokeh ? 14 : 6);
        const py = m.y + pointerY * (m.bokeh ? 10 : 4);
        const pulse = 0.65 + 0.35 * Math.sin(m.phase * 1.4);
        const a = Math.min(0.95, m.alpha * pulse * (dark ? 1.28 : 1));
        const rgb = colorFor(m.tone, dark);

        if (m.bokeh) {
          const g = ctx.createRadialGradient(px, py, 0, px, py, m.r);
          g.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`);
          g.addColorStop(0.55, `rgba(${rgb}, ${(a * 0.42).toFixed(3)})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, m.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (dark) {
        for (const s of stars) {
          s.phase += s.speed;
          const wave = 0.5 + 0.5 * Math.sin(s.phase);
          const twinkle = 0.14 + 0.86 * Math.pow(wave, 2.2);
          const sx = s.x + pointerX * 2;
          const sy = s.y + pointerY * 1.5;
          drawStar(sx, sy, s.size * (0.85 + 0.25 * wave), starColorFor(s.tone), s.alpha * twinkle);
        }
      }

      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };

    rebuild();
    const ro = new ResizeObserver(rebuild);
    ro.observe(host);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries.some((e) => e.isIntersecting);
          if (visible) start();
          else if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          }
        },
        { threshold: 0.02 },
      );
      io.observe(host);
    }

    if (canHover()) {
      host.addEventListener(
        'pointermove',
        (e) => {
          const r = host.getBoundingClientRect();
          pointerX = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
          pointerY = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
        },
        { passive: true },
      );
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && visible) start();
    });

    start();
  });
}

export function initAtmosphere() {
  initFoilCards();
  initPuppetParallax();
  initSkylightDust();
}
