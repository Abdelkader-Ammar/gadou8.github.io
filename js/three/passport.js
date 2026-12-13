// The passport itself: the Blender cover, the page blocks, the leaves that turn and bend,
// and the boarding passes that lie on the leaves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DATA } from '../data.js';
import { canvas, rand, smooth, clamp, lerp, isMobile } from '../util.js';
import { CW, CT, PT, PW, PH, TOT, NLEAF, EPS, STACK, SEG } from './dims.js';
import { book, maxAniso, STUDIO } from './stage.js';
import { texOf } from './pages.js';
import { ticketArt, ticketOutline, uvArt, TICKET_W, TICKET_H } from './print.js';

/* ---------------- UV ink ---------------- */
// Every page material gets a hidden print that glows inside the lamp's circle while the UV light is on.
export const UVU = {
  uLamp: { value: new THREE.Vector2(-9999, -9999) },   // lamp position in device pixels
  uUvR: { value: 300 },                                 // lamp radius in device pixels
  uUvMap: { value: null },
  uUvOn: { value: 0 },                                  // lamp brightness, 0..1
};

const paperBump = (() => {
  const c = canvas(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256), r = rand(5);
  for (let i = 0; i < d.data.length; i += 4) { const v = 120 + r() * 40; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 6);
  return t;
})();

function pageMat(map, side) {
  const m = new THREE.MeshStandardMaterial({ map, side, roughness: 0.9, bumpMap: paperBump, bumpScale: 0.35, alphaTest: 0.5 });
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

/* ---------------- bending leaves ---------------- */
// A leaf is a strip of SEG segments hinged at the binding. theta is the turn angle (0 flat right,
// PI flat left); the free edge lags behind the hinge so the page curls as it turns.
function bend(L, theta, z0) {
  if (L.th === theta && L.z0 === z0) return;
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
    t.flipY = false; t.anisotropy = maxAniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    ok(t);
  }, undefined, () => fail(new Error(file + ' failed to load'))));
  const [gltf, color, normal, orm, backNormal, foil] = await Promise.all([
    new GLTFLoader().loadAsync('assets/models/passport.glb'),
    tex('cover_color.jpg', true), tex('cover_normal.jpg'), tex('cover_orm.jpg'), tex('cover_back_normal.jpg'), tex('cover_foil.png'),
  ]);

  // the GLB is Y-up; bring the meshes back to Blender's Z-up frame, binding at x = 0
  const holder = new THREE.Group(); holder.rotation.x = Math.PI / 2; holder.add(gltf.scene); holder.updateMatrixWorld(true);
  const geo = {};
  gltf.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.translate(CW / 2, 0, 0); geo[o.name] = g; } });

  /* covers: navy pebbled leather, with the gold foil as its own polished layer */
  const leather = new THREE.MeshPhysicalMaterial({
    map: color, normalMap: normal, normalScale: new THREE.Vector2(1, -1),
    roughnessMap: orm, roughness: 1, metalness: 0, clearcoat: 0.06, clearcoatRoughness: 0.6,
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffe394'), metalness: 1, roughness: 0.2, envMap: STUDIO, envMapIntensity: 2.1,
    emissive: new THREE.Color('#6b4a12'), emissiveIntensity: 0.35,
    alphaMap: foil, alphaTest: 0.45, normalMap: normal, normalScale: new THREE.Vector2(0.4, -0.4),
    iridescence: 0.12, iridescenceIOR: 1.3, iridescenceThicknessRange: [300, 420],
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const plain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1c2a40'), normalMap: backNormal, normalScale: new THREE.Vector2(1, -1),
    roughness: 0.8, clearcoat: 0.06, clearcoatRoughness: 0.6,
  });

  book.add(shadowy(new THREE.Mesh(geo.Back, plain)));
  const spine = shadowy(new THREE.Mesh(geo.Spine || geo.Cylinder, plain)); book.add(spine);
  const coverPivot = new THREE.Group(); coverPivot.position.set(0, 0, TOT / 2); book.add(coverPivot);
  geo.Front.translate(0, 0, -TOT / 2);
  coverPivot.add(shadowy(new THREE.Mesh(geo.Front, leather)), new THREE.Mesh(outerFace(geo.Front), gold));

  /* endpapers glued inside the covers */
  const endF = shadowy(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(texOf(pages.endFront), THREE.FrontSide)));
  endF.rotation.y = Math.PI; endF.position.set(PW / 2, 0, PT / 2 - 0.0008); coverPivot.add(endF);
  const endB = shadowy(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(texOf(pages.endBack), THREE.FrontSide)));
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
  const blockR = shadowy(new THREE.Mesh(blockGeo, blockMat)); blockR.position.z = CT; book.add(blockR);
  const blockL = shadowy(new THREE.Mesh(blockGeo, blockMat)); blockL.position.z = CT; blockL.scale.x = -1; book.add(blockL);

  /* the leaves */
  const leaves = pages.leaves.map(([front, back]) => {
    const g = new THREE.PlaneGeometry(PW, PH, SEG, 1); g.translate(PW / 2, 0, 0);
    const pos = g.attributes.position, rest = [];
    for (let i = 0; i < pos.count; i++) rest.push(pos.getX(i));
    const a = shadowy(new THREE.Mesh(g, pageMat(texOf(front), THREE.FrontSide)));
    const b = shadowy(new THREE.Mesh(g, pageMat(texOf(back, true), THREE.BackSide)));
    a.frustumCulled = b.frustumCulled = false;
    book.add(a, b);
    return { g, rest, riders: [], th: -1 };
  });

  /* boarding passes: longer than the passport is tall, so both ends stick out */
  const TL = 1.56, TWD = TL * TICKET_H / TICKET_W;
  const ON = [[2, 0.44, 0.035], [3, 0.47, -0.05]];   // [leaf, centre distance from the binding, tilt]
  const outline = new THREE.CanvasTexture(ticketOutline());
  DATA.experience.slice(0, ON.length).forEach((flight, i) => {
    const t = new THREE.CanvasTexture(ticketArt(flight, i)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    const g = new THREE.PlaneGeometry(TL, TWD, 28, 40);   // fine across the page so it follows the curl instead of cutting through it
    const [leaf, sc, rot] = ON[i], P = g.attributes.position, s = [], y = [];
    for (let k = 0; k < P.count; k++) {
      const s0 = -P.getY(k), y0 = P.getX(k);             // long side along the page, top of the art toward the binding
      s.push(sc + s0 * Math.cos(rot) - y0 * Math.sin(rot)); y.push(s0 * Math.sin(rot) + y0 * Math.cos(rot));
    }
    const front = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, alphaTest: 0.5 }));
    const backSide = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#efece4', roughness: 0.7, side: THREE.BackSide, alphaMap: outline, alphaTest: 0.5 }));
    front.receiveShadow = backSide.receiveShadow = true;         // no shadow casting: it would stripe the page it lies on
    front.frustumCulled = backSide.frustumCulled = false;
    book.add(front, backSide);
    leaves[leaf].riders.push({ g, s, y, off: 0.0005 });
  });

  /** Pose the passport for spread position p (0 closed … 6 last spread). */
  function update(p) {
    const open = smooth(clamp(p));
    // the stacks: leaves leave the right block as they lift and join the left block as they land
    let gone = 0, landed = 0;
    for (let i = 0; i < NLEAF; i++) { const u = clamp(p - 1 - i); gone += Math.min(1, u / 0.12); landed += Math.max(0, (u - 0.88) / 0.12); }
    const hR = STACK * (1 - gone / NLEAF), hL = STACK * landed / NLEAF;

    book.position.x = lerp(-CW / 2, 0, open);
    coverPivot.rotation.y = -Math.PI * open;
    spine.scale.x = 1 - 0.85 * open; spine.visible = open < 0.97;
    blockR.scale.z = Math.max(0.0001, hR); blockR.visible = hR > 0.0008;
    blockL.scale.z = Math.max(0.0001, hL); blockL.visible = hL > 0.0008 && open > 0.98;
    leaves.forEach((L, i) => {
      const th = smooth(clamp(p - 1 - i)) * Math.PI;
      bend(L, th, lerp(CT + hR + (NLEAF - i) * EPS, CT + hL + (i + 1) * EPS, th / Math.PI));
    });
    return open;
  }

  return { update };
}
