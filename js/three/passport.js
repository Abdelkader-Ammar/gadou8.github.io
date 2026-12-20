// The passport itself: the Blender cover, the page blocks, the leaves that turn and bend,
// and the boarding passes that lie on the leaves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DATA } from '../data.js';
import { canvas, smooth, clamp, lerp, isMobile } from '../util.js';
import { CW, CT, PT, PW, PH, TOT, NLEAF, EPS, STACK, SEG, PX, PY } from './dims.js';
import { book, maxAniso, STUDIO } from './stage.js';
import { texOf, reprintPages } from './pages.js';
import { ticketArt, ticketOutline, uvArt, TICKET_W, TICKET_H } from './print.js';

/* ---------------- UV ink ---------------- */
// Every page material gets a hidden print that glows inside the lamp's circle while the UV light is on.
export const UVU = {
  uLamp: { value: new THREE.Vector2(-9999, -9999) },   // lamp position in device pixels
  uUvR: { value: 300 },                                 // lamp radius in device pixels
  uUvMap: { value: null },
  uUvOn: { value: 0 },                                  // lamp brightness, 0..1
};

function pageMat(map, side) {
  // a soft tint under the print: under the key light the paper otherwise renders almost pure white
  const m = new THREE.MeshStandardMaterial({ map, side, roughness: 0.9, alphaTest: 0.5, color: new THREE.Color('#d6d2c8') });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, UVU);
    sh.fragmentShader = 'uniform vec2 uLamp;\nuniform float uUvR;\nuniform sampler2D uUvMap;\nuniform float uUvOn;\n' +
      sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float k = (1.0 - smoothstep(uUvR * 0.15, uUvR, distance(gl_FragCoord.xy, uLamp))) * uUvOn;
        diffuseColor.rgb *= 1.0 - 0.8 * k;                                   // the paper goes dark violet
        totalEmissiveRadiance += texture2D(uUvMap, vMapUv).rgb * k * 3.2     // and the hidden ink glows
                               + vec3(0.06, 0.03, 0.16) * k;
      }`);
  };
  return m;
}

// the outward face of the front cover only, lifted a hair: the foil must not show on the inside of the cover
function outerFace(g) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv;
  const pos = [], nor = [], uv = [];
  for (let t = 0; t < P.count; t += 3) {
    if (N.getZ(t) + N.getZ(t + 1) + N.getZ(t + 2) < 2.4) continue;   // keep triangles facing out (+z)
    for (let v = t; v < t + 3; v++) { pos.push(P.getX(v), P.getY(v), P.getZ(v) + 0.0004); nor.push(N.getX(v), N.getY(v), N.getZ(v)); uv.push(U.getX(v), U.getY(v)); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const receives = m => { m.receiveShadow = true; return m; };   // lies flat: casting would only cost a shadow pass
const ANISO = Math.min(4, maxAniso);

/* ---------------- bending leaves ---------------- */
// A leaf is a strip of SEG segments hinged at the binding. theta is the turn angle (0 flat right,
// PI flat left); the free edge lags behind the hinge so the page curls as it turns.
function bend(L, theta, z0) {
  if (L.th === theta && L.z0 === z0) return;
  if (L.th === theta) {   // same curve, different height (the stacks grow and shrink): just slide it
    const dz = z0 - L.z0;
    L.z0 = z0;
    shiftZ(L.g, dz);
    L.riders.forEach(r => shiftZ(r.g, dz));
    return;
  }
  L.th = theta; L.z0 = z0;
  const pos = L.g.attributes.position, ds = PW / SEG, lag = 0.6 * Math.sin(theta) ** 2;
  const X = [0], Z = [0], A = [];
  let x = 0, z = 0;
  for (let k = 0; k < SEG; k++) {
    const s = (k + 0.5) * ds / PW, a = theta - lag * s * (1.2 - s * 0.4);
    A.push(a); x += Math.cos(a) * ds; z += Math.sin(a) * ds; X.push(x); Z.push(z);
  }
  A.push(A[SEG - 1]);
  for (let i = 0; i < pos.count; i++) { const k = Math.round(L.rest[i] / ds); pos.setX(i, X[k]); pos.setZ(i, Z[k] + z0); }
  pos.needsUpdate = true; L.g.computeVertexNormals();
  Object.assign(L, { X, Z, A });
  L.riders.forEach(r => ride(L, r));
}

function shiftZ(g, dz) {
  const arr = g.attributes.position.array;
  for (let i = 2; i < arr.length; i += 3) arr[i] += dz;
  g.attributes.position.needsUpdate = true;
}

// a flat object lying on a leaf follows its curve (s = distance from the binding, y = along the page)
function ride(L, r) {
  const pos = r.g.attributes.position, ds = PW / SEG;
  for (let i = 0; i < pos.count; i++) {
    const f = clamp(r.s[i], 0, PW) / ds, k = Math.min(SEG - 1, Math.floor(f)), t = f - k;
    const X = lerp(L.X[k], L.X[k + 1], t), Z = lerp(L.Z[k], L.Z[k + 1], t), a = L.A[Math.min(SEG, Math.round(f))];
    pos.setXYZ(i, X - Math.sin(a) * r.off, r.y[i], Z + L.z0 + Math.cos(a) * r.off);
  }
  pos.needsUpdate = true; r.g.computeVertexNormals(); r.g.computeBoundingSphere();
}

/* ---------------- build ---------------- */
export async function buildPassport(pages) {
  UVU.uUvMap.value = Object.assign(new THREE.CanvasTexture(uvArt()), { colorSpace: THREE.SRGBColorSpace });

  // phones get the half-size cover textures
  const dir = isMobile() ? 'assets/textures/sm/' : 'assets/textures/';
  const loader = new THREE.TextureLoader();
  const tex = (file, srgb) => new Promise((ok, fail) => loader.load(dir + file, t => {
    t.flipY = false; t.anisotropy = Math.min(8, maxAniso);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    ok(t);
  }, undefined, () => fail(new Error(file + ' failed to load'))));
  const [gltf, color, normal, orm, backNormal, foil, coverUv] = await Promise.all([
    new GLTFLoader().loadAsync('assets/models/passport.glb'),
    tex('cover_color.jpg', true), tex('cover_normal.jpg'), tex('cover_orm.jpg'), tex('cover_back_normal.jpg'), tex('cover_foil.png'),
    new Promise(ok => loader.load('assets/textures/cover_uv.jpg', t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => ok(null))),
  ]);

  // the GLB is Y-up; bring the meshes back to Blender's Z-up frame, binding at x = 0
  const holder = new THREE.Group(); holder.rotation.x = Math.PI / 2; holder.add(gltf.scene); holder.updateMatrixWorld(true);
  const geo = {};
  gltf.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.translate(CW / 2, 0, 0); geo[o.name] = g; } });

  /* covers: navy pebbled leather, with the silver foil as its own polished layer */
  const leather = new THREE.MeshStandardMaterial({
    map: color, normalMap: normal, normalScale: new THREE.Vector2(1, -1), roughnessMap: orm, roughness: 1, metalness: 0,
  });
  // under the UV lamp the cover's rosette and a ring of microtext fluoresce, like the print inside (desktop only)
  if (coverUv) leather.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, UVU, { uCoverUv: { value: coverUv } });
    sh.fragmentShader = 'uniform vec2 uLamp;\nuniform float uUvR;\nuniform float uUvOn;\nuniform sampler2D uCoverUv;\n' +
      sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float k = (1.0 - smoothstep(uUvR * 0.15, uUvR, distance(gl_FragCoord.xy, uLamp))) * uUvOn;
        diffuseColor.rgb *= 1.0 - 0.55 * k;                                          // the leather darkens a little
        totalEmissiveRadiance += texture2D(uCoverUv, vMapUv).rgb * k * 2.4 + vec3(0.03, 0.015, 0.08) * k;
      }`);
  };
  const silver = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f3f5f9'), metalness: 1, roughness: 0.1, envMap: STUDIO, envMapIntensity: 2.9,
    emissive: new THREE.Color('#5a606b'), emissiveIntensity: 0.3,   // never reads as black in a dark corner of the studio
    alphaMap: foil, alphaTest: 0.45, normalMap: normal, normalScale: new THREE.Vector2(0.4, -0.4),
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const plain = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1c2a40'), normalMap: backNormal, normalScale: new THREE.Vector2(1, -1), roughness: 0.78,
  });

  // the silver stays plain until the UV lamp shines on it: then the letters and the chip light up violet
  silver.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, UVU);
    sh.fragmentShader = 'uniform vec2 uLamp;\nuniform float uUvR;\nuniform float uUvOn;\n' +
      sh.fragmentShader.replace('#include <opaque_fragment>', `{
        float k = (1.0 - smoothstep(uUvR * 0.1, uUvR, distance(gl_FragCoord.xy, uLamp))) * uUvOn;
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.9, 0.7, 1.5) + vec3(0.62, 0.42, 1.25), k);   // lit violet-white by the lamp
      }
      #include <opaque_fragment>`);
  };

  book.add(shadowy(new THREE.Mesh(geo.Back, plain)));
  const spine = shadowy(new THREE.Mesh(geo.Spine || geo.Cylinder, plain)); book.add(spine);
  const coverPivot = new THREE.Group(); coverPivot.position.set(0, 0, TOT / 2); book.add(coverPivot);
  geo.Front.translate(0, 0, -TOT / 2);
  coverPivot.add(shadowy(new THREE.Mesh(geo.Front, leather)), new THREE.Mesh(outerFace(geo.Front), silver));

  /* endpapers glued inside the covers */
  const endF = receives(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(texOf(pages.endFront), THREE.FrontSide)));
  endF.rotation.y = Math.PI; endF.position.set(PW / 2, 0, PT / 2 - 0.0008); coverPivot.add(endF);
  const endB = receives(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(texOf(pages.endBack), THREE.FrontSide)));
  endB.position.set(PW / 2, 0, CT + 0.0006); book.add(endB);

  /* page blocks: the paper you don't turn, one each side, rounded on the outer corners */
  const shape = new THREE.Shape(), w = PW - 0.004, h = PH - 0.004, r = 0.034;
  shape.moveTo(0, -h / 2); shape.lineTo(w - r, -h / 2); shape.quadraticCurveTo(w, -h / 2, w, -h / 2 + r);
  shape.lineTo(w, h / 2 - r); shape.quadraticCurveTo(w, h / 2, w - r, h / 2); shape.lineTo(0, h / 2); shape.closePath();
  const edges = (() => {   // fine lines on the edge of the block, one per sheet
    const c = canvas(8, 128), x = c.getContext('2d');
    x.fillStyle = '#ebe5d6'; x.fillRect(0, 0, 8, 128); x.fillStyle = 'rgba(80,70,50,.22)';
    for (let y = 0; y < 128; y += 6) x.fillRect(0, y, 8, 1);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const blockGeo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 });
  const blockMat = [
    new THREE.MeshStandardMaterial({ color: '#e6dfcd', roughness: 0.95, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: edges, roughness: 0.92, side: THREE.DoubleSide }),
  ];
  const blockR = receives(new THREE.Mesh(blockGeo, blockMat)); blockR.position.z = CT; book.add(blockR);
  const blockL = receives(new THREE.Mesh(blockGeo, blockMat)); blockL.position.z = CT; blockL.scale.x = -1; book.add(blockL);

  /* the leaves */
  const leaves = pages.leaves.map(([front, back]) => {
    const g = new THREE.PlaneGeometry(PW, PH, SEG, 1); g.translate(PW / 2, 0, 0);
    const pos = g.attributes.position, rest = [];
    for (let i = 0; i < pos.count; i++) rest.push(pos.getX(i));
    const a = receives(new THREE.Mesh(g, pageMat(texOf(front), THREE.FrontSide)));
    const b = receives(new THREE.Mesh(g, pageMat(texOf(back, true), THREE.BackSide)));
    a.frustumCulled = b.frustumCulled = false;
    book.add(a, b);
    return { g, rest, riders: [], th: -1, meshes: [a, b] };
  });

  /* boarding passes: longer than the passport is tall, so both ends stick out */
  const TL = 1.56, TWD = TL * TICKET_H / TICKET_W;
  const ON = [[2, 0.44, 0.035], [3, 0.47, -0.05]];   // [leaf, centre distance from the binding, tilt]
  const outline = new THREE.CanvasTexture(ticketOutline());
  const tickets = [];
  DATA.experience.slice(0, ON.length).forEach((flight, i) => {
    const t = new THREE.CanvasTexture(ticketArt(flight, i));
    tickets.push({ t, flight, i }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    const g = new THREE.PlaneGeometry(TL, TWD, 28, 40);   // fine across the page so it follows the curl instead of cutting through it
    const [leaf, sc, rot] = ON[i], P = g.attributes.position, s = [], y = [];
    for (let k = 0; k < P.count; k++) {
      const s0 = -P.getY(k), y0 = P.getX(k);             // long side along the page, top of the art toward the binding
      s.push(sc + s0 * Math.cos(rot) - y0 * Math.sin(rot)); y.push(s0 * Math.sin(rot) + y0 * Math.cos(rot));
    }
    const front = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, color: '#d2d0cb', roughness: 0.8, envMapIntensity: 0.6, alphaTest: 0.5 }));
    const backSide = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#cfcbc2', roughness: 0.8, envMapIntensity: 0.6, side: THREE.BackSide, alphaMap: outline, alphaTest: 0.5 }));
    front.receiveShadow = backSide.receiveShadow = true;         // no shadow casting: it would stripe the page it lies on
    front.frustumCulled = backSide.frustumCulled = false;
    book.add(front, backSide);
    leaves[leaf].riders.push({ g, s, y, off: 0.0005 });
  });

  /* stamps: each one is a small mesh riding its page, so fading it never reprints the page */
  const inks = [];
  function stampOn(leaf, side, art, cx, cy, rot, scale, ink) {
    const t = new THREE.CanvasTexture(art); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    const g = new THREE.PlaneGeometry(1, 1, 8, 8), P = g.attributes.position, s = [], y = [];
    const w = art.width * scale, h = art.height * scale, c = Math.cos(rot), sn = Math.sin(rot);
    for (let k = 0; k < P.count; k++) {
      const lx = P.getX(k) * w, ly = -P.getY(k) * h;                        // stamp-local, canvas pixels (y down)
      const X = cx + lx * c - ly * sn, Y = cy + lx * sn + ly * c;            // where it lands on the page canvas
      s.push(side === 'R' ? X / PX * PW : (1 - X / PX) * PW); y.push((0.5 - Y / PY) * PH);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: t, transparent: true, opacity: 0, depthWrite: false, roughness: 0.9, side: THREE.DoubleSide,
    });
    const m = receives(new THREE.Mesh(g, mat)); m.frustumCulled = false; m.visible = false;
    book.add(m);
    leaves[leaf].riders.push({ g, s, y, off: side === 'R' ? 0.0007 : -0.0007 });
    inks.push({ m, mat, ink, last: -1, L: leaves[leaf], side, up: null });
  }
  pages.stamps.forEach(st => stampOn(st.leaf, st.side, st.art, st.x, st.y, st.rot, st.scale, st.ink));

  /** Pose the passport for spread position p (0 closed … 6 last spread); lift raises the closed cover a little. */
  function update(p, lift = 0) {
    const open = smooth(clamp(p));
    // the stacks: leaves leave the right block as they lift and join the left block as they land
    let gone = 0, landed = 0;
    for (let i = 0; i < NLEAF; i++) { const u = clamp(p - 1 - i); gone += Math.min(1, u / 0.12); landed += Math.max(0, (u - 0.88) / 0.12); }
    const hR = STACK * (1 - gone / NLEAF), hL = STACK * landed / NLEAF;

    book.position.x = lerp(-CW / 2, 0, open);
    coverPivot.rotation.y = -Math.PI * open - lift * (1 - open);
    spine.scale.x = 1 - 0.85 * open; spine.visible = open < 0.97;
    blockR.scale.z = Math.max(0.0001, hR); blockR.visible = hR > 0.0008;
    blockL.scale.z = Math.max(0.0001, hL); blockL.visible = hL > 0.0008 && open > 0.98;
    leaves.forEach((L, i) => {
      const th = smooth(clamp(p - 1 - i)) * Math.PI;
      bend(L, th, lerp(CT + hR + (NLEAF - i) * EPS, CT + hL + (i + 1) * EPS, th / Math.PI));
      const turning = th > 0.002 && th < Math.PI - 0.002;   // only a page in the air casts a shadow
      L.meshes[0].castShadow = L.meshes[1].castShadow = turning;
    });
    // stamp ink: an opacity per stamp; report a change so the frame gets drawn
    let inked = false;
    inks.forEach(k => {
      // a stamp shows only while its side of the page faces up (front before the turn, back after)
      const up = k.side === 'R' ? k.L.th < Math.PI / 2 : k.L.th > Math.PI / 2;
      const v = Math.round(k.ink() * 1000) / 1000;
      if (v === k.last && up === k.up) return;
      k.last = v; k.up = up; k.mat.opacity = v; k.m.visible = up && v > 0.005; inked = true;
    });
    return { open, inked };
  }

  /** Prints the pages and the boarding passes again in the current language. */
  async function reprint(onPage) {
    tickets.forEach(({ t, flight, i }) => { ticketArt(flight, i, t.image); t.needsUpdate = true; });
    await reprintPages(onPage);
  }

  return { update, reprint };
}
