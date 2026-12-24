// Scrolling: smooth scroll, page turns, the stamps of chapter 02, the horizontal track of chapter 03,
// and the soft snap that settles the page on each chapter's resting point.
import { stamped, projInk } from './three/pages.js';
import { isMobile } from './util.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export const lenis = new Lenis({ lerp: 0.09 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/** Progress of each page turn, 0..1. Their sum is the spread position. */
export const turns = [0, 0, 0, 0, 0, 0];

export function setupScroll(pages) {
  /* 02: degree and diploma stamp one at a time; the certifications land all at once */
  const fadeStamp = (i, v) => gsap.to(stamped, {
    [i]: v, duration: v ? 0.9 : 0.3, ease: 'power2.out', overwrite: 'auto',
  });
  document.querySelectorAll('.entry').forEach(el => {
    const i = +el.dataset.i;
    ScrollTrigger.create({ trigger: el, start: 'top 58%', onEnter: () => fadeStamp(i, 1), onLeaveBack: () => fadeStamp(i, 0) });
  });
  // the certifications' stamps land together when their list comes up (the text reveal is in reveal.js)
  const certRows = [...document.querySelectorAll('#cert-list li')];
  ScrollTrigger.create({
    trigger: '.certs', start: 'top 60%',
    onEnter: () => certRows.forEach(r => fadeStamp(+r.dataset.i, 1)),
    onLeaveBack: () => certRows.forEach(r => fadeStamp(+r.dataset.i, 0)),
  });

  /* 03: the track slides sideways; the card in the middle picks the boarding pass, and the page turns to it */
  const track = document.getElementById('exp-track');
  const dist = () => track.scrollWidth - track.parentElement.clientWidth;
  const slide = gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: { trigger: '#experience', start: 'top top', end: () => '+=' + dist() * 2.4, pin: true, scrub: 0.8, invalidateOnRefresh: true },
  });
  const meter = [...document.querySelectorAll('#exp-meter i')], cards = [...track.children];
  let active = -1;
  gsap.ticker.add(() => {
    let best = 0;
    const st = slide.scrollTrigger;
    if (st.isActive) {   // on screen: the card nearest the middle of the text area
      const W = track.parentElement.getBoundingClientRect(), mid = W.left + W.width / 2;
      let bd = Infinity;
      cards.forEach((el, i) => { const r = el.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
    } else best = st.progress > 0.5 ? cards.length - 1 : 0;   // off screen: before it the first, after it the last
    // (a fast scroll can leave the track in one frame, so this must never keep a stale card, or the passport can't close)
    if (best === active) return;
    active = best;
    meter.forEach((m, k) => m.classList.toggle('on', k <= best));
    gsap.to(turns, { 3: best, duration: 1.3, ease: 'power2.inOut', overwrite: 'auto' });
    dispatchEvent(new CustomEvent('flight', { detail: best }));
  });

  /* page turns, created after the pin so their positions include the pin spacer */
  document.querySelectorAll('.turn').forEach(el => {
    const k = +el.dataset.turn;
    ScrollTrigger.create({ trigger: el, start: 'top 85%', end: 'bottom 35%', scrub: true, onUpdate: s => { turns[k] = s.progress; } });
  });

  // projects: the one you are on gets its departure stamp inked, the others fade back. Away from the projects
  // (-1) nothing changes: their pages are still turning in plain view, and ink doesn't change on its own
  let inked = 0;
  const inkProjects = active => {
    if (active === inked || active < 0) return;
    inked = active;
    gsap.to(projInk, {
      ...Object.fromEntries(projInk.map((_, i) => [i, i === active ? 1 : 0])),
      duration: 0.5, ease: 'power2.out', overwrite: 'auto',
    });
  };
  setupSnap(track, dist, inkProjects);
}

/* ---------------- chapter lock (paged scroll) ----------------
   Each text block is a resting point: centred on desktop, its card at the bottom on phones.
   A gentle scroll or swipe, however small, glides to the next resting point and the glide plays the page
   turn in between; another flick during a glide chains on to the one after. Scrolling hard (a fast wheel
   or a strong flick) skims freely and lands on the nearest resting point when it stops. */
function setupSnap(track, dist, inkProjects) {
  let points = [], owners = [];                // owners[i]: the block resting point i shows
  const scrim = document.querySelector('.scrim');
  const build = () => {
    const vh = innerHeight, phone = isMobile(), pts = [[0, document.querySelector('.hero')]];
    const rest = el => {
      const r = el.getBoundingClientRect(), top = r.top + scrollY;
      return phone ? top + r.height - vh + vh * 0.03 : top + r.height / 2 - vh / 2;
    };
    document.querySelectorAll(phone ? '.chapter .card, .entry .card, .certs .card, .proj .card' : '.chapter .col, .entry, .certs, .proj')
      .forEach(el => pts.push([rest(el), el.closest('.entry, .certs, .proj, .chapter')]));
    const pin = ScrollTrigger.getAll().find(t => t.pin && t.trigger.id === 'experience');
    if (pin) {
      const cw = track.parentElement.clientWidth, D = dist();
      [...track.children].forEach(el => {
        const p = Math.min(1, Math.max(0, (el.offsetLeft + el.offsetWidth / 2 - cw / 2) / D));
        pts.push([pin.start + p * (pin.end - pin.start), el]);
      });
    }
    pts.sort((a, b) => a[0] - b[0]);
    points = pts.map(p => p[0]); owners = pts.map(p => p[1]);
    focus(nearest(lenis.scroll), true);
  };
  // where you are: in Projects the current project's stamp is inked
  let focused = -1;
  function focus(j, force) {
    if (j === focused && !force) return;
    focused = j;
    document.documentElement.classList.toggle('at-cover', j === 0);
    const text = j > 0 && isMobile() && (owners[j].querySelector('.card') || owners[j]);
    if (text) scrim.style.setProperty('--text', text.offsetHeight + 'px');   // the fade reaches as high as the text does
    ink(j);
  }
  function ink(j) { const o = owners[j]; inkProjects(o && o.matches('.proj') ? +o.dataset.i : -1); }
  ScrollTrigger.addEventListener('refresh', build);
  // on the landing page the passport itself is the way in: a click or tap opens it
  document.querySelector('.hero').addEventListener('click', () => { if (focused === 0) step(1); });

  const ease = t => 1 - Math.pow(1 - t, 4);   // starts at speed, lands softly: chained glides flow into each other
  let busy = false, goal = -1;                 // goal: index of the point the current glide is heading to
  const nearest = y => points.reduce((bi, p, i) => (Math.abs(p - y) < Math.abs(points[bi] - y) ? i : bi), 0);

  function glideTo(j) {
    j = Math.max(0, Math.min(points.length - 1, j));
    const target = points[j], d = Math.abs(target - lenis.scroll);
    goal = j; focus(j);
    if (d < 2) { busy = false; return; }
    busy = true;
    lenis.scrollTo(target, {
      duration: Math.min(1.5, 0.9 + d / innerHeight * 0.3), easing: ease, force: true,
      onComplete: () => { busy = false; goal = -1; },
    });
  }
  // one step from where we are, or from where the current glide is going (so quick flicks chain)
  function step(dir) {
    if (!points.length) return;
    let base = goal;
    if (base < 0) {
      const y = lenis.scroll, i = nearest(y);
      if (Math.abs(points[i] - y) < 4) base = i;
      else base = dir > 0 ? points.findIndex(p => p > y + 4) - 1 : points.findLastIndex(p => p < y - 4) + 1;
    }
    if (base + dir < 0 || base + dir >= points.length) return;
    glideTo(base + dir);
  }

  /* wheel and trackpad: a gentle scroll steps one chapter; scrolling hard skims freely and lands on the nearest one */
  // (timed by when the wheel moved, not when we hear of it: a slow frame must not split one flick into two)
  const g = { on: false, t0: 0, last: -1e4, strong: 0, skim: false, quiet: null };
  const endGesture = () => {
    g.on = false;
    if (g.skim) { g.skim = false; glideTo(nearest(lenis.targetScroll)); }   // land where the skim was heading
  };
  addEventListener('wheel', e => {
    if (e.ctrlKey || !points.length) return;                // pinch zoom
    const now = e.timeStamp, dir = Math.sign(e.deltaY), fresh = now - g.last > 200;
    g.last = now; g.on = true;
    clearTimeout(g.quiet); g.quiet = setTimeout(endGesture, 200);
    if (fresh) { g.t0 = now; g.strong = 0; }
    else if (Math.abs(e.deltaY) >= 18) g.strong++;
    if (!g.skim && g.strong >= 5 && now - g.t0 > 240) { g.skim = true; busy = false; goal = -1; }
    if (g.skim) return;                                     // skimming: Lenis scrolls freely
    e.preventDefault(); e.stopImmediatePropagation();       // otherwise the lock drives the scroll
    if (fresh && dir) step(dir);   // first event of a gesture: one chapter
  }, { passive: false, capture: true });

  /* touch: the page follows the finger; a short swipe steps one chapter, a fast one skims ahead */
  let touch = null;
  addEventListener('touchstart', e => {
    const y = e.touches[0].clientY;
    touch = { y0: y, s0: lenis.scroll, trail: [[performance.now(), y]] };
    busy = false; goal = -1;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!touch) return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    touch.trail.push([performance.now(), y]); if (touch.trail.length > 6) touch.trail.shift();
    lenis.scrollTo(touch.s0 + (touch.y0 - y), { immediate: true, force: true });
  }, { passive: false });
  addEventListener('touchend', () => {
    if (!touch) return;
    const { trail, s0 } = touch, [t1, y1] = trail[trail.length - 1], [t0, y0] = trail[0];
    const v = (y0 - y1) / Math.max(16, t1 - t0);            // px per ms, + = going down the page
    const dy = lenis.scroll - s0;
    touch = null;
    if (Math.abs(dy) < 10 && Math.abs(v) < 0.3) return glideTo(nearest(lenis.scroll));
    const from = nearest(s0), dir = Math.sign(v || dy);
    let j = nearest(lenis.scroll + v * 320);                // where the flick's momentum would carry it
    if (dir > 0 && j <= from) j = from + 1;                 // even a tiny swipe moves one chapter
    if (dir < 0 && j >= from) j = from - 1;
    glideTo(j);
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('a, button, input, textarea')) return;   // keep keys for focused controls
    const k = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); glideTo(0); }
    else if (e.key === 'End') { e.preventDefault(); glideTo(points.length - 1); }
    else if (k) { e.preventDefault(); step(k); }
  });

  // anything else that moves the page (scrollbar drag, links): settle on the nearest point
  let idle = null;
  lenis.on('scroll', () => {
    if (!busy && points.length) ink(nearest(lenis.scroll));   // skimming or dragging: the stamp keeps up with the text
    if (busy || g.on || touch) return;
    clearTimeout(idle);
    idle = setTimeout(() => { if (!busy && !g.on && !touch && points.length) glideTo(nearest(lenis.scroll)); }, 220);
  });
  ScrollTrigger.refresh();
  build();
}
