// The page canvases: which page shows what. Stamps are listed here and drawn as layers by three/passport.js.
import * as THREE from 'three';
import { DATA } from '../data.js';
import { tr } from '../i18n.js';
import { canvas, isMobile } from '../util.js';
import { PX, PY } from './dims.js';
import { paper, endpaper, drawData, stampArt, departureArt } from './print.js';
import { maxAniso } from './stage.js';

// where the education stamps land on the two education pages: [x, y, rotation] as page fractions
const EDU_SLOTS = [
  [[0.33, 0.27, -0.14], [0.64, 0.52, 0.1], [0.36, 0.78, -0.06]],
  [[0.37, 0.27, 0.08], [0.64, 0.53, -0.12], [0.4, 0.79, 0.05]],
];

/** Ink on each education stamp, 0..1. scroll.js fades these in and out. */
export const stamped = DATA.education.map(() => 0);
/** Ink on each project's departure stamp, 0..1: the project you are on is fully inked (scroll.js), at first the first one. */
export const projInk = DATA.projects.map((_, i) => i ? 0 : 1);

const all = [];
const H = DATA.print.headers;
// k: resolution, for a page that is read up close
function page(draw, k = 1) {
  const c = canvas(PX * k, PY * k);
  const p = { c, x: c.getContext('2d'), draw, tex: null };
  p.x.scale(k, k);
  all.push(p);
  return p;
}

export async function buildPages(photo) {
  const data = page(x => drawData(x, photo), isMobile() ? 1 : 1.5);

  // pages print only the paper; the stamps are separate layers on top (three/passport.js), so they can
  // fade in and out without reprinting and re-uploading a whole page
  const edu = [0, 1].map(k => page(x => paper(x, k ? 'R' : 'L', 'visa', 2 + k, tr(H.entries))));
  // [leaf, side] each page sits on: edu 0 is the back of leaf 0, edu 1 the front of leaf 1
  const stamps = [];
  EDU_SLOTS.forEach((slots, k) => slots.forEach(([sx, sy, rot], j) => {
    const i = k * 3 + j;
    if (i >= DATA.education.length) return;
    stamps.push({ leaf: k ? 1 : 0, side: k ? 'R' : 'L', art: () => stampArt(DATA.education[i].stamp, i), x: sx * PX, y: sy * PY, rot, scale: 0.82,
      ink: () => 0.97 * stamped[i] });
  }));

  // the flight pages stay blank: the boarding passes lie on them
  const flight = [0, 1, 2, 3].map(k => page(x => paper(x, k % 2 ? 'R' : 'L', 'visa', 4 + k, 'VISAS')));

  const proj = [0, 1].map(k => page(x => paper(x, k ? 'R' : 'L', 'visa', 8 + k, tr(H.departures))));
  // proj 0 is the back of leaf 3, proj 1 the front of leaf 4
  // the stamps share the two pages, up to three each: [x, y, tilt] as fractions of the page, by how many sit on it
  const SLOTS = { 1: [[0.5, 0.45, -0.05]], 2: [[0.4, 0.3, -0.07], [0.6, 0.66, 0.09]], 3: [[0.4, 0.24, -0.07], [0.6, 0.51, 0.09], [0.42, 0.78, -0.04]] };
  const perPage = Math.ceil(DATA.projects.length / 2);
  DATA.projects.forEach((p, i) => {
    const k = i < perPage ? 0 : 1, j = i - k * perPage, on = k ? DATA.projects.length - perPage : perPage;
    if (!SLOTS[on]) return;
    const [sx, sy, rot] = SLOTS[on][j];
    stamps.push({ leaf: k ? 4 : 3, side: k ? 'R' : 'L', art: () => departureArt(p, i), x: PX * sx, y: PY * sy, rot, scale: 1,
      ink: () => 0.95 * (0.18 + 0.82 * projInk[i]) });
  });

  const observations = page(x => {
    paper(x, 'L', 'data', 10, tr(H.observations));
    x.strokeStyle = 'rgba(60,80,90,.25)'; x.lineWidth = 1.5;
    for (let y = 220; y < PY - 200; y += 74) { x.beginPath(); x.moveTo(84, y); x.lineTo(PX - 84, y); x.stroke(); }
    x.fillStyle = '#1f2f7a'; x.font = '500 46px "Caveat"';
    tr(DATA.print.note).forEach((l, i) => x.fillText(l, 96, 208 + i * 74));
    const art = stampArt({ shape: 'circle', top: 'GADOU8 · VERIFIED · GADOU8 ·', big: 'OK', sub: 'HOLDER VERIFIED', ink: 2 }, 99);
    x.save(); x.translate(PX * 0.66, PY * 0.78); x.rotate(-0.2); x.globalAlpha = 0.8; x.globalCompositeOperation = 'multiply';
    x.drawImage(art, -170, -170, 340, 340); x.restore();
  });

  const endFront = page(x => endpaper(x, 'L', tr(DATA.print.endpaper)));
  const endBack = page(x => endpaper(x, 'R', ['GADOU8.ME']));

  for (const p of all) { p.draw(p.x); await new Promise(requestAnimationFrame); }   // one page per frame: the loader stays smooth
  return {
    edu, proj, endFront, endBack, stamps,
    // each turning leaf: [front = right-hand page, back = left-hand page once turned]
    leaves: [[data, edu[0]], [edu[1], flight[0]], [flight[1], flight[2]], [flight[3], proj[0]], [proj[1], observations]],
  };
}

/** Prints every page again in the current language, one per frame, and flags each texture for upload.
    onPage runs after each one, so the caller can draw a frame with it. */
export async function reprintPages(onPage) {
  for (const p of all) {
    p.draw(p.x);
    if (p.tex) p.tex.needsUpdate = true;
    onPage();
    await new Promise(requestAnimationFrame);
  }
}

/** A texture for a page. The back of a leaf is mirrored so it reads the right way round. */
export function texOf(p, back = false) {
  const t = new THREE.CanvasTexture(p.c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  if (back) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
  p.tex = t;
  return t;
}
