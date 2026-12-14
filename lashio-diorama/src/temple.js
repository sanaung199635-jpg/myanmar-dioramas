// Mansu Shan Monastery and its grounds: the three-storey white temple under red Shan roofs with
// the great golden stupa on top, its painted prayer hall, stairway and guardian lions, the
// monks' teak lodge and gallery, the bell pavilion, the bodhi court, the incense place, the
// compound wall with its gate, prayer flags, and the spired pavilion on the cliff.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW } from './voxel.js';
import { C, quad, rect, ring, tier, finial, gable, column, colonnade, railing, steps, pyatthat, lionGeo, instanced, place } from './build.js';
import { TOPY, TM, WALL, BELL, BODHI, LODGE, CENSER, VIEW, STAIR, FAR, stairY, terrainY, groundY, floorBox, solidBox, block } from './terrain.js';

const K = {
  plank: pal('#6a4329'), plankD: pal('#54331f'),
  candle: pal('#fff0c8', { e: 1, g: GLOW.FLAME }), wax: pal('#f6e6c2'),
  robe: pal('#8a2a22'), robe2: pal('#b04a2a'), robeO: pal('#c8702c'),
  lotus: pal('#f7a8c4'), leaf: pal('#4f8a45'), fruit: pal('#f2a02e'), fruitG: pal('#8fbb4a'), jade: pal('#2f7a5a'),
  stone: pal('#b9b4a9'), stoneD: pal('#98948a'), smokeB: pal('#4a3a2c'),
};
const FLAGC = ['#2f5fae', '#f0c437', '#c4352b', '#f6f1e2', '#e07b2c'];

/** white wall with rows of gilt arched windows; per = window spacing */
function arcade(v, cx, cz, hw, hd, y, h, { per = 12, ww = 3, sill = 5, skip = null } = {}) {
  const top = Math.min(h - 5, sill + 10);
  ring(v, cx, cz, hw, hd, y, y + h - 1, (i, j, s, half) => {
    const a = Math.abs(((i + per / 2) % per) - per / 2 + 0.5), e = half - 1 - i;
    if (j === 0 || j === h - 1) return C.gold;
    if (j === 1 || j === h - 2) return C.ivoryD;
    if (e < 2) return j % 5 === 3 ? C.goldLo : C.ivory; // corner pilasters
    if (e < half % per && e < 4) return C.white;
    const arch = top + Math.sqrt(Math.max(0, ww * ww - a * a)) * 0.9; // round head
    if (j >= sill && j <= arch && a < ww) return Math.round(a) === 0 || (j - sill) % 5 === 4 ? C.goldLo : C.glow;
    if (j >= sill - 1 && j <= arch + 1.4 && a < ww + 1.2) return C.gold;
    if (j > arch + 1.4 && j < arch + 4 && a < 1.4) return C.goldHi; // flame over the arch
    if (j < sill - 2) return (i + j) % 4 === 0 ? C.ivoryD : C.ivory;
    return C.white;
  });
  // engaged gilt columns between the windows
  const cols = (half, fn) => {
    for (let i = per / 2; i < half - 2; i += per) for (let j = 1; j < h - 1; j++) for (const q of [0, -1]) fn(Math.round(i) + q, y + j, j < 3 || j > h - 5 ? C.gold : j % 4 ? C.ivory : C.goldLo);
  };
  cols(hw, (i, yy, c) => quad(v, cx, cz, i, yy, hd, c));
  cols(hd, (i, yy, c) => quad(v, cx, cz, hw, yy, i, c));
  if (skip) skip();
}

/** low white parapet with a gilt rail: lets the wall behind it show */
function parapet(v, hw, hd, y) {
  ring(v, 0, 0, hw, hd, y, y + 2, (i, j, s, half) => (i === half - 1 || i % 8 === 0 ? (j === 2 ? C.goldHi : C.white) : j === 2 ? C.gold : j === 0 || i % 2 ? C.white : 0));
}

/** bell-shaped golden stupa; R = radius of the base, returns the height of its tip */
export function stupa(v, cx, cz, y, R, Ht, { plinth = true } = {}) {
  const g = [C.gold, C.goldLo, C.goldHi];
  if (plinth) {
    for (let k = 0; k < 3; k++) {
      const h = Math.round(R * (1.32 - k * 0.13));
      v.sq(h, y + k * 2, y + k * 2 + 1, k % 2 ? C.gold : C.ivory, cx, cz);
      v.edge(h, y + k * 2 + 1, y + k * 2 + 1, (i) => (i % 3 ? C.goldLo : C.goldHi), cx, cz);
      if (R > 8) for (const a of [-1, 1]) for (const b of [-1, 1]) v.sq(1, y + k * 2 + 2, y + k * 2 + 4, C.goldHi, cx + a * (h - 1) + (a < 0 ? 0 : 0), cz + b * (h - 1));
    }
    y += 6;
  }
  const n = Math.round(Ht * 0.56);
  for (let j = 0; j < n; j++) {
    const t = j / n;
    let r, c = g[0];
    if (t < 0.2) (r = R * (1.06 - Math.floor(t * 20) * 0.045)), (c = j % 2 ? g[1] : g[0]); // octagonal terraces
    else if (t < 0.62) {
      const u = (t - 0.2) / 0.42;
      r = R * (0.84 - 0.42 * Math.pow(u, 0.72) + 0.04 * Math.sin(u * 3.1)); // the bell
      if (Math.abs(u - 0.34) < 0.07) c = g[2];
      else if (u > 0.4 && u < 0.5) c = g[1];
    } else r = R * (0.4 - 0.2 * ((t - 0.62) / 0.38)) * (j % 2 ? 1.06 : 0.92), (c = j % 2 ? g[2] : g[1]); // rings
    v.disc(Math.max(1, r), y + j, y + j, c, cx, cz);
  }
  return finial(v, cx, cz, y + n, Math.max(2, R * 0.42), Ht - n);
}

/** the temple; cells are half units, the front faces +z */
function templeVox() {
  const v = new Vox(-62, 0, -56, 62, 176, 74);
  // ---- two-step marble platform with a golden balustrade
  rect(v, 0, 0, 56, 47, 0, 2, C.ivoryD), rect(v, 0, 0, 55, 46, 3, 5, C.ivory);
  ring(v, 0, 0, 56, 47, 2, 2, C.gold), ring(v, 0, 0, 55, 46, 5, 5, (i) => (i % 4 ? C.white : C.goldLo));
  ring(v, 0, 0, 55, 46, 3, 4, (i) => (i % 7 === 3 ? C.goldLo : C.ivory));
  const F = 6;
  railing(v, 0, 0, 54, 45, F, (s, i, sg) => (s === 'z' && sg > 0 && Math.abs(i + 0.5) < 12) || (s === 'x' && Math.abs(i + 0.5) < 6));
  steps(v, 0, 0, 'z', 1, 46, 11, F), steps(v, 0, 0, 'x', 1, 55, 5, F), steps(v, 0, 0, 'x', -1, 55, 5, F);

  // ---- first storey: the prayer hall, open to the front
  const W = 43, D = 33, H1 = 25;
  rect(v, 0, 0, W, D, F, F, C.ivoryD);
  arcade(v, 0, 0, W, D, F, H1, { per: 13, ww: 3.4, sill: 5 });
  for (let x = -W + 1; x < W - 1; x++) for (let z = -D + 1; z < D - 1; z++) v.set(x, F, z, (Math.floor((x + 90) / 4) + Math.floor((z + 90) / 4)) & 1 ? C.teakL : C.teak);
  // the great doorway: a flaming gilt arch
  for (let x = -13; x < 13; x++) for (let y = F + 1; y < F + H1 - 2; y++) {
    const a = Math.abs(x + 0.5), top = F + 15 + Math.sqrt(Math.max(0, 81 - a * a)) * 0.62;
    if (a < 9 && y <= top) v.box(x, y, D - 1, x, y, D + 1, 0);
    else if (a < 11.5 && y <= top + 2.6) v.box(x, y, D - 1, x, y, D, (x + y) % 3 ? C.gold : C.goldHi);
  }
  // back doors of light so the hall is not a cave
  // ---- interior: lacquer columns, ceiling, the wall behind the image
  for (const z of [-20, -8, 4, 17]) for (const x of [-28, -15, 13, 26]) column(v, x, z, F + 1, F + H1 - 2);
  rect(v, 0, 0, W - 1, D - 1, F + H1 - 1, F + H1 - 1, C.redD);
  for (let x = -W + 4; x < W - 4; x += 8) v.box(x, F + H1 - 2, -D + 1, x + 1, F + H1 - 2, D - 2, C.goldLo);
  for (let x = -24; x < 24; x++) for (let y = F + 1; y < F + H1 - 2; y++) {
    const r = Math.hypot(x + 0.5, y - F - 13), b = Math.floor(r);
    v.set(x, y, -D + 2, Math.abs(x + 0.5) > 22 || y > F + H1 - 4 ? C.gold : r < 12 ? (b % 4 === 3 ? C.goldHi : C.red) : Math.abs(Math.sin(Math.atan2(y - F - 13, x + 0.5) * 8)) > 0.72 ? C.gold : C.deep);
  }
  v.box(-3, F + 1, -6, 2, F + 1, D + 8, C.carpet);
  for (const z of [-6, 8]) for (const x of [-8, 6]) v.box(x, F + H1 - 8, z, x + 1, F + H1 - 4, z + 1, C.lamp), v.box(x, F + H1 - 3, z, x + 1, F + H1 - 3, z + 1, C.gold);
  // altar: steps of offerings, candles, vases, fruit
  for (let k = 0; k < 3; k++) v.box(-13 + k * 2, F + 1 + k, -17 - k * 3, 12 - k * 2, F + 1 + k, -10 - k * 3, k % 2 ? C.gold : C.red);
  v.box(-14, F + 1, -24, 13, F + 4, -18, C.deep), v.box(-14, F + 5, -24, 13, F + 5, -18, C.gold);
  for (const x of [-12, -9, -6, 5, 8, 11]) v.box(x, F + 2, -11, x, F + 3, -11, K.wax), v.set(x, F + 4, -11, K.candle);
  for (const x of [-11, 10]) v.box(x, F + 6, -20, x, F + 8, -20, K.jade), v.ell(x + 0.5, F + 10, -19.5, 2, 1.8, 2, (a, b) => ((a + b) & 1 ? K.lotus : K.leaf));
  for (const [x, c] of [[-4, K.fruit], [-2, K.fruitG], [1, K.fruit], [3, K.lotus]]) v.box(x, F + 3, -13, x, F + 4, -13, c);

  // ---- front porch: gilt columns and a gabled roof over the steps
  for (const x of [-18, -12, 10, 16]) for (const z of [D + 2, 43]) column(v, x, z - 1, F, F + 20);
  ring(v, 0, D + 6, 19, 7, F + 19, F + 20, (i, j) => (j ? C.gold : i % 2 ? C.goldLo : C.gold));
  v.box(-1, F + 14, D + 5, 0, F + 18, D + 6, C.lamp);
  gable(v, 0, D + 1, F + 22, 22, 13, 'z', { slope: 1.35 });
  // gable plaque: a wheel of the law
  v.disc(1, 0, 0, 0);
  for (let x = -5; x < 5; x++) for (let y = 0; y < 10; y++) {
    const r = Math.hypot(x + 0.5, y - 4.5);
    if (r < 4.6) v.set(x, F + 24 + y, D + 14, r > 3.6 || r < 1 || Math.abs(x + 0.5) < 0.6 || Math.abs(y - 4.5) < 0.6 || Math.abs(Math.abs(x + 0.5) - Math.abs(y - 4.5)) < 0.4 ? C.goldHi : C.deep);
  }

  // ---- roofs and upper storeys
  tier(v, 0, 0, F + H1, 53, 43, { rise: 6, inset: 15, orn: 4 });
  let y = F + H1 + 6;
  parapet(v, 37, 28, y);
  arcade(v, 0, 0, 33, 24, y, 21, { per: 11, ww: 2.2, sill: 6 });
  rect(v, 0, 0, 32, 23, y, y, C.ivory);
  tier(v, 0, 0, y + 21, 40, 31, { rise: 6, inset: 14, orn: 4 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) stupa(v, a * 43, b * 33, F + H1 + 2, 3.4, 22, { plinth: false });
  y += 27;
  parapet(v, 27, 19, y);
  arcade(v, 0, 0, 23, 16, y, 18, { per: 9, ww: 1.8, sill: 5 });
  rect(v, 0, 0, 22, 15, y, y, C.ivory);
  tier(v, 0, 0, y + 18, 29, 22, { rise: 5, inset: 11, orn: 3 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) stupa(v, a * 31, b * 22, y - 3, 2.8, 18, { plinth: false });
  y += 23;
  // ---- the golden stupa on its white drum
  rect(v, 0, 0, 18, 13, y, y + 1, C.red);
  v.sq(14, y + 1, y + 4, C.ivory), v.edge(14, y + 1, y + 4, (i, yy) => (yy === y + 4 ? C.goldHi : i % 5 === 0 ? C.gold : C.white));
  for (const a of [-1, 1]) for (const b of [-1, 1]) stupa(v, a * 13, b * 13, y + 5, 2, 12, { plinth: false });
  const tip = stupa(v, 0, 0, y + 5, 11, 62);
  return { v, tip };
}

/** the seated Buddha, a quarter unit per cell */
function buddhaVox() {
  const v = new Vox(-18, 0, -16, 18, 46, 18), g = C.gold, h = C.goldHi, l = C.goldLo;
  for (let k = 0; k < 5; k++) v.ell(0, 2 + k, 0, 15 - (k === 2 ? 2 : 0), 1.2, 12 - (k === 2 ? 2 : 0), k % 2 ? C.red : h);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283;
    v.ell(Math.cos(a) * 14, 5, Math.sin(a) * 11, 2, 2.4, 2, i % 2 ? K.lotus : h); // lotus throne
  }
  v.ell(0, 10, 2, 13, 3.4, 8, g); // crossed legs
  v.ell(-8, 10, 7, 4.6, 2.2, 3, h), v.ell(8, 10, 7, 4.6, 2.2, 3, h);
  v.ell(0, 18, -1, 7, 9, 5, g), v.ell(0, 23, -1, 8.4, 4, 4.6, g); // body and shoulders
  for (let k = 0; k < 14; k++) v.box(-6 + Math.floor(k * 0.6), 13 + k, 3, -5 + Math.floor(k * 0.6), 13 + k, 4, l); // fold of the robe
  v.ell(-8.6, 17, 1, 2.2, 7, 2.6, g), v.ell(8.6, 17, 1, 2.2, 7, 2.6, g);
  v.ell(-5, 12.6, 7, 4, 1.4, 2, h), v.ell(8, 11.6, 10, 1.6, 1.4, 3, h); // one hand in the lap, one touching the earth
  v.sq(2, 26, 28, g), v.ell(0, 32, 0, 4.8, 5.4, 4.6, h);
  v.ell(0, 35, -0.6, 5, 3.4, 4.8, pal('#3a3550')), v.ell(0, 38.6, -0.6, 2.4, 2.2, 2.2, pal('#3a3550')), v.box(-1, 40, -1, 0, 43, 0, C.jewel);
  for (const s of [-1, 1]) v.box(s < 0 ? -6 : 5, 28, -1, s < 0 ? -6 : 5, 33, 0, h), v.box(s < 0 ? -3 : 1, 32, 4, s < 0 ? -2 : 2, 32, 4, C.dark);
  v.box(-1, 29, 4, 0, 29, 4, C.red), v.box(-1, 30, 5, 0, 31, 5, h);
  return v;
}
/** halo behind the image */
function haloVox() {
  const v = new Vox(-16, 0, -2, 16, 36, 2);
  for (let x = -15; x < 15; x++) for (let y = 0; y < 32; y++) {
    const r = Math.hypot(x + 0.5, y - 15), a = Math.atan2(y - 15, x + 0.5);
    if (r < 13 + Math.max(0, Math.sin(a * 9)) * 2.4) v.set(x, y, 0, r > 11.6 ? C.goldHi : Math.floor(r) % 3 === 0 ? C.goldLo : r > 8 ? C.glow : C.gold);
  }
  return v;
}

/** the monks' lodge: long teak house, veranda to +z, double red roof */
function lodgeVox() {
  const v = new Vox(-44, 0, -26, 44, 66, 30), W = 36, D = 13, F = 7, h = 17;
  for (let x = -W; x < W; x += 9) for (const z of [-D, 0, D, 21]) v.box(x, 0, z, x + 1, F, z + 1, C.teakD);
  rect(v, 0, 5, W + 2, D + 7, F, F, C.teakL), ring(v, 0, 5, W + 2, D + 7, F, F, C.goldLo);
  ring(v, 0, 0, W, D, F + 1, F + h, (i, j, s, half) => {
    if (half - 1 - i < 1 || j === 0 || j === h - 1) return C.teakD;
    const p = (i + 3) % 12;
    if (s === 0 && Math.abs(p - 6) < 3 && j > 3 && j < 12) return Math.abs(p - 6) === 0 || j === 7 ? C.teakD : C.glow;
    if (s === 0 && Math.abs(p - 6) < 4 && j > 2 && j < 13) return C.goldLo;
    return (i + (j > 8 ? 1 : 0)) % 3 === 0 ? K.plankD : K.plank;
  });
  v.box(-3, F + 1, D - 1, 2, F + 11, D - 1, C.dark), v.box(-4, F + 1, D - 1, -4, F + 12, D, C.gold), v.box(3, F + 1, D - 1, 3, F + 12, D, C.gold), v.box(-4, F + 12, D - 1, 3, F + 12, D, C.gold);
  for (let x = -W; x < W; x += 9) column(v, x, 22, F + 1, F + h - 1);
  column(v, W - 2, 22, F + 1, F + h - 1);
  for (let x = -W; x < W; x++) if (Math.abs(x) > 5) v.set(x, F + 4, 23, C.teakL), x % 2 && v.box(x, F + 2, 23, x, F + 3, 23, C.teak);
  for (let j = 0; j < F; j++) v.box(-6, 0, 25 + j > 29 ? 29 : 25 + j, 5, F - 1 - j, 25 + j > 29 ? 29 : 25 + j, j & 1 ? C.teak : C.teakL);
  // a line of robes drying on the veranda
  for (const [x, c] of [[-33, K.robe], [-27, K.robe2], [10, K.robe], [16, K.robeO], [22, K.robe], [29, K.robe2]]) for (let a = 0; a < 5; a++) v.box(x + a, F + 6 + (a % 2), 19, x + a, F + 13, 19, a % 3 === 2 ? K.robe2 : c);
  for (let x = -W + 2; x < W; x++) v.set(x, F + 14, 19, C.teakD);
  for (const x of [-20, 8, 25]) v.box(x, F + 10, 17, x + 1, F + 12, 18, C.lamp), v.box(x, F + 13, 17, x, F + h, 17, C.teakD);
  tier(v, 0, 5, F + h + 1, W + 5, D + 11, { rise: 6, inset: 11, orn: 3, gab: false });
  rect(v, 0, 2, W - 7, D - 4, F + h + 7, F + h + 10, C.teak), ring(v, 0, 2, W - 7, D - 4, F + h + 7, F + h + 10, (i, j) => (i % 4 === 0 ? C.goldLo : j === 1 || j === 2 ? C.glowLo : C.teakD));
  gable(v, 0, 2, F + h + 11, D + 1, W - 3, 'x', { slope: 1.3 });
  return v;
}
/** one bay of the covered walk, 5 units long */
function walkVox() {
  const v = new Vox(-10, 0, -6, 10, 34, 5);
  v.box(-7, 0, -5, 6, 1, 4, C.ivoryD), v.box(-6, 1, -5, 5, 1, 4, C.teakL);
  for (const x of [-7, 5]) column(v, x, -1, 2, 16);
  for (const x of [-7, 6]) for (let z = -5; z < 5; z++) v.set(x, 5, z, C.teakL), z % 2 && v.box(x, 2, z, x, 4, z, C.teak), v.set(x, 16, z, C.gold), v.set(x, 15, z, z % 2 ? C.goldLo : 0);
  for (let j = 0; j < 9; j++) v.box(-9 + j, 17 + j, -5, 8 - j, 17 + j, 4, j === 0 ? C.gold : j === 8 ? C.goldLo : j % 2 ? C.roof : C.roofL);
  v.box(-1, 26, -5, 0, 26, 4, C.goldHi), v.box(-1, 27, -1, 0, 28, 0, C.gold);
  return v;
}
/** open bell pavilion; the bell itself hangs separately so that it can swing */
function belfryVox() {
  const v = new Vox(-20, 0, -20, 20, 84, 20);
  rect(v, 0, 0, 13, 13, 0, 1, C.ivoryD), rect(v, 0, 0, 12, 12, 2, 3, C.ivory), ring(v, 0, 0, 12, 12, 3, 3, (i) => (i % 3 ? C.white : C.goldLo));
  steps(v, 0, 0, 'z', 1, 13, 4, 3);
  for (const x of [-10, 8]) for (const z of [-10, 8]) v.box(x, 4, z, x + 1, 25, z + 1, C.teak), v.box(x - 1, 4, z - 1, x + 2, 5, z + 2, C.teakD), v.box(x - 1, 23, z - 1, x + 2, 25, z + 2, C.gold);
  for (const z of [-10, 9]) v.box(-10, 21, z, 9, 22, z, C.teakD);
  for (const x of [-10, 9]) v.box(x, 21, -10, x, 22, 9, C.teakD);
  v.box(-1, 24, -10, 0, 25, 9, C.teakD), v.box(-10, 24, -1, 9, 25, 0, C.teakD);
  tier(v, 0, 0, 26, 16, 16, { rise: 5, inset: 7, orn: 3 });
  pyatthat(v, 0, 0, 31, 8, 2, { band: 4, rise: 4, top: 18, R: 3.4 });
  return v;
}
function bellVox() {
  const v = new Vox(-12, -30, -12, 12, 1, 12);
  v.sq(1, -4, 0, C.teakD);
  for (let j = 0; j < 23; j++) {
    const t = j / 22, r = 4 + 4.4 * Math.pow(t, 0.55) + (t > 0.9 ? 1.2 : 0), c = j === 5 || j === 15 || j === 21 ? C.gold : j % 4 === 1 ? C.bronzeD : C.bronze;
    v.disc(r, -5 - j, -5 - j, (x, y, z) => (j > 2 && x * x + z * z < (r - 2) ** 2 ? 0 : c));
  }
  return v;
}
/** tall bronze censer under a little roof of its own */
function censerVox() {
  const v = new Vox(-14, 0, -14, 14, 46, 14), b = C.bronze, d = C.bronzeD;
  v.disc(10, 0, 1, K.stone), v.disc(8.4, 2, 2, K.stoneD);
  for (const [x, z] of [[-6, -6], [5, -6], [-6, 5], [5, 5]]) v.box(x, 3, z, x + 1, 8, z + 1, d), v.box(x - (x < 0 ? 1 : 0), 3, z, x + (x < 0 ? 1 : 2), 3, z + 1, C.goldLo);
  for (let j = 0; j < 9; j++) v.disc(6 + Math.sin((j / 8) * 2.6) * 2.4, 8 + j, 8 + j, j === 4 ? C.gold : j % 3 ? b : d);
  v.disc(7.4, 17, 17, C.gold), v.disc(6, 17, 17, K.smokeB);
  for (const s of [-1, 1]) v.box(s * 9 - (s > 0 ? 0 : 1), 13, -2, s * 9 + (s > 0 ? 1 : 0), 19, 1, C.gold);
  for (const [x, z, h] of [[-3, 0, 5], [-1, 2, 7], [1, -2, 6], [3, 1, 5], [0, 0, 8], [-2, -3, 6], [2, 3, 4]]) v.box(x, 18, z, x, 18 + h, z, C.red), v.set(x, 19 + h, z, K.candle);
  return v;
}
/** candle rack and offering table */
function offeringVox() {
  const v = new Vox(-16, 0, -6, 16, 18, 6);
  v.box(-14, 6, -4, 13, 7, 3, C.deep), v.box(-14, 8, -4, 13, 8, 3, C.gold);
  for (const x of [-13, 12]) for (const z of [-3, 2]) v.box(x, 0, z, x, 5, z, C.teakD);
  for (let x = -12; x < 13; x += 2) v.box(x, 9, 2, x, 10 + (x & 2 ? 1 : 0), 2, K.wax), v.set(x, 11 + (x & 2 ? 1 : 0), 2, K.candle);
  for (const [x, c] of [[-10, K.fruit], [-6, K.lotus], [-1, K.fruitG], [4, K.fruit], [9, K.lotus]]) v.ell(x + 0.5, 10, -1.5, 2, 2, 1.8, (a, b) => ((a + b) % 3 ? c : K.leaf)), v.box(x - 1, 9, -3, x + 1, 9, 0, C.goldLo);
  return v;
}
/** chedi for the grounds: white foot, golden bell */
function chedi(R, H) {
  const w = Math.ceil(R * 1.5) + 2, v = new Vox(-w, 0, -w, w, H + 14, w);
  v.sq(Math.round(R * 1.45), 0, 1, C.ivoryD), v.sq(Math.round(R * 1.36), 2, 3, C.white);
  stupa(v, 0, 0, 4, R, H);
  return v;
}
/** the pavilion over the valley: square, open, a slender Shan spire */
function viewVox() {
  const v = new Vox(-24, 0, -24, 24, 96, 24);
  rect(v, 0, 0, 16, 16, 0, 2, C.ivoryD), rect(v, 0, 0, 15, 15, 3, 3, C.teakL), ring(v, 0, 0, 16, 16, 2, 2, C.white);
  for (const x of [-14, -5, 3, 12]) for (const z of [-14, 12]) column(v, x, z, 4, 21), x !== -14 && x !== 12 ? 0 : 0;
  for (const z of [-5, 3]) for (const x of [-14, 12]) column(v, x, z, 4, 21);
  railing(v, 0, 0, 14, 14, 4, (s, i, sg) => s === 'x' && sg < 0 && Math.abs(i + 0.5) < 5);
  for (const z of [-11, 10]) v.box(-9, 6, z, 8, 6, z + (z < 0 ? 2 : -2), C.teak);
  rect(v, 0, 0, 14, 14, 22, 22, C.redD), ring(v, 0, 0, 14, 14, 20, 21, (i, j) => (j || i % 2 ? C.gold : 0));
  v.box(-1, 16, -1, 0, 21, 0, C.lamp);
  tier(v, 0, 0, 23, 20, 20, { rise: 5, inset: 8, orn: 4 });
  pyatthat(v, 0, 0, 28, 11, 3, { band: 5, rise: 4, top: 22, R: 4 });
  return v;
}
/** gate of the compound: three arches, white piers, a spired red roof */
function gateVox() {
  const v = new Vox(-40, 0, -14, 40, 84, 14);
  for (const s of [-1, 1]) for (const [a, b, h] of [[9, 15, 24], [26, 34, 18]]) {
    const x0 = s > 0 ? a : -b - 1, x1 = s > 0 ? b : -a - 1;
    v.box(x0, 0, -6, x1, h, 5, C.white), v.box(x0 - 1, 0, -7, x1 + 1, 2, 6, C.ivoryD), v.box(x0 - 1, h - 1, -7, x1 + 1, h, 6, C.gold);
    for (const z of [-7, 6]) v.box(x0 + 2, 5, z, x1 - 2, h - 4, z, C.deep), v.box(x0 + 2, 8, z, x1 - 2, 8, z, C.gold), v.box(x0 + 3, 10, z, x1 - 3, h - 7, z, C.goldHi);
  }
  v.box(-15, 24, -6, 14, 29, 5, C.white), v.box(-16, 29, -7, 15, 29, 6, C.gold);
  for (const s of [-1, 1]) v.box(s > 0 ? 16 : -26, 16, -5, s > 0 ? 25 : -17, 19, 4, C.white), v.box(s > 0 ? 16 : -26, 19, -5, s > 0 ? 25 : -17, 19, 4, C.gold);
  for (let x = -9; x < 9; x++) for (let y = 19; y < 24; y++) if (y > 18 + Math.sqrt(Math.max(0, 81 - (x + 0.5) ** 2)) * 0.6) v.box(x, y, -5, x, y, 4, C.gold);
  for (const z of [-7, 6]) v.box(-9, 25, z, 8, 28, z, C.deep), v.box(-8, 26, z, 7, 27, z, C.goldHi);
  for (const s of [-1, 1]) {
    const c = s > 0 ? 25 : -26;
    tier(v, c, 0, 21, 13, 10, { rise: 4, inset: 8, orn: 3, gab: false });
    v.sq(4, 25, 27, C.ivory, c, 0), tier(v, c, 0, 28, 6, 6, { rise: 3, inset: 4, orn: 2, gab: false }), finial(v, c, 0, 31, 2.6, 13);
  }
  tier(v, 0, 0, 30, 22, 13, { rise: 5, inset: 9, orn: 4 });
  pyatthat(v, 0, 0, 35, 8, 2, { band: 3, rise: 3, top: 14, R: 3 });
  v.box(-1, 18, -1, 0, 22, 0, C.lamp);
  return v;
}
/** simple torana at the foot of the stairs */
function footGateVox() {
  const v = new Vox(-26, 0, -8, 26, 52, 8);
  for (const s of [-1, 1]) v.box(s > 0 ? 12 : -16, 0, -3, s > 0 ? 15 : -13, 26, 2, C.white), v.box(s > 0 ? 11 : -17, 0, -4, s > 0 ? 16 : -12, 3, 3, C.ivoryD), v.box(s > 0 ? 11 : -17, 24, -4, s > 0 ? 16 : -12, 26, 3, C.gold), v.box(s > 0 ? 12 : -16, 12, -4, s > 0 ? 15 : -13, 13, 3, C.gold);
  v.box(-19, 27, -2, 18, 30, 1, C.teak), v.box(-19, 27, -3, 18, 27, 2, C.gold);
  for (const z of [-3, 2]) v.box(-8, 28, z, 7, 32, z, C.deep), v.box(-7, 29, z, 6, 31, z, C.goldHi);
  tier(v, 0, 0, 33, 22, 8, { rise: 4, inset: 5, orn: 4, gab: false });
  gable(v, 0, 0, 37, 5, 15, 'x', { slope: 1.2 });
  return v;
}
function lanternVox() {
  const v = new Vox(-5, 0, -5, 5, 24, 5);
  v.sq(3, 0, 1, K.stoneD), v.sq(1, 2, 8, K.stone), v.sq(3, 9, 10, K.stone), v.sq(2, 11, 14, C.lamp), v.sq(3, 15, 15, K.stoneD), v.sq(4, 16, 16, K.stone), v.sq(2, 17, 18, K.stoneD), v.sq(1, 19, 20, C.goldLo);
  for (const x of [-3, 2]) for (const z of [-3, 2]) v.box(x, 11, z, x, 14, z, K.stoneD);
  return v;
}
function wallVox(len) {
  const v = new Vox(-len, 0, -4, len, 18, 4);
  v.box(-len, 0, -3, len - 1, 1, 2, C.ivoryD), v.box(-len, 2, -2, len - 1, 10, 1, C.white);
  for (let x = -len; x < len; x += 10) v.box(x, 2, -3, x + 1, 11, 2, C.ivory), v.box(x, 8, -3, x + 1, 8, 2, C.goldLo);
  for (let x = -len + 5; x < len - 3; x += 10) for (const z of [-2, 1]) v.box(x, 4, z, x + 3, 7, z, C.deep), v.box(x + 1, 5, z, x + 2, 6, z, C.gold);
  for (let x = -len; x < len; x++) v.box(x, 11, -4, x, 11, 3, x % 3 ? C.roof : C.roofD), v.box(x, 12, -3, x, 12, 2, x % 3 ? C.roofL : C.roof), v.box(x, 13, -1, x, 13, 0, C.goldLo);
  return v;
}
const seatVox = () => {
  const v = new Vox(-7, 0, -4, 7, 6, 4);
  v.box(-6, 4, -3, 5, 5, 2, K.stone), v.box(-5, 0, -2, -3, 3, 1, K.stoneD), v.box(2, 0, -2, 4, 3, 1, K.stoneD);
  return v;
};

export function buildTemple(scene) {
  const half = voxMat(0.5), lit = voxMat(0.5, ['FLOOD', 'BRICK'], { age: 0.14 }), flood = voxMat(0.5, ['FLOOD']);
  const lights = [], eaves = [], warm = [1, 0.62, 0.26], Y = TOPY;
  const put = (vox, mat, x, y, z, name, ry = 0, s = 0.5) => place(scene, meshVox(vox, s), mat, x, y, z, name, ry);
  /** eaves of a w x d roof at height y, for rain drops and icicles */
  const eave = (x, y, z, w, d) => eaves.push([x - w, z + d, x + w, z + d, y], [x - w, z - d, x + w, z - d, y], [x + w, z - d, x + w, z + d, y], [x - w, z - d, x - w, z + d, y]);

  // ---- the temple
  const T = templeVox();
  const main = put(T.v, lit, TM.x, Y, TM.z, 'temple');
  const buddha = new THREE.Group();
  buddha.name = 'buddha';
  scene.add(buddha);
  place(buddha, meshVox(buddhaVox(), 0.22), voxMat(0.22), TM.x, Y + 5.7, TM.z - 10.6, 'buddha image');
  place(buddha, meshVox(haloVox(), 0.3), voxMat(0.3), TM.x, Y + 6.8, TM.z - 14, 'halo');
  floorBox(TM.x - 27.5, TM.z - 23, TM.x + 27.5, TM.z + 23, Y + 3);
  for (let s = 0; s < 3; s++) floorBox(TM.x - 5.5, TM.z + 23 + s, TM.x + 5.5, TM.z + 24 + s, Y + 2.5 - s);
  const W = 21.5, D = 16.5;
  solidBox(TM.x - W, TM.z - D, TM.x + W, TM.z - D + 5), solidBox(TM.x - W, TM.z - D, TM.x - W + 1, TM.z + D), solidBox(TM.x + W - 1, TM.z - D, TM.x + W, TM.z + D);
  solidBox(TM.x - W, TM.z + D - 1, TM.x - 5, TM.z + D), solidBox(TM.x + 4, TM.z + D - 1, TM.x + W, TM.z + D), solidBox(TM.x - 7, TM.z - 12, TM.x + 6, TM.z - 5);
  for (const z of [-10, -4, 2, 8]) for (const x of [-14, -7, 7, 13]) solidBox(TM.x + x, TM.z + z, TM.x + x, TM.z + z);
  solidBox(TM.x - 28, TM.z + 22, TM.x - 6.5, TM.z + 23), solidBox(TM.x + 6, TM.z + 22, TM.x + 28, TM.z + 23), solidBox(TM.x - 28, TM.z - 23, TM.x + 28, TM.z - 22);
  eave(TM.x, Y + 14.6, TM.z, 26.5, 21.5), eave(TM.x, Y + 28.2, TM.z, 20, 15.5), eave(TM.x, Y + 40.4, TM.z, 14.5, 11);
  lights.push([TM.x, TM.z, 26, 0.9, ...warm], [TM.x, TM.z + 26, 18, 0.9, ...warm], [TM.x - 24, TM.z, 14, 0.5, ...warm], [TM.x + 24, TM.z, 14, 0.5, ...warm]);

  // ---- lodge, covered walk, belfry
  const lodge = put(lodgeVox(), half, LODGE.x + 0.5, Y, LODGE.z, 'monks lodge', Math.PI / 2, 0.42);
  floorBox(LODGE.x - 5, LODGE.z - 15, LODGE.x + 10.4, LODGE.z + 15, Y + 3.3);
  solidBox(LODGE.x - 6, LODGE.z - 15.5, LODGE.x + 6, LODGE.z + 15.5);
  eave(LODGE.x + 2.6, Y + 10.2, LODGE.z, 10, 17);
  lights.push([LODGE.x + 9, LODGE.z - 8, 11, 0.8, ...warm], [LODGE.x + 9, LODGE.z + 8, 11, 0.8, ...warm]);
  const walkL = [], wx = -50.2;
  for (let z = -58; z < -5; z += 5) walkL.push({ x: wx, y: Y, z: z + 2.5 });
  // the gallery also runs east of the temple
  const ex = 5.8;
  for (let z = -62; z < -20; z += 5) walkL.push({ x: ex, y: Y, z: z + 2.5 });
  instanced(scene, meshVox(walkVox(), 0.5, { bottom: true }), half, walkL, { name: 'covered walk' });
  floorBox(wx - 3, -58, wx + 3, -3, Y + 1), floorBox(ex - 3, -62, ex + 3, -17, Y + 1);
  for (const l of walkL) l.z % 10 > -6 && lights.push([l.x, l.z, 8, 0.4, ...warm]);
  eaves.push([wx - 4.5, -58, wx - 4.5, -3, Y + 8.4], [wx + 4.5, -58, wx + 4.5, -3, Y + 8.4], [ex + 4.5, -62, ex + 4.5, -17, Y + 8.4]);
  const belfry = put(belfryVox(), half, BELL.x, Y, BELL.z, 'bell pavilion');
  const bell = put(bellVox(), voxMat(0.3), BELL.x, Y + 12, BELL.z, 'bronze bell', 0, 0.3);
  floorBox(BELL.x - 6, BELL.z - 6, BELL.x + 6, BELL.z + 6, Y + 2), solidBox(BELL.x - 2, BELL.z - 2, BELL.x + 1, BELL.z + 1);
  eave(BELL.x, Y + 12.6, BELL.z, 8, 8), lights.push([BELL.x, BELL.z, 12, 0.7, ...warm]);

  // ---- the incense place
  put(censerVox(), voxMat(0.3), CENSER.x, Y, CENSER.z, 'censer', 0, 0.3);
  const of = [];
  for (const s of [-1, 1]) of.push({ x: CENSER.x + s * 12, y: Y, z: CENSER.z - 4, r: 0 }, { x: CENSER.x + s * 12, y: Y, z: CENSER.z + 5, r: 0 });
  instanced(scene, meshVox(offeringVox(), 0.32), voxMat(0.32), of, { name: 'offering table' });
  for (const o of of) solidBox(o.x - 4, o.z - 1, o.x + 4, o.z + 1), lights.push([o.x, o.z, 8, 0.8, ...warm]);
  solidBox(CENSER.x - 2, CENSER.z - 2, CENSER.x + 1, CENSER.z + 1);

  // ---- stupas of the grounds
  const big = [], mid = [];
  for (const x of [-64, 10]) big.push({ x: x === 10 ? 14 : x - 4, y: Y, z: -62 });
  for (const z of [-52, -42, -32]) mid.push({ x: 16, y: Y, z });
  for (const x of [-46, -10]) mid.push({ x, y: Y, z: 16 });
  for (const x of [-40, -28, -16]) mid.push({ x, y: Y, z: -64.5 });
  instanced(scene, meshVox(chedi(8, 46), 0.5), flood, big, { name: 'stupa' });
  instanced(scene, meshVox(chedi(5.4, 34), 0.4), voxMat(0.4, ['FLOOD']), mid, { name: 'small stupa' });
  for (const o of [...big, ...mid]) solidBox(o.x - 3, o.z - 3, o.x + 3, o.z + 3), lights.push([o.x, o.z, 9, 0.5, ...warm]);
  instanced(scene, meshVox(chedi(8, 50), 0.5), flood, [{ x: FAR.x, y: terrainY(FAR.x, FAR.z), z: FAR.z, s: 1.15 }], { name: 'stupa' });

  // ---- bodhi court: a small white-robed shrine image, stone seats in a ring
  place(scene, meshVox(buddhaVox(), 0.13), voxMat(0.13), BODHI.x - 5.6, Y + 1.3, BODHI.z - 5.6, 'buddha image', Math.PI / 4);
  instanced(scene, meshVox((() => { const v = new Vox(-8, 0, -8, 8, 5, 8); v.sq(8, 0, 1, K.stoneD), v.sq(7, 2, 3, C.white), v.sq(7, 4, 4, C.gold); return v; })(), 0.3), voxMat(0.3), [{ x: BODHI.x - 5.6, y: Y, z: BODHI.z - 5.6, r: Math.PI / 4 }], { name: 'shrine base' });
  const seats = [[8.4, 0.35], [8.4, 1.2], [8.4, 5.3], [8.4, 2.5]].map(([r, a]) => ({ x: BODHI.x + Math.cos(a) * r, y: Y, z: BODHI.z + Math.sin(a) * r, r: -a + Math.PI / 2 }));
  instanced(scene, meshVox(seatVox(), 0.32), voxMat(0.32), seats, { name: 'stone seat' });
  solidBox(BODHI.x - 2, BODHI.z - 2, BODHI.x + 1, BODHI.z + 1);
  lights.push([BODHI.x, BODHI.z, 12, 0.45, ...warm]);

  // ---- compound wall, gates, stairway
  const wl = [[], []], G1 = WALL.z1;
  const run = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 10), a = z0 === z1 ? 0 : Math.PI / 2;
    for (let i = 0; i < n; i++) wl[0].push({ x: x0 + ((x1 - x0) * (i + 0.5)) / n, y: Y, z: z0 + ((z1 - z0) * (i + 0.5)) / n, r: a });
    solidBox(Math.min(x0, x1) - 1, Math.min(z0, z1) - 1, Math.max(x0, x1), Math.max(z0, z1));
  };
  run(WALL.x0, G1, TM.x - 18, G1), run(TM.x + 18, G1, WALL.x1, G1), run(WALL.x0, WALL.z0, WALL.x0, G1), run(WALL.x0, WALL.z0, WALL.x1, WALL.z0), run(WALL.x1, WALL.z0, WALL.x1, -8), run(WALL.x1, 1, WALL.x1, G1);
  instanced(scene, meshVox(wallVox(10), 0.5), voxMat(0.5, ['BRICK'], { age: 0.4 }), wl[0], { name: 'compound wall' });
  const gate = put(gateVox(), lit, STAIR.x, Y, G1, 'temple gate');
  solidBox(STAIR.x - 17, G1 - 2, STAIR.x - 4.6, G1 + 2), solidBox(STAIR.x + 3.6, G1 - 2, STAIR.x + 17, G1 + 2);
  eave(STAIR.x, Y + 14.4, G1, 11, 6.5), lights.push([STAIR.x, G1, 13, 1, ...warm]);
  put(footGateVox(), half, STAIR.x, stairY(STAIR.z1 - 0.5) - 0.2, STAIR.z1 + 1.6, 'foot gate');
  solidBox(STAIR.x - 8, STAIR.z1, STAIR.x - 6, STAIR.z1 + 3), solidBox(STAIR.x + 6, STAIR.z1, STAIR.x + 8, STAIR.z1 + 3);

  const sv = new Vox(-14, 0, 0, 14, 2 * (TOPY - 22) + 8, (STAIR.z1 - STAIR.z0) * 2 + 1), base = 22;
  for (let z = 0; z < (STAIR.z1 - STAIR.z0) * 2; z++) {
    const y = Math.round((stairY(STAIR.z0 + (z + 0.5) / 2) - base) * 2), n = Math.round((stairY(STAIR.z0 + (z + 1.5) / 2) - base) * 2);
    const flat = y === n && Math.round((stairY(STAIR.z0 + (z + 3.5) / 2) - base) * 2) === y;
    v2(sv, -8, 7, y, z, flat ? C.ivoryD : z % 4 < 2 ? C.ivory : C.white);
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? 8 : -11, x1 = s > 0 ? 10 : -9;
      v2(sv, x0, x1, y + 2, z, C.white);
      sv.box(x0, y + 2, z, x1, y + 2, z, z % 8 < 2 ? C.gold : C.ivoryD);
      if (z % 16 < 3) sv.box(x0, y + 3, z, x1, y + 5, z, z % 16 === 1 ? C.goldHi : C.white);
    }
  }
  function v2(v, x0, x1, y, z, c) {
    v.box(x0, Math.max(0, y - 14), z, x1, y - 1, z, C.ivoryD), v.box(x0, y - 1, z, x1, y - 1, z, c);
  }
  place(scene, meshVox(sv, 0.5), voxMat(0.5, ['PUDDLE', 'BRICK'], { age: 0.25 }), STAIR.x, base, STAIR.z0, 'stone stairway');
  const lamps = [];
  for (let z = STAIR.z0 + 5; z < STAIR.z1; z += 11.8) for (const s of [-1, 1]) lamps.push({ x: STAIR.x + s * 7.2, y: terrainY(STAIR.x + s * 7.2, z), z });
  for (const s of [-1, 1]) {
    for (const z of [-7, 12]) lamps.push({ x: TM.x + s * 27, y: Y, z });
    lamps.push({ x: -55 + (s + 1) * 1.2 - 1.2, y: Y, z: s * 8 + 8 }, { x: 27 + s * 4, y: Y, z: -7 });
  }
  instanced(scene, meshVox(lanternVox(), 0.3), voxMat(0.3), lamps, { name: 'stone lantern' });
  for (const l of lamps) lights.push([l.x, l.z, 8, 0.85, ...warm]);

  // ---- guardian lions at both ends of the stairs and before the hall
  const lions = [];
  for (const s of [-1, 1]) lions.push({ x: STAIR.x + s * 9.2, y: stairY(STAIR.z1 - 1) - 1, z: STAIR.z1 - 2, s: 1.15 }, { x: STAIR.x + s * 8, y: Y, z: G1 + 5.6, s: 1 }, { x: TM.x + s * 9.6, y: Y, z: TM.z + 26, s: 1.25 });
  instanced(scene, lionGeo(), voxMat(0.26), lions, { name: 'guardian lion' });
  for (const l of lions) solidBox(l.x - 2, l.z - 2, l.x + 2, l.z + 2), block(l.x, l.z, 3);

  // ---- the pavilion over the valley
  const view = put(viewVox(), half, VIEW.x, Y, VIEW.z, 'view pavilion', 0, 0.42);
  floorBox(VIEW.x - 6, VIEW.z - 6, VIEW.x + 6, VIEW.z + 6, Y + 1.6);
  for (const [x0, z0, x1, z1] of [[-6, -7, 6, -6], [-6, 5, 6, 6], [6, -7, 7, 6]]) solidBox(VIEW.x + x0, VIEW.z + z0, VIEW.x + x1, VIEW.z + z1);
  eave(VIEW.x, Y + 9.6, VIEW.z, 8.4, 8.4), lights.push([VIEW.x, VIEW.z, 13, 0.9, ...warm]);

  // ---- five-coloured flags: strings from pole to pole, and tall banners at the gate
  const fl = [[], [], [], [], []], poles = [];
  const string = (a, b, n, sag) => {
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      fl[i % 5].push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), z: a[2] + (b[2] - a[2]) * t, r: yaw });
    }
  };
  const pole = (x, z, h, y = Y) => (poles.push({ x, y, z, s: 1, sy: h / 10 }), [x, y + h, z]);
  for (const s of [-1, 1]) {
    const a = pole(TM.x + s * 29, 19, 13), b = pole(TM.x + s * 31, -9, 13);
    string(a, b, 20, 2.6);
    string(b, [TM.x + s * 23, Y + 27, TM.z + 17], 18, 3);
    const c = pole(STAIR.x + s * 11, 63, 11, terrainY(STAIR.x + s * 11, 63)), d = pole(STAIR.x + s * 10.5, 96, 11, terrainY(STAIR.x + s * 10.5, 96));
    string([STAIR.x + s * 12, Y + 9, G1 + 3], c, 24, 3.4), string(c, d, 22, 3.4);
  }
  string([TM.x - 31, Y + 13, -9], [BODHI.x + 4, Y + 11, BODHI.z + 8], 18, 2.2), string([BELL.x - 2, Y + 19, BELL.z - 4], [TM.x + 23, Y + 27, TM.z + 17], 18, 2.6);
  const fg = FLAGC.map((h) => {
    const v = new Vox(0, -5, 0, 5, 0, 1), c = pal(h);
    v.box(0, -5, 0, 4, -1, 0, c);
    return meshVox(v, 0.24);
  });
  fl.forEach((l, i) => instanced(scene, fg[i], voxMat(0.24, ['FLAG']), l, { name: 'prayer flags', layer: 1 }));
  const pg = new Vox(-1, 0, -1, 1, 42, 1);
  pg.box(-1, 0, -1, 0, 39, 0, C.teakL), pg.box(-1, 40, -1, 0, 41, 0, C.goldHi);
  instanced(scene, meshVox(pg, 0.25), voxMat(0.25), poles, { name: 'flag pole' });
  const banner = new Vox(0, 0, 0, 16, 20, 1);
  for (let k = 0; k < 5; k++) banner.box(0, 16 - k * 4, 0, 11, 19 - k * 4, 0, pal(FLAGC[k]));
  for (let k = 0; k < 5; k++) banner.box(12, 16 - k * 4, 0, 14, 19 - k * 4, 0, pal(FLAGC[(k + 2) % 5]));
  const bl = [];
  for (const s of [-1, 1]) {
    const p = pole(STAIR.x + s * 20, G1 + 4, 17);
    bl.push({ x: p[0], y: p[1] - 6, z: p[2], r: s > 0 ? 0 : Math.PI });
  }
  instanced(scene, meshVox(pg, 0.25), voxMat(0.25), poles.slice(-2), { name: 'flag pole' });
  instanced(scene, meshVox(banner, 0.28), voxMat(0.28, ['FLAG']), bl, { name: 'banner' });

  return { main, buddha, lodge, belfry, bell, gate, view, lights, eaves, tip: Y + T.tip / 2, smoke: [[CENSER.x, Y + 7.6, CENSER.z], ...of.map((o) => [o.x, Y + 4, o.z])] };
}
