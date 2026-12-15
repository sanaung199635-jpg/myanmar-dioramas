// The park on its 320-unit slab, laid out in half-unit voxels (640 x 640): a raised marble
// terrace for the Buddha, the great plaza, the central avenue between the two fields of
// scripture stupas, the lotus lake on one side and the round flower garden on the other, low
// green hills behind, and the cut-away strata in a gilt frame. The Buddha faces +z.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, noise2, hash2, G, WORLD, LO } from './voxel.js';

// ---------------------------------------------------------------- layout
export const N = WORLD;
export { LO };
export const HI = LO + N;
export const MID = 0;
export const G0 = 13; // lawns
export const PLAZA_Y = 14; // plaza and avenue
export const TERR_Y = 17; // the Buddha's terrace
export const WATER = 11.6;
export const BUD = { x: 0, z: -92, seat: TERR_Y + 18 }; // middle of the throne, height of the seat
export const TERR = { x: 52, z0: -134, z1: -46 };
export const PLAZA = { x: 58, z0: -46, z1: 12 };
export const STEPS = { half: 18, z0: -46, z1: -40 }; // down from the terrace
export const AVE = 14; // half width of the avenue
export const LAKE = { x: 104, z: -74, a: 38, b: 42 };
export const ISLE = { x: 104, z: -90, r: 9 }; // the naga-sheltered Buddha
export const DECKS = [[104, -38, 9, 9], [70, -74, 8, 7], [138, -74, 8, 7]]; // x, z, half sizes of the viewing platforms
export const GARDEN = { x: -104, z: -74 };
export const POOLS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [GARDEN.x + a * 25, GARDEN.z + b * 27, 6.5]);
export const BELL = { x: -42, z: -22 };
export const LAMPS = { x: 42, z: -22 }; // the pavilion of lamps, its twin
export const GATE = { x: 0, z: 152 };
export const AVE_LAMPS = [22, 33, 44, 55.4, 64.8, 76, 87, 98.4, 107.8, 119, 130, 141]; // both sides of the avenue
export const BODHI = [[-70, -36], [-138, -36], [-70, -112], [-138, -112], [66, -20], [142, -20], [-42, -112], [42, -112]];
// 720 stupas: six fields of 10 x 6 on either side of the avenue
export const PITCH = 6.2;
export const COLS = [17, 85]; // near edge of the two columns of fields, mirrored on the left
export const ROWS = [20, 63, 106];
export const FIELD_W = PITCH * 10, FIELD_D = PITCH * 6;
/** all stupas in the order they are numbered: left 1-360, right 361-720, from the Buddha outwards */
export const STUPAS = [];
for (const side of [-1, 1]) for (let f = 0; f < 6; f++) {
  const x0 = COLS[f % 2], z0 = ROWS[f >> 1];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) STUPAS.push({ n: STUPAS.length + 1, side, field: f, x: side * (x0 + (i + 0.5) * PITCH), z: z0 + (j + 0.5) * PITCH });
}

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
export function lineDist(x, z, pts) {
  let best = 1e9, at = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(0, 1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best) (best = d), (at = i + t);
  }
  return [best, at];
}
const inBox = (x, z, cx, cz, hw, hd) => Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd);
/** negative in the lake: a wide oval with a notch for every platform */
export function lakeSD(x, z) {
  const u = Math.abs(x - LAKE.x) / LAKE.a, v = Math.abs(z - LAKE.z) / LAKE.b;
  return ((u ** 3 + v ** 3) ** (1 / 3) - 1) * 38;
}
const onIsle = (x, z) => Math.min(Math.hypot(x - ISLE.x, z - ISLE.z) - ISLE.r, inBox(x, z, ISLE.x, (ISLE.z - 118) / 2, 2.5, (118 + ISLE.z) / 2)); // round, with a causeway to the far shore
const onDeck = (x, z) => Math.min(...DECKS.map(([a, b, c, d]) => inBox(x, z, a, b, c, d)));
const poolSD = (x, z) => Math.min(...POOLS.map(([a, b, r]) => Math.hypot(x - a, z - b) - r));
/** the paths of the two gardens: a square walk round each, a cross and a ring in the flower garden */
function walkSD(x, z) {
  const s = x < 0 ? GARDEN : LAKE;
  const q = Math.abs(inBox(x, z, s.x, LAKE.z, 45, 48)) - 2.5;
  let d = q;
  if (x < 0) {
    const r = Math.hypot(x - GARDEN.x, z - GARDEN.z);
    d = Math.min(d, Math.abs(r - 18) - 1.7);
    if (r > 9) d = Math.min(d, Math.max(Math.abs(x - GARDEN.x) - 1.7, Math.abs(z - GARDEN.z) - 48), Math.max(Math.abs(z - GARDEN.z) - 1.7, Math.abs(x - GARDEN.x) - 45));
  } else for (const [a, b, c, e] of DECKS) d = Math.min(d, b > -60 ? inBox(x, z, a, -30, c, 4) : inBox(x, z, a + Math.sign(a - LAKE.x) * 4, b, 8, e));
  // joining plaza, gardens and stupa fields
  const ax = Math.abs(x);
  d = Math.min(d, inBox(ax, z, 59, -20, 4, 4), inBox(ax, z, 104, -4, 2.5, 24), inBox(ax, z, 82, 17, 71, 3));
  return d;
}
/** paths of the stupa fields */
function fieldPath(x, z) {
  const ax = Math.abs(x);
  if (z < 14 || z > 149.5 || ax < AVE) return 9;
  return Math.min(inBox(ax, z, 82, 60.1, 68, 2.9), inBox(ax, z, 82, 103.1, 68, 2.9), inBox(ax, z, 82, 17, 68, 3), inBox(ax, z, 82, 146.3, 68, 3.1), inBox(ax, z, 82, 82, 3, 67), inBox(ax, z, 150, 82, 3, 67));
}
/** where the beds beside the avenue make room for the cross paths */
export const openWay = (z) => Math.abs(z - 60.1) < 3.6 || Math.abs(z - 103.1) < 3.6 || z < 20 || z > 143;
/** inside a field of stupas: the field's corner, else null */
function inField(x, z) {
  const ax = Math.abs(x);
  for (const c of COLS) if (ax >= c && ax < c + FIELD_W) for (const r of ROWS) if (z >= r && z < r + FIELD_D) return [c, r];
  return null;
}
export const stepY = (z) => TERR_Y - Math.min(6, Math.max(0, Math.floor(z - STEPS.z0) + 1)) * 0.5;
export const onSteps = (x, z) => Math.abs(x) < STEPS.half && z >= STEPS.z0 && z < STEPS.z1;

function hills(x, z) {
  const n = (fbm(x / 34, z / 34, 3, 3) - 0.5) * 2;
  // gentle hills along the back and round the far corners
  const back = smooth(-134, -158, z), corner = smooth(44, 0, Math.hypot(Math.abs(x) - 172, (z + 168) * 0.9) - 10);
  const rise = Math.max(back * (9 + fbm(x / 26, 4, 7, 3) * 15), corner * 22);
  return rise * (0.82 + n * 0.5);
}
/** height of the land in half units */
function height(x, z) {
  const ax = Math.abs(x);
  if (onSteps(x, z)) return stepY(z);
  if (ax < TERR.x && z > TERR.z0 && z < TERR.z1) return TERR_Y;
  if (ax < PLAZA.x && z >= PLAZA.z0 && z < PLAZA.z1) return ax > PLAZA.x - 1 ? PLAZA_Y - 0.5 : PLAZA_Y;
  if (ax < AVE && z >= PLAZA.z1) return ax > AVE - 1 ? PLAZA_Y - 0.5 : PLAZA_Y;
  const l = x > 0 ? lakeSD(x, z) : 99;
  if (l < 12) {
    const land = Math.min(onIsle(x, z), onDeck(x, z));
    if (land < 0) return land < -0 && onIsle(x, z) < 0 ? 13.5 : PLAZA_Y;
    if (l < 0) return Math.round((WATER - 1.4 - smooth(0, 14, -l) * 3 - noise2(x / 3, z / 3, 64) * 1.2) * 2) / 2;
    if (l < 1.6) return PLAZA_Y; // kerb
    return G0;
  }
  if (x < 0) {
    const p = poolSD(x, z);
    if (p < 0) return Math.round((WATER - 1 - smooth(0, 5, -p) * 1.2) * 2) / 2;
    if (p < 1.2) return G0 + 0.5;
    if (Math.hypot(x - GARDEN.x, z - GARDEN.z) < 9) return PLAZA_Y;
  }
  return Math.round((G0 + Math.max(0, hills(x, z))) * 2) / 2;
}

export const H = new Float32Array(N * N);
export const D = new Float32Array(N * N); // what feet touch
export const WET = new Uint8Array(N * N);
export const BANK = new Float32Array(N * N); // distance to the nearest shore, for water cells
export const occ = new Uint8Array(N * N); // 1: keep plants out, 2: path or building
export const solid = new Uint8Array(N * N); // 1: walls for the walking camera
const at = (x, z) => clamp(0, N - 1, Math.floor(x - LO)) + N * clamp(0, N - 1, Math.floor(z - LO));
const inside = (x, z) => x >= LO && z >= LO && x < HI && z < HI;
export const isOcc = (x, z) => (inside(x, z) ? occ[at(x, z)] : 1);
export const isSolid = (x, z) => x < LO + 2 || z < LO + 2 || x > HI - 2 || z > HI - 2 || solid[at(x, z)];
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
export const groundY = (x, z) => D[at(x, z)];
export const slopeAt = (x, z, r = 2) => Math.max(Math.abs(terrainY(x + r, z) - terrainY(x - r, z)), Math.abs(terrainY(x, z + r) - terrainY(x, z - r))) / (2 * r);
/** raise the walking surface, for platforms and stairs; fn(x, z) -> y */
export function floorBox(x0, z0, x1, z1, fn) {
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) D[at(x + 0.5, z + 0.5)] = typeof fn === 'function' ? fn(x + 0.5, z + 0.5) : fn;
}

export function buildTerrain(scene) {
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N, ax = Math.abs(x);
    D[n] = H[n] = height(x, z);
    if (H[n] < WATER) (WET[n] = 1), (occ[n] = 1), (solid[n] = 1);
    if (ax < TERR.x + 2 && z > TERR.z0 - 2 && z < PLAZA.z1 + 2) occ[n] = 2;
    if (ax < PLAZA.x + 2 && z > PLAZA.z0 - 2 && z < PLAZA.z1 + 2) occ[n] = 2;
    if (ax < AVE + 1.5 && z > 0) occ[n] = 2;
    if (walkSD(x, z) < 0.6 || fieldPath(x, z) < 0.6) occ[n] = 2;
    if (inField(x, z)) occ[n] = 1;
    if (x > 0 && lakeSD(x, z) < 2.4) occ[n] = occ[n] || 1;
    if (x < 0 && (poolSD(x, z) < 2 || Math.hypot(x - GARDEN.x, z - GARDEN.z) < 24)) occ[n] = occ[n] || 1;
    // the terrace can only be left by its stairs
    if (z < TERR.z1 + 1 && z > TERR.z0 - 1 && Math.abs(ax - TERR.x) < 1) solid[n] = 1;
    if (ax > STEPS.half && ax < TERR.x && Math.abs(z - TERR.z1) < 1) solid[n] = 1;
    if (ax < TERR.x && Math.abs(z - TERR.z0) < 1) solid[n] = 1;
  }
  for (let n = 0; n < BANK.length; n++) BANK[n] = WET[n] ? 99 : 0;
  for (let pass = 0; pass < 2; pass++) for (let q = 0; q < N * N; q++) {
    const n = pass ? N * N - 1 - q : q, i = n % N, k = (n / N) | 0, s = pass ? 1 : -1;
    let b = BANK[n];
    if (!b) continue;
    for (const [di, dk, w] of [[s, 0, 1], [0, s, 1], [s, s, 1.41], [-s, s, 1.41]]) {
      const I = i + di, K = k + dk;
      if (I >= 0 && K >= 0 && I < N && K < N) b = Math.min(b, WET[I + K * N] ? BANK[I + K * N] + w : w * 0.6);
    }
    BANK[n] = b;
  }

  // ---------------------------------------------------------------- colours
  const P = (...a) => a.map((c) => pal(c));
  const grass = P('#76985a', '#6c8e51', '#81a264', '#648549');
  const mown = P('#84a667', '#799b5d'); // stripes of the mower
  const deep = P('#5a7c48', '#507040', '#658751'); // the hills
  const slab = P('#e6dfd0', '#ddd5c4', '#ebe5d9', '#d5ccba', '#e2dcd0'); // pale marble paving
  const joint = pal('#b9af9b'), kerb = P('#efeadf', '#e4dccb');
  const walk = P('#d9cfb8', '#d0c5ac', '#dfd6c2');
  const gold = pal('#E7BE61', { m: 0.7 }), goldD = pal('#c99a45', { m: 0.6 }), jade = pal('#377F69'), jadeL = pal('#5c9c86'), rose = pal('#d9b0a6');
  const soil = P('#8a6748', '#7c5b3f'), bed = P('#b9c9ae', '#a3bda4', '#8fb29b', '#c9cfb6', '#9ab0a0');
  const s1 = P('#7fa652', '#6f9747', '#8db35f'), s2 = P('#6b4c38', '#5d402f', '#775641', '#644734');
  const s3 = P('#d8d2c5', '#cac3b4', '#e3dece', '#bdb6a7'); // marble
  const s4 = P('#4d5159', '#42464e', '#585c64');
  const root = pal('#927253'), vein = pal('#f0ece1'), gleam = pal('#e0bb62', { m: 0.7 }), jadeV = pal('#4f8f78');
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

  /** one marble slab of a paved floor */
  const paved = (x, z, sx, sz, off = 0, p = slab) => {
    const r = Math.floor(z / sz), u = x + (r & 1 ? off : 0), c = Math.floor(u / sx);
    if (u - c * sx < 0.5 || z - r * sz < 0.5) return joint;
    return pick(p, hash2(c, r, 12));
  };
  /** lotus medallion inlaid in the floor */
  const medal = (dx, dz, R) => {
    const r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    if (r > R) return 0;
    if (r > R - 0.8) return gold;
    if (r > R - 1.6) return kerb[0];
    const p = Math.abs(Math.cos(a * 4)), q = Math.abs(Math.sin(a * 4)), k = r / (R - 1.6);
    if (k < 0.22) return gold;
    if (k < 0.3) return kerb[0];
    if (k < 0.45 + 0.5 * p ** 0.7) return k > 0.36 + 0.5 * p ** 0.7 ? gold : k > 0.62 ? rose : kerb[1];
    if (k < 0.5 + 0.42 * q ** 0.7) return jadeL;
    return jade;
  };
  /** what the floor is made of at a point of the half-unit grid */
  function paint(x, z, i, k) {
    const ax = Math.abs(x), q = hash2(i >> 1, k >> 1, 5), q1 = hash2(i, k, 6);
    if (onSteps(x, z)) return ax > STEPS.half - 1 ? gold : Math.abs(ax - 6) < 0.6 ? kerb[1] : slab[(Math.floor(z) & 1) * 2];
    if (ax < TERR.x && z > TERR.z0 && z < TERR.z1) {
      const e = Math.min(TERR.x - ax, z - TERR.z0, TERR.z1 - z);
      if (e < 1) return kerb[0];
      if (e < 2) return jade;
      if (e < 2.5) return gold;
      const m = medal(x, z + 54, 5.5);
      return m || paved(x, z, 5, 5, 2.5);
    }
    if (ax < PLAZA.x && z >= PLAZA.z0 && z < PLAZA.z1) {
      const e = Math.min(PLAZA.x - ax, ax < AVE ? 9 : PLAZA.z1 - z);
      if (e < 1) return kerb[1];
      if (e > 2.5 && e < 3.5) return jadeL;
      if (e >= 3.5 && e < 4) return gold;
      // a great lotus before the stairs, the processional way leading to it
      const m = medal(x, z + 14, 11);
      if (m) return m;
      if (ax < 7 && ax > 6) return gold;
      if (ax < 6) return paved(x, z, 4, 3, 0, kerb);
      return paved(x, z, 4, 4, 2);
    }
    if (ax < AVE && z >= PLAZA.z1) {
      if (ax > AVE - 1) return kerb[1];
      if (ax > 12) return kerb[0];
      const m = z < 146 ? medal(x, ((z - 12) % 24) - 17, 4.4) : 0;
      if (m) return m;
      if (ax > 8 && ax < 12 && openWay(z)) return paved(x, z, 2, 3, 0);
      if (ax > 8 && ax < 12) return ax > 8.5 && ax < 11.5 ? pick(soil, q) : kerb[0]; // beds between the walks
      if (ax > 6 && ax < 6.5) return gold;
      return ax < 6 ? paved(x, z, 4, 3, 0, kerb) : paved(x, z, 2, 3, 0);
    }
    const l = x > 0 ? lakeSD(x, z) : 99;
    if (l < 12) {
      const a = onIsle(x, z), b = onDeck(x, z);
      if (Math.min(a, b) < 0) {
        const e = -Math.min(a, b);
        if (e < 1) return kerb[0];
        if (e < 1.5) return gold;
        return a < 0 ? medal(x - ISLE.x, z - ISLE.z, 7) || paved(x, z, 2, 2, 1) : paved(x, z, 3, 3, 1.5);
      }
      if (l < 0) return pick(bed, hash2(i >> 2, k >> 2, 5) * 0.7 + q * 0.3);
      if (l < 1.6) return l < 1.1 ? kerb[0] : jadeL;
    }
    if (x < 0) {
      const p = poolSD(x, z);
      if (p < 0) return pick(bed, q);
      if (p < 1.2) return kerb[0];
      const r = Math.hypot(x - GARDEN.x, z - GARDEN.z);
      if (r < 9) return r > 8 ? kerb[0] : r > 7.5 ? gold : medal(x - GARDEN.x, z - GARDEN.z, 7) || slab[0];
    }
    const w = Math.min(walkSD(x, z), fieldPath(x, z));
    if (w < -0.5) return paved(x, z, 3, 3, 1.5, walk);
    if (w < 0) return kerb[1];
    const f = inField(x, z);
    if (f) {
      // white stone between the columns of stupas, lawn between the rows
      const u = (ax - f[0]) % PITCH, gap = Math.min(u, PITCH - u);
      if (gap < 0.75) return ((z % 2) + 2) % 2 < 0.5 ? joint : pick(walk, q);
      return pick(grass, q);
    }
    if (x < 0) {
      const r = Math.hypot(x - GARDEN.x, z - GARDEN.z);
      if ((r > 10.5 && r < 15) || (r > 20.5 && r < 23.5)) return pick(soil, q1);
    }
    const h = height(x, z);
    if (h > G0 + 1) {
      const t = fbm(x / 18, z / 18, 41, 3);
      return t > 0.6 ? pick(grass, q) : pick(deep, q);
    }
    return Math.floor((x + z) / 5) & 1 ? pick(grass, q) : pick(mown, q);
  }

  // ---------------------------------------------------------------- the living crust, in half units
  const M = N * 2, Y0 = 5, v = new Vox(LO * 2, Y0 * 2, LO * 2, HI * 2, 84, HI * 2), step = v.nx * v.nz;
  const hh = new Float32Array(M * M);
  for (let k = 0; k < M; k++) for (let i = 0; i < M; i++) hh[i + k * M] = height((i + 0.5) / 2 + LO, (k + 0.5) / 2 + LO);
  for (let k = 0; k < M; k++) for (let i = 0; i < M; i++) {
    const x = (i + 0.5) / 2 + LO, z = (k + 0.5) / 2 + LO, h = Math.min(82, hh[i + k * M] * 2);
    const c = paint(x, z, i, k), border = i === 0 || k === 0 || i === M - 1 || k === M - 1;
    const stone = height(x, z) > G0 && Math.min(Math.abs(x) - TERR.x, 1) < 0 || lakeSD(x, z) < 2;
    let o = v.idx(i + LO * 2, Y0 * 2, k + LO * 2);
    for (let y = Y0 * 2; y < h; y++, o += step) {
      const dep = h - 1 - y;
      let m;
      if (dep === 0) m = c;
      else if (!border) m = stone && dep < 9 ? (dep === 1 ? kerb[0] : dep === 5 ? gold : kerb[1]) : dep < 3 ? s1[1] : s2[1];
      else {
        const g = hash2((i + k) >> 1, y >> 1, 8);
        m = dep < 5 ? pick(s1, g) : noise2((i + k) / 6, y / 4, 91) > 0.88 ? root : pick(s2, g * 0.6 + ((y >> 2) & 1) * 0.4);
      }
      v.data[o] = m;
    }
  }
  const mesh = new THREE.Mesh(meshVox(v, 0.5, { bottom: false }), voxMat(0.5, ['PUDDLE', 'PAVED']));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // ---------------------------------------------------------------- strata below it, in whole units
  const B0 = -28, b = new Vox(LO, B0, LO, HI, Y0, HI), fill = s4[1];
  b.data.fill(0);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const edge = i === 0 || k === 0 || i === N - 1 || k === N - 1;
    const wob = edge ? (fbm((i + k * 1.7) / 24, 4.2, 55, 3) - 0.5) * 7 : 0;
    for (let y = B0; y < Y0; y++) {
      let m = fill;
      if (edge) {
        const g = hash2((i + k) >> 1, y, 8), st = noise2((i + k) / 3, y / 2.2, 91), t = y - wob;
        if (t > 0) m = st > 0.9 ? root : pick(s2, (t / 3 + 40 + g * 0.4) % 1);
        else if (t > -13) m = st > 0.9 ? vein : st < 0.08 ? jadeV : s3[Math.abs(Math.floor(t / 2 + g * 0.6)) % 4];
        else m = st > 0.94 ? gleam : st > 0.84 ? s3[3] : pick(s4, g);
      }
      b.set(i + LO, y, k + LO, m);
    }
  }
  const low = new THREE.Mesh(meshVox(b, 1), voxMat(1));
  low.receiveShadow = true;
  low.name = 'strata';
  scene.add(low);

  // ---------------------------------------------------------------- gilt frame around the foot of the slab
  const goldM = new THREE.MeshStandardMaterial({ color: '#dcb55c', metalness: 0.9, roughness: 0.3 });
  const ivory = new THREE.MeshStandardMaterial({ color: '#f1e9d8', metalness: 0.05, roughness: 0.42 });
  const frame = new THREE.Group();
  frame.name = 'frame';
  const bar = (y, h, out, m) => {
    for (let s = 0; s < 4; s++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(N + out * 2, h, out + 1.5), m), a = (s * Math.PI) / 2, d = W2 + out / 2 - 0.75;
      p.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
      p.rotation.y = a;
      p.castShadow = p.receiveShadow = true;
      frame.add(p);
    }
  };
  bar(-31, 6, 3, ivory);
  bar(-27.4, 1.2, 4.2, goldM);
  bar(-34.6, 1.2, 4.2, goldM);
  // a row of lotus petals between two gilt lines
  const petal = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), goldM, 4 * 64 * 3), d = new THREE.Object3D();
  for (let s = 0, m = 0; s < 4; s++) for (let i = 0; i < 64; i++) {
    const a = (s * Math.PI) / 2, t = (i - 31.5) * 5;
    for (const [o, w, h, r] of [[0, 1.5, 1.5, Math.PI / 4], [-1.3, 0.7, 2.6, 0.5], [1.3, 0.7, 2.6, -0.5]]) {
      d.position.set(Math.sin(a) * (W2 + 3.1) + Math.cos(a) * (t + o), o ? -31.6 : -30.6, Math.cos(a) * (W2 + 3.1) - Math.sin(a) * (t + o));
      d.rotation.set(0, a, r);
      d.scale.set(w, h, 0.9);
      d.updateMatrix();
      petal.setMatrixAt(m++, d.matrix);
    }
  }
  frame.add(petal);
  const under = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), ivory);
  under.position.y = -34;
  frame.add(under);
  scene.add(frame);
  return mesh;
}

/** ground-height texture (light pools, particles, mist); call once every floor is known */
export function bakeGround() {
  const g = new Uint8Array(N * N);
  for (let n = 0; n < N * N; n++) g[n] = Math.round(Math.max(WET[n] ? WATER : 0, D[n]));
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
