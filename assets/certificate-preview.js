/* Shared certificate lightbox with post-load proximity warming and image reuse. */
(() => {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const icons = {
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    external: '<path d="M13 5h6v6M19 5l-9 9M19 13v6H5V5h6"/>'
  };
  const icon = name => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
  const controls = name => 'cp-control cp-' + name;
  const maxZoom = 6;
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  let dialog, stage, title, meta, original, status, minus, plus, reset, closeButton, image;
  let activeLink, isClosing = false, visibleFrame = 0, closeTimer = 0;
  let previousOverflow, previousGutter;
  let scale = 1, offsetX = 0, offsetY = 0, fitWidth = 0, fitHeight = 0;
  const pointers = new Map();
  let outside = false;
  let resizeObserver, previewGeneration = 0;

  // Retain the original Image objects, not new requests or duplicate decoded images.
  // The browser can still reclaim decoded pixels under memory pressure.
  const imageCache = new Map();
  const maxCachedImages = 5;
  function cachedImage(url, foreground = false) {
    let record = imageCache.get(url);
    if (record) {
      // Refresh LRU order and promote a queued/background request on explicit interaction.
      imageCache.delete(url); imageCache.set(url, record);
      if (foreground) record.img.fetchPriority = 'high';
      return record;
    }
    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = foreground ? 'high' : 'low';
    record = { img, state: 'loading', ready: null, decoded: null };
    imageCache.set(url, record);
    record.ready = new Promise(resolve => {
      function finish(ok) {
        if (record.state !== 'loading') return;
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
        record.state = ok ? 'loaded' : 'error';
        if (!ok && imageCache.get(url) === record) imageCache.delete(url);
        resolve(ok);
      }
      const onLoad = () => finish(!!img.naturalWidth);
      const onError = () => finish(false);
      img.addEventListener('load', onLoad);
      img.addEventListener('error', onError);
      img.src = url;
      // Cached resources can complete before an asynchronous load event is delivered.
      if (img.complete && img.naturalWidth) finish(true);
    });
    record.decoded = record.ready.then(async ok => {
      if (!ok) return false;
      if (typeof img.decode !== 'function') return true;
      try { await img.decode(); return true; }
      catch { return false; } // A successful load remains usable even if decode() rejects.
    });
    for (const [key, old] of imageCache) {
      if (imageCache.size <= maxCachedImages) break;
      if (old !== record && old.img !== image && old.state !== 'loading') imageCache.delete(key);
    }
    return record;
  }

  // No speculative requests before window.load and an idle turn. Observe the
  // certificate cards themselves, so scrolling near a section warms just nearby images.
  const nearby = new Map();
  let warmingStarted = false, initialLoadFinished = false, idlePending = false, backgroundBusy = false;
  function canWarm() {
    const connection = navigator.connection;
    return initialLoadFinished && !document.hidden && !connection?.saveData &&
      connection?.effectiveType !== 'slow-2g' && connection?.effectiveType !== '2g';
  }
  function idle(task) {
    if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 1800 });
    else window.setTimeout(task, 120);
  }
  function distanceToViewport(element) {
    const r = element.getBoundingClientRect();
    return Math.max(0, r.top - window.innerHeight, -r.bottom);
  }
  function warmNearby() {
    if (!canWarm() || dialog?.open || backgroundBusy || idlePending) return;
    if (![...nearby.values()].some(url => !imageCache.has(url))) return;
    idlePending = true;
    idle(() => {
      idlePending = false;
      if (!canWarm() || dialog?.open || backgroundBusy) return;
      const candidates = [...nearby].filter(([, url]) => !imageCache.has(url));
      candidates.sort(([a], [b]) => distanceToViewport(a) - distanceToViewport(b));
      if (!candidates.length) return;
      const [element, url] = candidates[0];
      backgroundBusy = true;
      const record = cachedImage(url);
      // Do not endlessly retry broken assets in the speculative queue, and do
      // not let a stalled off-DOM decode block all subsequent requests.
      let timer;
      Promise.race([record.decoded, new Promise(resolve => {
        timer = window.setTimeout(() => resolve(false), 12000);
      })]).then(() => {
        clearTimeout(timer);
        if (record.state === 'error') nearby.delete(element);
        backgroundBusy = false;
        warmNearby();
      });
    });
  }
  function startWarming() {
    if (warmingStarted) return;
    warmingStarted = true;
    initialLoadFinished = true;
    if ('IntersectionObserver' in window) {
      const targets = new Map();
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const url = targets.get(entry.target);
          if (!url) continue;
          if (entry.isIntersecting) nearby.set(entry.target, url);
          else nearby.delete(entry.target);
        }
        warmNearby();
      }, { rootMargin: '600px 0px', threshold: 0 });
      document.querySelectorAll('a[href]').forEach(link => {
        const url = certificateURL(link);
        if (!url) return;
        const target = link.closest('article') || link;
        targets.set(target, url.href); observer.observe(target);
      });
    }
  }
  function warmIntent(e) {
    if (!canWarm() || dialog?.open || (e.type === 'pointerover' && e.pointerType === 'touch')) return;
    const url = certificateURL(e.target.closest?.('a[href]'));
    if (url) cachedImage(url.href, e.type === 'pointerdown');
  }


  function build() {
    dialog = document.createElement('dialog');
    dialog.id = 'certificate-preview';
    dialog.setAttribute('aria-labelledby', 'cp-title');
    dialog.innerHTML = '<div class="cp-panel">' +
      '<div class="cp-header"><div class="cp-heading"><h2 class="cp-title" id="cp-title"></h2><p class="cp-meta"></p></div>' +
      '<button class="' + controls('close') + '" type="button" aria-label="Close certificate preview" title="Close (Esc)" autofocus>' + icon('close') + '</button></div>' +
      '<div class="cp-stage" tabindex="0" aria-label="Certificate image; use plus and minus to zoom, arrow keys to pan"><p class="cp-status" role="status">Loading certificate…</p></div>' +
      '<div class="cp-footer"><div class="cp-zoom" role="group" aria-label="Zoom controls">' +
      '<button class="' + controls('minus') + '" type="button" aria-label="Zoom out" title="Zoom out">' + icon('minus') + '</button>' +
      '<button class="' + controls('reset') + '" type="button" aria-label="Reset zoom to fit" title="Reset zoom to fit">100%</button>' +
      '<button class="' + controls('plus') + '" type="button" aria-label="Zoom in" title="Zoom in">' + icon('plus') + '</button>' +
      '</div><a class="' + controls('original') + '" target="_blank" rel="noopener noreferrer" aria-label="Open original image in a new tab" title="Open original image in a new tab"><span>Open original</span>' + icon('external') + '</a></div></div>';
    document.body.append(dialog);
    const get = name => dialog.querySelector('.cp-' + name);
    stage = get('stage'); title = get('title'); meta = get('meta'); original = get('original');
    status = get('status'); minus = get('minus'); plus = get('plus'); reset = get('reset'); closeButton = get('close');

    closeButton.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
    dialog.addEventListener('close', cleanup);
    dialog.addEventListener('pointerdown', e => { outside = e.target === dialog; });
    dialog.addEventListener('click', e => {
      if (outside && e.target === dialog) dismiss();
      outside = false;
    });
    minus.addEventListener('click', () => zoomAt(scale / 1.4));
    plus.addEventListener('click', () => zoomAt(scale * 1.4));
    reset.addEventListener('click', resetZoom);
    stage.addEventListener('wheel', e => {
      if (!fitWidth) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1);
      const point = relative(e.clientX, e.clientY);
      zoomAt(scale * Math.exp(-delta * .0025), point.x, point.y);
    }, { passive: false });
    stage.addEventListener('dblclick', e => {
      if (!fitWidth) return;
      const p = relative(e.clientX, e.clientY);
      zoomAt(scale > 1.01 ? 1 : 2.5, p.x, p.y);
    });
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('lostpointercapture', endPointer);
    dialog.addEventListener('keydown', onKeyDown);
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => { if (dialog.open && fitWidth) fit(); });
      resizeObserver.observe(stage);
    } else {
      window.addEventListener('resize', () => { if (dialog.open && fitWidth) fit(); });
    }
  }

  function relative(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 };
  }
  function fit() {
    if (!image?.naturalWidth || !stage.clientWidth || !stage.clientHeight) return;
    const factor = Math.min(Math.max(1, stage.clientWidth - 24) / image.naturalWidth,
      Math.max(1, stage.clientHeight - 24) / image.naturalHeight, 1);
    fitWidth = image.naturalWidth * factor; fitHeight = image.naturalHeight * factor;
    image.style.width = fitWidth + 'px'; image.style.height = fitHeight + 'px';
    render();
  }
  function render() {
    const limitX = Math.max(0, (fitWidth * scale - stage.clientWidth) / 2);
    const limitY = Math.max(0, (fitHeight * scale - stage.clientHeight) / 2);
    offsetX = clamp(offsetX, -limitX, limitX); offsetY = clamp(offsetY, -limitY, limitY);
    if (image) image.style.transform = 'translate(-50%, -50%) translate(' + offsetX + 'px, ' + offsetY + 'px) scale(' + scale + ')';
    stage.classList.toggle('is-zoomed', scale > 1.001);
    minus.disabled = !fitWidth || scale <= 1.001; plus.disabled = !fitWidth || scale >= maxZoom - .001;
    reset.disabled = !fitWidth; reset.textContent = Math.round(scale * 100) + '%';
  }
  function zoomAt(next, ax = 0, ay = 0, bx = ax, by = ay) {
    if (!fitWidth) return;
    next = clamp(next, 1, maxZoom);
    const ratio = next / scale;
    offsetX = bx - (ax - offsetX) * ratio; offsetY = by - (ay - offsetY) * ratio;
    scale = next; render();
  }
  function resetZoom() { scale = 1; offsetX = offsetY = 0; render(); }
  function onPointerDown(e) {
    if (!fitWidth || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (pointers.size >= 2) return;
    pointers.set(e.pointerId, relative(e.clientX, e.clientY));
    stage.setPointerCapture(e.pointerId);
    if (scale > 1 || pointers.size === 2) stage.classList.add('is-dragging');
  }
  function onPointerMove(e) {
    if (!pointers.has(e.pointerId) || !fitWidth) return;
    const before = [...pointers.values()];
    pointers.set(e.pointerId, relative(e.clientX, e.clientY));
    const after = [...pointers.values()];
    if (before.length === 2) {
      const distance = p => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      const midpoint = p => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 });
      const a = midpoint(before), b = midpoint(after);
      if (distance(before) > 1) zoomAt(scale * distance(after) / distance(before), a.x, a.y, b.x, b.y);
    } else if (scale > 1) {
      offsetX += after[0].x - before[0].x; offsetY += after[0].y - before[0].y;
      render();
    }
  }
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) stage.classList.remove('is-dragging');
  }
  function onKeyDown(e) {
    if (!fitWidth || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === '+' || e.key === '=') zoomAt(scale * 1.4);
    else if (e.key === '-') zoomAt(scale / 1.4);
    else if (e.key === '0') resetZoom();
    else if (scale > 1 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      if (e.key === 'ArrowUp') offsetY += 50;
      if (e.key === 'ArrowDown') offsetY -= 50;
      if (e.key === 'ArrowLeft') offsetX += 50;
      if (e.key === 'ArrowRight') offsetX -= 50;
      render();
    } else return;
    e.preventDefault();
  }
  function lockScroll() {
    const root = document.documentElement;
    previousOverflow = root.style.overflow; previousGutter = root.style.scrollbarGutter;
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
  }
  function cleanup() {
    cancelAnimationFrame(visibleFrame); clearTimeout(closeTimer);
    const root = document.documentElement;
    root.style.overflow = previousOverflow ?? ''; root.style.scrollbarGutter = previousGutter ?? '';
    pointers.clear(); stage.classList.remove('is-dragging');
    isClosing = false; dialog.classList.remove('is-visible');
    previewGeneration++;
    image?.remove(); image = null;
    warmNearby();
    const link = activeLink; activeLink = null;
    link?.focus({ preventScroll: true });
  }
  function dismiss() {
    if (!dialog?.open || isClosing) return;
    isClosing = true; cancelAnimationFrame(visibleFrame);
    dialog.classList.remove('is-visible');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) dialog.close();
    else closeTimer = window.setTimeout(() => dialog.close(), 260);
  }
  function open(link, url) {
    if (!dialog) build();
    if (dialog.open || isClosing) return;
    const card = link.closest('article');
    title.textContent = card?.querySelector('h3')?.textContent.trim() || 'Certificate';
    meta.textContent = card?.querySelector('.meta, .eyebrow')?.textContent.trim() || '';
    original.href = url.href;
    activeLink = link; fitWidth = fitHeight = 0; scale = 1; offsetX = offsetY = 0;
    status.textContent = 'Loading certificate…'; status.hidden = false;
    const generation = ++previewGeneration;
    const record = cachedImage(url.href, true);
    const nextImage = record.img;
    nextImage.className = 'cp-image'; nextImage.alt = title.textContent + (meta.textContent ? ' — ' + meta.textContent : '');
    nextImage.draggable = false; nextImage.hidden = true;
    image = nextImage; stage.append(nextImage);
    function settle(ok) {
      if (generation !== previewGeneration || image !== nextImage || !dialog.open || isClosing) return;
      if (ok && nextImage.naturalWidth) {
        fit(); nextImage.hidden = false; status.hidden = true;
      } else {
        status.textContent = 'Unable to load the certificate. Try opening the original image.';
      }
    }
    dialog.showModal(); lockScroll(); render();
    closeButton.focus({ preventScroll: true });
    // Allow the closed state to paint before starting its transition.
    visibleFrame = requestAnimationFrame(() => {
      visibleFrame = requestAnimationFrame(() => {
        if (dialog.open && !isClosing) dialog.classList.add('is-visible');
      });
    });
    // A warmed image is already loaded and is shown before the popup's first paint.
    // For a cold or in-flight image, share its existing load promise.
    if (record.state === 'loaded') settle(true);
    else if (record.state === 'error') settle(false);
    else record.ready.then(settle);
  }
  function certificateURL(link) {
    if (!link || link.closest('#certificate-preview') || link.hasAttribute('download')) return null;
    let url;
    try { url = new URL(link.href, location.href); } catch { return null; }
    return url.origin === location.origin && /^\/assets\/certificates\/[^/]+\.(?:webp|jpe?g|png|avif)$/i.test(url.pathname) ? url : null;
  }
  // The three pages render their links before the deferred script runs.
  document.querySelectorAll('a[href]').forEach(link => {
    if (certificateURL(link)) link.setAttribute('aria-haspopup', 'dialog');
  });
  // Defer background activity until the initial document and its resources finish.
  if (document.readyState === 'complete') idle(startWarming);
  else window.addEventListener('load', () => idle(startWarming), { once: true });
  document.addEventListener('visibilitychange', warmNearby);
  document.addEventListener('pointerover', warmIntent, { passive: true });
  document.addEventListener('pointerdown', warmIntent, { passive: true });
  document.addEventListener('focusin', warmIntent);
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.('a[href]');
    const url = certificateURL(link);
    if (!url) return;
    e.preventDefault(); open(link, url);
  });
})();
