import { atlasApproximateLocations, continentSize, storyFrame, storyStage } from '../data/atlas-map';

interface Point {
  x: number;
  y: number;
}

interface MapPin extends Point {
  button: HTMLButtonElement;
}

const frameCenter = {
  x: (storyFrame.x + storyFrame.width / 2) / continentSize.width,
  y: (storyFrame.y + storyFrame.height / 2) / continentSize.height,
};

const zoomStep = 1.28;

// 雾幕与标牌先退，详图完全消失后才揭开底图。每层都读取动画中的倍率。
const layerFades = {
  mask: [.34, .55],
  detail: [.57, .71],
  note: [.72, .95],
  veil: [.73, .995],
} as const;

function continentalPoint(point: Point): Point {
  return {
    x: (storyStage.x + storyStage.width * point.x / 100) / continentSize.width,
    y: (storyStage.y + storyStage.height * point.y / 100) / continentSize.height,
  };
}

function bindAtlas(atlas: HTMLElement, viewport: HTMLElement, canvas: HTMLElement, stage: HTMLElement) {
  const zoomIn = atlas.querySelector<HTMLButtonElement>('[data-zoom-in]');
  const zoomOut = atlas.querySelector<HTMLButtonElement>('[data-zoom-out]');
  const zoomValue = atlas.querySelector<HTMLOutputElement>('[data-zoom-val]');
  const storyResetBtn = atlas.querySelector<HTMLButtonElement>('[data-zoom-reset]');
  const overviewBtn = atlas.querySelector<HTMLButtonElement>('[data-zoom-overview]');
  const workbench = viewport.closest<HTMLElement>('section');
  const layerButtons = [...atlas.querySelectorAll<HTMLButtonElement>('[data-layer-toggle]')];
  const layers = [...atlas.querySelectorAll('[data-layer]')];
  const engravings = [...stage.querySelectorAll<SVGGElement>('[data-engraving-id]')];
  const engravingById = new Map(engravings.map(el => [el.dataset.engravingId, el]));
  const regions = [...stage.querySelectorAll<HTMLElement>('[data-atlas-region-id]')];
  const areaMarker = stage.querySelector<HTMLElement>('[data-atlas-area]');
  const locations = new Map([...atlas.querySelectorAll<HTMLButtonElement>('[data-locate-id]')]
    .map(button => [button.dataset.locateId, button]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const pins = new Map<string, MapPin>();
  for (const button of stage.querySelectorAll<HTMLButtonElement>('[data-pin-id]')) {
    const { pinId, mapX, mapY } = button.dataset;
    const x = Number(mapX);
    const y = Number(mapY);
    if (pinId && Number.isFinite(x) && Number.isFinite(y)) pins.set(pinId, { button, x, y });
  }

  const dossier = {
    description: atlas.querySelector<HTMLElement>('[data-d-region]'),
    title: atlas.querySelector<HTMLElement>('[data-d-title]'),
    original: atlas.querySelector<HTMLElement>('[data-d-orig]'),
    epithet: atlas.querySelector<HTMLElement>('[data-d-epithet]'),
    summary: atlas.querySelector<HTMLElement>('[data-d-summary]'),
    note: atlas.querySelector<HTMLElement>('[data-d-note]'),
    link: atlas.querySelector<HTMLAnchorElement>('[data-d-link]'),
  };

  function measure() {
    const viewWidth = viewport.clientWidth;
    const viewHeight = viewport.clientHeight;
    const artWidth = canvas.clientWidth;
    const artHeight = canvas.clientHeight;
    const stageScale = artWidth && artHeight
      ? Math.max(1, Math.min(
        viewWidth * continentSize.width / (storyFrame.width * artWidth),
        viewHeight * continentSize.height / (storyFrame.height * artHeight),
      ))
      : 1;
    return { viewWidth, viewHeight, artWidth, artHeight, stageScale, maxScale: stageScale * 2.6 };
  }

  let size = measure();
  let scale = size.stageScale;
  let offsetX = 0;
  let offsetY = 0;
  let framingStage = true;
  let selected = atlas.querySelector<HTMLButtonElement>('[data-locate-id][aria-current="location"]');

  function fitOffset(offset: number, viewSize: number, artSize: number) {
    const spare = viewSize - artSize * scale;
    return spare >= 0 ? spare / 2 : Math.min(0, Math.max(spare, offset));
  }

  function render(duration = 0) {
    if (!size.artWidth || !size.artHeight) return;
    offsetX = fitOffset(offsetX, size.viewWidth, size.artWidth);
    offsetY = fitOffset(offsetY, size.viewHeight, size.artHeight);
    const animate = duration > 0 && !reducedMotion.matches;
    canvas.classList.toggle('is-moving', animate);
    if (animate) canvas.style.setProperty('--atlas-camera-duration', duration + 'ms');
    canvas.style.transform = 'translate3d(' + offsetX + 'px,' + offsetY + 'px,0) scale(' + scale + ')';
    canvas.style.setProperty('--atlas-zoom', String(scale));
    canvas.style.setProperty('--atlas-story-zoom', String(size.stageScale));
    canvas.style.setProperty('--atlas-map-unit', String(size.artWidth / continentSize.width));
    canvas.style.setProperty('--atlas-stage-layout-width', size.artWidth * storyStage.width / continentSize.width + 'px');
    for (const [layer, [start, end]] of Object.entries(layerFades)) {
      canvas.style.setProperty('--atlas-' + layer + '-opacity', `clamp(0, (var(--atlas-zoom) / ${size.stageScale} - ${start}) / ${end - start}, 1)`);
    }
    const stageRatio = scale / size.stageScale;
    stage.inert = stageRatio <= layerFades.note[0];
    viewport.classList.toggle('is-zoomed', scale > 1);
    const isOverview = scale <= 1.02;
    const relative = Math.round(stageRatio * 100);
    const zoomText = isOverview ? '全景' : relative + '%';
    if (zoomValue && zoomValue.value !== zoomText) zoomValue.value = zoomText;
    storyResetBtn?.setAttribute('aria-pressed', String(!isOverview && stageRatio >= layerFades.note[0]));
    overviewBtn?.setAttribute('aria-pressed', String(isOverview));
    if (zoomIn) zoomIn.disabled = scale >= size.maxScale;
    if (zoomOut) zoomOut.disabled = scale <= 1;
  }

  function clampScale(target: number) {
    return Math.min(size.maxScale, Math.max(1, target));
  }

  function zoomAt(target: number, pointer?: Point) {
    const next = clampScale(target);
    if (next === scale) return;
    const x = pointer?.x ?? size.viewWidth / 2;
    const y = pointer?.y ?? size.viewHeight / 2;
    const ratio = next / scale;
    framingStage = false;
    offsetX = x - (x - offsetX) * ratio;
    offsetY = y - (y - offsetY) * ratio;
    scale = next;
    render(pointer ? 160 : 340);
  }

  function center(point: Point, nextScale = scale, smooth = true) {
    scale = nextScale;
    offsetX = size.viewWidth / 2 - size.artWidth * point.x * scale;
    offsetY = size.viewHeight / 2 - size.artHeight * point.y * scale;
    render(smooth ? 340 : 0);
  }

  function frameStory(smooth = true) {
    framingStage = true;
    center(frameCenter, size.stageScale, smooth);
  }

  function frameContinent() {
    framingStage = false;
    center({ x: .5, y: .5 }, 1);
  }

  function setLayer(name: string, visible: boolean) {
    for (const layer of layers) {
      if (layer.getAttribute('data-layer') === name) layer.toggleAttribute('hidden', !visible);
    }
    layerButtons.find(button => button.dataset.layerToggle === name)?.setAttribute('aria-pressed', String(visible));
  }

  function select(location: HTMLButtonElement) {
    const { locateTarget, placeDescription, placeName, placeOriginal, placeEpithet, placeSummary, placeNote, placeUrl } = location.dataset;
    selected?.removeAttribute('aria-current');
    selected = location;
    location.setAttribute('aria-current', 'location');
    for (const [pinId, item] of pins) {
      item.button.classList.toggle('is-selected', pinId === locateTarget);
      item.button.setAttribute('aria-pressed', String(pinId === locateTarget));
    }
    for (const stamp of engravings) stamp.classList.toggle('is-selected', stamp.dataset.engravingId === locateTarget);
    for (const region of regions) region.classList.toggle('is-selected', region.dataset.atlasRegionId === locateTarget);

    const area = locateTarget ? atlasApproximateLocations[locateTarget] : undefined;
    if (areaMarker) {
      areaMarker.hidden = !area;
      if (area) {
        areaMarker.style.left = area.x + '%';
        areaMarker.style.top = area.y + '%';
        areaMarker.style.width = area.width + '%';
      }
    }

    if (dossier.description) dossier.description.textContent = placeDescription ?? '';
    if (dossier.title) dossier.title.textContent = placeName ?? '';
    if (dossier.original) {
      dossier.original.textContent = placeOriginal ?? '';
      dossier.original.hidden = !placeOriginal;
    }
    if (dossier.epithet) {
      dossier.epithet.textContent = placeEpithet ? '「' + placeEpithet + '」' : '';
      dossier.epithet.hidden = !placeEpithet;
    }
    if (dossier.summary) dossier.summary.textContent = placeSummary ?? '';
    if (dossier.note) {
      dossier.note.textContent = placeNote ?? '';
      dossier.note.hidden = !placeNote;
    }
    if (dossier.link) {
      dossier.link.hidden = !placeUrl;
      if (placeUrl) dossier.link.href = placeUrl;
      else dossier.link.removeAttribute('href');
    }
  }

  function focusLocation(target?: string) {
    if (!target) return;
    const pin = pins.get(target);
    if (pin) {
      framingStage = false;
      setLayer('pins', true);
      center(continentalPoint(pin), Math.max(scale, size.stageScale * 1.55));
    } else if (target === 'atratnan-continent') {
      frameContinent();
    } else {
      setLayer(atlasApproximateLocations[target] ? 'pins' : 'regions', true);
      frameStory();
    }
    (pin?.button ?? viewport).focus({ preventScroll: true });
    workbench?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  for (const [id, pin] of pins) {
    const engraving = engravingById.get(id);
    pin.button.addEventListener('click', () => {
      const location = locations.get(id);
      if (location) select(location);
    });
    if (engraving) {
      pin.button.addEventListener('pointerenter', () => engraving.classList.add('is-hovered'));
      pin.button.addEventListener('pointerleave', () => engraving.classList.remove('is-hovered'));
      pin.button.addEventListener('focus', () => engraving.classList.add('is-hovered'));
      pin.button.addEventListener('blur', () => engraving.classList.remove('is-hovered'));
    }
  }
  for (const button of layerButtons) {
    button.addEventListener('click', () => {
      const name = button.dataset.layerToggle;
      if (name) setLayer(name, button.getAttribute('aria-pressed') !== 'true');
    });
  }
  for (const button of locations.values()) {
    button.addEventListener('click', () => {
      select(button);
      focusLocation(button.dataset.locateTarget);
    });
  }

  atlas.querySelector('[data-d-focus]')?.addEventListener('click', () => focusLocation(selected?.dataset.locateTarget));
  zoomIn?.addEventListener('click', () => zoomAt(scale * zoomStep));
  zoomOut?.addEventListener('click', () => zoomAt(scale / zoomStep));
  atlas.querySelector('[data-zoom-reset]')?.addEventListener('click', () => frameStory());
  atlas.querySelector('[data-zoom-overview]')?.addEventListener('click', frameContinent);

  function viewportPoint(event: MouseEvent): Point {
    const bounds = viewport.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left - viewport.clientLeft,
      y: event.clientY - bounds.top - viewport.clientTop,
    };
  }

  viewport.addEventListener('wheel', event => {
    if (event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? size.viewHeight : 1;
    const delta = Math.max(-160, Math.min(160, event.deltaY * unit));
    zoomAt(scale * Math.exp(-delta * .0024), viewportPoint(event));
  }, { passive: false });

  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case '+':
      case '=':
        zoomAt(scale * zoomStep);
        break;
      case '-':
        zoomAt(scale / zoomStep);
        break;
      case 'Home':
        frameStory();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
        if (scale === 1) return;
        if (event.key === 'ArrowLeft') offsetX += 48;
        if (event.key === 'ArrowRight') offsetX -= 48;
        if (event.key === 'ArrowUp') offsetY += 48;
        if (event.key === 'ArrowDown') offsetY -= 48;
        framingStage = false;
        render();
        break;
      default:
        return;
    }
    event.preventDefault();
  });

  viewport.addEventListener('focusin', event => {
    if (!(event.target instanceof HTMLButtonElement) || !event.target.matches(':focus-visible')) return;
    const id = event.target.dataset.pinId;
    const pin = id && pins.get(id);
    if (!pin) return;
    const point = continentalPoint(pin);
    const x = size.artWidth * point.x * scale + offsetX;
    const y = size.artHeight * point.y * scale + offsetY;
    if (x < 30 || y < 24 || x > size.viewWidth - 30 || y > size.viewHeight - 24) {
      framingStage = false;
      center(point);
    }
  });

  const pointers = new Map<number, Point>();
  let dragging = false;

  function capturePointer(id: number) {
    try {
      viewport.setPointerCapture(id);
    } catch {}
  }

  function gesture() {
    const [first, second] = pointers.values();
    if (!first) return;
    return second ? {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      span: Math.hypot(first.x - second.x, first.y - second.y),
    } : { ...first, span: 0 };
  }

  function startDrag() {
    dragging = true;
    viewport.classList.add('is-dragging');
    for (const id of pointers.keys()) capturePointer(id);
  }

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    const onPin = event.target instanceof Element && event.target.closest('button');
    if (event.pointerType !== 'touch' && (onPin || pointers.size)) return;
    pointers.set(event.pointerId, viewportPoint(event));
    if (!onPin) capturePointer(event.pointerId);
    if (pointers.size === 2) startDrag();
  });
  viewport.addEventListener('pointermove', event => {
    const from = pointers.get(event.pointerId);
    if (!from) return;
    const to = viewportPoint(event);
    if (!dragging && Math.hypot(to.x - from.x, to.y - from.y) < 5) return;
    const before = gesture()!;
    pointers.set(event.pointerId, to);
    const after = gesture()!;
    if (!dragging) startDrag();

    // 双指中心下的图面坐标在缩放与平移时保持不变。
    const next = before.span > 0 ? clampScale(scale * after.span / before.span) : scale;
    const ratio = next / scale;
    offsetX = after.x - (before.x - offsetX) * ratio;
    offsetY = after.y - (before.y - offsetY) * ratio;
    scale = next;
    framingStage = false;
    render();
  });
  function endPointer(event: PointerEvent) {
    if (!pointers.delete(event.pointerId) || pointers.size) return;
    dragging = false;
    viewport.classList.remove('is-dragging');
  }
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('lostpointercapture', event => {
    if (event.target === viewport) endPointer(event);
  });

  frameStory(false);
  new ResizeObserver(() => {
    const previous = size;
    size = measure();
    if (!size.artWidth || !size.artHeight) return;
    if (framingStage || !previous.artWidth || !previous.artHeight) {
      frameStory(false);
      return;
    }
    const point = {
      x: (previous.viewWidth / 2 - offsetX) / (previous.artWidth * scale),
      y: (previous.viewHeight / 2 - offsetY) / (previous.artHeight * scale),
    };
    center(point, Math.min(scale, size.maxScale), false);
  }).observe(viewport);
}

function bindGazetteer(atlas: HTMLElement) {
  const search = atlas.querySelector<HTMLInputElement>('[data-index-search]');
  if (!search) return;
  const entries = [...atlas.querySelectorAll<HTMLLIElement>('[data-index-name]')];
  const list = atlas.querySelector<HTMLUListElement>('#atlas-index-list');
  const count = atlas.querySelector<HTMLElement>('[data-index-count]');
  const empty = atlas.querySelector<HTMLElement>('[data-index-empty]');
  const results = atlas.querySelector<HTMLDetailsElement>('[data-index-results]');
  if (results && matchMedia('(max-width: 940px)').matches) results.open = false;

  function filterEntries(query: string) {
    const terms = query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const entry of entries) {
      entry.hidden = !terms.every(term => entry.dataset.indexName?.includes(term));
      if (!entry.hidden) matches++;
    }
    if (list) list.scrollTop = 0;
    if (count) count.textContent = matches + ' 处';
    if (empty) empty.hidden = matches !== 0;
    if (results && terms.length) results.open = true;
  }

  search.addEventListener('input', () => filterEntries(search.value));
  filterEntries(search.value);
}

for (const atlas of document.querySelectorAll<HTMLElement>('[data-atlas]')) {
  const viewport = atlas.querySelector<HTMLElement>('[data-atlas-viewport]');
  const canvas = atlas.querySelector<HTMLElement>('[data-atlas-canvas]');
  const stage = atlas.querySelector<HTMLElement>('[data-atlas-stage]');
  if (viewport && canvas && stage) bindAtlas(atlas, viewport, canvas, stage);
  bindGazetteer(atlas);
}
