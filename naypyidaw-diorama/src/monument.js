// Everything built of white marble and gold: the carved throne and the great Buddha on it, the
// altar, stairs and balustrades, 720 scripture stupas, the gate, the pavilions of the bell and
// of the lamps, the garden pavilion, and the Buddha sheltered by the naga king in the lake.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, halve, GLOW } from './voxel.js';
import { C, ring, rect, tier, pyatthat, lionGeo, instanced, lodCells, place } from './build.js';
import { AVE_LAMPS, openWay, BUD, TERR, TERR_Y, PLAZA_Y, STEPS, G0, LAKE, ISLE, DECKS, GARDEN, BELL, LAMPS, GATE, STUPAS, COLS, ROWS, PITCH, terrainY, floorBox, solidBox, blockBox, block } from './terrain.js';
import { loadBuddha } from './buddha.js';

const E = {
  stone: pal('#dfdacd'), stoneD: pal('#c3bdae'), ink: pal('#9f998b'),
  bronze: pal('#8d6a35', { m: 0.65 }), bronzeL: pal('#b98d48', { m: 0.65 }), bronzeD: pal('#5f4523', { m: 0.6 }),
  ash: pal('#b9b1a3', { s: 0 }), ember: pal('#ff7a35', { e: 0.7, g: GLOW.FLAME, s: 0 }), stick: pal('#a8483a', { s: 0 }),
  leaf: pal('#5f8f46'), leafD: pal('#477537'), pink: pal('#f3a5c0'), pinkD: pal('#e57ea4'), yellow: pal('#f2c84b'), red: pal('#d4463c'), wax: pal('#fff4da', { s: 0 }),
  fb: pal('#2f5fae'), fy: pal('#f4cf3e'), fr: pal('#c8382f'), fw: pal('#fbf8ef'), fo: pal('#ee8a2c'),
  naga: pal('#3c8a72'), nagaD: pal('#2a6a57'), nagaL: pal('#6fb59b'), belly: pal('#efe3c0'), eye: pal('#f6d372', { e: 0.3, g: GLOW.TEMPLE }),
};
const R = (f) => Math.round(f);

/** a row of carved lotus petals round a rectangular body. up: they open upward, else they hang */
function petals(v, hw, hd, y0, h, out, per, up = true) {
  for (let j = 0; j < h; j++) {
    const t = (up ? j : h - 1 - j) / (h - 1), e = R(out * Math.pow(t, 0.8)), w = Math.sqrt(Math.max(0, 1 - t ** 3.2)) * 1.02;
    rect(v, 0, 0, hw + Math.max(0, e - 2), hd + Math.max(0, e - 2), y0 + j, y0 + j, C.shade);
    for (let k = e - 1; k <= e; k++) {
      if (k < 0) continue;
      ring(v, 0, 0, hw + k, hd + k, y0 + j, y0 + j, (i, _, s, half) => {
        const p = ((i + per / 2) % per) - per / 2 + 0.5, a = Math.abs(p) / (per / 2);
        if (half - i < 3) return C.ivory; // clean corners
        if (a > w) return 0;
        if (k < e) return C.ivoryD;
        if (a > w - 0.26 || t > 0.9) return C.gold;
        return a < 0.16 && t < 0.72 ? C.goldLo : a < 0.5 ? C.white : C.ivory;
      });
    }
  }
}
const band = (v, hw, hd, y0, y1, c) => rect(v, 0, 0, hw, hd, y0, y1, c);

function throneGeo() {
  // quarter-unit voxels, 18 units high
  const v = new Vox(-154, 0, -108, 154, 78, 108);
  band(v, 148, 102, 0, 3, C.ivoryD), band(v, 148, 102, 3, 3, C.gold);
  band(v, 144, 98, 4, 7, C.ivory), band(v, 142, 96, 8, 8, C.jade), band(v, 143, 97, 9, 9, C.gold);
  petals(v, 130, 84, 10, 13, 11, 12, false);
  band(v, 132, 86, 23, 24, C.gold), band(v, 130, 84, 25, 27, C.ivory), band(v, 127, 81, 28, 28, C.goldLo);
  // the waist: reliefs between pilasters
  const W = 122, Dp = 76, y0 = 29, h = 19;
  band(v, W - 2, Dp - 2, y0, y0 + h, C.shade);
  for (let k = 0; k < 2; k++) ring(v, 0, 0, W - 1 + k, Dp - 1 + k, y0, y0 + h, (i, j, s, half) => {
    const per = 28, p = ((i + per / 2) % per) - per / 2 + 0.5, a = Math.abs(p), edge = half - 1 - i;
    if (a > 11.5 || edge < 3) return j < 2 || j > h - 2 ? C.gold : a > 13 ? C.goldHi : C.white; // pilasters
    if (j < 2 || j > h - 2) return C.ivory;
    if (k === 0) return 0;
    // a lotus on its stem with curling leaves: an abstract of the garden reliefs
    const y = j - 9.5, r = Math.hypot(a, y - 2), an = Math.atan2(y - 2, a);
    if (r < 5.2 * (0.72 + 0.28 * Math.abs(Math.cos(an * 4)))) return r < 1.6 ? C.gold : r > 3.4 && r < 4 ? C.goldLo : C.white;
    if (a < 0.8 && y < 0) return C.ivory;
    const sc = Math.hypot(a - 7.4, y + 3.4);
    if (sc > 2 && sc < 3.4) return C.ivory;
    if (Math.hypot(a - 7.6, y + 3.2) < 0.9) return C.gold;
    if (Math.abs(a - 8.6 + (y - 3) * 0.3) < 0.9 && y > 1) return C.ivory;
    return 0;
  });
  band(v, 125, 79, 49, 49, C.goldLo), band(v, 128, 82, 50, 52, C.ivory), band(v, 130, 84, 53, 53, C.gold);
  petals(v, 130, 84, 54, 13, 9, 12, true);
  band(v, 140, 94, 67, 69, C.ivory), band(v, 141, 95, 68, 68, C.gold), band(v, 138, 92, 70, 71, C.white);
  // the seat: a hem of lotus petals between two gold lines
  for (let x = -138; x < 138; x++) for (let z = -92; z < 92; z++) {
    const e = Math.min(138 - Math.abs(x + 0.5), 92 - Math.abs(z + 0.5)), side = 138 - Math.abs(x + 0.5) < 92 - Math.abs(z + 0.5), u = side ? z : x;
    const p = Math.abs((((u % 10) + 10) % 10) - 4.5) / 5, t = (e - 5) / 11;
    if ((e > 2.5 && e < 4) || (e > 18 && e < 19.5)) v.set(x, 71, z, C.gold);
    else if (t > 0 && t < 1) v.set(x, 71, z, p < Math.sqrt(1 - t * t) * 0.98 ? (p > Math.sqrt(1 - t * t) * 0.98 - 0.22 ? C.goldLo : C.white) : C.jadeL);
  }
  return v;
}
/** one scripture stupa: plinth, four-arched pavilion round its marble tablet, terraces, bell, gilt spire */
function stupaVox() {
  const v = new Vox(-10, 0, -10, 10, 48, 10), w = C.white, i = C.ivory, d = C.ivoryD;
  v.sq(9, 0, 1, d), v.sq(9, 1, 1, i), v.sq(8, 2, 3, w), v.sq(8, 4, 4, d);
  // the cella: four piers, arches between them
  v.sq(7, 5, 14, w);
  v.four(() => {
    for (let y = 5; y < 14; y++) {
      const half = y < 12 ? 3 : y < 13 ? 2 : 1;
      v.box(-half, y, 0, half - 1, y, 6, 0);
      v.set(-half - 1, y, 6, y === 5 ? C.gold : w), v.set(half, y, 6, y === 5 ? C.gold : w);
    }
    // gilded arch and a flame pediment over every doorway
    for (const [x, y] of [[3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [3, 10], [3, 11], [2, 12], [1, 13], [0, 14]]) v.set(x, y, 7, y > 9 ? C.gold : w), v.set(-1 - x, y, 7, y > 9 ? C.gold : w);
    v.box(-4, 15, 7, 3, 15, 7, w), v.box(-2, 16, 7, 1, 16, 7, w), v.box(-1, 17, 7, 0, 18, 7, C.gold), v.box(-1, 15, 7, 0, 16, 7, C.gold);
    for (const x of [-7, 6]) v.box(x, 5, 6, x, 14, 6, i), v.set(x, 14, 7, C.goldLo);
  });
  // the tablet, with rows of worn letters
  v.box(-3, 5, -1, 2, 5, 0, E.stoneD), v.box(-2, 6, -1, 1, 11, 0, E.stone), v.box(-1, 12, -1, 0, 12, 0, E.stone);
  for (const z of [-1, 0]) for (let y = 7; y < 11; y++) for (let x = -2; x < 2; x++) if ((x * 3 + y * 5 + z) % 4) v.set(x, y, z, y & 1 ? E.ink : E.stoneD);
  v.box(-1, 5, 2, 0, 5, 3, C.lamp), v.box(-1, 5, -4, 0, 5, -3, C.lamp), v.box(-2, 13, -2, 1, 13, 1, C.glow);
  v.sq(8, 15, 15, i), v.sq(8, 16, 16, d), v.edge(8, 16, 16, (k) => ((k + 8) % 4 === 1 ? C.gold : d));
  v.sq(7, 17, 18, w), v.sq(6, 19, 19, i), v.sq(6, 20, 20, w), v.sq(5, 21, 21, d), v.sq(5, 22, 22, w);
  v.four(() => {
    v.box(6, 17, 6, 6, 20, 6, w), v.set(6, 21, 6, C.gold), v.set(6, 22, 6, C.goldHi);
    v.box(-1, 19, 6, 0, 21, 6, w), v.box(-1, 22, 5, 0, 22, 5, C.gold);
  });
  v.disc(4.7, 23, 23, d);
  for (let y = 24; y < 31; y++) v.disc(4.5 - ((y - 24) / 6) ** 1.5 * 1.9, y, y, y === 27 ? d : w);
  v.disc(2.6, 31, 31, i), v.disc(2.1, 32, 33, w), v.disc(2.4, 34, 34, C.gold), v.disc(2.1, 35, 35, C.goldHi);
  for (let y = 36; y < 41; y++) v.disc(y & 1 ? 1.5 : 1.2, y, y, y & 1 ? C.goldHi : C.gold);
  v.disc(1.9, 41, 41, C.goldHi), v.sq(1, 42, 44, C.gold), v.box(0, 45, 0, 0, 46, 0, C.goldHi);
  return v;
}
function stupaLow(hi) {
  const l = halve(hi);
  l.sq(1, 18, 20, C.gold), l.sq(1, 21, 21, C.goldHi), l.box(0, 22, 0, 0, 22, 0, C.goldHi);
  return l;
}

/** white balustrade, four units to a bay */
function balustrade() {
  const v = new Vox(-8, 0, -2, 8, 16, 2);
  v.box(-8, 0, -1, 7, 1, 0, C.ivoryD), v.box(-8, 8, -2, 7, 9, 1, C.white), v.box(-8, 10, -1, 7, 10, 0, C.gold);
  for (let x = -5; x < 6; x += 3) v.box(x, 2, -1, x, 7, 0, C.ivory), v.box(x - 1, 4, -1, x + 1, 5, 0, C.white);
  v.box(-8, 0, -2, -7, 11, 1, C.white), v.box(-8, 12, -1, -7, 12, 0, C.gold), v.box(-8, 13, -1, -7, 13, 0, C.white), v.set(-8, 14, 0, C.goldHi);
  return meshVox(v, 0.25, { bottom: false });
}
/** the two wings of the stairs: stepped cheeks with a carved scroll at the foot */
function wing() {
  const v = new Vox(-4, 0, -2, 4, 30, 34);
  for (let z = 0; z < 28; z++) {
    const top = 23 - Math.floor(z / 4) * 2;
    v.box(-3, 0, z, 2, top, z, z % 4 === 3 ? C.ivoryD : C.white), v.box(-4, top + 1, z, 3, top + 1, z, C.ivory), v.box(-2, top + 2, z, 1, top + 2, z, C.gold);
  }
  v.box(-4, 0, 27, 3, 16, 32, C.white), v.box(-4, 17, 27, 3, 17, 33, C.gold);
  v.ell(0, 20, 30, 3, 3, 3, C.white), v.box(-1, 22, 29, 0, 25, 30, C.gold);
  return meshVox(v, 0.25, { bottom: false });
}
function altarGeo() {
  const v = new Vox(-56, 0, -14, 56, 34, 14);
  v.box(-52, 0, -10, 51, 1, 9, C.ivoryD), v.box(-50, 2, -8, 49, 9, 7, C.white), v.box(-52, 10, -10, 51, 11, 9, C.ivory), v.box(-52, 11, -10, 51, 11, 9, C.gold);
  for (let x = -46; x < 46; x += 10) {
    v.box(x, 3, 8, x + 7, 8, 8, C.gold), v.box(x + 1, 4, 8, x + 6, 7, 8, C.white), v.box(x + 3, 5, 8, x + 4, 6, 8, C.jade);
  }
  v.box(-40, 12, -7, 39, 15, 2, C.white), v.box(-41, 15, -8, 40, 15, 3, C.gold);
  // vases of lotus, candlesticks, trays of fruit
  for (const x of [-44, -30, -16, 14, 28, 42]) {
    v.disc(2, 16, 16, C.gold, x, -3), v.disc(2.6, 17, 20, C.white, x, -3), v.disc(1.6, 21, 21, C.gold, x, -3);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, r = Math.sqrt(k) * 1.5, X = R(x + Math.cos(a) * r), Z = R(-3 + Math.sin(a) * r), y = 26 - R(r * 0.7);
      v.box(X, 21, Z, X, y - 1, Z, E.leafD), v.box(X - 1, y, Z - 1, X, y + 1, Z, k % 3 === 0 ? E.fw : k % 3 === 1 ? E.pink : E.pinkD);
    }
  }
  for (const x of [-37, -23, -9, 8, 22, 36]) v.sq(2, 16, 16, C.gold, x, -2), v.sq(1, 17, 24, C.goldLo, x, -2), v.sq(2, 25, 25, C.gold, x, -2), v.sq(1, 26, 28, E.wax, x, -2), v.box(x - 1, 29, -3, x - 1, 30, -3, C.flame);
  for (const x of [-30, 0, 30]) v.disc(5, 12, 12, C.gold, x, 5), v.disc(4, 13, 14, (a, b, c) => ((a * 3 + c * 5) % 4 ? E.yellow : E.fo), x, 5), v.disc(2.4, 15, 16, (a, b, c) => ((a + c) & 1 ? E.red : E.yellow), x, 5);
  return meshVox(v, 0.25, { bottom: false });
}
function censerGeo() {
  const v = new Vox(-16, 0, -16, 16, 30, 16);
  v.disc(13, 0, 1, C.ivoryD), v.disc(12, 2, 3, C.white), v.disc(11, 4, 4, C.gold);
  v.disc(5, 5, 8, E.bronze), v.disc(7, 9, 9, E.bronzeL);
  for (let y = 10; y < 18; y++) v.disc(8 + Math.sin(((y - 10) / 7) * 2.6) * 2.6, y, y, y === 13 ? E.bronzeL : E.bronze);
  v.disc(11.5, 18, 19, E.bronzeL), v.disc(9.5, 19, 19, E.ash);
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4, r = Math.sqrt(k / 18) * 7.6, x = R(Math.cos(a) * r), z = R(Math.sin(a) * r);
    v.box(x, 20, z, x, 23 + (k % 3), z, E.stick), v.set(x, 24 + (k % 3), z, E.ember);
  }
  for (const x of [-13, 12]) v.box(x, 12, -2, x, 20, 1, E.bronzeD), v.box(x, 14, -1, x, 18, 0, 0);
  return meshVox(v, 0.25, { bottom: false });
}
/** tall lamp: marble shaft on a lotus foot, gilt lantern */
function lampGeo() {
  const v = new Vox(-5, 0, -5, 5, 30, 5);
  v.sq(4, 0, 0, C.ivoryD), v.sq(3, 1, 2, C.white), v.sq(3, 3, 3, C.gold), v.sq(1, 4, 17, C.white), v.sq(2, 9, 9, C.goldLo), v.sq(2, 16, 16, C.gold), v.sq(3, 17, 17, C.white);
  v.sq(2, 18, 22, C.lamp);
  v.four(() => v.box(2, 18, 2, 2, 22, 2, C.gold));
  v.sq(4, 23, 23, C.gold), v.sq(3, 24, 24, C.goldLo), v.sq(2, 25, 25, C.gold), v.sq(1, 26, 28, C.goldHi);
  return meshVox(v, 0.25, { bottom: false });
}
function poleGeo() {
  const v = new Vox(-4, 0, -4, 4, 58, 4);
  v.sq(3, 0, 1, C.white), v.sq(2, 2, 2, C.gold), v.sq(1, 3, 53, C.white), v.sq(2, 54, 54, C.gold), v.sq(1, 55, 57, C.goldHi);
  return meshVox(v, 0.25, { bottom: false });
}
/** the flag of the teaching: blue, yellow, red, white, orange, and all five again at the fly */
function flagGeo() {
  const v = new Vox(0, 0, 0, 21, 15, 1), s = [E.fo, E.fw, E.fr, E.fy, E.fb];
  for (let x = 0; x < 20; x++) for (let y = 0; y < 14; y++) v.set(x, y, 0, x < 17 ? s[4 - Math.min(4, Math.floor(x / 3.4))] : s[Math.min(4, Math.floor(y / 2.8))]);
  return meshVox(v, 0.25);
}
function potGeo(k) {
  const v = new Vox(-8, 0, -8, 8, 20, 8);
  v.sq(4, 0, 0, C.ivoryD), v.disc(3, 1, 1, C.white), v.disc(5, 2, 5, C.white), v.disc(5.4, 6, 6, C.gold), v.disc(4.4, 6, 6, E.leafD);
  v.ell(0, 9, 0, 6, 4.4, 6, (x, y, z) => ((x * 7 + y * 3 + z * 5) % 4 ? ((x + y) & 1 ? E.leaf : E.leafD) : [E.pink, E.yellow, E.fw][k]));
  return meshVox(v, 0.25, { bottom: false });
}
function benchGeo() {
  const v = new Vox(-12, 0, -5, 12, 13, 5);
  for (const x of [-10, 8]) v.box(x, 0, -3, x + 1, 4, 2, C.white);
  for (let z = -4; z < 4; z += 2) v.box(-11, 5, z, 10, 5, z, C.teakL), v.box(-11, 5, z + 1, 10, 5, z + 1, C.teak);
  for (const y of [8, 10, 12]) v.box(-11, y, -5, 10, y, -5, y === 10 ? C.teak : C.teakL);
  for (const x of [-10, 9]) v.box(x, 5, -5, x, 12, -5, C.teakD);
  return meshVox(v, 0.25, { bottom: false });
}
/** open pavilion on a stepped plinth, with a gilt roof of n storeys */
function pavilion(n, hw = 18) {
  const v = new Vox(-40, 0, -40, 40, 110, 40);
  for (let j = 0; j < 4; j++) v.sq(hw + 8 - j * 2, j, j, j & 1 ? C.ivory : C.white);
  v.edge(hw + 2, 3, 3, C.gold);
  for (const x of [-hw, hw - 4]) for (const z of [-hw, hw - 4]) {
    v.box(x, 4, z, x + 3, 33, z + 3, C.white), v.box(x - 1, 4, z - 1, x + 4, 6, z + 4, C.ivory), v.box(x - 1, 7, z - 1, x + 4, 7, z + 4, C.gold), v.box(x - 1, 31, z - 1, x + 4, 33, z + 4, C.gold), v.box(x, 12, z, x + 3, 12, z + 3, C.goldLo), v.box(x, 24, z, x + 3, 24, z + 3, C.goldLo);
  }
  // scalloped arches between the columns
  ring(v, 0, 0, hw, hw, 28, 33, (i, j, s, half) => {
    const a = Math.min(1, i / (half - 4));
    return j === 5 ? C.gold : j > 4 - 4.6 * a ** 3 ? (j > 5 - 4.6 * a ** 3 ? C.white : C.gold) : 0;
  });
  rect(v, 0, 0, hw - 1, hw - 1, 34, 34, C.ivory);
  tier(v, 0, 0, 36, hw + 7, hw + 7, { rise: 5, inset: 10, orn: 3 });
  pyatthat(v, 0, 0, 41, hw - 4, n, { ratio: 0.72, band: 5, rise: 4, top: 22, R: 4 });
  return v;
}
function bellGeo() {
  const v = new Vox(-10, -22, -10, 10, 4, 10);
  v.sq(1, -2, 3, E.bronzeD), v.disc(3, -4, -3, E.bronzeL);
  for (let y = -20; y < -4; y++) {
    const t = (y + 20) / 16, r = 8.6 - 2.6 * Math.pow(t, 0.8) - (t > 0.88 ? 2 : 0);
    v.disc(r, y, y, y === -19 || y === -9 || y === -7 ? E.bronzeL : E.bronze);
    if (y < -8) v.disc(r - 1.4, y, y, 0);
  }
  v.sq(1, -21, -12, E.bronzeD);
  return meshVox(v, 0.25);
}
function gateGeo() {
  const v = new Vox(-74, 0, -14, 74, 106, 14), w = C.white;
  const pier = (x0, x1, h) => {
    v.box(x0 - 1, 0, -9, x1 + 1, 3, 8, C.ivoryD), v.box(x0, 4, -8, x1, h, 7, w), v.box(x0 - 1, 4, -9, x1 + 1, 4, 8, C.gold), v.box(x0 - 1, h - 2, -9, x1 + 1, h, 8, C.ivory), v.box(x0 - 1, h - 1, -9, x1 + 1, h - 1, 8, C.gold);
    const m = (x0 + x1) / 2;
    for (const z of [-9, 8]) for (let y = 9; y < h - 6; y++) {
      const a = Math.abs(Math.sin(y * 0.36)) * 3.2;
      for (const s of [-1, 1]) v.set(R(m + s * a), y, z, y % 3 ? C.ivoryD : C.goldLo);
    }
  };
  pier(-38, -28, 44), pier(27, 37, 44), pier(-66, -56, 36), pier(55, 65, 36);
  // the arches
  const arch = (cx, hw, y0, top) => {
    for (let x = -hw; x < hw; x++) {
      const t = Math.abs(x + 0.5) / hw, lo = R(top - 3 - (top - 6 - y0) * t ** 2.6);
      v.box(cx + x, lo, -7, cx + x, top, 6, w);
      for (const z of [-8, 7]) v.set(cx + x, lo, z, C.gold), v.set(cx + x, lo + 1, z, C.gold), v.set(cx + x, lo + 2, z, C.ivory), (x & 3) === 1 && v.box(cx + x, lo + 4, z, cx + x + 1, Math.min(top - 1, lo + 5), z, C.goldLo);
    }
  };
  arch(0, 28, 28, 48), arch(-47, 10, 24, 38), arch(47, 10, 24, 38);
  v.box(-40, 49, -9, 39, 51, 8, C.ivory), v.box(-41, 52, -10, 40, 52, 9, C.gold), v.box(-68, 39, -9, -36, 40, 8, C.ivory), v.box(35, 39, -9, 67, 40, 8, C.ivory), v.box(-69, 41, -10, -37, 41, 9, C.gold), v.box(36, 41, -10, 68, 41, 9, C.gold);
  // lotus panel over the middle way
  for (const z of [-8, 7]) for (let x = -9; x < 9; x++) for (let y = 0; y < 5; y++) if (Math.hypot(x + 0.5, y * 1.6) < 8.4 * (0.75 + 0.25 * Math.abs(Math.cos(x * 0.9)))) v.set(x, 43 + y, z, (x + y) & 1 ? C.gold : C.goldHi);
  for (const [x, y, n, q] of [[0, 53, 2, 8], [-61, 42, 1, 5], [61, 42, 1, 5], [-33, 53, 1, 4], [33, 53, 1, 4]]) pyatthat(v, x, 0, y, q, n, { band: 4, rise: 4, top: 15, R: 3, ratio: 0.7 });
  return meshVox(v, 0.25, { bottom: false });
}
/** the naga king: three coils for a seat, and seven hoods spread over the Buddha's head */
function nagaGeo() {
  const v = new Vox(-40, 0, -36, 40, 96, 36);
  v.disc(33, 0, 1, C.ivoryD), v.disc(31, 2, 4, C.white), v.disc(31.6, 4, 4, C.gold);
  const scale = (x, y, z, n) => ((Math.floor(Math.atan2(z, x) * 9) + Math.floor(y / 2) * (n & 1 ? 1 : 2)) % 3 === 0 ? E.nagaL : (x + y + z) & 1 ? E.naga : E.nagaD);
  for (let j = 0; j < 3; j++) {
    const R0 = 23 - j * 2.4, r = 4.2, cy = 9 + j * 6.4;
    for (let y = -5; y <= 5; y++) for (let z = -30; z < 30; z++) for (let x = -30; x < 30; x++) {
      const q = Math.hypot(x + 0.5, z + 0.5) - R0;
      if (q * q + y * y > r * r) continue;
      v.set(x, R(cy + y), z, y < -2.4 ? E.belly : q > r - 1.2 && Math.abs(y) < 1.2 ? C.gold : scale(x, y, z, j));
    }
    v.disc(R0 - 2, R(cy) - 4, R(cy) + 3, C.ivory);
  }
  v.disc(20, 25, 26, C.gold), v.disc(19, 27, 27, C.ivory);
  // the neck climbs behind and opens into a fan
  for (let y = 20; y < 78; y++) {
    const t = (y - 20) / 58, w = t < 0.45 ? 7 + t * 8 : 10.6 + Math.sin(((t - 0.45) / 0.55) * Math.PI * 0.62) * 14, z0 = R(-20 - Math.sin(t * 3) * 2.4 + t * t * 5);
    for (let x = -Math.ceil(w); x < w; x++) {
      const a = Math.abs(x + 0.5) / w;
      if (a > 1) continue;
      const z = z0 - R(a * a * 2);
      for (let q = z - 2; q <= z; q++) v.set(x, y, q, a > 0.86 ? C.gold : scale(x, y, 0, 1));
      v.set(x, y, z + 1, a > 0.86 ? C.gold : a < 0.6 ? (y % 3 ? E.belly : C.goldLo) : E.nagaL);
    }
  }
  const top = -15;
  for (let k = -3; k <= 3; k++) {
    const an = k * 0.36, L = 24 - Math.abs(k) * 1.4, hx = Math.sin(an) * L * 1.12, hy = 60 + Math.cos(an) * L;
    for (let s = 0; s <= 10; s++) {
      const f = 0.6 + 0.04 * s;
      v.ell(hx * f, 60 + (hy - 60) * f, top - 2, 3.4, 3.4, 2.6, (a, b, c) => scale(a, b, c, 1));
    }
    v.ell(hx, hy, top + 1, 4, 3.2, 5, (a, b, c, p, q) => (q < -0.2 ? E.belly : scale(a, b, c, 1)));
    const X = R(hx), Yy = R(hy);
    v.box(X - 2, Yy - 2, top + 5, X + 1, Yy - 2, top + 6, E.red), v.set(X - 3, Yy + 1, top + 4, E.eye), v.set(X + 2, Yy + 1, top + 4, E.eye);
    for (let q = 0; q < 5; q++) v.box(X - 1, Yy + 3 + q, top - 1 - (q >> 1), X, Yy + 3 + q, top + 1 - (q >> 1), q === 4 ? C.goldHi : C.gold);
  }
  return meshVox(v, 0.2, { bottom: false });
}
/** small clay lamp with a trembling flame */
export function oilGeo() {
  const v = new Vox(-3, 0, -3, 3, 8, 3);
  v.sq(1, 0, 0, C.bronzeD), v.disc(2.6, 1, 1, C.bronze), v.sq(1, 2, 3, C.flame), v.box(0, 4, 0, 0, 5, 0, C.flameHi);
  return meshVox(v, 0.16, { bottom: false });
}

export async function buildMonument(scene) {
  const lights = [], lod = [], smoke = [], eaves = [], warm = [1.0, 0.66, 0.32];
  const marble = voxMat(0.25, ['MARBLE', 'FLOOD']), fine = voxMat(0.25, ['MARBLE']);

  // ---------------------------------------------------------------- the throne and the Buddha
  const tz = BUD.z, tv = throneGeo();
  const throneHi = place(scene, meshVox(tv, 0.25, { bottom: false }), marble, 0, TERR_Y, tz, 'throne');
  const throneLo = place(scene, meshVox(halve(tv), 0.5, { bottom: false }), voxMat(0.5, ['MARBLE', 'FLOOD']), 0, TERR_Y, tz, 'throne');
  throneHi.visible = false;
  const skin = voxMat(0.25, ['MARBLE', 'SMOOTH', 'FLOOD']);
  const [coarse, muca] = await Promise.all([loadBuddha('buddha-low'), loadBuddha('mucalinda')]);
  const buddha = place(scene, coarse, skin, 0, BUD.seat, tz - 4, 'buddha');
  const statue = { lo: buddha, hi: null, skin };
  lod.push({ hi: throneHi, lo: throneLo, c: new THREE.Vector3(0, TERR_Y + 8, tz), r: 34 });
  /** the full sculpture is fetched when the machine can show it */
  statue.refine = async () => {
    if (statue.hi || statue.busy) return;
    statue.busy = true;
    const m = place(scene, await loadBuddha('buddha'), skin, 0, BUD.seat, tz - 4, 'buddha');
    m.visible = false;
    statue.hi = m;
    lod.push({ hi: m, lo: buddha, c: new THREE.Vector3(0, BUD.seat + 32, tz), r: 30 });
  };
  solidBox(-38, tz - 27, 38, tz + 27), blockBox(-40, tz - 30, 40, tz + 30, 2);
  for (const s of [-1, 1]) for (const [x, z, r, k] of [[18, tz + 34, 22, 0.7], [36, tz + 20, 20, 0.6], [44, tz - 6, 20, 0.55], [24, tz - 34, 20, 0.5]]) lights.push([s * x, z, r, k, ...warm]);

  // ---------------------------------------------------------------- altar, censer, stairs, balustrades
  const altarZ = tz + 32;
  place(scene, altarGeo(), fine, 0, TERR_Y, altarZ, 'altar');
  solidBox(-14, altarZ - 3, 14, altarZ + 3), lights.push([0, altarZ + 3, 20, 0.75, ...warm]);
  const censers = [[0, PLAZA_Y, -31], [-35, TERR_Y, -54.5], [35, TERR_Y, -54.5]];
  for (const [x, y, z] of censers) {
    place(scene, censerGeo(), voxMat(0.25), x, y, z, 'censer');
    solidBox(x - 3, z - 3, x + 3, z + 3), smoke.push([x, y + 5.6, z]), lights.push([x, z, 9, 0.4, 1, 0.5, 0.2]);
  }
  instanced(scene, wing(), fine, [-1, 1].map((s) => ({ x: s * (STEPS.half + 1), y: PLAZA_Y, z: STEPS.z0 - 1, r: 0 })), { name: 'stair wings' });
  for (const s of [-1, 1]) solidBox(s * 19 - 1, STEPS.z0 - 1, s * 19 + 1, STEPS.z1 + 1);
  const rails = [];
  const run = (x0, z0, x1, z1, y) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)), r = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      rails.push({ x: x0 + (x1 - x0) * t, y, z: z0 + (z1 - z0) * t, r, sx: L / n / 4 });
    }
  };
  const X = TERR.x - 1, Z0 = TERR.z0 + 1, Z1 = TERR.z1 - 1;
  run(-X, Z1, -STEPS.half - 2, Z1, TERR_Y), run(STEPS.half + 2, Z1, X, Z1, TERR_Y), run(X, Z1, X, Z0, TERR_Y), run(X, Z0, -X, Z0, TERR_Y), run(-X, Z0, -X, Z1, TERR_Y);
  // round the lake, open where the platforms and the causeway begin
  const gap = (x, z) => DECKS.some(([a, b, c, d]) => Math.abs(x - a) < c + 0.5 && Math.abs(z - b) < d + 0.5) || (Math.abs(x - ISLE.x) < 4 && z < ISLE.z);
  let px = null;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3);
    const p = [LAKE.x + c * k * (LAKE.a + 1), LAKE.z + s * k * (LAKE.b + 1)];
    if (px && !gap(...p) && !gap(...px)) run(px[0], px[1], p[0], p[1], PLAZA_Y);
    px = p;
  }
  for (const [a, b, c, d] of DECKS) {
    const w = c - 0.8, e = d - 0.8;
    if (b > -60) run(a - w, b - e, a + w, b - e, PLAZA_Y), run(a - w, b - e, a - w, b + 4, PLAZA_Y), run(a + w, b + 4, a + w, b - e, PLAZA_Y);
    else {
      const q = Math.sign(LAKE.x - a);
      run(a + q * w, b - e, a + q * w, b + e, PLAZA_Y), run(a + q * w, b - e, a - q * 5, b - e, PLAZA_Y), run(a - q * 5, b + e, a + q * w, b + e, PLAZA_Y);
    }
  }
  const railM = instanced(scene, balustrade(), fine, rails, { name: 'balustrade' });
  const mm = new THREE.Matrix4(), sv = new THREE.Vector3();
  rails.forEach((o, i) => (railM.getMatrixAt(i, mm), mm.scale(sv.set(o.sx * 1.01, 1, 1)), railM.setMatrixAt(i, mm)));

  // ---------------------------------------------------------------- 720 scripture stupas
  const hi = stupaVox(), spots = STUPAS.map((s) => ({ x: s.x, y: G0, z: s.z, r: s.x < 0 ? Math.PI / 2 : -Math.PI / 2 }));
  if (spots.length !== 720) throw new Error('there must be 720 stupas');
  lodCells(scene, meshVox(hi, 0.25, { bottom: false }), meshVox(stupaLow(hi), 0.5, { bottom: false }), fine, voxMat(0.5, ['MARBLE']), spots, lod, 'stupas', 34);
  // seen from far away the gaps between them eat the light: lift the distant copies a little
  const lift = new THREE.Color(1.16, 1.2, 1.28);
  for (const o of scene.children) if (o.name === 'stupas' && o.visible) for (let i = 0; i < o.count; i++) o.setColorAt(i, lift);
  for (const s of STUPAS) solidBox(s.x - 2.2, s.z - 2.2, s.x + 2.2, s.z + 2.2);
  for (const s of [-1, 1]) for (const c of COLS) for (const r of ROWS) for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) lights.push([s * (c + (i * 2 + 1) * PITCH), r + (j * 2 + 1) * PITCH, 11, 0.62, ...warm]);

  // ---------------------------------------------------------------- gate, pavilions, bell
  place(scene, gateGeo(), fine, GATE.x, PLAZA_Y, GATE.z, 'gate');
  for (const [a, b] of [[-17, -14], [-10, -6.5], [6.5, 10], [14, 17]]) solidBox(a, GATE.z - 2, b, GATE.z + 2);
  blockBox(-18, GATE.z - 4, 18, GATE.z + 4, 2), lights.push([0, GATE.z, 20, 0.8, ...warm]);
  const pv = meshVox(pavilion(1), 0.25, { bottom: false });
  for (const p of [BELL, LAMPS]) {
    place(scene, pv, fine, p.x, PLAZA_Y, p.z, 'pavilion');
    solidBox(p.x - 5, p.z - 5, p.x + 5, p.z + 5), floorBox(p.x - 5, p.z - 5, p.x + 5, p.z + 5, PLAZA_Y + 1), lights.push([p.x, p.z, 15, 0.85, ...warm]);
    for (const q of [-1, 1]) eaves.push([p.x - 6, p.z + q * 6.2, p.x + 6, p.z + q * 6.2, PLAZA_Y + 9]), eaves.push([p.x + q * 6.2, p.z - 6, p.x + q * 6.2, p.z + 6, PLAZA_Y + 9]);
  }
  const bell = place(scene, bellGeo(), voxMat(0.25), BELL.x, PLAZA_Y + 8.6, BELL.z, 'bell');
  // racks of little lamps in the twin pavilion
  const rack = new Vox(-12, 0, -8, 12, 18, 8);
  for (let j = 0; j < 4; j++) {
    rack.box(-11, 2 + j * 3, -5 + j * 2, 10, 2 + j * 3, -3 + j * 2, C.gold);
    for (let x = -10; x < 11; x += 3) rack.box(x, 3 + j * 3, -4 + j * 2, x, 3 + j * 3, -4 + j * 2, C.bronze), rack.set(x, 4 + j * 3, -4 + j * 2, C.flame), rack.set(x, 5 + j * 3, -4 + j * 2, C.flameHi);
  }
  for (const x of [-12, 11]) rack.box(x, 0, -5, x, 11, 3, C.white);
  place(scene, meshVox(rack, 0.25, { bottom: false }), voxMat(0.25), LAMPS.x, PLAZA_Y + 1, LAMPS.z, 'lamp rack', Math.PI);
  place(scene, meshVox(pavilion(2, 22), 0.25, { bottom: false }), fine, GARDEN.x, PLAZA_Y, GARDEN.z, 'garden pavilion');
  solidBox(GARDEN.x - 6, GARDEN.z - 6, GARDEN.x + 6, GARDEN.z + 6), floorBox(GARDEN.x - 6, GARDEN.z - 6, GARDEN.x + 6, GARDEN.z + 6, PLAZA_Y + 1), lights.push([GARDEN.x, GARDEN.z, 18, 0.8, ...warm]);
  for (const q of [-1, 1]) eaves.push([GARDEN.x - 7, GARDEN.z + q * 7.2, GARDEN.x + 7, GARDEN.z + q * 7.2, PLAZA_Y + 9]);

  // ---------------------------------------------------------------- the naga in the lake
  const ny = 13.5;
  place(scene, nagaGeo(), voxMat(0.2, ['MARBLE']), ISLE.x, ny, ISLE.z, 'naga');
  const saint = place(scene, muca, voxMat(0.1, ['MARBLE', 'SMOOTH']), ISLE.x, ny + 5.6, ISLE.z - 0.3, 'naga');
  saint.scale.setScalar(0.132);
  solidBox(ISLE.x - 6.6, ISLE.z - 6.6, ISLE.x + 6.6, ISLE.z + 6.6), lights.push([ISLE.x, ISLE.z + 4, 15, 0.8, ...warm]);

  // ---------------------------------------------------------------- lions, lamps, flags, pots, benches
  instanced(scene, lionGeo(), voxMat(0.26, ['MARBLE']), [-1, 1].flatMap((s) => [{ x: s * 22.5, y: PLAZA_Y, z: -41, s: 1 }, { x: s * 21, y: G0, z: 154, s: 0.8 }]), { name: 'lions' });
  for (const s of [-1, 1]) solidBox(s * 22.5 - 2, -44, s * 22.5 + 2, -38);
  const lamps = [];
  const lampAt = (x, z) => lamps.push({ x, z, y: terrainY(x, z) });
  for (const s of [-1, 1]) {
    for (const z of AVE_LAMPS) lampAt(s * 12.5, z);
    for (const z of [-34, -10, 8]) lampAt(s * 55, z);
    for (const z of [-122, -100, -78, -56]) lampAt(s * 48, z);
    for (const x of [30, 44]) lampAt(s * x, 9);
    for (const z of [57.6, 100.6]) for (const x of [34, 50, 66, 101, 117, 133]) lampAt(s * x, z + 2.5);
    for (const z of [38, 82, 125]) lampAt(s * 82, z), lampAt(s * 150, z);
    for (const z of [-122, -98, -50, -26]) for (const x of [59, 149]) lampAt(s * x, z);
    for (const x of [82, 126]) for (const z of [-122, -26]) lampAt(s * x, z);
  }
  for (let i = 0; i < 8; i++) lampAt(GARDEN.x + Math.cos((i + 0.5) * 0.785) * 20.2, GARDEN.z + Math.sin((i + 0.5) * 0.785) * 20.2);
  instanced(scene, lampGeo(), voxMat(0.25), lamps, { name: 'lamps' });
  for (const l of lamps) block(l.x, l.z, 1, 2), solidBox(l.x - 0.5, l.z - 0.5, l.x + 0.5, l.z + 0.5), lights.push([l.x, l.z, 11, 0.85, ...warm]);
  const poles = [];
  for (const s of [-1, 1]) {
    for (const z of [27.5, 49.7, 70.4, 92.7, 113.4, 135.5]) poles.push({ x: s * 12.5, y: PLAZA_Y, z });
    for (const z of [-28, -4]) poles.push({ x: s * 56, y: PLAZA_Y, z });
    for (const x of [30, 46]) poles.push({ x: s * x, y: TERR_Y, z: -49 });
  }
  instanced(scene, poleGeo(), fine, poles, { name: 'flagpoles' });
  instanced(scene, flagGeo(), voxMat(0.25, ['FLAG'], { side: THREE.DoubleSide }), poles.map((p) => ({ x: p.x + 0.3, y: p.y + 10.6, z: p.z, s: 0.74 })), { name: 'flags', receive: false });
  const pots = [[], [], []], benches = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) pots[i % 3].push({ x: s * (22 + i * 5.4), y: TERR_Y, z: -48.6 });
    for (let i = 0; i < 7; i++) pots[i % 3].push({ x: s * 49.4, y: TERR_Y, z: -60 - i * 10 });
    for (let i = 0; i < 4; i++) pots[(i + 1) % 3].push({ x: s * (18 + i * 10.5), y: PLAZA_Y, z: 10.4 });
    for (const [x, z, a] of [[74, -121.5, 0], [134, -121.5, 0], [74, -26.6, Math.PI], [134, -26.6, Math.PI], [59.4, -90, Math.PI / 2], [59.4, -58, Math.PI / 2], [148.6, -90, -Math.PI / 2], [148.6, -58, -Math.PI / 2]]) benches.push({ x: s * x, z, y: G0, r: s < 0 && Math.abs(a) === Math.PI / 2 ? -a : a });
  }
  pots.forEach((l, k) => instanced(scene, potGeo(k), fine, l, { name: 'flower pots' }));
  instanced(scene, benchGeo(), voxMat(0.25), benches, { name: 'benches' });
  for (const b of benches) block(b.x, b.z, 2, 2), solidBox(b.x - 1.5, b.z - 1.5, b.x + 1.5, b.z + 1.5);

  // ---------------------------------------------------------------- a thousand oil lamps for the night of lights
  const oil = [];
  const put = (x, z, y = terrainY(x, z)) => oil.push({ x, y, z, r: oil.length * 1.7 });
  for (const s of [-1, 1]) {
    for (let z = 21; z < 143; z += 1.5) if (!openWay(z)) put(s * 6.8, z);
    for (let x = 16; x < 148; x += 2.6) if (Math.abs(x - 82) > 4) for (const z of [57.9, 62.3, 100.9, 105.3]) put(s * x, z);
    for (let z = 22; z < 144; z += 2.6) if (Math.abs(z - 60) > 4 && Math.abs(z - 103) > 4) put(s * 79.7, z), put(s * 84.3, z);
    for (let k = 0; k < 6; k++) for (const x of [7, 17]) put(s * x, STEPS.z0 + k + 0.5, TERR_Y - (k + 1) * 0.5);
    for (let x = 1; x < 38; x += 1.6) put(s * x, tz + 27.6, TERR_Y);
    for (let z = tz - 26; z < tz + 27; z += 1.6) put(s * 38.6, z, TERR_Y);
  }
  for (let i = 0; i < 72; i++) put(Math.cos((i / 36) * Math.PI) * 11.8, -14 + Math.sin((i / 36) * Math.PI) * 11.8, PLAZA_Y);
  for (let i = 0; i < 30; i++) put(ISLE.x + Math.cos((i / 15) * Math.PI) * 8.3, ISLE.z + Math.sin((i / 15) * Math.PI) * 8.3, ny);
  const oils = instanced(scene, oilGeo(), voxMat(0.16, ['OIL']), oil, { cast: false, name: 'oil lamps' });

  return { lights, lod, smoke, eaves, statue, bell, oil, oils, altarZ, lamps };
}
