// Page printing: everything that ends up on the paper is drawn here on 2D canvases.
import { DATA } from '../data.js';
import { tr } from '../i18n.js';
import { pad, rand, canvas } from '../util.js';
import { PX, PY } from './dims.js';

export const INKS = ['#2b2f8f', '#a3163c', '#1f6b3c', '#1b4aa3'];

/* ---------------- security background ---------------- */
// a guilloché rosette centred on the page, over fine wavy lines
function guilloche(tint, seed, dark) {
  const c = canvas(PX, PY), x = c.getContext('2d'), r = rand(seed);
  x.strokeStyle = tint; x.lineWidth = 1;
  const cx = PX / 2, cy = PY / 2, f1 = 5 + Math.floor(r() * 4), f2 = 17 + Math.floor(r() * 8);
  for (let k = 0; k < 64; k++) {
    x.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.02; t += 0.012) {
      const rr = 210 + k * 3.1 + 46 * Math.sin(f1 * t + k * 0.07) + 14 * Math.sin(f2 * t - k * 0.04);
      const px = cx + rr * Math.cos(t), py = cy + rr * Math.sin(t) * 1.08;
      t ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
  }
  x.globalAlpha = dark ? 0.6 : 0.7;
  for (let j = -20; j < PY + 20; j += 11) {
    x.beginPath();
    for (let i = 0; i <= PX; i += 8) { const yy = j + 5 * Math.sin(i * 0.018 + j * 0.06); i ? x.lineTo(i, yy) : x.moveTo(i, yy); }
    x.stroke();
  }
  return c;
}
const G_PAGE = [guilloche('rgba(60,130,115,.2)', 3), guilloche('rgba(120,90,165,.18)', 7), guilloche('rgba(175,115,50,.17)', 11), guilloche('rgba(55,105,175,.18)', 19)];
const G_END = guilloche('rgba(205,214,228,.085)', 23, true);

// side 'R' = right-hand page (binding on the canvas left), 'L' = left-hand page (binding on the right)
const clipPage = (x, side, rad) => {
  x.beginPath();
  x.roundRect(0, 0, PX, PY, side === 'R' ? [0, rad, rad, 0] : [rad, 0, 0, rad]);
  x.clip();
};

/* ---------------- paper ---------------- */
// rounded outer corners, guilloché, fibres, gutter shading, microprint, header and folio. Cached per page.
const paperCache = new Map();
export function paper(x, side, tint, folio, header) {
  const key = [side, tint, folio, header].join('|');
  if (!paperCache.has(key)) {
    const c = canvas(PX, PY);
    paperRaw(c.getContext('2d'), side, tint, folio, header);
    paperCache.set(key, c);
  }
  x.clearRect(0, 0, PX, PY);
  x.drawImage(paperCache.get(key), 0, 0);
}
function paperRaw(x, side, tint, folio, header) {
  x.save(); clipPage(x, side, 40);
  x.fillStyle = '#ebe4d3'; x.fillRect(0, 0, PX, PY);
  x.drawImage(G_PAGE[tint % G_PAGE.length], 0, 0);
  const r = rand(folio * 13 + 1);
  for (let i = 0; i < 260; i++) {
    x.strokeStyle = `rgba(${r() < 0.5 ? '90,120,160' : '170,80,90'},${0.05 + r() * 0.07})`; x.lineWidth = 0.8;
    const px = r() * PX, py = r() * PY, a = r() * 6.3;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9); x.stroke();
  }
  const gx = side === 'R' ? 0 : PX, g = x.createLinearGradient(gx, 0, side === 'R' ? 140 : PX - 140, 0);
  g.addColorStop(0, 'rgba(60,50,30,.22)'); g.addColorStop(1, 'rgba(60,50,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, PX, PY);
  x.font = '500 9px "IBM Plex Mono"'; x.fillStyle = 'rgba(60,90,90,.45)';
  const micro = 'GADOU8ME·ABDELKADERAMMAR·'.repeat(12);
  x.fillText(micro, 60, 46); x.fillText(micro, 60, PY - 38);
  x.fillStyle = 'rgba(40,50,60,.6)'; x.font = '500 20px "IBM Plex Mono"';
  if (header) { x.textAlign = side === 'R' ? 'left' : 'right'; x.fillText(header, side === 'R' ? 84 : PX - 84, 96); }
  x.textAlign = side === 'R' ? 'right' : 'left'; x.font = '500 24px "IBM Plex Mono"';
  if (folio) x.fillText(pad(folio), side === 'R' ? PX - 70 : 70, PY - 70);   // the data page has none: its MRZ runs there
  x.restore(); x.textAlign = 'left';
}

// the dark endpapers glued inside the covers
export function endpaper(x, side, lines) {
  x.clearRect(0, 0, PX, PY);
  x.save(); clipPage(x, side, 40);
  x.fillStyle = '#141821'; x.fillRect(0, 0, PX, PY); x.drawImage(G_END, 0, 0);
  x.fillStyle = 'rgba(222,228,238,.85)'; x.textAlign = 'center'; x.font = '500 22px "IBM Plex Mono"';
  lines.forEach((t, i) => x.fillText(t, PX / 2, PY * 0.82 + i * 36));
  x.restore(); x.textAlign = 'left';
}

/* ---------------- the data page ---------------- */
// printed landscape (the passport turns sideways to read it), with a clean photo and a real-format MRZ
export function drawData(x, photo) {
  paper(x, 'R', 0, 0, null);
  const P = DATA.person, LW = PY, LH = PX;
  x.save(); x.translate(0, PY); x.rotate(-Math.PI / 2);
  const F = (label, value, px, py, size = 32) => {
    x.fillStyle = '#5b6470'; x.font = '500 17px "IBM Plex Mono"'; x.fillText(label, px, py);
    x.fillStyle = '#15171c'; x.font = `700 ${size}px "Space Grotesk"`; x.fillText(value, px, py + size + 8);
  };
  x.fillStyle = 'rgba(40,50,60,.65)'; x.font = '500 22px "IBM Plex Mono"'; x.fillText('PASSPORT · PASSEPORT', 80, 92);
  x.textAlign = 'right'; x.fillText('GADOU8.ME', LW - 80, 92); x.textAlign = 'left';

  const fx = 80, fy = 130, fw = 330, fh = 420;
  x.fillStyle = '#e4e8ec'; x.fillRect(fx, fy, fw, fh);
  const sc = Math.max(fw / photo.width, fh / photo.height), dw = photo.width * sc, dh = photo.height * sc;
  x.save(); x.beginPath(); x.rect(fx, fy, fw, fh); x.clip(); x.drawImage(photo, fx + (fw - dw) / 2, fy + fh - dh, dw, dh); x.restore();
  x.strokeStyle = 'rgba(20,20,20,.25)'; x.lineWidth = 2; x.strokeRect(fx, fy, fw, fh);

  F('Type / Type', 'P', 460, 150, 30); F('Code / Code', 'TUN', 620, 150, 30); F('Passport No. / N°', P.no, 820, 150, 30);
  F('Surname / Nom', P.surname, 460, 252, 46); F('Given names / Prénoms', P.given, 460, 362, 46);
  F('Nationality / Nationalité', tr(P.nationality), 460, 472, 30); F('Place of study / Lieu', P.place, 820, 472, 30);
  F('Field / Domaine', tr(P.field), 460, 560, 30); F('Authority / Autorité', 'GADOU8.ME', 1080, 560, 30);
  x.fillStyle = '#5b6470'; x.font = '500 17px "IBM Plex Mono"'; x.fillText("Holder's signature / Signature", 80, 600);
  x.fillStyle = '#1f2f7a'; x.font = '500 72px "Caveat"'; x.fillText('A. Ammar', 96, 674);

  x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(0, LH - 215, LW, 180);
  x.fillStyle = '#1a1c21'; x.font = '600 42px "IBM Plex Mono"';
  const [l1, l2] = mrz(P);
  const cw = (LW - 160) / 44;
  [l1, l2].forEach((l, j) => [...l].forEach((ch, k) => x.fillText(ch, 80 + k * cw, LH - 138 + j * 72)));
  x.restore();
}

/* The machine-readable zone, in the real ICAO 9303 passport format (TD3, two lines of 44) with valid
   check digits, so an MRZ reader accepts it. The birth date and sex are left blank on purpose. */
const mrzChars = s => s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]+/g, '<');
const mrzValue = c => (c === '<' ? 0 : c <= '9' ? +c : c.charCodeAt(0) - 55);
const check = s => String([...s].reduce((a, c, i) => a + mrzValue(c) * [7, 3, 1][i % 3], 0) % 10);
function mrz(P) {
  const l1 = ('P<TUN' + mrzChars(P.surname) + '<<' + mrzChars(P.given)).padEnd(44, '<').slice(0, 44);
  const doc = mrzChars(P.no).padEnd(9, '<').slice(0, 9);
  const exp = P.expiry.slice(2).replace(/-/g, '');            // YYMMDD
  const note = mrzChars(P.mrzNote).padEnd(14, '<').slice(0, 14);
  const dob = '<<<<<<';
  const docC = doc + check(doc), dobC = dob + '<', expC = exp + check(exp), noteC = note + check(note);
  const l2 = docC + 'TUN' + dobC + '<' + expC + noteC + check(docC + dobC + expC + noteC);
  return [l1, l2];
}

/* ---------------- stamps ---------------- */
function fitFont(x, text, weight, maxW, start) {
  let s = start;
  do { x.font = `${weight} ${s}px "Space Grotesk"`; s -= 2; } while (x.measureText(text).width > maxW && s > 10);
}
function arcText(x, text, cx, cy, r, size) {
  x.font = `700 ${size}px "Space Grotesk"`;
  const step = (Math.PI * 1.6) / text.length;
  [...text].forEach((ch, i) => {
    const a = -Math.PI * 1.3 + i * step;
    x.save(); x.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore();
  });
}
// worn rubber: uneven ink and speckles
function wear(x, W, H, seed, dots) {
  const r = rand(seed);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < dots; i++) { x.globalAlpha = 0.25 + r() * 0.75; x.beginPath(); x.arc(r() * W, r() * H, r() * 2.2, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(r(), 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,.05)');
  x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
}

const stampCache = new Map();
export function stampArt(st, seed) {
  const key = st.big + st.shape;
  if (stampCache.has(key)) return stampCache.get(key);
  const round = st.shape === 'circle', W = round ? 440 : 520, H = round ? 440 : 300;
  const c = canvas(W, H), x = c.getContext('2d'), ink = INKS[st.ink % INKS.length];
  x.strokeStyle = ink; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (round) {
    x.lineWidth = 8; x.beginPath(); x.arc(220, 220, 205, 0, 7); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.arc(220, 220, 150, 0, 7); x.stroke();
    arcText(x, st.top, 220, 220, 178, 26);
    fitFont(x, st.big, 700, 240, 78); x.fillText(st.big, 220, 214);
    x.font = '700 22px "Space Grotesk"'; x.fillText(st.sub, 220, 278);
    x.font = '700 26px "Space Grotesk"'; x.fillText('★', 220, 150);
  } else if (st.shape === 'rect') {
    x.lineWidth = 8; x.beginPath(); x.roundRect(12, 12, W - 24, H - 24, 18); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.roundRect(30, 30, W - 60, H - 60, 10); x.stroke();
    x.font = '700 24px "Space Grotesk"'; x.fillText(st.top, W / 2, 70);
    fitFont(x, st.big, 700, W - 110, 92); x.fillText(st.big, W / 2, H / 2 + 6);
    fitFont(x, st.sub, 700, W - 110, 20); x.fillText(st.sub, W / 2, H - 66);
  } else {
    x.lineWidth = 8; x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 - 14, H / 2 - 14, 0, 0, 7); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 - 34, H / 2 - 34, 0, 0, 7); x.stroke();
    x.font = '700 22px "Space Grotesk"'; x.fillText(st.top, W / 2, 80);
    fitFont(x, st.big, 700, W - 170, 60); x.fillText(st.big, W / 2, H / 2 + 4);
    x.font = '700 20px "Space Grotesk"'; x.fillText(st.sub, W / 2, H - 80);
  }
  wear(x, W, H, seed * 7 + 3, 1800);
  stampCache.set(key, c);
  return c;
}

// departure stamps for the projects (drawn once each, then reused)
const departureCache = new Map();
export function departureArt(p, i) {
  if (departureCache.has(i)) return departureCache.get(i);
  const c = canvas(420, 300), x = c.getContext('2d'), ink = INKS[(i + 1) % INKS.length];
  x.strokeStyle = ink; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7;
  x.beginPath(); x.moveTo(30, 30); x.lineTo(390, 30); x.lineTo(390, 230); x.lineTo(210, 280); x.lineTo(30, 230); x.closePath(); x.stroke();
  x.font = '700 22px "Space Grotesk"'; x.fillText('DEPARTED · SHIPPED', 210, 66);
  fitFont(x, p.code, 700, 330, 84); x.fillText(p.code, 210, 140);
  x.font = '700 20px "IBM Plex Mono"'; x.fillText(`GADOU8 ✈ ${pad(i + 1)}`, 210, 206);
  wear(x, 420, 300, i * 31 + 5, 1200);
  departureCache.set(i, c);
  return c;
}

/* ---------------- boarding passes ---------------- */
export const TICKET_W = 1400, TICKET_H = 566;
const NOTCHES = [[1060, 0], [1060, TICKET_H]];

// drawn into the given canvas, so a language switch can reprint it in place
export function ticketArt(x, i, c = canvas(TICKET_W, TICKET_H)) {
  const W = TICKET_W, H = TICKET_H, g = c.getContext('2d'), K = DATA.print.ticket;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#f2efe6'; g.beginPath(); g.roundRect(0, 0, W, H, 34); g.fill();
  g.globalCompositeOperation = 'destination-out';
  NOTCHES.forEach(([cx, cy]) => { g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill(); });
  g.globalCompositeOperation = 'source-over';
  const L = (label, value, px, py, sz = 34) => {
    g.fillStyle = '#6b6b73'; g.font = '500 17px "IBM Plex Mono"'; g.fillText(label.toUpperCase(), px, py);
    g.fillStyle = '#141417'; g.font = `700 ${sz}px "Space Grotesk"`; g.fillText(value, px, py + sz + 6);
  };
  g.fillStyle = '#141417'; g.font = '700 38px "Space Grotesk"'; g.fillText(x.company, 52, 78);
  g.fillStyle = '#6b6b73'; g.font = '500 18px "IBM Plex Mono"'; g.textAlign = 'right';
  g.fillText(`${tr(K.pass)} · ${pad(i + 1)}/${pad(DATA.experience.length)}`, 1010, 74); g.textAlign = 'left';
  g.fillStyle = '#141417'; g.font = '500 40px "Space Grotesk"';
  let role = tr(x.role); while (g.measureText(role).width > 950) role = role.slice(0, -2);
  g.fillText(role, 52, 140);
  // route: TUN ---✈--- CODE
  g.font = '700 118px "Space Grotesk"'; g.fillText('TUN', 52, 285);
  const tw = g.measureText(x.code).width; g.fillText(x.code, 1010 - tw, 285);
  g.setLineDash([12, 12]); g.strokeStyle = 'rgba(20,20,23,.5)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(330, 245); g.lineTo(1000 - tw - 30, 245); g.stroke(); g.setLineDash([]);
  g.save(); g.translate((330 + 1000 - tw - 30) / 2, 245); g.rotate(Math.PI / 2); g.fillStyle = '#141417'; g.scale(2.2, 2.2);
  g.fill(new Path2D('M9 4v-2l-8-5V-8.5a1.5 1.5 0 0 0-3 0V-3l-8 5v2l8-2.5V7l-2 1.5V10l3.5-1 3.5 1V8.5L1 7V1.5z')); g.restore();
  L(tr(K.dates), tr(x.dates), 52, 390);
  g.fillStyle = '#6b6b73'; g.font = '500 17px "IBM Plex Mono"'; g.fillText(tr(K.cls).toUpperCase(), 520, 390);
  g.font = '700 30px "Space Grotesk"'; const cls = tr(K.intern), cw = g.measureText(cls).width + 34;
  g.fillStyle = '#c6ff00'; g.beginPath(); g.roundRect(520, 405, cw, 50, 8); g.fill();
  g.fillStyle = '#0c0c0f'; g.fillText(cls, 537, 441);
  L(tr(K.gate), 'Tunis', 760, 390);
  // stub
  g.setLineDash([10, 10]); g.strokeStyle = 'rgba(20,20,23,.25)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(1060, 30); g.lineTo(1060, H - 30); g.stroke(); g.setLineDash([]);
  L(tr(K.passenger), 'AMMAR / A.', 1100, 78, 32); L(tr(K.flight), 'AD-' + tr(x.dates).slice(-2), 1100, 178, 32); L(tr(K.seat), x.code, 1100, 278, 32);
  const r = rand(i * 7 + 3); let bx = 1100; g.fillStyle = '#141417';
  while (bx < W - 50) { const w = 2 + Math.floor(r() * 5); g.fillRect(bx, 400, w, 120); bx += w + 2 + Math.floor(r() * 4); }
  return c;
}

// the ticket's outline (rounded corners, tear notches) as a mask for its plain back
export function ticketOutline() {
  const c = canvas(TICKET_W, TICKET_H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, TICKET_W, TICKET_H, 34); g.fill();
  g.globalCompositeOperation = 'destination-out';
  NOTCHES.forEach(([cx, cy]) => { g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill(); });
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, TICKET_W, TICKET_H);
  return c;
}

/* ---------------- invisible ink ---------------- */
// Under the UV lamp every page shows Carthage at night: the Antonine Baths columns on the shore,
// the sea, an aurora, and the stars wired into a network.
export function uvArt() {
  const c = canvas(PX, PY), x = c.getContext('2d'), r = rand(77);
  x.fillStyle = '#000'; x.fillRect(0, 0, PX, PY);
  const LIME = '198,255,0', CYAN = '110,220,255', PINK = '255,120,210', VIO = '170,150,255';
  const horizon = PY * 0.66;
  // aurora curtains: short strokes hanging from flowing ribbons
  [[0.2, CYAN, 0.0], [0.3, LIME, 1.7], [0.38, PINK, 3.1]].forEach(([yb, col, ph]) => {
    for (let px = 0; px <= PX; px += 3) {
      const top = PY * yb + Math.sin(px * 0.006 + ph) * 70 + Math.sin(px * 0.017 + ph * 2) * 22;
      const len = 90 + 70 * (0.5 + 0.5 * Math.sin(px * 0.011 + ph));
      const gr = x.createLinearGradient(0, top, 0, top + len);
      gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.25, `rgba(${col},.75)`); gr.addColorStop(1, `rgba(${col},0)`);
      x.strokeStyle = gr; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, top); x.lineTo(px + 6, top + len); x.stroke();
    }
  });
  // the moon, in rings
  const mx = PX * 0.76, my = PY * 0.13;
  for (let k = 0; k < 7; k++) { x.strokeStyle = `rgba(${VIO},${0.9 - k * 0.11})`; x.lineWidth = k ? 1.2 : 3; x.beginPath(); x.arc(mx, my, 34 + k * 13, 0, 7); x.stroke(); }
  // stars, each wired to its nearest neighbour
  const stars = Array.from({ length: 16 }, () => [40 + r() * (PX - 80), 40 + r() * (horizon * 0.5)]);
  x.lineWidth = 1;
  stars.forEach((p, i) => {
    let best = null, bd = Infinity;
    stars.forEach((q, j) => { if (j !== i) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; best = q; } } });
    x.strokeStyle = `rgba(${CYAN},.55)`; x.beginPath(); x.moveTo(...p); x.lineTo(...best); x.stroke();
  });
  stars.forEach(([sx, sy], i) => { x.fillStyle = `rgba(${i % 3 ? CYAN : LIME},.95)`; x.beginPath(); x.arc(sx, sy, i % 4 ? 3 : 5.5, 0, 7); x.fill(); });
  // the sea
  for (let k = 0; k < 16; k++) {
    const y0 = horizon + 18 + k * k * 1.6 + k * 10;
    x.strokeStyle = `rgba(${CYAN},${0.75 - k * 0.04})`; x.lineWidth = 1.3; x.beginPath();
    for (let px = 0; px <= PX; px += 8) { const yy = y0 + Math.sin(px * 0.02 + k * 1.3) * (2 + k * 0.5); px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
    x.stroke();
  }
  // the Antonine Baths: columns on the shore, one of them broken
  const base = horizon + 4, cols = [[0.14, 0.62], [0.27, 0.78], [0.4, 0.7], [0.53, 0.38], [0.66, 0.74], [0.8, 0.58]];
  x.strokeStyle = `rgba(${LIME},.95)`; x.lineWidth = 2.4;
  x.beginPath(); x.moveTo(PX * 0.06, base); x.lineTo(PX * 0.9, base); x.stroke();
  cols.forEach(([cx0, hf]) => {
    const cx1 = PX * cx0, h = (horizon - PY * 0.32) * hf, w = 34;
    x.strokeRect(cx1 - w / 2, base - h, w, h);
    for (let f = 1; f < 4; f++) { x.beginPath(); x.moveTo(cx1 - w / 2 + f * w / 4, base - h + 8); x.lineTo(cx1 - w / 2 + f * w / 4, base - 6); x.stroke(); }
    if (hf > 0.5) { x.strokeRect(cx1 - w / 2 - 10, base - h - 14, w + 20, 14); x.strokeRect(cx1 - w / 2 - 6, base - h - 24, w + 12, 10); }
    else { x.beginPath(); x.moveTo(cx1 - w / 2, base - h); x.lineTo(cx1 - 4, base - h - 16); x.lineTo(cx1 + 6, base - h - 4); x.lineTo(cx1 + w / 2, base - h - 12); x.stroke(); }
  });
  x.font = '600 13px "IBM Plex Mono"'; x.fillStyle = `rgba(${VIO},.85)`;
  x.fillText('CARTHAGE · 36.85N 10.33E · ABDELKADER AMMAR · GADOU8.ME · CARTHAGE · 36.85N 10.33E', 30, base + 14);
  // security fibres
  for (let i = 0; i < 110; i++) {
    x.strokeStyle = [`rgb(${PINK})`, `rgb(${LIME})`, `rgb(${CYAN})`][i % 3]; x.lineWidth = 2;
    const px = r() * PX, py = r() * PY, a = r() * 6.3, L = 8 + r() * 14;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a + 1) * L * 0.6, py + Math.sin(a + 1) * L * 0.6, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
  }
  return c;
}
