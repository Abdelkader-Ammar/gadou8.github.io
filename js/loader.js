// Loader: the progress bar is the passport's outline. One thin silver line traces the edge of the cover,
// at the exact place and angle the 3D passport will sit, as the site loads. When it closes, the screen
// fades and the real passport is inside the line; then the line fades too.
// main.js reports progress through window.loader and gives the outline through window.coverOutline().
(() => {
  // always start at the top: the outline is traced where the passport sits on the landing page
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  // no scrolling while it loads (these run before the site's own scroll handlers and stop them)
  const block = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  const KEYS = [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
  const blockKey = e => { if (KEYS.includes(e.key)) block(e); };
  const opts = { passive: false, capture: true };
  addEventListener('wheel', block, opts); addEventListener('touchmove', block, opts); addEventListener('keydown', blockKey, true);
  const unlock = () => {
    removeEventListener('wheel', block, opts); removeEventListener('touchmove', block, opts); removeEventListener('keydown', blockKey, true);
  };
  const $ = id => document.getElementById(id);
  const root = $('loader'), bg = $('ld-bg'), cv = $('ld-line'), x = cv.getContext('2d');
  const MIN_MS = 1800;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let target = 0.05, shown = 0, done = false, finished = false, W = 0, H = 0;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
  }
  size();
  addEventListener('resize', size);

  // the outline as screen points, closed loop starting at the top of the spine. It doesn't move while
  // loading, so it is worked out once; during the hand-off it follows the passport live.
  let cached = null, live = false;
  const outline = () => {
    if (!window.coverOutline) return null;
    if (live || !cached) cached = window.coverOutline();
    return cached;
  };
  addEventListener('resize', () => { cached = null; });

  function draw(p, alpha, pct) {
    x.clearRect(0, 0, W, H);
    const pts = outline();
    if (!pts) return;
    x.lineJoin = x.lineCap = 'round';
    // the whole shape, barely there
    x.globalAlpha = alpha * 0.14; x.strokeStyle = '#f4f4f5'; x.lineWidth = 1;
    x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.stroke();
    // the traced part, in silver
    const n = Math.max(1, Math.floor(p * pts.length));
    x.globalAlpha = alpha; x.strokeStyle = '#dfe4ec'; x.lineWidth = 1.6;
    x.beginPath(); for (let i = 0; i <= Math.min(n, pts.length); i++) { const [a, b] = pts[i % pts.length]; i ? x.lineTo(a, b) : x.moveTo(a, b); } x.stroke();
    if (p < 1) { const [a, b] = pts[Math.min(n, pts.length - 1)]; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(a, b, 2.2, 0, 7); x.fill(); }
    // the percentage, small, in the middle of the cover
    if (pct) {
      const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
      x.globalAlpha = alpha * 0.8; x.fillStyle = '#a1a1aa'; x.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(p * 100)).padStart(3, '0'), cx, cy);
    }
    x.globalAlpha = 1;
  }

  function frame(now) {
    if (finished) return;
    const minT = calm ? 1 : Math.min(1, (now - t0) / MIN_MS);
    shown += (Math.min(target, done ? 1 : 0.97, minT) - shown) * 0.09;
    draw(shown, 1, true);
    if (done && shown > 0.997) return finish();
    requestAnimationFrame(frame);
  }

  // the screen fades and the passport is inside the line; then the line goes too
  function finish() {
    finished = true; live = true;
    window.dispatchEvent(new Event('loader-out'));
    const t1 = performance.now(), FADE = calm ? 1 : 800, LINE = calm ? 1 : 500;
    const step = now => {
      const k = now - t1;
      bg.style.opacity = 1 - Math.min(1, k / FADE);
      const line = 1 - Math.max(0, Math.min(1, (k - FADE * 0.7) / LINE));
      draw(1, line, false);
      if (line > 0) return requestAnimationFrame(step);
      root.remove(); unlock();
    };
    requestAnimationFrame(step);
  }

  function fail(msg) {
    finished = true;
    if (!$('loader')) return;
    root.classList.add('err'); unlock();
    $('ld-err').textContent = 'Could not load · ' + msg;
  }

  window.loader = {
    progress: v => { target = Math.max(target, v); },
    done: () => { done = true; target = 1; },
    fail,
  };
  requestAnimationFrame(frame);

  addEventListener('error', e => fail(e.message || String(e.error)));
  addEventListener('unhandledrejection', e => fail(String(e.reason && (e.reason.message || e.reason))));
  setTimeout(() => { if ($('loader') && !finished) fail('still loading after 20 s, check the console (F12)'); }, 20000);
})();
