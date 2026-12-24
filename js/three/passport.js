// The passport itself: the cover, the two page blocks, the leaves that turn, the boarding passes tucked
// between them and the stamps on them. Everything is posed from one number, the spread position.
import * as THREE from 'three';
import { DATA } from '../data.js';
import { canvas, rand, smooth, clamp, lerp, isMobile } from '../util.js';
import { CR, CT, PT, PW, PH, NLEAF, EPS, STACK, PX, PY, CW } from './dims.js';
import { book, maxAniso } from './stage.js';
import { texOf, reprintPages } from './pages.js';
import { ticketArt, ticketBack, ticketNotches, uvArt, TICKET_W, TICKET_H } from './print.js';
import { UVU, leather, paper, card, ink } from './materials.js';
import { Cover } from './cover.js';
import { Leaf, lie, sampler, restX, restZ, turnPages } from './paper.js';

const ANISO = Math.min(8, maxAniso);
const srgb = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t; };

/* ---------------- flexible meshes ---------------- */
// a grid of points on a leaf: rows * cols, each at [s, y] (distance from the binding, position along it)
function sheetGrid(rows, cols, at, uvAt) {
  const pts = [], uv = [], idx = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = at(i / (cols - 1), j / (rows - 1), i, j);
    pts.push(p); uv.push(...uvAt(p, i / (cols - 1), j / (rows - 1)));
    if (i && j) { const a = (j - 1) * cols + i - 1, c = a + cols; idx.push(a, a + 1, c + 1, a, c + 1, c); }
  }
  const g = new THREE.BufferGeometry(), dyn = () => new THREE.BufferAttribute(new Float32Array(pts.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', dyn()); g.setAttribute('normal', dyn());
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
  return { g, pts, S: sampler(pts), rows, cols };
}
/** The shape of a grid lying on a leaf, resting height h, written to P and N. raise(k): how far point k stands off the paper. */
function shape({ S, pts, rows, cols }, leaf, h, raise, P, N) {
  leaf.points(S, h, P);
  normals(P, N, rows, cols);
  if (raise) {
    for (let k = 0; k < pts.length; k++) { const r = raise(k); P[k * 3] += N[k * 3] * r; P[k * 3 + 1] += N[k * 3 + 1] * r; P[k * 3 + 2] += N[k * 3 + 2] * r; }
    normals(P, N, rows, cols);
  }
}
function drape(G, leaf, h, raise) {
  const { position, normal } = G.g.attributes;
  shape(G, leaf, h, raise, position.array, normal.array);
  position.needsUpdate = normal.needsUpdate = true;
}
function normals(P, N, rows, cols) {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = (j * cols + Math.max(0, i - 1)) * 3, b = (j * cols + Math.min(cols - 1, i + 1)) * 3;
    const c = (Math.max(0, j - 1) * cols + i) * 3, d = (Math.min(rows - 1, j + 1) * cols + i) * 3;
    const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[d] - P[c], by = P[d + 1] - P[c + 1], bz = P[d + 2] - P[c + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z) || 1, k = (j * cols + i) * 3;
    N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l;
  }
}

// a page: rounded outer corners cut in the mesh itself, points gathered in the gutter where it bends most
const CORNER = [0, 0.0015, 0.005, 0.011, 0.02, CR];
const pageRows = n => [...CORNER.map(d => -PH / 2 + d), ...Array.from({ length: n }, (_, i) => -PH / 2 + CR + (PH - 2 * CR) * (i + 1) / (n + 1)), ...CORNER.map(d => PH / 2 - d).reverse()];
const pageReach = y => { const q = Math.abs(y) - (PH / 2 - CR); return q > 0 ? PW - CR + Math.sqrt(Math.max(0, CR * CR - q * q)) : PW; };
// fine: for a page with a boarding pass on it, so that both follow the same bend closely and never cut through each other
const pageGrid = fine => { const Y = pageRows(fine ? 33 : 17); return sheetGrid(Y.length, fine ? 48 : 36, (q, _, i, j) => [Math.pow(q, 1.45) * pageReach(Y[j]), Y[j]], ([s, y]) => [s / PW, y / PH + 0.5]); };

/* ---------------- the page blocks ---------------- */
// the cut edges of the pages you don't turn: a wall round the outline, its top following the open page
function pageBlock(dir, mat) {
  const line = [], w = PW - 0.003, h = PH / 2 - 0.0015, n = 26, r = CR;
  for (let i = 0; i <= n; i++) line.push([Math.pow(i / n, 1.6) * (w - r), -h]);
  for (let i = 1; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; line.push([w - r + r * Math.cos(a), -h + r + r * Math.sin(a)]); }
  for (let i = 1; i <= 12; i++) line.push([w, -h + r + (2 * h - 2 * r) * i / 12]);
  for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; line.push([w - r + r * Math.cos(a), h - r + r * Math.sin(a)]); }
  for (let i = 1; i <= n; i++) line.push([Math.pow(1 - i / n, 1.6) * (w - r), h]);
  const g = new THREE.BufferGeometry(), K = line.length, pos = new Float32Array(K * 6), nor = new Float32Array(K * 6), uv = new Float32Array(K * 4), idx = [];
  let run = 0;
  line.forEach(([s, y], k) => {
    const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(K - 1, k + 1)]], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    if (k) run += Math.hypot(s - line[k - 1][0], y - line[k - 1][1]);
    for (let m = 0; m < 2; m++) { const o = k * 2 + m; nor.set([dir * ty / l, -tx / l, 0], o * 3); uv.set([run * 1.1, m], o * 2); }
    if (k) { const o = k * 2; idx.push(o - 2, o, o + 1, o - 2, o + 1, o - 1); }
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = m.castShadow = true;
  /** height: thickness of the block. Its sheets fan out at the edge as the stack bends into the gutter. */
  m.stack = height => {
    m.visible = height > 0.0008;
    if (!m.visible) return;
    line.forEach(([s, y], k) => {
      pos.set([dir * s, y, CT, dir * Math.max(0, restX(s, CT + height)), y, restZ(s, y, CT + height)], k * 6);
      uv[k * 4 + 3] = height / PT;
    });
    g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
  };
  return m;
}
// the cut edge itself: a couple of dozen sheets, no two quite in line
function edgeArt() {
  const c = canvas(1024, 128), x = c.getContext('2d'), r = rand(5), n = 19;
  x.fillStyle = '#8d8575'; x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < n; i++) {
    const y = i / n * 128, h = 128 / n, tone = 205 + r() * 34, a = r() * 9, b = 0.004 + r() * 0.01;
    for (let px = 0; px < 1024; px += 4) {
      const t = tone + 7 * Math.sin(px * 0.05 + a * 3) * Math.sin(px * b + a), g = h * (0.24 + 0.16 * Math.sin(px * b * 1.7 + a * 2));
      x.fillStyle = `rgb(${t},${t * 0.965},${t * 0.885})`; x.fillRect(px, y + g * 0.5 + 0.5 * Math.sin(px * b + a), 4, h - g);
    }
  }
  const t = srgb(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---------------- build ---------------- */
export async function buildPassport(pages) {
  UVU.uUvMap.value = srgb(new THREE.CanvasTexture(uvArt()));

  const loader = new THREE.TextureLoader();
  const tex = file => new Promise((ok, fail) => loader.load('assets/textures/' + file, t => { t.anisotropy = ANISO; ok(t); }, undefined, () => fail(new Error(file + ' failed to load'))));
  const [grain, press, coverUv] = await Promise.all([tex('grain.jpg'), tex(isMobile() ? 'sm/press.jpg' : 'press.jpg'), tex('cover_uv.jpg').then(srgb)]);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;

  /* the cover, with the endpapers glued inside it */
  const endF = paper(texOf(pages.endFront), THREE.FrontSide, { dark: true });
  const endB = paper(texOf(pages.endBack), THREE.FrontSide, { dark: true });
  const cover = new Cover({ front: leather(grain, press, coverUv), rest: leather(grain), insideFront: endF, insideBack: endB });
  book.add(cover.group);

  /* the page blocks */
  const edges = edgeArt();
  const blockMat = new THREE.MeshStandardMaterial({ map: edges, bumpMap: edges, bumpScale: 0.6, roughness: 0.9, side: THREE.DoubleSide, color: '#f4f1ea', emissiveMap: edges, emissive: '#ffffff', emissiveIntensity: 0.13 });   // light bounces between the sheets
  const blockR = pageBlock(1, blockMat), blockL = pageBlock(-1, blockMat);
  book.add(blockR, blockL);
  // shut, the sheets fold round inside the spine: a half-round of page edges at the head and the tail
  const foldGeo = new THREE.CircleGeometry(PT / 2, 20, Math.PI / 2, Math.PI), fuv = foldGeo.attributes.uv, fp = foldGeo.attributes.position;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, Math.atan2(fp.getY(i), -fp.getX(i)) * 0.03, 0.5 + 0.5 * Math.hypot(fp.getX(i), fp.getY(i)) / (PT / 2));
  const folds = [-1, 1].map(s => {
    const m = new THREE.Mesh(foldGeo, blockMat); m.rotation.x = Math.PI / 2; m.position.set(0.0005, s * (PH / 2 - 0.0015), CT + PT / 2);
    book.add(m); return m;
  });

  /* the leaves */
  const leaves = pages.leaves.map(([front, back], i) => {
    const G = pageGrid(i === 2 || i === 3), tf = texOf(front), tb = texOf(back, true);
    // the data page is a laminated card: nothing shows through it, so the photo never ghosts onto its back
    const a = new THREE.Mesh(G.g, paper(tf, THREE.FrontSide, i ? { behind: tb } : { holo: true }));
    const b = new THREE.Mesh(G.g, paper(tb, THREE.BackSide, i ? { behind: tf } : {}));
    a.castShadow = true; a.receiveShadow = b.receiveShadow = true;      // one of the two is enough to cast
    a.frustumCulled = b.frustumCulled = false;
    book.add(a, b);
    // laminate is stiff, and a boarding pass stiffens the page it lies on
    return Object.assign(new Leaf(i === 0 ? 2.2 : i === 2 || i === 3 ? 2.6 : 1), { G, front: a, back: b, riders: [], h: 0, turn: 0 });
  });

  /* boarding passes: longer than the passport is tall, so both ends stick out, before and after their page has turned */
  const TL = 1.56, TWD = TL * TICKET_H / TICKET_W;
  const ON = [[2, 0.44, 0.035], [3, 0.47, -0.05]];   // [leaf, centre distance from the binding, tilt]
  const past = y => clamp((Math.abs(y) - PH / 2 - 0.035) / (TL / 2 - PH / 2 - 0.035));   // how far past the page, 0..1, from one cell of the mesh beyond it
  const notches = new THREE.CanvasTexture(ticketNotches()), plain = srgb(new THREE.CanvasTexture(ticketBack())); notches.anisotropy = plain.anisotropy = ANISO;
  const tickets = DATA.experience.slice(0, ON.length).map((flight, i) => {
    const t = srgb(new THREE.CanvasTexture(ticketArt(flight, i)));
    const [leaf, sc, rot] = ON[i], L = leaves[leaf];
    // long side along the page, top of the art toward the binding
    // the corners are rounded in the mesh (the mask only punches the tear notches)
    const R = 34 / TICKET_W * TL, round = Array.from({ length: 9 }, (_, k) => (1 - Math.cos(k / 8 * Math.PI / 2)) * R / TWD), rows = [...round, ...Array.from({ length: 19 }, (_, k) => lerp(R / TWD, 1 - R / TWD, (k + 1) / 20)), ...round.map(d => 1 - d).reverse()];
    const G = sheetGrid(rows.length, 48, (q, _, __, j) => {
      const v = rows[j], c = Math.max(0, R - Math.min(v, 1 - v) * TWD), trim = R - Math.sqrt(R * R - c * c);
      const s0 = (0.5 - v) * TWD, y0 = (q - 0.5) * (TL - 2 * trim);
      return [sc + s0 * Math.cos(rot) - y0 * Math.sin(rot), s0 * Math.sin(rot) + y0 * Math.cos(rot), y0 / TL + 0.5, v];
    }, p => [p[2], p[3]]);
    const front = new THREE.Mesh(G.g, card(notches, { map: t, color: '#faf8f3' }));
    const back = new THREE.Mesh(G.g, card(notches, { map: plain, color: '#d9d4c8', roughness: 0.75, side: THREE.BackSide }));
    front.castShadow = front.receiveShadow = back.receiveShadow = true; front.frustumCulled = back.frustumCulled = false;
    book.add(front, back);
    // toward the desk, whichever way up the page lies. The pass underneath hangs lower, or they would cut through each
    // other: that is the second one until the pages turn over, then the first
    const droop = (y, up) => { const out = Math.max(0, Math.abs(y) - PH / 2 - 0.02) / (TL / 2 - PH / 2 - 0.02); return 0.022 * out * out * (0.775 + (i ? 0.375 : -0.375) * up); };   // up: 1 on the right, -1 turned over
    const sag = y => { const up = Math.cos(L.turn); return -up * droop(y, up); };
    // card that has been in a pocket: the corners spring up off the page, and the ends that stick out of a shut passport sag
    const bow = (s0, y0) => { const a = Math.abs(y0) / (TL / 2), b = Math.abs(s0) / (TWD / 2); return 0.0015 + 0.02 * a ** 3 + 0.007 * b * b * (0.4 + a) + 0.0025 * (1 + Math.sin(y0 * 4 + i * 2)); };
    const ticket = { t, flight, i, leaf, G, shown: 0, over: [0, 0] };   // over: how far its ends still stand above their rest, on the right and on the left
    /** Where points of the page fall on this pass, [across, along] from its middle. */
    ticket.under = pts => pts.map(([s, y]) => [(s - sc) * Math.cos(rot) + y * Math.sin(rot), y * Math.cos(rot) - (s - sc) * Math.sin(rot)]);
    /** How far the pass stands off its page at those places. */
    ticket.raise = places => { const B = places.map(p => bow(...p)); return k => 0.0006 + 0.0016 * (1 - L.flat) + lerp(sag(places[k][1]), B[k], ticket.shown); };
    L.load = 0.0045;
    const places = ticket.under(G.pts), ends = places.flatMap((_, k) => (Math.abs(G.pts[k][1]) > PH / 2 ? [k] : []));
    L.riders.push({ G, raise: ticket.raise(places) });
    /** The ends past the page land too: they never swing lower than where they come to rest, or than the other pass if that
        lies there and hasn't settled yet. Returns whether they touched. */
    ticket.land = P => {
      const other = tickets[1 - i], below = [i ? 0 : other.over[0], i ? other.over[1] : 0], top = [0, 0];   // the first lies over the second on the right, under it on the left
      let met = false;
      for (const k of ends) {
        const o = k * 3, x = P[o], left = x > 0 ? 0 : 1, up = 1 - 2 * left;
        const out = Math.min(Math.abs(places[k][1]), Math.abs(P[o + 1]) + 0.03);   // a corner curled back over the page can't hang below it
        const rest = restZ(Math.abs(x), P[o + 1], left ? L.hL : L.hR) + 0.0006 * up - droop(out, up);
        const z = rest + below[left] * (left ? past(P[o + 1]) : 1);   // turned over, its own page lies on top of it: only the part past the page can rise
        if (P[o + 2] < z) { P[o + 2] = z; met = true; }
        top[left] = Math.max(top[left], P[o + 2] - rest - 0.001);
      }
      ticket.over = [L.turn < 0.3 ? top[0] : 0, L.turn > Math.PI - 0.3 ? top[1] : 0];
      return met;
    };
    return ticket;
  });
  // past the edge of the page nothing keeps the two passes apart, so the second one yields to the first: it is always on
  // the binding side of it. `first` is the first pass, worked out at the second one's own points
  const [passA, passB] = tickets, first = (() => {
    const at = passA.under(passB.G.pts), n = at.length * 3;
    return { raise: passA.raise(at), P: new Float32Array(n), N: new Float32Array(n),
      near: at.map(([s, y]) => smooth(clamp(1 - Math.max(0, Math.abs(s) - TWD / 2, Math.abs(y) - TL / 2) / 0.05))) };   // it fades out beside the card
  })();
  function part(P) {
    const A = leaves[passA.leaf], B = leaves[passB.leaf], { G } = passB, { P: Q, N: M, near } = first;
    if (Math.abs(A.turn - B.turn) > 1) return false;
    shape(G, A, A.h, first.raise, Q, M);
    let met = passA.land(Q);
    for (let k = 0; k < near.length; k++) {
      const o = k * 3, x = P[o] - Q[o], y = P[o + 1] - Q[o + 1], z = P[o + 2] - Q[o + 2];
      if (!near[k] || x * x + y * y + z * z > 0.02) continue;
      const miss = x * M[o] + y * M[o + 1] + z * M[o + 2] + 0.0004 + 0.004 * past(P[o + 1]) ** 2;   // about what they keep at rest
      if (miss <= 0) continue;
      met = true;
      for (let m = 0; m < 3; m++) P[o + m] -= M[o + m] * miss * near[k];
    }
    return met;
  }
  /** After a pass has been laid on its page: what it touches. */
  function touch(pass) {
    const { G } = pass, { position, normal } = G.g.attributes, landed = pass.land(position.array), parted = pass === passB && part(position.array);
    if (landed || parted) normals(position.array, normal.array, G.rows, G.cols);
  }

  /* stamps: ink on the page itself. Each one draws the page's own triangles once more, only those it covers, so it lies
     exactly in the paper: it can't sink in, float, or show through the page above. Fading one never reprints the page */
  const inks = pages.stamps.map(({ leaf, side, art: draw, x: cx, y: cy, rot, scale, ink: level }) => {
    const art = draw(), t = new THREE.CanvasTexture(art); t.anisotropy = ANISO;
    const w = art.width * scale, h = art.height * scale, c = Math.cos(rot), sn = Math.sin(rot), L = leaves[leaf], page = L.G.g;
    // where each point of the page falls on the stamp, 0..1 across it (y down on the page canvas, up in the texture)
    const uv = Float32Array.from(L.G.pts.flatMap(([s, y]) => {
      const X = (side === 'R' ? s / PW : 1 - s / PW) * PX - cx, Y = (0.5 - y / PH) * PY - cy;
      return [(X * c + Y * sn) / w + 0.5, 0.5 - (Y * c - X * sn) / h];
    }));
    const all = page.index.array, covered = [];
    for (let k = 0; k < all.length; k += 3) {
      const tri = [all[k], all[k + 1], all[k + 2]], misses = m => tri.every(i => uv[i * 2 + m] < 0) || tri.every(i => uv[i * 2 + m] > 1);
      if (!misses(0) && !misses(1)) covered.push(...tri);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', page.attributes.position); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(covered);
    const mat = ink(t, side === 'R' ? THREE.FrontSide : THREE.BackSide), m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1;
    book.add(m);
    return { m, mat, t, draw, level, last: -1, L, up: null };
  });

  /* ---------------- posing ---------------- */
  // The passport follows the scroll like a thing with weight: it never jumps, the cover takes its time, and it
  // can't shut faster than the pages under it fall back. So `at`, where it really is, may trail the scroll a moment.
  const FOLLOW = 13, APART = 0.5;                  // 1/s · radians between two pages in the air
  const COVER_SPEED = 2.1, COVER_FORCE = 30;       // covers per second, and per second²
  const unsmooth = y => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(y)) / 3);
  let at = 0, speed = 0, lastStack = '', clock = performance.now();
  function follow(target, dt) {
    if (Math.abs(target - at) < 2e-4 && Math.abs(speed) < 2e-3) { at = target; speed = 0; return; }
    const x = at - target, c = speed + FOLLOW * x, e = Math.exp(-FOLLOW * dt);
    let next = target + (x + c * dt) * e, v = (speed - FOLLOW * c * dt) * e;
    if (Math.min(at, next) < 1) next = clamp(next, at - COVER_SPEED * dt, at + COVER_SPEED * dt);
    // the page standing highest holds the cover up
    const top = Math.max(...leaves.map(L => L.loft()));
    const held = top > 0.004 ? unsmooth((top + 0.3 * Math.min(1, top * 3)) / Math.PI) : 0;
    if (next < at && held) next = Math.max(next, at - Math.max(0, at - held) * Math.min(1, dt * 12));   // it eases down onto it
    if (Math.min(at, next) < 1) {   // the cover has weight: it slows down before it turns back
      const was = clamp(speed, -COVER_SPEED, COVER_SPEED);
      v = clamp((next - at) / dt, was - COVER_FORCE * dt, was + COVER_FORCE * dt);
      next = Math.max(0, at + v * dt);
    }
    if ((at - target) * (next - target) < 0) { next = target; v = 0; }   // never past it: a hair too far lifts the next page and drops it again
    at = next; speed = v;
  }

  /** Pose the passport for spread position target (0 closed … 6 last spread); lift raises the closed cover a little.
      The pages are physical, so they keep moving a moment after the scroll stops: moving says there is more to draw. */
  function update(target, lift = 0) {
    const now = performance.now(), dt = clamp((now - clock) / 1000, 0.001, 0.0336); clock = now;   // below 30 fps time runs a little slow, so pages never skip through each other
    follow(target, dt);
    const p = at, open = smooth(clamp(p)), phi = open * Math.PI, flexed = lift * (1 - open);
    // the stacks: a leaf leaves the right block as it lifts and joins the left block as it lands
    let gone = 0, landed = 0;
    leaves.forEach(L => { const t = L.hand / Math.PI; gone += Math.min(1, t / 0.12); landed += Math.max(0, (t - 0.88) / 0.12); });
    const hR = STACK * (1 - gone / NLEAF), hL = STACK * landed / NLEAF;
    const stack = `${hR.toFixed(6)} ${hL.toFixed(6)} ${open.toFixed(6)}`, restack = stack !== lastStack;
    lastStack = stack;

    book.position.x = lerp(-CW / 2, 0, open);
    // at rest the cover never quite shuts: paper pushes back
    const moved = cover.pose(phi, 0.03 * (1 - open) + flexed);
    lie.open = open; lie.bind = CT + 0.004 + 0.5 * Math.min(hL, hR);
    if (restack) {
      blockR.stack(hR); blockL.stack(open > 0.98 ? hL : 0);
      folds.forEach(f => { f.visible = open < 0.9; f.scale.x = 1 - open; });
    }

    /* the leaves: each hand keeps a little behind the one before it, whichever way they go */
    leaves.forEach((L, i) => {
      const want = clamp(p - 1 - i) * Math.PI, before = leaves[i - 1], after = leaves[i + 1];
      const most = !before || before.hand > Math.PI - 0.02 ? Math.PI : Math.max(L.hand, before.hand - APART);
      const least = !after || after.hand < 0.02 ? 0 : Math.min(L.hand, after.hand + APART);
      L.goal = clamp(want, least, most);
      L.hR = CT + hR + (NLEAF - i) * EPS; L.hL = CT + hL + (i + 1) * EPS;
      L.under = (L.goal > Math.PI / 2 ? before : after) || null;
    });
    const live = turnPages(leaves, dt, open < 0.999 ? cover.line : null);
    leaves.forEach(L => {
      L.live = live.includes(L);
      L.h = L.side > 0 ? L.hR : L.hL;
      L.turn = L.awake ? L.angle() : L.side > 0 ? 0 : Math.PI;
    });
    const moving = live.length > 0 || at !== target;
    const inAir = leaves.filter(L => L.awake), first = inAir[0], last = inAir[inAir.length - 1];
    const topR = leaves.find(L => !L.awake && L.side > 0), topL = leaves.findLast(L => !L.awake && L.side < 0);
    leaves.forEach((L, i) => {
      const seen = L.awake || L === topR || L === topL;                  // the rest are buried in the stacks
      if (seen && !L.front.visible) L.dirty = true;                      // it was buried: its shape is from the last time it showed
      L.front.visible = L.back.visible = seen;
      const flat = L.awake ? 0 : 1, f = L.front.material.sheet, b = L.back.material.sheet;
      f.air.value = b.air.value = 1 - L.flat; f.gutter.value = b.gutter.value = open;
      // the sheet hanging over each page, for the shade under it
      f.wedge.value = L.awake ? Math.PI - L.turn : L === topR ? (last ? last.turn : Math.max(0.03, p < 1 ? phi + flexed : Math.PI)) : Math.PI;
      b.wedge.value = L.awake ? L.turn : flat && first ? Math.PI - first.turn : Math.PI;
      const pass = tickets.find(t => t.leaf === i);
      if (pass) {   // it springs up as the page above turns away from its own, and is pressed flat again as they meet
        const shown = smooth(clamp((leaves[i - 1].turn - L.turn - 1.05) / 1.9));
        if (Math.abs(shown - pass.shown) > 1e-4) { pass.shown = shown; L.dirty = true; }
      }
      if (!(L.live || L.dirty || restack)) return;
      L.dirty = false;
      if (seen) drape(L.G, L, L.h);
      L.riders.forEach(r => drape(r.G, L, L.h, r.raise));
      if (pass === passA) leaves[passB.leaf].dirty = true;   // the second pass makes room for the first
      if (pass) touch(pass);
    });
    endF.sheet.wedge.value = p < 1 ? Math.max(0.03, phi + flexed) : first ? Math.PI - first.turn : Math.PI;
    endB.sheet.wedge.value = last ? last.turn : Math.PI;
    endF.sheet.gutter.value = endB.sheet.gutter.value = open;

    // stamp ink: an opacity per stamp; report a change so the frame gets drawn
    let inked = false;
    inks.forEach(k => {
      // it is on the paper all the time; the page bends, so what faces away is hidden bit by bit (one-sided, see ink())
      const up = k.L.front.visible;
      const v = Math.round(k.level() * 1000) / 1000;
      if (v === k.last && up === k.up) return;
      k.last = v; k.up = up; k.mat.uniforms.opacity.value = v; k.m.visible = up && v > 0.005; inked = true;
    });
    return { at, open, inked, moving: moving || moved || restack };
  }

  /** Prints everything again, in place: after a language switch, or when the fonts arrive late. */
  async function reprint(onPage) {
    inks.forEach(({ t, draw }) => { const art = draw(); if (art !== t.image) { t.image = art; t.needsUpdate = true; } });
    tickets.forEach(({ t, flight, i }) => { ticketArt(flight, i, t.image); t.needsUpdate = true; });
    await reprintPages(onPage);
  }

  return { update, reprint };
}
