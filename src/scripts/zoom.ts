/* Image zoom viewer: clicking a figure opens it in a modal with a FLIP
   transition from its inline spot, then supports stepped zoom and panning. */

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ZoomState {
  scale: number;
  x: number;
  y: number;
}

interface DragState {
  id: number;
  startX: number;
  startY: number;
  baseX: number;
  baseY: number;
  moved: boolean;
}

interface Viewer {
  dialog: HTMLDialogElement;
  top: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLElement;
  img: HTMLImageElement;
  bottom: HTMLElement;
  caption: HTMLElement;
  hint: HTMLElement;
  zoomOut: HTMLButtonElement;
  zoomIn: HTMLButtonElement;
  level: HTMLButtonElement;
  close: HTMLButtonElement;
}

const ZOOM_TRIGGER_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.2-4.2"/><path d="M8 11h6"/><path d="M11 8v6"/></svg>';
const ZOOM_OUT_ICON =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.2-4.2"/><path d="M8 11h6"/></svg>';
const ZOOM_IN_ICON =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.2-4.2"/><path d="M8 11h6"/><path d="M11 8v6"/></svg>';
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

const figures = Array.from(document.querySelectorAll<HTMLElement>('figure.figure-zoomable'));

if (figures.length) {
  const root = document.documentElement;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ZOOM_LEVELS = [1, 1.5, 2, 3, 4];
  const MAX_SCALE = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];

  let ui: Viewer | null = null;
  let state: ZoomState = { scale: 1, x: 0, y: 0 };
  let sourceImg: HTMLImageElement | null = null;
  let sourceFigure: HTMLElement | null = null;
  let lastTrigger: HTMLElement | null = null;
  let drag: DragState | null = null;
  let suppressClick = false;
  let closing = false;
  let session = 0;

  function visibleRect(img: HTMLImageElement, figure: HTMLElement): Rect {
    const r = img.getBoundingClientRect();
    let left = r.left;
    let top = r.top;
    let right = r.right;
    let bottom = r.bottom;
    const clip = figure.querySelector<HTMLElement>('.figure-scroll');
    if (clip) {
      const c = clip.getBoundingClientRect();
      left = Math.max(left, c.left);
      top = Math.max(top, c.top);
      right = Math.min(right, c.right);
      bottom = Math.min(bottom, c.bottom);
    }
    left = Math.max(left, 0);
    top = Math.max(top, 0);
    right = Math.min(right, window.innerWidth);
    bottom = Math.min(bottom, window.innerHeight);
    if (right - left < 4 || bottom - top < 4) {
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    return { left, top, width: right - left, height: bottom - top };
  }

  function writeStyle() {
    if (!ui) return;
    ui.img.style.setProperty('--zoom-scale', String(state.scale));
    ui.img.style.setProperty('--zoom-x', `${state.x}px`);
    ui.img.style.setProperty('--zoom-y', `${state.y}px`);
  }

  function clampPan() {
    if (!ui) return;
    const maxX = Math.max(0, (ui.img.offsetWidth * state.scale - ui.canvas.clientWidth) / 2);
    const maxY = Math.max(0, (ui.img.offsetHeight * state.scale - ui.canvas.clientHeight) / 2);
    state.x = Math.min(maxX, Math.max(-maxX, state.x));
    state.y = Math.min(maxY, Math.max(-maxY, state.y));
  }

  function updateControls() {
    if (!ui) return;
    const pct = `${Math.round(state.scale * 100)}%`;
    const zoomed = state.scale > 1.001;
    ui.level.textContent = pct;
    ui.level.setAttribute(
      'aria-label',
      zoomed ? `Reset zoom to fit, currently ${pct}` : 'Zoom level 100 percent',
    );
    ui.zoomOut.disabled = !zoomed;
    ui.zoomIn.disabled = state.scale >= MAX_SCALE - 0.001;
    ui.hint.textContent = zoomed ? 'Drag to pan, click image to fit' : 'Click image to zoom';
  }

  function paint(instant = false) {
    if (!ui) return;
    if (instant) {
      ui.img.classList.add('is-instant');
      writeStyle();
      void ui.img.offsetWidth;
      requestAnimationFrame(() => ui?.img.classList.remove('is-instant'));
    } else {
      writeStyle();
    }
    ui.img.classList.toggle('is-zoomed', state.scale > 1.001);
    updateControls();
  }

  function setScale(
    nextScale: number,
    anchorX?: number,
    anchorY?: number,
    instant = false,
  ) {
    if (!ui) return;
    const next = Math.min(MAX_SCALE, Math.max(1, nextScale));
    if (Math.abs(next - state.scale) < 0.001) return;

    const rect = ui.canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const ax = (anchorX ?? centerX) - centerX;
    const ay = (anchorY ?? centerY) - centerY;
    const ratio = next / state.scale;
    state.x = state.x + (ax - state.x) * (1 - ratio);
    state.y = state.y + (ay - state.y) * (1 - ratio);
    state.scale = next;

    if (state.scale <= 1.001) {
      state.scale = 1;
      state.x = 0;
      state.y = 0;
    } else {
      clampPan();
    }
    paint(instant);
  }

  function zoomStep(direction: 1 | -1) {
    if (direction > 0) {
      const next = ZOOM_LEVELS.find((level) => level > state.scale + 0.01) ?? MAX_SCALE;
      setScale(next);
    } else {
      const next =
        [...ZOOM_LEVELS].reverse().find((level) => level < state.scale - 0.01) ?? 1;
      setScale(next);
    }
  }

  function animateChromeIn(viewer: Viewer) {
    if (motionQuery.matches) return;
    const ease = 'cubic-bezier(0.22, 0.8, 0.28, 1)';
    viewer.top.animate(
      [
        { opacity: 0, transform: 'translateY(-8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 280, delay: 70, easing: ease, fill: 'backwards' },
    );
    viewer.bottom.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 280, delay: 90, easing: ease, fill: 'backwards' },
    );
  }

  function createViewer(): Viewer {
    const dialog = document.createElement('dialog');
    dialog.className = 'zoom';
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-label', 'Image preview');
    dialog.setAttribute('data-pagefind-ignore', '');
    dialog.innerHTML = `
      <div class="zoom__top">
        <span class="zoom__eyebrow" aria-hidden="true">Image preview</span>
        <div class="zoom__tools" role="group" aria-label="Image controls">
          <button type="button" class="zoom__btn" data-zoom-out aria-label="Zoom out">${ZOOM_OUT_ICON}</button>
          <button type="button" class="zoom__level" data-zoom-level aria-label="Zoom level 100 percent">100%</button>
          <button type="button" class="zoom__btn" data-zoom-in aria-label="Zoom in">${ZOOM_IN_ICON}</button>
          <span class="zoom__divider" aria-hidden="true"></span>
          <button type="button" class="zoom__btn" data-zoom-close aria-label="Close image preview">${CLOSE_ICON}</button>
        </div>
      </div>
      <div class="zoom__stage" data-zoom-stage>
        <div class="zoom__canvas" data-zoom-canvas>
          <img class="zoom__img" data-zoom-img alt="" decoding="async" draggable="false" />
        </div>
      </div>
      <div class="zoom__bottom">
        <p class="zoom__caption" data-zoom-caption></p>
        <p class="zoom__hint" data-zoom-hint>Click image to zoom</p>
      </div>
    `;
    document.body.append(dialog);

    const q = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;
    const viewer: Viewer = {
      dialog,
      top: q<HTMLElement>('.zoom__top'),
      stage: q<HTMLElement>('[data-zoom-stage]'),
      canvas: q<HTMLElement>('[data-zoom-canvas]'),
      img: q<HTMLImageElement>('[data-zoom-img]'),
      bottom: q<HTMLElement>('.zoom__bottom'),
      caption: q<HTMLElement>('[data-zoom-caption]'),
      hint: q<HTMLElement>('[data-zoom-hint]'),
      zoomOut: q<HTMLButtonElement>('[data-zoom-out]'),
      zoomIn: q<HTMLButtonElement>('[data-zoom-in]'),
      level: q<HTMLButtonElement>('[data-zoom-level]'),
      close: q<HTMLButtonElement>('[data-zoom-close]'),
    };

    viewer.zoomOut.addEventListener('click', () => zoomStep(-1));
    viewer.zoomIn.addEventListener('click', () => zoomStep(1));
    viewer.level.addEventListener('click', () => setScale(1));
    viewer.close.addEventListener('click', () => closeViewer());

    viewer.stage.addEventListener('click', (event) => {
      if (event.target === viewer.stage || event.target === viewer.canvas) closeViewer();
    });

    viewer.stage.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
        setScale(Math.round(state.scale * factor * 100) / 100, event.clientX, event.clientY);
      },
      { passive: false },
    );

    viewer.img.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (state.scale <= 1.001) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        baseX: state.x,
        baseY: state.y,
        moved: false,
      };
      viewer.img.setPointerCapture(event.pointerId);
    });

    viewer.img.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true;
        viewer.img.classList.add('is-dragging');
      }
      if (!drag.moved) return;
      state.x = drag.baseX + dx;
      state.y = drag.baseY + dy;
      clampPan();
      paint();
    });

    const endDrag = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = drag.moved;
      if (viewer.img.hasPointerCapture(event.pointerId)) {
        viewer.img.releasePointerCapture(event.pointerId);
      }
      drag = null;
      viewer.img.classList.remove('is-dragging');
      if (moved) {
        suppressClick = true;
        window.setTimeout(() => {
          suppressClick = false;
        }, 80);
      }
    };
    viewer.img.addEventListener('pointerup', endDrag);
    viewer.img.addEventListener('pointercancel', endDrag);

    viewer.img.addEventListener('click', (event) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (state.scale > 1.001) {
        setScale(1);
      } else {
        setScale(2, event.clientX, event.clientY);
      }
    });

    viewer.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeViewer();
    });

    viewer.dialog.addEventListener('keydown', (event) => {
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomStep(1);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomStep(-1);
      } else if (event.key === '0') {
        event.preventDefault();
        setScale(1);
      } else if (event.key.startsWith('Arrow') && state.scale > 1.001) {
        event.preventDefault();
        const step = 48;
        if (event.key === 'ArrowLeft') state.x += step;
        if (event.key === 'ArrowRight') state.x -= step;
        if (event.key === 'ArrowUp') state.y += step;
        if (event.key === 'ArrowDown') state.y -= step;
        clampPan();
        paint();
      }
    });

    window.addEventListener('resize', () => {
      if (!ui || !ui.dialog.open || closing) return;
      clampPan();
      paint(true);
    });

    return viewer;
  }

  function ensureViewer(): Viewer {
    if (!ui) ui = createViewer();
    return ui;
  }

  function waitForImage(img: HTMLImageElement) {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  }

  async function openViewer(
    figure: HTMLElement,
    trigger: HTMLElement,
    img: HTMLImageElement,
  ) {
    const src = img.currentSrc || img.src;
    if (!src) return;
    const viewer = ensureViewer();
    if (viewer.dialog.open || closing) return;

    const request = ++session;
    sourceFigure = figure;
    sourceImg = img;
    lastTrigger = trigger;
    state = { scale: 1, x: 0, y: 0 };

    viewer.img.getAnimations().forEach((animation) => animation.cancel());
    viewer.img.classList.remove('is-instant', 'is-dragging', 'is-zoomed');
    writeStyle();

    viewer.img.alt = img.alt || '';
    viewer.img.src = src;
    viewer.caption.textContent =
      figure.querySelector('figcaption')?.textContent?.trim() || img.alt || '';
    viewer.dialog.classList.remove('is-closing');
    viewer.dialog.setAttribute(
      'aria-label',
      img.alt ? `Image preview: ${img.alt}` : 'Image preview',
    );
    updateControls();

    viewer.dialog.showModal();
    root.classList.add('is-zoom-open');
    viewer.dialog.focus({ preventScroll: true });

    await waitForImage(viewer.img);
    if (request !== session || !viewer.dialog.open || closing) return;
    writeStyle();

    animateChromeIn(viewer);

    if (motionQuery.matches || !sourceImg || !sourceFigure) return;
    const srcRect = visibleRect(sourceImg, sourceFigure);
    const dstRect = viewer.img.getBoundingClientRect();
    if (srcRect.width <= 0 || dstRect.width <= 0) return;

    const dx = srcRect.left + srcRect.width / 2 - (dstRect.left + dstRect.width / 2);
    const dy = srcRect.top + srcRect.height / 2 - (dstRect.top + dstRect.height / 2);
    const sx = srcRect.width / dstRect.width;
    const sy = srcRect.height / dstRect.height;
    const animation = viewer.img.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          borderRadius: '14px',
        },
        { transform: 'translate(0px, 0px) scale(1, 1)', borderRadius: '10px' },
      ],
      { duration: 360, easing: 'cubic-bezier(0.22, 0.9, 0.28, 1)' },
    );
    animation.finished
      .catch(() => undefined)
      .finally(() => {
        animation.cancel();
      });
  }

  function closeViewer(immediate = false) {
    const viewer = ui;
    if (!viewer || !viewer.dialog.open || closing) return;
    closing = true;
    session += 1;

    const finish = () => {
      if (!viewer.dialog.open) {
        closing = false;
        return;
      }
      viewer.img.getAnimations().forEach((animation) => animation.cancel());
      viewer.top.getAnimations().forEach((animation) => animation.cancel());
      viewer.bottom.getAnimations().forEach((animation) => animation.cancel());
      viewer.dialog.classList.remove('is-closing');
      viewer.dialog.close();
      root.classList.remove('is-zoom-open');
      state = { scale: 1, x: 0, y: 0 };
      viewer.img.classList.remove('is-zoomed', 'is-dragging');
      viewer.img.classList.add('is-instant');
      writeStyle();
      requestAnimationFrame(() => ui?.img.classList.remove('is-instant'));

      const returnTo =
        lastTrigger ??
        sourceFigure?.querySelector<HTMLElement>('.figure-zoom') ??
        null;
      sourceImg = null;
      sourceFigure = null;
      lastTrigger = null;
      closing = false;
      if (returnTo && document.contains(returnTo)) {
        returnTo.focus({ preventScroll: true });
      }
    };

    if (immediate || motionQuery.matches || !sourceImg || !sourceFigure) {
      finish();
      return;
    }

    // If the image is zoomed, return to fit first so the FLIP starts from the
    // fitted frame, then fly it back into the inline figure.
    if (state.scale > 1.001) {
      state = { scale: 1, x: 0, y: 0 };
      paint(true);
      void viewer.img.offsetWidth;
    }

    const source = visibleRect(sourceImg, sourceFigure);
    const dst = viewer.img.getBoundingClientRect();
    viewer.dialog.classList.add('is-closing');

    viewer.top.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(-6px)' },
      ],
      { duration: 200, easing: 'ease', fill: 'forwards' },
    );
    viewer.bottom.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(6px)' },
      ],
      { duration: 200, easing: 'ease', fill: 'forwards' },
    );

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      finish();
    };

    if (source.width <= 0 || dst.width <= 0) {
      window.setTimeout(done, 160);
      return;
    }

    const dx = source.left + source.width / 2 - (dst.left + dst.width / 2);
    const dy = source.top + source.height / 2 - (dst.top + dst.height / 2);
    const sx = source.width / dst.width;
    const sy = source.height / dst.height;
    const animation = viewer.img.animate(
      [
        { transform: 'translate(0px, 0px) scale(1, 1)', borderRadius: '10px' },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          borderRadius: '14px',
        },
      ],
      { duration: 280, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    );
    animation.finished.then(done).catch(done);
    window.setTimeout(done, 380);
  }

  figures.forEach((figure) => {
    const img = figure.querySelector<HTMLImageElement>('img');
    if (!img) return;
    const scroll = figure.querySelector<HTMLElement>('.figure-scroll');

    let trigger = figure.querySelector<HTMLElement>('.figure-zoom');
    if (!trigger) {
      trigger = document.createElement('a');
      trigger.className = 'figure-zoom';
      trigger.setAttribute('href', img.currentSrc || img.src);
      trigger.setAttribute('title', 'Zoom image');
      trigger.setAttribute(
        'aria-label',
        img.alt ? `Open full-size image: ${img.alt}` : 'Open full-size image',
      );
      trigger.innerHTML = ZOOM_TRIGGER_ICON;
      figure.querySelector('.figure-frame')?.append(trigger);
    }
    const triggerEl = trigger;

    triggerEl.addEventListener('click', (event) => {
      const click = event as MouseEvent;
      if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey || click.button !== 0) {
        return;
      }
      event.preventDefault();
      openViewer(figure, triggerEl, img);
    });

    let downX = 0;
    let downY = 0;
    let panned = false;
    if (scroll) {
      scroll.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        downX = event.clientX;
        downY = event.clientY;
        panned = false;
      });
      scroll.addEventListener('pointermove', (event) => {
        if (!panned && event.buttons && Math.hypot(event.clientX - downX, event.clientY - downY) > 8) {
          panned = true;
        }
      });
    }

    img.addEventListener('click', () => {
      if (panned) {
        panned = false;
        return;
      }
      openViewer(figure, triggerEl, img);
    });
  });
}
