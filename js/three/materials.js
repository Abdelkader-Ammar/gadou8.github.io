// What things are made of: leatherette with stamped foil, security paper, card stock, stamp ink.
// All of them answer to the UV lamp (UVU), which shows the hidden print inside its circle.
import * as THREE from 'three';
import { canvas, rand } from '../util.js';
import { CW, CH, PW, PX, PY } from './dims.js';

export const UVU = {
  uLamp: { value: new THREE.Vector2(-9999, -9999) },   // lamp position in device pixels
  uUvR: { value: 300 },                                 // lamp radius in device pixels
  uUvMap: { value: null },
  uUvOn: { value: 0 },                                  // lamp brightness, 0..1
};
const LAMP = /* glsl */`
  uniform vec2 uLamp; uniform float uUvR; uniform float uUvOn;
  float lampAt(float core) { return (1.0 - smoothstep(uUvR * core, uUvR, distance(gl_FragCoord.xy, uLamp))) * uUvOn; }
`;

/** Rewrites parts of a built-in shader: vert and frag map an #include to the code that takes its place. */
function patch(mat, uniforms, head, vert, frag) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, UVU, uniforms);
    const swap = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.replace(`#include <${k}>`, v), src);
    sh.vertexShader = head.v + swap(sh.vertexShader, vert);
    sh.fragmentShader = LAMP + head.f + swap(sh.fragmentShader, frag);
  };
  const id = Object.keys(uniforms).join() + head.f + Object.values(frag).join('');
  mat.customProgramCacheKey = () => id;
  mat.userData.textures = Object.values(uniforms).map(u => u.value).filter(t => t && t.isTexture);   // for the warm-up in main.js
  return mat;
}

/* ---------------- leatherette ---------------- */
const FINE = 2;   // tiles across the cover: sets how fine the grain is
/** grain: the scanned tile (slope, slope, height). press, uv: only on the front, what is stamped into it and its hidden ink. */
export function leather(grain, press, uvInk) {
  const front = !!press;
  // the front's map runs 0..1 over the cover; the tile is square, one cover wide, hung from the top edge
  const tile = grain.clone();
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.repeat.set(FINE, front ? FINE * CH / CW : FINE); tile.offset.y = front ? -FINE * CH / CW : 0;   // whole tiles, so the front meets the spine
  const m = new THREE.MeshStandardMaterial({ normalMap: tile });
  return patch(m, front ? { uPress: { value: press }, uCoverUv: { value: uvInk } } : {}, {
    v: 'attribute float edge; varying float vEdge; varying vec2 vCover;\n',
    f: 'varying float vEdge; varying vec2 vCover; const vec3 SILVER = vec3(0.86, 0.875, 0.9);\n' + (front ? 'uniform sampler2D uPress; uniform sampler2D uCoverUv;\n' : ''),
  }, {
    begin_vertex: '#include <begin_vertex>\n vEdge = edge; vCover = uv;',
  }, {
    map_fragment: /* glsl */`
      vec3 grain = texture2D(normalMap, vNormalMapUv).rgb;
      vec2 slope = (grain.rg - 0.5) * 3.2;
      vec3 wide = texture2D(normalMap, vNormalMapUv * 0.09 + 0.37).rgb;      // the same scan, huge: uneven handling, skin oils
      float hide = wide.b;
      float foil = 0.0, deboss = 0.0;
      ${front ? /* glsl */`
      vec3 press = texture2D(uPress, vCover).rgb;
      float soft = max(0.01, 0.7 * fwidth(press.r));
      foil = smoothstep(0.5 - soft, 0.5 + soft, press.r);                    // cut sharp at any size
      deboss = min(press.r / 0.45, 1.0) * (1.0 - foil);
      slope = slope * (1.0 - 0.45 * deboss) + (press.gb - 0.5) * 3.2;
      slope = mix(slope, (grain.rg - 0.5) * 0.13 + (wide.rg - 0.5) * 0.42, foil);   // a flat mirror, with the faintest memory of the hide under it
      slope += foil * (vCover - vec2(0.7, 0.6)) * vec2(0.24, 0.2);              // the board is a touch bowed, so the light rolls across the name` : ''}
      // the corners and edges rub pale first, on the tops of the grain
      float worn = (1.0 - smoothstep(0.0008, 0.0062, vEdge)) * smoothstep(0.35, 0.75, grain.b * 0.7 + hide * 0.3);
      vec3 dye = mix(vec3(0.0046, 0.0088, 0.022), vec3(0.0155, 0.030, 0.073), smoothstep(0.1, 0.85, grain.b));
      dye *= 0.92 + 0.16 * hide;
      dye *= 1.0 - 0.3 * deboss;
      dye = mix(dye, vec3(0.1, 0.13, 0.19), worn * 0.55);
      diffuseColor.rgb = dye;`,
    roughnessmap_fragment: /* glsl */`
      float roughnessFactor = mix(0.66 - 0.2 * grain.b + 0.09 * (hide - 0.5) - 0.07 * deboss + 0.12 * worn, 0.14 + 0.05 * (1.0 - grain.b), foil);`,
    metalnessmap_fragment: 'float metalnessFactor = 0.0;',
    // leather and metal are mixed as they shine, not as they are: a pixel that is half silver paint, half metal would outline the letters
    lights_physical_fragment: `#include <lights_physical_fragment>
      material.diffuseColor *= 1.0 - foil; material.specularColor = mix(material.specularColor, SILVER, foil);`,
    normal_fragment_maps: /* glsl */`
      normal = normalize(tbn * normalize(vec3(-slope, 1.0)));
      vec3 jump = max(abs(dFdx(normal)), abs(dFdy(normal)));                                   // relief finer than a pixel: blur its glint instead of letting it sparkle
      roughnessFactor = min(1.0, sqrt(roughnessFactor * roughnessFactor + 0.3 * min(dot(jump, jump), 0.6) * (1.0 - smoothstep(0.0, 0.5, foil))));   // not on the foil: it would draw an outline`,
    emissivemap_fragment: front ? /* glsl */`{
        float k = lampAt(0.15);
        diffuseColor.rgb *= 1.0 - 0.55 * k;                                    // the leather darkens a little
        totalEmissiveRadiance += (texture2D(uCoverUv, vCover).rgb * 1.7 + vec3(0.022, 0.011, 0.06)) * k * (1.0 - foil);
      }` : '',
    aomap_fragment: /* glsl */`
      reflectedLight.indirectSpecular *= mix(0.28 + 0.62 * grain.b, 1.0, foil);                // creases hold no light
      // foil throws it all back: bright without burning out, and never quite black, as a room is never empty
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, SILVER * 0.26 + 0.8 * (1.0 - exp(-1.3 * reflectedLight.indirectSpecular)), foil);
      reflectedLight.indirectDiffuse *= 0.6 + 0.4 * grain.b;`,
    opaque_fragment: /* glsl */`{
        float k = lampAt(0.1) * foil;
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.9, 0.7, 1.5) + vec3(0.42, 0.27, 0.95), k);   // the silver lights up violet
      }
      #include <opaque_fragment>`,
  });
}

/* ---------------- paper ---------------- */
// the tooth of the paper: short fibres pressed together, as a small normal-map tile
let tooth = null;
function paperTooth() {
  if (tooth) return tooth;
  const n = 256, c = canvas(n, n), x = c.getContext('2d', { willReadFrequently: true }), r = rand(41);
  x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); x.lineWidth = 1.5;
  for (let i = 0; i < 5200; i++) {
    const px = r() * n, py = r() * n, a = r() * 6.3, l = 3 + r() * 9, g = r() < 0.5 ? 0 : 255;
    x.strokeStyle = `rgba(${g},${g},${g},${0.05 + r() * 0.1})`;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {   // wraps round the edges
      if (px + ox < -12 || px + ox > n + 12 || py + oy < -12 || py + oy > n + 12) continue;
      x.beginPath(); x.moveTo(px + ox, py + oy);
      x.quadraticCurveTo(px + ox + Math.cos(a) * l * 0.5 + 2, py + oy + Math.sin(a) * l * 0.5, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke();
    }
  }
  const src = x.getImageData(0, 0, n, n), out = x.createImageData(n, n), H = (i, j) => src.data[(((j + n) % n) * n + (i + n) % n) * 4];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4;
    out.data[k] = 128 - (H(i + 1, j) - H(i - 1, j)) * 0.9; out.data[k + 1] = 128 + (H(i, j + 1) - H(i, j - 1)) * 0.9; out.data[k + 2] = 255; out.data[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  tooth = new THREE.CanvasTexture(c);
  tooth.wrapS = tooth.wrapT = THREE.RepeatWrapping; tooth.repeat.set(5, 7);
  return tooth;
}

/* The hologram in the laminate: the rosette of the cover, as rings of fine grooves in a clear foil. Grooves split the
   light: a rainbow shows only where you, a lamp and the grooves line up, and travels round the rosette as the page
   tilts. Worked out per pixel rather than drawn, so it stays smooth and sharp at any size.
   Its place on the page is in canvas pixels, landscape: 235 from the right edge, 318 from the top, 170 in radius. */
const HOLO = /* glsl */`
  vec3 spectrum(float w) {   // a visible wavelength, 0.38 to 0.75, as light; black outside
    vec3 c = max(1.0 - pow((vec3(0.615, 0.54, 0.45) - w) / vec3(0.085, 0.07, 0.06), vec3(2.0)), 0.0);
    return c * c + vec3(0.22, 0.0, 0.3) * pow(max(1.0 - pow((w - 0.405) / 0.035, 2.0), 0.0), 2.0);
  }
  float hair(float x, float w) {   // a line at every whole x, w wide, softened to a pixel
    float d = abs(fract(x + 0.5) - 0.5), px = fwidth(x);
    return mix(1.0 - smoothstep(w * 0.5 - px * 0.6, w * 0.5 + px * 0.6, d), w, smoothstep(0.35, 0.9, px));
  }
  vec3 glint(float lean, float pitch, vec3 V, vec3 T, vec3 B, vec3 N) {   // what grooves lying at this angle send your way
    vec3 g = cos(lean) * B - sin(lean) * T, across = cross(N, g), light = vec3(0.0), lamps[3];
    lamps[0] = normalize(vec3(-0.52, 0.64, 0.56)); lamps[1] = normalize(vec3(0.94, 0.16, 0.3)); lamps[2] = normalize(vec3(0.0, -0.35, 0.94));
    for (int i = 0; i < 3; i++) {
      vec3 sum = lamps[i] + V;
      float path = abs(dot(sum, g)) * pitch, focus = exp(-pow(dot(sum, across), 2.0) * 3.0);
      for (float n = 1.0; n < 4.0; n += 1.0) light += spectrum(path / n) * focus / n;
    }
    return light;
  }
  vec3 hologram(vec3 under, vec2 at, vec3 V, vec3 T, vec3 B, vec3 N, float on) {
    vec2 q = vec2(235.0 - (1.0 - at.y) * ${PY.toFixed(1)}, 318.0 - at.x * ${PX.toFixed(1)}) / 170.0;
    float r = length(q), a = atan(q.y, q.x), px = fwidth(r);
    if (r > 1.15) return under;                          // well clear of the rim, where the pixel widths below stop being reliable
    float edge = (r - 0.055 * sin(5.0 * a + 1.57)) / 0.94, inside = (1.0 - smoothstep(1.0 - px, 1.0 + px, edge)) * on;
    // two families of petalled lines, woven through each other, and a small solid heart
    float sway = smoothstep(0.24, 0.62, edge), open = smoothstep(0.30, 0.32, edge);
    float one = edge + sway * 0.075 * sin(8.0 * a + 5.0 * edge), two = edge - sway * 0.075 * sin(8.0 * a - 5.0 * edge);
    float A = hair(one * 25.0, 0.3) * open, C = hair(two * 25.0, 0.3) * open;
    float rim = hair(clamp((edge - 0.965) * 22.0, -0.5, 0.5), 0.5) + hair(clamp((edge - 0.31) * 22.0, -0.5, 0.5), 0.34);
    float heart = 1.0 - smoothstep(0.215 - px, 0.215 + px, edge);
    vec3 light = glint(a + 0.5 + 0.5 * edge, 1.45 + 0.25 * edge, V, T, B, N) * A + glint(a - 0.6 - 0.4 * edge, 1.75 - 0.2 * edge, V, T, B, N) * C
               + glint(a * 2.0, 1.55, V, T, B, N) * max(heart, min(rim, 1.0));
    float film = 0.1, foil = clamp(film + 0.55 * max(A, C) + 0.8 * max(heart, min(rim, 1.0)), 0.0, 0.88) * inside;
    light += glint(a + 0.3, 1.6, V, T, B, N) * film;
    vec3 silver = vec3(0.2, 0.215, 0.24) + 0.3 * pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.2, 0.5, 0.84)))), 6.0);
    return mix(under, silver, foil) + light * inside * 0.46;
  }
`;

/**
 * One side of a page. map: its print. behind: the print on its other side, which shows through against the light.
 * holo: the data page is laminated, with a hologram in the film (HOLO).
 * The material carries its own `sheet` uniforms: wedge (angle to the sheet facing it, PI when nothing is),
 * air (1 while the page is in the air and light can come through it) and gutter (how open the passport is).
 */
export function paper(map, side, { behind = null, holo = false, dark = false } = {}) {
  const sheet = { wedge: { value: Math.PI }, air: { value: 0 }, gutter: { value: 0 } };
  const opts = { map, side, normalMap: paperTooth(), normalScale: new THREE.Vector2(0.32, 0.32), roughness: dark ? 0.72 : 0.88, color: dark ? '#ffffff' : '#f1f0ec' };
  // the shadow comes from the sheet itself, whichever face is up
  opts.shadowSide = THREE.DoubleSide;
  const m = holo
    ? new THREE.MeshPhysicalMaterial({ ...opts, clearcoat: 0.55, clearcoatRoughness: 0.2 })
    : new THREE.MeshStandardMaterial(opts);
  m.sheet = sheet;
  const uniforms = { uWedge: sheet.wedge, uAir: sheet.air, uGutter: sheet.gutter };
  if (behind) uniforms.uBehind = { value: behind };
  return patch(m, uniforms, {
    v: 'varying float vS;\n',
    f: `varying float vS; uniform float uWedge, uAir, uGutter; uniform sampler2D uUvMap;
      ${behind ? 'uniform sampler2D uBehind;' : ''}
      ${holo ? HOLO : ''}\n`,
  }, {
    begin_vertex: '#include <begin_vertex>\n vS = uv.x;',
  }, {
    map_fragment: `#include <map_fragment>
      ${behind ? /* glsl */`vec3 other = texture2D(uBehind, vec2(1.0 - vMapUv.x, vMapUv.y)).rgb;
      diffuseColor.rgb *= mix(vec3(1.0), other, 0.07 + 0.15 * uAir);` : ''}`,
    emissivemap_fragment: /* glsl */`{
        float k = lampAt(0.15);
        diffuseColor.rgb *= 1.0 - 0.8 * k;                                   // the paper goes dark violet
        totalEmissiveRadiance += texture2D(uUvMap, vMapUv).rgb * k * 1.9     // and the hidden ink glows
                               + vec3(0.04, 0.02, 0.11) * k;
      }`,
    lights_fragment_end: `#include <lights_fragment_end>
      ${behind ? /* glsl */`{   // held up to the light, a sheet glows warm and the other side shows through
        float through = max(0.0, dot(-normal, directionalLights[0].direction)) * uAir;
        reflectedLight.directDiffuse += through * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * other * vec3(1.0, 0.86, 0.68) * 0.62;
      }` : ''}`,
    aomap_fragment: /* glsl */`{
        // how much of the room this point can see past the sheet hanging over it, and down in the gutter
        float s = vS * ${PW.toFixed(3)}, up = ${PW.toFixed(3)} * sin(uWedge), along = s - ${PW.toFixed(3)} * cos(uWedge);
        float seen = 0.5 + 0.5 * along / max(1e-4, length(vec2(along, up)));
        float ao = mix(0.16, 1.0, clamp(seen, 0.0, 1.0)) * (1.0 - 0.62 * uGutter * exp(-s / 0.045)) * (1.0 - 0.16 * uGutter * exp(-s / 0.2));
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao;
        reflectedLight.directDiffuse *= 1.0 - 0.3 * uGutter * exp(-s / 0.03);
      }`,
    ...(holo ? {
      opaque_fragment: /* glsl */`
      outgoingLight = hologram(outgoingLight, vMapUv, normalize(vViewPosition), normalize(tbn[0]), normalize(tbn[1]), normal, 1.0 - 0.85 * lampAt(0.15));
      #include <opaque_fragment>`,
    } : {}),
  });
}

/* ---------------- card and ink ---------------- */
/** Boarding-pass stock: a light satin coat, with the tear notches punched out. */
export const card = (notches, opts) => new THREE.MeshStandardMaterial({
  roughness: 0.5, alphaMap: notches, alphaTest: 0.5, alphaToCoverage: true, shadowSide: THREE.DoubleSide, ...opts,
});

/** Stamp ink soaks into the page: it only ever darkens what is under it, shadows and all. */
export const ink = (map, side) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, opacity: { value: 0 } },
  // the position is worked out step by step as three does it for the page, so both land on the same depth
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 p = vec4(position, 1.0); p = modelViewMatrix * p; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform sampler2D map; uniform float opacity; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); if (vUv != clamp(vUv, 0.0, 1.0)) discard; gl_FragColor = vec4(mix(vec3(1.0), t.rgb, t.a * opacity), 1.0); }',
  blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, side,   // side: the one its page faces, so it never shows from behind
  polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4,            // a hair for rounding, far less than the gap between pages
});
