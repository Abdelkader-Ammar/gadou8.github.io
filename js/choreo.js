// Choreography: where the passport sits and how it is turned at each spread, and how the camera frames it.
// Spreads: 0 cover · 1 holder · 2 education · 3 flight one · 4 flight two · 5 projects · 6 last page
import { lerp, smooth, clamp, isMobile } from './util.js';

export const LAST = 6;
// desktop: which side of the screen the open passport takes (-1 left, +1 right); the text takes the other
export const SIDES = [0, -1, 1, 1, 1, -1, 1];
// landscape (-PI/2) for the data page and the two boarding passes
const ROTZ = [-0.2, -Math.PI / 2 + 0.03, -0.06, -Math.PI / 2 - 0.02, -Math.PI / 2 + 0.02, -0.05, 0.06];
// nearly flat where there is something to read
const TILT = [-0.58, -0.16, -0.5, -0.2, -0.2, -0.5, -0.5];
// lifts the passport so the page that matters is centred, not the whole book
const LIFT_Y = [0.04, 0.43, 0, 0.42, 0.42, 0, 0];
// desktop: share of the screen width taken by the text
const FRAC = [0, 0.46, 0.46, 0.46, 0.46, 0.46, 0.46];

// phones: the passport lives in the top of the screen, the text card below it.
// w, h: what must fit (passport units, as seen on screen); area: share of the screen height it gets;
// cy: where its centre sits, as a share of the screen height from the top. rise: on a short screen (a phone with its
// browser bars showing) the open book moves up under the language button, to leave the text its room.
const PHONE = [
  { w: 1.2, h: 1.55, area: 0.8, cy: 0.44 },   // cover, alone on screen
  { w: 1.5, h: 0.95, area: 0.5, cy: 0.27 },   // data page close-up
  { w: 1.85, h: 1.32, area: 0.5, cy: 0.27, rise: true },
  { w: 1.8, h: 0, area: 0.5, cy: 0.3 },       // boarding pass: frame its width, the top page may run off
  { w: 1.8, h: 0, area: 0.5, cy: 0.3 },
  { w: 1.85, h: 1.32, area: 0.5, cy: 0.27, rise: true },
  { w: 1.85, h: 1.32, area: 0.5, cy: 0.27, rise: true },
];

const view = { w: innerWidth, h: innerHeight, seen: innerHeight, t: Math.tan(13 * Math.PI / 180), mobile: isMobile() };
/** seen: the height left between the browser's bars, when that is less than h. */
export function setView(w, h, fov, seen = h) {
  Object.assign(view, { w, h, seen, t: Math.tan(fov * Math.PI / 360), mobile: isMobile() });
}

/** Camera distance z, sideways offset x and vertical offset y for spread k. */
function frameFor(k) {
  const { t } = view, asp = view.w / view.h;
  if (view.mobile) {
    const f = PHONE[k], z = Math.max(f.w / (2 * t * asp * 0.94), f.h / (2 * t * f.area * 0.94));
    const high = Math.min(f.cy, (56 + 0.27 * view.w) / view.h), cy = f.rise ? lerp(high, f.cy, clamp((view.seen - 640) / 200)) : f.cy;
    return { x: 0, y: (0.5 - cy) * 2 * t * z, z };
  }
  const frac = FRAC[k];
  if (!frac) return { x: 0, y: 0, z: 3.75 };
  let z;
  if (k === 1) z = Math.max(2.3, 1.62 / ((1 - frac) * 2 * t * asp));                 // close on the landscape data page, pass tips included
  else if (k === 3 || k === 4) z = 1.85 / ((1 - frac) * 2 * t * asp);                // on the pass; the top page runs off screen
  else z = Math.max(3.6, 2.0 / (0.97 * (1 - frac) * 2 * t * asp));
  return { x: SIDES[k] * frac * t * z * asp, y: 0, z };
}

/** The pose between two spreads. Between chapters the passport lifts and swings across. */
export function poseAt(p) {
  const q = clamp(p, 0, LAST), i = Math.min(LAST - 1, Math.floor(q)), f = q - i, e = smooth(f), j = i + 1;
  const swing = Math.sin(f * Math.PI), dir = Math.sign(SIDES[j] - SIDES[i]) || 1;
  const A = frameFor(i), B = frameFor(j);
  return {
    camZ: lerp(A.z, B.z, e),
    x: lerp(A.x, B.x, e),
    y: lerp(LIFT_Y[i] + A.y, LIFT_Y[j] + B.y, e),
    tilt: lerp(TILT[i], TILT[j], e),
    rz: lerp(ROTZ[i], ROTZ[j], e) - swing * 0.08 * dir,
    ry: swing * (view.mobile ? 0.2 : 0.42) * dir,
    rx: -swing * 0.14,
    lift: swing * (view.mobile ? 0.25 : 0.45),
  };
}
