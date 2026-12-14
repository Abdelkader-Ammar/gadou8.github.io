// The UV lamp. The background carries a security print per chapter that is barely there until the
// lamp passes over it. The switch (button or the U key) turns the lamp on with a fluorescent flicker,
// and while it is on the lamp replaces the cursor. On touch screens the lamp follows the finger.
import { SIDES } from './choreo.js';
import { canvas, rand, lerp, viewH, isMobile } from './util.js';
import { DATA } from './data.js';
import { tr } from './i18n.js';

const { gsap } = window;
const bg = document.getElementById('uv'), bx = bg.getContext('2d');
const lampEl = document.getElementById('lamp');
const btn = document.getElementById('uvbtn'), stateEl = document.getElementById('uvstate');
// the chapter words along the bottom; the landing page has none, the cover says GADOU8
const WORDS = () => tr(DATA.copy.uvWords);
const LR = 300;                                   // lamp radius on the background, px
const S = 1;     // full resolution: at half, the 1 px lines looked stepped
const spot = canvas(LR * 2, LR * 2), sx = spot.getContext('2d');

export const uv = { on: false, level: 0 };        // level: brightness, flickers on the way up
export const lamp = { x: innerWidth * 0.62, y: viewH() * 0.4, tx: innerWidth * 0.62, ty: viewH() * 0.4, seen: false };

let patterns = [], cur = 0, prev = 0, fade = 1, lastSig = '', lastPaint = 0;

/* ---------------- the print for chapter k: a guilloché rosette (the chapter word is its own, clearer layer) ---------------- */
function pattern(k) {
  const W = innerWidth, H = viewH(), c = canvas(W, H), x = c.getContext('2d');
  // sized to the screen, so it always fits; on phones it sits centred behind the passport, on desktop
  // on the passport's side of the screen
  const phone = isMobile(), s = Math.min(W, H) / 900;
  const cx = phone ? W / 2 : W * (0.5 + (SIDES[k] || 0) * 0.26), cy = H * (phone ? 0.3 : 0.5), R0 = Math.min(W, H) * 0.16;
  const f1 = 5 + (k % 4), f2 = 13 + k * 2;
  x.lineWidth = 1;
  for (let n = 0; n < 80; n++) {
    x.strokeStyle = n % 4 === 0 ? 'rgba(255,138,216,.7)' : n % 4 === 2 ? 'rgba(143,227,255,.55)' : 'rgba(198,255,0,.6)';
    x.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.008) {
      const rr = R0 + (n * 3.4 + 38 * Math.sin(f1 * t + n * 0.05) + 14 * Math.sin(f2 * t - n * 0.035)) * s;
      t ? x.lineTo(cx + rr * Math.cos(t), cy + rr * Math.sin(t)) : x.moveTo(cx + rr * Math.cos(t), cy + rr * Math.sin(t));
    }
    x.stroke();
  }
  return c;
}
const getPattern = k => (patterns[k] ??= pattern(k));
// the chapter word, big along the bottom, drawn once per chapter: hidden ink, it only shows under the lamp
let words = [];
function word(k) {
  const W = innerWidth, H = viewH(), c = canvas(W, H), x = c.getContext('2d');
  // as big as it can be while still fitting the width (EXPERIENCE is long on a phone)
  let size = Math.round(W * 0.15);
  do { x.font = `700 ${size}px "Space Grotesk"`; size -= 2; } while (x.measureText(WORDS()[k]).width > W * 0.92 && size > 12);
  x.textAlign = 'center'; x.lineWidth = 1.6;
  x.strokeStyle = 'rgba(198,255,0,.9)'; x.strokeText(WORDS()[k], W / 2, H * 0.9);
  return c;
}
const getWord = k => (words[k] ??= word(k));

/** After a language switch: the chapter words are drawn again. */
export function refreshUVWords() { words = []; lastSig = ''; }

export function resizeUV() {
  bg.width = Math.round(innerWidth * S); bg.height = Math.round(viewH() * S);
  patterns = []; words = []; waveCache = null; lastSig = '';
}

/* ---------------- the switch ---------------- */
export function setUV(on) {
  uv.on = on;
  document.documentElement.classList.toggle('uv-on', on);
  btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); stateEl.textContent = on ? 'ON' : 'OFF';
  gsap.killTweensOf(uv);
  if (on) {
    gsap.timeline()   // a blacklight tube stuttering on
      .to(uv, { level: 0.7, duration: 0.05 }).to(uv, { level: 0.05, duration: 0.06 }).to(uv, { level: 0.9, duration: 0.05 })
      .to(uv, { level: 0.2, duration: 0.08 }).to(uv, { level: 1, duration: 0.25, ease: 'power2.out' });
  } else gsap.to(uv, { level: 0, duration: 0.3, ease: 'power2.in' });
}
btn.addEventListener('click', () => setUV(!uv.on));
// the lamp is on by default on desktop: it flickers on once the loader has gone (phones have no UV)
addEventListener('loader-out', () => {
  if (getComputedStyle(btn).display !== 'none') setTimeout(() => { if (!uv.on) setUV(true); }, 1900);
}, { once: true });
addEventListener('resize', () => { if (uv.on && getComputedStyle(btn).display === 'none') setUV(false); });
addEventListener('keydown', e => { if ((e.key === 'u' || e.key === 'U') && !e.metaKey && !e.ctrlKey && !e.altKey) setUV(!uv.on); });

const aim = (x, y) => { lamp.tx = x; lamp.ty = y; lamp.seen = true; };
addEventListener('pointermove', e => aim(e.clientX, e.clientY));
// (no lamp on phones: touches don't move it, and the switch is hidden there)

/* ---------------- drawing ----------------
   Performance: the wave field is drawn once per screen size; each frame only redraws the patch
   around the lamp, where the lines bend away from it. */
const BEND = 420;                                 // the lines bend within this distance of the lamp
let waveCache = null;

function waves(ctx, x0, y0, x1, y1, ox, oy, bendIt) {
  ctx.beginPath();
  const i0 = Math.floor(x0 / 18) * 18;
  for (let j = Math.floor(y0 / 20) * 20 - 20; j < y1 + 20; j += 20) {
    for (let i = i0; i <= x1 + 18; i += 18) {
      let yy = j + 7 * Math.sin(i * 0.011 + j * 0.03);
      if (bendIt) {
        const dx = i - lamp.x, dy = j - lamp.y, d2 = dx * dx + dy * dy;
        if (d2 < BEND * BEND) { const push = 70 * Math.exp(-d2 / 30000); yy += (dy >= 0 ? push : -push) * Math.min(1, Math.abs(dy) / 40 + 0.3); }
      }
      i === i0 ? ctx.moveTo(i - ox, yy - oy) : ctx.lineTo(i - ox, yy - oy);
    }
  }
  ctx.stroke();
}
function getWaves() {
  if (waveCache) return waveCache;
  waveCache = canvas(innerWidth, viewH());
  const x = waveCache.getContext('2d');
  x.lineWidth = 1; x.strokeStyle = 'rgba(160,140,255,.08)';
  waves(x, 0, 0, innerWidth, viewH(), 0, 0, false);
  return waveCache;
}

/** Draws the background for chapter k. Returns false when nothing changed, so the frame can be skipped. */
export function drawUV(k) {
  if (k !== cur) { prev = cur; cur = k; fade = 0; }
  fade = Math.min(1, fade + 0.03);
  if (!lamp.seen && uv.on) {   // lamp on but nobody has pointed yet: it drifts on its own (off, it rests: no repaint)
    const t = performance.now() / 1000;
    lamp.tx = innerWidth * (0.5 + 0.3 * Math.sin(t * 0.4)); lamp.ty = viewH() * (0.5 + 0.25 * Math.sin(t * 0.53));
  }
  const follow = uv.on && lamp.seen ? 1 : 0.2;   // as a cursor it must not lag
  lamp.x = lerp(lamp.x, lamp.tx, follow); lamp.y = lerp(lamp.y, lamp.ty, follow);
  lampEl.style.transform = `translate3d(${lamp.x}px, ${lamp.y}px, 0)`;   // the cursor itself: every frame
  const scene = `${cur},${fade.toFixed(2)},${bg.width},${uv.level.toFixed(3)}`;
  const sig = `${Math.round(lamp.x)},${Math.round(lamp.y)},${scene}`;
  if (sig === lastSig) return false;
  // when only the lamp moved, the print under it repaints at ~30 fps: half the work, and the glow
  // trailing the cursor by a frame doesn't show
  const now = performance.now();
  if (lastSig.endsWith(scene) && now - lastPaint < 30) return false;
  lastSig = sig; lastPaint = now;

  bx.setTransform(S, 0, 0, S, 0, 0);   // draw in CSS pixels onto the half-size canvas
  const W = innerWidth, H = viewH(), A = getPattern(cur), B = fade < 1 ? getPattern(prev) : null;
  const ox = (0.5 - lamp.x / W) * 60, oy = (0.5 - lamp.y / H) * 40;   // the print drifts against the lamp

  // straight lines everywhere, then the bent ones around the lamp
  bx.clearRect(0, 0, W, H);
  bx.drawImage(getWaves(), 0, 0);
  const bx0 = Math.max(0, lamp.x - BEND), by0 = Math.max(0, lamp.y - BEND);
  bx.clearRect(bx0, by0, BEND * 2, BEND * 2);
  bx.globalAlpha = 0.07 * fade; bx.drawImage(A, ox, oy);
  if (B) { bx.globalAlpha = 0.07 * (1 - fade); bx.drawImage(B, ox, oy); }
  bx.globalAlpha = 1; bx.lineWidth = 1; bx.strokeStyle = 'rgba(160,140,255,.08)';
  bx.save(); bx.beginPath(); bx.rect(bx0, by0, BEND * 2, BEND * 2); bx.clip();
  waves(bx, bx0, by0, bx0 + BEND * 2, by0 + BEND * 2, 0, 0, true);
  bx.restore();
  if (uv.level < 0.002) return true;

  // under the lamp the print fluoresces (drawn only in a box around the lamp)
  const x0 = lamp.x - LR, y0 = lamp.y - LR;
  sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, LR * 2, LR * 2);
  sx.globalAlpha = fade; sx.drawImage(A, ox - x0, oy - y0);
  if (B) { sx.globalAlpha = 1 - fade; sx.drawImage(B, ox - x0, oy - y0); }
  if (WORDS()[cur]) { sx.globalAlpha = 0.6 * fade; sx.drawImage(getWord(cur), ox * 0.5 - x0, oy * 0.5 - y0); }
  if (B && WORDS()[prev]) { sx.globalAlpha = 0.6 * (1 - fade); sx.drawImage(getWord(prev), ox * 0.5 - x0, oy * 0.5 - y0); }
  sx.globalAlpha = 1; sx.lineWidth = 1.2; sx.strokeStyle = 'rgba(190,170,255,.55)'; waves(sx, x0, y0, x0 + LR * 2, y0 + LR * 2, x0, y0, true);
  sx.globalCompositeOperation = 'destination-in';
  const g = sx.createRadialGradient(LR, LR, 0, LR, LR, LR);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = g; sx.fillRect(0, 0, LR * 2, LR * 2);
  bx.globalAlpha = uv.level; bx.drawImage(spot, x0, y0); bx.globalAlpha = 1;
  // violet spill
  const s2 = bx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, 340);
  s2.addColorStop(0, `rgba(120,90,255,${0.12 * uv.level})`); s2.addColorStop(1, 'rgba(120,90,255,0)');
  bx.fillStyle = s2; bx.fillRect(lamp.x - 340, lamp.y - 340, 680, 680);
  return true;
}
