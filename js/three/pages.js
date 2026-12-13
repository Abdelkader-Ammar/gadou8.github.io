// The page canvases: which page shows what. Stamps are listed here and drawn as layers by three/passport.js.
import * as THREE from 'three';
import { DATA } from '../data.js';
import { canvas } from '../util.js';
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
/** Ink on each project's departure stamp, 0..1: the project you are locked on is fully inked. */
export const projInk = DATA.projects.map(() => 1);

const all = [];
function page(draw) {
  const c = canvas(PX, PY);
  const p = { c, x: c.getContext('2d'), draw, tex: null };
  all.push(p);
  return p;
}

export async function buildPages(photo) {
  const data = page(x => drawData(x, photo));

  // pages print only the paper; the stamps are separate layers on top (three/passport.js), so they can
  // fade in and out without reprinting and re-uploading a whole page
  const edu = [0, 1].map(k => page(x => paper(x, k ? 'R' : 'L', 1 + k, 2 + k, 'VISAS · ENTRIES')));
  // [leaf, side] each page sits on: edu 0 is the back of leaf 0, edu 1 the front of leaf 1
  const stamps = [];
  EDU_SLOTS.forEach((slots, k) => slots.forEach(([sx, sy, rot], j) => {
    const i = k * 3 + j;
    if (i >= DATA.education.length) return;
    stamps.push({ leaf: k ? 1 : 0, side: k ? 'R' : 'L', art: stampArt(DATA.education[i].stamp, i), x: sx * PX, y: sy * PY, rot, scale: 0.82,
      ink: () => 0.97 * stamped[i] });
  }));

  // the flight pages stay blank: the boarding passes lie on them
  const flight = [0, 1, 2, 3].map(k => page(x => paper(x, k % 2 ? 'R' : 'L', 2 + k % 2, 4 + k, 'VISAS')));

  const proj = [0, 1].map(k => page(x => paper(x, k ? 'R' : 'L', 3, 8 + k, 'TRAVEL RECORD · DEPARTURES')));
  // proj 0 is the back of leaf 3, proj 1 the front of leaf 4
  DATA.projects.forEach((p, i) => {
    const k = i >> 1, j = i & 1;
    if (k > 1) return;
    stamps.push({ leaf: k ? 4 : 3, side: k ? 'R' : 'L', art: departureArt(p, i), x: PX * (j ? 0.6 : 0.4), y: PY * (j ? 0.66 : 0.3), rot: j ? 0.09 : -0.07, scale: 1,
      ink: () => 0.95 * (0.18 + 0.82 * projInk[i]) });
  });

  const observations = page(x => {
    paper(x, 'L', 0, 10, 'OBSERVATIONS · ENDORSEMENTS');
    x.strokeStyle = 'rgba(60,80,90,.25)'; x.lineWidth = 1.5;
    for (let y = 220; y < PY - 200; y += 74) { x.beginPath(); x.moveTo(84, y); x.lineTo(PX - 84, y); x.stroke(); }
    x.fillStyle = '#1f2f7a'; x.font = '500 46px "Caveat"';
    ['Holder studies security, identity', '& networks at INSAT, Tunis.', '', '', 'Also carries an access badge:', 'github.com/Abdelkader-Ammar']
      .forEach((l, i) => x.fillText(l, 96, 208 + i * 74));
    const art = stampArt({ shape: 'circle', top: 'GADOU8 · VERIFIED · GADOU8 ·', big: 'OK', sub: 'HOLDER VERIFIED', ink: 2 }, 99);
    x.save(); x.translate(PX * 0.66, PY * 0.78); x.rotate(-0.2); x.globalAlpha = 0.8; x.globalCompositeOperation = 'multiply';
    x.drawImage(art, -170, -170, 340, 340); x.restore();
  });

  const endFront = page(x => endpaper(x, 'L', ['THIS PASSPORT CONTAINS 10 PAGES', 'IDENTITY · EDUCATION · EXPERIENCE · PROJECTS']));
  const endBack = page(x => endpaper(x, 'R', ['GADOU8.ME']));

  for (const p of all) { p.draw(p.x); await new Promise(requestAnimationFrame); }   // one page per frame: the loader stays smooth
  return {
    edu, proj, endFront, endBack, stamps,
    // each turning leaf: [front = right-hand page, back = left-hand page once turned]
    leaves: [[data, edu[0]], [edu[1], flight[0]], [flight[1], flight[2]], [flight[3], proj[0]], [proj[1], observations]],
  };
}

/** A texture for a page. The back of a leaf is mirrored so it reads the right way round. */
export function texOf(p, back = false) {
  const t = new THREE.CanvasTexture(p.c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  if (back) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
  p.tex = t;
  return t;
}

// reprints are batched: at most one redraw per page per frame
const dirty = new Set();
export const reprint = p => dirty.add(p);
export function flushPages() {
  if (!dirty.size) return false;
  dirty.forEach(p => { p.draw(p.x); p.tex.needsUpdate = true; });
  dirty.clear();
  return true;
}
