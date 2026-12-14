// Everything green, and the town outside the moat: rain trees, toddy and coconut palms, padauk,
// flame trees and purple pyinma, hedges and flower beds, teak houses with red roofs, the tea
// house, the market, rest pavilions, jetties.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, halve, GLOW, rng, fbm, hash2 } from './voxel.js';
import { C as K, tier, column, pyatthat, instanced, lodCells, place } from './build.js';
import { G0, LO, HI, HOUSES, TEA, ZAYAT, GARDEN, BELL, PEAK, WATER, M1, sq, terrainY, isOcc, block, solidBox, roadDist } from './terrain.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), palmT: pal('#83684c'), palmD: pal('#665039'),
  l1: pal('#5f8c3c'), l2: pal('#4c7432'), l3: pal('#7aa64b'), l4: pal('#3a5a29'),
  p1: pal('#6a9648'), p2: pal('#527d39'), p3: pal('#8bb05a'), pd: pal('#a88a4e'), nut: pal('#5a3a2c'),
  v1: pal('#a66bc4'), v2: pal('#8a4fb0'), v3: pal('#c592dc'), // pyinma, the crape myrtle
  r1: pal('#e0432c'), r2: pal('#bd2f24'), r3: pal('#f4704a'), // flame of the forest
  y1: pal('#f0c03a'), y2: pal('#d69d28'), y3: pal('#ffdb6a'), // padauk
  w1: pal('#fbf3ea'), pk: pal('#f08fae'),
  wood: pal('#8a5a38'), woodD: pal('#5a3723'), woodL: pal('#a9764a'), rf1: pal('#a34a35'), rf2: pal('#8d3c2b'), rf3: pal('#b85a41'),
  bam: pal('#cfae6e'), bamD: pal('#ad8d52'),
  win: pal('#ffc56e', { e: 1, g: GLOW.WINDOW }), lamp: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
  clay: pal('#a65a3a'), cream: pal('#efe2c8'), green: pal('#4a7d58'), snow: pal('#f4f9ff'), reed: pal('#7f9c4c'),
};
const CLOTH = ['#b3382c', '#e0a63a', '#2f7a6d', '#7a3f6e', '#f0e6cf'].map((c) => pal(c));
const GREENS = [C.l1, C.l2, C.l3, C.l4];

function leafy(v, blobs, r, pals, under = pals) {
  for (const [x, y, z, s, f = 0.62] of blobs) v.ell(x, y, z, s, s * f, s, (X, Y, Z, a, b, c) => {
    if (a * a + b * b + c * c > 0.72 && r() < 0.28) return v.get(X, Y, Z);
    if (b < -0.45) return under[3];
    const q = hash2((X >> 1) + 50, (Z >> 1) + 50 + (Y >> 1) * 7, 4);
    const p = b < -0.1 && q < 0.5 ? under : pals;
    return b > 0.35 ? (q < 0.55 ? p[2] : p[0]) : q < 0.6 ? p[0] : p[1];
  });
}
function limb(v, a, b, w, c) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)), q = t < 0.5 ? w : Math.max(1, w - 1);
    v.box(p[0] - (q >> 1), p[1], p[2] - (q >> 1), p[0] + ((q - 1) >> 1), p[1], p[2] + ((q - 1) >> 1), c);
  }
}
function broad(seed, { trunk = 10, spread = 7, size = 5.4, n = 6, pals = GREENS, under = pals, dim = 17, h = 34 } = {}) {
  const v = new Vox(-dim, 0, -dim, dim, h, dim), r = rng(seed), bl = [];
  limb(v, [0, 0, 0], [0, trunk, 0], size > 5 ? 4 : 2, C.bark);
  if (size > 5) for (let i = 0; i < 5; i++) v.box(Math.round(Math.cos(i * 1.26) * 2.4) - 1, 0, Math.round(Math.sin(i * 1.26) * 2.4) - 1, Math.round(Math.cos(i * 1.26) * 2.4), 1, Math.round(Math.sin(i * 1.26) * 2.4), C.barkD);
  for (let i = 0; i < n; i++) {
    const a = (i * 6.28) / n + r() * 0.5, d = spread * (0.85 + r() * 0.4), y = trunk * 1.75 + r() * 4;
    limb(v, [0, trunk - 1, 0], [Math.cos(a) * d, y, Math.sin(a) * d], 2, C.barkD);
    bl.push([Math.cos(a) * d, y + 2, Math.sin(a) * d, size + r() * 1.6]);
  }
  bl.push([0, trunk * 1.75 + size, 0, size * 1.3]);
  leafy(v, bl, r, pals, under);
  return v;
}
function toddy(ht, seed) {
  const v = new Vox(-10, 0, -10, 10, ht + 12, 10), r = rng(seed);
  for (let y = 0; y < ht; y++) v.sq(1, y, y, y % 4 === 3 ? C.palmD : C.palmT);
  v.sq(2, 0, 1, C.palmD);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, el = -0.7 + (i / 22) * 2.1, L = 6.5 + r() * 1.5;
    const dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el);
    for (let t = 1; t < L; t += 0.5) {
      const w = t > 3 ? Math.round((t - 2.4) * 0.5) : 0;
      for (let k = -w; k <= w; k++) v.set(Math.round(dx * t - dz * k - 0.5), Math.round(ht + dy * t + Math.abs(k) * 0.4), Math.round(dz * t + dx * k - 0.5), el < -0.35 ? C.pd : t > L - 1.5 ? C.p3 : i & 1 ? C.p1 : C.p2);
    }
  }
  for (const [x, z] of [[1, 1], [-2, 0], [0, -2], [1, -1]]) v.box(x, ht - 2, z, x, ht - 1, z, C.nut);
  return v;
}
function coco(ht, seed) {
  const v = new Vox(-12, 0, -12, 14, ht + 7, 12), r = rng(seed), bend = (y) => Math.round(Math.pow(y / ht, 1.8) * 4);
  for (let y = 0; y < ht; y++) v.box(bend(y) - 1, y, -1, bend(y), y, 0, y % 3 === 2 ? C.palmD : C.palmT);
  const cx = bend(ht);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + r() * 0.2, L = 9 + r() * 2;
    for (let t = 0; t < L; t += 0.5) {
      const y = ht + Math.sin(t * 0.36 + 0.3) * 3 - t * t * 0.055, x = cx + Math.cos(a) * t, z = Math.sin(a) * t;
      v.set(Math.round(x - 0.5), Math.round(y), Math.round(z - 0.5), C.p2);
      if (t > 1.5) for (const s of [-1, 1]) v.set(Math.round(x - Math.sin(a) * s - 0.5), Math.round(y - 0.6), Math.round(z + Math.cos(a) * s - 0.5), i & 1 ? C.p1 : C.p3);
    }
  }
  for (const [x, z] of [[1, 0], [-2, -1], [0, 1]]) v.box(cx + x, ht - 2, z, cx + x, ht - 1, z, C.nut);
  return v;
}
const small = (w, h, s, fn) => {
  const v = new Vox(-w, 0, -w, w, h, w);
  fn(v);
  return meshVox(v, s, { bottom: false });
};
const bush = (seed, pals = GREENS) => small(6, 8, 0.42, (v) => leafy(v, [[0, 2, 0, 4, 0.8], [2, 3, 1, 3, 0.8], [-2, 2, -1, 3, 0.8]], rng(seed), pals, GREENS));
const tuft = (a, b, c) => small(4, 7, 0.28, (v) => [[0, 0, 5], [-2, 0, 3], [1, 1, 4], [-1, -2, 3], [2, -1, 2], [0, 2, 3], [-3, 2, 1]].forEach(([x, z, h]) => v.box(x, 0, z, x, h, z, h > 3 ? a : h > 2 ? b : c)));
const flower = (a, b) => small(4, 8, 0.26, (v) => [[0, 0, 5], [-3, 1, 3], [2, 2, 4], [1, -3, 3], [-2, -2, 4]].forEach(([x, z, h], i) => {
  v.box(x, 0, z, x, h - 1, z, C.l2);
  const c = i % 2 ? a : b;
  v.set(x, h, z, c), v.set(x + 1, h, z, c), v.set(x - 1, h, z, c), v.set(x, h, z + 1, c), v.set(x, h, z - 1, c), v.set(x, h + 1, z, C.y3);
}));
const reeds = () => small(5, 16, 0.3, (v) => [[0, 0, 13], [-2, 1, 10], [2, -1, 11], [1, 2, 8], [-1, -2, 12], [3, 1, 7], [-3, -1, 8]].forEach(([x, z, h]) => (v.box(x, 0, z, x, h, z, h > 10 ? C.reed : C.l2), h > 9 && v.box(x, h - 2, z, x, h, z, C.palmT))));
const hedge = () => small(5, 5, 0.5, (v) => v.box(-4, 0, -1, 3, 2, 1, C.l2) || [[-4], [-2], [0], [2]].forEach(([x]) => (v.box(x, 3, -1, x + 1, 3, 0, C.l1), v.set(x, 2, 2 - 1, C.l3))));
const topiary = () => small(5, 14, 0.4, (v) => {
  v.box(-1, 0, -1, 0, 5, 0, C.bark);
  for (let k = 0; k < 8; k++) v.disc(3.6 - k * 0.42, 3 + k, 3 + k, (x, y, z) => ((x + y + z) & 1 ? C.l1 : C.l2));
  v.sq(1, 11, 12, C.l3);
});
const drift = () => small(8, 4, 0.6, (v) => (v.ell(0, 0, 0, 7, 2.4, 5, C.snow), v.ell(3, 0, 2, 4, 1.8, 4, C.snow), v.ell(-3, 0, -2, 4, 1.6, 4, C.snow)));

// ---------------------------------------------------------------- houses
function tiled(v, hx, hz, y, over) {
  // pitched roof of red shingles, ridge along x
  const n = hz + over;
  for (let j = 0; j <= n; j += 1) {
    const d = n - j;
    if (d < 0) break;
    for (let x = -hx - over; x < hx + over; x++) for (const s of [0, 1]) for (let q = 0; q < 2; q++) if (d - q >= 0) {
      const z = s ? -d - 1 + q : d - q, e = x === -hx - over || x === hx + over - 1;
      v.set(x, y + Math.floor(j * 0.8), z, e || j === 0 ? C.woodD : (x + (j & 1) * 2) % 4 === 0 ? C.rf2 : j % 3 === 0 ? C.rf3 : C.rf1);
    }
    if (d > 2) v.box(-hx + 1, y + Math.floor(j * 0.8), -d + 1, -hx + 1, y + Math.floor(j * 0.8), d - 2, C.wood), v.box(hx - 2, y + Math.floor(j * 0.8), -d + 1, hx - 2, y + Math.floor(j * 0.8), d - 2, C.wood);
  }
  const t = y + Math.floor(n * 0.8);
  v.box(-hx - over, t + 1, -1, hx + over - 1, t + 1, 0, C.woodD);
  for (const x of [-hx - over, hx + over - 1]) for (let k = 0; k < 4; k++) v.set(x, t + 1 + k, -1 - k, C.woodL), v.set(x, t + 1 + k, k, C.woodL);
}
function lit(v, x, y, z, side) {
  for (let j = -1; j < 5; j++) for (let a = -1; a < 5; a++) {
    const c = j < 0 || j > 3 || a < 0 || a > 3 || a === 1 ? C.woodD : C.win;
    side ? v.set(x, y + j, z + a, c) : v.set(x + a, y + j, z, c);
  }
}
/** old teak house on posts; the front veranda faces +z */
function house(k) {
  const v = new Vox(-20, 0, -18, 20, 46, 22), W = k ? 11 : 13, D = k ? 9 : 8, F = k ? 8 : 6, h = k ? 11 : 10;
  for (let x = -W; x < W; x += (W * 2 - 2) / 3) for (const z of [-D, 0, D - 2]) v.box(Math.round(x), 0, z, Math.round(x) + 1, F, z + 1, C.woodD);
  v.box(-W - 1, F, -D - 1, W, F, D + 4, C.woodL);
  for (let y = F + 1; y <= F + h; y++) for (let x = -W; x < W; x++) for (let z = -D; z < D; z++) if (x < -W + 1 || x > W - 2 || z < -D + 1 || z > D - 2) v.set(x, y, z, y === F + 1 || y === F + h ? C.woodD : (x + z) % 3 === 0 ? C.woodD : y % 2 ? C.wood : C.woodL);
  lit(v, -W + 3, F + 4, D - 1, 0), lit(v, W - 7, F + 4, D - 1, 0), lit(v, -W + 3, F + 4, -D, 0), lit(v, W - 7, F + 4, -D, 0), lit(v, W - 1, F + 4, -2, 1), lit(v, -W, F + 4, -2, 1);
  v.box(-2, F + 1, D - 1, 1, F + 8, D - 1, C.woodD), v.box(-1, F + 1, D - 1, 0, F + 6, D - 1, C.win);
  for (let x = -W - 1; x < W + 1; x++) if (Math.abs(x + 0.5) > 3) v.set(x, F + 3, D + 4, C.woodL), x % 3 === 0 && v.box(x, F + 1, D + 4, x, F + 2, D + 4, C.woodD);
  for (const x of [-W - 1, W]) v.box(x, F + 1, D + 4, x, F + h - 2, D + 4, C.woodD);
  for (let j = 0; j < 5; j++) v.box(-W - 2, F + h - 2 + Math.floor(j / 2), D + 5 - j, W + 1, F + h - 2 + Math.floor(j / 2), D + 5 - j, j % 2 ? C.rf1 : C.rf2);
  for (let j = 0; j < F; j++) v.box(-3, 0, D + 5 + j, 2, F - 1 - j, D + 5 + j, j & 1 ? C.wood : C.woodL);
  tiled(v, W, D, F + h + 1, 3);
  for (const x of [-7, -4]) v.ell(x, 1.5, D - 4, 1.6, 2, 1.6, C.clay);
  v.box(4, 0, -4, 8, 2, 1, C.wood);
  return meshVox(v, 0.5, { bottom: false });
}
/** open-fronted tea house: low tables, kettles, a glass-fronted cupboard, red two-step roof */
function teaHouse() {
  const v = new Vox(-22, 0, -16, 22, 46, 20);
  v.box(-18, 0, -12, 17, 1, 14, C.woodL);
  for (const x of [-18, -7, 5, 16]) for (const z of [-12, 1, 12]) v.box(x, 2, z, x + 1, 15, z + 1, C.woodD);
  v.box(-17, 2, -12, 16, 14, -11, C.wood);
  for (let x = -15; x < 15; x += 6) lit(v, x, 6, -11, 0);
  // the back that looks over the edge of the slab: shuttered windows, a gilt signboard, a planter
  for (const x of [-15, -5, 5]) v.box(x, 5, -13, x + 8, 12, -13, C.woodD), v.box(x + 1, 6, -13, x + 7, 11, -13, C.win), v.box(x + 4, 6, -13, x + 4, 11, -13, C.woodD), v.box(x, 9, -13, x + 8, 9, -13, C.woodD);
  v.box(-9, 13, -14, 8, 15, -13, K.redD), v.box(-8, 14, -14, 7, 14, -14, K.gold);
  for (let x = -14; x < 14; x++) v.set(x, 3, -13, C.woodL), x % 3 && v.set(x, 4, -13, K.red);
  for (const [x, z] of [[-13, -2], [-3, 5], [8, -3], [12, 7], [-13, 8]]) {
    v.box(x - 2, 4, z - 2, x + 1, 4, z + 1, C.woodL), v.box(x - 1, 2, z - 1, x, 3, z, C.woodD), v.set(x, 5, z, C.cream), v.set(x - 2, 5, z + 1, C.cream), v.box(x - 1, 5, z - 1, x - 1, 6, z - 1, K.bronze);
    for (const s of [-4, 3]) v.box(x + s, 2, z - 1, x + s, 3, z, K.red);
  }
  v.box(-16, 2, -9, -8, 6, -8, C.woodL), v.box(-15, 7, -9, -9, 10, -9, C.win);
  for (const x of [-10, 2, 12]) v.box(x, 13, 6, x, 15, 6, C.woodD), v.box(x - 1, 11, 5, x, 12, 6, C.lamp);
  for (let j = 0; j < 5; j++) v.box(-20 + j, 16 + j, -14 + j, 19 - j, 16 + j, 16 - j, j ? (j % 2 ? C.rf1 : C.rf3) : K.goldLo);
  v.box(-14, 21, -8, 13, 23, 10, C.wood);
  for (let j = 0; j < 9; j++) v.box(-16, 24 + j, -10 + j, 15, 24 + j, 12 - j, j ? (j % 2 ? C.rf1 : C.rf2) : K.goldLo);
  for (const x of [-16, 15]) v.box(x, 33, 0, x, 36, 1, K.gold);
  return meshVox(v, 0.5, { bottom: false });
}
/** zayat, the wayside rest pavilion */
function zayat() {
  const v = new Vox(-20, 0, -16, 20, 62, 16);
  v.box(-16, 0, -12, 15, 2, 11, K.ivory), v.box(-17, 3, -13, 16, 3, 12, C.woodL);
  for (const x of [-14, -5, 3, 12]) for (const z of [-10, 8]) column(v, x, z, 4, 15);
  v.box(-14, 16, -11, 13, 16, 10, K.redD), v.box(-1, 13, -1, 0, 15, 0, C.lamp), v.box(-9, 13, -1, -8, 15, 0, C.lamp), v.box(7, 13, -1, 8, 15, 0, C.lamp);
  tier(v, 0, 0, 17, 18, 14, { rise: 5, inset: 8, orn: 3 });
  v.box(-9, 22, -6, 8, 23, 5, K.red);
  tier(v, 0, 0, 24, 11, 8, { rise: 4, inset: 5, orn: 3 });
  pyatthat(v, 0, 0, 28, 4, 1, { band: 4, rise: 3, top: 12, R: 3 });
  return meshVox(v, 0.5, { bottom: false });
}
function stall(seed) {
  const v = new Vox(-12, 0, -9, 12, 22, 9), r = rng(seed), a = CLOTH[seed % 4], b = CLOTH[4];
  for (const x of [-10, 9]) for (const z of [-6, 5]) v.box(x, 0, z, x, 14, z, C.woodD);
  v.box(-9, 4, -3, 8, 5, 4, C.wood), v.box(-9, 0, 4, 8, 3, 4, C.bam);
  for (let j = 0; j < 4; j++) for (let x = -11; x < 11; x++) v.box(x, 15 + j, -8 + j * 2, x, 15 + j, 7 - j * 2, ((x + 12) >> 1) & 1 ? a : b);
  for (let x = -11; x < 11; x++) for (const z of [7, -8]) v.box(x, 13 + (x & 1), z, x, 14, z, ((x + 12) >> 1) & 1 ? a : b);
  const goods = [['#f2a02e', '#c8db4a', '#f7e27a'], ['#e8455a', '#ff9a3c', '#fff0c0'], ['#7bb04a', '#f2c230', '#b0413a'], ['#f3ede1', '#b3382c', '#2f7a6d']][seed % 4].map((c) => pal(c));
  for (let x = -8; x < 8; x += 3) for (let z = -2; z < 4; z += 3) {
    v.box(x, 6, z, x + 1, 6, z + 1, goods[Math.floor(r() * 3)]);
    if (r() < 0.6) v.set(x, 7, z, goods[Math.floor(r() * 3)]);
  }
  v.box(-1, 12, 0, 0, 13, 1, C.lamp);
  return meshVox(v, 0.36, { bottom: false });
}
const basket = () => small(5, 6, 0.3, (v) => (v.disc(3.4, 0, 2, (x, y, z) => ((x + y + z) & 1 ? C.bam : C.bamD)), v.disc(3.8, 3, 3, C.bamD), v.disc(2.8, 3, 4, (x, y, z) => ((x * 3 + z) % 4 ? C.y1 : C.l3))));
const jar = () => small(4, 9, 0.3, (v) => (v.disc(1.6, 0, 0, C.clay), v.disc(2.8, 1, 4, C.clay), v.disc(2.2, 5, 5, K.deep), v.disc(1.5, 6, 6, C.clay), v.disc(2, 7, 7, C.clay)));
const jetty = () => small(9, 14, 0.4, (v) => {
  for (let z = -9; z < 9; z++) v.box(-6, 9, z, 5, 9, z, z % 3 ? C.woodL : C.wood);
  for (const x of [-6, 5]) for (const z of [-8, 0, 7]) v.box(x, 0, z, x, 12, z, C.woodD);
});
const fence = () => small(6, 8, 0.4, (v) => {
  for (const x of [-6, -2, 2]) v.box(x, 0, 0, x, 5, 0, C.woodL);
  v.box(-6, 2, 0, 5, 2, 0, C.bam), v.box(-6, 4, 0, 5, 4, 0, C.bamD);
});

export function buildNature(scene) {
  const r = rng(1857); // the year the city was founded
  const lights = [], lod = [], chimneys = [], warm = [1.0, 0.58, 0.22];

  // ---------------------------------------------------------------- the town
  const hl = [[], []], fe = [], jars = [];
  for (const [x, z, q, k] of HOUSES) {
    const y = terrainY(x, z), a = (q * Math.PI) / 2;
    hl[k].push({ x, y, z, r: a, s: 0.92, c: new THREE.Color().setScalar(0.92 + r() * 0.14) });
    lights.push([x, z, 13, 0.6, ...warm]);
    q % 2 ? solidBox(x - 5, z - 6.5, x + 5, z + 6.5) : solidBox(x - 6.5, z - 5, x + 6.5, z + 5);
    if (r() < 0.45) chimneys.push([x + 2, y + 15, z]);
    const c = Math.cos(a), s = Math.sin(a), at = (u, w) => [x + u * c + w * s, z - u * s + w * c];
    for (const u of [-9.4, 9.4]) for (let i = -1; i <= 1; i++) {
      const [fx, fz] = at(u, i * 4.6);
      fe.push({ x: fx, z: fz, r: a + Math.PI / 2 });
    }
    const [jx, jz] = at(7.4, 4.6);
    jars.push({ x: jx, z: jz }, { x: jx + 1.5, z: jz + 0.6 });
  }
  const hm = voxMat(0.5);
  hl.forEach((l, k) => instanced(scene, house(k), hm, l, { name: 'teak house' }));
  place(scene, teaHouse(), hm, TEA[0], terrainY(TEA[0], TEA[1]), TEA[1], 'tea house', Math.PI);
  solidBox(TEA[0] - 9, TEA[1] - 6, TEA[0] + 9, TEA[1] + 6), lights.push([TEA[0], TEA[1], 16, 1, ...warm]), chimneys.push([TEA[0] - 5, terrainY(...TEA) + 17, TEA[1]]);
  instanced(scene, zayat(), hm, ZAYAT.map(([x, z, q]) => (lights.push([x, z, 14, 0.9, ...warm]), { x, z, y: terrainY(x, z), r: (q * Math.PI) / 2, s: 0.94 })), { name: 'rest pavilion' });
  const inLand = (o) => o.x > LO + 2 && o.x < HI - 2 && o.z > LO + 2 && o.z < HI - 2 && roadDist(o.x, o.z) > 0.6;
  instanced(scene, fence(), voxMat(0.4), fe.filter(inLand).map((o) => (block(o.x, o.z, 1), { ...o, y: terrainY(o.x, o.z) })), { name: 'fence' });

  // market: two rows either side of the southern road, more by the east road
  const stalls = [];
  for (const [x, z, a, k] of [[-9.5, 135, 1, 0], [-9.5, 143, 1, 1], [9.5, 135, 3, 2], [9.5, 143, 3, 3], [-17, 134.6, 2, 2], [18, 134.6, 2, 1], [135, -9.5, 0, 3], [143, -9.5, 0, 0], [135, 9.5, 2, 1], [143, 9.5, 2, 2], [134.8, 18, 3, 0], [134.8, -18, 3, 2]]) {
    stalls.push({ x, z, y: terrainY(x, z), r: (a * Math.PI) / 2, k });
    block(x, z, 5), solidBox(x - 3, z - 3, x + 3, z + 3), lights.push([x, z, 10, 0.85, ...warm]);
  }
  const sm = voxMat(0.36);
  for (let k = 0; k < 4; k++) instanced(scene, stall(k), sm, stalls.filter((s) => s.k === k), { name: 'market stall' });
  const bk = [];
  for (const s of stalls) for (const q of [-1, 1]) {
    const x = s.x + Math.cos(s.r) * q * 4.6, z = s.z - Math.sin(s.r) * q * 4.6;
    bk.push({ x, z, y: terrainY(x, z), r: q });
  }
  instanced(scene, basket(), voxMat(0.3), bk.filter(inLand), { name: 'basket' });
  instanced(scene, jar(), voxMat(0.3), jars.filter(inLand).map((o) => ({ ...o, y: terrainY(o.x, o.z) })), { name: 'water jar' });
  // jetties below the side gates' stairs
  const jt = [[58, 111.6, 0], [-58, 111.6, 0], [111.6, 58, 1], [111.6, -58, 1], [-111.6, 40, 1], [40, -111.6, 0]].map(([x, z, q]) => ({ x, z, y: WATER - 2.4, r: (q * Math.PI) / 2 }));
  instanced(scene, jetty(), voxMat(0.4), jt, { name: 'jetty' });

  // ---------------------------------------------------------------- trees
  const purple = [C.v1, C.v2, C.v3, C.l2], flame = [C.r1, C.r2, C.r3, C.l2], gold = [C.y1, C.y2, C.y3, C.l2];
  const kinds = {
    rain: [broad(3), 7.2], rain2: [broad(9, { trunk: 12 }), 7.2], banyan: [broad(21, { trunk: 8, spread: 8, size: 6, n: 8, dim: 19 }), 8],
    purple: [broad(5, { trunk: 8, spread: 4, size: 4, n: 5, pals: purple, under: GREENS, dim: 13, h: 28 }), 4.6],
    flame: [broad(12, { trunk: 7, spread: 5.4, size: 4.2, n: 6, pals: flame, under: GREENS, dim: 14, h: 26 }), 5],
    padauk: [broad(31, { trunk: 9, spread: 4.4, size: 4.4, n: 5, pals: gold, under: GREENS, dim: 14, h: 30 }), 4.8],
    young: [broad(44, { trunk: 7, spread: 3, size: 3.6, n: 4, dim: 11, h: 24 }), 3.6],
    toddy: [toddy(27, 4), 2.6], toddy2: [toddy(20, 7), 2.6], coco: [coco(22, 2), 3],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), trees = [];
  const clear = (x, z, rad) => {
    if (x < LO + rad * 0.7 || z < LO + rad * 0.7 || x > HI - rad * 0.7 || z > HI - rad * 0.7 || isOcc(x, z)) return false;
    for (let i = 0; i < 10; i++) if (isOcc(x + Math.cos(i * 0.628) * rad, z + Math.sin(i * 0.628) * rad)) return false;
    return true;
  };
  const plant = (k, x, z, s) => {
    const shade = 0.88 + r() * 0.24;
    const t = { x, z, y: terrainY(x, z) - 0.3, r: r() * 6.28, s, sy: s * (0.92 + r() * 0.2), c: new THREE.Color(shade * (0.96 + r() * 0.1), shade, shade * 0.95), k };
    lists[k].push(t), trees.push(t);
    block(x, z, kinds[k][1] * s * 0.72), solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  // the formal garden and the grounds inside the wall are planted by hand, in pairs
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (!(a > 0 && b < 0)) plant('purple', GARDEN.x + (a < 0 ? -7.4 : 12.4), GARDEN.z + b * 12.4, 0.62);
  for (const z of [-30, -50]) for (const s of [-1, 1]) plant('padauk', s * 61, z + 8, 0.7);
  for (const s of [-1, 1]) plant('toddy', s * 41, 60.5, 0.72), plant('toddy2', s * 42, -59, 0.8), plant('flame', s * 22, -60.5, 0.66);
  for (const [k, x, z, s] of [['flame', -59, 16, 0.75], ['young', -60, 2, 0.8], ['purple', -44, 22, 0.7], ['coco', -42, 8, 0.7], ['purple', -59, 30, 0.62], ['young', 60, -5, 0.8]]) plant(k, x, z, s);
  // a regular avenue along the promenade, palms by the water
  for (let s = 0; s < 4; s++) for (let t = -117; t <= 117; t += 13) {
    const [x, z] = [[t, 120.4], [120.4, -t], [-t, -120.4], [-120.4, t]][s];
    if (Math.abs(t) < 24 || isOcc(x, z) === 2) continue;
    if (!isOcc(x, z)) plant(['coco', 'purple', 'toddy'][Math.abs(Math.round(t / 13)) % 3], x, z, 0.62);
  }
  for (const [k, n, gap] of [['banyan', 4, 1], ['rain', 14, 0], ['rain2', 12, 0], ['flame', 14, 0], ['padauk', 13, 0], ['purple', 18, 0], ['toddy', 32, 0], ['toddy2', 28, 0], ['coco', 26, 0], ['young', 46, 0]]) {
    for (let i = 0, t = 0; i < n && t < 5000; t++) {
      const x = LO + r() * (HI - LO), z = LO + r() * (HI - LO), s = 0.74 + r() * 0.36;
      if (sq(x, z) < 131) continue;
      const hill = terrainY(x, z) > 24;
      if (hill && (k[0] === 't' || k === 'coco' || k === 'banyan')) continue;
      if (Math.hypot(x - PEAK.x, z - PEAK.z) < 13 || !clear(x, z, kinds[k][1] * s * 0.8 + gap)) continue;
      plant(k, x, z, s), i++;
    }
  }
  // the hill is forested right up to the pagodas
  for (let i = 0, t = 0; i < 190 && t < 9000; t++) {
    const x = LO + r() * 130, z = LO + r() * 130, y = terrainY(x, z);
    if (Math.max(-x, -z) < 132 || y < 17 || Math.hypot(x - PEAK.x, z - PEAK.z) < 12) continue;
    const k = r() < 0.5 ? 'young' : r() < 0.6 ? 'rain' : r() < 0.4 ? 'purple' : r() < 0.5 ? 'padauk' : 'flame', s = k === 'rain' ? 0.5 + r() * 0.16 : 0.55 + r() * 0.25;
    if (!clear(x, z, kinds[k][1] * s * 0.52)) continue;
    plant(k, x, z, s), i++;
  }
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']);
  for (const k in kinds) if (lists[k].length) lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), meshVox(halve(kinds[k][0]), 1), hiM, loM, lists[k], lod, `tree ${k}`, 80);

  // ---------------------------------------------------------------- ground cover
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries; i++) {
      const x = LO + 2 + r() * (HI - LO - 4), z = LO + 2 + r() * (HI - LO - 4);
      if (!isOcc(x, z)) fn(x, z, terrainY(x, z), fbm(x / 33, z / 33, 141, 3));
    }
  };
  const gl = [], rf = [], yf = [], bl = [], bp = [], br = [];
  scatter(9000, (x, z, y, m) => (m > 0.42 || r() < 0.4) && gl.push({ x, y, z, r: r() * 6.3, s: 0.7 + r() * 0.8 }));
  scatter(1700, (x, z, y, m) => m > 0.45 && (r() < 0.5 ? rf : yf).push({ x, y, z, r: r() * 6.3, s: 0.7 + r() * 0.5 }));
  scatter(1000, (x, z, y) => (r() < 0.6 ? bl : r() < 0.5 ? bp : br).push({ x, y: y - 0.2, z, r: r() * 6.3, s: 0.6 + r() * 0.7 }));
  // shrubs lean over the moat
  for (let i = 0; i < 260; i++) {
    const t = (r() - 0.5) * 230, s = Math.floor(r() * 4), d = M1 + 0.8;
    if (Math.abs(t) < 22) continue;
    const [x, z] = [[t, d], [d, -t], [-t, -d], [-d, t]][s];
    (i % 3 ? bl : i % 2 ? bp : br).push({ x, y: G0 - 0.4, z, r: r() * 6, s: 0.45 + r() * 0.4 });
  }
  for (let i = 0; i < 420; i++) {
    const t = (r() - 0.5) * 172, s = Math.floor(r() * 4), d = 86.6 + r();
    const [x, z] = [[t, d], [d, -t], [-t, -d], [-d, t]][s];
    if (Math.min(Math.abs(t), Math.abs(Math.abs(t) - 46)) > 10) (r() < 0.75 ? gl : r() < 0.5 ? rf : yf).push({ x, y: G0, z, r: r() * 6, s: 0.8 + r() * 0.5 });
  }
  // flower beds, hedges and clipped trees of the royal garden
  const hd = [], tp = [];
  for (const [g, R] of [[GARDEN, 15.2], [BELL, 11.6]]) for (let t = -R + 2; t <= R - 2; t += 3.9) for (const s of [-1, 1]) if (Math.abs(t) > 4) {
    hd.push({ x: g.x + t, y: G0, z: g.z + s * R }, { x: g.x + s * R, y: G0, z: g.z + t, r: Math.PI / 2 });
  }
  for (let i = 0; i < 88; i++) {
    const a = (i / 88) * 6.283, R = 11.2;
    if (Math.min(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) < 0.22) continue;
    if (Math.cos(a) > 0.35 && Math.sin(a) < -0.35) continue; // the pavilion's corner
    (Math.floor(i / 4) % 2 ? rf : yf).push({ x: GARDEN.x + Math.cos(a) * R, y: G0, z: GARDEN.z + Math.sin(a) * R, r: i, s: 0.95 });
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) tp.push({ x: GARDEN.x + s * 7.6, y: G0, z: GARDEN.z + t * 7.6 }), tp.push({ x: BELL.x + s * 9.6, y: G0, z: BELL.z + t * 5 });
  instanced(scene, hedge(), voxMat(0.5), hd.filter((h) => Math.abs(h.x) > (h.r === undefined ? 38.4 : 36.6)), { name: 'hedge' }); // keep the galleries clear
  instanced(scene, topiary(), voxMat(0.4), tp, { name: 'topiary' });
  const g1 = instanced(scene, tuft(C.l3, C.l1, C.l2), voxMat(0.28), gl, { cast: false, name: 'grass', layer: 1 });
  instanced(scene, flower(C.r1, C.pk), voxMat(0.26), rf, { cast: false, name: 'red flowers', layer: 1 });
  instanced(scene, flower(C.y1, C.w1), voxMat(0.26), yf, { cast: false, name: 'yellow flowers', layer: 1 });
  instanced(scene, bush(4), voxMat(0.42), bl, { name: 'shrub' });
  instanced(scene, bush(7, purple), voxMat(0.42), bp, { name: 'purple shrub' });
  instanced(scene, bush(8, [C.r3, C.r1, C.pk, C.l2]), voxMat(0.42), br, { name: 'red shrub' });
  // reeds at the water's edge
  const rl = [];
  for (let i = 0; i < 230; i++) {
    const t = (r() - 0.5) * 222, s = Math.floor(r() * 4), d = r() < 0.6 ? M1 - 0.9 - r() : 88.8 + r();
    if (Math.abs(t) < 22 || (d < 100 && Math.abs(t) > 86) || fbm(t / 14, s * 9, 7, 2) < 0.5) continue;
    const [x, z] = [[t, d], [d, -t], [-t, -d], [-d, t]][s];
    rl.push({ x, y: WATER - 0.9, z, r: r() * 6, s: 0.7 + r() * 0.5 });
  }
  instanced(scene, reeds(), voxMat(0.3, ['SWAY']), rl, { cast: false, name: 'reeds' });
  const dl = [];
  scatter(2400, (x, z, y) => dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.6 + r() * 1.1 }));
  const drifts = instanced(scene, drift(), voxMat(0.6, ['MOUND']), dl, { cast: false, name: 'snow drifts', layer: 1 });
  return { lights, lod, trees, chimneys, stalls, drifts, grass: [{ m: g1, n: gl.length }], flowers: [...rf, ...yf] };
}
