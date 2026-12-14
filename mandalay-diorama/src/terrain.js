// The 320 x 320 voxel slab: a flat royal city inside a square moat, the country road and
// village around it, Mandalay Hill in the far corner, and the cut-away strata in a gilt frame.
// 1 unit = 1 terrain voxel. The palace stands at 0,0; the front gate faces +z.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, noise2, hash2, G, WORLD, LO } from './voxel.js';

// ---------------------------------------------------------------- layout
export const N = WORLD;
export { LO };
export const HI = LO + N;
export const MID = LO + N / 2;
export const G0 = 12; // ground level of the city
export const WATER = 7.5;
export const WALL = 82; // centre line of the brick wall
export const WT = 3; // half its thickness
export const M0 = 88, M1 = 114; // the moat, as distances from the centre
export const LANE = 101; // where boats row
export const GATES = [-46, 0, 46]; // three gates on every side
export const BRIDGE = { half: 8, a: 85.5, b: 116.5, rise: 6.5 };
export const GARDEN = { x: 48, z: 46, r: 16.5 };
export const BELL = { x: -48, z: 46 };
export const TOWER = { x: 52, z: 12 };
export const POND = { r: 6.5, y: G0 - 0.9 };
export const PEAK = { x: -157, z: -157, h: 61 };
export const KNOLLS = [[-160, -112, 4.5], [-110, -160, 4.5], [-146, -141, 4]];
/** the covered stairway up the hill */
export const STAIR = [[-134, -99], [-145, -110], [-152, -121], [-143, -131], [-146, -141], [-153, -149]];
export const HOUSES = [
  // x, z, quarter turns, variant
  [-30, 141, 2, 0], [-52, 141, 2, 1], [-76, 141, 2, 0], [-120, 141, 2, 1], [-146, 141, 2, 0],
  [64, 141, 2, 1], [112, 141, 2, 0], [140, 139, 2, 1],
  [141, 110, 3, 0], [141, 58, 3, 1], [141, -34, 3, 0], [141, -58, 3, 1], [141, -84, 3, 0], [141, -112, 3, 1],
  [-142, 112, 1, 0], [-143, 84, 1, 1], [-142, 56, 1, 0], [-143, 28, 1, 1], [-142, -24, 1, 0],
  [22, -143, 0, 1], [50, -142, 0, 0], [80, -143, 0, 1], [112, -142, 0, 0], [-30, -142, 0, 0],
];
export const TEA = [40, 140.5, 2];
export const ZAYAT = [[89, 140, 2], [140, 33, 3]];

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const sq = (x, z) => Math.max(Math.abs(x), Math.abs(z));
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));

/** height of a bridge deck at distance r from the palace */
export const deck = (r) => {
  const t = clamp(0, 1, (r - BRIDGE.a) / (BRIDGE.b - BRIDGE.a));
  return G0 + BRIDGE.rise * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
};
export const onBridge = (x, z) => Math.min(Math.abs(x), Math.abs(z)) < BRIDGE.half && sq(x, z) > BRIDGE.a && sq(x, z) < BRIDGE.b;
export const inMoat = (x, z) => {
  const r = sq(x, z);
  return r > M0 && r < M1;
};

function segDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(0, 1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz));
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}
/** signed distance to the nearest dirt road outside the moat (negative = on it) */
export function roadDist(x, z) {
  const r = sq(x, z), a = Math.min(Math.abs(x), Math.abs(z));
  let d = Math.abs(r - 125.9) - 4.6;
  if (r > 125 && !(x < -125 && z < -125)) d = Math.min(d, a - 3.6);
  return d;
}

function rawHeight(x, z) {
  const r = sq(x, z);
  if (r < M0) return G0;
  if (r < M1) {
    // stone steps down to the water beside every bridge, and beside the side gates
    const a = Math.min(Math.abs(x), Math.abs(z));
    if (r > M1 - 6 && a > 13 && a < 20) return G0 - Math.ceil(M1 - r);
    const e = Math.min(r - M0, M1 - r);
    return WATER - 1.2 - 2.9 * smooth(0, 8, e) + (fbm(x / 7, z / 7, 12, 2) - 0.5) * 1.6;
  }
  let h = G0;
  const out = smooth(131, 139, r);
  h += out * ((fbm(x / 26, z / 26, 3, 3) - 0.42) * 6);
  // Mandalay Hill leans into the far corner
  const e = Math.max(-x, -z) - 131, l = Math.abs(x - z);
  if (e > 0) {
    const ridge = Math.exp(-((l / 56) ** 2)) * 0.97 + Math.exp(-(((l - 50) / 17) ** 2)) * 0.16;
    h += 52 * smooth(0, 31, e) * ridge * (0.84 + 0.34 * fbm(x / 12, z / 12, 21, 3));
  }
  const c = Math.hypot(x - PEAK.x, z - PEAK.z);
  if (c < 17) h = PEAK.h + (Math.min(h, PEAK.h) - PEAK.h) * smooth(9.5, 17, c);
  return h;
}

export const H = new Int16Array(N * N);
export const D = new Float32Array(N * N); // what feet and wheels touch: ground, or a bridge deck
export const occ = new Uint8Array(N * N); // 1: keep plants out, 2: road
export const solid = new Uint8Array(N * N); // 1: walls for the walking camera
const at = (x, z) => clamp(0, N - 1, Math.floor(x - LO)) + N * clamp(0, N - 1, Math.floor(z - LO));
const inside = (x, z) => x >= LO && z >= LO && x < HI && z < HI;
export const isOcc = (x, z) => (inside(x, z) ? occ[at(x, z)] : 1);
export const isSolid = (x, z) => x < LO + 2 || z < LO + 2 || x > HI - 2 || z > HI - 2 || solid[at(x, z)];
export function block(x, z, r, v = 1) {
  for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.5 && inside(x + i, z + j)) occ[at(x + i, z + j)] = v;
}
export function blockBox(x0, z0, x1, z1, v = 1) {
  for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, z)) occ[at(x + 0.5, z + 0.5)] = v;
}
export function solidBox(x0, z0, x1, z1, v = 1) {
  for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, z)) solid[at(x + 0.5, z + 0.5)] = v;
}
export const terrainY = (x, z) => H[at(x, z)];
export const groundY = (x, z) => (onBridge(x, z) ? deck(sq(x, z)) + 0.1 : D[at(x, z)]);
/** raise the walking surface, for platforms and stairs; fn(x, z) -> y */
export function floorBox(x0, z0, x1, z1, fn) {
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) D[at(x + 0.5, z + 0.5)] = typeof fn === 'function' ? fn(x + 0.5, z + 0.5) : fn;
}

export function buildTerrain(scene) {
  const f = new Float32Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) f[i + k * N] = rawHeight(i + LO + 0.5, k + LO + 0.5);
  const level = (x0, z0, hw, hd, ease = 4) => {
    const h = Math.round(f[at(x0, z0)]);
    for (let j = -hd - ease; j <= hd + ease; j++) for (let i = -hw - ease; i <= hw + ease; i++) {
      const x = x0 + i, z = z0 + j;
      if (!inside(x, z) || sq(x, z) < 131.5) continue;
      const n = at(x, z);
      f[n] = h + (f[n] - h) * smooth(0, ease, Math.max(Math.abs(i) - hw, Math.abs(j) - hd));
    }
  };
  for (const [x, z, q] of HOUSES) q % 2 ? level(x, z, 6, 8) : level(x, z, 8, 6), blockBox(x - 9, z - 9, x + 9, z + 9);
  for (const [x, z, q] of [TEA, ...ZAYAT]) q % 2 ? level(x, z, 6, 8) : level(x, z, 8, 6), blockBox(x - 10, z - 8, x + 10, z + 8);
  for (const [x, z, r] of KNOLLS) level(x, z, r - 1, r - 1, 5), block(x, z, r + 1);
  // a ledge for the stairway
  for (let i = 0; i + 1 < STAIR.length; i++) {
    const a = STAIR[i], b = STAIR[i + 1], ha = f[at(...a)], hb = f[at(...b)];
    for (let z = Math.min(a[1], b[1]) - 5; z <= Math.max(a[1], b[1]) + 5; z++) for (let x = Math.min(a[0], b[0]) - 5; x <= Math.max(a[0], b[0]) + 5; x++) {
      const [d, t] = segDist(x, z, a, b);
      if (d > 4.5 || !inside(x, z)) continue;
      const n = at(x, z);
      f[n] += (ha + (hb - ha) * t - f[n]) * (1 - smooth(1.8, 4.5, d));
      if (d < 2.6) occ[n] = 1;
    }
  }
  for (let n = 0; n < f.length; n++) D[n] = H[n] = Math.round(f[n]);

  const rd = new Float32Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N, r = sq(x, z), a = Math.min(Math.abs(x), Math.abs(z));
    rd[n] = r > M1 ? roadDist(x, z) : 99;
    if (r > WALL - WT - 1 && r < M1 + 5) occ[n] = 1;
    if (r > M0 - 0.5 && r < M1 && !onBridge(x, z)) solid[n] = 1;
    if (Math.abs(r - WALL) < WT + 0.2 && a > 6) solid[n] = 1; // gate openings are checked while walking
    if (rd[n] < 1) occ[n] = 2;
    if (Math.hypot(x - PEAK.x, z - PEAK.z) < 11) occ[n] = 1;
    if (r < WALL && (r > 63 || (Math.abs(x) < 27 && z > 40))) occ[n] = 1;
  }

  // ---- colours
  const P = (...a) => a.map((c) => pal(c));
  const grass = P('#6f9a45', '#648e3f', '#7ca64e', '#587f38');
  const lawn = P('#78a84c', '#6f9f47');
  const dry = P('#a3a755', '#95994a');
  const earth = P('#b98a5c', '#ac7d51', '#c59768');
  const road = P('#cfa877', '#c59c6b', '#d8b384');
  const rut = P('#b08557', '#a97e50');
  const pave = P('#d9cfbd', '#cbc0ad', '#e3dac9', '#bfb3a0');
  const ivory = P('#efe4cd', '#e4d7bd');
  const brickP = P('#b4664a', '#a85a40', '#be7254');
  const stone = P('#b9b3a6', '#a7a194', '#c6c0b2');
  const stoneD = P('#8f8a7d', '#7f7a6e');
  const bed = P('#4d6a4c', '#57754f', '#445f48', '#6a7f58');
  const rock = P('#8d8878', '#7d7869', '#9d9787');
  const forest = P('#47713a', '#3f6633', '#527d40');
  const s1 = P('#7a9a4a', '#6b8b40', '#86a553'); // living turf
  const s2 = P('#8f4a34', '#7f3f2d', '#9d5840', '#89452f'); // red-brown soil
  const s3 = P('#857f78', '#75706a', '#948e86', '#68635e'); // grey rock
  const s4 = P('#3f353a', '#352c31', '#4b4046'); // dark foundation
  const pot = pal('#c97f52'), vein = pal('#dfb862', { m: 0.7 });
  const gold = pal('#d9a441', { m: 0.8 });
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

  const Y0 = -28;
  const v = new Vox(LO, Y0, LO, HI, 80, HI);
  const step = v.nx * v.nz;
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const n = i + k * N, x = i + LO, z = k + LO, X = x + 0.5, Z = z + 0.5;
    const r = sq(X, Z), a = Math.min(Math.abs(X), Math.abs(Z));
    const q = hash2(i, k, 5), q2 = hash2(i >> 1, k >> 1, 6);
    const patch = fbm(x / 22, z / 22, 41, 3);
    let h = H[n], c;
    if (r < WALL) {
      // ---- the royal city
      const gx = Math.abs(X - GARDEN.x), gz = Math.abs(Z - GARDEN.z), gr = Math.max(gx, gz), gd = Math.hypot(X - GARDEN.x, Z - GARDEN.z);
      const bd = Math.max(Math.abs(X - BELL.x), Math.abs(Z - BELL.z));
      const td = Math.hypot(X - TOWER.x, Z - TOWER.z);
      c = pick(lawn, q2);
      if (patch > 0.62) c = pick(grass, q2);
      if (r > 63.5 && r < 77) c = r > 76.2 || r < 64.2 ? stone[0] : Math.abs(Math.abs(r - 70) - 3) < 0.6 && q < 0.5 ? pick(rut, q) : pick(road, q2); // inner road
      if (a < 8 && r > 62) c = a > 7 ? stoneD[0] : pave[((x >> 1) + (z >> 1)) & 1]; // avenues to the gates
      if (Math.abs(X) < 26.5 && Z > 42 && Z < 64.5) {
        // the great stone courtyard
        const ex = Math.abs(X), medal = Math.hypot(X, Z - 54);
        c = pave[((Math.floor(x / 3) + Math.floor(z / 3)) & 1) * 2 + (q2 < 0.22 ? 1 : 0)];
        if (ex > 25.5 || Z < 43 || Z > 63.5) c = stoneD[0];
        if (Math.abs(ex - 17) < 0.6) c = brickP[q2 < 0.5 ? 0 : 1];
        if (medal < 6.2) c = medal > 5.2 ? brickP[1] : medal > 4 ? ivory[0] : Math.abs(Math.sin(Math.atan2(Z - 54, X) * 4)) > 0.62 ? gold : brickP[0];
      }
      if (Math.abs(X) < 41 && Z > -55 && Z < 43 && !(Math.abs(X) < 26.5 && Z > 42)) c = r && Math.abs(X) > 39 || Z < -54 ? stoneD[0] : pave[((x >> 1) + (z >> 1)) & 1]; // apron of the palace platform
      if (gr < GARDEN.r) {
        c = pick(lawn, q2);
        if (gr > GARDEN.r - 1) c = stone[2];
        if (Math.min(gx, gz) < 1.5 || Math.abs(gd - 9) < 1.2) c = pave[(x + z) & 1];
        if (gd < POND.r + 1.2) c = ivory[(x + z) & 1];
        if (gd < POND.r) (c = pick(bed, q2)), (h = H[n] = G0 - 3);
        if (gd < POND.r + 1) solid[n] = 1;
        occ[n] = 1;
      }
      if (bd < 12) c = bd > 11 ? stoneD[0] : bd < 8 ? pave[((x >> 1) + (z >> 1)) & 1] : pick(lawn, q2);
      if (td < 11) c = td > 10 ? stoneD[0] : pave[(Math.floor(td / 2) + (q2 < 0.3 ? 1 : 0)) % 3];
      // paths joining the parts
      if (Math.abs(Z - 12) < 2 && Math.abs(X) > 40 && Math.abs(X) < 64) c = pave[(x + z) & 1];
      if (Math.abs(Math.abs(X) - 48) < 2 && Z > -60 && Z < 64 && gr > GARDEN.r && bd > 12 && td > 11) c = pave[(x + z) & 1];
    } else if (r < M0) c = r > M0 - 1.2 ? pick(stoneD, q2) : pick(grass, q2);
    else if (r < M1) {
      const steps = r > M1 - 6 && a > 13 && a < 20;
      c = steps ? ivory[Math.floor(M1 - r) & 1] : pick(bed, q2);
      if (!steps && Math.min(r - M0, M1 - r) < 1.6 && q < 0.75) (c = pick(q < 0.4 ? stone : stoneD, q2)), (h = H[n] = Math.round(WATER - 0.6 + q * 1.3)); // bank boulders
    } else if (r < 115.2) c = pick(stone, q);
    else if (r < 119.4) c = pave[((x >> 1) + (z >> 1)) & 1 ? 1 : 3]; // promenade
    else if (rd[n] < 0) c = Math.abs(Math.abs(r - 125.9) - 2.3) < 0.7 && q < 0.6 ? pick(rut, q) : pick(road, q2);
    else if (rd[n] < 1.2 && q < 0.5) c = pick(earth, q2);
    else {
      const slope = Math.max(Math.abs(h - H[Math.max(0, i - 1) + k * N]), Math.abs(h - H[i + Math.max(0, k - 1) * N]));
      c = h > 22 ? pick(forest, q2) : patch > 0.6 ? pick(dry, q2) : pick(grass, q2);
      if (slope >= 3 && q < 0.55) c = pick(rock, q);
      if (Math.hypot(X - PEAK.x, Z - PEAK.z) < 9.5) c = ivory[((x >> 1) + (z >> 1)) & 1];
      for (const [kx, kz, kr] of KNOLLS) if (Math.hypot(X - kx, Z - kz) < kr) c = ivory[(x + z) & 1];
      for (let s = 0; s + 1 < STAIR.length; s++) if (segDist(X, Z, STAIR[s], STAIR[s + 1])[0] < 1.7) c = ivory[1];
    }

    const border = i === 0 || k === 0 || i === N - 1 || k === N - 1;
    const wob = border ? (fbm((i + k * 1.7) / 24, 4.2, 55, 3) - 0.5) * 7 : 0;
    let o = v.idx(x, Y0, z);
    for (let y = Y0; y < h; y++, o += step) {
      const dep = h - 1 - y;
      let m;
      if (dep === 0) m = c;
      else if (!border) m = r > M0 - 1 && r < M1 + 1 ? (dep < 2 ? stoneD[1] : stoneD[0]) : dep < 2 ? earth[1] : s2[0];
      else {
        const g = hash2((i + k) >> 1, y, 8), st = noise2((i + k) / 3, y / 2.2, 91), b = y - wob;
        if (dep < 3) m = pick(s1, g);
        else if (b > -4) m = st > 0.9 ? pot : st > 0.84 ? s3[2] : pick(s2, (b / 3 + 40 + g * 0.4) % 1);
        else if (b > -16) m = s3[Math.abs(Math.floor(b / 2 + g * 0.6)) % 4];
        else m = st > 0.94 ? vein : st > 0.84 ? s3[3] : pick(s4, g);
      }
      v.data[o] = m;
    }
  }
  for (let n = 0; n < H.length; n++) D[n] = H[n];
  const mesh = new THREE.Mesh(meshVox(v, 1), voxMat(1));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // ---- gilt frame around the foot of the slab
  const goldM = new THREE.MeshStandardMaterial({ color: '#e0aa45', metalness: 0.9, roughness: 0.3 });
  const wine = new THREE.MeshStandardMaterial({ color: '#4d1519', metalness: 0.35, roughness: 0.42 });
  const frame = new THREE.Group();
  frame.name = 'frame';
  frame.position.set(MID, 0, MID);
  const W2 = N / 2;
  const bar = (y, h, out, m) => {
    const L = N + out * 2;
    for (let s = 0; s < 4; s++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(L, h, out + 1.5), m);
      const a = (s * Math.PI) / 2, d = W2 + out / 2 - 0.75;
      b.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
      b.rotation.y = a;
      b.castShadow = b.receiveShadow = true;
      frame.add(b);
    }
  };
  bar(-31, 6, 3, wine);
  bar(-27.4, 1.2, 4.2, goldM);
  bar(-34.6, 1.2, 4.2, goldM);
  // a running carved motif: lozenge, bar, lozenge
  const n = 4 * 80;
  const studs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), goldM, n);
  const d = new THREE.Object3D();
  for (let s = 0, m = 0; s < 4; s++) for (let i = 0; i < 80; i++) {
    const a = (s * Math.PI) / 2, t = (i - 39.5) * 4, big = i % 2 === 0;
    d.position.set(Math.sin(a) * (W2 + 3.1) + Math.cos(a) * t, -31, Math.cos(a) * (W2 + 3.1) - Math.sin(a) * t);
    d.rotation.set(0, a, big ? Math.PI / 4 : 0);
    d.scale.set(big ? 2.1 : 0.7, big ? 2.1 : 3.2, 0.9);
    d.updateMatrix();
    studs.setMatrixAt(m++, d.matrix);
  }
  frame.add(studs);
  const under = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), wine);
  under.position.y = -34;
  frame.add(under);
  scene.add(frame);
  return mesh;
}

/** ground-height texture (light pools, particles, volumetric mist); call once every floor is known */
export function bakeGround() {
  const g = new Uint8Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N;
    g[n] = Math.round(Math.max(inMoat(x, z) ? WATER : 0, groundY(x, z)));
  }
  const t = new THREE.DataTexture(g, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  G.uGround.value = t;
}
