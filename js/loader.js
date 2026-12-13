// Loader: the e-passport chip is read. The chip's antenna, a gold rectangular spiral, fills as the site
// loads while data pulses race around it and a hex dump of the chip scrolls by. At 100% the coil folds
// into the gold chip symbol, which then flies onto the chip of the 3D cover, exactly where it sits,
// and the passport fades in around it.
// main.js reports progress through window.loader and says where the cover chip is through window.chipTarget.
(() => {
  const $ = id => document.getElementById(id);
  const root = $('loader'), bg = $('ld-bg'), cv = $('ld-coil'), x = cv.getContext('2d'), chip = $('ld-chip');
  const MIN_MS = 2200;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let W = 0, H = 0, path = [], segs = [], L = 0, gap = 10;
  let target = 0.05, shown = 0, done = false, finished = false, hexT = 0;

  /* ---------------- the antenna: a rectangular spiral ---------------- */
  function layout() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
    const w0 = Math.min(540, W * 0.78), h0 = w0 * 0.6, turns = 7, cx = W / 2, cy = H / 2;
    gap = w0 * 0.034; path = [];
    for (let k = 0; k < turns; k++) {
      const w = w0 - k * gap * 2, h = h0 - k * gap * 2, x0 = cx - w / 2, y0 = cy - h / 2;
      path.push([x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0 + gap, y0 + h], [x0 + gap, y0 + gap]);
    }
    segs = []; L = 0;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push([a, b, L, len]); L += len;
    }
    // the chip symbol starts centred, the size the coil folds down to
    chip.style.width = w0 * 0.36 + 'px';
  }
  const at = s => {
    for (const [a, b, l0, len] of segs) if (s <= l0 + len) { const t = (s - l0) / len; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    return path[path.length - 1];
  };

  function drawCoil(q, fold, now) {
    x.clearRect(0, 0, W, H);
    if (fold >= 1) return;
    x.save();
    x.translate(W / 2, H / 2); x.scale(1 - fold * 0.64, 1 - fold * 0.64); x.translate(-W / 2, -H / 2);
    x.globalAlpha = 1 - fold;
    // the whole coil, faint, then the part that has been read in gold
    x.lineJoin = 'round';
    x.strokeStyle = 'rgba(255,210,122,.16)'; x.lineWidth = 2;
    x.beginPath(); path.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
    x.strokeStyle = '#ffd27a'; x.lineWidth = 2.6; x.shadowColor = 'rgba(255,200,90,.55)'; x.shadowBlur = 8;
    x.beginPath();
    for (let s = 0; s <= L * q; s += 4) { const [a, b] = at(s); s ? x.lineTo(a, b) : x.moveTo(a, b); }
    x.stroke(); x.shadowBlur = 0;
    // data pulses racing round the read part
    for (let k = 0; k < 6; k++) {
      const s = (now * 0.55 + k * L / 6) % L;
      if (s > L * q) continue;
      const [a, b] = at(s), g = x.createRadialGradient(a, b, 0, a, b, 14);
      g.addColorStop(0, 'rgba(230,255,150,1)'); g.addColorStop(0.35, 'rgba(198,255,0,.5)'); g.addColorStop(1, 'rgba(198,255,0,0)');
      x.fillStyle = g; x.fillRect(a - 14, b - 14, 28, 28);
    }
    x.restore();
  }

  // a hex dump of the chip's data groups, scrolling by
  const hexLine = () => Array.from({ length: 12 }, () => (Math.random() * 256 | 0).toString(16).padStart(2, '0').toUpperCase()).join(' ');
  function dump(now, q) {
    if (now - hexT < 70 || q >= 1) return;
    hexT = now;
    const el = $('ld-hex'), lines = el.textContent.split('\n').filter(Boolean);
    lines.push(hexLine()); while (lines.length > 5) lines.shift();
    el.textContent = lines.join('\n');
  }

  /* ---------------- progress ---------------- */
  function frame(now) {
    if (finished) return;
    const minT = calm ? 1 : Math.min(1, (now - t0) / MIN_MS);
    shown += (Math.min(target, done ? 1 : 0.97, minT) - shown) * 0.1;
    drawCoil(shown, 0, now);
    dump(now, shown);
    $('ld-pct').textContent = String(Math.round(shown * 100)).padStart(3, '0') + '%';
    $('ld-step').textContent = shown < 0.45 ? 'READING DG1 · MRZ' : shown < 0.8 ? 'READING DG2 · FACE' : 'VERIFYING SOD';
    if (done && shown > 0.995) return finish();
    requestAnimationFrame(frame);
  }

  /* ---------------- hand-off: fold into the chip, fly onto the cover ---------------- */
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function finish() {
    finished = true;
    $('ld-pct').textContent = '100%'; $('ld-step').textContent = 'BAC OK · ENTRY GRANTED';
    root.classList.add('read');
    const FOLD = calm ? 1 : 650, FLY = calm ? 1 : 1100, t1 = performance.now();
    const from = { x: W / 2, y: H / 2, w: chip.getBoundingClientRect().width, a: 0, sy: 1 };
    window.dispatchEvent(new Event('loader-out'));
    const step = now => {
      const k = now - t1;
      // 1. the coil folds into the chip symbol
      const fold = Math.min(1, k / FOLD);
      drawCoil(1, ease(fold), now);
      chip.style.opacity = Math.min(1, fold * 1.6);
      // 2. the chip flies onto the cover chip (tracked live, the passport floats) while the screen clears
      const f = ease(Math.max(0, Math.min(1, (k - FOLD) / FLY)));
      const to = window.chipTarget ? window.chipTarget() : null;
      if (to) {
        const cx = from.x + (to.x - from.x) * f, cy = from.y + (to.y - from.y) * f;
        const w = from.w + (to.w - from.w) * f, a = to.a * f, sy = 1 + (to.sy - 1) * f;
        chip.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%) rotate(${a}rad) scale(1, ${sy})`;
        chip.style.width = w + 'px';
      }
      bg.style.opacity = 1 - Math.max(0, Math.min(1, (k - FOLD - FLY * 0.35) / (FLY * 0.55)));
      // 3. once it sits on the cover, the printed chip takes over
      const out = Math.max(0, Math.min(1, (k - FOLD - FLY) / 350));
      if (out > 0) chip.style.opacity = 1 - out;
      if (out < 1) return requestAnimationFrame(step);
      root.remove();
    };
    requestAnimationFrame(step);
  }

  function fail(msg) {
    finished = true;
    if (!$('loader')) return;
    root.classList.add('err');
    $('ld-step').textContent = 'CHIP READ FAILED · ' + msg;
  }

  window.loader = {
    progress: v => { target = Math.max(target, v); },
    done: () => { done = true; target = 1; },
    fail,
  };
  layout();
  addEventListener('resize', () => { if (!finished) layout(); });
  requestAnimationFrame(frame);

  addEventListener('error', e => fail(e.message || String(e.error)));
  addEventListener('unhandledrejection', e => fail(String(e.reason && (e.reason.message || e.reason))));
  setTimeout(() => { if ($('loader') && !finished) fail('still loading after 20 s, check the console (F12)'); }, 20000);
})();
