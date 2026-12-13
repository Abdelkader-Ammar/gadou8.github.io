// Loader: decrypt and drop. Your name decrypts out of scrambled characters one letter at a time as the
// site loads, like a password being cracked. At 100% every letter drops off the screen and the black
// falls away after them, onto the passport waiting in its landing pose.
// main.js reports progress through window.loader.
(() => {
  const $ = id => document.getElementById(id);
  const root = $('loader'), panel = $('ld-panel'), nameEl = $('ld-name');
  const NAME = 'ABDELKADER AMMAR';
  const GLYPHS = 'ABCDEF0123456789#%&*<>/\\$@';
  const MIN_MS = 2200;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let target = 0.05, shown = 0, done = false, finished = false, lastScramble = 0;

  const letters = [...NAME].map(ch => {
    const s = document.createElement('span');
    s.dataset.c = ch;
    s.textContent = ch === ' ' ? ' ' : GLYPHS[Math.random() * GLYPHS.length | 0];
    nameEl.append(s);
    return s;
  });
  const real = letters.filter(s => s.dataset.c !== ' ');   // the letters that get cracked, in order

  function frame(now) {
    if (finished) return;
    const minT = calm ? 1 : Math.min(1, (now - t0) / MIN_MS);
    shown += (Math.min(target, done ? 1 : 0.97, minT) - shown) * 0.1;
    const solved = Math.floor(shown * real.length + 0.0001);
    const scramble = now - lastScramble > 45;            // the unsolved ones churn, not every frame
    if (scramble) lastScramble = now;
    real.forEach((s, i) => {
      if (i < solved) { if (s.className !== 'done') { s.className = 'done'; s.textContent = s.dataset.c; } return; }
      s.className = i === solved ? 'busy' : '';
      if (scramble) s.textContent = GLYPHS[Math.random() * GLYPHS.length | 0];
    });
    $('ld-pct').textContent = String(Math.round(shown * 100)).padStart(3, '0') + '%';
    if (done && shown > 0.995) return finish();
    requestAnimationFrame(frame);
  }

  // every letter drops away (staggered, each with its own tumble), then the black falls after them
  function finish() {
    finished = true;
    real.forEach(s => { s.className = 'done'; s.textContent = s.dataset.c; });
    $('ld-hint').innerHTML = 'ACCESS <b>GRANTED</b>';
    root.classList.add('granted');
    window.dispatchEvent(new Event('loader-out'));
    const DROP = calm ? 1 : 1000, FALL = calm ? 1 : 900, HOLD = calm ? 0 : 380, t1 = performance.now();
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const fallIn = t => t * t * t;
    const step = now => {
      const k = now - t1 - HOLD;
      letters.forEach((s, i) => {
        const f = Math.max(0, Math.min(1, (k - (i % 7) * 55 - ((i * 37) % 11) * 18) / (DROP * 0.6)));
        s.style.transform = `translateY(${fallIn(f) * 115}vh) rotate(${(i % 2 ? 1 : -1) * f * (18 + (i % 4) * 8)}deg)`;
      });
      const p = Math.max(0, Math.min(1, (k - DROP * 0.45) / FALL));
      panel.style.transform = `translateY(${ease(p) * 100}%)`;
      if (p < 1) return requestAnimationFrame(step);
      root.remove();
    };
    requestAnimationFrame(step);
  }

  function fail(msg) {
    finished = true;
    if (!$('loader')) return;
    root.classList.add('err');
    $('ld-hint').textContent = 'ACCESS DENIED · ' + msg;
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
