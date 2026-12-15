// The green of the Kachin hills and the stones of the rivers: hill pines and firs on the range,
// rain trees, figs and dipterocarps in the valley forest, clumps of bamboo along the streams,
// rubber trees in rows and fruit trees by the village, banana clumps, ferns, shrubs, grass and
// flowers; on the banks the shingle itself in real stones, white, grey, buff, dark and now and
// then green, driftwood, reeds.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, swayDepth, halve, rng, fbm, hash2 } from './voxel.js';
import { instanced, lodCells } from './build.js';
import { LO, HI, SEA, terrainY, slopeAt, isOcc, kindAt, K, block, solidBox } from './terrain.js';
import { nearestRiver, PEBBLES, VILLAGE, FIELDS, TOWN, MANAU, streamDist } from './layout.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), barkL: pal('#8a7058'), barkW: pal('#b8ab98'),
  n1: pal('#3f7046'), n2: pal('#2f5c3c'), n3: pal('#4f8653'), n4: pal('#23492f'),
  l1: pal('#5f8c3c'), l2: pal('#4c7432'), l3: pal('#7aa64b'), l4: pal('#3a5a29'),
  t1: pal('#5f8f45'), t2: pal('#4c7a38'), t3: pal('#78a756'), t4: pal('#3d652e'),
  d1: pal('#467a3c'), d2: pal('#386a33'), d3: pal('#5a8f48'), d4: pal('#2c5426'),
  f1: pal('#5a8a48'), f2: pal('#48743c'), f3: pal('#78a358'),
  b1: pal('#8fb34e'), b2: pal('#7aa043'), b3: pal('#a5c45c'), bs: pal('#9aa85a'), bsD: pal('#7e8c48'),
  r1: pal('#6c9a4c'), r2: pal('#5a8840'), r3: pal('#82ad5c'),
  fruitO: pal('#f0a02e'), fruitY: pal('#f2d040'), fruitR: pal('#d8463a'),
  pk: pal('#f08fae'), pk2: pal('#f7b9cc'), y1: pal('#f0c03a'), y3: pal('#ffdb6a'), w1: pal('#fbf3ea'), w2: pal('#f0e4d4'), rd: pal('#e8463a'), rd2: pal('#ff8a5a'), vi: pal('#9a7ad8'), vi2: pal('#c0a6f0'),
  snow: pal('#f4f9ff'), reed: pal('#8fa65a'), brown: pal('#7d5038'), moss: pal('#6b8c40'),
  st1: pal('#a9a69c'), st2: pal('#8b887e'), st3: pal('#c6c2b6'), drift: pal('#b9ad98'), driftD: pal('#9a8e7a'),
  rh: pal('#d8466a'), rh2: pal('#f07a96'),
};
const GREENS = [C.l1, C.l2, C.l3, C.l4], TROPIC = [C.t1, C.t2, C.t3, C.t4], PINE = [C.n1, C.n2, C.n3, C.n4], DIPT = [C.d1, C.d2, C.d3, C.d4], RUB = [C.r1, C.r2, C.r3, C.r2];

// ---------------------------------------------------------------- trees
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
function broad(seed, { trunk = 10, spread = 7, size = 5.4, n = 6, pals = GREENS, under = pals, dim = 17, h = 34, roots = 0, fruit = 0, bark = C.bark } = {}) {
  const v = new Vox(-dim, 0, -dim, dim, h, dim), r = rng(seed), bl = [];
  limb(v, [0, 0, 0], [0, trunk, 0], size > 5 ? 4 : 2, bark);
  if (size > 5) for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    for (let k = 0; k < 5; k++) v.box(Math.round(Math.cos(a) * (2 + k * 0.7)) - 1, 0, Math.round(Math.sin(a) * (2 + k * 0.7)) - 1, Math.round(Math.cos(a) * (2 + k * 0.7)), 3 - (k >> 1) - (k > 3 ? 1 : 0), Math.round(Math.sin(a) * (2 + k * 0.7)), k & 1 ? C.barkD : bark);
  }
  for (let i = 0; i < n; i++) {
    const a = (i * 6.28) / n + r() * 0.5, d = spread * (0.85 + r() * 0.4), y = trunk * 1.75 + r() * 4;
    limb(v, [0, trunk - 1, 0], [Math.cos(a) * d, y, Math.sin(a) * d], 2, C.barkD);
    bl.push([Math.cos(a) * d, y + 2, Math.sin(a) * d, size + r() * 1.6]);
    if (roots) for (let k = 0; k < 2; k++) {
      const x = Math.round(Math.cos(a + k * 0.4) * d * (0.6 + k * 0.4)), z = Math.round(Math.sin(a + k * 0.4) * d * (0.6 + k * 0.4));
      v.box(x, r() < 0.6 ? 0 : 6, z, x, Math.round(y), z, k ? C.bark : C.barkD);
    }
  }
  bl.push([0, trunk * 1.75 + size, 0, size * 1.3]);
  leafy(v, bl, r, pals, under);
  if (fruit) for (let i = 0; i < 26; i++) {
    const b = bl[i % bl.length], a = r() * 6.28, e = r() * 1.2;
    v.set(Math.round(b[0] + Math.cos(a) * b[3] * 0.95), Math.round(b[1] - e - 1), Math.round(b[2] + Math.sin(a) * b[3] * 0.95), fruit);
  }
  return v;
}
/** a tall emergent of the valley forest: a straight pale trunk, a crown held high */
function emergent(seed) {
  const v = new Vox(-18, 0, -18, 18, 62, 18), r = rng(seed);
  limb(v, [0, 0, 0], [0, 40, 0], 4, C.barkW);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    for (let k = 0; k < 6; k++) v.box(Math.round(Math.cos(a) * (2 + k)), 0, Math.round(Math.sin(a) * (2 + k)), Math.round(Math.cos(a) * (2 + k)), 5 - k, Math.round(Math.sin(a) * (2 + k)), C.barkL);
  }
  const bl = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + r(), d = 7 + r() * 4, y = 42 + r() * 6;
    limb(v, [0, 38, 0], [Math.cos(a) * d, y, Math.sin(a) * d], 2, C.barkW);
    bl.push([Math.cos(a) * d, y + 2, Math.sin(a) * d, 4.6 + r() * 1.4, 0.5]);
  }
  bl.push([0, 50, 0, 6.5, 0.5]);
  leafy(v, bl, r, DIPT);
  return v;
}
/** hill pine: a straight trunk, tiers of needles that narrow to the top */
function pine(ht, seed, snow = false) {
  const v = new Vox(-8, 0, -8, 8, ht + 2, 8), r = rng(seed);
  v.sq(1, 0, 6, C.barkD);
  for (let y = 4; y < ht; y++) {
    const t = (y - 4) / (ht - 4), tier = (y % 4) / 4, w = (1 - t) * 6.4 * (0.75 + tier * 0.4) + 0.6;
    v.disc(Math.max(0.8, w), y, y, (x, Y, z) => (x * x + z * z > (w - 1) ** 2 && r() < 0.25 ? 0 : snow && tier < 0.3 && x * x + z * z > (w - 2) ** 2 ? C.snow : hash2((x >> 1) + 9, (z >> 1) + Y * 5, seed) < 0.4 ? C.n2 : (Y + x) % 5 === 0 ? C.n3 : C.n1));
  }
  v.box(0, ht, 0, 0, ht + 1, 0, C.n3);
  return v;
}
/** a clump of bamboo: green canes, ringed, arching out under their own weight */
function bamboo(seed) {
  const v = new Vox(-14, 0, -14, 14, 48, 14), r = rng(seed);
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.28, d0 = r() * 3, ht = 26 + r() * 16, lean = 0.12 + r() * 0.22;
    for (let y = 0; y < ht; y++) {
      const t = y / ht, x = Math.cos(a) * (d0 + t * t * ht * lean), z = Math.sin(a) * (d0 + t * t * ht * lean);
      v.set(Math.round(x), y, Math.round(z), y % 6 === 5 ? C.bsD : C.bs);
      // leaves in sprays along the upper half
      if (t > 0.4 && y % 3 === 0) for (let k = 0; k < 3; k++) {
        const b = a + (r() - 0.5) * 2.4, L = 2 + r() * 3;
        for (let s = 1; s < L; s++) v.set(Math.round(x + Math.cos(b) * s), Math.round(y - s * 0.4), Math.round(z + Math.sin(b) * s), [C.b1, C.b2, C.b3][(s + k) % 3]);
      }
    }
  }
  return v;
}
/** a rubber tree of the plantations: a slim grey trunk, a light crown, a cup tapped on its bark */
function rubber(seed) {
  const v = broad(seed, { trunk: 14, spread: 4, size: 3.8, n: 4, pals: RUB, dim: 12, h: 36, bark: C.barkW });
  v.set(1, 5, 0, C.w1);
  for (let y = 6; y < 9; y++) v.set(1, y + (y & 1), 0, C.brown);
  return v;
}
const small = (w, h, s, fn) => {
  const v = new Vox(-w, 0, -w, w, h, w);
  fn(v);
  return meshVox(v, s, { bottom: false });
};
const bush = (seed, pals = GREENS) => small(6, 8, 0.42, (v) => leafy(v, [[0, 2, 0, 4, 0.8], [2, 3, 1, 3, 0.8], [-2, 2, -1, 3, 0.8]], rng(seed), pals, GREENS));
const rhodo = () => small(6, 8, 0.42, (v) => leafy(v, [[0, 2, 0, 4, 0.8], [2, 3, 1, 3, 0.8], [-2, 2, -1, 3, 0.8]], rng(9), [C.rh, C.n2, C.rh2, C.n4], PINE));
const tuft = (a, b, c) => small(4, 7, 0.28, (v) => [[0, 0, 5], [-2, 0, 3], [1, 1, 4], [-1, -2, 3], [2, -1, 2], [0, 2, 3], [-3, 2, 1]].forEach(([x, z, h]) => v.box(x, 0, z, x, h, z, h > 3 ? a : h > 2 ? b : c)));
const flower = (a, b) => small(4, 8, 0.26, (v) => [[0, 0, 5], [-3, 1, 3], [2, 2, 4], [1, -3, 3], [-2, -2, 4]].forEach(([x, z, h], i) => {
  v.box(x, 0, z, x, h - 1, z, C.l2);
  const c = i % 2 ? a : b;
  v.set(x, h, z, c), v.set(x + 1, h, z, c), v.set(x - 1, h, z, c), v.set(x, h, z + 1, c), v.set(x, h, z - 1, c), v.set(x, h + 1, z, C.y3);
}));
const reeds = () => small(5, 16, 0.3, (v) => [[0, 0, 13], [-2, 1, 10], [2, -1, 11], [1, 2, 8], [-1, -2, 12], [3, 1, 7], [-3, -1, 8]].forEach(([x, z, h]) => (v.box(x, 0, z, x, h, z, h > 10 ? C.reed : C.l2), h > 9 && v.box(x, h - 2, z, x, h, z, C.brown))));
const drift = () => small(8, 4, 0.6, (v) => (v.ell(0, 0, 0, 7, 2.4, 5, C.snow), v.ell(3, 0, 2, 4, 1.8, 4, C.snow), v.ell(-3, 0, -2, 4, 1.6, 4, C.snow)));
const boulder = (seed) => {
  const v = new Vox(-6, -2, -6, 6, 7, 6), r = rng(seed);
  for (const [x, y, z, a, b, c] of [[0, 1, 0, 5, 3.6, 4], [2, 2, 1, 3, 3.4, 3.4], [-2, 1, -2, 3.4, 2.6, 3]]) v.ell(x, y, z, a, b, c, (X, Y, Z, p, q) => (q > 0.5 && r() < 0.4 ? C.moss : r() < 0.3 ? C.st2 : r() < 0.4 ? C.st3 : C.st1));
  return meshVox(v, 0.5);
};
function banana(seed) {
  const v = new Vox(-12, 0, -12, 12, 26, 12), r = rng(seed);
  for (let k = 0; k < 3; k++) {
    const ox = k ? Math.round((r() - 0.5) * 8) : 0, oz = k ? Math.round((r() - 0.5) * 8) : 0, h = 10 + Math.round(r() * 5) - k * 2;
    v.box(ox - 1, 0, oz - 1, ox, h, oz, k ? C.l2 : C.t2);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + k, L = 8 + r() * 3;
      for (let t = 1; t < L; t += 0.5) {
        const X = ox + Math.cos(a) * t, Z = oz + Math.sin(a) * t, y = h + Math.sin(Math.min(1, t / L * 1.6) * 2.2) * 3 - (t / L) ** 2 * 5;
        const w = Math.sin((t / L) * Math.PI) * 2.2;
        for (let s = -w; s <= w; s += 0.7) if (r() > 0.12) v.set(Math.round(X - Math.sin(a) * s), Math.round(y), Math.round(Z + Math.cos(a) * s), s > 0 ? C.l3 : C.l1);
      }
    }
    if (!k) v.box(ox + 1, h - 5, oz + 1, ox + 2, h - 2, oz + 2, C.y1), v.box(ox + 1, h - 7, oz + 1, ox + 1, h - 6, oz + 1, C.brown);
  }
  return v;
}
const fern = () => small(7, 6, 0.3, (v) => {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    for (let t = 1; t < 7; t++) v.set(Math.round(Math.cos(a) * t), Math.round(Math.sin(Math.min(1, t / 4) * 1.6) * 3 - (t > 4 ? t - 4 : 0)), Math.round(Math.sin(a) * t), t % 2 ? C.f1 : C.f3);
  }
});
const driftwood = () => small(12, 3, 0.3, (v) => {
  for (let x = -11; x < 11; x++) v.box(x, 0, Math.round(Math.sin(x * 0.3)), x, 1, Math.round(Math.sin(x * 0.3)) + 1, x % 4 ? C.drift : C.driftD);
  v.box(4, 0, 2, 5, 1, 6, C.drift), v.box(-6, 1, -1, -5, 4, 0, C.driftD);
});

// ---------------------------------------------------------------- pebbles
/** the colours of the shingle: [colour, share]; green ones are rare */
export const STONES = [
  { id: 'white', c: '#ece8de', w: 30 }, { id: 'grey', c: '#a8a49a', w: 24 }, { id: 'buff', c: '#d9c9a2', w: 16 }, { id: 'dark', c: '#55524c', w: 12 },
  { id: 'rust', c: '#b07a54', w: 6 }, { id: 'banded', c: '#c9bfae', w: 6 }, { id: 'green', c: '#6aa883', w: 1.6 },
];
const pickStone = (q) => {
  let t = q * STONES.reduce((a, s) => a + s.w, 0);
  for (const s of STONES) if ((t -= s.w) < 0) return s;
  return STONES[0];
};

export function buildNature(scene, dense = 1) {
  const r = rng(77), lod = [];
  const kinds = {
    rain: [broad(3, { trunk: 12, pals: TROPIC }), 7, 'tree'], fig: [broad(27, { trunk: 11, spread: 8, size: 5.8, n: 8, pals: GREENS, dim: 19, h: 36, roots: 1 }), 8, 'tree'],
    tall: [emergent(5), 8, 'tree'], dark: [broad(14, { trunk: 9, spread: 4, size: 4.6, n: 5, pals: PINE, dim: 14, h: 32 }), 4.4, 'tree'],
    pine: [pine(36, 4), 3, 'tree'], pine2: [pine(28, 8), 2.6, 'tree'], fir: [pine(32, 12, true), 2.8, 'tree'],
    young: [broad(44, { trunk: 7, spread: 3, size: 3.6, n: 4, dim: 11, h: 24 }), 3.4, 'mid'],
    flame: [broad(31, { trunk: 8, spread: 5, size: 4, n: 6, pals: [pal('#e0503a'), pal('#c8402e'), pal('#f07a4a'), C.l2], under: GREENS, dim: 14, h: 28 }), 4.6, 'mid'],
    mango: [broad(61, { trunk: 7, spread: 4, size: 4.2, n: 5, pals: DIPT, dim: 13, h: 26, fruit: C.fruitO }), 4, 'mid'], orange: [broad(71, { trunk: 6, spread: 3, size: 3.6, n: 4, pals: GREENS, dim: 11, h: 22, fruit: C.fruitY }), 3.4, 'mid'],
    bamboo: [bamboo(5), 4.5, 'mid'], rubber: [rubber(8), 3, 'mid'], banana: [banana(5), 3, 'shrub'],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), trees = [], count = { trees: 0, mid: 0 };
  const clear = (x, z, rad) => {
    if (x < LO + 3 || z < LO + 3 || x > HI - 3 || z > HI - 3 || isOcc(x, z)) return false;
    for (let i = 0; i < 8; i++) if (isOcc(x + Math.cos(i * 0.785) * rad, z + Math.sin(i * 0.785) * rad) === 2) return false;
    return true;
  };
  const plant = (k, x, z, s, y = terrainY(x, z) - 0.4) => {
    const shade = 0.88 + r() * 0.22;
    const t = { x, z, y, r: r() * 6.28, s, sy: s * (0.92 + r() * 0.18), c: new THREE.Color(shade * (0.95 + r() * 0.1), shade, shade * 0.95), k };
    lists[k].push(t), trees.push(t);
    if (kinds[k][2] === 'tree') count.trees++;
    else if (kinds[k][2] === 'mid') count.mid++;
    block(x, z, Math.max(1, kinds[k][1] * s * 0.45));
    solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  const tries = (n, k, s0, ds, ok, rad = 1, slope = 2.2) => {
    n = Math.round(n * Math.min(1, 0.4 + dense * 0.6));
    for (let i = 0, t = 0; i < n && t < n * 80; t++) {
      const x = LO + 4 + r() * (HI - LO - 8), z = LO + 4 + r() * (HI - LO - 8), y = terrainY(x, z), kk = kindAt(x, z);
      if (y < SEA + 2.4 || !ok(y, kk, x, z) || slopeAt(x, z) > slope) continue;
      const s = s0 + r() * ds;
      if (!clear(x, z, kinds[k][1] * s * rad)) continue;
      plant(k, x, z, s, y - 0.4), i++;
    }
  };
  const forest = (k) => k === K.FOREST;
  // ---- the valley forest and the hills
  tries(150, 'rain', 0.6, 0.3, (y, k) => forest(k) && y < 34, 0.55);
  tries(50, 'fig', 0.6, 0.25, (y, k) => forest(k) && y < 24, 0.6);
  tries(34, 'tall', 0.62, 0.22, (y, k) => forest(k) && y < 30, 0.5);
  tries(70, 'dark', 0.6, 0.3, (y, k) => (forest(k) && y > 14) || k === K.PINE, 0.5);
  // ---- the range: pines up to the rock, firs with snow on their tiers near the snow line
  tries(150, 'pine', 0.6, 0.35, (y, k) => k === K.PINE || (forest(k) && y > 22), 0.45, 2.6);
  tries(90, 'pine2', 0.55, 0.3, (y, k) => k === K.PINE || (k === K.ROCK && y < 50), 0.45, 2.8);
  tries(60, 'fir', 0.55, 0.3, (y, k) => (k === K.PINE || k === K.ROCK) && y > 36, 0.45, 2.8);
  // ---- bamboo along the streams and the river banks, fruit and rubber by the village
  tries(90, 'bamboo', 0.55, 0.35, (y, k, x, z) => (forest(k) || k === K.GRASS || k === K.MEADOW) && (streamDist(x, z) < 14 || nearestRiver(x, z).e < 16) && y < 30, 0.5);
  tries(50, 'bamboo', 0.55, 0.3, (y, k, x, z) => k === K.MEADOW, 0.6);
  for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) {
    // a small plantation of rubber in rows beside the fields
    const x = FIELDS.x + 40 + row * 4.5, z = FIELDS.z - 34 + i * 4.2 + (row & 1) * 2;
    if (kindAt(x, z) !== K.PADDY && terrainY(x, z) > SEA + 2.6 && clear(x, z, 1.4) && slopeAt(x, z) < 1.6) plant('rubber', x, z, 0.6 + r() * 0.1);
  }
  tries(40, 'mango', 0.55, 0.25, (y, k, x, z) => (k === K.MEADOW || k === K.GRASS) && Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 58, 0.7);
  tries(30, 'orange', 0.55, 0.25, (y, k, x, z) => (k === K.MEADOW || k === K.GRASS) && Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 58, 0.7);
  tries(50, 'banana', 0.6, 0.3, (y, k, x, z) => k === K.MEADOW || (k === K.TOWN && Math.hypot(x - TOWN.x, z - TOWN.z) < 70 && r() < 0.4) || (forest(k) && y < 10), 0.7);
  tries(26, 'flame', 0.5, 0.2, (y, k) => k === K.TOWN || k === K.GRASS, 0.9);
  tries(90, 'young', 0.55, 0.3, (y, k) => k === K.GRASS || k === K.MEADOW || (forest(k) && y < 16), 0.8);
  tries(40, 'young', 0.5, 0.25, (y, k, x, z) => k === K.TOWN && Math.hypot(x - MANAU.x, z - MANAU.z) > 30, 0.8);
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']), bm = voxMat(0.5, ['SWAY'], { flex: 2.6 });
  const dep = [swayDepth(1), swayDepth(2.6)];
  for (const k in kinds) if (lists[k].length) {
    const soft = k === 'bamboo', n0 = lod.length;
    lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), meshVox(halve(kinds[k][0]), 1), soft ? bm : hiM, soft ? bm : loM, lists[k], lod, `tree ${k}`, 80);
    for (const c of lod.slice(n0)) c.hi.customDepthMaterial = c.lo.customDepthMaterial = dep[soft ? 1 : 0];
  }

  // ---------------------------------------------------------------- the small green
  const g = (l, x, y, z, s, ds) => l.push({ x, y, z, r: r() * 6.3, s: s + r() * ds });
  const gl = [], F = [[], [], [], [], []], wild = [], fe = [], rh = [], bd = [[], []], rd = [], dw = [];
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries * dense; i++) {
      const x = LO + 3 + r() * (HI - LO - 6), z = LO + 3 + r() * (HI - LO - 6);
      if (isOcc(x, z) === 2) continue;
      const y = terrainY(x, z);
      if (y > SEA + 0.2 && slopeAt(x, z, 1) < 2.2) fn(x, z, y, kindAt(x, z), fbm(x / 33, z / 33, 141, 3));
    }
  };
  const green = (k) => k === K.GRASS || k === K.FOREST || k === K.MEADOW || k === K.PINE || (k === K.TOWN && r() < 0.12);
  scatter(34000, (x, z, y, k, m) => green(k) && !isOcc(x, z) && (m > 0.36 || r() < 0.55) && g(gl, x, y, z, k === K.FOREST ? 0.7 : 0.45, 0.4));
  scatter(30000, (x, z, y, k, m) => (k === K.GRASS || k === K.MEADOW || (k === K.FOREST && r() < 0.3)) && !isOcc(x, z) && m > 0.34 && g(F[Math.floor(r() * 5)], x, y, z, 0.5, 0.35));
  scatter(8000, (x, z, y, k) => (k === K.FOREST || (k === K.GRASS && r() < 0.4) || (k === K.PINE && r() < 0.5)) && !isOcc(x, z) && g(wild, x, y - 0.2, z, 0.55, 0.6));
  scatter(3000, (x, z, y, k) => (k === K.FOREST || k === K.PINE) && g(fe, x, y, z, 0.6, 0.5));
  scatter(1600, (x, z, y, k) => (k === K.PINE || k === K.ROCK) && y > 26 && g(rh, x, y - 0.2, z, 0.5, 0.4));
  scatter(900, (x, z, y, k) => (k === K.ROCK || k === K.CLIFF || (k === K.FOREST && y > 20) || (k === K.SHINGLE && r() < 0.03)) && g(bd[r() < 0.5 ? 0 : 1], x, y - 0.3, z, 0.35, 0.6));
  scatter(5000, (x, z, y, k) => {
    // reeds at the water's edge, driftwood thrown up on the shingle
    const e = nearestRiver(x, z).e;
    if (e > 0 && e < 4 && y < SEA + 2.4 && k !== K.TOWN && r() < 0.35) g(rd, x, y, z, 0.6, 0.4);
    else if (k === K.SHINGLE && y > SEA + 0.6 && r() < 0.05) g(dw, x, y, z, 0.6, 0.5);
  });
  const ig = (geo, mat, l, name, o = {}) => instanced(scene, geo, mat, l, { name, ...o });
  const gm = ig(tuft(C.l3, C.l1, C.l2), voxMat(0.28, ['SWAY'], { flex: 30 }), gl, 'grass', { cast: false, layer: 1 });
  const fm = voxMat(0.26, ['SWAY'], { flex: 24 });
  const fcol = [[C.pk, C.pk2], [C.y1, C.y3], [C.rd, C.rd2], [C.w1, C.w2], [C.vi, C.vi2]];
  F.forEach((l, i) => ig(flower(...fcol[i]), fm, l, 'flowers', { cast: false, layer: 1 }));
  ig(bush(4, TROPIC), voxMat(0.42, ['SWAY'], { flex: 8 }), wild, 'shrub');
  ig(rhodo(), voxMat(0.42, ['SWAY'], { flex: 8 }), rh, 'rhododendron');
  ig(fern(), voxMat(0.3, ['SWAY'], { flex: 10 }), fe, 'fern', { cast: false });
  bd.forEach((l, k) => ig(boulder(k + 2), voxMat(0.5), l, 'rock'));
  ig(reeds(), voxMat(0.3, ['SWAY'], { flex: 14 }), rd, 'reeds', { cast: false });
  ig(driftwood(), voxMat(0.3), dw, 'driftwood');

  // ---------------------------------------------------------------- the shingle, stone by stone
  // real rounded stones, coloured one by one; the ones under the water show through it
  const stones = [];
  const S = 3800 * Math.min(1, 0.4 + dense * 0.6);
  for (let i = 0, t = 0; stones.length < S && t < S * 30; t++) {
    const near = r() < 0.55, x = near ? PEBBLES.x + (r() - 0.5) * PEBBLES.r * 2.6 : LO + 3 + r() * (HI - LO - 6), z = near ? PEBBLES.z + (r() - 0.5) * PEBBLES.r * 2.6 : LO + 3 + r() * (HI - LO - 6);
    if (kindAt(x, z) !== K.SHINGLE) continue;
    const y = terrainY(x, z);
    if (y < SEA - 3.5) continue;
    const s = pickStone(r()), big = r() < 0.08;
    stones.push({ x, y: y + 0.02, z, r: r() * 6.28, s: (big ? 0.55 : 0.18) + r() * (big ? 0.45 : 0.22), kind: s.id, c: new THREE.Color(s.c).multiplyScalar(0.9 + r() * 0.2), i: stones.length });
  }
  const stoneGeo = new THREE.IcosahedronGeometry(1, 1);
  stoneGeo.scale(1, 0.48, 0.78);
  const pos = stoneGeo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (1 + hash2(k, 1, 3) * 0.12), pos.getY(k) * (1 + hash2(k, 2, 3) * 0.2), pos.getZ(k));
  stoneGeo.computeVertexNormals();
  const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, flatShading: false });
  stoneMat.onBeforeCompile = (sh) => {
    // wet stones below the water line darken and shine; the dry ones are chalky
    sh.uniforms.uSea = { value: 0 };
    stoneMat.userData.sh = sh;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uSea; varying vec3 vWp;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n float wetS = smoothstep(0.3, -0.2, vWp.y - uSea); diffuseColor.rgb *= 1.0 - wetS * 0.35;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.18, wetS);');
  };
  const sm = ig(stoneGeo, stoneMat, stones, 'pebbles', { cast: false });
  sm.instanceColor.needsUpdate = true;

  const dl = [];
  scatter(2600, (x, z, y) => slopeAt(x, z) < 1.2 && dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.5 + r() * 0.9 }));
  const drifts = ig(drift(), voxMat(0.6, ['MOUND']), dl, 'snow drifts', { cast: false, layer: 1 });
  drifts.visible = false;
  return {
    lod, trees, drifts, stones, stoneMesh: sm, stoneMat,
    count: { ...count, shrubs: wild.length + fe.length + rh.length + lists.banana.length, grass: gl.length, flowers: F.reduce((a, l) => a + l.length, 0) },
    grass: [{ m: gm, n: gl.length }], flowers: F.flat(),
  };
}
