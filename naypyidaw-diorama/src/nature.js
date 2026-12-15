// The garden: palms in rows, bodhi and rain trees, yellow padauk, clipped shrubs and hedges,
// ring beds of flowers, lawns, boulders and reeds by the water, woods on the low hills behind.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, swayDepth, halve, rng, fbm, hash2 } from './voxel.js';
import { instanced, lodCells } from './build.js';
import { openWay, AVE_LAMPS, G0, PLAZA_Y, LO, HI, WATER, TERR, PLAZA, AVE, GARDEN, POOLS, BODHI, STUPAS, COLS, ROWS, FIELD_W, FIELD_D, PITCH, LAKE, DECKS, ISLE, lakeSD, terrainY, slopeAt, isOcc, wetAt, bankAt, block, solidBox } from './terrain.js';
import { filmEye, FILM_LEN } from './camera.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), palm: pal('#9a8467'), palmD: pal('#7d6a52'), palmL: pal('#b39d7e'),
  n1: pal('#4c8048'), n2: pal('#376b45'), n3: pal('#629a55'), n4: pal('#28553c'),
  l1: pal('#5f8c3c'), l2: pal('#4c7432'), l3: pal('#7aa64b'), l4: pal('#3a5a29'),
  t1: pal('#6c9149'), t2: pal('#577a3b'), t3: pal('#86a95a'), t4: pal('#456032'),
  f1: pal('#5a8a48'), f2: pal('#48743c'), f3: pal('#78a358'), nut: pal('#b98a3c'),
  box1: pal('#4f8243'), box2: pal('#5f9550'), box3: pal('#437038'),
  pk: pal('#f08fae'), pk2: pal('#f7b9cc'), y1: pal('#f0c03a'), y3: pal('#ffdb6a'), w1: pal('#fbf3ea'), w2: pal('#f0e4d4'),
  snow: pal('#f4f9ff'), reed: pal('#7f9c4c'), brown: pal('#7d5038'), moss: pal('#6b8c40'),
  st1: pal('#a9a69c'), st2: pal('#8b887e'), st3: pal('#c6c2b6'), ice: pal('#dff2ff', { s: 0 }), iceD: pal('#b4dcf2', { s: 0 }),
};
const GREENS = [C.l1, C.l2, C.l3, C.l4], TROPIC = [C.t1, C.t2, C.t3, C.t4], PINE = [C.n1, C.n2, C.n3, C.n4];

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
function broad(seed, { trunk = 10, spread = 7, size = 5.4, n = 6, pals = GREENS, under = pals, dim = 17, h = 34, roots = 0 } = {}) {
  const v = new Vox(-dim, 0, -dim, dim, h, dim), r = rng(seed), bl = [];
  limb(v, [0, 0, 0], [0, trunk, 0], size > 5 ? 4 : 2, C.bark);
  if (size > 5) for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    for (let k = 0; k < 5; k++) v.box(Math.round(Math.cos(a) * (2 + k * 0.7)) - 1, 0, Math.round(Math.sin(a) * (2 + k * 0.7)) - 1, Math.round(Math.cos(a) * (2 + k * 0.7)), 3 - (k >> 1) - (k > 3 ? 1 : 0), Math.round(Math.sin(a) * (2 + k * 0.7)), k & 1 ? C.barkD : C.bark);
  }
  for (let i = 0; i < n; i++) {
    const a = (i * 6.28) / n + r() * 0.5, d = spread * (0.85 + r() * 0.4), y = trunk * 1.75 + r() * 4;
    limb(v, [0, trunk - 1, 0], [Math.cos(a) * d, y, Math.sin(a) * d], 2, C.barkD);
    bl.push([Math.cos(a) * d, y + 2, Math.sin(a) * d, size + r() * 1.6]);
    // aerial roots of the old fig
    if (roots) for (let k = 0; k < 2; k++) {
      const x = Math.round(Math.cos(a + k * 0.4) * d * (0.6 + k * 0.4)), z = Math.round(Math.sin(a + k * 0.4) * d * (0.6 + k * 0.4));
      v.box(x, r() < 0.6 ? 0 : 6, z, x, Math.round(y), z, k ? C.bark : C.barkD);
    }
  }
  bl.push([0, trunk * 1.75 + size, 0, size * 1.3]);
  leafy(v, bl, r, pals, under);
  return v;
}
/** narrow hill evergreen */
function cypress(ht, seed) {
  const v = new Vox(-7, 0, -7, 7, ht + 2, 7), r = rng(seed);
  v.sq(1, 0, 5, C.barkD);
  for (let y = 3; y < ht; y++) {
    const t = (y - 3) / (ht - 3), w = 5.2 * Math.sin(Math.PI * (0.16 + t * 0.82)) * (0.9 + 0.2 * Math.sin(y * 1.3)) + 0.6;
    v.disc(Math.max(0.8, w), y, y, (x, Y, z) => (x * x + z * z > (w - 1) ** 2 && r() < 0.22 ? 0 : hash2((x >> 1) + 9, (z >> 1) + Y * 5, seed) < 0.4 ? C.n2 : (Y + x) % 5 === 0 ? C.n3 : C.n1));
  }
  return v;
}
/** royal or coconut palm: ringed grey trunk, arching feathers */
function palm(seed, ht, lean = 0) {
  const v = new Vox(-14, 0, -14, 14, ht + 12, 14), r = rng(seed), at = (y) => Math.round(lean * (y / ht) ** 2);
  for (let y = 0; y < ht; y++) v.sq(y < 3 ? 2 : 1, y, y, y % 3 === 2 ? C.palmD : y % 3 ? C.palm : C.palmL, at(y), 0);
  const x0 = at(ht);
  if (!lean) v.sq(1, ht, ht + 3, C.f1, x0, 0);
  else for (const [a, b] of [[-2, 0], [1, 1], [0, -2], [1, -1]]) v.box(x0 + a, ht - 2, b, x0 + a, ht - 1, b, C.nut);
  const top = ht + (lean ? 0 : 3);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, L = 10 + r() * 2.5, up = i < 4 ? 1 : i < 9 ? 0.55 : 0.15;
    for (let t = 0; t < L; t += 0.5) {
      const k = t / L, y = top + up * 7 * Math.sin(Math.min(1, k * 1.4) * 1.57) - k * k * (11 - up * 4), X = x0 + Math.cos(a) * t, Z = Math.sin(a) * t;
      v.set(Math.round(X), Math.round(y), Math.round(Z), C.f3);
      const w = Math.sin(Math.min(1, k * 1.15) * 3.0) * 2.4;
      for (let s = 1; s <= w; s++) for (const q of [-1, 1]) v.set(Math.round(X - Math.sin(a) * s * q), Math.round(y - s * 0.6), Math.round(Z + Math.cos(a) * s * q), s > 1 ? C.f2 : C.f1);
    }
  }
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
const reeds = () => small(5, 16, 0.3, (v) => [[0, 0, 13], [-2, 1, 10], [2, -1, 11], [1, 2, 8], [-1, -2, 12], [3, 1, 7], [-3, -1, 8]].forEach(([x, z, h]) => (v.box(x, 0, z, x, h, z, h > 10 ? C.reed : C.l2), h > 9 && v.box(x, h - 2, z, x, h, z, C.brown))));
const drift = () => small(8, 4, 0.6, (v) => (v.ell(0, 0, 0, 7, 2.4, 5, C.snow), v.ell(3, 0, 2, 4, 1.8, 4, C.snow), v.ell(-3, 0, -2, 4, 1.6, 4, C.snow)));
const boulder = (seed) => {
  const v = new Vox(-6, -2, -6, 6, 7, 6), r = rng(seed);
  for (const [x, y, z, a, b, c] of [[0, 1, 0, 5, 3.6, 4], [2, 2, 1, 3, 3.4, 3.4], [-2, 1, -2, 3.4, 2.6, 3]]) v.ell(x, y, z, a, b, c, (X, Y, Z, p, q) => (q > 0.5 && r() < 0.4 ? C.moss : r() < 0.3 ? C.st2 : r() < 0.4 ? C.st3 : C.st1));
  return meshVox(v, 0.5);
};
const crystal = () => small(5, 12, 0.3, (v) => [[0, 0, 10], [2, 1, 7], [-3, 1, 6], [0, -3, 5], [-1, 3, 4]].forEach(([x, z, h]) => (v.box(x, 0, z, x + 1, h - 2, z + 1, C.iceD), v.box(x, h - 1, z, x, h, z, C.ice))));

/** clipped shrubs: a ball, a cone, a length of hedge */
const ball = () => small(6, 10, 0.34, (v) => (v.box(-1, 0, -1, 0, 1, 0, C.barkD), v.ell(0, 4.6, 0, 4.6, 4.2, 4.6, (x, y, z) => [C.box1, C.box2, C.box3, C.box1][(x * 7 + y * 3 + z * 5) & 3])));
const cone = () => small(5, 18, 0.34, (v) => {
  for (let y = 1; y < 16; y++) v.disc(4.2 * (1 - (y - 1) / 16) + 0.4, y, y, (x, Y, z) => [C.box1, C.box2, C.box3, C.box1][(x * 7 + Y * 3 + z * 5) & 3]);
});
const hedge = () => {
  const v = new Vox(-6, 0, -2, 6, 5, 2);
  v.box(-6, 0, -2, 5, 3, 1, (x, y, z) => [C.box1, C.box2, C.box3, C.box1][(x * 7 + y * 3 + z * 5) & 3]);
  return meshVox(v, 0.34, { bottom: false });
};

export function buildNature(scene, dense = 1) {
  const r = rng(77), lod = [];
  const B = true, S = false; // counted as a large or a middle-sized tree
  const kinds = {
    rain: [broad(3), 7, B], tropic: [broad(9, { trunk: 12, pals: TROPIC }), 6.8, B],
    bodhi: [broad(27, { trunk: 10, spread: 8, size: 5.8, n: 8, pals: TROPIC, dim: 19, h: 36 }), 8, B],
    evergreen: [broad(14, { trunk: 9, spread: 4, size: 4.6, n: 5, pals: PINE, dim: 14, h: 32 }), 4.4, B],
    cypress: [cypress(26, 4), 2.6, S], young: [broad(44, { trunk: 7, spread: 3, size: 3.6, n: 4, dim: 11, h: 24 }), 3.4, S],
    padauk: [broad(31, { trunk: 9, spread: 4.4, size: 4.2, n: 5, pals: [C.y1, C.y1, C.y3, C.l2], under: GREENS, dim: 14, h: 30 }), 4.4, S],
    frangipani: [broad(12, { trunk: 6, spread: 4.2, size: 3.6, n: 6, pals: [C.w1, C.l1, C.w2, C.l2], under: GREENS, dim: 13, h: 24 }), 4, S],
    royal: [palm(4, 30), 2.2, 'palm'], coconut: [palm(9, 27, 5), 2.2, 'palm'],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), trees = [], count = { large: 0, middle: 0, palm: 0 };
  const clear = (x, z, rad) => {
    if (x < LO + rad * 0.8 || z < LO + rad * 0.8 || x > HI - rad * 0.8 || z > HI - rad * 0.8 || isOcc(x, z)) return false;
    for (let i = 0; i < 10; i++) if (isOcc(x + Math.cos(i * 0.628) * rad, z + Math.sin(i * 0.628) * rad)) return false;
    return true;
  };
  const plant = (k, x, z, s) => {
    const shade = 0.88 + r() * 0.22;
    const t = { x, z, y: terrainY(x, z) - 0.4, r: r() * 6.28, s, sy: s * (0.92 + r() * 0.18), c: new THREE.Color(shade * (0.95 + r() * 0.1), shade, shade * 0.95), k };
    lists[k].push(t), trees.push(t), count[kinds[k][2] === 'palm' ? 'palm' : kinds[k][2] ? 'large' : 'middle']++;
    block(x, z, Math.max(1.2, kinds[k][1] * s * 0.55)), solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  // a row of palms on either side of the plaza and round both gardens, everything mirrored
  for (const s of [-1, 1]) {
    for (let z = -116; z < -44; z += 9) plant('royal', s * 54.6, z, 0.78 + r() * 0.08);
    for (const x of [64, 72, 88, 96, 112, 120, 136, 144]) if (!isOcc(s * x, -18.5)) plant('coconut', s * x, -18.5, 0.74 + r() * 0.1);
    for (let z = -114; z < -30; z += 8.6) plant('royal', s * 154.6, z, 0.74 + r() * 0.1);
    for (let z = 24; z < 146; z += 10.4) if (Math.abs(z - 60) > 3) plant('royal', s * 156.4, z, 0.62 + r() * 0.08);
    for (const x of [65, 77, 89, 101, 113, 125, 137, 147]) plant('royal', s * x, 4.4, 0.66 + r() * 0.08);
  }
  for (const [x, z] of BODHI) plant('bodhi', x, z, Math.abs(x) < 60 ? 0.62 : 0.7 + r() * 0.12);
  // nothing may grow where the film camera flies
  const lane = [];
  for (let t = 0; t < FILM_LEN; t += 0.35) {
    const p = filmEye(t), e = p.eye, d = p.at, l = Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z);
    for (const u of [0, 7, 14, 21]) lane.push([e.x + ((d.x - e.x) * u) / l, e.y + ((d.y - e.y) * u) / l, e.z + ((d.z - e.z) * u) / l, 2]);
  }
  const inLane = (x, z, y, rad, top) => lane.some((q) => top > q[1] - 2.5 && y < q[1] + 4 && Math.hypot(q[0] - x, q[2] - z) < rad + q[3]);
  const ring = (x, z) => Math.hypot(x - GARDEN.x, z - GARDEN.z), back = (z) => z < -124;
  const want = [
    // kind, how many, size, spread of sizes, where it likes to grow
    ['evergreen', 46, 0.66, 0.26, (y, x, z) => back(z)], ['rain', 34, 0.62, 0.26, (y, x, z) => back(z)], ['tropic', 26, 0.62, 0.24, (y, x, z) => back(z)],
    ['cypress', 30, 0.74, 0.24, (y, x, z) => back(z)], ['young', 30, 0.72, 0.24, (y, x, z) => back(z)],
    ['padauk', 16, 0.6, 0.12, (y, x, z) => z > -124 && z < 8 && (x > 0 || ring(x, z) > 27)], ['frangipani', 22, 0.62, 0.12, (y, x, z) => z > -124 && z < 10 && (x > 0 || ring(x, z) > 26)],
    ['tropic', 10, 0.5, 0.1, (y, x, z) => z > -124 && z < 8 && Math.abs(x) > 60 && (x > 0 || ring(x, z) > 30)],
  ];
  for (const [k, n, s0, ds, ok] of want) for (let i = 0, t = 0; i < n && t < 5000; t++) {
    const x = LO + r() * (HI - LO), z = LO + r() * (ok(0, 0, -150) ? 40 : HI - LO), s = s0 + r() * ds, y = terrainY(x, z);
    if (!ok(y, x, z) || slopeAt(x, z) > 2.6 || !clear(x, z, kinds[k][1] * s * (back(z) ? 0.6 : 0.95)) || inLane(x, z, y, kinds[k][1] * s, y + 25 * s)) continue;
    plant(k, x, z, s), i++;
  }
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']), ph = voxMat(0.5, ['SWAY'], { flex: 2.1 }), po = voxMat(1, ['SWAY'], { flex: 2.1 });
  const dep = [swayDepth(1), swayDepth(2.1)];
  for (const k in kinds) if (lists[k].length) {
    const p = kinds[k][2] === 'palm', n0 = lod.length;
    lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), p ? meshVox(kinds[k][0], 0.5) : meshVox(halve(kinds[k][0]), 1), p ? ph : hiM, p ? ph : loM, lists[k], lod, `tree ${k}`, 80);
    for (const c of lod.slice(n0)) c.hi.customDepthMaterial = c.lo.customDepthMaterial = dep[p ? 1 : 0];
  }

  // ---------------------------------------------------------------- beds, hedges and lawns
  const g = (l, x, y, z, s, ds) => l.push({ x, y, z, r: r() * 6.3, s: s + r() * ds });
  const pf = [], yf = [], wf = [], gl = [], bl = [], cn = [], hd = [], wild = [], bd = [[], []], rd = [], ic = [];
  const F = [pf, yf, wf];
  // beds beside the avenue, between the lamps
  for (const s of [-1, 1]) for (let z = 15; z < 146; z += 0.95) {
    if (openWay(z) || AVE_LAMPS.some((l) => Math.abs(l - z) < 1.2)) continue;
    const c = Math.floor((z - 15) / 6.7) % 3;
    for (const x of [9.1, 10, 10.9]) g(F[c], s * (x + r() * 0.4), PLAZA_Y, z, 0.62, 0.22);
  }
  for (const s of [-1, 1]) for (let z = 13; z < 148; z += 4.08) if (Math.abs(z - 60) > 3.6 && Math.abs(z - 103) > 3.6 && z > 20) hd.push({ x: s * 15.2, y: G0, z, r: Math.PI / 2 });
  // rings of flowers round the garden pavilion
  for (const [R, n, c] of [[11.4, 46, 0], [12.8, 52, 2], [14.1, 58, 1], [21.2, 92, 1], [22.2, 96, 0], [23.1, 100, 2]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = GARDEN.x + Math.cos(a) * R, z = GARDEN.z + Math.sin(a) * R;
    if (Math.abs(x - GARDEN.x) < 2.4 || Math.abs(z - GARDEN.z) < 2.4) continue;
    g(F[c], x, terrainY(x, z), z, 0.66, 0.24);
  }
  for (let i = 0; i < 28; i++) {
    const a = ((i + 0.5) / 28) * Math.PI * 2, x = GARDEN.x + Math.cos(a) * 25.6, z = GARDEN.z + Math.sin(a) * 25.6;
    if (isOcc(x, z) !== 2) g(i % 4 ? bl : cn, x, terrainY(x, z), z, 0.9, 0.1);
  }
  for (const [x, z, R] of POOLS) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (i % 4) g(F[i % 3], x + Math.cos(a) * (R + 2), G0, z + Math.sin(a) * (R + 2), 0.6, 0.2);
    else g(bd[i % 8 ? 0 : 1], x + Math.cos(a) * (R - 0.6), WATER - 0.6, z + Math.sin(a) * (R - 0.6), 0.34, 0.2);
  }
  // clipped shrubs along the walks and before the trees, the same on both sides
  for (const s of [-1, 1]) {
    for (let x = 62; x < 150; x += 4.4) for (const z of [-119.2, -28.4]) if (!isOcc(s * x, z)) g(Math.round((x - 62) / 4.4) % 3 ? bl : cn, s * x, G0, z, 0.86, 0.1);
    for (let z = -116; z < -30; z += 4.4) for (const x of [57, 144.6]) if (!isOcc(s * x, z)) g(Math.round((z + 116) / 4.4) % 3 ? bl : cn, s * x, G0, z, 0.86, 0.1);
    for (let x = 63; x < 150; x += 4) for (const z of [1, 7.6]) if (!isOcc(s * x, z)) g(bl, s * x, G0, z, 0.8, 0.14);
    for (const c of COLS) for (const f of ROWS) for (const [x, z] of [[c - 0.6, f], [c + FIELD_W + 0.6, f], [c - 0.6, f + FIELD_D], [c + FIELD_W + 0.6, f + FIELD_D]]) if (x > 17) g(cn, s * x, G0, z, 0.6, 0.06);
  }
  // the lake: a hem of flowers outside the kerb, boulders and reeds inside it
  for (let i = 0; i < 190; i++) {
    const a = (i / 190) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(q) ** 3) ** (-1 / 3);
    const x = LAKE.x + c * k * (LAKE.a + 3), z = LAKE.z + q * k * (LAKE.b + 3.2);
    if (isOcc(x, z) !== 2 && terrainY(x, z) === G0) g(F[Math.floor(i / 8) % 3], x, G0, z, 0.66, 0.24);
  }
  for (let z = LAKE.z - 44; z < LAKE.z + 44; z += 1.3) for (let x = LAKE.x - 40; x < LAKE.x + 40; x += 1.3) {
    const q = hash2((x * 7) | 0, (z * 7) | 0, 77), b = bankAt(x, z);
    if (wetAt(x, z) !== 1 || lakeSD(x, z) < -4) continue;
    if (b < 3 && q < 0.12 && fbm(x / 9, z / 9, 7, 2) > 0.5) rd.push({ x, y: WATER - 1.2, z, r: q * 60, s: 0.6 + r() * 0.4 });
    else if (q > 0.95) g(bd[q > 0.975 ? 0 : 1], x, WATER - 1.7, z, 0.4, 0.45);
    else if (b < 2 && q > 0.8) ic.push({ x, y: WATER - 0.1, z, r: q * 40, s: 0.3 + r() * 0.4 });
  }
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries * dense; i++) {
      const x = LO + 2 + r() * (HI - LO - 4), z = LO + 2 + r() * (HI - LO - 4);
      if (!isOcc(x, z) && slopeAt(x, z, 1) < 2) fn(x, z, terrainY(x, z), fbm(x / 33, z / 33, 141, 3));
    }
  };
  scatter(13000, (x, z, y, m) => (m > 0.36 || r() < 0.5) && g(gl, x, y, z, back(z) ? 0.7 : 0.42, back(z) ? 0.7 : 0.3));
  scatter(6400, (x, z, y, m) => m > 0.47 && g(F[Math.floor(r() * 3)], x, y, z, 0.5, 0.35));
  scatter(1500, (x, z, y) => back(z) && g(wild, x, y - 0.2, z, 0.6, 0.7));
  scatter(500, (x, z, y) => back(z) && y > 15 && g(bd[r() < 0.5 ? 0 : 1], x, y, z, 0.35, 0.6));
  // lawn between the stupas
  for (const s of STUPAS) for (let k = 0; k < 2 * dense; k++) g(gl, s.x + (r() - 0.5) * 3.6, G0, s.z + (r() < 0.5 ? -1 : 1) * (2.5 + r() * 0.5), 0.36, 0.2);

  const g1 = instanced(scene, tuft(C.l3, C.l1, C.l2), voxMat(0.28, ['SWAY'], { flex: 30 }), gl, { cast: false, name: 'grass', layer: 1 });
  const fm = voxMat(0.26, ['SWAY'], { flex: 24 });
  instanced(scene, flower(C.pk, C.pk2), fm, pf, { cast: false, name: 'pink flowers', layer: 1 });
  instanced(scene, flower(C.y1, C.y3), fm, yf, { cast: false, name: 'yellow flowers', layer: 1 });
  instanced(scene, flower(C.w1, C.w2), fm, wf, { cast: false, name: 'white flowers', layer: 1 });
  instanced(scene, ball(), voxMat(0.34), bl, { name: 'clipped shrub' });
  instanced(scene, cone(), voxMat(0.34), cn, { name: 'clipped cone' });
  instanced(scene, hedge(), voxMat(0.34), hd, { name: 'hedge' });
  instanced(scene, bush(4), voxMat(0.42, ['SWAY'], { flex: 8 }), wild, { name: 'shrub' });
  bd.forEach((l, k) => instanced(scene, boulder(k + 2), voxMat(0.5), l, { name: 'boulder' }));
  instanced(scene, reeds(), voxMat(0.3, ['SWAY'], { flex: 8 }), rd, { cast: false, name: 'reeds' });
  instanced(scene, crystal(), voxMat(0.3, ['ICE']), ic, { cast: false, name: 'ice crystals' });
  const dl = [];
  scatter(2600, (x, z, y) => slopeAt(x, z) < 1.2 && dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.5 + r() * 0.9 }));
  const drifts = instanced(scene, drift(), voxMat(0.6, ['MOUND']), dl, { cast: false, name: 'snow drifts', layer: 1 });
  return { lod, trees, drifts, count: { ...count, shrubs: bl.length + cn.length + hd.length + wild.length, flowers: pf.length + yf.length + wf.length }, grass: [{ m: g1, n: gl.length }], flowers: [...pf, ...yf, ...wf] };
}
