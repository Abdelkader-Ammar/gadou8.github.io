// Text entrances. Headings are laser-engraved like a data page: each glyph burns in lime and cools to white.
// Labels decode like an MRZ scan. Body text rises into place (transform and opacity only, so it stays cheap).
const { gsap, ScrollTrigger } = window;

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<<<';
const BODY = 'p, li, .org, .when, .chips span, .facts dt, .facts dd, .pf, .btn';
const HOT = '0 0 18px rgba(198,255,0,.95), 0 0 3px rgba(230,255,150,1)';
const COLD = '0 0 0px rgba(198,255,0,0), 0 0 0px rgba(230,255,150,0)';

// wrap every character of a heading in a span, keeping words together
function splitChars(el) {
  if (el.dataset.split) return;
  el.dataset.split = 1;
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) return frag.append(document.createTextNode(' '));
        const word = document.createElement('span'); word.className = 'w';
        for (const ch of w) { const c = document.createElement('span'); c.className = 'c'; c.textContent = ch; word.append(c); }
        frag.append(word);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === Node.ELEMENT_NODE) walk(n);
  });
  walk(el);
}

function scramble(el, dur = 0.7) {
  const nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => { n._final ??= n.textContent; });
  const o = { t: 0 };
  gsap.to(o, {
    t: 1, duration: dur, ease: 'none',
    onUpdate: () => nodes.forEach(n => {
      const f = n._final, k = Math.floor(f.length * o.t);
      n.textContent = f.slice(0, k) + [...f.slice(k)].map(c => c === ' ' || c === '·' ? c : GLYPHS[Math.random() * GLYPHS.length | 0]).join('');
    }),
    onComplete: () => nodes.forEach(n => { n.textContent = n._final; }),
  });
  gsap.fromTo(el, { '--wipe': 0 }, { '--wipe': 1, duration: dur, ease: 'power3.out' });
}

function revealer(el) {
  el.querySelectorAll('h2, h3').forEach(splitChars);
  const chars = [...el.querySelectorAll('.c')], body = [...el.querySelectorAll(BODY)];
  const each = Math.min(0.022, 0.9 / Math.max(1, chars.length));
  const tl = gsap.timeline({ paused: true });
  if (chars.length) {
    gsap.set(chars, { opacity: 0, y: 8, textShadow: HOT });
    tl.to(chars, { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out', stagger: each }, 0)
      .to(chars, { textShadow: COLD, duration: 0.9, ease: 'power2.out', stagger: each }, 0.12);
  }
  if (body.length) {
    gsap.set(body, { y: 22, opacity: 0 });
    tl.to(body, { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', stagger: 0.04 }, 0.3);
  }
  return {
    in() { tl.timeScale(1).play(); el.querySelectorAll('.label').forEach(l => scramble(l)); },
    out() { tl.timeScale(3).reverse(); },
  };
}

export function setupReveal() {
  // the scroll cue under the cover
  // the scroll cue comes in once the loader has handed over to the passport
  gsap.set('.hero .cue', { opacity: 0, y: 8 });
  addEventListener('loader-out', () => gsap.to('.hero .cue', { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out', delay: 1.5 }), { once: true });
  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom 70%',
    onLeave: () => gsap.to('.hero .cue', { opacity: 0, duration: 0.3 }),
    onEnterBack: () => gsap.to('.hero .cue', { opacity: 1, duration: 0.3 }),
  });
  // vertical chapters
  document.querySelectorAll('.chapter .col, .entry, .certs, .proj').forEach(el => {
    const r = revealer(el);
    ScrollTrigger.create({ trigger: el, start: 'top 68%', end: 'bottom 32%', onEnter: r.in, onEnterBack: r.in, onLeave: r.out, onLeaveBack: r.out });
  });
  // the horizontal track: the flight in the middle of the track is the one shown
  const flights = [...document.querySelectorAll('.xcard')].map(revealer);
  let active = 0, inside = false;
  const show = () => flights.forEach((r, i) => (inside && i === active ? r.in() : r.out()));
  addEventListener('flight', e => { if (e.detail !== active) { active = e.detail; show(); } });
  const exp = document.getElementById('experience');
  ScrollTrigger.create({   // the pin spacer spans the whole horizontal stretch
    trigger: exp.parentElement.classList.contains('pin-spacer') ? exp.parentElement : exp, start: 'top 60%', end: 'bottom 40%',
    onToggle: s => { inside = s.isActive; show(); },
  });
}
