// The 320 x 320 voxel slab: a temple mountain with a flat summit, blue ranges behind it, a
// stream that drops over three ledges into a lake and leaves through the village, the winding
// path and the white stairway, and the cut-away strata in a gilt frame.
// 1 unit = 1 terrain voxel. The temple faces +z; the waterfall lies to the right (+x, -z).
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, noise2, hash2, G, WORLD, LO } from './voxel.js';

// ---------------------------------------------------------------- layout
export const N = WORLD;
export { LO };
export const HI = LO + N;
export const MID = 0;
export const G0 = 13; // the village
export const WATER = 10.4; // lake and lower stream
export const TOPY = 56; // the temple platform
export const TM = { x: -28, z: -34 }; // centre of the temple
export const WALL = { x0: -80, x1: 22, z0: -69, z1: 22 }; // compound wall
export const BELL = { x: 9, z: 8 };
export const BODHI = { x: -63, z: 7 };
export const LODGE = { x: -67, z: -34 };
export const CENSER = { x: -28, z: 3 };
export const VIEW = { x: 39, z: -4 }; // the pavilion on the cliff
export const LAKE = { x: 100, z: 9 };
/** the three drops: centre, half width, lip, level above, level below */
export const FALLS = [
  { x: 70, w: 5.5, z: -74, y0: 66, y1: 46 },
  { x: 80, w: 6.5, z: -49, y0: 46, y1: 29 },
  { x: 92, w: 8.5, z: -21, y0: 29, y1: WATER },
];
export const STREAM = [[54, -136], [60, -110], [70, -74], [72, -66], [80, -49], [84, -40], [92, -21], [94, -8]];
export const RIVER = [[92, 26], [84, 46], [74, 66], [72, 84], [74, 101], [82, 124], [84, 140], [81, 164]];
export const RIVER_W = 5.6;
export const BRIDGE = { x: 73.5, z: 101, half: 2.6, a: 63, b: 84, rise: 2.6 };
export const STAIR = { x: -28, half: 4, z0: 26, z1: 101 };
/** the winding path from the village square to the foot of the stairs, with its heights */
export const UP = [[24, 130, 13], [27, 115, 14.5], [7, 107, 17.5], [-11, 116, 20], [-28, 112, 22.4], [-28, 101, 24]];
export const ROADS = [
  [[-161, 137], [-118, 133], [-70, 138], [-20, 135], [24, 130], [44, 126], [56, 110], [64, 101], [84, 101], [100, 107], [120, 99], [130, 79], [135, 52], [161, 44]],
  [[44, 126], [48, 142], [45, 161]],
  [[130, 79], [116, 62], [112, 46]],
];
export const VIEWPATH = [[20, -4], [28, -2], [39, -4]];
export const HOUSES = [
  // x, z, quarter turns, variant
  [-143, 117, 1, 0], [-118, 151, 0, 1], [-88, 152, 0, 2], [-56, 152, 0, 3], [-24, 151, 0, 0], [8, 149, 0, 2], [66, 148, 0, 1],
  [106, 126, 0, 3], [133, 122, 1, 0], [108, 150, 0, 2], [139, 150, 1, 1], [149, 99, 1, 2], [148, 66, 1, 3], [110, 84, 0, 1], [52, 88, 1, 0], [147, 22, 1, 2],
];
export const TEA = [63, 127, 0];
export const ZAYAT = [[-46, 120, 0], [134, -2, 1]];
export const SQUARE = { x: 42, z: 129, r: 10 };
export const PADDY = { x0: -122, z0: 92, x1: -62, z1: 127, y: 14 };
export const FIELD = { x0: 116, z0: 18, x1: 136, z1: 40 };
/** the shrine on the far range */
export const FAR = { x: -126, z: -122 };
const PEAKS = [[-126, -122, 78, 46], [-62, -140, 62, 40], [8, -138, 60, 40], [58, -122, 62, 40], [112, -124, 58, 42], [146, -84, 40, 34], [116, -78, 36, 30], [92, -92, 48, 32], [-144, -56, 60, 40], [-146, 14, 40, 38], [-128, 58, 24, 34], [148, -30, 18, 30]];

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(0, 1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz));
  return [Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t), t];
}
/** distance to a polyline, and how far along it (0..1 per segment) */
export function lineDist(x, z, pts) {
  let best = 1e9, at = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [d, t] = segDist(x, z, pts[i], pts[i + 1]);
    if (d < best) (best = d), (at = i + t);
  }
  return [best, at];
}
/** x of the stream at a given z above the lake */
export function streamX(z) {
  let i = 0;
  while (i < STREAM.length - 2 && STREAM[i + 1][1] < z) i++;
  const a = STREAM[i], b = STREAM[i + 1];
  return a[0] + (b[0] - a[0]) * clamp(0, 1, (z - a[1]) / (b[1] - a[1]));
}
const ledge = (z) => (z < FALLS[0].z ? 0 : z < FALLS[1].z ? 1 : z < FALLS[2].z ? 2 : 3);
export const LEVEL = [66, 46, 29, WATER];
function streamHalf(z) {
  const k = ledge(z);
  if (k === 3) return 0;
  const past = k ? z - FALLS[k - 1].z : 99, to = FALLS[k].z - z;
  return mix(3.8, k ? FALLS[k - 1].w + 2.2 : 3.8, 1 - smooth(5, 12, past)) * (1 - smooth(0, 5, to)) + FALLS[k].w * smooth(5, 0, to) + 0 * k;
}
/** negative inside the lake and the lower stream */
function lakeSD(x, z) {
  const n = (fbm(x / 13, z / 13, 61, 3) - 0.5) * 9;
  const a = Math.hypot((x - LAKE.x) / 1.16, z - LAKE.z) - 24 + n, b = Math.hypot(x - 92, z + 10) - 11 + n * 0.3;
  const r = lineDist(x, z, RIVER)[0] - RIVER_W + (z < 156 ? n * 0.16 : 0);
  return Math.min(a, b, r);
}
/** how far outside the summit platform a point lies */
function platSD(x, z) {
  const n = (fbm(x / 15, z / 15, 33, 3) - 0.5) * 9;
  const qx = Math.abs(x + 28) - 43, qz = Math.abs(z + 23) - 38;
  const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 14;
  return Math.min(d + n * 0.6, Math.hypot(x - VIEW.x, z - VIEW.z) - 10.5 + n * 0.3);
}
/** steps half a voxel high with two landings; null off the stairs */
export function stairY(z) {
  const s = z - STAIR.z0;
  const r = [[0, 2], [22, 13], [26, 13], [48, 24], [52, 24], [70, 33 - 1]];
  let y;
  if (s < 2) y = 0;
  else if (s < 23) y = (s - 2) * 0.5;
  else if (s < 28) y = 10.5;
  else if (s < 49) y = 10.5 + (s - 28) * 0.5;
  else if (s < 53) y = 21;
  else y = 21 + (s - 53) * 0.5;
  return Math.max(TOPY - Math.floor(Math.min(y, 32) * 2) / 2, 24);
}
export const onStair = (x, z) => Math.abs(x - STAIR.x) < STAIR.half && z >= STAIR.z0 && z < STAIR.z1;
export const deckY = (x) => G0 + 0.4 + BRIDGE.rise * (0.5 - 0.5 * Math.cos(clamp(0, 1, (x - BRIDGE.a) / (BRIDGE.b - BRIDGE.a)) * Math.PI * 2));
export const onBridge = (x, z) => Math.abs(z - BRIDGE.z) < BRIDGE.half && x > BRIDGE.a && x < BRIDGE.b;

function natural(x, z) {
  let h = G0 + (fbm(x / 30, z / 30, 3, 3) - 0.5) * 3.4;
  // the far ranges: warped cones with rocky ribs
  const wx = x + (fbm(x / 24, z / 24, 71, 3) - 0.5) * 26, wz = z + (fbm(x / 24, z / 24, 72, 3) - 0.5) * 26;
  const rib = Math.abs(fbm(x / 17, z / 17, 73, 4) - 0.5) * 2;
  let s = 0;
  for (const [px, pz, ph, pr] of PEAKS) {
    const c = ph * Math.exp(-(((wx - px) ** 2 + (wz - pz) ** 2) / (pr * pr))) * (1.1 - rib * 0.42);
    s += c ** 4;
  }
  h += s ** 0.25 * 1.02;
  // the temple mountain: gentle towards the village, steep where it looks over the falls
  const sd = platSD(x, z), a = Math.atan2(z + 23, x + 28);
  const front = Math.max(0, Math.sin(a)), right = Math.max(0, Math.cos(a));
  const run = 72 + 26 * front ** 2 - 26 * right ** 3 + (fbm(x / 21, z / 21, 81, 3) - 0.5) * 30;
  const t = clamp(0, 1, sd / run), shelf = (fbm(x / 11, z / 11, 91, 3) - 0.5) * 11 * Math.sin(Math.PI * t);
  const m = G0 + (TOPY - G0) * (1 - t) ** 1.16 + shelf;
  if (sd < 0) return TOPY;
  // broken cliffs below the rim
  const crag = smooth(0, 5, sd) * (1 - smooth(6, 26, sd)) * noise2(x / 5, z / 5, 95) * 8 * (0.5 + right * 0.7);
  return Math.max(h, mix(TOPY, m - crag, smooth(0, 3, sd)));
}

function rawHeight(x, z) {
  let h = natural(x, z);
  if (z < -12 && z > -150) {
    // the gorge: three rocky ledges that the stream runs along
    const k = ledge(z), d = Math.abs(x - streamX(z)), w = streamHalf(Math.max(z, -133));
    const bank = LEVEL[k] + 1.4 + noise2(x / 3, z / 3, 101) * 2.6 + smooth(4, 15, d - w) * 3;
    if (k < 3) {
      h = mix(bank, h, smooth(9, 30 - k * 3, d));
      if (z > -134 && d < w) h = LEVEL[k] - 1.2 - smooth(0, 3, w - d) * 0.9 - noise2(x / 2, z / 2, 102) * 0.8;
    } else h = mix(Math.min(h, G0 + noise2(x / 4, z / 4, 103) * 5), h, smooth(13, 30, d));
  }
  const l = lakeSD(x, z);
  if (l < 7) {
    const shore = G0 - 1.4 + fbm(x / 6, z / 6, 63, 2) * 1.6;
    h = l < 0 ? WATER - 1.1 - smooth(0, 8, -l) * 3.6 - noise2(x / 3, z / 3, 64) * 0.9 : mix(Math.min(h, shore), h, smooth(0.5, 7, l));
  }
  return h;
}

export const H = new Int16Array(N * N);
export const D = new Float32Array(N * N); // what feet touch: ground, steps, floors
export const WET = new Uint8Array(N * N); // 1: lake and lower stream, 2-4: the ledges from the top
export const BANK = new Float32Array(N * N); // distance to the nearest shore, for water cells
export const occ = new Uint8Array(N * N); // 1: keep plants out, 2: road
export const solid = new Uint8Array(N * N); // 1: walls for the walking camera
const at = (x, z) => clamp(0, N - 1, Math.floor(x - LO)) + N * clamp(0, N - 1, Math.floor(z - LO));
const inside = (x, z) => x >= LO && z >= LO && x < HI && z < HI;
export const isOcc = (x, z) => (inside(x, z) ? occ[at(x, z)] : 1);
export const isSolid = (x, z) => x < LO + 2 || z < LO + 2 || x > HI - 2 || z > HI - 2 || (solid[at(x, z)] && !onBridge(x, z));
export const wetAt = (x, z) => (inside(x, z) ? WET[at(x, z)] : 0);
export const bankAt = (x, z) => (inside(x, z) ? BANK[at(x, z)] : 0);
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
/** the six marble steps in front of the hall are half a voxel deep, finer than the height map */
const hallStep = (x, z) => z >= -11 && z < -8 && Math.abs(x - TM.x) < 5.5;
export const groundY = (x, z) => (onBridge(x, z) ? deckY(x) : hallStep(x, z) ? TOPY + 3 - Math.floor((z + 11) * 2) * 0.5 : D[at(x, z)]);
/** how steep the land is around a point */
export const slopeAt = (x, z, r = 2) => Math.max(Math.abs(terrainY(x + r, z) - terrainY(x - r, z)), Math.abs(terrainY(x, z + r) - terrainY(x, z - r))) / (2 * r);
/** raise the walking surface, for platforms and stairs; fn(x, z) -> y */
export function floorBox(x0, z0, x1, z1, fn) {
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) D[at(x + 0.5, z + 0.5)] = typeof fn === 'function' ? fn(x + 0.5, z + 0.5) : fn;
}
export const inWall = (x, z, m = 0) => x > WALL.x0 - m && x < WALL.x1 + m && z > WALL.z0 - m && z < WALL.z1 + m;

export function buildTerrain(scene) {
  const f = new Float32Array(N * N), rd = new Float32Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) f[i + k * N] = rawHeight(i + LO + 0.5, k + LO + 0.5);
  const level = (x0, z0, hw, hd, ease = 4, y = null) => {
    const h = y ?? Math.round(f[at(x0, z0)]);
    for (let j = -hd - ease; j <= hd + ease; j++) for (let i = -hw - ease; i <= hw + ease; i++) {
      const x = x0 + i, z = z0 + j;
      if (!inside(x, z) || lakeSD(x, z) < 1) continue;
      const n = at(x, z);
      f[n] = h + (f[n] - h) * smooth(0, ease, Math.max(Math.abs(i) - hw, Math.abs(j) - hd));
    }
  };
  // ---- roads and the winding path lie on their own ledges
  const ledgeLine = (pts, w, ease, yOf) => {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), m = w + ease;
    for (let z = Math.floor(Math.min(...zs) - m); z <= Math.max(...zs) + m; z++) for (let x = Math.floor(Math.min(...xs) - m); x <= Math.max(...xs) + m; x++) {
      if (!inside(x, z)) continue;
      const [d, t] = lineDist(x + 0.5, z + 0.5, pts);
      if (d > m) continue;
      const n = at(x, z), y = yOf(t);
      f[n] = mix(y, f[n], smooth(w, m, d));
    }
  };
  for (const r of ROADS) ledgeLine(r, 3.4, 6, () => G0);
  ledgeLine(UP, 2.8, 7, (t) => {
    const i = Math.min(UP.length - 2, Math.floor(t));
    return mix(UP[i][2], UP[i + 1][2], t - i);
  });
  for (const [x, z, q] of HOUSES) q % 2 ? level(x, z, 6, 8) : level(x, z, 8, 6), blockBox(x - 9, z - 9, x + 9, z + 9);
  for (const [x, z, q] of [TEA, ...ZAYAT]) q % 2 ? level(x, z, 6, 8) : level(x, z, 8, 6), blockBox(x - 10, z - 8, x + 10, z + 8);
  level(SQUARE.x, SQUARE.z, 11, 10, 5, G0);
  level(FAR.x, FAR.z, 4, 4, 6), block(FAR.x, FAR.z, 5);
  const pc = [(PADDY.x0 + PADDY.x1) / 2, (PADDY.z0 + PADDY.z1) / 2];
  // terraced rice fields, each bench a step higher up the hill
  for (let z = PADDY.z0; z <= PADDY.z1; z++) for (let x = PADDY.x0; x <= PADDY.x1; x++) f[at(x, z)] = PADDY.y + Math.floor((PADDY.z1 - z) / 9) * 2;
  level((FIELD.x0 + FIELD.x1) / 2, (FIELD.z0 + FIELD.z1) / 2, 10, 11, 4, G0 + 1);
  // ---- the white stairway
  for (let z = STAIR.z0 - 2; z < STAIR.z1 + 2; z++) for (let x = STAIR.x - 16; x < STAIR.x + 16; x++) {
    const d = Math.abs(x + 0.5 - STAIR.x), n = at(x, z), y = stairY(z + 0.5);
    f[n] = d < 6.5 ? Math.floor(y - 1) : mix(y - 0.5, f[n], smooth(6.5, 15, d));
  }
  for (let n = 0; n < f.length; n++) D[n] = H[n] = Math.round(f[n]);

  // ---- what is water, and how far it is to the shore
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N;
    if (H[n] < WATER && lakeSD(x, z) < 0.6) WET[n] = 1;
    else if (z < FALLS[2].z && z > -134) {
      const l = ledge(z);
      if (Math.abs(x - streamX(z)) < streamHalf(z) && H[n] < LEVEL[l]) WET[n] = 2 + l;
    }
  }
  for (let n = 0; n < BANK.length; n++) BANK[n] = WET[n] ? 99 : 0;
  for (let pass = 0; pass < 2; pass++) for (let q = 0; q < N * N; q++) {
    const n = pass ? N * N - 1 - q : q, i = n % N, k = (n / N) | 0, s = pass ? 1 : -1;
    let b = BANK[n];
    if (!b) continue;
    const t = (di, dk, w) => {
      const I = i + di, K = k + dk;
      if (I < 0 || K < 0 || I >= N || K >= N) return;
      const m = I + K * N;
      if (WET[m] === WET[n]) b = Math.min(b, BANK[m] + w);
      else if (!WET[m]) b = Math.min(b, w * 0.6);
    };
    t(s, 0, 1), t(0, s, 1), t(s, s, 1.41), t(-s, s, 1.41);
    BANK[n] = b;
  }

  const road2 = ROADS.slice();
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N;
    let d = 99;
    if (z > 30) for (const r of road2) d = Math.min(d, lineDist(x, z, r)[0] - 3);
    if (z > 98) d = Math.min(d, lineDist(x, z, UP)[0] - 2.2);
    rd[n] = d;
    if (WET[n]) (occ[n] = 1), (solid[n] = 1);
    if (d < 0.8) occ[n] = 2;
    if (x > PADDY.x0 - 2 && x < PADDY.x1 + 2 && z > PADDY.z0 - 2 && z < PADDY.z1 + 2) occ[n] = 1;
    if (x > FIELD.x0 - 1 && x < FIELD.x1 + 1 && z > FIELD.z0 - 1 && z < FIELD.z1 + 1) occ[n] = 1;
    if (inWall(x, z, 3)) occ[n] = 1;
    if (Math.abs(x - STAIR.x) < 8.5 && z > STAIR.z0 - 6 && z < STAIR.z1 + 6) occ[n] = 1;
    if (Math.hypot(x - VIEW.x, z - VIEW.z) < 9 || lineDist(x, z, VIEWPATH)[0] < 3) occ[n] = 1;
    if (Math.hypot(x - SQUARE.x, z - SQUARE.z) < 12) occ[n] = 1;
    if (onStair(x, z)) D[n] = stairY(z);
    // the rim of the platform and steep cliffs stop walkers
    if (slopeAt(x, z, 1) > 2.4 && !onStair(x, z)) solid[n] = 1;
  }

  // ---- colours
  const P = (...a) => a.map((c) => pal(c));
  const grass = P('#6f9c4a', '#62903f', '#7dab54', '#558238');
  const high = P('#477A45', '#3d6f42', '#548a4c', '#306443'); // forest and pine green
  const moss = P('#5d7f3a', '#6b8c40');
  const dry = P('#9aa351', '#8c964a');
  const litter = P('#8a6a3c', '#7a5a34', '#9a7844');
  const earth = P('#8f6a48', '#7f5c3e', '#9c7753');
  const road = P('#c7a279', '#bb956c', '#d0ae86');
  const rut = P('#a67e55', '#9c744c');
  const pave = P('#d8cfbf', '#c9bfae', '#e2d9ca', '#bdb2a1');
  const ivory = P('#F5EAD3', '#e6d8bd');
  const brickP = P('#a8573f', '#9a4b36');
  const rock = P('#9a978f', '#8a877f', '#a9a69d', '#7c7972', '#b4b0a6');
  const rockD = P('#6f6d68', '#62605c');
  const bed = P('#5d7a63', '#6d8a6c', '#4f6b5b', '#84947a', '#a39b84');
  const mud = P('#6b5a3e', '#5f5038'), paddyW = P('#5f8a80', '#6f9a8c');
  const tilled = P('#7a5638', '#8a6443');
  const s1 = P('#6f9a44', '#608a3b', '#7ca850'); // living turf
  const s2 = P('#5f4030', '#523628', '#6b4a38', '#593c2d'); // dark brown soil
  const s3 = P('#a3a09a', '#95928c', '#b0ada6', '#88857f'); // light grey rock
  const s4 = P('#46474d', '#3b3c42', '#515259'); // dark bedrock
  const root = pal('#8a6a4a'), vein = pal('#c9c4b8'), gleam = pal('#dfb862', { m: 0.7 });
  const gold = pal('#EAC15A', { m: 0.8 });
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

  const Y0 = -28;
  const v = new Vox(LO, Y0, LO, HI, 112, HI);
  const step = v.nx * v.nz;
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const n = i + k * N, x = i + LO, z = k + LO, X = x + 0.5, Z = z + 0.5;
    const q = hash2(i, k, 5), q2 = hash2(i >> 1, k >> 1, 6);
    const patch = fbm(x / 22, z / 22, 41, 3), dapple = fbm(x / 7, z / 7, 44, 2);
    let h = H[n], c;
    const hx0 = H[Math.max(0, i - 1) + k * N], hx1 = H[Math.min(N - 1, i + 1) + k * N], hz0 = H[i + Math.max(0, k - 1) * N], hz1 = H[i + Math.min(N - 1, k + 1) * N];
    const low = Math.min(hx0, hx1, hz0, hz1), drop = h - low, tall = Math.max(hx0, hx1, hz0, hz1) - low;
    if (WET[n]) c = pick(bed, q2);
    else if (X > PADDY.x0 && X < PADDY.x1 && Z > PADDY.z0 && Z < PADDY.z1) {
      const gx = (((X - PADDY.x0) % 15) + 15) % 15, gz = (PADDY.z1 - Z) % 9;
      c = gx < 1.2 || gz < 1.2 || gz > 8 ? pick(grass, q2) : q2 < 0.5 ? paddyW[0] : paddyW[1];
    } else if (X > FIELD.x0 && X < FIELD.x1 && Z > FIELD.z0 && Z < FIELD.z1) c = Math.floor(X - FIELD.x0) % 3 === 0 ? mud[0] : pick(tilled, q2);
    else if (inWall(X, Z, 1.5)) {
      // ---- the temple grounds
      c = pick(dapple > 0.55 ? moss : grass, q2);
      const ax = Math.abs(X - TM.x);
      if (ax < 31 && Z > -11 && Z < 21) {
        c = pave[((Math.floor(x / 3) + Math.floor(z / 3)) & 1) * 2 + (q2 < 0.22 ? 1 : 0)];
        const md = Math.hypot(X - CENSER.x, Z - CENSER.z);
        if (ax > 30 || Z > 20 || Z < -10) c = rock[0];
        if (ax < 4.2 && ax > 3.2) c = brickP[q2 < 0.5 ? 0 : 1];
        if (md < 7.5) c = md > 6.5 ? brickP[1] : md > 5.4 ? ivory[0] : Math.abs(Math.sin(Math.atan2(Z - CENSER.z, X - CENSER.x) * 4)) > 0.62 ? gold : brickP[0];
      }
      if (ax < 33 && Z > -63 && Z <= -10) c = pave[((x >> 1) + (z >> 1)) & 1];
      // the meditation court: slabs of stone in grass, a ring under the bodhi tree
      const bd = Math.hypot(X - BODHI.x, Z - BODHI.z);
      if (bd < 10.5 && bd > 6) c = (Math.floor(Math.atan2(Z - BODHI.z, X - BODHI.x) * 5) + Math.floor(bd / 1.6)) % 5 === 0 ? pick(moss, q) : pick(pave, q2);
      if (bd <= 6) c = pick(litter, q2);
      const ld = Math.max(Math.abs(X - BELL.x), Math.abs(Z - BELL.z));
      if (ld < 7) c = ld > 6 ? rock[1] : pave[(x + z) & 1];
      if (Math.abs(Z - 7) < 1.6 && X > -54 && X < -58 + 4) c = pave[(x + z) & 1];
      if (Math.abs(Z + 4) < 1.8 && X > 2) c = pave[(x + z) & 1];
      if (Math.abs(X + 55) < 1.8 && Z > -60 && Z < 6) c = pave[(x + z) & 1];
      if (Math.max(Math.abs(X - 8) , Math.abs(Z + 40)) < 12 && (Math.abs(X - 8) < 1.6 || Math.abs(Z + 40) < 1.6)) c = pave[(x + z) & 1];
    } else if (lineDist(X, Z, VIEWPATH)[0] < 2 || Math.hypot(X - VIEW.x, Z - VIEW.z) < 7.5) c = pave[((x >> 1) + (z >> 1)) & 1];
    else if (rd[n] < 0) {
      const mtn = Z < 127 && X < 30 && h > 14;
      c = mtn ? pave[q2 < 0.5 ? 1 : 3] : Math.abs(rd[n] + 1.3) < 0.5 && q < 0.5 ? pick(rut, q) : pick(road, q2);
      if (mtn && q < 0.14) c = pick(moss, q * 7);
    } else if (Math.hypot(X - SQUARE.x, Z - SQUARE.z) < 10.5) c = Math.abs(Math.hypot(X - SQUARE.x, Z - SQUARE.z) - 9) < 0.7 ? rock[0] : pick(road, q2);
    else if (rd[n] < 1.2 && q < 0.5) c = pick(earth, q2);
    else {
      const up = smooth(20, 52, h + (patch - 0.5) * 22);
      c = q2 < up ? pick(high, hash2(i >> 1, k >> 1, 9)) : patch > 0.62 ? pick(dry, q2) : pick(grass, hash2(i >> 1, k >> 1, 9));
      if (dapple > 0.66 && q < 0.5) c = pick(moss, q2);
      if (dapple < 0.27 && q < 0.4) c = pick(litter, q * 2.5); // fallen leaves
      // bare rock where the land breaks away
      if (tall >= 4 || (tall >= 3 && q < 0.6)) c = pick(rock, q2 * 0.8 + q * 0.2);
      else if (h > 66 && noise2(x / 6, z / 6, 46) > 0.5) c = pick(rock, q2);
      else if (noise2(x / 9, z / 9, 48) > 0.84) c = pick(rock, q2);
      if (q > 0.985) c = rock[4]; // loose stones
      // boulders and wet rock along the water
      let nearW = 9;
      for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (wetAt(X + a, Z + b)) nearW = Math.min(nearW, Math.hypot(a, b));
      if (nearW < 3 && q < (Z < -10 ? 0.95 : 0.5)) {
        c = pick(q < 0.2 ? rockD : rock, q2);
        if (q < 0.34 && Z > -10) (h = H[n] = h + 1), (D[n] = h);
      }
      if (Math.hypot(X - FAR.x, Z - FAR.z) < 4.5) c = ivory[(x + z) & 1];
    }
    if (drop > 1 && !WET[n] && q > 0.9 && h > 16) c = pick(moss, q2);

    const border = i === 0 || k === 0 || i === N - 1 || k === N - 1;
    const wob = border ? (fbm((i + k * 1.7) / 24, 4.2, 55, 3) - 0.5) * 7 : 0;
    let o = v.idx(x, Y0, z);
    for (let y = Y0; y < h; y++, o += step) {
      const dep = h - 1 - y;
      let m;
      if (dep === 0) m = c;
      else if (!border) {
        // cliffs: grass hangs over, then earth, then bedded rock
        const g = hash2((x * 3 + z) >> 1, y, 8), bedded = noise2((x + z) / 9, y / 2.6, 47);
        m = WET[n] ? pick(rockD, g) : dep < 2 && drop < 3 ? pick(g < 0.5 ? moss : earth, q) : bedded > 0.74 ? pick(rockD, g) : g > 0.86 ? pick(q < 0.5 ? high : moss, q) : g < 0.05 ? earth[0] : rock[(Math.floor(bedded * 5) + (g > 0.7 ? 1 : 0)) % 5];
      } else {
        const g = hash2((i + k) >> 1, y, 8), st = noise2((i + k) / 3, y / 2.2, 91), b = y - wob;
        if (dep < 3) m = pick(s1, g);
        else if (dep < 12 || b > 2) m = st > 0.9 ? root : st > 0.86 ? s3[2] : pick(s2, (b / 3 + 40 + g * 0.4) % 1);
        else if (b > -13) m = st > 0.93 ? vein : s3[Math.abs(Math.floor(b / 2 + g * 0.6)) % 4];
        else m = st > 0.94 ? gleam : st > 0.84 ? s3[3] : pick(s4, g);
      }
      v.data[o] = m;
    }
  }
  const mesh = new THREE.Mesh(meshVox(v, 1), voxMat(1, ['PUDDLE']));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // ---- gilt frame around the foot of the slab
  const goldM = new THREE.MeshStandardMaterial({ color: '#e0b04d', metalness: 0.9, roughness: 0.3 });
  const green = new THREE.MeshStandardMaterial({ color: '#17382b', metalness: 0.3, roughness: 0.42 });
  const frame = new THREE.Group();
  frame.name = 'frame';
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
  bar(-31, 6, 3, green);
  bar(-27.4, 1.2, 4.2, goldM);
  bar(-34.6, 1.2, 4.2, goldM);
  // a Shan weaving band: lozenges between paired bars
  const studs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), goldM, 4 * 80);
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
  const under = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), green);
  under.position.y = -34;
  frame.add(under);
  scene.add(frame);
  return mesh;
}

/** ground-height texture (light pools, particles, volumetric mist); call once every floor is known */
export function bakeGround() {
  const g = new Uint8Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const n = i + k * N;
    g[n] = Math.round(Math.max(WET[n] ? LEVEL[(WET[n] + 2) % 4] : 0, groundY(i + LO + 0.5, k + LO + 0.5)));
  }
  const t = new THREE.DataTexture(g, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  G.uGround.value = t;
}

/** look straight down once and remember the highest roof over every point of the slab */
export function bakeRoofs(renderer, scene, names) {
  const S = 1024, rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.OrthographicCamera(-W2, W2, W2, -W2, 1, 400);
  cam.position.set(0, 300, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vY; void main(){ mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      vec4 w = mm * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.y *= -1.0; }`,
    fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }',
  });
  const hidden = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    if (!names.includes(o.name)) (o.visible = false), hidden.push(o);
  });
  const bg = scene.background, old = scene.overrideMaterial;
  scene.overrideMaterial = m;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0, 1);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = old;
  scene.background = bg;
  for (const o of hidden) o.visible = true;
  m.dispose();
  G.uRoof.value = rt.texture;
}
const W2 = N / 2;
