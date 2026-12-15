// The green of the islands: coconut palms leaning out over the sand, rain trees and figs in the
// forest, banana clumps by the houses, mangroves on their stilt roots, ferns, shrubs, grass and
// flowers; and what lies on a beach: shells, starfish, coconuts, driftwood, a bottle.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, swayDepth, halve, rng, fbm, hash2, GLOW } from './voxel.js';
import { instanced, lodCells } from './build.js';
import { LO, HI, SEA, TIDE, terrainY, slopeAt, isOcc, kindAt, K, block, solidBox, isleAt } from './terrain.js';
import { ISLES, isleSD, STREAM, FALLS, LIGHTHOUSE } from './layout.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), palm: pal('#9a8467'), palmD: pal('#7d6a52'), palmL: pal('#b39d7e'),
  n1: pal('#4c8048'), n2: pal('#376b45'), n3: pal('#629a55'), n4: pal('#28553c'),
  l1: pal('#5f8c3c'), l2: pal('#4c7432'), l3: pal('#7aa64b'), l4: pal('#3a5a29'),
  t1: pal('#6c9149'), t2: pal('#577a3b'), t3: pal('#86a95a'), t4: pal('#456032'),
  f1: pal('#5a8a48'), f2: pal('#48743c'), f3: pal('#78a358'), nut: pal('#b98a3c'),
  box1: pal('#4f8243'), box2: pal('#5f9550'), box3: pal('#437038'),
  pk: pal('#f08fae'), pk2: pal('#f7b9cc'), y1: pal('#f0c03a'), y3: pal('#ffdb6a'), w1: pal('#fbf3ea'), w2: pal('#f0e4d4'),
  snow: pal('#f4f9ff'), reed: pal('#7f9c4c'), brown: pal('#7d5038'), moss: pal('#6b8c40'),
  lampW: pal('#ffd48a', { e: 0.9, g: GLOW.WINDOW }),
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

/** banana clump: a few soft stems with broad torn leaves and a hanging bunch */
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
/** mangrove: a dense crown held up on arching stilt roots */
function mangrove(seed) {
  const v = new Vox(-14, -8, -14, 14, 26, 14), r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + r(), d = 6 + r() * 4;
    for (let t = 0; t <= 1; t += 0.05) {
      const x = Math.cos(a) * d * t, z = Math.sin(a) * d * t, y = 8 + Math.sin(t * Math.PI) * 3 - t * 16;
      v.box(Math.round(x), Math.round(y), Math.round(z), Math.round(x), Math.round(y), Math.round(z), t > 0.7 ? C.barkD : C.bark);
    }
  }
  v.box(-1, 4, -1, 1, 12, 1, C.bark);
  leafy(v, [[0, 15, 0, 7.5, 0.55], [4, 14, 3, 5, 0.6], [-4, 14, -2, 5, 0.6], [2, 17, -3, 4.5, 0.6]], r, [C.n1, C.n2, C.n3, C.n4]);
  return v;
}
const fern = () => small(7, 6, 0.3, (v) => {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    for (let t = 1; t < 7; t++) v.set(Math.round(Math.cos(a) * t), Math.round(Math.sin(Math.min(1, t / 4) * 1.6) * 3 - (t > 4 ? t - 4 : 0)), Math.round(Math.sin(a) * t), t % 2 ? C.f1 : C.f3);
  }
});
const starfish = (c) => small(4, 1, 0.12, (v) => {
  for (let i = 0; i < 5; i++) for (let t = 0; t < 4; t++) v.set(Math.round(Math.cos(i * 1.257) * t), 0, Math.round(Math.sin(i * 1.257) * t), c);
});
const shell = (a, b) => small(3, 2, 0.12, (v) => (v.ell(0, 0, 0, 2.4, 1.6, 2, (x, y, z) => ((x + 9) % 2 ? a : b)), v.set(-3, 0, 0, a)));
const nut = () => small(2, 3, 0.25, (v) => v.ell(0, 1, 0, 1.6, 1.6, 1.6, (x, y) => (y > 1 ? C.nut : C.brown)));
const driftwood = () => small(12, 3, 0.3, (v) => {
  for (let x = -11; x < 11; x++) v.box(x, 0, Math.round(Math.sin(x * 0.3)), x, 1, Math.round(Math.sin(x * 0.3)) + 1, x % 4 ? C.st3 : C.palmL);
  v.box(4, 0, 2, 5, 1, 6, C.palmL);
});
const bottle = () => small(3, 3, 0.15, (v) => (v.box(-3, 0, 0, 1, 1, 1, C.reed), v.box(2, 0, 0, 3, 0, 0, C.w1)));

// resort furniture: a thatched hut, a sun lounger, a striped umbrella, a hammock
const T = { thatch: pal('#c8a466'), thatchD: pal('#ab8a50'), cloth: pal('#f4f0e6'), towelB: pal('#4fa8d8'), towelR: pal('#f0786a'), stripe: pal('#2f8fb8') };
function hut(seed) {
  const v = new Vox(-14, -8, -14, 14, 30, 14), r = rng(seed);
  for (const x of [-10, 9]) for (const z of [-10, 9]) v.box(x, -8, z, x, 4, z, C.barkD);
  v.box(-10, 4, -10, 9, 5, 9, C.palmL);
  for (let y = 6; y <= 15; y++) for (let x = -9; x <= 8; x++) for (const z of [-9, 8]) v.set(x, y, z, (x + 30) % 4 ? C.palm : C.palmD);
  for (let y = 6; y <= 15; y++) for (let z = -9; z <= 8; z++) for (const x of [-9, 8]) v.set(x, y, z, (z + 30) % 4 ? C.palm : C.palmD);
  v.box(-2, 6, 8, 1, 13, 8, C.barkD);
  v.set(-6, 11, 8, C.lampW), v.set(5, 11, 8, C.lampW);
  // the thatch: a steep hipped roof with ragged eaves
  for (let k = 0; k < 13; k++) {
    const h = 13 - k;
    for (let x = -h; x < h; x++) for (let z = -h; z < h; z++) if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) > h - 1.5) v.set(x, 16 + k, z, (x + z + k) % 3 ? T.thatch : T.thatchD);
  }
  for (let x = -13; x < 13; x++) if (r() < 0.5) v.set(x, 15, -13, T.thatchD), v.set(x, 15, 12, T.thatchD);
  // steps and a little deck
  v.box(-4, 2, 10, 3, 4, 13, C.palmL);
  return v;
}
const lounger = () => small(8, 4, 0.2, (v) => {
  v.box(-7, 2, -2, 4, 2, 2, C.w1), v.box(5, 3, -2, 7, 5, 2, C.w1);
  for (const x of [-7, 4]) for (const z of [-2, 2]) v.box(x, 0, z, x, 1, z, C.palmD);
  v.box(-6, 3, -1, 3, 3, 1, T.towelB);
});
const parasol = () => small(9, 14, 0.25, (v) => {
  v.box(0, 0, 0, 0, 12, 0, C.w1);
  for (let y = 0; y < 3; y++) v.disc(8 - y * 2.6, 11 + y, 11 + y, (x, Y, z) => ((Math.atan2(z + 0.5, x + 0.5) * 4) / Math.PI + 8) % 2 < 1 ? T.stripe : T.cloth);
});
const hammock = () => small(14, 6, 0.25, (v) => {
  for (let x = -12; x <= 12; x++) {
    const y = Math.round(6 - Math.cos((x / 12) * 1.4) * 4);
    v.box(x, y, -2, x, y, 1, (x + 20) % 3 ? T.towelR : T.cloth);
  }
});

export function buildNature(scene, dense = 1) {
  const r = rng(77), lod = [];
  const kinds = {
    rain: [broad(3, { trunk: 12, pals: TROPIC }), 7, 'tree'], fig: [broad(27, { trunk: 11, spread: 8, size: 5.8, n: 8, pals: GREENS, dim: 19, h: 36, roots: 1 }), 8, 'tree'],
    dark: [broad(14, { trunk: 9, spread: 4, size: 4.6, n: 5, pals: PINE, dim: 14, h: 32 }), 4.4, 'tree'], tall: [cypress(30, 4), 2.6, 'tree'],
    young: [broad(44, { trunk: 7, spread: 3, size: 3.6, n: 4, dim: 11, h: 24 }), 3.4, 'tree'],
    flame: [broad(31, { trunk: 8, spread: 5, size: 4, n: 6, pals: [pal('#e0503a'), pal('#c8402e'), pal('#f07a4a'), C.l2], under: GREENS, dim: 14, h: 28 }), 4.6, 'tree'],
    coco: [palm(9, 26, 6), 2.2, 'palm'], coco2: [palm(19, 30, -7), 2.2, 'palm'], coco3: [palm(29, 22, 3), 2.2, 'palm'], royal: [palm(4, 28), 2.2, 'palm'],
    banana: [banana(5), 3, 'shrub'], mangrove: [mangrove(7), 5, 'tree'],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), trees = [], palms = [], count = { trees: 0, palms: 0 };
  const clear = (x, z, rad) => {
    if (x < LO + 3 || z < LO + 3 || x > HI - 3 || z > HI - 3 || isOcc(x, z)) return false;
    for (let i = 0; i < 8; i++) if (isOcc(x + Math.cos(i * 0.785) * rad, z + Math.sin(i * 0.785) * rad) === 2) return false;
    return true;
  };
  const plant = (k, x, z, s, y = terrainY(x, z) - 0.4) => {
    const shade = 0.88 + r() * 0.22;
    const t = { x, z, y, r: r() * 6.28, s, sy: s * (0.92 + r() * 0.18), c: new THREE.Color(shade * (0.95 + r() * 0.1), shade, shade * 0.95), k };
    lists[k].push(t), trees.push(t);
    if (kinds[k][2] === 'palm') palms.push(t), count.palms++;
    else if (kinds[k][2] === 'tree') count.trees++;
    block(x, z, Math.max(1, kinds[k][1] * s * 0.45));
    solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  const isle = (x, z) => isleAt(x, z, 0);
  const tries = (n, k, s0, ds, ok, rad = 1) => {
    for (let i = 0, t = 0; i < n && t < n * 60; t++) {
      const x = LO + 4 + r() * (HI - LO - 8), z = LO + 4 + r() * (HI - LO - 8), y = terrainY(x, z), kk = kindAt(x, z), is = isle(x, z);
      if (!is || !ok(y, kk, is, x, z) || slopeAt(x, z) > 2.2) continue;
      const s = s0 + r() * ds;
      if (!clear(x, z, kinds[k][1] * s * rad)) continue;
      plant(k, x, z, s, y - 0.4), i++;
    }
  };
  const PALMS = ['coco', 'coco2', 'coco3'];
  // ---- the resort on the white-sand island: huts above the beach, umbrellas and loungers before them
  const huts = [], lo = [], um = [];
  const R = ISLES.beach;
  for (let t = 0; t < 4000 && huts.length < 8; t++) {
    const x = R.x + (r() - 0.5) * R.a * 2, z = R.z + (r() - 0.5) * R.b * 2, y = terrainY(x, z);
    if (isleAt(x, z, 0) !== 'beach' || kindAt(x, z) !== K.GRASS || slopeAt(x, z) > 0.8 || huts.some((h) => Math.hypot(h.x - x, h.z - z) < 13)) continue;
    // face the nearest open water
    let best = 0, d = 99;
    for (let a = 0; a < 6.28; a += 0.2) {
      let k = 2;
      while (k < 40 && terrainY(x + Math.sin(a) * k, z + Math.cos(a) * k) > SEA) k += 1;
      if (k < d) (d = k), (best = a);
    }
    if (d > 24) continue;
    huts.push({ x, y: y + 1.5, z, r: best, s: 1 });
    block(x, z, 4.4, 2), solidBox(x - 3, z - 3, x + 3, z + 3);
    const fx = Math.sin(best), fz = Math.cos(best);
    for (const s of [-1, 1]) {
      const ux = x + fx * (d - 3) + fz * s * 3, uz = z + fz * (d - 3) - fx * s * 3;
      if (terrainY(ux, uz) < SEA + TIDE || isOcc(ux, uz) === 2) continue;
      um.push({ x: ux, y: terrainY(ux, uz) - 0.1, z: uz, r: 0, s: 1 });
      for (const k of [-1.3, 1.3]) lo.push({ x: ux + fz * k, y: terrainY(ux + fz * k, uz - fx * k), z: uz - fx * k + 0, r: best + Math.PI / 2, s: 1 });
      block(ux, uz, 2.6, 2);
    }
  }
  const sandy = (y, k) => y > SEA + TIDE - 0.4 && (k === K.SAND || k === K.GRASS);
  // ---- palms: on every beach, leaning out to sea; thick on the resort island
  let n = 0;
  for (let i = 0, t = 0; n < 160 * Math.min(1, dense + 0.3) && t < 30000; t++) {
    const x = LO + 4 + r() * (HI - LO - 8), z = LO + 4 + r() * (HI - LO - 8), y = terrainY(x, z), k = kindAt(x, z), is = isle(x, z);
    if (!is || !sandy(y, k) && !(k === K.TOWN && r() < 0.08) && !(k === K.FOREST && is !== 'main' && r() < 0.04)) continue;
    if (k === K.GRASS && is === 'beach' && r() < 0.6) continue;
    if (is === 'light' || (is === 'main' && r() < 0.45)) continue;
    const s = 0.78 + r() * 0.36;
    if (!clear(x, z, 2.8)) continue;
    // lean away from the island's middle
    const I = ISLES[is], k2 = PALMS[n % 3];
    const t2 = { x, z, y: y - 0.4, r: Math.atan2(x - I.x, -(z - I.z)) + Math.PI / 2 + (r() - 0.5) * 0.8, s, sy: s * (0.92 + r() * 0.2), c: new THREE.Color(1, 0.95 + r() * 0.1, 0.95), k: k2 };
    lists[k2].push(t2), trees.push(t2), palms.push(t2), count.palms++, n++;
    block(x, z, 1.6), solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  }
  // a straight row of royal palms along the passenger jetty street
  for (let z = -34; z < 2; z += 7) for (const x of [10.6, 17.4]) if (!isOcc(x, z) && terrainY(x, z) > 2) plant('royal', x, z, 0.7 + r() * 0.08);
  // ---- forest: the rainforest island, the hill behind the town, the middle of the other islands
  const forest = (y, k, is) => k === K.FOREST;
  tries(120, 'rain', 0.62, 0.3, (y, k, is) => forest(y, k, is) && is === 'forest', 0.55);
  tries(40, 'fig', 0.6, 0.25, (y, k, is) => forest(y, k, is) && is === 'forest' && y < 30, 0.6);
  tries(70, 'dark', 0.6, 0.3, (y, k, is) => forest(y, k, is) && is === 'forest' && y > 16, 0.5);
  tries(46, 'tall', 0.7, 0.3, (y, k, is) => forest(y, k, is) && is === 'forest', 0.5);
  tries(30, 'young', 0.6, 0.3, (y, k, is) => forest(y, k, is) && is === 'main', 0.6);
  tries(16, 'rain', 0.5, 0.2, (y, k, is) => forest(y, k, is) && is === 'main', 0.6);
  tries(14, 'flame', 0.5, 0.2, (y, k, is) => (k === K.TOWN && r() < 0.3) || (k === K.GRASS && is !== 'beach'), 0.9);
  tries(30, 'young', 0.55, 0.25, (y, k, is) => k === K.GRASS && is !== 'beach' && is !== 'light', 0.8);
  tries(22, 'dark', 0.5, 0.2, (y, k, is) => (k === K.GRASS || k === K.FOREST) && ['pearl', 'islet', 'coral', 'rock1', 'rock2'].includes(is), 0.7);
  tries(30, 'banana', 0.6, 0.3, (y, k, is) => (k === K.TOWN || k === K.GRASS) && is === 'main', 0.7);
  tries(20, 'banana', 0.6, 0.3, (y, k, is) => k === K.FOREST && y < 12, 0.7);
  // mangroves stand in the mud and the shallows round their island
  for (let i = 0, t = 0; i < 46 && t < 9000; t++) {
    const I = ISLES.mangrove, a = r() * 6.28, d = 0.75 + r() * 0.5, x = I.x + Math.cos(a) * I.a * d, z = I.z + Math.sin(a) * I.b * d, y = terrainY(x, z);
    if (y < -3 || y > 3 || isOcc(x, z) === 2 || lists.mangrove.some((m) => Math.hypot(m.x - x, m.z - z) < 4.5)) continue;
    plant('mangrove', x, z, 0.55 + r() * 0.3, Math.max(y, SEA - 1.5)), i++;
  }
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']), ph = voxMat(0.5, ['SWAY'], { flex: 2.4 });
  const dep = [swayDepth(1), swayDepth(2.4)];
  for (const k in kinds) if (lists[k].length) {
    const p = kinds[k][2] === 'palm', n0 = lod.length;
    lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), p ? meshVox(kinds[k][0], 0.5) : meshVox(halve(kinds[k][0]), 1), p ? ph : hiM, p ? ph : loM, lists[k], lod, p ? 'coconut palm' : `tree ${k}`, 80);
    for (const c of lod.slice(n0)) c.hi.customDepthMaterial = c.lo.customDepthMaterial = dep[p ? 1 : 0];
  }

  // ---------------------------------------------------------------- the small green and the beach
  const g = (l, x, y, z, s, ds) => l.push({ x, y, z, r: r() * 6.3, s: s + r() * ds });
  const gl = [], pf = [], yf = [], wf = [], wild = [], fe = [], bd = [[], []], st = [[], []], sh = [[], []], nuts = [], dw = [], bt = [], hm = [];
  const F = [pf, yf, wf];
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries * dense; i++) {
      const x = LO + 3 + r() * (HI - LO - 6), z = LO + 3 + r() * (HI - LO - 6);
      if (isOcc(x, z) === 2) continue;
      const y = terrainY(x, z);
      if (y > SEA + 0.2 && slopeAt(x, z, 1) < 2) fn(x, z, y, kindAt(x, z), fbm(x / 33, z / 33, 141, 3), isle(x, z));
    }
  };
  const green = (k) => k === K.GRASS || k === K.FOREST || k === K.TOWN;
  scatter(30000, (x, z, y, k, m) => green(k) && !isOcc(x, z) && (m > 0.36 || r() < 0.55) && g(gl, x, y, z, k === K.FOREST ? 0.7 : 0.45, 0.4));
  scatter(12000, (x, z, y, k, m) => green(k) && !isOcc(x, z) && m > 0.42 && g(F[Math.floor(r() * 3)], x, y, z, 0.5, 0.35));
  scatter(7000, (x, z, y, k) => (k === K.FOREST || (k === K.GRASS && r() < 0.4) || (k === K.TOWN && r() < 0.15)) && !isOcc(x, z) && g(wild, x, y - 0.2, z, 0.55, 0.6));
  scatter(1600, (x, z, y, k, m, is) => k === K.FOREST && is === 'forest' && g(fe, x, y, z, 0.6, 0.5));
  scatter(700, (x, z, y, k, m, is) => (k === K.ROCK || k === K.CLIFF || (k === K.FOREST && y > 20) || (k === K.SAND && r() < 0.05)) && g(bd[r() < 0.5 ? 0 : 1], x, y - 0.3, z, 0.35, 0.6));
  // the beach: shells and starfish down where the tide goes, coconuts under palms, driftwood up top
  scatter(9000, (x, z, y, k) => {
    if (k !== K.SAND) return;
    const low = y < SEA + TIDE + 0.4, q = r();
    if (low && q < 0.1) g(st[q < 0.05 ? 0 : 1], x, y + 0.02, z, 0.8, 0.4);
    else if (q < 0.3) g(sh[q < 0.2 ? 0 : 1], x, y + 0.02, z, 0.8, 0.5);
    else if (!low && q < 0.34) g(dw, x, y, z, 0.6, 0.5);
    else if (q < 0.345) g(bt, x, y + 0.05, z, 1, 0);
  });
  for (const p of palms) for (let k = 0; k < 2; k++) if (r() < 0.6) {
    const a = r() * 6.28, x = p.x + Math.cos(a) * (1 + r() * 2), z = p.z + Math.sin(a) * (1 + r() * 2);
    g(nuts, x, terrainY(x, z) + 0.1, z, 0.9, 0.2);
  }
  for (let i = 0; i < palms.length; i++) {
    const a = palms[i], b = palms.find((p) => p !== a && Math.hypot(p.x - a.x, p.z - a.z) > 5 && Math.hypot(p.x - a.x, p.z - a.z) < 7.5);
    if (b && hm.length < 6 && isle(a.x, a.z) === 'beach' && !hm.some((h) => Math.hypot(h.x - a.x, h.z - a.z) < 12)) {
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      hm.push({ x, y: Math.min(terrainY(a.x, a.z), terrainY(b.x, b.z)) + 0.4, z, r: -Math.atan2(b.z - a.z, b.x - a.x), s: Math.hypot(b.x - a.x, b.z - a.z) / 7 });
    }
  }

  const ig = (geo, mat, l, name, o = {}) => instanced(scene, geo, mat, l, { name, ...o });
  const gm = ig(tuft(C.l3, C.l1, C.l2), voxMat(0.28, ['SWAY'], { flex: 30 }), gl, 'grass', { cast: false, layer: 1 });
  const fm = voxMat(0.26, ['SWAY'], { flex: 24 });
  ig(flower(C.pk, C.pk2), fm, pf, 'flowers', { cast: false, layer: 1 });
  ig(flower(C.y1, C.y3), fm, yf, 'flowers', { cast: false, layer: 1 });
  ig(flower(pal('#e8463a'), pal('#ff8a5a')), fm, wf, 'flowers', { cast: false, layer: 1 });
  ig(bush(4, TROPIC), voxMat(0.42, ['SWAY'], { flex: 8 }), wild, 'shrub');
  ig(fern(), voxMat(0.3, ['SWAY'], { flex: 10 }), fe, 'fern', { cast: false });
  bd.forEach((l, k) => ig(boulder(k + 2), voxMat(0.5), l, 'rock'));
  const sm = voxMat(0.12);
  ig(starfish(pal('#f07a3a')), sm, st[0], 'starfish', { cast: false }), ig(starfish(pal('#e8504a')), sm, st[1], 'starfish', { cast: false });
  ig(shell(pal('#fff4e8'), pal('#f0c8b8')), sm, sh[0], 'shell', { cast: false }), ig(shell(pal('#f4d8a8'), pal('#e0a878')), sm, sh[1], 'shell', { cast: false });
  ig(nut(), voxMat(0.25), nuts, 'coconut');
  ig(driftwood(), voxMat(0.3), dw, 'driftwood');
  ig(bottle(), voxMat(0.15), bt, 'bottle', { cast: false });
  ig(meshVox(hut(3), 0.25, { bottom: false }), voxMat(0.25), huts, 'beach hut');
  ig(lounger(), voxMat(0.2), lo, 'lounger');
  ig(parasol(), voxMat(0.25), um, 'parasol');
  ig(hammock(), voxMat(0.25), hm, 'hammock');
  const dl = [];
  scatter(2600, (x, z, y) => slopeAt(x, z) < 1.2 && dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.5 + r() * 0.9 }));
  const drifts = ig(drift(), voxMat(0.6, ['MOUND']), dl, 'snow drifts', { cast: false, layer: 1 });
  drifts.visible = false;
  return { lod, trees, palms, drifts, huts, loungers: lo, count: { ...count, shrubs: wild.length + fe.length + lists.banana.length, grass: gl.length, flowers: pf.length + yf.length + wf.length }, grass: [{ m: gm, n: gl.length }], flowers: [...pf, ...yf, ...wf] };
}
