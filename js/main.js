// Entry point: builds the page text, prints the passport, then runs the render loop.
import { renderContent } from './content.js';
import { lerp, clamp, isMobile } from './util.js';
import { Vector3 } from 'three';
import { renderer, scene, camera, world, book, setSize, DPR_MIN } from './three/stage.js';
import { buildPages, flushPages } from './three/pages.js';
import { buildPassport, UVU } from './three/passport.js';
import { poseAt, setView, LAST } from './choreo.js';
import { uv, lamp, drawUV, resizeUV } from './uv.js';
import { lenis, turns, setupScroll } from './scroll.js';
import { setupReveal } from './reveal.js';

const { gsap } = window;
const loader = window.loader;

renderContent();

/* ---------------- size ---------------- */
let lastW = 0, lastH = 0;
function resize() {
  const w = innerWidth, h = innerHeight;
  // phones resize every time the address bar slides; only react to real changes
  if (isMobile() && w === lastW && Math.abs(h - lastH) < 160) return;
  lastW = w; lastH = h;
  setSize(w, h);
  setView(w, h, camera.fov);
  resizeUV();
}
addEventListener('resize', resize);
resize();

/* ---------------- print and build ---------------- */
loader.progress(0.15);
const fonts = ['700 30px "Space Grotesk"', '500 30px "Space Grotesk"', '500 30px "IBM Plex Mono"', '600 30px "IBM Plex Mono"', '500 40px "Caveat"'];
await Promise.race([new Promise(r => setTimeout(r, 4000)), Promise.all(fonts.map(f => document.fonts.load(f)))]);

loader.progress(0.3);
const photo = await new Promise((ok, fail) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = () => fail(new Error('photo failed to load'));
  im.src = 'assets/img/photo.png';
});
const pages = buildPages(photo);

loader.progress(0.5);
const passport = await buildPassport(pages);
setupScroll(pages);
setupReveal();

/* ---------------- loop ---------------- */
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; });
let lastInput = performance.now(), lastTick = performance.now(), floatT = 0;   // last scroll or pointer input
const touched = () => { lastInput = performance.now(); };
['pointermove', 'wheel', 'touchmove', 'keydown'].forEach(t => addEventListener(t, touched, { passive: true }));
lenis.on('scroll', touched);
const intro = { z: 0, ry: 0, rx: 0, rz: 0 };   // the passport waits in its landing pose; the loader's chip lands on it
let spread = 0, vel = 0, lastSig = '';

gsap.ticker.add(() => {
  spread = lerp(spread, turns.reduce((a, b) => a + b, 0), 0.12);
  const { open, inked } = passport.update(spread), idle = 1 - open;
  const P = poseAt(spread);
  // the idle float runs on its own clock, which pauses after 8 s without input (no GPU work while you read)
  const nowMs = performance.now();
  if (nowMs - lastInput < 8000) floatT += Math.min(50, nowMs - lastTick) / 1000;
  lastTick = nowMs;
  const t = floatT;
  vel = lerp(vel, clamp((lenis.velocity || 0) / 40, -1, 1), 0.08);

  // placement, plus a slow idle float while closed and a lean toward the cursor
  camera.position.z = P.camZ;
  world.position.set(P.x, P.y + Math.sin(t * 0.9) * 0.035 * idle, P.lift + intro.z);
  world.rotation.y = lerp(world.rotation.y, P.ry + pointer.x * 0.12 + intro.ry, 0.08);
  world.rotation.x = lerp(world.rotation.x, P.tilt + P.rx + pointer.y * 0.05 - vel * 0.1 + intro.rx, 0.08);
  world.rotation.z = lerp(world.rotation.z, P.rz + Math.sin(t * 0.6) * 0.025 * idle + intro.rz, 0.08);

  const uvChanged = drawUV(Math.round(clamp(spread, 0, LAST)));
  const printed = flushPages();
  const dpr = renderer.getPixelRatio();
  UVU.uLamp.value.set(lamp.x * dpr, (innerHeight - lamp.y) * dpr);
  UVU.uUvR.value = 230 * dpr;
  UVU.uUvOn.value = uv.level;

  // render only when the passport moved, a page was reprinted, or the lit lamp moved over the pages
  world.updateMatrixWorld();
  const sig = world.matrixWorld.elements.map(v => v.toFixed(5)).join(',') + camera.position.z.toFixed(4) + spread.toFixed(5);
  if (sig !== lastSig || printed || inked || (uvChanged && uv.level > 0.002)) {
    renderer.render(scene, camera); lastSig = sig;
    watchFrameRate();
  } else lastFrame = 0;
});

/* ---------------- adaptive resolution ----------------
   If frames keep running long while the passport moves (a slow GPU), render fewer pixels,
   one step at a time. It never goes back up, so it can't oscillate. */
let lastFrame = 0, slowFrames = 0;
const bootT = performance.now();
function watchFrameRate() {
  const now = performance.now(), dt = lastFrame ? now - lastFrame : 0;
  lastFrame = now;
  if (!dt) return;
  slowFrames = dt > 22 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  const dpr = renderer.getPixelRatio();
  if (slowFrames > 40 && dpr > DPR_MIN && performance.now() - bootT > 5000) {   // judge only after load settles
    renderer.setPixelRatio(Math.max(DPR_MIN, dpr - 0.25));
    setSize(innerWidth, innerHeight);
    slowFrames = 0;
  }
}

loader.done();
/* where the chip on the cover is on screen, for the loader's chip to land on it exactly.
   Cover texture: 2048 x 2888 px over the 0.89-unit cover; the chip is centred at (1054, 2540) px and is
   202 x 132 px including its stroke. Points are in the book frame (binding at x = 0, cover face at z = TOT). */
const PXU = 0.89 / 2048, COVER_Z = 0.054;
const chipPt = (dx, dy) => new Vector3((1054 + dx) * PXU, (1444 - 2540 - dy) * PXU, COVER_Z);
const toScreen = v => { book.localToWorld(v).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
window.chipTarget = () => {
  world.updateMatrixWorld(true);
  const [cx, cy] = toScreen(chipPt(0, 0)), [rx, ry] = toScreen(chipPt(101, 0)), [tx, ty] = toScreen(chipPt(0, -66));
  const half = Math.hypot(rx - cx, ry - cy), up = Math.hypot(tx - cx, ty - cy);
  return { x: cx, y: cy, w: half * 2, a: Math.atan2(ry - cy, rx - cx), sy: (up / 66) / (half / 101) };
};
addEventListener('loader-out', () => { lastInput = performance.now(); }, { once: true });
