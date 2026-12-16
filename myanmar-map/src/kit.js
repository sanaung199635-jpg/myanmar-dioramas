// Small modelling kit for the landmark models: shared materials and shape helpers.
// Models are built in "model units" (about one unit = 100 m in miniature mode) and placed
// on the map by cities.js.
import * as THREE from 'three';
import { snowy } from './shared.js';

const std = (o) => snowy(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o }));

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// windows: lit at night through the emissive map
const winTex = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const on = Math.random() < 0.7;
      x.fillStyle = on ? ['#ffd79a', '#ffe9c4', '#ffc070'][(i + j) % 3] : '#151515';
      x.fillRect(i * 16 + 4, j * 16 + 5, 8, 8);
    }
});
const facade = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#ddd5c6';
  x.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      x.fillStyle = '#5b6470';
      x.fillRect(i * 16 + 4, j * 16 + 5, 8, 8);
    }
});
const stripes = canvasTex(64, 8, (x, w) => {
  const cs = ['#e2483d', '#f3c13a', '#2f8fd8', '#f7f2e6', '#3fae6a', '#e2483d', '#8d4fc4', '#f3c13a'];
  cs.forEach((c, i) => {
    x.fillStyle = c;
    x.fillRect((i * w) / cs.length, 0, w / cs.length + 1, 8);
  });
});
const manau = canvasTex(32, 128, (x, w, h) => {
  x.fillStyle = '#f2ead8';
  x.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) {
    x.fillStyle = ['#c0262d', '#1b1b1b', '#d9a425', '#2f7d4a'][(y / 16) % 4];
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(w / 2, y + 10);
    x.lineTo(w, y);
    x.lineTo(w, y + 4);
    x.lineTo(w / 2, y + 14);
    x.lineTo(0, y + 4);
    x.fill();
  }
});

export const M = {
  gold: std({ color: '#e3b04b', metalness: 0.95, roughness: 0.24, emissive: '#ffb347', emissiveIntensity: 0 }),
  goldDark: std({ color: '#b8862e', metalness: 0.9, roughness: 0.35, emissive: '#ff9a30', emissiveIntensity: 0 }),
  white: std({ color: '#f4f1ea', roughness: 0.55 }),
  marble: std({ color: '#f7f5f0', roughness: 0.35, emissive: '#fff3dd', emissiveIntensity: 0 }),
  brick: std({ color: '#a4553a', roughness: 0.9 }),
  brickOld: std({ color: '#9b5b3e', roughness: 0.95 }),
  roofRed: std({ color: '#9e2f25', roughness: 0.7 }),
  roofDark: std({ color: '#3d2a24', roughness: 0.75 }),
  roofTin: std({ color: '#7d8a8f', roughness: 0.5, metalness: 0.4 }),
  wood: std({ color: '#6b4a31', roughness: 0.85 }),
  woodLight: std({ color: '#a77b4f', roughness: 0.8 }),
  stone: std({ color: '#c9c1b2', roughness: 0.85 }),
  paving: std({ color: '#d8cfbd', roughness: 0.9 }),
  grass: std({ color: '#5f8a3a', roughness: 1 }),
  soil: std({ color: '#7b5c3e', roughness: 1 }),
  leaf: std({ color: '#3f6f34', roughness: 0.9 }),
  leaf2: std({ color: '#5c8c3c', roughness: 0.9 }),
  pine: std({ color: '#2f5236', roughness: 0.9 }),
  palm: std({ color: '#4f8a3a', roughness: 0.85 }),
  trunk: std({ color: '#5a4030', roughness: 0.9 }),
  water: new THREE.MeshStandardMaterial({ color: '#2f7f8a', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
  moat: new THREE.MeshStandardMaterial({ color: '#2e7a68', roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide }),
  building: std({ color: '#e6dfd2', roughness: 0.8, map: facade, emissiveMap: winTex, emissive: '#ffffff', emissiveIntensity: 0 }),
  building2: std({ color: '#cdd6d8', roughness: 0.7, map: facade, emissiveMap: winTex, emissive: '#ffffff', emissiveIntensity: 0 }),
  glass: std({ color: '#6f8a99', roughness: 0.15, metalness: 0.6, emissiveMap: winTex, emissive: '#ffffff', emissiveIntensity: 0 }),
  balloon: new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6, emissive: '#ffb060', emissiveMap: stripes, emissiveIntensity: 0 }),
  manau: std({ map: manau, roughness: 0.7 }),
  red: std({ color: '#c0392b', roughness: 0.6 }),
  blue: std({ color: '#2f6fa8', roughness: 0.6 }),
  yellow: std({ color: '#e8b83a', roughness: 0.6 }),
  green: std({ color: '#2f8a5a', roughness: 0.6 }),
  orange: std({ color: '#d9762b', roughness: 0.7 }),
  jade: std({ color: '#43b99b', roughness: 0.35, metalness: 0.1 }),
  hull: std({ color: '#f1ebe0', roughness: 0.6 }),
  hullDark: std({ color: '#3a4a5a', roughness: 0.6 }),
  lamp: new THREE.MeshBasicMaterial({ color: '#ffd58a' }),
  coral: new THREE.MeshStandardMaterial({ color: '#ff7f6e', roughness: 0.7 }),
  coral2: new THREE.MeshStandardMaterial({ color: '#f3c45a', roughness: 0.7 }),
  coral3: new THREE.MeshStandardMaterial({ color: '#b05fc8', roughness: 0.7 }),
  turtle: new THREE.MeshStandardMaterial({ color: '#5f7a3d', roughness: 0.6 }),
  dolphin: new THREE.MeshStandardMaterial({ color: '#7d8fa3', roughness: 0.35 }),
  sand: std({ color: '#e5d3a4', roughness: 1 }),
  heart: new THREE.MeshBasicMaterial({ color: '#ff7a9a', side: THREE.DoubleSide }),
};
/** materials that glow at night: [material, max intensity] */
export const GLOW = [[M.gold, 0.55], [M.goldDark, 0.35], [M.marble, 0.25], [M.building, 1.2], [M.building2, 1.2], [M.glass, 1.4], [M.balloon, 0.9]];

const geoCache = new Map();
const cached = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};

export function mesh(geom, mat, x = 0, y = 0, z = 0, ry = 0) {
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) => mesh(cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)), mat, x, y, z, ry);
export const cyl = (rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 24) => mesh(cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0)), mat, x, y, z);
export const sphere = (r, mat, x = 0, y = 0, z = 0) => mesh(cached(`s${r}`, () => new THREE.SphereGeometry(r, 24, 16)), mat, x, y, z);
export const lathe = (pts, mat, seg = 32) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);

/** Burmese bell stupa, height h */
export function stupa(h, mat = M.gold, seg = 32) {
  const P = [[0.5, 0], [0.5, 0.06], [0.44, 0.06], [0.44, 0.12], [0.38, 0.12], [0.38, 0.18], [0.33, 0.2], [0.35, 0.27], [0.33, 0.36], [0.27, 0.45],
    [0.2, 0.5], [0.16, 0.53], [0.17, 0.56], [0.13, 0.58], [0.14, 0.61], [0.1, 0.63], [0.1, 0.66], [0.075, 0.72], [0.05, 0.8], [0.03, 0.88], [0.012, 0.96], [0, 1]];
  const g = cached(`stupa${seg}`, () => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), seg));
  const m = mesh(g, mat);
  m.scale.setScalar(h);
  return m;
}
/** square terraced base with a stupa on top (the Bagan / Taunggyi kind) */
export function terraceStupa(h, base = M.white, top = M.gold) {
  const g = new THREE.Group();
  const s = h * 0.62;
  for (let i = 0; i < 3; i++) g.add(box(s * (1 - i * 0.22), h * 0.08, s * (1 - i * 0.22), base, 0, i * h * 0.08));
  const t = stupa(h * 0.78, top);
  t.position.y = h * 0.24;
  g.add(t);
  return g;
}
/** Myanmar tiered roof (pyatthat): `n` shrinking tiers ending in a gold finial */
export function pyatthat(n, w, h, roof = M.roofRed, gold = M.gold) {
  const g = new THREE.Group();
  const tier = cached('tier', () => new THREE.CylinderGeometry(0.15, 0.72, 0.42, 4, 1).rotateY(Math.PI / 4).translate(0, 0.21, 0));
  let y = 0;
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * 0.75;
    const m = mesh(tier, roof);
    m.scale.set(w * k, h, w * k);
    m.position.y = y;
    g.add(m);
    y += h * 0.34;
  }
  const f = stupa(h * 1.6, gold, 12);
  f.position.y = y;
  g.add(f);
  return g;
}

const leafGeo = new THREE.IcosahedronGeometry(1, 1);
const pineGeo = new THREE.ConeGeometry(0.7, 2.2, 7).translate(0, 1.4, 0);
const trunkGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.8, 5).translate(0, 0.4, 0);
const palmGeo = (() => {
  // a crown of drooping fronds
  const g = new THREE.ConeGeometry(0.9, 0.5, 7, 1, true).translate(0, 1.9, 0);
  return g;
})();
/** a scatter of instanced trees: kind 'broad' | 'pine' | 'palm' */
export function trees(points, kind = 'broad', scale = 1) {
  const n = points.length;
  const g = new THREE.Group();
  const crown = new THREE.InstancedMesh(kind === 'pine' ? pineGeo : kind === 'palm' ? palmGeo : leafGeo, kind === 'pine' ? M.pine : kind === 'palm' ? M.palm : M.leaf, n);
  const trunk = new THREE.InstancedMesh(kind === 'palm' ? new THREE.CylinderGeometry(0.06, 0.1, 1.9, 5).translate(0, 0.95, 0) : trunkGeo, M.trunk, n);
  const o = new THREE.Object3D();
  points.forEach(([x, y, z], i) => {
    const s = scale * (0.7 + Math.random() * 0.6);
    o.position.set(x, y, z);
    o.rotation.set(0, Math.random() * 6.28, 0);
    o.scale.setScalar(s);
    o.updateMatrix();
    trunk.setMatrixAt(i, o.matrix);
    if (kind === 'broad') {
      o.position.y = y + 1.1 * s;
      o.scale.set(s * 0.85, s * 0.75, s * 0.85);
      o.updateMatrix();
    }
    crown.setMatrixAt(i, o.matrix);
    crown.setColorAt(i, new THREE.Color().setHSL(0.27 + Math.random() * 0.06, 0.45, 0.32 + Math.random() * 0.12));
  });
  crown.castShadow = trunk.castShadow = true;
  crown.receiveShadow = true;
  g.add(crown, trunk);
  return g;
}

/** instanced boxes with windows: a town quarter */
export function blocks(list, mat = M.building) {
  const im = new THREE.InstancedMesh(cached('unitbox', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), mat, list.length);
  const o = new THREE.Object3D();
  list.forEach(([x, z, w, h, d, ry = 0], i) => {
    o.position.set(x, 0, z);
    o.rotation.set(0, ry, 0);
    o.scale.set(w, h, d);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, new THREE.Color().setHSL(0.08 + Math.random() * 0.06, 0.25 + Math.random() * 0.2, 0.72 + Math.random() * 0.18));
  });
  im.castShadow = im.receiveShadow = true;
  return im;
}

/** a boat: hull + cabin, length l, along +x */
export function boat(l = 2, hullMat = M.hull, cabin = M.wood) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-l / 2, 0);
  s.lineTo(l * 0.32, 0);
  s.quadraticCurveTo(l / 2, 0, l / 2 + l * 0.08, l * 0.13);
  s.lineTo(-l / 2, l * 0.13);
  s.closePath();
  const hull = mesh(new THREE.ExtrudeGeometry(s, { depth: l * 0.28, bevelEnabled: false }).translate(0, 0, -l * 0.14), hullMat);
  g.add(hull, box(l * 0.32, l * 0.12, l * 0.2, cabin, -l * 0.08, l * 0.13));
  return g;
}

/** a little person: capsule body + head, coloured robe */
const personGeo = new THREE.CapsuleGeometry(0.12, 0.34, 3, 8).translate(0, 0.29, 0);
const headGeo = new THREE.SphereGeometry(0.1, 10, 8).translate(0, 0.66, 0);
export function crowd(n, color) {
  const body = new THREE.InstancedMesh(personGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), n);
  const head = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.7 }), n);
  const g = new THREE.Group();
  g.add(body, head);
  g.userData.set = (i, x, y, z, s = 1) => {
    const o = crowd.o;
    o.position.set(x, y, z);
    o.scale.setScalar(s);
    o.updateMatrix();
    body.setMatrixAt(i, o.matrix);
    head.setMatrixAt(i, o.matrix);
  };
  g.userData.done = () => {
    body.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
  };
  return g;
}
crowd.o = new THREE.Object3D();

export function balloon(r = 1.2) {
  const g = new THREE.Group();
  const env = mesh(cached('balloon', () => new THREE.SphereGeometry(1, 20, 14).scale(1, 1.18, 1)), M.balloon);
  env.scale.setScalar(r);
  env.position.y = r * 1.4;
  g.add(env, box(r * 0.3, r * 0.25, r * 0.3, M.woodLight, 0, 0));
  return g;
}

export { canvasTex };
