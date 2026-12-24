// Entry point: writes the page text, builds the passport, warms up the GPU, then runs the render loop.
import { Vector3 } from 'three';
import { renderContent, fillText } from './content.js';
import { setLang } from './i18n.js';
import { setupLangSwitch } from './langswitch.js';
import { lerp, clamp, isMobile, viewH, measureViewH } from './util.js';
import { renderer, scene, camera, world, book, setSize, aimKey, DPR_MIN } from './three/stage.js';
import { buildPages } from './three/pages.js';
import { clearPrints } from './three/print.js';
import { buildPassport } from './three/passport.js';
import { UVU } from './three/materials.js';
import { CW, CH, CR, TOT } from './three/dims.js';
import { poseAt, setView, LAST } from './choreo.js';
import { uv, lamp, drawUV, resizeUV, refreshUVWords } from './uv.js';
import { lenis, turns, setupScroll } from './scroll.js';
import { setupReveal, refreshReveals } from './reveal.js';
import { invite, setupInvite } from './invite.js';

const { gsap, ScrollTrigger } = window;
const loader = window.loader;

renderContent();

/* ---------------- size ---------------- */
let lastW = 0, lastH = 0;
function resize() {
  const w = innerWidth, h = measureViewH();
  // phones resize every time the address bar slides; only react to real changes
  if (isMobile() && w === lastW && Math.abs(h - lastH) < 160) return;
  lastW = w; lastH = h;
  setSize(w, h);
  setView(w, h, camera.fov, innerHeight);
  document.documentElement.classList.toggle('short', isMobile() && innerHeight < 720);   // tighter text (css/mobile.css)
  resizeUV();
}
addEventListener('resize', resize);
resize();

/* ---------------- the landing pose, before anything loads ----------------
   The passport is placed in its landing pose straight away, so the loader can trace its outline
   exactly where it will appear (window.coverOutline, used by js/loader.js). */
{
  const P = poseAt(0);
  camera.position.z = P.camZ;   // the landing distance (phones sit much further back): the outline must use it too
  world.position.set(P.x, P.y, P.lift);
  world.rotation.set(P.tilt + P.rx, P.ry, P.rz);
  book.position.x = -CW / 2;   // closed: the cover is centred
}
// the cover's edge in the book frame (y up, binding at x = 0, rounded on the open side), clockwise from the spine top
const outlineLocal = (() => {
  const pts = [], h = CH / 2, W = CW, R = CR;
  const line = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i < 8; i++) { const a = a0 + (a1 - a0) * i / 8; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
  line(0, h, W - R, h, 48);
  arc(W - R, h - R, Math.PI / 2, 0);
  line(W, h - R, W, -h + R, 64);
  arc(W - R, -h + R, 0, -Math.PI / 2);
  line(W - R, -h, 0, -h, 48);
  line(0, -h, 0, h, 64);
  return pts;
})();
const v3 = new Vector3();
window.coverOutline = () => {
  world.updateMatrixWorld(true);
  camera.updateMatrixWorld();   // before the first frame is drawn, the camera's matrix still has its starting position
  return outlineLocal.map(([px, py]) => {
    const q = px / CW;   // the cover rests a little open: its free edge stands higher
    v3.set(px, py, TOT + 0.027 * q * (0.45 + 0.375 * q)); book.localToWorld(v3).project(camera);
    return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * viewH()];
  });
};

/* ---------------- print and build ---------------- */
loader.progress(0.15);
const fonts = ['700 30px "Space Grotesk"', '500 30px "Space Grotesk"', '400 30px "OCR-B"', '500 40px "Caveat"'];
let inFonts = false;
const fontsReady = Promise.all(fonts.map(f => document.fonts.load(f))).then(() => { inFonts = true; }, () => {});
await Promise.race([new Promise(r => setTimeout(r, 4000)), fontsReady]);
const lateFonts = !inFonts;   // a slow connection: print now with what there is, and again once they arrive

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
setupInvite();

// warm the GPU before anything is shown: compile the shaders, then upload the textures a few per frame,
// so the loader keeps animating and the first real frame doesn't stall
loader.progress(0.85);
try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); } catch { /* compiles on first render instead */ }
{
  const maps = new Set([UVU.uUvMap.value]);
  scene.traverse(o => [].concat(o.material || []).forEach(m => {
    ['map', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap', 'emissiveMap'].forEach(k => m[k] && maps.add(m[k]));
    (m.userData.textures || []).forEach(t => maps.add(t));
    if (m.uniforms && m.uniforms.map) maps.add(m.uniforms.map.value);   // the stamps
  }));
  maps.delete(null); maps.delete(undefined);
  let n = 0;
  for (const t of maps) { renderer.initTexture(t); if (++n % 3 === 0) await new Promise(requestAnimationFrame); }
}

/* ---------------- loop ---------------- */
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; });
let lastInput = performance.now(), lastTick = performance.now(), floatT = 0;   // last scroll or pointer input
const touched = () => { lastInput = performance.now(); };
['pointermove', 'wheel', 'touchmove', 'keydown'].forEach(t => addEventListener(t, touched, { passive: true }));
lenis.on('scroll', touched);
addEventListener('loader-out', touched, { once: true });

let vel = 0, reprinted = false;   // reprinted: a page was printed again and must be shown
const lastPose = new Float32Array(17);   // the world matrix and camera distance last drawn
function poseChanged() {
  const e = world.matrixWorld.elements;
  let changed = Math.abs(lastPose[16] - camera.position.z) > 1e-4;
  for (let i = 0; i < 16 && !changed; i++) changed = Math.abs(lastPose[i] - e[i]) > 1e-5;
  if (changed) { lastPose.set(e); lastPose[16] = camera.position.z; }
  return changed;
}

gsap.ticker.add(() => {
  const target = turns.reduce((a, b) => a + b, 0);
  const { at, open, inked, moving } = passport.update(target, invite.lift), idle = 1 - open;   // at: where the passport really is
  const P = poseAt(at);
  // the idle float runs on its own clock, which pauses after 8 s without input (no GPU work while you read)
  const now = performance.now();
  if (now - lastInput < 8000) floatT += Math.min(50, now - lastTick) / 1000;
  lastTick = now;
  vel = lerp(vel, clamp((lenis.velocity || 0) / 40, -1, 1), 0.08);

  // placement, plus a slow idle float while closed and a lean toward the cursor
  camera.position.z = P.camZ;
  world.position.set(P.x, P.y + Math.sin(floatT * 0.9) * 0.035 * idle, P.lift);
  world.rotation.y = lerp(world.rotation.y, P.ry + pointer.x * 0.12, 0.08);
  world.rotation.x = lerp(world.rotation.x, P.tilt + P.rx + pointer.y * 0.05 - vel * 0.1, 0.08);
  world.rotation.z = lerp(world.rotation.z, P.rz + Math.sin(floatT * 0.6) * 0.025 * idle, 0.08);
  world.updateMatrixWorld();
  aimKey();

  const lampMoved = drawUV(Math.round(clamp(at, 0, LAST)));
  const dpr = renderer.getPixelRatio();
  UVU.uLamp.value.set(lamp.x * dpr, (viewH() - lamp.y) * dpr);
  UVU.uUvR.value = 230 * dpr;
  UVU.uUvOn.value = uv.level;

  // draw only when something on screen changed: the passport moved, a stamp faded, or the lit lamp moved
  if (poseChanged() || inked || moving || reprinted || (lampMoved && uv.level > 0.002)) {
    reprinted = false;
    renderer.render(scene, camera);
    watchFrameRate(now);
  } else lastFrame = 0;
});

/* ---------------- adaptive resolution ----------------
   If frames keep running long while the passport moves (a slow GPU), render fewer pixels,
   one step at a time. It never goes back up, so it can't oscillate. */
let lastFrame = 0, slowFrames = 0;
const bootT = performance.now();
function watchFrameRate(now) {
  const dt = lastFrame ? now - lastFrame : 0;
  lastFrame = now;
  if (!dt) return;
  slowFrames = dt > 22 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  const dpr = renderer.getPixelRatio();
  if (slowFrames > 40 && dpr > DPR_MIN && now - bootT > 5000) {   // judge only after load settles
    renderer.setPixelRatio(Math.max(DPR_MIN, dpr - 0.25));
    setSize(innerWidth, viewH());
    slowFrames = 0;
  }
}

/* ---------------- language ----------------
   The text is rewritten in place and the visible block engraves itself again; the passport reprints
   its pages one per frame, so the switch never stalls the scroll. */
setupLangSwitch(async l => {
  setLang(l);
  fillText();
  refreshReveals();
  refreshUVWords();
  ScrollTrigger.refresh();
  await passport.reprint(() => { reprinted = true; });
});

if (lateFonts) fontsReady.then(() => { if (inFonts) { clearPrints(); passport.reprint(() => { reprinted = true; }); } });

renderer.render(scene, camera);
loader.done();
