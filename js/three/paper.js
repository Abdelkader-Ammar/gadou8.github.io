// Paper that behaves like paper. A turning leaf is a thin sheet simulated on a small grid (XPBD): it
// can bend but not stretch, it is stitched along the binding, gravity and air act on it, and it comes
// to rest on the curved stacks either side. A hand holds the lower corner, carries it over and lets go.
// No three.js in here: just numbers, so it can be run and tested on its own.
import { PW, PH, CW, CT, EPS } from './dims.js';

const NX = 20, NY = 14, N = NX * NY;       // the simulated grid: across the page, along the binding
const DX = PW / (NX - 1), DY = PH / (NY - 1);
const id = (i, j) => j * NX + i;

const GRAVITY = 11;                        // softened: a real page would be over in a blink
const DRAG_N = 5.2, DRAG_T = 0.7;          // air resists a sheet face-on far more than edge-on
const CREAK = 0.3;                         // how strongly paper resists being bent quickly, 0..1
const HAND_SPEED = 4.4;                    // rad/s, the fastest a hand carries a page over
const HAND_FORCE = 60;                     // rad/s², how quickly it gets going or turns back
const STEP = 0.0016;                       // seconds per step of the simulation
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------------- how a stack of pages lies ---------------- */
// An open passport is never flat: the pages dive into the stitching at the gutter, belly up beside it
// and run out level to the edge. The whole passport shares this state, updated as it opens and turns.
export const lie = { open: 0, bind: 0 };   // open 0..1 · bind: height of the stitching

const GUTTER = 0.036, BELLY = 0.2;
const dive = s => Math.exp(-s / GUTTER);
// the belly, plus cockling: paper that has been handled is never quite even (every sheet alike, or they would cut through each other)
const swell = (s, y) => 0.02 * s / BELLY * Math.exp(1 - s / BELLY) + 0.0022 * Math.sin(s * 5.1 + y * 3.3 + 1) * Math.sin(y * 4.7 - 2) * Math.min(1, s * 4);
/** Height of a resting sheet at distance s from the binding, y along it, on a stack of height h. */
export const restZ = (s, y, h) => h + lie.open * (swell(s, y) - (h - lie.bind) * dive(s));
/** Its distance from the binding seen from above: climbing out of the gutter costs a little length. */
export const restX = (s, h) => s - lie.open * 0.42 * (h - lie.bind) * (1 - dive(s));

// the same, looked up: the simulation asks for it a hundred thousand times a second
const FINE = 400, REACH = Math.ceil(1.2 * FINE) + 2;           // table steps per unit
const DIVE = Float32Array.from({ length: REACH }, (_, k) => dive(k / FINE));
const SWELL = Array.from({ length: NY }, (_, j) => Float32Array.from({ length: REACH }, (__, k) => swell(k / FINE, -PH / 2 + j * DY)));
function floorAt(x, j, hR, hL) {
  const h = x > 0 ? hR : hL, f = Math.min(REACH - 2, Math.abs(x) * FINE), k = f | 0, t = f - k, W = SWELL[j];
  return h + lie.open * (W[k] + (W[k + 1] - W[k]) * t - (h - lie.bind) * (DIVE[k] + (DIVE[k + 1] - DIVE[k]) * t));
}

/* ---------------- constraints, shared by every leaf ---------------- */
const links = [], bends = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  if (i + 1 < NX) links.push([id(i, j), id(i + 1, j), DX]);
  if (j + 1 < NY) links.push([id(i, j), id(i, j + 1), DY]);
  if (i + 1 < NX && j + 1 < NY) {
    const d = Math.hypot(DX, DY);
    links.push([id(i, j), id(i + 1, j + 1), d], [id(i + 1, j), id(i, j + 1), d]);
  }
  if (i > 0 && i + 1 < NX) bends.push([id(i - 1, j), id(i, j), id(i + 1, j), 1]);
  if (j > 0 && j + 1 < NY) bends.push([id(i, j - 1), id(i, j), id(i, j + 1), 0.55]);
}
const LA = Int32Array.from(links, l => l[0]), LB = Int32Array.from(links, l => l[1]), LR = Float32Array.from(links, l => l[2]);
const BA = Int32Array.from(bends, b => b[0]), BB = Int32Array.from(bends, b => b[1]), BC = Int32Array.from(bends, b => b[2]), BK = Float32Array.from(bends, b => b[3]);
const FREE = Float32Array.from({ length: N }, (_, k) => k % NX ? 1 : 0);      // 0: stitched in the binding

/* ---------------- sampling the grid ---------------- */
// Smooth (Catmull-Rom) weights at grid position f. Past the ends (a boarding pass is longer than its page) it carries
// on straight, in the direction of the last three cells, so a flick of the page's edge doesn't whip the end of the card.
function weights(f, n) {
  if (f <= 0) return [0, 1 - f / 3, 0, 0, f / 3];
  if (f >= n - 1) { const e = f - (n - 1); return [n - 4, -e / 3, 0, 0, 1 + e / 3]; }
  const i = Math.min(n - 2, Math.floor(f)), t = f - i, t2 = t * t, t3 = t2 * t;
  const a = -0.5 * t3 + t2 - 0.5 * t, b = 1.5 * t3 - 2.5 * t2 + 1, c = -1.5 * t3 + 2 * t2 + 0.5 * t, d = 0.5 * t3 - 0.5 * t2;
  if (i === 0) return [0, b + 2 * a, c - a, d, 0];
  if (i === n - 2) return [n - 4, 0, a, b - d, c + 2 * d];
  return [i - 1, a, b, c, d];
}
/** Where a list of points [s, y] sits on the grid, worked out once. */
export function sampler(points) {
  const n = points.length, base = new Int32Array(n), w = new Float32Array(n * 8), at = new Float32Array(n * 4);
  points.forEach(([s, y], k) => {
    at.set([s, y, swell(s, y), dive(s)], k * 4);
    const X = weights(s / DX, NX), Y = weights((y + PH / 2) / DY, NY);
    base[k] = id(X[0], Y[0]);
    for (let m = 0; m < 4; m++) { w[k * 8 + m] = X[m + 1]; w[k * 8 + 4 + m] = Y[m + 1]; }
  });
  return { n, base, w, at };
}

/* ---------------- a leaf ---------------- */
export class Leaf {
  /** stiff: 1 for a visa page, more for a heavier sheet. */
  constructor(stiff = 1) {
    this.stiff = stiff;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.nrm = new Float32Array(N * 3);
    this.side = 1;          // the stack it rests on, or rested on last: 1 right, -1 left
    this.hand = 0;          // how far round the hand is, 0..PI
    this.pace = 0;          // how fast it is going, rad/s
    this.grip = 0;          // how firmly it holds the page, 0..1
    this.flat = 1;          // 1 lying still on its stack, 0 fully simulated
    this.awake = false;
    this.quiet = 0;
    this.goal = 0;          // where the hand should take it, 0..PI
    this.hR = this.hL = 0;  // heights of the stacks it lies between
    this.under = null;      // the leaf it comes to rest on, if that one turns too
    this.load = 0;          // room to leave for what lies on its front, a boarding pass
  }

  /** Lay the grid on the stack it rests on. */
  place(h) {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = id(i, j) * 3, s = i * DX, y = -PH / 2 + j * DY;
      this.p[k] = this.side * restX(s, h); this.p[k + 1] = y; this.p[k + 2] = restZ(s, y, h);
    }
    this.v.fill(0);
  }

  /** Start of a frame: wake up if there is somewhere to go, and move the hand. Returns whether the leaf is in play. */
  begin(dt, haste) {
    const { goal } = this;
    if (!this.awake) {
      if (Math.abs(goal - (this.side > 0 ? 0 : Math.PI)) < 0.0126) return false;
      this.awake = true; this.flat = 1; this.quiet = this.grip = this.pace = 0; this.hand = this.side > 0 ? 0 : Math.PI;
      this.place(this.side > 0 ? this.hR : this.hL);
    }
    // the hand follows the scroll at a human speed (and slows down before it turns back), and lets go once the page
    // is past the point of falling
    const most = HAND_SPEED * haste, want = clamp((goal - this.hand) * Math.min(14, 1 / dt), -most, most);
    this.pace += clamp(want - this.pace, -HAND_FORCE * dt, HAND_FORCE * dt);
    const next = clamp(this.hand + this.pace * dt, 0, Math.PI);
    if (next === 0 || next === Math.PI) this.pace = 0;
    if (Math.abs(next - this.hand) > 1e-6) this.dir = Math.sign(next - this.hand);
    this.hand = next;
    const t = this.hand / Math.PI, left = this.dir > 0 ? t : 1 - t;   // left: share of the turn done, whichever way it goes
    const hold = ramp(0, 0.05, left) * (1 - ramp(0.78, 0.9, left));
    this.grip += clamp(hold - this.grip, -dt / 0.1, dt / 0.16);        // fingers close and open, they don't snatch
    this.normals();
    this.high = Math.min(1, 3 * Math.sin(this.angle()));
    return true;
  }

  /** End of a frame: once the hand is home and the sheet is still, it eases onto its resting shape. */
  settle(dt) {
    const { goal } = this;
    let fast = 0;
    for (let k = 0; k < N * 3; k += 13) fast = Math.max(fast, Math.abs(this.v[k]));
    const home = Math.abs(goal - this.hand) < 0.02 && (goal < 0.0126 || goal > Math.PI - 0.0126);
    this.quiet = home ? this.quiet + dt * (fast < 0.12 ? 2.5 : 1) : 0;
    if (home) this.side = goal > 1 ? -1 : 1;
    const pressed = home && goal < 1 && lie.open < 0.5;   // the cover coming down on it leaves no time to settle
    const settling = pressed || home && this.quiet > 0.42, below = this.under;
    this.flat = clamp(this.flat + (settling ? dt / (pressed ? 0.12 : 0.4) : -dt / 0.12));
    if (settling && below && below.awake) this.flat = Math.min(this.flat, below.flat, 0.999);   // never before the sheet it lies on
    if (settling && this.flat === 1) { this.awake = false; this.hand = this.side > 0 ? 0 : Math.PI; this.place(this.side > 0 ? this.hR : this.hL); }
  }

  /** How far the sheet as a whole has turned, 0..PI. */
  angle() {
    let x = 0, z = 0;
    for (const i of [NX >> 1, NX - 1]) for (const j of [1, NY >> 1, NY - 2]) { const k = id(i, j) * 3; x += this.p[k]; z += this.p[k + 2] - lie.bind; }
    return clamp(Math.atan2(z, x), 0, Math.PI);
  }

  /** How far its free edge stands off the right-hand stack, 0..PI: 0 when it lies on it. */
  loft() {
    if (!this.awake) return this.side > 0 ? 0 : Math.PI;
    let top = 0;
    for (let j = 0; j < NY; j++) for (const i of [NX >> 1, NX - 1]) {
      const k = id(i, j) * 3, x = this.p[k];
      top = Math.max(top, Math.atan2(this.p[k + 2] - restZ(Math.abs(x), this.p[k + 1], x > 0 ? this.hR : this.hL) - 0.004, x));
    }
    return top;
  }

  normals() {
    const { p, nrm } = this;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = id(Math.max(0, i - 1), j) * 3, b = id(Math.min(NX - 1, i + 1), j) * 3;
      const c = id(i, Math.max(0, j - 1)) * 3, d = id(i, Math.min(NY - 1, j + 1)) * 3;
      const ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2];
      const bx = p[d] - p[c], by = p[d + 1] - p[c + 1], bz = p[d + 2] - p[c + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z) || 1, k = id(i, j) * 3;
      nrm[k] = x / l; nrm[k + 1] = y / l; nrm[k + 2] = z / l;
    }
  }

  /** One small step: gravity, air, the hand, and the sheet holding its shape. */
  move(h) {
    const { p, q, v, nrm, grip, hR, hL } = this, kt = Math.max(0, 1 - DRAG_T * h);
    q.set(p);
    for (let j = 0; j < NY; j++) for (let i = 1; i < NX; i++) {
      const k = id(i, j) * 3;
      v[k + 2] -= GRAVITY * h;
      // a page about to land rides on the air trapped under it
      const gap = p[k + 2] - floorAt(p[k], j, hR, hL), cushion = gap > 0.25 ? 1 : 1 + 7 * Math.exp(-Math.max(0, gap) / 0.045);
      const vn = v[k] * nrm[k] + v[k + 1] * nrm[k + 1] + v[k + 2] * nrm[k + 2], f = Math.min(0.9, DRAG_N * cushion * h) * vn;
      v[k] = (v[k] - f * nrm[k]) * kt; v[k + 1] = (v[k + 1] - f * nrm[k + 1]) * kt; v[k + 2] = (v[k + 2] - f * nrm[k + 2]) * kt;
      p[k] += v[k] * h; p[k + 1] += v[k + 1] * h; p[k + 2] += v[k + 2] * h;
    }
    // stitched along the binding
    for (let j = 0; j < NY; j++) { const k = id(0, j) * 3; p[k] = 0; p[k + 1] = -PH / 2 + j * DY; p[k + 2] = lie.bind; }

    // the hand: carries the lower part of the free edge over in a flattened arc, so the sheet has to bow
    if (grip > 0.001) {
      const a = this.hand, sn = Math.sin(a), reach = PW * (0.972 - 0.2 * sn * sn);
      const tx = Math.cos(a) * reach, tz = (hR + hL) / 2 + sn * reach * 0.94;
      for (let j = 0; j < NY; j++) {
        const y = -PH / 2 + j * DY, hold = grip * Math.exp(-(((y + PH * 0.33) / 0.2) ** 2));
        if (hold < 0.01) continue;
        const w = 1 - Math.pow(1 - 0.09 * hold, h / 0.0016);
        const k = id(NX - 1, j) * 3;
        p[k] += (tx - p[k]) * w; p[k + 2] += (tz - p[k + 2]) * w;
      }
    }

    // bending: each run of three points wants to be straight
    const soft = 0.000007 / this.stiff / (h * h);
    for (let c = 0; c < BA.length; c++) {
      const a = BA[c] * 3, b = BB[c] * 3, d = BC[c] * 3;
      const wa = FREE[BA[c]], wb = FREE[BB[c]], wd = FREE[BC[c]];
      const g = -1 / (wa + 4 * wb + wd + soft / BK[c]);
      for (let m = 0; m < 3; m++) {
        const lam = g * (p[a + m] - 2 * p[b + m] + p[d + m]);
        p[a + m] += wa * lam; p[b + m] -= 2 * wb * lam; p[d + m] += wd * lam;
      }
    }
    // length: paper does not stretch (alternate directions so the error has nowhere to pile up)
    const M = LA.length;
    this.flip = !this.flip;
    for (let e = 0; e < M; e++) {
      const c = this.flip ? e : M - 1 - e;
      const a = LA[c] * 3, b = LB[c] * 3, wa = FREE[LA[c]], wb = FREE[LB[c]];
      if (!(wa + wb)) continue;
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const f = (l - LR[c]) / l / (wa + wb);
      p[a] += wa * f * x; p[a + 1] += wa * f * y; p[a + 2] += wa * f * z;
      p[b] -= wb * f * x; p[b + 1] -= wb * f * y; p[b + 2] -= wb * f * z;
    }
  }

  /** It comes to rest on the stacks (a hair above them, so nothing printed on the page below shows through while it settles). */
  land(h) {
    const { p, q, v, hR, hL } = this, hair = 0.003 * lie.open;
    for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k += 3) {
      const z = floorAt(p[k], j, hR, hL) + hair;
      if (p[k + 2] < z) { p[k + 2] = z; p[k] += (q[k] - p[k]) * 0.3; p[k + 1] += (q[k + 1] - p[k + 1]) * 0.3; }
    }
    for (let k = 0; k < N * 3; k++) v[k] = clamp((p[k] - q[k]) / h, -14, 14);
    // friction inside the paper: it swings freely but resists being bent quickly, so it never snaps from one curl to another
    const damp = 1 - Math.pow(1 - CREAK, h / STEP);
    for (let c = 0; c < BA.length; c++) {
      const a = BA[c] * 3, b = BB[c] * 3, d = BC[c] * 3;
      if (FREE[BB[c]]) for (let m = 0; m < 3; m++) v[b + m] += damp * ((v[a + m] + v[d + m]) / 2 - v[b + m]);
    }
  }

  /** Every point of a sampler, written to out (x, y, z in a row): the simulated sheet blended with the resting shape. */
  points(S, h, out) {
    const f = this.flat * this.flat * (3 - 2 * this.flat), g = 1 - f, { p, side } = this, { w, base, at } = S, rise = lie.open * (h - lie.bind);
    for (let k = 0, o = 0, e = 0; k < S.n; k++, o += 8, e += 3) {
      let X = 0, Y = 0, Z = 0;
      if (f < 1) for (let m = 0; m < 4; m++) {
        const wy = w[o + 4 + m];
        if (!wy) continue;
        const b = (base[k] + m * NX) * 3, c0 = w[o], c1 = w[o + 1], c2 = w[o + 2], c3 = w[o + 3];
        X += wy * (c0 * p[b] + c1 * p[b + 3] + c2 * p[b + 6] + c3 * p[b + 9]);
        Y += wy * (c0 * p[b + 1] + c1 * p[b + 4] + c2 * p[b + 7] + c3 * p[b + 10]);
        Z += wy * (c0 * p[b + 2] + c1 * p[b + 5] + c2 * p[b + 8] + c3 * p[b + 11]);
      }
      if (f > 0) {
        const a = k * 4, G = at[a + 3];
        X = X * g + side * (at[a] - 0.42 * rise * (1 - G)) * f; Y = Y * g + at[a + 1] * f; Z = Z * g + (h + lie.open * at[a + 2] - rise * G) * f;
      }
      out[e] = X; out[e + 1] = Y; out[e + 2] = Z;
    }
  }
}

/* ---------------- several leaves at once ---------------- */
// Two sheets sewn along the same line touch at the same distance from it, near enough: so contact is checked
// point against point, and the one in front is always further round than the one behind.
const NEAR = 0.8;   // cosine: sheets further apart than this can't be touching
function keepApart(a, b) {
  const P = a.p, Q = b.p, A = a.nrm, B = b.nrm, gap = EPS + 0.0034 * Math.max(a.high, b.high) + b.load * lie.open;
  for (let j = 0; j < NY; j++) for (let i = 1; i < NX; i++) {
    const k = id(i, j) * 3, ax = P[k], az = P[k + 2] - lie.bind, bx = Q[k], bz = Q[k + 2] - lie.bind;
    if (bx * az - bz * ax > 0 && ax * bx + az * bz < NEAR * Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz))) continue;
    let x = A[k] + B[k], y = A[k + 1] + B[k + 1], z = A[k + 2] + B[k + 2];
    const l = Math.sqrt(x * x + y * y + z * z);
    if (l < 0.5) continue;
    x /= l; y /= l; z /= l;
    const miss = gap * Math.min(1, i / 2) - (ax - bx) * x - (P[k + 1] - Q[k + 1]) * y - (az - bz) * z;
    if (miss <= 0) continue;
    const c = Math.min(0.008, miss) / 2;
    P[k] += c * x; P[k + 1] += c * y; P[k + 2] += c * z;
    Q[k] -= c * x; Q[k + 1] -= c * y; Q[k + 2] -= c * z;
  }
}
// the closing cover pushes the pages ahead of it. line: its centre line, 61 points [x, z, heading] from hinge to edge
function pushedBy(line, a) {
  const P = a.p, [ox, oz] = line[0];
  for (let i = 1; i < NX; i++) {
    const f = i * DX / CW * 60, m = Math.min(59, Math.floor(f)), t = f - m, U = line[m], V = line[m + 1];
    const cx = U[0] + (V[0] - U[0]) * t, cz = U[1] + (V[1] - U[1]) * t, hd = U[2] + (V[2] - U[2]) * t, nx = -Math.sin(hd), nz = Math.cos(hd);
    for (let j = 0; j < NY; j++) {
      const k = id(i, j) * 3, ax = P[k], az = P[k + 2], gx = cx - ox, gz = cz - oz, px = ax - ox, pz = az - oz;
      if (px * gz - pz * gx > 0 && gx * px + gz * pz < NEAR * Math.sqrt((gx * gx + gz * gz) * (px * px + pz * pz))) continue;
      const miss = CT / 2 + 0.0035 * a.high - (cx - ax) * nx - (cz - az) * nz;
      if (miss > 0) { const c = Math.min(0.012, miss); P[k] -= c * nx; P[k + 2] -= c * nz; }
    }
  }
}

/** Advance the leaves, first to last, by dt seconds. cover: the front cover's centre line while it is not lying open. */
export function turnPages(leaves, dt, cover) {
  const waiting = leaves.filter(L => L.awake || Math.abs(L.goal - L.hand) > 0.0126).length;
  const inPlay = leaves.filter(L => L.begin(dt, 1 + 0.12 * Math.max(0, waiting - 1)));   // a hand with many pages to turn hurries
  if (!inPlay.length) return inPlay;
  const n = Math.max(6, Math.ceil(dt / STEP)), h = dt / n;
  for (let k = 0; k < n; k++) {
    if (k && k % 5 === 0) for (const L of inPlay) L.normals();   // on a slow screen a page turns a long way in one frame
    for (const L of inPlay) L.move(h);
    for (let i = 1; i < inPlay.length; i++) keepApart(inPlay[i - 1], inPlay[i]);
    if (cover) {   // from the cover down
      for (const L of inPlay) pushedBy(cover, L);
      for (let i = 1; i < inPlay.length; i++) keepApart(inPlay[i - 1], inPlay[i]);
      pushedBy(cover, inPlay[0]);
    }
    for (const L of inPlay) L.land(h);
  }
  for (const L of inPlay) L.settle(dt);
  return inPlay;
}
