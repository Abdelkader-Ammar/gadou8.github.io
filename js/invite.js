// The invitation on the landing page. Until the visitor first moves on, the closed cover lifts a little
// every few seconds, a glimpse of the photo page inside, and the cue's arrow nudges down with it.
// The lift is read by the render loop (main.js); clicking the passport to open it lives in scroll.js.
import { lenis } from './scroll.js';

const { gsap } = window;

/** How far the cover is lifted, in radians. */
export const invite = { lift: 0 };

export function setupInvite() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const arrow = document.querySelector('.hero .cue i');
  const peek = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 9 })
    .to(invite, { lift: 0.42, duration: 0.75, ease: 'power2.out' })
    .to(arrow, { y: 6, duration: 0.45, ease: 'power2.out' }, 0.1)
    .to(invite, { lift: 0, duration: 0.9, ease: 'power3.inOut' }, '+=0.35')
    .to(arrow, { y: 0, duration: 0.6, ease: 'power2.inOut' }, '<');

  addEventListener('loader-out', () => gsap.delayedCall(1.6, () => peek.play()), { once: true });

  // the first move away from the cover ends it for good
  const stop = () => {
    if (lenis.scroll < 4) return;
    lenis.off('scroll', stop);
    peek.kill();
    gsap.to(invite, { lift: 0, duration: 0.3, ease: 'power2.out' });
    gsap.to(arrow, { y: 0, duration: 0.3 });
  };
  lenis.on('scroll', stop);
}
