// Loader: the progress bar is the passport's outline. One thin silver line traces the edge of the cover,
// at the exact place and angle the 3D passport will sit, as the site loads. When it closes, the real
// passport fades in inside the line first, then the rest of the screen opens around it and the line goes.
// The dark backdrop is painted on the same canvas, so the inside of the outline can be cleared on its own.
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

  // the backdrop: the same gradient as the page behind (css/base.css body::before), so fading it hides no seam
  function backdrop() {
    x.save(); x.translate(W * 0.34, H * 0.45); x.scale(W * 1.1, H * 0.8);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#1c1e24'); g.addColorStop(0.45, '#101115'); g.addColorStop(0.75, '#0b0c0f'); g.addColorStop(1, '#0b0c0f');
    x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
  }
  const ease = t => t * t * (3 - 2 * t);

  // inside: how much backdrop is left inside the outline; outside: how much is left around it
  function draw(p, alpha, pct, inside = 1, outside = 1) {
    x.clearRect(0, 0, W, H);
    const pts = outline();
    if (outside > 0) { x.globalAlpha = outside; backdrop(); x.globalAlpha = 1; }
    if (!pts) return;
    if (inside < outside) {   // clear the inside of the outline down to its own level: the passport shows through
      x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1 - inside / Math.max(outside, 1e-3);
      x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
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
      x.globalAlpha = alpha * 0.8; x.fillStyle = '#a1a1aa'; x.font = '500 11px "Space Grotesk", system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(p * 100)).padStart(3, '0'), cx, cy);
    }
    x.globalAlpha = 1;
  }

  function frame(now) {
    if (finished) return;
    const minT = calm ? 1 : Math.min(1, (now - t0) / MIN_MS);
    shown += (Math.min(target, done ? 1 : 0.97, minT) - shown) * 0.09;
    draw(shown, 1, true);
    if (bg.style.background !== 'none') bg.style.background = 'none';   // the canvas paints the backdrop from here
    if (done && shown > 0.997) return finish();
    requestAnimationFrame(frame);
  }

  // the passport appears inside the line, then the screen opens around it, then the line fades
  function finish() {
    finished = true; live = true;
    window.dispatchEvent(new Event('loader-out'));
    const t1 = performance.now(), s = calm ? 0.01 : 1;
    const span = (k, a, b) => ease(Math.max(0, Math.min(1, (k - a * s) / ((b - a) * s))));
    const step = now => {
      const k = now - t1;
      const inside = 1 - span(k, 0, 650), outside = 1 - span(k, 380, 1250), line = 1 - span(k, 900, 1500);
      draw(1, line, false, inside, outside);
      if (line > 0) return requestAnimationFrame(step);
      root.remove(); unlock();
    };
    $('ld-err').textContent = '';
    requestAnimationFrame(step);
  }

  // a line of text at the bottom. The tracing goes on: if the rest still arrives, the site opens as usual
  function say(msg, bad) {
    if (finished) return;
    $('ld-err').textContent = msg; $('ld-err').classList.toggle('bad', bad);
  }
  const fail = () => say('Could not finish loading, refresh to try again', true);   // what went wrong is in the console

  window.loader = {
    progress: v => { target = Math.max(target, v); },
    done: () => { done = true; target = 1; },
  };
  requestAnimationFrame(frame);

  addEventListener('error', e => {   // capture: a script that never arrives reports to its own tag, not to the window
    if (e.target === window || e.target.tagName === 'SCRIPT') fail();
  }, true);
  addEventListener('unhandledrejection', fail);
  setTimeout(() => { if (!$('ld-err')?.textContent) say('Slow connection, still loading', false); }, 12000);
})();
