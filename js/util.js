export const pad = n => String(n).padStart(2, '0');
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = t => t * t * (3 - 2 * t);

/** A blank canvas. */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** Seeded random numbers (mulberry32), so every print comes out the same on every visit. */
export function rand(seed) {
  let a = seed | 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Phones and narrow tablets get the stacked layout (see css/mobile.css). */
export const isMobile = () => innerWidth < 820;

/** Height of the fixed full-screen canvases (100lvh): steady while a phone's address bar slides.
    Measured once per resize (measureViewH), so reading it every frame never forces a layout. */
let vh = 0;
export function measureViewH() { vh = document.getElementById('gl')?.clientHeight || innerHeight; return vh; }
export const viewH = () => vh || measureViewH();
