// Loader: entry stamps. A blank passport page waits under a desk lamp; as the site loads, three big stamps
// slam onto it one after another (CYBER, NETWORK, AI), each with a jolt, an ink splash and a little bloom.
// When the third lands the page lifts away and the passport takes over.
// main.js reports progress through window.loader.
(() => {
  const $ = id => document.getElementById(id);
  const root = $('loader'), page = $('ld-page'), paperC = $('ld-paper');
  const MIN_MS = 2600;                                  // all three stamps always get their moment
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STAMPS = [
    { shape: 'circle', ink: '#3b3fd8', top: 'SECURITY · CLEARED · TUNIS ·', big: 'CYBER', sub: 'BLUE TEAM', x: 0.33, y: 0.25, rot: -0.21, w: 0.56 },
    { shape: 'rect', ink: '#e0284f', top: 'ROUTED · SWITCHED', big: 'NETWORK', sub: 'TCP/IP · LAYER 3', x: 0.6, y: 0.52, rot: 0.1, w: 0.7 },
    { shape: 'hex', ink: '#14a35a', top: 'MACHINE LEARNING', big: 'AI', sub: 'TRAINED · DEPLOYED', x: 0.37, y: 0.79, rot: -0.07, w: 0.58 },
  ];
  const t0 = performance.now();
  let target = 0.05, shown = 0, done = false, finished = false, landed = 0, W = 0, H = 0;

  /* ---------------- the page ---------------- */
  function layout() {
    H = Math.min(innerHeight * 0.8, 700); W = H * 0.71;
    if (W > innerWidth * 0.84) { W = innerWidth * 0.84; H = W / 0.71; }
    page.style.width = W + 'px'; page.style.height = H + 'px';
    const d = Math.min(devicePixelRatio || 1, 2);
    paperC.width = W * d; paperC.height = H * d;
    const x = paperC.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    x.fillStyle = '#ece5d4'; x.fillRect(0, 0, W, H);
    // a faint guilloché rosette and wavy security lines, like the site's pages
    x.strokeStyle = 'rgba(70,120,140,.16)'; x.lineWidth = 0.8;
    for (let k = 0; k < 34; k++) {
      x.beginPath();
      for (let t = 0; t <= Math.PI * 2 + 0.02; t += 0.03) {
        const r = W * 0.2 + k * W * 0.006 + W * 0.04 * Math.sin(6 * t + k * 0.08) + W * 0.012 * Math.sin(19 * t);
        const px = W / 2 + r * Math.cos(t), py = H / 2 + r * Math.sin(t) * 1.1;
        t ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    }
    x.strokeStyle = 'rgba(150,110,60,.1)';
    for (let j = 0; j < H; j += 9) { x.beginPath(); for (let i = 0; i <= W; i += 8) { const yy = j + 3 * Math.sin(i * 0.03 + j * 0.05); i ? x.lineTo(i, yy) : x.moveTo(i, yy); } x.stroke(); }
    // gutter shadow, microprint, header and folio
    const g = x.createLinearGradient(0, 0, W * 0.14, 0); g.addColorStop(0, 'rgba(60,50,30,.22)'); g.addColorStop(1, 'rgba(60,50,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(60,90,90,.5)'; x.font = '500 7px "IBM Plex Mono", monospace';
    x.fillText('GADOU8ME·ABDELKADERAMMAR·'.repeat(8), W * 0.06, H * 0.04);
    x.fillStyle = 'rgba(40,50,60,.6)'; x.font = `500 ${Math.round(W * 0.03)}px "IBM Plex Mono", monospace`;
    x.fillText('VISAS · ENTRIES', W * 0.08, H * 0.085);
    x.textAlign = 'right'; x.fillText('03', W * 0.93, H * 0.95);
    // stamps already down are redrawn at the new size
    page.querySelectorAll('.ld-stamp').forEach(c => c.remove());
    STAMPS.slice(0, landed).forEach(s => place(s, false));
  }

  /* ---------------- stamp art ---------------- */
  function art(s) {
    const w = W * s.w, h = s.shape === 'circle' ? w : w * 0.6, d = Math.min(devicePixelRatio || 1, 2);
    const c = document.createElement('canvas'); c.width = w * d; c.height = h * d;
    const x = c.getContext('2d'); x.scale(d, d);
    x.strokeStyle = x.fillStyle = s.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fit = (txt, max, start, weight = 700) => { let z = start; do { x.font = `${weight} ${z}px "Space Grotesk", system-ui, sans-serif`; z -= 1; } while (x.measureText(txt).width > max && z > 6); };
    const u = w / 100;                                   // drawing unit
    if (s.shape === 'circle') {
      x.lineWidth = 4.2 * u; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 3 * u, 0, 7); x.stroke();
      x.lineWidth = 1.4 * u; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 12 * u, 0, 7); x.stroke();
      x.font = `700 ${6.2 * u}px "Space Grotesk", system-ui, sans-serif`;
      const r = w / 2 - 7.6 * u, txt = s.top, step = Math.PI * 1.55 / txt.length;
      [...txt].forEach((ch, i) => { const a = -Math.PI * 1.27 + i * step; x.save(); x.translate(w / 2 + r * Math.cos(a), h / 2 + r * Math.sin(a)); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); });
      fit(s.big, w * 0.62, 24 * u); x.fillText(s.big, w / 2, h / 2 + u);
      x.font = `700 ${6 * u}px "Space Grotesk", system-ui, sans-serif`; x.fillText('★ ' + s.sub + ' ★', w / 2, h / 2 + 17 * u);
    } else {
      const path = () => {
        x.beginPath();
        if (s.shape === 'rect') x.roundRect(3 * u, 3 * u, w - 6 * u, h - 6 * u, 6 * u);
        else { const m = 3 * u, k = h * 0.32; x.moveTo(k + m, m); x.lineTo(w - k - m, m); x.lineTo(w - m, h / 2); x.lineTo(w - k - m, h - m); x.lineTo(k + m, h - m); x.lineTo(m, h / 2); x.closePath(); }
      };
      x.lineWidth = 4.2 * u; path(); x.stroke();
      x.save(); x.lineWidth = 1.4 * u; x.translate(w / 2, h / 2); x.scale(0.86, 0.78); x.translate(-w / 2, -h / 2); path(); x.restore(); x.stroke();
      x.font = `700 ${5.6 * u}px "Space Grotesk", system-ui, sans-serif`; x.fillText(s.top, w / 2, h * 0.24);
      fit(s.big, w * 0.7, h * 0.38); x.fillText(s.big, w / 2, h * 0.53);
      fit(s.sub, w * 0.6, 5.4 * u); x.fillText(s.sub, w / 2, h * 0.79);
    }
    // worn rubber: speckles and uneven ink
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < w * 9; i++) { x.globalAlpha = 0.3 + Math.random() * 0.7; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, Math.random() * 1.3 * u * 0.6, 0, 7); x.fill(); }
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(Math.random(), 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,.05)');
    x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, w, h);
    c.className = 'ld-stamp'; c.style.width = w + 'px'; c.style.height = h + 'px';
    c.style.left = (s.x * W - w / 2) + 'px'; c.style.top = (s.y * H - h / 2) + 'px';
    c.style.setProperty('--rot', s.rot + 'rad'); c.style.setProperty('--ink', s.ink);
    return c;
  }

  function place(s, slam) {
    const c = art(s);
    if (!slam || calm) c.classList.add('down');
    page.append(c);
    if (slam && !calm) {
      void c.offsetWidth; c.classList.add('slam');
      page.classList.remove('jolt'); void page.offsetWidth; page.classList.add('jolt');
      // a ring of ink splash where it hit
      const ring = document.createElement('i'); ring.className = 'ld-splash';
      ring.style.left = s.x * W + 'px'; ring.style.top = s.y * H + 'px'; ring.style.setProperty('--ink', s.ink);
      page.append(ring); setTimeout(() => ring.remove(), 700);
    }
    $('ld-count').textContent = `${landed}/3`;
    $('ld-word').textContent = s.big;
  }

  /* ---------------- progress ---------------- */
  function frame() {
    if (finished) return;
    const minT = calm ? 1 : Math.min(1, (performance.now() - t0) / MIN_MS);
    shown += (Math.min(target, done ? 1 : 0.97, minT) - shown) * 0.12;
    $('ld-pct').textContent = String(Math.round(shown * 100)).padStart(3, '0') + '%';
    $('ld-bar').style.transform = `scaleX(${shown})`;
    // stamp k lands at 30 %, 63 % and 97 % of the way
    const due = shown >= 0.97 ? 3 : shown >= 0.63 ? 2 : shown >= 0.3 ? 1 : 0;
    while (landed < due) { landed++; place(STAMPS[landed - 1], true); }
    if (done && shown > 0.995 && landed === 3) return finish();
    requestAnimationFrame(frame);
  }

  function finish() {
    finished = true;
    $('ld-pct').textContent = '100%'; $('ld-step').textContent = 'ENTRY GRANTED';
    root.classList.add('granted');
    setTimeout(() => {
      root.classList.add('out');
      window.dispatchEvent(new Event('loader-out'));
      setTimeout(() => root.remove(), 1300);
    }, calm ? 150 : 650);
  }

  function fail(msg) {
    finished = true;
    if (!$('loader')) return;
    root.classList.add('err');
    $('ld-step').textContent = 'ENTRY REFUSED · ' + msg;
  }

  window.loader = {
    progress: v => { target = Math.max(target, v); },
    done: () => { done = true; target = 1; },
    fail,
  };
  layout();
  addEventListener('resize', () => { if (!finished) layout(); });
  // draw the page again once the real fonts are in, then start
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]) : Promise.resolve())
    .then(() => { layout(); requestAnimationFrame(frame); });

  addEventListener('error', e => fail(e.message || String(e.error)));
  addEventListener('unhandledrejection', e => fail(String(e.reason && (e.reason.message || e.reason))));
  setTimeout(() => { if ($('loader') && !finished) fail('still loading after 20 s, check the console (F12)'); }, 20000);
})();
