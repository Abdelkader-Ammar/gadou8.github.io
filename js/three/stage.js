// Renderer, camera, lights and the two environments (a soft room for the paper and leather,
// a bright studio for the silver foil to reflect).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isMobile } from '../util.js';

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
// sharp but affordable: phones have small screens with dense pixels, desktops big ones
export const DPR_MAX = Math.min(devicePixelRatio, isMobile() ? 2 : 1.5);   // the adaptive step in main.js lowers it on slow machines
export const DPR_MIN = Math.min(devicePixelRatio, isMobile() ? 1.5 : 1);   // never below this, or it goes soft
renderer.setPixelRatio(DPR_MAX);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = isMobile() ? 0.68 : 0.82;   // on phones the pages face the light squarely: less, or they wash out
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // the soft variant samples far more for a barely visible gain
export const maxAniso = renderer.capabilities.getMaxAnisotropy();

export const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// a photo studio for the foil: a neutral grey room with bright white softboxes. Tilting the passport sweeps them across the silver.
export const STUDIO = (() => {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x2c2f35, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(12, 4, -3, 6, 5, 0xffffff, 6);      // big key above
  panel(3, 12, 7, 1, 3, 0xffffff, 4);       // tall strip on the right
  panel(12, 1.1, 0, -3, 8, 0xf2f6ff, 4);    // low strip in front
  panel(3, 4, -8, 0, 1, 0xd8e4ff, 2.5);     // cool fill on the left
  panel(16, 0.7, 0, 8, -2, 0xffffff, 6);    // thin overhead line
  return pmrem.fromScene(s, 0.015).texture;
})();

export const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
camera.position.set(0, -0.15, 4.7);
camera.lookAt(0, 0, 0);

const key = new THREE.DirectionalLight(0xfff1e2, 2.3);
key.position.set(-2.2, 2.6, 4.2);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
const fill = new THREE.DirectionalLight(0xcfe0ff, 0.5);
fill.position.set(3, -1, 2);
scene.add(key, fill, new THREE.AmbientLight(0xffffff, 0.12));

// world: placement and tilt on screen. book: the passport's own frame (x right, y up the page, z out of the page)
export const world = new THREE.Group();
export const book = new THREE.Group();
world.rotation.x = -0.58;
world.add(book); scene.add(world);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.ShadowMaterial({ opacity: 0.45 }));   // only under the book: fewer shadow lookups
ground.position.z = -0.0005; ground.receiveShadow = true;
book.add(ground);

export function setSize(w, h) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
