// Renderer, camera, light. One photo studio lights everything: a big soft key above on the left, a cool
// strip down the right edge and a low fill, painted into the reflections and matched by a real shadow light.
import * as THREE from 'three';
import { isMobile } from '../util.js';

/* ---------------- shadows ----------------
   Contact hardening: a shadow is crisp where the paper touches and melts away as the sheet lifts, like
   under a real softbox. Replaces three's fixed-width filter, so it has to run before any material compiles. */
const LIGHT = { half: 1.35, near: 0.5, far: 9, size: 0.24 };   // size: how wide the softbox looks from the passport
{
  const taps = isMobile() ? 10 : 20;
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk
    .replace('float getShadow(', /* glsl */`
      vec2 vogel(int i, float n, float phi) {
        float t = float(i) * 2.39996323 + phi;
        return sqrt((float(i) + 0.5) / n) * vec2(cos(t), sin(t));
      }
      float softShadow(sampler2D map, vec3 c, vec2 slope, float texel) {
        const float N = float(${taps});
        const float SPREAD = ${((LIGHT.far - LIGHT.near) * LIGHT.size / (LIGHT.half * 2)).toFixed(4)};
        float phi = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        // straight up first: a card lying on another throws a shadow too thin for the wide search to find every time
        float up = c.z - unpackRGBAToDepth(textureLod(map, c.xy, 0.0)), hits = step(1e-6, up), sum = up * hits;
        for (int i = 0; i < ${Math.round(taps * 0.6)}; i++) {
          vec2 o = vogel(i, float(${Math.round(taps * 0.6)}), phi) * 0.045;
          float d = unpackRGBAToDepth(textureLod(map, c.xy + o, 0.0)), z = c.z + dot(o, slope);
          if (d < z) { sum += z - d; hits += 1.0; }
        }
        if (hits < 0.5) return 1.0;
        float r = clamp(sum / hits * SPREAD, texel * 1.6, 0.045), lit = 0.0;
        for (int i = 0; i < ${taps}; i++) {
          vec2 o = vogel(i, N, phi + 1.7) * r;
          lit += step(c.z + dot(o, slope), unpackRGBAToDepth(textureLod(map, c.xy + o, 0.0)));
        }
        return lit / N;
      }
      float getShadow(`)
    .replace('float shadow = 1.0;', 'float shadow = 1.0, soft = 1.0;')
    // the slope of the receiving surface, so a wide filter on a tilted page doesn't shade itself
    .replace('bool inFrustum', /* glsl */`
      vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz);
      float det = sx.x * sy.y - sx.y * sy.x;
      vec2 slope = abs(det) > 1e-14 ? clamp(vec2(sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z) / det, -1.2, 1.2) : vec2(0.0);
      bool inFrustum`)
    .replace('if ( frustumTest ) {', 'if ( frustumTest ) {\n soft = softShadow(shadowMap, shadowCoord.xyz, slope, 1.0 / shadowMapSize.x);')
    // three's own filter is skipped: keep only the last lines of the function
    .replace(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#endif\s*\}\s*return mix\( 1.0, shadow, shadowIntensity \);/, 'shadow = soft;\n }\n return mix( 1.0, shadow, shadowIntensity );');
}

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
// sharp but affordable: phones have small screens with dense pixels, desktops big ones
const DPR_MAX = Math.min(devicePixelRatio, isMobile() ? 2 : 1.5);   // the adaptive step in main.js lowers it on slow machines
export const DPR_MIN = Math.min(devicePixelRatio, isMobile() ? 1.5 : 1);   // never below this, or it goes soft
renderer.setPixelRatio(DPR_MAX);
renderer.toneMapping = THREE.NeutralToneMapping;   // keeps the navy navy and the paper white
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const maxAniso = renderer.capabilities.getMaxAnisotropy();

export const scene = new THREE.Scene();

/* ---------------- the studio ---------------- */
// softboxes brighter in the middle than at the rim, so highlights roll off instead of ending in a hard edge
const softbox = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const u = Math.abs(i / 63.5 - 1), v = Math.abs(j / 63.5 - 1);
    const f = (1 - u ** 4) * (1 - v ** 4) * (1 - 0.45 * (u * u + v * v) / 2), k = (j * 128 + i) * 4;
    im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * Math.max(0, f); im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return new THREE.CanvasTexture(c);
})();
scene.environment = (() => {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x14161b, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
      map: softbox, color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(9, 6, -6, 7.5, 5.5, 0xfffaf2, 9);      // key: a big softbox above, on the left
  panel(2.2, 13, 9, 1.5, 1, 0xdfe9ff, 9);      // a cool strip along the right edge
  panel(14, 1.6, 0, -4.5, 8, 0xe9eeff, 3.6);   // low fill in front
  panel(13, 2, 1, 9, -5, 0xffffff, 6);         // a bar overhead and behind, for the raking glint
  panel(7, 3, 2.5, 10, 3, 0xffffff, 3.4);      // the ceiling softbox: what the foil on the closed cover looks back at
  panel(5, 7, -10, -1, 2, 0xcfdcff, 1.6);      // dim fill on the far left
  const pmrem = new THREE.PMREMGenerator(renderer), t = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  return t;
})();
scene.environmentIntensity = 0.55;

export const camera = new THREE.PerspectiveCamera(26, 1, 0.4, 30);
camera.position.set(0, -0.15, 4.7);
camera.lookAt(0, 0, 0);

// the key light rakes in from the upper left, along the softbox: low enough to bring out the grain
const KEY = new THREE.Vector3(-2.5, 3.1, 3.3);
const key = new THREE.DirectionalLight(0xfff7ee, 2.95);
key.castShadow = true;
key.shadow.mapSize.setScalar(isMobile() ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -LIGHT.half, right: LIGHT.half, top: LIGHT.half, bottom: -LIGHT.half, near: LIGHT.near, far: LIGHT.far });
key.shadow.bias = -0.00022; key.shadow.normalBias = 0.0016;
const rim = new THREE.DirectionalLight(0xc9dbff, 0.55);
rim.position.set(3.4, 0.6, 1.2);
scene.add(key, key.target, rim);

// world: placement and tilt on screen. book: the passport's own frame (x right, y up the page, z out of the page)
export const world = new THREE.Group();
export const book = new THREE.Group();
world.rotation.x = -0.58;
world.add(book); scene.add(world);

// what it lies on: a dark desk that only exists where the light falls, so the passport throws a real shadow
const desk = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ color: '#2b2e36', roughness: 0.95, envMapIntensity: 0.3, transparent: true, depthWrite: false, dithering: true }));
desk.material.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec2 vDesk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDesk = position.xy;');
  sh.fragmentShader = 'varying vec2 vDesk;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    float d = length(vDesk * vec2(0.86, 1.0)); gl_FragColor.a = 0.8 * exp(-d * d * 0.95) * (1.0 - smoothstep(1.6, 2.9, d));
    gl_FragColor.a += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.02;   // no banding in the falloff`);
};
desk.position.z = -0.004; desk.receiveShadow = true; desk.renderOrder = -1;
book.add(desk);

/** Keeps the key light and its shadow centred on the passport as it moves about the screen. */
export function aimKey() {
  key.target.position.copy(world.position);
  key.position.copy(world.position).add(KEY);
  key.target.updateMatrixWorld();
}

export function setSize(w, h) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
