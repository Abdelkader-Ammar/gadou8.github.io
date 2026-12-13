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

/* ---------------- the landing pose, before anything loads ----------------
   The passport is placed in its landing pose straight away, so the loader can trace its outline
   exactly where it will appear (window.coverOutline, used by js/loader.js). */
{
  const P = poseAt(0);
  world.position.set(P.x, P.y, P.lift);
  world.rotation.set(P.tilt + P.rx, P.ry, P.rz);
  book.position.x = -0.445;   // closed: the cover is centred
}
const COVER_W = 0.89, COVER_H = 0.89 * 2888 / 2048, COVER_Z = 0.054, COVER_R = 0.035;
// the cover's edge in the book frame (y up, binding at x = 0, rounded on the open side), clockwise from the spine top
const outlineLocal = (() => {
  const pts = [], h = COVER_H / 2, W = COVER_W, R = COVER_R, N = 48;
  const line = (x0, y0, x1, y1, n = N) => { for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i < 8; i++) { const a = a0 + (a1 - a0) * i / 8; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
  line(0, h, W - R, h);
  arc(W - R, h - R, Math.PI / 2, 0);
  line(W, h - R, W, -h + R, 64);
  arc(W - R, -h + R, 0, -Math.PI / 2);
  line(W - R, -h, 0, -h);
  line(0, -h, 0, h, 64);
  return pts;
})();
const v3 = new Vector3();
window.coverOutline = () => {
  world.updateMatrixWorld(true);
  return outlineLocal.map(([px, py]) => {
    v3.set(px, py, COVER_Z); book.localToWorld(v3).project(camera);
    return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight];
  });
};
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
const pages = await buildPages(photo);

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
const intro = { z: 0, ry: 0, rx: 0, rz: 0 };   // the passport waits in its landing pose under the loader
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

// warm the GPU before the loader hands over: compile the shaders and upload the textures a few per frame,
// so the first real frame doesn't stall in the middle of the loader's fade
loader.progress(0.85);
try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); } catch (e) { /* compiles on first render instead */ }
{
  const maps = new Set();
  scene.traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => ['map', 'normalMap', 'roughnessMap', 'alphaMap'].forEach(k => m[k] && maps.add(m[k]))); });
  let n = 0;
  for (const t of maps) { renderer.initTexture(t); if (++n % 3 === 0) await new Promise(requestAnimationFrame); }
}
renderer.render(scene, camera);
loader.done();
addEventListener('loader-out', () => { lastInput = performance.now(); }, { once: true });
