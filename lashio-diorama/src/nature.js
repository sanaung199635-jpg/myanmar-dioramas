// Forest and village: tall pines, hill evergreens, an old banyan and the bodhi tree, bamboo,
// bananas, ferns and wild flowers; sixteen Shan stilt houses, each put together differently,
// with the tea house, the market on the square, rice terraces, tea garden and vegetable plot.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, swayDepth, halve, GLOW, rng, fbm, hash2 } from './voxel.js';
import { C as K, tier, column, pyatthat, instanced, lodCells, place } from './build.js';
import { G0, LO, HI, TOPY, WATER, HOUSES, TEA, ZAYAT, VIEW, PADDY, FIELD, BODHI, TM, WALL, STAIR, FALLS, FAR, BRIDGE, RIVER, deckY, inWall, terrainY, groundY, slopeAt, isOcc, wetAt, bankAt, block, solidBox, streamX, lineDist } from './terrain.js';
import { filmEye, FILM_LEN } from './camera.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), pineT: pal('#7d5038'), pineD: pal('#5d3a29'),
  n1: pal('#477A45'), n2: pal('#306443'), n3: pal('#5c9150'), n4: pal('#23503a'), // needles
  l1: pal('#5f8c3c'), l2: pal('#4c7432'), l3: pal('#7aa64b'), l4: pal('#3a5a29'), // hill broadleaf
  t1: pal('#74a045'), t2: pal('#5c8737'), t3: pal('#93bb58'), t4: pal('#48682f'), // lighter tropical green
  b1: pal('#8fb84e'), b2: pal('#73a03f'), b3: pal('#b0cf6a'), cane: pal('#a9b45a'), caneD: pal('#869343'), // bamboo
  v1: pal('#a66bc4'), v2: pal('#8a4fb0'), v3: pal('#c592dc'),
  r1: pal('#e0432c'), pk: pal('#f08fae'), pk2: pal('#f7b9cc'), y1: pal('#f0c03a'), y3: pal('#ffdb6a'), w1: pal('#fbf3ea'), bl: pal('#7f8ede'),
  wood: pal('#8a5a38'), woodD: pal('#5a3723'), woodL: pal('#a9764a'), rf1: pal('#a34a35'), rf2: pal('#8d3c2b'), rf3: pal('#b85a41'),
  th1: pal('#b99a5c'), th2: pal('#a3854b'), bam: pal('#cfae6e'), bamD: pal('#ad8d52'), weave: pal('#c2a165'),
  win: pal('#ffc56e', { e: 1, g: GLOW.WINDOW }), lamp: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
  clay: pal('#a65a3a'), cream: pal('#efe2c8'), snow: pal('#f4f9ff'), reed: pal('#7f9c4c'), logE: pal('#d2a878'), moss: pal('#6b8c40'),
  st1: pal('#9a978f'), st2: pal('#7c7972'), st3: pal('#b4b0a6'), ice: pal('#dff2ff', { s: 0 }), iceD: pal('#b4dcf2', { s: 0 }),
  tea1: pal('#4f7d34'), tea2: pal('#6d9a42'), rice: pal('#a9c65a'), rice2: pal('#8fb24a'), indigo: pal('#34507e'),
};
const CLOTH = ['#b3382c', '#e0a63a', '#2f7a6d', '#7a3f6e', '#f0e6cf'].map((c) => pal(c));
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
/** hill pine: straight red trunk, drooping whorls with sky between them */
function pine(ht, R, seed, gap = 4) {
  const v = new Vox(-R - 2, 0, -R - 2, R + 2, ht + 3, R + 2), r = rng(seed);
  for (let y = 0; y < ht - 3; y++) v.sq(1, y, y, y % 4 === 3 ? C.pineD : C.pineT);
  v.sq(2, 0, 1, C.pineD);
  const y0 = Math.round(ht * 0.24);
  for (let y = y0; y < ht; y += gap - (y > ht * 0.7 ? 1 : 0)) {
    const t = (y - y0) / (ht - y0), w = Math.max(1.2, R * Math.pow(1 - t, 0.82) * (0.86 + r() * 0.26)), ph = r() * 6;
    for (let x = -Math.ceil(w); x < w; x++) for (let z = -Math.ceil(w); z < w; z++) {
      const d = Math.hypot(x + 0.5, z + 0.5), a = Math.atan2(z, x), lobe = w * (0.8 + 0.22 * Math.cos(a * 7 + ph));
      if (d > lobe) continue;
      const droop = Math.round((d / w) * 2.2), q = hash2(x + 40, z + 40 + y * 3, seed);
      if (d > 2 && q < 0.08) continue;
      v.set(x, y + 2 - droop, z, d > lobe - 1.3 ? (q < 0.5 ? C.n3 : C.n1) : q < 0.5 ? C.n1 : C.n2);
      if (d < lobe * 0.8) v.set(x, y + 1 - droop, z, C.n4);
      if (d < lobe * 0.5) v.set(x, y + 3 - droop, z, q < 0.5 ? C.n1 : C.n2);
    }
  }
  v.sq(1, ht - 3, ht, C.n1), v.box(0, ht, 0, 0, ht + 2, 0, C.n3);
  return v;
}
/** umbrella-crowned old pine with bent boughs */
function oldPine(seed) {
  const v = new Vox(-15, 0, -15, 15, 46, 15), r = rng(seed), bend = (y) => Math.round(Math.sin(y * 0.11) * 2.2);
  for (let y = 0; y < 34; y++) v.box(bend(y) - 1, y, -1, bend(y) + (y < 14 ? 1 : 0), y, y < 14 ? 1 : 0, y % 4 === 3 ? C.pineD : C.pineT);
  const pads = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r() * 0.5, y = 16 + i * 2.5, d = 9 - i * 0.7 + r() * 2;
    limb(v, [bend(y), Math.round(y - 3), 0], [Math.cos(a) * d + bend(y), y, Math.sin(a) * d], 2, C.pineD);
    pads.push([Math.cos(a) * d + bend(y), y + 1, Math.sin(a) * d, 4.6 - i * 0.14, 0.38]);
  }
  pads.push([bend(36), 38, 0, 5.4, 0.46]);
  leafy(v, pads, r, PINE);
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
function bamboo(seed, n = 15) {
  const v = new Vox(-13, 0, -13, 13, 44, 13), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 4.4, x0 = Math.cos(a) * d, z0 = Math.sin(a) * d, ht = 25 + r() * 16, lean = 3 + r() * 5;
    for (let y = 0; y < ht; y++) {
      const t = y / ht, k = lean * t * t * t * 1.4, x = Math.round(x0 + Math.cos(a) * k), z = Math.round(z0 + Math.sin(a) * k);
      v.set(x, y, z, y % 5 === 4 ? C.caneD : i % 3 ? C.cane : C.b2);
      if (t > 0.36 && (y + i) % 2 === 0) for (let q = 0; q < 3; q++) {
        const b = r() * 6.28, L = 1 + r() * 2.6 * (1.2 - Math.abs(t - 0.72));
        for (let l = 1; l <= L + 1; l++) v.set(Math.round(x + Math.cos(b) * l), Math.round(y - l * 0.5), Math.round(z + Math.sin(b) * l), [C.b1, C.b2, C.b3][Math.floor(r() * 3)]);
      }
    }
  }
  return v;
}
function banana(seed) {
  const v = new Vox(-11, 0, -11, 11, 24, 11), r = rng(seed);
  for (const [sx, sz, h] of [[0, 0, 11], [4, 2, 7], [-3, 3, 6]]) {
    v.sq(1, 0, h, C.b2, sx, sz), v.box(sx, 0, sz, sx, h, sz, C.b3);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + r(), L = h * 0.72 + r() * 2;
      for (let t = 0; t < L; t += 0.5) {
        const y = h + Math.sin((t / L) * 2.5) * 4 - (t / L) * 2, w = t > 1.5 && t < L - 0.6 ? 1 : 0;
        for (let k = -w; k <= w; k++) v.set(Math.round(sx + Math.cos(a) * t - Math.sin(a) * k), Math.round(y), Math.round(sz + Math.sin(a) * t + Math.cos(a) * k), k === 0 ? C.b3 : (i + Math.floor(t)) % 3 ? C.t1 : C.t2);
      }
    }
  }
  v.box(1, 8, 1, 2, 10, 2, C.y1), v.box(1, 6, 1, 1, 7, 1, C.v2);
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
const fern = () => small(7, 7, 0.28, (v) => {
  for (let i = 0; i < 8; i++) for (let t = 0; t < 6; t += 0.5) {
    const a = i * 0.785, x = Math.cos(a) * t, z = Math.sin(a) * t, y = Math.sin(t * 0.55) * 4.4;
    v.set(Math.round(x), Math.round(y), Math.round(z), C.t3);
    if (t > 1) for (const s of [-1, 1]) v.set(Math.round(x - Math.sin(a) * s), Math.round(y - 0.4), Math.round(z + Math.cos(a) * s), t % 1 ? C.t1 : C.n1);
  }
});
const reeds = () => small(5, 16, 0.3, (v) => [[0, 0, 13], [-2, 1, 10], [2, -1, 11], [1, 2, 8], [-1, -2, 12], [3, 1, 7], [-3, -1, 8]].forEach(([x, z, h]) => (v.box(x, 0, z, x, h, z, h > 10 ? C.reed : C.l2), h > 9 && v.box(x, h - 2, z, x, h, z, C.pineT))));
const rice = () => small(4, 7, 0.3, (v) => [[0, 0, 5], [-2, -1, 4], [1, 2, 4], [2, -2, 5], [-2, 2, 3], [0, -3, 3]].forEach(([x, z, h]) => (v.box(x, 0, z, x, h, z, h > 3 ? C.rice2 : C.rice), v.set(x + 1, h, z, C.rice))));
const teaBush = () => small(6, 6, 0.4, (v) => v.ell(0, 1.6, 0, 5, 2.8, 3.4, (x, y, z) => (y > 2 && hash2(x + 9, z + 9, 2) < 0.5 ? C.tea2 : C.tea1)));
const cabbage = () => small(3, 4, 0.34, (v) => (v.ell(0, 1, 0, 2.6, 1.8, 2.6, (x, y, z) => ((x + z) & 1 ? C.t3 : C.t1)), v.sq(1, 2, 2, C.b3)));
const drift = () => small(8, 4, 0.6, (v) => (v.ell(0, 0, 0, 7, 2.4, 5, C.snow), v.ell(3, 0, 2, 4, 1.8, 4, C.snow), v.ell(-3, 0, -2, 4, 1.6, 4, C.snow)));
const boulder = (seed) => {
  const v = new Vox(-6, -2, -6, 6, 7, 6), r = rng(seed);
  for (const [x, y, z, a, b, c] of [[0, 1, 0, 5, 3.6, 4], [2, 2, 1, 3, 3.4, 3.4], [-2, 1, -2, 3.4, 2.6, 3]]) v.ell(x, y, z, a, b, c, (X, Y, Z, p, q) => (q > 0.5 && r() < 0.4 ? C.moss : r() < 0.3 ? C.st2 : r() < 0.4 ? C.st3 : C.st1));
  return meshVox(v, 0.5);
};
const crystal = () => small(5, 12, 0.3, (v) => [[0, 0, 10], [2, 1, 7], [-3, 1, 6], [0, -3, 5], [-1, 3, 4]].forEach(([x, z, h]) => (v.box(x, 0, z, x + 1, h - 2, z + 1, C.iceD), v.box(x, h - 1, z, x, h, z, C.ice))));

// ---------------------------------------------------------------- Shan houses
function tiled(v, hx, hz, y, over, straw, cx = 0, cz = 0, orn = true) {
  // steep pitched roof, ridge along x, horns crossing at the gables
  const n = hz + over, A = straw ? [C.th1, C.th2, C.bam] : [C.rf1, C.rf2, C.rf3];
  for (let j = 0; j <= n; j++) {
    const d = n - j, yy = y + Math.floor(j * 0.86);
    for (let x = -hx - over; x < hx + over; x++) for (const s of [0, 1]) for (let q = 0; q < 2; q++) if (d - q >= 0) {
      const z = s ? -d - 1 + q : d - q, e = x === -hx - over || x === hx + over - 1;
      v.set(cx + x, yy, cz + z, e || j === 0 ? C.woodD : (x + (j & 1) * 2) % 4 === 0 ? A[1] : j % 3 === 0 ? A[2] : A[0]);
    }
    if (d > 2) for (const x of [-hx + 1, hx - 2]) v.box(cx + x, yy, cz - d + 1, cx + x, yy, cz + d - 2, j & 1 ? C.weave : C.wood);
  }
  const t = y + Math.floor(n * 0.86);
  v.box(cx - hx - over, t + 1, cz - 1, cx + hx + over - 1, t + 1, cz, straw ? C.th2 : C.woodD);
  if (orn) for (const x of [-hx - over, hx + over - 1]) for (let k = 0; k < 5; k++) v.set(cx + x, t + 1 + k, cz - 1 - k, C.woodL), v.set(cx + x, t + 1 + k, cz + k, C.woodL);
  return t;
}
function lit(v, x, y, z, side, w = 3) {
  for (let j = -1; j < 5; j++) for (let a = -1; a <= w; a++) {
    const c = j < 0 || j > 3 || a < 0 || a === w || a === w >> 1 ? C.woodD : C.win;
    side ? v.set(x, y + j, z + a, c) : v.set(x + a, y + j, z, c);
  }
}
/** every house draws its own plan from the seed: size, height of the stilts, roof of tiles or
 *  straw, woven or plank walls, balcony, side wing, upper gable, stairs left or right */
function house(i, kind) {
  const r = rng(700 + i * 31), v = new Vox(-24, 0, -18, 24, 52, 24);
  const W = 10 + Math.floor(r() * 4), D = 7 + Math.floor(r() * 3), F = 6 + Math.floor(r() * 4), h = 9 + Math.floor(r() * 3);
  const straw = kind === 3 && i % 2 === 1, woven = kind === 1 || kind === 3, wing = kind === 2, two = kind === 0 && i % 2 === 0;
  const post = (x, z) => v.box(x, 0, z, x + 1, F, z + 1, C.woodD);
  const bal = 5 + (i % 3);
  for (let k = 0; k < 4; k++) for (const z of [-D, 0, D - 2]) post(Math.round(-W + (k * (W * 2 - 2)) / 3), z);
  for (const x of [-W, -1, W - 2]) post(x, D + bal - 2);
  v.box(-W - 1, F, -D - 1, W, F, D + bal, C.woodL);
  const wall = (x0, z0, x1, z1, y0, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1) {
      const corner = (x === x0 || x === x1 - 1) && (z === z0 || z === z1 - 1);
      v.set(x, y, z, corner || y === y0 || y === y1 ? C.woodD : woven ? (((x + z + 64) >> 1) + (y >> 1)) & 1 ? C.weave : C.bamD : (x + z) % 3 === 0 ? C.woodD : y % 2 ? C.wood : C.woodL);
    }
  };
  wall(-W, -D, W, D, F + 1, F + h);
  for (const z of [D - 1, -D]) lit(v, -W + 3, F + 4, z, 0, 3 + (i % 2)), lit(v, W - 7, F + 4, z, 0, 3);
  lit(v, W - 1, F + 4, -2, 1), lit(v, -W, F + 4, -2, 1);
  v.box(-2, F + 1, D - 1, 1, F + 8, D - 1, C.woodD), v.box(-1, F + 1, D - 1, 0, F + 6, D - 1, C.win);
  // balcony with a carved rail, ladder stairs on one side
  const sx = i % 2 ? -W + 1 : W - 6, zb = D + bal;
  for (let x = -W - 1; x < W + 1; x++) if (x < sx || x > sx + 4) v.set(x, F + 4, zb, C.woodL), x & 1 && v.box(x, F + 1, zb, x, F + 3, zb, woven ? C.bam : C.wood);
  for (let z = D; z < zb; z++) for (const x of [-W - 1, W]) v.set(x, F + 4, z, C.woodL), z & 1 && v.box(x, F + 1, z, x, F + 3, z, C.wood);
  for (const x of [-W - 1, W]) v.box(x, F + 1, zb, x, F + h - 2, zb, C.woodD);
  const run = F > 8 ? 1 : 0;
  for (let j = 0; j < F; j++) v.box(sx, 0, zb + 1 + (j >> run), sx + 4, F - 1 - j, zb + 1 + (j >> run), j & 1 ? C.wood : C.woodL);
  for (let j = 0; j < 5; j++) v.box(-W - 2, F + h - 3 + (j >> 1), zb + 1 - j * (bal > 5 ? 2 : 1), W + 1, F + h - 3 + (j >> 1), zb + 2 - j * (bal > 5 ? 2 : 1), straw ? (j % 2 ? C.th1 : C.th2) : j % 2 ? C.rf1 : C.rf2);
  const t = tiled(v, W, D, F + h + 1, 3, straw);
  if (two) {
    // small raised attic with its own gable
    wall(-5, -4, 5, 4, t - 3, t + 3), lit(v, -1, t - 1, 3, 0, 3), lit(v, -1, t - 1, -4, 0, 3), tiled(v, 5, 4, t + 4, 2, straw);
  }
  if (wing) {
    const x0 = i % 4 < 2 ? W : -W - 8;
    for (const x of [x0 + 1, x0 + 6]) for (const z of [-D + 1, D - 5]) post(x, z);
    v.box(x0, F, -D, x0 + 7, F, D - 3, C.woodL), wall(x0, -D, x0 + 8, D - 3, F + 1, F + h - 3), lit(v, x0 + 2, F + 3, D - 4, 0, 3);
    for (let j = 0; j < 5; j++) v.box(x0 - 1, F + h - 2 + j, -D - 1 + j, x0 + 8, F + h - 2 + j, D - 3 - j, j % 2 ? C.rf1 : C.rf2);
  }
  // things kept under the house
  for (const x of [-W + 3, -W + 7]) v.ell(x, 1.5, -2, 1.7, 2, 1.7, C.clay);
  if (i % 3 === 0) for (let k = 0; k < 4; k++) v.box(1, k, -5, W - 3, k, -4 + (k & 1), k & 1 ? C.logE : C.wood);
  else v.box(2, 0, -5, 7, 3, 0, C.bamD), v.box(3, 3, -4, 6, 3, -1, C.y1);
  v.box(sx < 0 ? 3 : -6, F + h - 4, zb - 2, sx < 0 ? 4 : -5, F + h - 3, zb - 1, C.lamp);
  return { geo: meshVox(v, 0.46, { bottom: false }), W: (W + 1) * 0.46, D: (D + 1) * 0.46, top: (t + (two ? 14 : 3)) * 0.46, eave: (F + h) * 0.46 };
}
function teaHouse() {
  const v = new Vox(-22, 0, -16, 22, 48, 20);
  v.box(-18, 0, -12, 17, 1, 14, C.woodL);
  for (const x of [-18, -7, 5, 16]) for (const z of [-12, 1, 12]) v.box(x, 2, z, x + 1, 15, z + 1, C.woodD);
  v.box(-17, 2, -12, 16, 14, -11, C.wood);
  for (let x = -15; x < 15; x += 6) lit(v, x, 6, -11, 0), lit(v, x, 6, -13, 0);
  v.box(-9, 13, -14, 8, 15, -13, K.redD), v.box(-8, 14, -14, 7, 14, -14, K.gold), v.box(-9, 12, 14, 8, 14, 14, K.redD), v.box(-8, 13, 15, 7, 13, 15, K.gold);
  for (const [x, z] of [[-13, -2], [-3, 5], [8, -3], [12, 7], [-13, 8]]) {
    v.box(x - 2, 4, z - 2, x + 1, 4, z + 1, C.woodL), v.box(x - 1, 2, z - 1, x, 3, z, C.woodD), v.set(x, 5, z, C.cream), v.set(x - 2, 5, z + 1, C.cream), v.box(x - 1, 5, z - 1, x - 1, 6, z - 1, K.bronze);
    for (const s of [-4, 3]) v.box(x + s, 2, z - 1, x + s, 3, z, K.red);
  }
  v.box(-16, 2, -9, -8, 6, -8, C.woodL), v.box(-15, 7, -9, -9, 10, -9, C.win);
  for (const x of [-10, 2, 12]) v.box(x, 13, 6, x, 15, 6, C.woodD), v.box(x - 1, 11, 5, x, 12, 6, C.lamp);
  for (let j = 0; j < 5; j++) v.box(-20 + j, 16 + j, -14 + j, 19 - j, 16 + j, 16 - j, j ? (j % 2 ? C.rf1 : C.rf3) : C.woodD);
  v.box(-14, 21, -8, 13, 23, 10, C.wood);
  for (let j = 0; j < 9; j++) v.box(-16, 24 + j, -10 + j, 15, 24 + j, 12 - j, j ? (j % 2 ? C.rf1 : C.rf2) : C.woodD);
  for (const x of [-16, 15]) for (let k = 0; k < 4; k++) v.set(x, 33 + k, 1 - k, C.woodL), v.set(x, 33 + k, 1 + k, C.woodL);
  return meshVox(v, 0.46, { bottom: false });
}
function zayat() {
  const v = new Vox(-20, 0, -16, 20, 62, 16);
  v.box(-16, 0, -12, 15, 2, 11, K.ivory), v.box(-17, 3, -13, 16, 3, 12, C.woodL);
  for (const x of [-14, -5, 3, 12]) for (const z of [-10, 8]) column(v, x, z, 4, 15);
  v.box(-14, 16, -11, 13, 16, 10, K.redD);
  for (const x of [-9, -1, 7]) v.box(x, 13, -1, x + 1, 15, 0, C.lamp);
  tier(v, 0, 0, 17, 18, 14, { rise: 5, inset: 8, orn: 3 });
  v.box(-9, 22, -6, 8, 23, 5, K.red);
  tier(v, 0, 0, 24, 11, 8, { rise: 4, inset: 5, orn: 3 });
  pyatthat(v, 0, 0, 28, 4, 1, { band: 4, rise: 3, top: 12, R: 3 });
  return meshVox(v, 0.42, { bottom: false });
}
const GOODS = [['#f2a02e', '#8fbb4a', '#f0c03a'], ['#f7a8c4', '#fbf3ea', '#c4352b'], ['#7bb04a', '#f2a02e', '#b0413a'], ['#34507e', '#b3382c', '#e0a63a']];
function stall(seed) {
  const v = new Vox(-12, 0, -9, 12, 22, 9), r = rng(seed), a = CLOTH[seed % 4], b = CLOTH[4];
  for (const x of [-10, 9]) for (const z of [-6, 5]) v.box(x, 0, z, x, 14, z, C.bam);
  v.box(-9, 4, -3, 8, 5, 4, C.wood), v.box(-9, 0, 4, 8, 3, 4, C.bam);
  for (let j = 0; j < 4; j++) for (let x = -11; x < 11; x++) v.box(x, 15 + j, -8 + j * 2, x, 15 + j, 7 - j * 2, ((x + 12) >> 1) & 1 ? a : b);
  for (let x = -11; x < 11; x++) for (const z of [7, -8]) v.box(x, 13 + (x & 1), z, x, 14, z, ((x + 12) >> 1) & 1 ? a : b);
  const goods = GOODS[seed % 4].map((c) => pal(c));
  for (let x = -8; x < 8; x += 3) for (let z = -2; z < 4; z += 3) {
    const c = goods[Math.floor(r() * 3)];
    if (seed === 1) v.box(x, 6, z, x, 8, z, C.l2), v.box(x - 1, 8, z - 1, x + 1, 9, z + 1, c); // flowers in jars
    else v.box(x, 6, z, x + 1, 6, z + 1, c), r() < 0.6 && v.set(x, 7, z, goods[Math.floor(r() * 3)]);
  }
  v.box(-1, 12, 0, 0, 13, 1, C.lamp);
  return meshVox(v, 0.34, { bottom: false });
}
const basket = () => small(5, 6, 0.3, (v) => (v.disc(3.4, 0, 2, (x, y, z) => ((x + y + z) & 1 ? C.bam : C.bamD)), v.disc(3.8, 3, 3, C.bamD), v.disc(2.8, 3, 4, (x, y, z) => ((x * 3 + z) % 4 ? C.y1 : C.l3))));
const jar = () => small(4, 9, 0.3, (v) => (v.disc(1.6, 0, 0, C.clay), v.disc(2.8, 1, 4, C.clay), v.disc(2.2, 5, 5, K.deep), v.disc(1.5, 6, 6, C.clay), v.disc(2, 7, 7, C.clay)));
/** split-bamboo fence with a lattice */
const fence = () => small(6, 9, 0.36, (v) => {
  for (const x of [-6, -2, 2]) v.box(x, 0, 0, x, 6, 0, C.bamD);
  for (let x = -6; x < 6; x++) v.set(x, 1 + ((x + 6) % 4), 0, C.bam), v.set(x, 5 - ((x + 6) % 4), 0, C.weave);
  v.box(-6, 6, 0, 5, 6, 0, C.bam);
});
/** a cord between two poles with the family wash */
const laundry = (k) => {
  const v = new Vox(-12, 0, -1, 12, 14, 2);
  v.box(-11, 0, 0, -11, 12, 0, C.bam), v.box(10, 0, 0, 10, 12, 0, C.bam), v.box(-11, 11, 0, 10, 11, 0, C.bamD);
  [[-9, 4, CLOTH[k % 5]], [-4, 3, C.cream], [0, 5, CLOTH[(k + 2) % 5]], [6, 3, C.indigo]].forEach(([x, w, c]) => {
    v.box(x, 4 + ((x + k) & 1), 0, x + w - 1, 10, 0, c), v.box(x, 6, 0, x + w - 1, 6, 0, k % 2 ? C.cream : CLOTH[1]);
  });
  return meshVox(v, 0.32, { bottom: false });
};
const woodpile = () => small(8, 8, 0.34, (v) => {
  for (let y = 0; y < 6; y++) for (let z = -4; z < 4; z++) if (y < 5 || Math.abs(z) < 3) v.box(-7, y, z, 6, y, z, (y + z) & 1 ? C.wood : C.woodD), v.set(-7, y, z, C.logE), v.set(6, y, z, (y * 3 + z) % 2 ? C.logE : C.woodL);
});
/** arched timber footbridge across the stream */
function bridgeGeo() {
  const L = Math.round((BRIDGE.b - BRIDGE.a) / 0.35), H2 = L >> 1, v = new Vox(-H2 - 4, -16, -10, H2 + 5, 22, 10);
  for (let i = 0; i < L; i++) {
    const x = i - H2, y = Math.round((deckY(BRIDGE.a + (i + 0.5) * 0.35) - G0) / 0.35);
    v.box(x, y - 1, -7, x, y - 1, 6, i % 3 === 2 ? C.woodD : i % 3 ? C.woodL : C.wood), v.box(x, y - 2, -6, x, y - 2, -5, C.woodD), v.box(x, y - 2, 4, x, y - 2, 5, C.woodD);
    for (const z of [-7, 6]) {
      v.set(x, y + 5, z, C.woodL), i % 2 && v.set(x, y + 2, z, C.wood);
      if (i % 9 === 4) v.box(x, y, z, x, y + 6, z, C.woodD), v.set(x, y + 7, z, K.goldLo);
      if (i === 15 || i === L - 16) v.box(x, -14, z, x + 1, y, z, C.woodD);
    }
  }
  for (const e of [1, L - 3]) for (const z of [-9, 7]) v.box(e - H2, -2, z, e - H2 + 1, 10, z + 1, C.woodD), v.box(e - H2, 11, z, e - H2 + 1, 13, z + 1, C.lamp), v.box(e - H2 - 1, 14, z - 1, e - H2 + 2, 14, z + 2, C.rf2);
  return meshVox(v, 0.35);
}

export function buildNature(scene, dense = 1) {
  const r = rng(2369);
  const lights = [], lod = [], chimneys = [], eaves = [], warm = [1.0, 0.58, 0.22];
  const inLand = (o) => o.x > LO + 2 && o.x < HI - 2 && o.z > LO + 2 && o.z < HI - 2 && isOcc(o.x, o.z) !== 2 && !wetAt(o.x, o.z);

  // ---------------------------------------------------------------- the village
  const fe = [], jars = [], hm = voxMat(0.46), wash = [[], [], []], piles = [];
  HOUSES.forEach(([x, z, q, kind], i) => {
    const y = terrainY(x, z), a = (q * Math.PI) / 2 + (r() - 0.5) * 0.16, g = house(i, kind);
    place(scene, g.geo, hm, x, y, z, 'teak house', a);
    lights.push([x, z, 13, 0.6, ...warm]);
    const c = Math.cos(a), s = Math.sin(a), at = (u, w) => [x + u * c + w * s, z - u * s + w * c];
    q % 2 ? solidBox(x - g.D - 1, z - g.W, x + g.D + 2, z + g.W) : solidBox(x - g.W, z - g.D - 1, x + g.W, z + g.D + 2);
    if (i % 2 === 0 || r() < 0.3) {
      const [cx, cz] = at(2.4, -1);
      chimneys.push([cx, y + g.top - 1.5, cz]);
    }
    for (const s1 of [-1, 1]) {
      const p = at(-g.W, s1 * (g.D + 1.2)), p2 = at(g.W, s1 * (g.D + 1.2));
      eaves.push([p[0], p[1], p2[0], p2[1], y + g.eave]);
    }
    for (const u of [-9.6, 9.6]) for (let k = -1; k <= 1; k++) {
      const [fx, fz] = at(u, k * 4.3);
      fe.push({ x: fx, z: fz, r: a + Math.PI / 2 });
    }
    for (let k = -2; k <= 2; k++) {
      const [fx, fz] = at(k * 4.3, -9.4);
      fe.push({ x: fx, z: fz, r: a });
    }
    const [jx, jz] = at(7.6, 6), [lx, lz] = at(-8, 6.4), [wx, wz] = at(8, -3);
    jars.push({ x: jx, z: jz }, { x: jx + 1.4, z: jz + 0.6 });
    if (i % 2) wash[i % 3].push({ x: lx, y: terrainY(lx, lz), z: lz, r: a + 1.2 });
    if (i % 3 !== 1) piles.push({ x: wx, y: terrainY(wx, wz), z: wz, r: a + Math.PI / 2 });
  });
  instanced(scene, woodpile(), voxMat(0.34), piles.filter(inLand), { name: 'woodpile' });
  wash.forEach((l, k) => instanced(scene, laundry(k), voxMat(0.32), l.filter(inLand), { name: 'laundry' }));
  const ty = terrainY(TEA[0], TEA[1]);
  place(scene, teaHouse(), hm, TEA[0], ty, TEA[1], 'tea house');
  solidBox(TEA[0] - 9, TEA[1] - 6, TEA[0] + 9, TEA[1] + 6), lights.push([TEA[0], TEA[1], 16, 1, ...warm]), chimneys.push([TEA[0] - 5, ty + 15, TEA[1]]);
  eaves.push([TEA[0] - 9, TEA[1] + 7.4, TEA[0] + 9, TEA[1] + 7.4, ty + 7.2]);
  instanced(scene, zayat(), voxMat(0.42), ZAYAT.map(([x, z, q]) => (lights.push([x, z, 14, 0.9, ...warm]), solidBox(x - 5, z - 4, x + 5, z + 4), { x, z, y: terrainY(x, z), r: (q * Math.PI) / 2 })), { name: 'rest pavilion' });
  instanced(scene, fence(), voxMat(0.36), fe.filter(inLand).map((o) => (block(o.x, o.z, 1), { ...o, y: terrainY(o.x, o.z) })), { name: 'fence' });
  place(scene, bridgeGeo(), voxMat(0.35), (BRIDGE.a + BRIDGE.b) / 2, G0, BRIDGE.z, 'wooden bridge');
  for (const x of [BRIDGE.a, BRIDGE.b]) lights.push([x, BRIDGE.z, 9, 0.9, ...warm]);
  block((BRIDGE.a + BRIDGE.b) / 2, BRIDGE.z, 8, 2);

  // the market square: fruit, flowers, vegetables, Shan cloth
  const stalls = [];
  for (const [x, z, a, k] of [[31, 125, 0.9, 0], [36.5, 138, 2.5, 1], [47, 138.4, -2.6, 2], [52.6, 128.6, -1.4, 3], [34, 119.5, 0.5, 1], [29, 133.6, 1.7, 2]]) {
    stalls.push({ x, z, y: terrainY(x, z), r: a, k });
    block(x, z, 4), solidBox(x - 3, z - 3, x + 3, z + 3), lights.push([x, z, 10, 0.85, ...warm]);
  }
  for (let k = 0; k < 4; k++) instanced(scene, stall(k), voxMat(0.34), stalls.filter((s) => s.k === k), { name: 'market stall' });
  const bk = [];
  for (const s of stalls) for (const q of [-1, 1]) {
    const x = s.x + Math.cos(s.r) * q * 4.4, z = s.z - Math.sin(s.r) * q * 4.4;
    bk.push({ x, z, y: terrainY(x, z), r: q });
  }
  instanced(scene, basket(), voxMat(0.3), bk.filter(inLand), { name: 'basket' });
  instanced(scene, jar(), voxMat(0.3), jars.filter(inLand).map((o) => ({ ...o, y: terrainY(o.x, o.z) })), { name: 'water jar' });

  // rice on the terraces, rows of tea on the slope behind them, vegetables by the lake
  const rl = [], tl = [], vg = [];
  for (let x = PADDY.x0 + 2.4; x < PADDY.x1 - 1; x += 2.1) for (let z = PADDY.z0 + 2; z < PADDY.z1; z += 2) {
    const gx = (((x - PADDY.x0) % 15) + 15) % 15, gz = (PADDY.z1 - z) % 9;
    if (gx > 2 && gz > 2 && gz < 7.6) rl.push({ x: x + r() * 0.5, y: terrainY(x, z) - 0.1, z: z + r() * 0.5, r: r() * 6, s: 0.8 + r() * 0.4 });
  }
  for (let z = 64; z < 90; z += 3.6) for (let x = -120; x < -66; x += 2.6) {
    const zz = z + Math.sin(x * 0.08) * 3;
    if (isOcc(x, zz) || slopeAt(x, zz) > 1.3 || fbm(x / 20, zz / 20, 12, 2) < 0.3) continue;
    tl.push({ x, y: terrainY(x, zz) - 0.1, z: zz, r: (r() - 0.5) * 0.3, s: 0.9 + r() * 0.2 });
  }
  for (const t of tl) block(t.x, t.z, 1);
  for (let x = FIELD.x0 + 1; x < FIELD.x1; x += 3) for (let z = FIELD.z0 + 1.4; z < FIELD.z1; z += 1.9) vg.push({ x: x + 1.6, y: terrainY(x, z), z, r: r() * 6, s: 0.8 + r() * 0.5, c: x < FIELD.x0 + 9 ? '#ffffff' : '#d8ffcc' });
  instanced(scene, rice(), voxMat(0.3, ['SWAY'], { flex: 12 }), rl, { cast: false, name: 'rice' });
  instanced(scene, teaBush(), voxMat(0.4), tl, { name: 'tea rows' });
  instanced(scene, cabbage(), voxMat(0.34), vg, { cast: false, name: 'vegetables' });

  // ---------------------------------------------------------------- trees
  const purple = [C.v1, C.v2, C.v3, C.l2], cherry = [C.pk, C.pk2, C.w1, C.l2], gold = [C.y1, C.y1, C.y3, C.l2];
  const B = true, S = false; // counted as a large or a middle-sized tree
  const kinds = {
    pineA: [pine(50, 10, 3, 4), 4.4, B], pineB: [pine(42, 9, 8, 4), 4, B], pineOld: [oldPine(5), 5, B], pineC: [pine(30, 7, 12, 3), 3, S],
    cypress: [cypress(26, 4), 2.6, S], evergreen: [broad(14, { trunk: 9, spread: 4, size: 4.6, n: 5, pals: PINE, dim: 14, h: 32 }), 4.4, S],
    rain: [broad(3), 7, B], tropic: [broad(9, { trunk: 12, pals: TROPIC }), 6.8, B],
    banyan: [broad(21, { trunk: 9, spread: 9, size: 6.4, n: 9, dim: 21, h: 36, roots: 1 }), 8.6, B],
    bodhi: [broad(27, { trunk: 10, spread: 8, size: 5.8, n: 8, pals: TROPIC, dim: 19, h: 36 }), 8, B],
    young: [broad(44, { trunk: 7, spread: 3, size: 3.6, n: 4, dim: 11, h: 24 }), 3.4, S], young2: [broad(47, { trunk: 6, spread: 3.4, size: 3.4, n: 5, pals: TROPIC, dim: 11, h: 22 }), 3.4, S],
    purple: [broad(5, { trunk: 8, spread: 4, size: 4, n: 5, pals: purple, under: GREENS, dim: 13, h: 28 }), 4.2, S],
    cherry: [broad(12, { trunk: 7, spread: 4.6, size: 3.8, n: 6, pals: cherry, under: cherry, dim: 13, h: 26 }), 4.2, S], // wild Himalayan cherry
    padauk: [broad(31, { trunk: 9, spread: 4.4, size: 4.2, n: 5, pals: gold, under: GREENS, dim: 14, h: 30 }), 4.4, S],
    bambooA: [bamboo(2), 4.4, S], bambooB: [bamboo(6, 11), 4, S], banana: [banana(3), 3.2, S],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), trees = [], count = [0, 0];
  const clear = (x, z, rad) => {
    if (x < LO + rad * 0.8 || z < LO + rad * 0.8 || x > HI - rad * 0.8 || z > HI - rad * 0.8 || isOcc(x, z)) return false;
    for (let i = 0; i < 10; i++) if (isOcc(x + Math.cos(i * 0.628) * rad, z + Math.sin(i * 0.628) * rad)) return false;
    return true;
  };
  const plant = (k, x, z, s) => {
    const shade = 0.86 + r() * 0.26;
    const t = { x, z, y: terrainY(x, z) - 0.4, r: r() * 6.28, s, sy: s * (0.9 + r() * 0.22), c: new THREE.Color(shade * (0.95 + r() * 0.12), shade, shade * 0.95), k };
    lists[k].push(t), trees.push(t), count[kinds[k][2] ? 0 : 1]++;
    block(x, z, Math.max(1.4, kinds[k][1] * s * 0.6)), solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  // trees with a place of their own
  plant('bodhi', BODHI.x, BODHI.z, 0.74);
  plant('banyan', 14, 98, 0.95), plant('banyan', 118, 110, 0.85);
  for (const [k, x, z, s] of [['cherry', -74, -8, 0.66], ['cherry', 17, 16, 0.5], ['padauk', -73, 17, 0.55], ['pineC', -75, -58, 0.8], ['pineC', 1, -64, 0.62], ['cypress', -46, -62, 0.6], ['cypress', -10, -63, 0.6], ['cherry', 13, -22, 0.6], ['young2', -42, 17, 0.5], ['pineOld', 31, -16, 0.6], ['pineOld', 47, -14, 0.5], ['pineB', -46, 31, 0.6], ['pineB', -10, 30, 0.6], ['pineOld', 54, -60, 0.62], ['cherry', 88, 36, 0.62], ['purple', 118, 4, 0.7], ['cherry', 64, 22, 0.66], ['banana', 138, 112, 0.9], ['banana', -100, 144, 0.9], ['banana', 100, 142, 0.9], ['banana', -36, 143, 0.9], ['banana', 58, 80, 0.9]]) if (inWall(x, z) || !isOcc(x, z)) plant(k, x, z, s);
  // nothing may grow where the film camera flies, or into the view from the cliff pavilion
  const lane = [];
  for (let t = 0; t < FILM_LEN; t += 0.35) {
    const p = filmEye(t), e = p.eye, d = p.at;
    const l = Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z);
    for (const u of [0, 7, 14, 21]) lane.push([e.x + ((d.x - e.x) * u) / l, e.y + ((d.y - e.y) * u) / l, e.z + ((d.z - e.z) * u) / l, 2]);
  }
  for (let u = 4; u < 60; u += 4) lane.push([VIEW.x + 5 + u * 0.52, TOPY + 4 - u * 0.36, VIEW.z + 5 + u * 0.85, 5 + u * 0.16]);
  const inLane = (x, z, y, rad, top) => lane.some((q) => top > q[1] - 2.5 && y < q[1] + 4 && Math.hypot(q[0] - x, q[2] - z) < rad + q[3]);
  const lakeside = (x, z) => Math.min(Math.hypot(x - 96, z - 6) - 30, lineDist(x, z, RIVER)[0] - 8);
  const want = [
    // kind, how many, size, spread of sizes, where it likes to grow
    ['pineA', 34, 0.66, 0.2, (y) => y > 26], ['pineB', 26, 0.7, 0.2, (y) => y > 20], ['pineOld', 11, 0.66, 0.16, (y, x, z) => y > 24 && slopeAt(x, z) < 3],
    ['rain', 10, 0.74, 0.2, (y) => y < 30], ['tropic', 12, 0.72, 0.2, (y) => y < 34],
    ['bambooA', 18, 0.7, 0.16, (y, x, z) => y < 40 && (lakeside(x, z) < 34 || Math.abs(x + 4) < 34)], ['bambooB', 16, 0.66, 0.2, (y) => y < 44],
    ['cherry', 12, 0.66, 0.14, (y) => y < 50], ['purple', 7, 0.66, 0.14, (y) => y < 30], ['padauk', 8, 0.66, 0.14, (y) => y < 34], ['banana', 14, 0.8, 0.2, (y, x, z) => y < 17 && z > 40],
    ['pineC', 58, 0.74, 0.26, (y) => y > 17], ['evergreen', 34, 0.66, 0.2, (y) => y > 16], ['cypress', 26, 0.76, 0.2, (y) => y > 18], ['young', 22, 0.74, 0.2, (y) => y < 46], ['young2', 20, 0.74, 0.2, (y) => y < 40],
  ];
  for (const [k, n, s0, ds, ok] of want) for (let i = 0, t = 0; i < n * dense && t < 4000; t++) {
    const x = LO + r() * (HI - LO), z = LO + r() * (HI - LO), s = s0 + r() * ds, y = terrainY(x, z);
    if (!ok(y, x, z) || slopeAt(x, z) > 2.6 || Math.hypot(x - FAR.x, z - FAR.z) < 10) continue;
    // keep the view of the falls, the stairs and the temple front open
    if (x > 56 && x < 112 && z > -84 && z < 34 && Math.abs(x - (z < -21 ? streamX(z) : 92)) < (z < -20 ? 13 : 20)) continue;
    if (Math.abs(x - STAIR.x) < 14 && z > STAIR.z0 && z < STAIR.z1 + 4) continue;
    if (!clear(x, z, kinds[k][1] * s * (y > 18 ? 0.62 : 0.85))) continue;
    if (inLane(x, z, y, kinds[k][1] * s, y + 25 * s)) continue;
    plant(k, x, z, s), i++;
  }
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']), bh = voxMat(0.5, ['SWAY'], { flex: 2.1 }), bo = voxMat(1, ['SWAY'], { flex: 2.1 });
  const dep = [swayDepth(1), swayDepth(2.1)];
  for (const k in kinds) if (lists[k].length) {
    const bam = k.startsWith('bam') || k === 'banana', n0 = lod.length;
    lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), meshVox(halve(kinds[k][0]), 1), bam ? bh : hiM, bam ? bo : loM, lists[k], lod, `tree ${k}`, 80);
    for (const c of lod.slice(n0)) c.hi.customDepthMaterial = c.lo.customDepthMaterial = dep[bam ? 1 : 0];
  }

  // ---------------------------------------------------------------- ground cover
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries * dense; i++) {
      const x = LO + 2 + r() * (HI - LO - 4), z = LO + 2 + r() * (HI - LO - 4);
      if (!isOcc(x, z) && slopeAt(x, z, 1) < 2) fn(x, z, terrainY(x, z), fbm(x / 33, z / 33, 141, 3));
    }
  };
  const gl = [], rf = [], yf = [], bf = [], bl = [], bp = [], br = [], fl = [], bd = [[], []];
  const g = (l, x, y, z, s, ds) => l.push({ x, y, z, r: r() * 6.3, s: s + r() * ds });
  scatter(11000, (x, z, y, m) => (m > 0.4 || r() < 0.4) && g(gl, x, y, z, 0.7, 0.8));
  scatter(2600, (x, z, y, m) => m > 0.44 && y < 60 && g(r() < 0.4 ? rf : r() < 0.6 ? yf : bf, x, y, z, 0.7, 0.5));
  scatter(760, (x, z, y) => g(r() < 0.82 ? bl : r() < 0.5 ? bp : br, x, y - 0.2, z, 0.6, 0.7));
  scatter(1500, (x, z, y) => y > 17 && g(fl, x, y, z, 0.8, 0.8)); // ferns under the trees
  scatter(420, (x, z, y) => g(bd[r() < 0.5 ? 0 : 1], x, y, z, 0.35, 0.6));
  // temple lawns and flower beds
  for (let i = 0; i < 900; i++) {
    const x = WALL.x0 + 3 + r() * (WALL.x1 - WALL.x0 - 6), z = WALL.z0 + 3 + r() * (WALL.z1 - WALL.z0 - 6);
    if (Math.abs(x - TM.x) < 34 && z > -64 && z < 21) continue;
    if (Math.abs(x + 67) < 13 && Math.abs(z + 34) < 17) continue;
    if (Math.hypot(x - BODHI.x, z - BODHI.z) < 11 || groundY(x, z) > TOPY + 0.1 || Math.max(Math.abs(x - 9), Math.abs(z - 8)) < 8) continue;
    r() < 0.8 ? g(gl, x, TOPY, z, 0.5, 0.4) : g(r() < 0.5 ? rf : yf, x, TOPY, z, 0.6, 0.4);
  }
  const beds = [];
  for (const s of [-1, 1]) for (let z = s < 0 ? -7 : -6; z < (s < 0 ? 12 : 18); z += 1.6) for (const k of [-0.8, 0.8]) g(k > 0 ? (Math.floor(z / 4) & 1 ? rf : bf) : yf, TM.x + s * 25 + k, TOPY + 0.4, z, 0.8, 0.3);
  beds.push({ x: TM.x - 25, y: TOPY, z: 2 }, { x: TM.x + 25, y: TOPY, z: 5.4 });
  for (let i = 0; i < 44; i++) g(i % 4 < 2 ? bf : rf, BODHI.x + Math.cos(i / 7) * 11.4, TOPY, BODHI.z + Math.sin(i / 7) * 11.4, 0.7, 0.3);
  const bv = new Vox(-6, 0, -33, 6, 3, 33);
  bv.box(-5, 0, -32, 4, 1, 31, C.st3), bv.box(-4, 1, -31, 3, 1, 30, C.barkD);
  instanced(scene, meshVox(bv, 0.34), voxMat(0.34), beds, { name: 'flower bed' });
  // along the water: boulders, reeds, ferns, wild flowers
  const rd = [], ic = [];
  for (let z = LO + 2; z < HI - 2; z += 1.3) for (let x = 40; x < 140; x += 1.3) {
    const w = wetAt(x, z), q = hash2((x * 7) | 0, (z * 7) | 0, 77);
    let near = 0;
    for (let i = 0; i < 8 && !near; i++) near = wetAt(x + Math.cos(i * 0.785) * 2.2, z + Math.sin(i * 0.785) * 2.2);
    if (w === 1 && bankAt(x, z) < 2.6) {
      if (q < 0.1 && fbm(x / 10, z / 10, 7, 2) > 0.46 && Math.abs(x - 92) > 12) rd.push({ x, y: WATER - 1.2, z, r: q * 60, s: 0.7 + r() * 0.5 });
      else if (q > 0.955) g(bd[0], x, WATER - 1.6, z, 0.5, 0.5);
    } else if (w > 1 && q > 0.95) g(bd[1], x, terrainY(x, z) - 0.4, z, 0.4, 0.4);
    else if (!w && near && isOcc(x, z) !== 2) {
      const y = terrainY(x, z);
      if (q < 0.12) g(bd[q < 0.06 ? 0 : 1], x, y - 0.6, z, near > 1 || z < 0 ? 0.6 : 0.4, 0.6);
      else if (q < 0.2) g(fl, x, y, z, 0.8, 0.7);
      else if (q < 0.26) g(q < 0.23 ? bf : yf, x, y, z, 0.7, 0.4);
      if (z < 0 && z > -90 && q > 0.5) ic.push({ x, y: y - 0.2, z, r: q * 40, s: 0.5 + r() * 0.8 });
    }
  }
  for (const f of FALLS) for (const s of [-1, 1]) for (let k = 0; k < 14; k++) {
    const y = f.y1 + r() * (f.y0 - f.y1);
    ic.push({ x: f.x + s * (f.w + 0.2 + r() * 1.6), y, z: f.z + 0.6 + r() * 1.4, r: r() * 6, s: 0.6 + r() });
  }
  const g1 = instanced(scene, tuft(C.l3, C.l1, C.l2), voxMat(0.28, ['SWAY'], { flex: 30 }), gl, { cast: false, name: 'grass', layer: 1 });
  const fm = voxMat(0.26, ['SWAY'], { flex: 24 });
  instanced(scene, flower(C.r1, C.pk), fm, rf, { cast: false, name: 'red flowers', layer: 1 });
  instanced(scene, flower(C.y1, C.w1), fm, yf, { cast: false, name: 'yellow flowers', layer: 1 });
  instanced(scene, flower(C.bl, C.v3), fm, bf, { cast: false, name: 'blue flowers', layer: 1 });
  instanced(scene, fern(), voxMat(0.28, ['SWAY'], { flex: 20 }), fl, { cast: false, name: 'fern', layer: 1 });
  const bm = voxMat(0.42, ['SWAY'], { flex: 8 });
  instanced(scene, bush(4), bm, bl, { name: 'shrub' });
  instanced(scene, bush(7, purple), bm, bp, { name: 'purple shrub' });
  instanced(scene, bush(8, cherry), bm, br, { name: 'rhododendron' });
  bd.forEach((l, k) => instanced(scene, boulder(k + 2), voxMat(0.5), l, { name: 'boulder' }));
  instanced(scene, reeds(), voxMat(0.3, ['SWAY'], { flex: 8 }), rd, { cast: false, name: 'reeds' });
  instanced(scene, crystal(), voxMat(0.3, ['ICE']), ic, { cast: false, name: 'ice crystals' });
  const dl = [];
  scatter(2400, (x, z, y) => slopeAt(x, z) < 1.2 && dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.6 + r() * 1.1 }));
  const drifts = instanced(scene, drift(), voxMat(0.6, ['MOUND']), dl, { cast: false, name: 'snow drifts', layer: 1 });
  return { lights, lod, trees, chimneys, stalls, drifts, eaves, count: { large: count[0], middle: count[1], shrubs: bl.length + bp.length + br.length, small: gl.length + rf.length + yf.length + bf.length + fl.length }, grass: [{ m: g1, n: gl.length }], flowers: [...rf, ...yf, ...bf] };
}
