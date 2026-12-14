// Everything that grows or is built around the temple hill: pines with two LODs,
// cherry trees, flowers, Shan houses, stalls, lamps, flags and snow drifts.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW, rng, fbm, hash2 } from './voxel.js';
import { N, HALF, HOUSES, ROADS, FIELD, POND, PLAZA, SHRINE, TEMPLE, stairY, terrainY, isOcc, block, roadDist } from './terrain.js';
import { lampGeo } from './temple.js';

const C = {
  wood: pal('#8a5a34'), woodD: pal('#5f3c22'), woodL: pal('#a97446'),
  bamboo: pal('#cfae6e'), bambooD: pal('#b08f52'),
  roof: pal('#b8402f'), roofD: pal('#962f24'), roofL: pal('#cf5540'),
  wall: pal('#f1e7d3'), wallD: pal('#d9ccb3'), brick: pal('#a9553d'),
  win: pal('#ffc56e', { e: 1, g: GLOW.WINDOW }), gold: pal('#f4b63a', { m: 0.86 }),
  trunk: pal('#5b4030'), white: pal('#fffaf0'), straw: pal('#d9b65c'), strawD: pal('#bd9a45'),
  p1: pal('#2f5d38'), p2: pal('#26502f'), p3: pal('#3c7043'), p4: pal('#1f4329'),
  ch1: pal('#f2a7bf'), ch2: pal('#e88aa9'), ch3: pal('#f9c9d6'),
  b1: pal('#4f8038'), b2: pal('#3f6d30'), b3: pal('#63953f'),
  stem: pal('#4c8a3a'), rk1: pal('#8f8c85'), rk2: pal('#a7a39a'), rk3: pal('#75726d'),
  snow: pal('#f4f9ff'), lampC: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
};
const CLOTH = ['#d94a3a', '#f0b63c', '#3f8fb0', '#5aa35a', '#c2609a', '#f4efe2'].map((c) => pal(c));
const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function instanced(scene, geo, mat, list, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.r || 0);
    const s = o.s || 1;
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(s, o.sy || s, s)));
    if (o.c) m.setColorAt(i, new THREE.Color(o.c));
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}

// ---------------------------------------------------------------- trees
/** k = voxels per unit: 2 for the close-up model, 1 for the distant one */
function pine(k, ht, rad, seed) {
  const R = Math.ceil(rad * k) + 1;
  const v = new Vox(-R, 0, -R, R, Math.ceil(ht * k) + 2, R);
  const r = rng(seed);
  const top = Math.round(ht * k);
  const y0 = Math.round(1.8 * k);
  if (k > 1) v.sq(1, 0, y0 + 2, C.trunk);
  else v.box(0, 0, 0, 0, 2, 0, C.trunk);
  const tier = 2.1 * k;
  for (let y = y0; y <= top; y++) {
    const t = (y - y0) / (top - y0);
    const saw = 1 - ((y - y0) % tier) / tier;
    const w = Math.max(0.75, rad * k * Math.pow(1 - t, 0.82) * (0.66 + 0.42 * saw));
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        const a = Math.atan2(z + 0.5, x + 0.5);
        const lim = w * (0.9 + 0.13 * Math.sin(a * 5 + y * 0.7 + seed));
        if (d > lim) continue;
        if (d > lim - 1 && r() < 0.16) continue;
        const q = r();
        v.set(x, y, z, saw > 0.75 && d > lim - 1.6 ? (q < 0.6 ? C.p3 : C.p1) : q < 0.45 ? C.p1 : q < 0.85 ? C.p2 : C.p4);
      }
  }
  return meshVox(v, 1 / k);
}
function cherry(k, seed) {
  const R = 5 * k;
  const v = new Vox(-R, 0, -R, R, 11 * k, R);
  const r = rng(seed);
  for (let y = 0; y < 6 * k; y++) v.box(-1 + Math.round(Math.sin(y / (2 * k)) * 0.6 * k), y, -1, Math.round(Math.sin(y / (2 * k)) * 0.6 * k), y, 0, C.trunk);
  const blobs = [[0, 8, 0, 3.4], [2.2, 6.6, 1, 2.5], [-2.1, 6.9, -0.8, 2.6], [0.4, 6.4, -2.2, 2.2], [-0.6, 6.2, 2.2, 2.2]];
  for (const [x, y, z, s] of blobs)
    v.ell(x * k, y * k, z * k, s * k, s * 0.72 * k, s * k, (X, Y, Z, a, b, c) => {
      if (a * a + b * b + c * c > 0.72 && r() < 0.22) return v.get(X, Y, Z);
      const q = r();
      return b > 0.2 ? (q < 0.55 ? C.ch3 : C.ch1) : q < 0.6 ? C.ch1 : C.ch2;
    });
  return meshVox(v, 1 / k);
}
function bush(seed) {
  const v = new Vox(-5, 0, -5, 5, 7, 5);
  const r = rng(seed);
  const blob = (x, z, s) => v.ell(x, s * 0.5, z, s, s, s, (X, Y, Z, a, b) => (b > 0.25 ? (r() < 0.6 ? C.b3 : C.b1) : r() < 0.5 ? C.b1 : C.b2));
  blob(0, 0, 3.6);
  blob(2, 1, 2.6);
  blob(-2, -1, 2.8);
  return meshVox(v, 0.45, { bottom: false });
}
function flower(hex) {
  const v = new Vox(-4, 0, -4, 4, 6, 4);
  const p = pal(hex), y = pal('#ffd95e');
  for (const [x, z, h] of [[0, 0, 4], [-3, 1, 3], [2, 2, 3], [1, -3, 2]]) {
    v.box(x, 0, z, x, h - 1, z, C.stem);
    v.box(x - 1, h, z, x + 1, h, z, p);
    v.box(x, h, z - 1, x, h, z + 1, p);
    v.set(x, h + 1, z, y);
  }
  return meshVox(v, 0.26, { bottom: false });
}
function tuft() {
  const v = new Vox(-3, 0, -3, 3, 5, 3);
  for (const [x, z, h] of [[0, 0, 3], [-2, 0, 2], [1, 1, 2], [-1, -2, 2], [2, -1, 1], [0, 2, 1]]) v.box(x, 0, z, x, h, z, h > 2 ? C.b3 : h > 1 ? C.b1 : C.b2);
  return meshVox(v, 0.34, { bottom: false });
}
function boulder(seed) {
  const v = new Vox(-6, 0, -6, 6, 8, 6);
  const r = rng(seed);
  const f = () => [C.rk1, C.rk2, C.rk3][Math.floor(r() * 3)];
  v.ell(0, 1, 0, 4.4, 4, 3.6, f);
  v.ell(2.4, 0.6, 1.6, 2.8, 2.6, 2.8, f);
  return meshVox(v, 0.5, { bottom: false });
}
function drift() {
  const v = new Vox(-7, 0, -7, 7, 4, 7);
  v.ell(0, 0, 0, 6, 2.6, 4.4, C.snow);
  v.ell(2, 0, 2, 4, 1.8, 4, C.snow);
  return meshVox(v, 0.5, { bottom: false });
}

// ---------------------------------------------------------------- houses
function gableRoof(v, hx, hz, y, over, steep) {
  const rows = Math.ceil((hz + over) / steep);
  for (let j = 0; j <= rows; j++) {
    const d = hz + over - j * steep;
    if (d < 0) break;
    const c = j % 3 === 0 ? C.roofD : j % 3 === 1 ? C.roof : C.roofL;
    v.box(-hx - over, y + j, -d, hx + over - 1, y + j, d - 1, c);
    const inner = d - 2;
    if (inner > 0 && j < rows) v.box(-hx - over + 1, y + j, -inner, hx + over - 2, y + j, inner - 1, C.wood);
    for (const x of [-hx - over, hx + over - 1]) v.set(x, y + j, d - 1, C.gold), v.set(x, y + j, -d, C.gold);
  }
  for (const x of [-hx - over, hx + over - 1]) v.box(x, y + rows + 1, 0, x, y + rows + 3, 0, C.gold);
  v.box(-hx - over, y + rows, -1, hx + over - 1, y + rows, 0, C.roofD);
}
function windowPair(v, x, y, z, side) {
  // side 0: faces z, 1: faces x
  for (let j = 0; j < 4; j++)
    for (let a = 0; a < 4; a++) side ? v.set(x, y + j, z + a, a === 1 ? C.woodD : C.win) : v.set(x + a, y + j, z, a === 1 ? C.woodD : C.win);
  for (let a = -1; a < 5; a++)
    for (const j of [-1, 4]) side ? v.set(x, y + j, z + a, C.woodD) : v.set(x + a, y + j, z, C.woodD);
}
function houseStilt() {
  const v = new Vox(-19, 0, -18, 19, 36, 22);
  for (const x of [-12, -4, 4, 11]) for (const z of [-9, 0, 8]) v.box(x, 0, z, x + 1, 5, z + 1, C.woodD);
  v.box(-14, 6, -11, 13, 6, 14, C.woodL);
  for (let x = -14; x < 14; x++) if (x % 3 === 0) v.box(x, 6, -11, x, 6, 14, C.wood);
  v.box(-12, 7, -9, 11, 16, 7, C.bamboo);
  for (let y = 7; y < 17; y++)
    for (let a = -12; a < 12; a++) {
      const weave = ((a >> 1) + (y >> 1)) & 1;
      if (weave) v.set(a, y, 7, C.bambooD), v.set(a, y, -9, C.bambooD);
      if (a >= -9 && a < 8 && weave) v.set(11, y, a, C.bambooD), v.set(-12, y, a, C.bambooD);
    }
  for (const x of [-12, 11]) for (const z of [-9, 7]) v.box(x, 7, z, x, 16, z, C.woodD);
  windowPair(v, -9, 10, 7, 0);
  windowPair(v, 5, 10, 7, 0);
  windowPair(v, 11, 10, -2, 1);
  windowPair(v, -12, 10, -2, 1);
  windowPair(v, -2, 10, -9, 0);
  v.box(-2, 7, 7, 1, 13, 7, C.woodD);
  // veranda rail and steps
  for (let x = -14; x < 14; x++) if (Math.abs(x + 0.5) > 3) v.set(x, 9, 14, C.wood), x % 3 === 0 && v.box(x, 7, 14, x, 8, 14, C.woodD);
  for (const x of [-14, 13]) v.box(x, 7, 14, x, 16, 14, C.woodD);
  for (let j = 0; j < 6; j++) v.box(-3, 0, 15 + j, 2, 5 - j, 15 + j, C.woodL);
  gableRoof(v, 14, 12, 17, 2, 1);
  return v;
}
function houseShan() {
  const v = new Vox(-18, 0, -17, 18, 46, 20);
  v.box(-13, 0, -11, 12, 1, 12, C.wallD);
  v.box(-12, 2, -10, 11, 12, 9, C.wood);
  for (let x = -12; x < 12; x += 2) v.box(x, 2, 9, x, 12, 9, C.woodL), v.box(x, 2, -10, x, 12, -10, C.woodL);
  for (let z = -10; z < 10; z += 2) v.box(11, 2, z, 11, 12, z, C.woodL), v.box(-12, 2, z, -12, 12, z, C.woodL);
  windowPair(v, -9, 6, 9, 0);
  windowPair(v, 5, 6, 9, 0);
  windowPair(v, 11, 6, -2, 1);
  windowPair(v, -12, 6, -2, 1);
  v.box(-2, 2, 9, 1, 8, 9, C.woodD);
  // lower hipped roof
  for (let j = 0; j < 6; j++) v.box(-16 + j, 13 + j, -14 + j, 15 - j, 13 + j, 13 - j, j === 0 ? C.gold : j % 2 ? C.roof : C.roofD);
  v.box(-9, 19, -7, 8, 23, 6, C.woodL);
  for (let x = -8; x < 8; x += 3) v.box(x, 20, 6, x + 1, 22, 6, C.win), v.box(x, 20, -7, x + 1, 22, -7, C.win);
  for (let z = -5; z < 5; z += 3) v.box(8, 20, z, 8, 22, z + 1, C.win), v.box(-9, 20, z, -9, 22, z + 1, C.win);
  gableRoof(v, 8, 6, 24, 3, 1);
  return v;
}
function houseHill() {
  // whitewashed hill-station house with a brick base and chimney
  const v = new Vox(-19, 0, -17, 19, 40, 19);
  v.box(-14, 0, -10, 13, 4, 9, C.brick);
  v.box(-14, 5, -10, 13, 16, 9, C.wall);
  for (let x = -14; x < 14; x += 9) v.box(x, 5, 9, x, 16, 9, C.woodD), v.box(x, 5, -10, x, 16, -10, C.woodD);
  v.box(-14, 11, 9, 13, 11, 9, C.woodD);
  v.box(13, 11, -10, 13, 11, 9, C.woodD);
  v.box(-14, 11, -10, -14, 11, 9, C.woodD);
  windowPair(v, -12, 6, 9, 0);
  windowPair(v, 8, 6, 9, 0);
  windowPair(v, -12, 12, 9, 0);
  windowPair(v, -2, 12, 9, 0);
  windowPair(v, 8, 12, 9, 0);
  windowPair(v, 13, 6, -6, 1);
  windowPair(v, 13, 6, 3, 1);
  windowPair(v, -14, 6, -2, 1);
  windowPair(v, -2, 7, -10, 0);
  v.box(-2, 1, 9, 1, 8, 9, C.woodD);
  v.box(-4, 0, 10, 3, 0, 14, C.wallD);
  v.box(-5, 9, 10, 4, 9, 13, C.roof);
  v.box(-5, 10, 10, 4, 10, 12, C.roofD);
  for (const x of [-5, 4]) v.box(x, 0, 13, x, 8, 13, C.white);
  gableRoof(v, 14, 10, 17, 2, 1);
  v.box(7, 17, -6, 10, 34, -3, C.brick);
  v.box(6, 34, -7, 11, 34, -2, C.wallD);
  return v;
}

// ---------------------------------------------------------------- stalls, poles, flags
function stall(seed) {
  const v = new Vox(-12, 0, -9, 12, 22, 9);
  const r = rng(seed);
  const a = CLOTH[seed % 5], b = CLOTH[5];
  for (const x of [-10, 9]) for (const z of [-6, 5]) v.box(x, 0, z, x, 14, z, C.woodD);
  v.box(-9, 4, -3, 8, 5, 4, C.wood);
  v.box(-9, 0, 4, 8, 3, 4, C.bamboo);
  for (let j = 0; j < 4; j++) for (let x = -11; x < 11; x++) v.box(x, 15 + j, -8 + j * 2, x, 15 + j, 7 - j * 2, (x + 12) >> 1 & 1 ? a : b);
  for (let x = -11; x < 11; x++) v.set(x, 14, 7, (x + 12) >> 1 & 1 ? a : b), x % 2 && v.set(x, 13, 7, (x + 12) >> 1 & 1 ? a : b);
  const bloom = ['#f25f7f', '#ffd23f', '#ffffff', '#f78b3d', '#b07be0'].map((c) => pal(c));
  for (let x = -8; x < 8; x += 3)
    for (let z = -2; z < 4; z += 3) {
      v.box(x, 6, z, x + 1, 6, z + 1, C.stem);
      const c = bloom[Math.floor(r() * 5)];
      v.box(x, 7, z, x + 1, 7 + (r() < 0.4 ? 1 : 0), z + 1, c);
    }
  v.box(-1, 12, 0, 0, 13, 1, C.lampC);
  return meshVox(v, 0.4);
}
function hay() {
  const v = new Vox(-6, 0, -6, 6, 13, 6);
  for (let y = 0; y < 11; y++) v.disc(5.2 * Math.pow(1 - y / 11.5, 0.6), y, y, () => (Math.random() < 0.6 ? C.straw : C.strawD));
  v.box(-1, 10, -1, 0, 12, 0, C.woodD);
  return meshVox(v, 0.5, { bottom: false });
}
function fence() {
  const v = new Vox(-6, 0, -1, 6, 8, 1);
  for (const x of [-6, -2, 2]) v.box(x, 0, 0, x, 6, 0, C.woodL);
  v.box(-6, 2, 0, 5, 2, 0, C.bamboo);
  v.box(-6, 5, 0, 5, 5, 0, C.bamboo);
  return meshVox(v, 0.4, { bottom: false });
}
function pole() {
  const v = new Vox(-2, 0, -2, 2, 34, 2);
  v.sq(2, 0, 1, C.white);
  v.sq(1, 2, 30, C.white);
  v.sq(1, 10, 10, C.gold);
  v.sq(1, 31, 32, C.gold);
  return meshVox(v, 0.3);
}
/** Buddhist flag: blue, yellow, red, white, orange, plus the combined sixth band */
function buddhistFlag() {
  const cols = ['#2a56b8', '#ffd21f', '#d8262c', '#ffffff', '#f58220'].map((c) => pal(c, { s: 0 }));
  const v = new Vox(0, 0, 0, 18, 10, 1);
  for (let x = 0; x < 18; x++) for (let y = 0; y < 10; y++) v.set(x, y, 0, x < 15 ? cols[Math.floor(x / 3)] : cols[4 - Math.floor(y / 2)]);
  return meshVox(v, 0.2);
}
function pennant() {
  const v = new Vox(0, -4, 0, 4, 0, 1);
  v.box(0, -4, 0, 3, -1, 0, pal('#ffffff', { s: 0 }));
  return meshVox(v, 0.24);
}

// ---------------------------------------------------------------- build
export function buildVillage(scene) {
  const r = rng(777);
  const lights = []; // [x, z, radius, strength, r, g, b]
  const warm = [1.0, 0.56, 0.2];

  // houses
  const hg = [houseStilt(), houseShan(), houseHill()].map((v) => meshVox(v, 0.5, { bottom: false }));
  const hl = [[], [], []];
  const chimneys = [];
  for (const [x, z, q, k] of HOUSES) {
    const y = terrainY(x, z);
    hl[k].push({ x, y, z, r: (q * Math.PI) / 2 });
    lights.push([x, z, 15, 0.55, ...warm]);
    if (k === 2) chimneys.push([x + (q === 2 ? -4.2 : 4.2), y + 17.6, z + (q === 2 ? 2.2 : -2.2)]);
  }
  const hm = voxMat(0.5);
  hl.forEach((l, k) => instanced(scene, hg[k], hm, l));

  // stalls
  const stalls = [
    { x: -22, z: 102, r: Math.PI / 2, k: 0 }, { x: -22, z: 113, r: Math.PI / 2, k: 1 },
    { x: 22, z: 114, r: -Math.PI / 2, k: 2 }, { x: 84, z: 12, r: 0.7, k: 3 }, { x: 112, z: 12, r: -0.7, k: 4 },
  ];
  const sm = voxMat(0.4);
  for (const s of stalls) {
    s.y = Math.max(terrainY(s.x - 2, s.z), terrainY(s.x + 2, s.z));
    instanced(scene, stall(s.k), sm, [s]);
    block(s.x, s.z, 6);
    lights.push([s.x, s.z, 11, 0.8, ...warm]);
  }

  // lamps
  const lamps = [];
  for (let k = 0; k < 6; k++) {
    const z = 26.75 + 12 * k;
    for (const x of [-9, 9]) lamps.push({ x, z, y: Math.round(stairY(z) * 2) / 2 + 3.9, s: 0.62 });
  }
  const bal = TEMPLE.hw - 6;
  for (const [a, b] of [[-28, 1], [28, 1], [-10, 1], [10, 1], [-13, -1], [13, -1], [-30, -1], [30, -1]]) lamps.push({ x: a, z: TEMPLE.z + b * bal + (b > 0 ? 1.5 : 0), y: 48, s: 0.9 });
  for (const b of [-31, -13, 13, 31]) for (const a of [-1, 1]) lamps.push({ x: a * bal, z: TEMPLE.z + b, y: 48, s: 0.9 });
  for (const road of ROADS.slice(0, 3)) {
    let acc = 6;
    for (let i = 0; i + 1 < road.pts.length; i++) {
      const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (; acc < L; acc += 15) {
        const t = acc / L, nx = -(bz - az) / L, nz = (bx - ax) / L;
        const x = ax + (bx - ax) * t + nx * (road.w + 1.6), z = az + (bz - az) * t + nz * (road.w + 1.6);
        if (Math.abs(x) > 124 || Math.abs(z) > 124 || roadDist(x, z) < 0.6) continue;
        lamps.push({ x, z, y: terrainY(x, z), s: 0.95 });
      }
      acc -= L;
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = FIELD.x + Math.cos(a) * (FIELD.r - 1.5), z = FIELD.z + Math.sin(a) * (FIELD.r - 1.5);
    lamps.push({ x, z, y: terrainY(x, z), s: 1 });
  }
  for (const [x, z] of [[-15, 100], [15, 100], [-15, 115], [15, 115]]) lamps.push({ x, z, y: PLAZA.h, s: 1.15 });
  instanced(scene, lampGeo(), voxMat(0.3), lamps);
  for (const l of lamps) {
    lights.push([l.x, l.z, 13, 0.75, ...warm]);
    block(l.x, l.z, 1.5);
  }
  lights.push([0, 12, 18, 0.5, ...warm], [0, 104, 16, 0.6, ...warm]);

  // flag poles with the five-coloured flag
  const poles = [];
  for (const z of [40, 64, 88]) for (const x of [-13.5, 13.5]) poles.push({ x, z, y: terrainY(x, z) - 0.5, s: 1.1 });
  for (const [a, b] of [[-46, 22], [46, 22], [-46, -70], [46, -70], [-21, 22.5], [21, 22.5]]) poles.push({ x: a, z: b, y: 48, s: 1.15 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = FIELD.x + Math.cos(a) * (FIELD.r + 1), z = FIELD.z + Math.sin(a) * (FIELD.r + 1);
    poles.push({ x, z, y: terrainY(x, z), s: 0.95 });
  }
  instanced(scene, pole(), voxMat(0.3), poles);
  const yaw = -0.29;
  instanced(scene, buddhistFlag(), voxMat(0.2, ['FLAG'], { side: THREE.DoubleSide }), poles.map((p) => ({ x: p.x + 0.25, y: p.y + 7 * p.s, z: p.z, r: yaw, s: p.s })), { receive: false });

  // strings of pennants from the crown of the tower down to the platform corners
  const fl = [], ropes = [];
  const five = ['#3f6fd0', '#ffd83a', '#e0383c', '#ffffff', '#f58a30'];
  const string = (a, b, sag, n) => {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      if (i && i < n) fl.push({ x: p.x, y: p.y, z: p.z, r: yaw + (i % 2) * 0.2, c: five[i % 5], s: 1.15 });
      if (prev) ropes.push([prev.clone(), p.clone()]);
      prev = p;
    }
  };
  for (const a of [-1, 1]) for (const b of [-1, 1]) string(new THREE.Vector3(a * 3, 118, TEMPLE.z + b * 3), new THREE.Vector3(a * 41, 82, TEMPLE.z + b * 41), 9, 22);
  for (const s of [-1, 1]) {
    string(new THREE.Vector3(s * 13.5, terrainY(s * 13.5, 88) + 10, 88), new THREE.Vector3(s * 11, 30, 104), 2, 9);
    string(new THREE.Vector3(s * 13.5, terrainY(s * 13.5, 64) + 10, 64), new THREE.Vector3(s * 13.5, terrainY(s * 13.5, 88) + 10, 88), 3, 12);
    string(new THREE.Vector3(s * 13.5, terrainY(s * 13.5, 40) + 10, 40), new THREE.Vector3(s * 13.5, terrainY(s * 13.5, 64) + 10, 64), 3, 12);
  }
  for (let i = 0; i < 6; i++) {
    const p = poles[12 + i], q = poles[12 + ((i + 1) % 6)];
    string(new THREE.Vector3(p.x, p.y + 9, p.z), new THREE.Vector3(q.x, q.y + 9, q.z), 2.4, 11);
  }
  instanced(scene, pennant(), voxMat(0.24, ['FLAG'], { side: THREE.DoubleSide }), fl, { receive: false });
  const ropeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshStandardMaterial({ color: '#6b5640' }), ropes.length);
  const dummy = new THREE.Object3D();
  ropes.forEach(([a, b], i) => {
    dummy.position.copy(a).lerp(b, 0.5);
    dummy.scale.set(1, 1, a.distanceTo(b));
    dummy.lookAt(b);
    dummy.updateMatrix();
    ropeMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(ropeMesh);

  // ---- forest
  const kinds = [
    { hi: pine(2, 11, 3.3, 3), lo: pine(1, 11, 3.3, 3), list: [] },
    { hi: pine(2, 14, 3.8, 8), lo: pine(1, 14, 3.8, 8), list: [] },
    { hi: pine(2, 8, 2.7, 5), lo: pine(1, 8, 2.7, 5), list: [] },
    { hi: cherry(2, 11), lo: cherry(1, 11), list: [] },
  ];
  const trees = [];
  const step = 5.3;
  for (let gz = -HALF + 4; gz < HALF - 3; gz += step)
    for (let gx = -HALF + 4; gx < HALF - 3; gx += step) {
      const x = gx + (r() - 0.5) * 4.2, z = gz + (r() - 0.5) * 4.2;
      if (Math.abs(x) > HALF - 3.5 || Math.abs(z) > HALF - 3.5) continue;
      let free = true;
      for (const [a, b] of [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) if (isOcc(x + a, z + b)) free = false;
      if (!free) continue;
      const y = terrainY(x, z);
      const steep = Math.abs(terrainY(x + 2, z) - terrainY(x - 2, z)) + Math.abs(terrainY(x, z + 2) - terrainY(x, z - 2));
      if (steep > 15) continue;
      const dens = fbm(x / 27, z / 27, 123, 3);
      const crag = Math.hypot(x - SHRINE.x, z - SHRINE.z) < 40;
      const hill = crag ? 0.3 : y > 17 ? 1 : 0.42;
      if (r() > hill * (0.45 + dens)) continue;
      const village = z > 60 || y < 15;
      const cherryTree = village ? r() < 0.3 : r() < 0.045;
      if (cherryTree && [[4.4, 0], [-4.4, 0], [0, 4.4], [0, -4.4], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => isOcc(x + a, z + b))) continue;
      const k = cherryTree ? 3 : r() < 0.45 ? 0 : r() < 0.6 ? 1 : 2;
      const shade = 0.86 + r() * 0.26;
      const t = { x, z, y: y - 0.4, r: Math.floor(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.3, s: 0.78 + r() * 0.42, c: new THREE.Color(shade, shade, shade * (0.92 + r() * 0.12)), k };
      kinds[k].list.push(t);
      trees.push(t);
      block(x, z, cherryTree ? 4.2 : 1.9);
    }
  const swayHi = voxMat(0.5, ['SWAY']);
  const swayLo = voxMat(1, ['SWAY']);
  const lod = [];
  const CH = 4;
  kinds.forEach((kd) => {
    const cells = Array.from({ length: CH * CH }, () => []);
    for (const t of kd.list) cells[Math.min(CH - 1, Math.floor(((t.x + HALF) / N) * CH)) + CH * Math.min(CH - 1, Math.floor(((t.z + HALF) / N) * CH))].push(t);
    for (const l of cells) {
      if (!l.length) continue;
      const hi = instanced(scene, kd.hi, swayHi, l);
      const lo = instanced(scene, kd.lo, swayLo, l);
      hi.visible = false;
      lod.push({ hi, lo });
    }
  });

  // ---- ground cover
  const open = (tries, fn) => {
    for (let i = 0; i < tries; i++) {
      const x = (r() - 0.5) * 252, z = (r() - 0.5) * 252;
      if (isOcc(x, z)) continue;
      fn(x, z, terrainY(x, z));
    }
  };
  const flowers = ['#f7f2ff', '#ffb02e', '#e8548a', '#9a76dd', '#ff6f4a'].map((c) => ({ g: flower(c), l: [] }));
  open(2600, (x, z, y) => {
    const n = fbm(x / 12, z / 12, 301, 2);
    if (n > 0.52) flowers[Math.floor(fbm(x / 30, z / 30, 302, 2) * 9) % 5].l.push({ x, y, z, r: r() * 6.3, s: 0.9 + r() * 0.7 });
  });
  const fm = voxMat(0.26);
  flowers.forEach((f) => instanced(scene, f.g, fm, f.l, { cast: false }));
  const tl = [];
  open(2600, (x, z, y) => tl.push({ x, y, z, r: r() * 6.3, s: 0.8 + r() * 0.8 }));
  for (let i = 0; i < 50; i++) {
    const a = r() * 6.28;
    const x = POND.x + Math.cos(a) * POND.rx * 1.06, z = POND.z + Math.sin(a) * POND.rz * 1.06;
    if (Math.abs(x) < 126 && Math.abs(z) < 126) tl.push({ x, y: terrainY(x, z), z, r: a, s: 1.8 });
  }
  const tufts = instanced(scene, tuft(), voxMat(0.34), tl, { cast: false });
  const bl = [];
  open(420, (x, z, y) => bl.push({ x, y: y - 0.2, z, r: r() * 6.3, s: 0.7 + r() * 0.7 }));
  for (let z = 32; z < 98; z += 5.5) for (const x of [-11.8, 11.8]) bl.push({ x, z: z + r(), y: terrainY(x, z) - 0.2, r: r() * 6, s: 0.75 + r() * 0.2 });
  instanced(scene, bush(4), voxMat(0.45), bl);
  const rl = [];
  open(300, (x, z, y) => (y > 26 || hash2(x, z, 9) < 0.3) && rl.push({ x, y: y - 0.4, z, r: r() * 6.3, s: 0.5 + r() * 0.8 }));
  instanced(scene, boulder(6), voxMat(0.5), rl);
  const dl = [];
  open(1100, (x, z, y) => dl.push({ x, y: y - 0.15, z, r: r() * 6.3, s: 0.6 + r() * 0.9 }));
  const dm = instanced(scene, drift(), voxMat(0.5, ['MOUND']), dl, { cast: false });

  // fences, hay, lotus
  const fe = [];
  for (const [hx, hz, q] of HOUSES) {
    for (let i = -1; i <= 1; i++)
      for (const s of [0, 1]) {
        const a = (q * Math.PI) / 2 + (s ? Math.PI / 2 : 0);
        const ox = s ? -10.6 : i * 4.8, oz = s ? i * 4.8 : -10.6;
        const x = hx + ox, z = hz + oz;
        if (Math.abs(x) > 126 || Math.abs(z) > 126 || roadDist(x, z) < 1) continue;
        fe.push({ x, z, y: terrainY(x, z), r: s ? Math.PI / 2 : 0, a });
      }
  }
  instanced(scene, fence(), voxMat(0.4), fe);
  instanced(scene, hay(), voxMat(0.5), [[30, 86], [80, 80], [-50, 106], [104, 93]].filter(([x, z]) => roadDist(x, z) > 2).map(([x, z]) => ({ x, z, y: terrainY(x, z), s: 1 })));
  const lv = new Vox(-5, 0, -5, 5, 4, 5);
  lv.disc(4.4, 0, 0, pal('#4f9a5d'));
  lv.box(-5, 0, -1, -1, 0, 0, 0);
  lv.disc(1.7, 1, 1, pal('#f29ab8'));
  lv.disc(0.8, 2, 2, pal('#ffe08a'));
  const ll = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, d = 0.35 + r() * 0.5;
    ll.push({ x: POND.x + Math.cos(a) * POND.rx * d, z: POND.z + Math.sin(a) * POND.rz * d, y: POND.h + 0.38, r: r() * 6, s: 0.6 + r() * 0.6 });
  }
  instanced(scene, meshVox(lv, 0.35), voxMat(0.35), ll);

  return { lights, lod, trees, chimneys, stalls, drifts: dm, tufts, tuftCount: tl.length, lampCount: lamps.length };
}
