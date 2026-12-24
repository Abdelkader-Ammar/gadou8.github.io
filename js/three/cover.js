// The cover: one flexible sheet that runs from the back, round the spine, to the front. It is rebuilt
// from a bent centre line each time it moves, so the spine really folds and the front really flexes.
import * as THREE from 'three';
import { CW, CH, CR, CT, TOT } from './dims.js';

const { PI, sin, cos, abs, hypot, sqrt, min, max } = Math;
const RIM = CT / 2;                        // the cut edge is rounded over
const lerp = (a, b, k) => a + (b - a) * k;

/* ---------------- the sheet, laid out flat ---------------- */
// rows run along the binding, packed close at the top and bottom where the edge rolls over and the corners turn
const EDGE = [0, 0.0005, 0.0014, 0.0028, RIM, 0.008, 0.014, 0.022, CR];
const ROWS = [...EDGE.map(d => -CH / 2 + d), ...Array.from({ length: 19 }, (_, i) => -CH / 2 + CR + (CH - 2 * CR) * (i + 1) / 20), ...EDGE.map(d => CH / 2 - d).reverse()];
const COLS = 40;
const SPINE = 14;

// how far a row reaches from the hinge before the rounded corner cuts it off
const reach = y => { const q = abs(y) - (CH / 2 - CR); return q > 0 ? CW - CR + sqrt(max(0, CR * CR - q * q)) : CW; };
// distance in from the cut edge at (r, y), and which way is out
function rim(r, y) {
  const qx = r - (CW - CR), qy = abs(y) - (CH / 2 - CR), sy = Math.sign(y);
  if (qx > 0 && qy > 0) { const l = hypot(qx, qy) || 1e-6; return [max(0, CR - l), qx / l, sy * qy / l]; }
  return CW - r < CH / 2 - abs(y) ? [CW - r, 1, 0] : [CH / 2 - abs(y), 0, sy];
}

/* ---------------- the centre line ---------------- */
// the fold: bends hardest at two creases, so the spine is squared off rather than a tube
const foldBend = q => 1 + 1.5 * Math.exp(-(((q - 0.17) / 0.11) ** 2)) + 1.5 * Math.exp(-(((q - 0.83) / 0.11) ** 2));
const FOLD = (() => {   // share of the fold's turn done at each step across the spine
  const n = 60, acc = [0];
  for (let i = 0; i < n; i++) acc.push(acc[i] + foldBend((i + 0.5) / n));
  return acc.map(v => v / acc[n]);
})();
const folded = q => { const f = q * 60, i = min(59, Math.floor(f)); return lerp(FOLD[i], FOLD[i + 1], f - i); };
// the spine's length when shut: exactly enough to climb from the back cover to the front
const SPINE_LEN = (() => { let up = 0; for (let i = 0; i < 200; i++) up += sin(PI * (1 - folded((i + 0.5) / 200))) / 200; return (TOT - CT) / up; })();

/** Heading of the front cover at a share q of its width, for a turn of phi. */
const flex = (q, phi, lift) => {
  const early = sin(phi) * cos(phi * 0.5 + 0.35);                 // led by the hand at the free edge, trailing as it lands
  return phi + 0.34 * early * (q - 0.35) + lift * (0.45 + 0.75 * q);
};

export class Cover {
  /** materials: { front, rest, insideFront, insideBack } */
  constructor(materials) {
    this.group = new THREE.Group();
    const front = Array.from({ length: COLS + 1 }, (_, i) => i / COLS);
    // columns bunch up at the free edge, where the rim rolls over
    const across = (q, y) => { const R = reach(y), inner = R - 0.02; return q < 0.8 ? inner * (q / 0.8) : inner + 0.02 * (1 - (1 - (q - 0.8) / 0.2) ** 2.2); };
    this.parts = [];
    const part = (kind, inside, qs, mat, uv) => {
      const nv = ROWS.length * qs.length, g = new THREE.BufferGeometry(), idx = [], w = qs.length;
      const P = [], U = new Float32Array(nv * 2), E = new Float32Array(nv);
      ROWS.forEach((y, j) => qs.forEach((q, i) => {
        const r = kind === 'spine' ? q : across(q, y), [d, ox, oy] = kind === 'spine' ? [CH / 2 - abs(y), 0, Math.sign(y)] : rim(r, y);
        const k = min(1, d / RIM), over = 1 - k;                  // over: how far the edge has rolled, 1 at the very rim
        P.push({ r, y, off: RIM * sqrt(max(0, 1 - over * over)), up: sqrt(max(0, 1 - over * over)), ox: ox * over, oy: oy * over });
        const [u, v] = uv(r, y); U[(j * w + i) * 2] = u; U[(j * w + i) * 2 + 1] = v; E[j * w + i] = d;
        if (i && j) {
          const a = (j - 1) * w + i - 1, b = a + 1, c = a + w, e = c + 1;
          // the back runs the other way along the centre line, and the inside faces the other way again
          ((kind === 'back') !== inside) ? idx.push(a, e, b, a, c, e) : idx.push(a, b, e, a, e, c);
        }
      }));
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setAttribute('edge', new THREE.BufferAttribute(E, 1));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = !inside; m.receiveShadow = true; m.frustumCulled = false;
      this.group.add(m);
      this.parts.push({ kind, inside, P, g });
      return m;
    };
    const tileV = y => 1 + (y - CH / 2) / CW;                      // the bare grain carries on from the front's
    const spine = Array.from({ length: SPINE + 1 }, (_, i) => i / SPINE);
    part('front', false, front, materials.front, (r, y) => [r / CW, y / CH + 0.5]);
    part('spine', false, spine, materials.rest, (q, y) => [1 - (1 - q) * SPINE_LEN / CW, tileV(y)]);
    part('back', false, front, materials.rest, (r, y) => [1 - (SPINE_LEN + r) / CW, tileV(y)]);
    part('front', true, front, materials.insideFront, (r, y) => [1 - r / CW, y / CH + 0.5]);
    part('spine', true, spine, materials.rest, (q, y) => [1 - q * SPINE_LEN / CW, tileV(y)]);
    part('back', true, front, materials.insideBack, (r, y) => [r / CW, y / CH + 0.5]);
    this.last = [];
    this.line = null;   // the front's centre line: 61 points [x, z, heading], from the hinge to the free edge
  }

  /** phi: how far it is open, 0..PI. lift: the shut cover flexing up at the free edge, radians. Returns whether it moved. */
  pose(phi, lift) {
    if (this.last[0] === phi && this.last[1] === lift) return false;
    this.last = [phi, lift];
    const open = phi / PI, len = lerp(SPINE_LEN, 0.02, open * open), x0 = 0.01 * open;   // opened flat, the spine disappears under the pages
    // walk the centre line: the spine, then the front cover
    const S = [[x0, CT / 2, PI]], F = [];
    for (let i = 0, x = x0, z = CT / 2; i < 60; i++) {
      const h = PI - (PI - phi - lift * 0.3) * folded((i + 0.5) / 60);
      x += cos(h) * len / 60; z += sin(h) * len / 60;
      S.push([x, z, PI - (PI - phi - lift * 0.3) * folded((i + 1) / 60)]);
    }
    let [x, z] = S[60];
    F.push([x, z, flex(0, phi, lift)]);
    for (let i = 0; i < 60; i++) {
      const h = flex((i + 0.5) / 60, phi, lift);
      x += cos(h) * CW / 60; z += sin(h) * CW / 60;
      F.push([x, z, flex((i + 1) / 60, phi, lift)]);
    }
    this.line = F;
    const at = (T, q) => { const f = min(1, max(0, q)) * 60, i = min(59, Math.floor(f)), t = f - i; return [lerp(T[i][0], T[i + 1][0], t), lerp(T[i][1], T[i + 1][1], t), lerp(T[i][2], T[i + 1][2], t)]; };

    for (const { kind, inside, P, g } of this.parts) {
      const pos = g.attributes.position.array, nor = g.attributes.normal.array, s = inside ? -1 : 1;
      let key = NaN, c = null;
      P.forEach((v, k) => {
        if (v.r !== key) { key = v.r; c = kind === 'front' ? at(F, v.r / CW) : kind === 'spine' ? at(S, v.r) : [x0 + v.r, CT / 2, PI]; }
        const [cx, cz, h] = c, nx = -sin(h), nz = cos(h);           // nx, nz: away from the pages
        const out = kind === 'back' ? -1 : 1;                       // the back's free edge lies at the start of the line
        const tx = cos(h) * out, tz = sin(h) * out, o = k * 3;
        pos[o] = cx + nx * v.off * s; pos[o + 1] = v.y; pos[o + 2] = cz + nz * v.off * s;
        nor[o] = nx * v.up * s + tx * v.ox; nor[o + 1] = v.oy; nor[o + 2] = nz * v.up * s + tz * v.ox;
      });
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    }
    return true;
  }
}
