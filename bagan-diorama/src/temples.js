// The monuments of Bagan. Everything is sculpted in a 0.5-unit voxel grid from a few
// shared masonry helpers: Ananda in full detail, five landmarks, a family of brick
// temples and stupas that is instanced over the plain, and weather-beaten ruins.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, halve, GLOW, rng, noise2, hash2 } from './voxel.js';
import { ANANDA, LM, HILL, FIELD, HALF, terrainY, isOcc, block, solidBox, roadDist, riverDist } from './terrain.js';

const C = {
  ivory: pal('#f3ead6'), white: pal('#fbf5e6'), shade: pal('#d9c9aa'), cream: pal('#e8d9ba'), beige: pal('#d8bf94'), tan: pal('#b98f62'),
  br1: pal('#a9543a'), br2: pal('#964731'), br3: pal('#bb6646'), brD: pal('#74341f'), brL: pal('#cc8159'), brP: pal('#c79a72'),
  stucco: pal('#dcc6a2'), stuccoD: pal('#bfa27a'),
  gold: pal('#f0b23a', { m: 0.88 }), gold2: pal('#d9952a', { m: 0.88 }), goldHi: pal('#ffd56a', { m: 0.88 }), goldLo: pal('#ad7222', { m: 0.82 }),
  bronze: pal('#9a6a34', { m: 0.6 }), bronzeD: pal('#6f4a26', { m: 0.55 }),
  tile: pal('#5d8a5c'), tileD: pal('#446e4a'), relief: pal('#a8794a'),
  red: pal('#9c3325'), dark: pal('#2c1d16'),
  warm: pal('#ffb45a', { e: 0.9, g: GLOW.TEMPLE }), warmLo: pal('#c9803e', { e: 0.42, g: GLOW.TEMPLE }),
  buddha: pal('#ffcf5a', { m: 0.6, e: 0.4, g: GLOW.TEMPLE }),
  jewel: pal('#f4ffff', { e: 0.34, g: GLOW.FLAME, s: 0 }), lamp: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
  moss: pal('#8c8a50'),
};
/** colour roles for one building material */
const IVORY = { wall: C.ivory, lite: C.white, shade: C.shade, trim: C.bronze, crest: C.white, plaque: [C.tile, C.relief], old: { [C.ivory]: C.cream, [C.white]: C.ivory, [C.cream]: C.beige, [C.shade]: C.beige }, deep: C.tan };
const BRICK = { wall: C.br1, lite: C.br3, shade: C.brD, trim: C.brL, crest: C.br2, plaque: [C.brP, C.brD], old: { [C.br1]: C.br2, [C.br3]: C.br1, [C.br2]: C.brD, [C.brL]: C.br3 }, deep: C.stucco };
const PALE = { wall: C.brP, lite: C.stucco, shade: C.br2, trim: C.stucco, crest: C.br3, plaque: [C.stuccoD, C.br1], old: { [C.brP]: C.br3, [C.stucco]: C.stuccoD }, deep: C.br1 };
const WHITE = { wall: C.cream, lite: C.white, shade: C.shade, trim: C.stuccoD, crest: C.ivory, plaque: [C.relief, C.tileD], old: { [C.cream]: C.beige, [C.white]: C.cream, [C.ivory]: C.shade }, deep: C.br3 };

// ---------------------------------------------------------------- helpers (draw facing +z, honour v.rot)
const sym = (v, cx, x, y, z, c) => {
  v.set(cx + x, y, z, c);
  v.set(cx - 1 - x, y, z, c);
};
function arch(v, cx, y0, hw, h, z0, z1, c) {
  for (let j = 0; j < h; j++) {
    const k = h - hw * 1.3;
    const t = j < k ? 0 : (j - k) / (h - k);
    const w = Math.round(hw * Math.pow(Math.max(0, 1 - t * t), 0.62));
    for (let x = 0; x < w; x++) for (let z = z0; z <= z1; z++) sym(v, cx, x, y0 + j, z, c);
  }
}
/** the same opening seen on the +x and -x sides of a porch */
function sideArch(v, cz, y0, hw, h, x0, x1, c) {
  for (let j = 0; j < h; j++) {
    const k = h - hw * 1.3;
    const t = j < k ? 0 : (j - k) / (h - k);
    const w = Math.round(hw * Math.pow(Math.max(0, 1 - t * t), 0.62));
    for (let a = -w; a < w; a++) for (let x = x0; x <= x1; x++) v.set(x, y0 + j, cz + a, c), v.set(-x - 1, y0 + j, cz + a, c);
  }
}
/** flamboyant arch-pediment: stepped ogee with crockets, the signature of Bagan doorways */
function flame(v, cx, y0, z, hw, h, M, { th = 2, panel = 0, gilt = false } = {}) {
  const A = gilt ? C.goldHi : M.lite, B = gilt ? C.gold : M.trim;
  for (let j = 0; j <= h; j++) {
    const t = j / h;
    const w = Math.max(1, Math.round(hw * Math.pow(1 - t, 0.72) + Math.sin(t * Math.PI * 2) * hw * 0.07));
    for (let x = 0; x < w; x++) {
      if (x >= w - th || j < 1) {
        sym(v, cx, x, y0 + j, z, x === w - 1 ? A : B);
        sym(v, cx, x, y0 + j, z - 1, B);
      } else if (panel) sym(v, cx, x, y0 + j, z - 1, (x + j * 2) % 5 === 0 || x === 0 ? B : panel);
    }
    if (j % 3 === 1 && j < h - 2) {
      sym(v, cx, w, y0 + j, z, A);
      if (hw > 5) sym(v, cx, w, y0 + j + 1, z, A);
      if (hw > 10) sym(v, cx, w + 1, y0 + j + 1, z, B), sym(v, cx, w + 1, y0 + j + 2, z, A);
    }
  }
  const f = Math.max(1, Math.round(h * 0.26));
  for (let j = 1; j <= f; j++) sym(v, cx, 0, y0 + h + j, z, A);
}
/** arched window with frame, warm interior and small pediment */
function windowBay(v, cx, y0, z, hw, h, M, gilt = false) {
  arch(v, cx, y0 - 1, hw + 1, h + 2, z, z, M.trim);
  arch(v, cx, y0, hw, h, z, z, 0);
  arch(v, cx, y0, hw, h, z - 1, z - 1, C.warm);
  if (hw > 1) for (let j = 0; j < h - 2; j += 2) for (let x = 0; x < hw; x++) sym(v, cx, x, y0 + j, z - 1, C.warmLo);
  flame(v, cx, y0 + h + 1, z, hw + 2, Math.max(3, Math.round(h * 0.6)), M, { th: 1 + (hw > 2 ? 1 : 0), gilt });
}
/** round bell-and-cone finial */
function spire(v, cx, cz, y, R, Ht, gold = true, M = IVORY) {
  const g = gold ? [C.gold, C.gold2, C.goldHi, C.goldLo] : [M.wall, M.shade, M.lite, M.shade];
  for (let j = 0; j < Ht; j++) {
    const t = j / Ht;
    let r, c = j % 3 === 2 ? g[1] : g[0];
    if (t < 0.07) r = 1.12;
    else if (t < 0.13) (r = 0.96), (c = g[3]);
    else if (t < 0.38) r = 0.96 - 0.42 * Math.pow((t - 0.13) / 0.25, 1.6);
    else if (t < 0.43) (r = 0.66), (c = g[2]);
    else if (t < 0.72) (r = 0.5 - 0.3 * ((t - 0.43) / 0.29) + (j % 2 ? 0.07 : 0)), (c = j % 2 ? g[2] : g[1]);
    else if (t < 0.84) (r = 0.17 + 0.12 * Math.sin(((t - 0.72) / 0.12) * Math.PI)), (c = C.gold);
    else if (t < 0.88) (r = 0.4), (c = C.goldHi);
    else if (t < 0.91) (r = 0.1), (c = C.gold);
    else if (t < 0.94) (r = 0.26), (c = C.goldHi);
    else (r = 0.05), (c = C.gold);
    v.disc(Math.max(0.72, r * R), y + j, y + j, c, cx, cz);
  }
}
function miniStupa(v, cx, cz, y, w, Ht, M, gold = true) {
  const b = Math.max(2, Math.round(Ht * 0.3));
  v.sq(w, y, y, M.shade, cx, cz);
  v.sq(Math.max(1, w - 1), y + 1, y + b, M.lite, cx, cz);
  v.sq(w, y + b + 1, y + b + 1, gold ? C.gold : M.trim, cx, cz);
  spire(v, cx, cz, y + b + 2, Math.max(1, w - 0.6), Ht - b - 2, gold, M);
}
/** curved, ribbed corn-cob tower */
function sikhara(v, y, w0, h, M, gold) {
  const g = gold ? [C.gold, C.gold2, C.goldHi, C.goldLo, C.goldLo] : [M.wall, M.shade, M.lite, M.shade, M.deep];
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const w = w0 * (1 - 0.6 * Math.pow(t, 2.05)) + (j % 5 === 4 ? 0.8 : 0);
    const R = Math.ceil(w);
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5);
        const hi = Math.max(a, b), lo = Math.min(a, b);
        const face = lo < w * 0.27 ? w : lo < w * 0.55 ? w - 1.2 : lo < w * 0.8 ? w - 2.4 : w - 3.8;
        if (hi > face) continue;
        let c = j % 5 === 4 ? g[2] : j % 5 === 0 ? g[3] : g[0];
        if (j % 5 > 0 && j % 5 < 4 && Math.floor(lo) % 4 === 1) c = g[1];
        if (lo < 2 && hi > w - 1.2 && j % 5 > 0 && j % 5 < 4) c = g[4]; // image niches up the middle
        v.set(x, y + j, z, c);
      }
  }
  return w0 * 0.4;
}
/** walls with plinth, pilasters, cornice and crenellated parapet. Returns the roof level. */
function storey(v, y, W, H, M, { bays = [], small = [], gate = 0, gilt = false, plaques = true, wh = 8 } = {}) {
  v.sq(W + 4, y, y + 1, M.shade);
  v.sq(W + 3, y + 2, y + 2, M.lite);
  v.sq(W + 2, y + 3, y + 3, plaques ? M.plaque[0] : M.wall);
  v.sq(W + 1, y + 4, y + 4, M.lite);
  v.sq(W, y + 5, y + H - 1, M.wall);
  v.sq(W + 1, y + H - 5, y + H - 5, M.lite);
  v.edge(W + 1, y + H - 4, y + H - 4, (i) => ((i + 200) % 4 < 2 ? M.trim : 0)); // dentils
  v.sq(W + 1, y + H - 3, y + H - 3, M.shade);
  v.sq(W + 2, y + H - 2, y + H - 2, M.lite);
  v.sq(W + 3, y + H - 1, y + H - 1, M.trim);
  v.four(() => {
    if (plaques) for (let x = -W + 1; x < W - 1; x += 4) v.box(x, y + 3, W + 1, x + 1, y + 3, W + 1, M.plaque[1]);
    const piers = [W - 3];
    for (let i = 0; i + 1 < bays.length; i++) piers.push(Math.round((bays[i] + bays[i + 1]) / 2) - 1);
    for (const x of piers) for (const a of [x, -x - 3]) {
      v.box(a, y + 5, W, a + 2, y + H - 6, W, M.lite);
      v.box(a, y + 5, W + 1, a + 2, y + 6, W + 1, M.shade);
      v.box(a, y + H - 8, W + 1, a + 2, y + H - 7, W + 1, M.trim);
    }
    for (const x of bays) for (const a of x ? [x, -x] : [0]) windowBay(v, a, y + 8, W, 2, wh, M, gilt);
    for (const x of small) for (const a of x ? [x, -x] : [0]) windowBay(v, a, y + H - 13, W, 1, 4, M, gilt);
    if (gate) arch(v, 0, y + 5, gate, gate * 2 + 4, W - 3, W, C.dark);
  });
  parapet(v, W + 3, y + H, M);
  return y + H;
}
function parapet(v, h, y, M) {
  v.edge(h, y, y, M.wall);
  v.edge(h, y + 1, y + 2, (i, yy) => {
    const p = (i + 400) % 5;
    return yy === y + 1 ? (p < 3 ? M.crest : 0) : p === 1 ? M.lite : 0;
  });
}
/** receding terraces with corner stupas and mid-face niches */
function terraces(v, y, list, M, { gold = false, niche = true, corner = 12 } = {}) {
  list.forEach(([h, t], i) => {
    v.sq(h, y, y + t - 1, M.wall);
    v.sq(h + 1, y, y, M.shade);
    v.sq(h + 1, y + t - 2, y + t - 2, M.lite);
    v.sq(h + 2, y + t - 1, y + t - 1, M.trim);
    v.four(() => {
      for (let x = -h + 2; x < h - 3; x += 5) v.box(x, y + 2, h, x + 2, y + t - 4, h, (x >> 1) & 1 ? M.plaque[0] : M.plaque[1]);
      if (niche) {
        const w = Math.max(2, 5 - i);
        v.box(-w - 1, y, h, w, y + t - 1, h + 3, M.lite);
        arch(v, 0, y + 1, w - 1, t - 1, h + 2, h + 3, 0);
        arch(v, 0, y + 1, w - 1, t - 1, h + 1, h + 1, C.warm);
        flame(v, 0, y + t, h + 3, w + 2, w + 4, M, { th: 2, gilt: gold });
      }
    });
    parapet(v, h + 2, y + t, M);
    const o = (i ? list[i - 1][0] + h : h + 5 + h) / 2;
    if (corner) for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, Math.round(a * o), Math.round(b * o), y, i ? 2 : 3, Math.max(8, corner + 4 - i * 2), M, gold);
    y += t;
  });
  return y;
}
/** projecting entrance hall facing +z */
function porch(v, y, W, L, hw, h, M, { gilt = false, steps = 5, open = 0, sides = true } = {}) {
  const z1 = W + L, o = open || Math.round(hw * 0.4);
  v.box(-hw - 2, y, W, hw + 1, y + 1, z1 + 2, M.shade);
  v.box(-hw - 1, y + 2, W, hw, y + 3, z1 + 1, M.lite);
  v.box(-hw, y + 4, W, hw - 1, y + h - 3, z1 - 1, M.wall);
  v.box(-hw - 1, y + h - 2, W, hw, y + h - 2, z1, M.lite);
  v.box(-hw - 2, y + h - 1, W, hw + 1, y + h - 1, z1 + 1, M.trim);
  // curved gable roof, one course at a time
  const g = Math.round(hw * 0.8);
  for (let j = 0; j < g; j++) {
    const w = Math.round((hw - 1) * Math.sqrt(1 - ((j + 0.4) / g) ** 2));
    if (w > 0) v.box(-w, y + h + j, W - 4, w - 1, y + h + j, z1 - 2 - (j >> 2), j % 4 === 3 ? M.trim : M.lite);
  }
  for (let z = W + 2; z < z1 - 3; z += 4) v.box(-1, y + h + g, z, 0, y + h + g + 1, z + 1, gilt ? C.goldHi : M.crest);
  for (const s of [-1, 1]) {
    const px = s > 0 ? hw - 3 : -hw;
    v.box(px, y + 4, z1, px + 2, y + h - 3, z1, M.lite);
    v.box(px, y + h - 5, z1, px + 2, y + h - 4, z1 + 1, M.trim);
    miniStupa(v, s * (hw - 1), z1 - 2, y + h, 2, Math.round(h * 0.55), M, gilt);
  }
  // doorway: white frame, dark vault, glowing shrine with a seated Buddha
  const oh = Math.min(h - 6, o * 2 + 5);
  arch(v, 0, y + 4, o + 2, oh + 3, z1, z1 + 1, gilt ? C.gold : M.trim);
  arch(v, 0, y + 4, o + 1, oh + 1, z1, z1 + 1, M.lite);
  arch(v, 0, y + 4, o, oh, z1 - 9, z1 + 1, 0);
  arch(v, 0, y + 4, o, oh, z1 - 10, z1 - 10, C.warm);
  if (o > 3) {
    v.box(-3, y + 4, z1 - 9, 2, y + 5, z1 - 6, C.goldLo);
    v.ell(0, y + 7, z1 - 7.5, 3, 1.4, 1.9, C.buddha);
    v.ell(0, y + 9, z1 - 7.5, 1.9, 2.4, 1.4, C.buddha);
    v.ell(0, y + 12, z1 - 7.5, 1.2, 1.4, 1.2, C.buddha);
  }
  flame(v, 0, y + oh + 5, z1 + 1, hw - 1, Math.round(hw * 1.15), M, { th: 2, panel: M.plaque[1], gilt });
  flame(v, 0, y + h + 2, z1 - 4, hw - 3, Math.round(hw * 1.2), M, { th: 2, panel: M.wall, gilt });
  if (sides && L > 14) {
    const c = W + (L >> 1) + 1;
    sideArch(v, c, y + 4, 4, Math.min(12, h - 8), hw - 2, hw - 1, 0);
    sideArch(v, c, y + 4, 4, Math.min(12, h - 8), hw - 3, hw - 3, C.warmLo);
    for (const a of [-1, 1]) for (let j = 0; j < Math.min(12, h - 8) + 1; j++) for (const s of [hw, -hw - 1]) v.set(s, y + 4 + j, a > 0 ? c + 4 : c - 5, M.trim);
    for (let j = 0; j < 4; j++) for (let a = -5 + j; a < 5 - j; a++) for (const s of [hw, -hw - 1]) v.set(s, y + 4 + Math.min(12, h - 8) + j, c + a, j % 2 ? M.lite : M.trim);
  }
  for (let s = 0; s < steps; s++) v.box(-o - 3, y, z1 + 2 + s, o + 2, y + Math.max(0, 3 - Math.round((s * 4) / steps)), z1 + 2 + s, s % 2 ? M.lite : M.shade);
}
/** age: swaps stones for their weathered twin in soft patches; deep wounds show the core */
function weather(v, M, seed, amt = 0.5, deep = 0) {
  const r = rng(seed);
  const sx = r() * 99;
  for (let y = v.y0; y < v.y1; y++)
    for (let z = v.z0; z < v.z1; z++)
      for (let x = v.x0; x < v.x1; x++) {
        const i = v.idx(x, y, z), c = v.data[i];
        const to = M.old[c];
        if (!to) continue;
        const n = noise2((x + z) / 11 + sx, y / 8 + (x - z) / 17, seed);
        if (n > 1 - amt * 0.55) v.data[i] = to;
        if (deep && noise2((x + z) / 7 + sx, y / 6 + (x - z) / 9, seed + 5) > 1 - deep) v.data[i] = M.deep;
      }
}
/** tears a building down to a ragged skyline and leaves rubble around it */
function ruin(v, h0, rough, seed) {
  for (let z = v.z0; z < v.z1; z++)
    for (let x = v.x0; x < v.x1; x++) {
      const top = h0 + (noise2(x / 9, z / 9, seed) - 0.4) * rough + (noise2(x / 3, z / 3, seed + 3) - 0.5) * 5;
      for (let y = Math.max(v.y0, Math.round(top)); y < v.y1; y++) v.set(x, y, z, 0);
    }
  const r = rng(seed);
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, d = v.x1 * (0.62 + r() * 0.36), s = r() < 0.3 ? 1 : 0;
    const x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    v.box(x, 0, z, x + s + 1, s, z + s, [C.br1, C.br2, C.br3, C.brP][Math.floor(r() * 4)]);
  }
}
/** bell-shaped solid stupa on square terraces */
function stupa(v, { terr, oct, bell, cone, M, gold = 0, stairs = false, corner = 0 }) {
  let y = 0;
  terr.forEach(([h, t], i) => {
    const g = gold > 1;
    v.sq(h, y, y + t - 1, g ? C.gold : M.wall);
    v.sq(h + 1, y, y, g ? C.goldLo : M.shade);
    v.sq(h + 1, y + t - 1, y + t - 1, g ? C.goldHi : M.lite);
    if (t > 5) {
      v.sq(h + 1, y + (t >> 1), y + (t >> 1), g ? C.gold2 : M.trim);
      v.four(() => {
        for (let x = -h + 2; x < h - 3; x += 6) v.box(x, y + (t >> 1) + 1, h, x + 3, y + t - 3, h, g ? C.gold2 : M.plaque[(x >> 1) & 1]);
      });
      parapet(v, h + 1, y + t, g ? { wall: C.gold, crest: C.gold2, lite: C.goldHi } : M);
    }
    if (corner && i < terr.length) {
      const o = Math.round((h + (terr[i + 1] ? terr[i + 1][0] : h - 8)) / 2);
      for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * o, b * o, y + t, i ? 2 : 3, corner - i * 2, M, gold > 0);
    }
    y += t;
  });
  if (stairs) {
    const base = terr[0][0] + 1;
    v.four(() => {
      for (let s = 0; s < y; s++) {
        // follow the pyramid's own slope
        let acc = 0, hw = terr[0][0];
        for (const [h, t] of terr) {
          if (s < acc + t) {
            const next = terr[terr.findIndex((q) => q[0] === h) + 1];
            hw = h + ((next ? next[0] : h - 6) - h) * ((s - acc) / t);
            break;
          }
          acc += t;
        }
        const z = Math.round(hw) + 2;
        v.box(-3, s, Math.max(0, z - 5), 2, s, Math.min(base + 4, z), s % 2 ? M.lite : M.stair || M.shade);
        for (const x of [-5, 3]) v.box(x, s, Math.max(0, z - 5), x + 1, Math.min(y, s + 2), z + 1, M.wall);
      }
    });
  }
  const g = gold ? [C.gold, C.gold2, C.goldHi, C.goldLo] : [M.wall, M.shade, M.lite, M.trim];
  const [or, oh] = oct;
  for (let j = 0; j < oh; j++) {
    const r = or * (1 - (j / oh) * 0.16) + (j % 4 === 3 ? 1 : 0);
    const R = Math.ceil(r);
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5);
        if (Math.max(a, b) <= r && a + b <= r * 1.414) v.set(x, y + j, z, j % 4 === 3 ? g[2] : j % 4 === 0 ? g[3] : g[0]);
      }
  }
  y += oh;
  const [BR, bh] = bell;
  for (let j = 0; j < bh; j++) {
    const t = j / bh;
    let r = t < 0.1 ? BR * 1.06 : BR * (1 - 0.14 * t - 0.42 * Math.pow(Math.max(0, (t - 0.25) / 0.75), 2.1));
    let c = g[0];
    if (t < 0.1) c = g[2];
    else if (Math.abs(t - 0.5) < 0.05) (c = g[2]), (r += 0.7);
    else if (Math.abs(t - 0.41) < 0.03 || Math.abs(t - 0.6) < 0.03) c = g[3];
    v.disc(r, y + j, y + j, c);
  }
  y += bh;
  const r0 = BR * 0.46;
  for (let j = 0; j < cone; j++) {
    const t = j / cone;
    let r, c;
    if (t < 0.5) (r = r0 * (1 - t * 1.1) + (j % 3 === 0 ? 0.9 : 0)), (c = j % 3 === 0 ? g[2] : g[1]);
    else if (t < 0.58) (r = r0 * 0.62), (c = g[2]); // lotus
    else if (t < 0.8) (r = r0 * (0.3 + 0.14 * Math.sin(((t - 0.58) / 0.22) * Math.PI))), (c = gold || cone > 18 ? C.gold : g[0]);
    else if (t < 0.9) (r = r0 * (j % 2 ? 0.5 : 0.28) * (1 - (t - 0.8) * 3)), (c = j % 2 ? C.goldHi : C.gold2); // hti
    else (r = 0.72), (c = C.goldHi);
    v.disc(Math.max(0.72, r), y + j, y + j, c);
  }
  if (gold || cone > 24) v.sq(1, y + cone, y + cone + 1, C.jewel);
  return y + cone;
}

// ---------------------------------------------------------------- Ananda
function anandaVox() {
  const v = new Vox(-114, 0, -114, 114, 172, 114);
  const M = IVORY;
  // a low platform ties the cross together
  v.four(() => {
    v.box(-72, 0, -72, 71, 0, 71, M.shade);
    v.box(-27, 0, 60, 26, 0, 108, M.shade);
  });
  let y = storey(v, 0, 60, 33, M, { bays: [31, 41, 51], small: [31, 41, 51], gilt: true });
  v.four(() => porch(v, 0, 60, 38, 22, 28, M, { gilt: true, steps: 8, open: 7 }));
  // two sloping lean-to roofs, then three tight terraces
  y = terraces(v, y, [[54, 8], [47, 8], [40, 7], [33, 7], [27, 6]], M, { gold: true, corner: 18 });
  // guardian lions sit on the corners of the first roof
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * 59, z = b * 46;
    v.ell(x, 37, z, 2, 3, 2.6, C.white), v.ell(x, 41, z, 2, 2, 2, C.white);
    v.ell(z, 37, x, 2.6, 3, 2, C.white), v.ell(z, 41, x, 2, 2, 2, C.white);
  }
  v.sq(23, y, y + 2, C.white);
  v.sq(24, y + 3, y + 3, C.gold);
  v.sq(22, y + 4, y + 5, C.ivory);
  v.sq(23, y + 6, y + 6, C.goldHi);
  for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * 21, b * 21, y + 4, 3, 24, M, true);
  y += 7;
  v.four(() => {
    flame(v, 0, y, 21, 8, 14, M, { panel: C.red, gilt: true });
    windowBay(v, 0, y, 20, 2, 7, M, true);
  });
  sikhara(v, y, 20, 46, M, true);
  y += 46;
  v.disc(10, y, y + 1, C.goldHi);
  v.disc(8.5, y + 2, y + 2, C.goldLo);
  spire(v, 0, 0, y + 3, 9, 42, true);
  // jewelled hti: five tiers of little umbrellas
  for (let i = 0; i < 5; i++) v.disc(3.4 - i * 0.55, y + 35 + i * 2, y + 35 + i * 2, i % 2 ? C.gold : C.goldHi);
  v.sq(1, y + 45, y + 46, C.jewel);
  weather(v, M, 11, 0.42, 0.055);
  return v;
}

// ---------------------------------------------------------------- five landmarks
function dhammayangyi() {
  const v = new Vox(-64, 0, -64, 64, 104, 64);
  const M = BRICK;
  let y = storey(v, 0, 42, 26, M, { bays: [24, 33], plaques: false });
  v.four(() => porch(v, 0, 42, 13, 15, 22, M, { open: 5, steps: 5 }));
  y = terraces(v, y, [[38, 8], [33, 8], [28, 7], [23, 7], [18, 6], [14, 6]], M, { corner: 9 });
  v.sq(11, y, y + 4, M.wall);
  v.sq(12, y + 5, y + 5, M.lite);
  v.sq(9, y + 6, y + 13, M.shade);
  ruin2(v, y + 7, 12, 5); // the crown was lost centuries ago
  weather(v, M, 21, 0.8, 0.03);
  return v;
}
function ruin2(v, h0, r, seed) {
  for (let z = -r; z < r; z++)
    for (let x = -r; x < r; x++) {
      const top = h0 + (noise2(x / 5, z / 5, seed) - 0.3) * 11;
      for (let y = Math.round(top); y < v.y1; y++) v.set(x, y, z, 0);
    }
}
function shwezigon() {
  const v = new Vox(-56, 0, -56, 56, 128, 56);
  const M = { ...WHITE, stair: C.cream };
  v.sq(52, 0, 1, C.shade);
  v.sq(51, 2, 2, C.white);
  const top = new Vox(-46, 0, -46, 46, 126, 46);
  stupa(top, { terr: [[42, 9], [35, 8], [28, 8]], oct: [23, 8], bell: [19, 27], cone: 46, M: { ...M, wall: C.gold2, lite: C.goldHi, shade: C.goldLo, trim: C.gold, crest: C.gold, plaque: [C.tile, C.goldLo], stair: C.gold2 }, gold: 2, stairs: true, corner: 17 });
  for (let yy = 0; yy < 124; yy++) for (let z = -46; z < 46; z++) for (let x = -46; x < 46; x++) {
    const c = top.get(x, yy, z);
    if (c) v.set(x, yy + 3, z, c);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * 47, b * 47, 3, 4, 30, WHITE, true);
  return v;
}
function thatbyinnyu() {
  const v = new Vox(-52, 0, -52, 52, 152, 52);
  const M = WHITE;
  let y = storey(v, 0, 36, 24, M, { bays: [12, 22, 30], small: [12, 22, 30], wh: 6 });
  v.rot = 3; // main hall looks east, towards Ananda
  porch(v, 0, 36, 10, 13, 20, M, { open: 5, steps: 4 });
  v.rot = 0;
  y = terraces(v, y, [[32, 5], [29, 5]], M, { corner: 9, niche: false });
  y = storey(v, y, 25, 28, M, { bays: [0, 10, 19], small: [10, 19], wh: 8 });
  y = terraces(v, y, [[22, 6], [18, 5], [15, 5]], M, { corner: 10 });
  sikhara(v, y, 12, 26, M, false);
  spire(v, 0, 0, y + 26, 5.4, 27, true);
  weather(v, M, 31, 0.6, 0.09);
  return v;
}
function sulamani() {
  const v = new Vox(-46, 0, -46, 46, 122, 46);
  const M = { ...BRICK, trim: C.brP };
  let y = storey(v, 0, 31, 21, M, { bays: [18, 26], wh: 6 });
  v.four((r) => porch(v, 0, 31, r === 1 ? 10 : 6, 10, 17, M, { open: 4, steps: 4 }));
  y = terraces(v, y, [[28, 5], [25, 5], [22, 5]], M, { corner: 9 });
  y = storey(v, y, 18, 18, M, { bays: [0, 11], wh: 5 });
  y = terraces(v, y, [[16, 4], [14, 4], [12, 4]], M, { corner: 8, niche: false });
  sikhara(v, y, 10, 20, M, false);
  spire(v, 0, 0, y + 20, 4.4, 20, true);
  weather(v, M, 41, 0.6, 0.05);
  return v;
}
function shwesandaw() {
  const v = new Vox(-50, 0, -50, 50, 116, 50);
  const M = { ...PALE, wall: C.br3, lite: C.stucco, stair: C.stuccoD, shade: C.br2, old: { [C.br3]: C.br1, [C.stucco]: C.stuccoD, [C.white]: C.cream } };
  stupa(v, { terr: [[45, 9], [38, 9], [31, 9], [24, 9], [18, 9]], oct: [14, 8], bell: [11.5, 18], cone: 34, M, gold: 0, stairs: true, corner: 0 });
  // the bell keeps its whitewash
  for (let yy = 53; yy < 72; yy++) for (let z = -14; z < 14; z++) for (let x = -14; x < 14; x++) if (v.get(x, yy, z)) v.set(x, yy, z, (yy - 53) % 6 === 0 ? C.shade : C.white);
  weather(v, M, 51, 0.55, 0.05);
  return v;
}

// ---------------------------------------------------------------- the pagoda field
const FAMILY = {
  // --- medium temples and stupas
  m0: [13, () => {
    const v = new Vox(-27, 0, -27, 27, 72, 27), M = BRICK;
    let y = storey(v, 0, 14, 17, M, { bays: [7], plaques: false, wh: 5 });
    v.rot = 1, porch(v, 0, 14, 8, 7, 14, M, { open: 3, steps: 3 }), (v.rot = 0);
    y = terraces(v, y, [[12, 4], [10, 4], [8, 3]], M, { corner: 7, niche: false });
    sikhara(v, y, 7, 18, M, false);
    spire(v, 0, 0, y + 18, 3.4, 16, false, M);
    return weather(v, M, 61, 0.7, 0.06), v;
  }],
  m1: [14, () => {
    const v = new Vox(-29, 0, -29, 29, 68, 29), M = PALE;
    let y = storey(v, 0, 17, 18, M, { bays: [10], wh: 6 });
    v.four(() => porch(v, 0, 17, 5, 7, 14, M, { open: 3, steps: 3 }));
    y = terraces(v, y, [[14, 5], [11, 5], [8, 4]], M, { corner: 8, niche: false });
    spire(v, 0, 0, y, 8, 34, false, M);
    return weather(v, M, 62, 0.6, 0.1), v;
  }],
  m2: [13, () => {
    const v = new Vox(-26, 0, -26, 26, 78, 26), M = WHITE;
    let y = storey(v, 0, 14, 16, M, { bays: [0, 8], wh: 5 });
    y = terraces(v, y, [[12, 4]], M, { corner: 8, niche: false });
    y = storey(v, y, 9, 15, M, { bays: [0], plaques: false, wh: 5 });
    sikhara(v, y, 7, 15, M, false);
    spire(v, 0, 0, y + 15, 3.4, 20, true);
    return weather(v, M, 63, 0.7, 0.16), v;
  }],
  m3: [13, () => {
    const v = new Vox(-26, 0, -26, 26, 76, 26), M = { ...BRICK, stair: C.brL };
    stupa(v, { terr: [[22, 7], [18, 6], [14, 6]], oct: [11, 5], bell: [9, 15], cone: 26, M, stairs: true, corner: 9 });
    return weather(v, M, 64, 0.7, 0.05), v;
  }],
  m4: [12, () => {
    const v = new Vox(-24, 0, -24, 24, 76, 24), M = { ...WHITE, stair: C.shade };
    stupa(v, { terr: [[19, 5], [15, 5]], oct: [12, 6], bell: [10, 17], cone: 30, M, gold: 1, corner: 10 });
    return weather(v, M, 65, 0.4, 0.05), v;
  }],
  // --- small stupas
  s0: [6, () => {
    const v = new Vox(-12, 0, -12, 12, 34, 12), M = BRICK;
    stupa(v, { terr: [[9, 3], [7, 3]], oct: [5.5, 3], bell: [4.6, 8], cone: 12, M });
    return weather(v, M, 71, 0.8, 0.06), v;
  }],
  s1: [5, () => {
    const v = new Vox(-10, 0, -10, 10, 36, 10), M = WHITE;
    stupa(v, { terr: [[7, 4]], oct: [5.5, 3], bell: [4.6, 9], cone: 14, M });
    return weather(v, M, 72, 0.7, 0.2), v;
  }],
  s2: [5, () => {
    // bulbous Pyu-style stupa
    const v = new Vox(-10, 0, -10, 10, 30, 10), M = PALE;
    v.sq(8, 0, 2, M.shade);
    v.sq(6, 3, 4, M.wall);
    v.ell(0, 11, 0, 5.6, 8.4, 5.6, (x, y) => (y === 11 ? M.trim : y % 5 === 0 ? M.lite : M.wall));
    for (let j = 0; j < 9; j++) v.disc(Math.max(0.72, 2.6 - j * 0.26 + (j % 2) * 0.5), 18 + j, 18 + j, j % 2 ? M.lite : M.trim);
    return weather(v, M, 73, 0.7, 0.12), v;
  }],
  s3: [6, () => {
    const v = new Vox(-13, 0, -13, 13, 40, 15), M = BRICK;
    const y = storey(v, 0, 7, 12, M, { plaques: false });
    v.four((r) => {
      arch(v, 0, 5, 2, 5, 5, 8, r ? C.dark : 0);
      arch(v, 0, 5, 2, 5, 4, 4, C.warmLo);
      flame(v, 0, 10, 8, 4, 5, M, { th: 1 });
    });
    v.sq(6, y, y + 2, M.wall), v.sq(7, y + 3, y + 3, M.lite);
    sikhara(v, y + 4, 5, 12, M, false);
    spire(v, 0, 0, y + 16, 2.4, 11, false, M);
    return weather(v, M, 74, 0.7, 0.06), v;
  }],
  s4: [5, () => {
    const v = new Vox(-10, 0, -10, 10, 36, 10), M = WHITE;
    stupa(v, { terr: [[7, 3], [6, 2]], oct: [5, 2], bell: [4.4, 8], cone: 15, M, gold: 1 });
    return v;
  }],
  s5: [5, () => {
    // clustered brick drum with ringed cone
    const v = new Vox(-11, 0, -11, 11, 38, 11), M = { ...BRICK, wall: C.br3 };
    v.sq(9, 0, 1, M.shade), v.sq(8, 2, 5, M.wall), v.sq(9, 6, 6, M.trim);
    for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * 7, b * 7, 7, 1, 8, M, false);
    v.disc(6, 7, 9, M.lite), v.disc(5.4, 10, 17, M.wall), v.disc(5.9, 13, 13, M.trim);
    spire(v, 0, 0, 18, 4.6, 18, false, M);
    return weather(v, M, 75, 0.7, 0.05), v;
  }],
  // --- ruins
  r0: [8, () => {
    const v = new Vox(-22, 0, -22, 22, 50, 22), M = BRICK;
    storey(v, 0, 12, 18, M, { bays: [6], plaques: false, wh: 5 });
    v.sq(9, 5, 40, 0);
    ruin(v, 12, 24, 3);
    return weather(v, M, 81, 0.9, 0.12), v;
  }],
  r1: [7, () => {
    const v = new Vox(-18, 0, -18, 18, 44, 18), M = PALE;
    stupa(v, { terr: [[12, 4], [9, 4]], oct: [7, 3], bell: [6, 11], cone: 12, M });
    ruin(v, 17, 16, 8);
    return weather(v, M, 82, 0.9, 0.2), v;
  }],
  r2: [8, () => {
    const v = new Vox(-22, 0, -16, 22, 30, 16), M = BRICK;
    for (let x = -18; x < 18; x++) for (let y = 0; y < 18 * noise2(x / 5, 1, 4) + 3; y++) v.box(x, y, -10, x, y, -8, y % 6 === 5 ? M.lite : M.wall), x < -14 && v.box(x, y, -10, x, y, 8, M.wall);
    arch(v, 2, 0, 3, 9, -10, -8, 0);
    ruin(v, 12, 22, 6);
    return weather(v, M, 83, 0.9, 0.1), v;
  }],
};

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export function instanced(scene, geo, mat, list, { cast = true, receive = true, name = '' } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.r || 0);
    const s = o.s || 1;
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(s, o.sy || s, s)));
    if (o.c) m.setColorAt(i, o.c.isColor ? o.c : new THREE.Color(o.c));
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.name = name;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}
/** keep detail only where the camera can see it: cells of instances with two geometries */
export function lodCells(scene, hi, lo, matHi, matLo, list, lod, name, size = 80) {
  const cells = new Map();
  for (const t of list) {
    const k = `${Math.floor(t.x / size)},${Math.floor(t.z / size)}`;
    cells.has(k) ? cells.get(k).push(t) : cells.set(k, [t]);
  }
  for (const l of cells.values()) {
    const a = instanced(scene, hi, matHi, l, { name }), b = instanced(scene, lo, matLo, l, { name });
    a.visible = false;
    lod.push({ hi: a, lo: b, c: a.boundingSphere.center.clone(), r: a.boundingSphere.radius });
  }
}

function wallSegment() {
  const v = new Vox(-6, 0, -2, 6, 10, 2), M = IVORY;
  v.box(-6, 0, -2, 5, 1, 1, M.shade);
  v.box(-6, 2, -1, 5, 5, 0, M.wall);
  v.box(-6, 6, -2, 5, 6, 1, M.lite);
  for (let x = -6; x < 6; x += 4) v.box(x, 7, -1, x + 2, 7, 0, M.lite), v.box(x + 1, 8, -1, x + 1, 8, 0, M.trim);
  v.box(-4, 3, 1, 2, 4, 1, M.plaque[1]), v.box(-4, 3, -2, 2, 4, -2, M.plaque[1]);
  return meshVox(v, 0.5, { bottom: false });
}
function gatehouse() {
  const v = new Vox(-17, 0, -10, 17, 46, 10), M = IVORY;
  for (const s of [-1, 1]) {
    const x = s > 0 ? 7 : -13;
    v.box(x - 1, 0, -7, x + 6, 2, 6, M.shade);
    v.box(x, 3, -6, x + 5, 17, 5, M.wall);
    v.box(x - 1, 18, -7, x + 6, 18, 6, M.lite);
    miniStupa(v, s * 11 - (s < 0 ? 0 : 1), 0, 22, 3, 18, M, true);
  }
  v.box(-14, 15, -6, 13, 20, 5, M.wall);
  arch(v, 0, 0, 7, 17, -6, 5, 0);
  v.box(-15, 21, -7, 14, 21, 6, C.bronze);
  for (const z of [6, -7]) flame(v, 0, 17, z + (z > 0 ? 0 : 1), 9, 12, M, { panel: M.plaque[1], gilt: true });
  v.sq(6, 22, 24, M.lite), v.sq(7, 25, 25, C.gold), v.sq(4, 26, 28, M.wall);
  spire(v, 0, 0, 29, 3.6, 16, true);
  return meshVox(v, 0.5, { bottom: false });
}
function lampPost() {
  const v = new Vox(-4, 0, -4, 4, 30, 4);
  v.sq(3, 0, 1, C.shade), v.sq(2, 2, 3, C.ivory), v.sq(1, 4, 18, C.bronzeD), v.sq(2, 12, 12, C.gold);
  v.sq(3, 19, 19, C.bronze), v.sq(2, 20, 23, C.lamp);
  for (const a of [-3, 2]) for (const b of [-3, 2]) v.box(a, 20, b, a, 23, b, C.bronzeD);
  v.sq(4, 24, 24, C.bronze), v.sq(3, 25, 25, C.gold), v.sq(2, 26, 26, C.bronze), v.sq(1, 27, 29, C.goldHi);
  return meshVox(v, 0.22, { bottom: false });
}

// ---------------------------------------------------------------- build
export function buildTemples(scene) {
  const stone = voxMat(0.5, ['BRICK', 'FLOOD']);
  const lights = [], lod = [], spots = [], lamps = [];
  const warm = [1.0, 0.58, 0.22];
  const place = (vox, x, z, y, name) => {
    const m = new THREE.Mesh(meshVox(vox, 0.5, { bottom: false }), stone);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.name = name;
    scene.add(m);
    return m;
  };
  const ananda = place(anandaVox(), 0, 0, ANANDA.h, 'Ananda Temple');
  solidBox(-33, -33, 33, 33);
  solidBox(-13, -54, 13, 54);
  solidBox(-54, -13, 54, 13);
  const make = { dhamma: dhammayangyi, sula: sulamani, that: thatbyinnyu, sanda: shwesandaw, zigon: shwezigon };
  const en = { dhamma: 'Dhammayangyi', sula: 'Sulamani', that: 'Thatbyinnyu', sanda: 'Shwesandaw', zigon: 'Shwezigon' };
  for (const k in make) {
    const l = LM[k];
    place(make[k](), l.x, l.z, l.h, en[k]);
    solidBox(l.x - l.r + 4, l.z - l.r + 4, l.x + l.r - 4, l.z + l.r - 4);
    lights.push([l.x, l.z, l.r + 8, 0.42, ...warm]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) lamps.push({ x: l.x + a * (l.r - 1), z: l.z + b * (l.r - 1), y: l.h });
  }

  // enclosure, gates and the courtyard stupas
  const W = ANANDA.wall - 1.5, seg = [], gates = [];
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2, rot = (x, z) => ({ x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a) });
    for (let x = -W + 3; x <= W - 2; x += 5.95) if (Math.abs(x) > 8.5) seg.push({ ...rot(x, W), y: ANANDA.h, r: a });
    gates.push({ ...rot(0, W), y: ANANDA.h, r: a });
    for (const x of [-9.5, 9.5]) for (const z of [57.5, 66]) lamps.push({ ...rot(x, z), y: ANANDA.h });
    for (const x of [-17, 17]) lamps.push({ ...rot(x, 47), y: ANANDA.h });
    solidBox(...(() => { const p = rot(-W, W), q = rot(-7, W); return [Math.min(p.x, q.x) - 1, Math.min(p.z, q.z) - 1, Math.max(p.x, q.x) + 1, Math.max(p.z, q.z) + 1]; })());
    solidBox(...(() => { const p = rot(W, W), q = rot(7, W); return [Math.min(p.x, q.x) - 1, Math.min(p.z, q.z) - 1, Math.max(p.x, q.x) + 1, Math.max(p.z, q.z) + 1]; })());
    lights.push([rot(0, 56).x, rot(0, 56).z, 22, 0.75, ...warm], [rot(-30, 42).x, rot(-30, 42).z, 20, 0.34, ...warm], [rot(30, 42).x, rot(30, 42).z, 20, 0.34, ...warm]);
  }
  instanced(scene, wallSegment(), stone, seg, { name: 'enclosure wall' });
  instanced(scene, gatehouse(), stone, gates, { name: 'gatehouse' });
  const yard = new Vox(-13, 0, -13, 13, 60, 13);
  {
    v4(yard);
    weather(yard, IVORY, 91, 0.4, 0.04);
  }
  const yl = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    yl.push({ x: a * 49, z: b * 49, y: ANANDA.h, s: 1 });
    for (const [x, z, s] of [[49, 33, 0.62], [33, 49, 0.62], [40, 43, 0.4], [43, 40, 0.4]]) yl.push({ x: a * x, z: b * z, y: ANANDA.h, s });
  }
  for (const o of yl) solidBox(o.x - 5 * o.s, o.z - 5 * o.s, o.x + 5 * o.s, o.z + 5 * o.s);
  instanced(scene, meshVox(yard, 0.5, { bottom: false }), stone, yl, { name: 'courtyard stupas' });
  // hilltop stupa over the river
  const hv = new Vox(-12, 0, -12, 12, 48, 12);
  stupa(hv, { terr: [[10, 3], [8, 3]], oct: [6.5, 3], bell: [5.4, 11], cone: 20, M: WHITE, gold: 1, corner: 0 });
  place(hv, HILL.x, HILL.z, HILL.h, 'hilltop stupa');
  lights.push([HILL.x, HILL.z, 12, 0.6, ...warm]);

  // the plain: rejection sampling keeps natural, uneven gaps
  const r = rng(1044);
  const lists = Object.fromEntries(Object.keys(FAMILY).map((k) => [k, []]));
  const tint = (amt) => {
    const l = 1 - amt / 2 + r() * amt, w = (r() - 0.5) * 0.12;
    return new THREE.Color(l * (1 + w), l, l * (1 - w * 1.4));
  };
  const free = (x, z, rad) => {
    if (Math.abs(x) > HALF - rad - 1 || Math.abs(z) > HALF - rad - 1) return false;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      for (const k of [0.5, 1]) if (isOcc(x + Math.cos(a) * rad * k, z + Math.sin(a) * rad * k)) return false;
    }
    return !isOcc(x, z) && riverDist(x, z) > rad + 4;
  };
  const count = { medium: 0, small: 0, ruin: 0 };
  const scatter = (kind, n, keys, gap, size) => {
    for (let tries = 0; count[kind] < n && tries < 9000; tries++) {
      const x = (r() - 0.5) * 2 * (HALF - 4), z = (r() - 0.5) * 2 * (HALF - 4);
      const k = keys[Math.floor(r() * keys.length)];
      const s = size[0] + r() * (size[1] - size[0]);
      const rad = FAMILY[k][0] * s;
      if (!free(x, z, rad + gap * r())) continue;
      const y = Math.min(terrainY(x, z), terrainY(x + rad * 0.6, z), terrainY(x - rad * 0.6, z), terrainY(x, z + rad * 0.6), terrainY(x, z - rad * 0.6));
      const hi = Math.max(terrainY(x + rad * 0.6, z), terrainY(x - rad * 0.6, z), terrainY(x, z + rad * 0.6), terrainY(x, z - rad * 0.6));
      if (hi - y > (kind === 'medium' ? 2 : 3)) continue;
      // most temples keep to the cardinal points, small ones have settled a little
      const turn = Math.floor(r() * 4) * (Math.PI / 2) + (kind === 'medium' ? 0 : (r() - 0.5) * (kind === 'ruin' ? 0.8 : 0.14));
      lists[k].push({ x, z, y: y - 0.02, r: turn, s, sy: s * (0.9 + r() * 0.24), c: tint(0.3) });
      block(x, z, rad + 0.5);
      solidBox(x - rad * 0.62, z - rad * 0.62, x + rad * 0.62, z + rad * 0.62);
      if (kind === 'medium') lights.push([x, z, rad + 6, 0.34, ...warm]), lamps.push({ x: x + rad, z: z + rad, y: terrainY(x + rad, z + rad) });
      else if (kind === 'small' && r() < 0.55) lights.push([x, z, 8, 0.26, ...warm]);
      spots.push({ x, y, z, r: rad * 0.8, h: (kind === 'medium' ? 34 : 17) * s, kind });
      count[kind]++;
    }
  };
  // guarantee one of each medium type, then fill
  for (const k of ['m0', 'm1', 'm2', 'm3', 'm4']) {
    const n = count.medium + 1;
    scatter('medium', n, [k], 3, [0.86, 1]);
  }
  scatter('medium', 15, ['m0', 'm0', 'm1', 'm2', 'm3', 'm3', 'm4'], 3, [0.72, 1.02]);
  scatter('ruin', 14, ['r0', 'r1', 'r2'], 2, [0.6, 0.95]);
  scatter('small', 78, ['s0', 's0', 's0', 's1', 's2', 's3', 's3', 's4', 's5', 's5'], 2.2, [0.72, 1.35]);
  const coarse = voxMat(1, ['BRICK', 'FLOOD']);
  for (const k in lists) {
    if (!lists[k].length) continue;
    const v = FAMILY[k][1]();
    lodCells(scene, meshVox(v, 0.5, { bottom: false }), meshVox(halve(v), 1, { bottom: false }), stone, coarse, lists[k], lod, `pagoda ${k}`, 110);
  }
  for (const l of lamps) l.s = 0.9, lights.push([l.x, l.z, 12, 0.7, ...warm]), block(l.x, l.z, 1);
  instanced(scene, lampPost(), voxMat(0.22), lamps, { name: 'lamps' });

  const censers = [[0, 59], [59, 0], [0, -59], [-59, 0]].map(([x, z]) => [x * 0.96 + (z ? 5 : 0), ANANDA.h + 1.2, z * 0.96 + (x ? 5 : 0)]);
  return { ananda, stone, coarse, lights, lod, spots, censers, count };
}
/** ivory-and-gold votive stupa of the Ananda courtyard */
function v4(v) {
  const M = IVORY;
  v.sq(10, 0, 1, M.shade), v.sq(9, 2, 4, M.lite), v.sq(9, 5, 5, C.bronze), v.sq(7, 6, 15, M.wall);
  v.four(() => {
    arch(v, 0, 6, 3, 8, 6, 7, C.gold);
    arch(v, 0, 6, 2, 7, 6, 7, 0);
    arch(v, 0, 6, 2, 7, 5, 5, C.warm);
    flame(v, 0, 14, 8, 5, 6, M, { th: 1, gilt: true });
  });
  v.sq(8, 16, 16, M.lite), v.sq(9, 17, 17, C.gold), v.sq(7, 18, 19, M.lite);
  for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * 7, b * 7, 18, 1, 10, M, true);
  spire(v, 0, 0, 20, 6, 36, true);
}
