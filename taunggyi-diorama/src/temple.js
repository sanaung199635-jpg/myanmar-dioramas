// Sulamuni Lawka Chantha pagoda: ivory cruciform temple in the Ananda tradition,
// receding terraces, ribbed golden tower, twelve satellite stupas, gate, stairway
// and chinthe. Everything is sculpted in a 0.5-unit voxel grid.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW } from './voxel.js';
import { TEMPLE, STAIR, SHRINE, stairY } from './terrain.js';

const C = {
  ivory: pal('#f7f0e1'),
  white: pal('#fffaf0'),
  shade: pal('#e2d6c0'),
  cream: pal('#efe3ca'),
  marbleA: pal('#f2eadc'),
  marbleB: pal('#dccfb9'),
  red: pal('#a83a2c'),
  maroon: pal('#79281f'),
  dark: pal('#3a2417'),
  black: pal('#221a18'),
  gold: pal('#f4b63a', { m: 0.86 }),
  gold2: pal('#e09c28', { m: 0.86 }),
  goldHi: pal('#ffd463', { m: 0.86 }),
  goldLo: pal('#b87820', { m: 0.8 }),
  warm: pal('#ffb65c', { e: 0.9, g: GLOW.TEMPLE }),
  warmLo: pal('#d98a3e', { e: 0.45, g: GLOW.TEMPLE }),
  buddha: pal('#ffcf5a', { m: 0.6, e: 0.35, g: GLOW.TEMPLE }),
  jewel: pal('#eaffff', { e: 1, g: GLOW.FLAME, s: 0 }),
  lamp: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
  green: pal('#3f7d55'),
  lotus: pal('#e88aa5'),
};

// ---------------------------------------------------------------- ornament helpers (draw facing +z, honour v.rot)
const sym = (v, cx, x, y, z, c) => {
  v.set(cx + x, y, z, c);
  v.set(cx - 1 - x, y, z, c);
};
/** flame-shaped pediment: gilt border with upswept crockets around a carved panel */
function flame(v, cx, y0, z, hw, h, th = 2, panel = C.maroon) {
  for (let j = 0; j <= h; j++) {
    const t = j / h;
    const w = Math.max(1, Math.round(hw * Math.pow(1 - t, 0.72) + Math.sin(t * Math.PI * 2) * hw * 0.07));
    for (let x = 0; x < w; x++) {
      const border = x >= w - th || j < 1;
      if (border) {
        sym(v, cx, x, y0 + j, z, x === w - 1 ? C.goldHi : C.gold);
        sym(v, cx, x, y0 + j, z - 1, C.gold2);
      } else if (panel) {
        const carve = (x + j * 2) % 5 === 0 || x === 0;
        sym(v, cx, x, y0 + j, z - 1, carve ? C.gold2 : panel);
      }
    }
    if (j % 3 === 1 && j < h - 2) {
      sym(v, cx, w, y0 + j, z, C.goldHi);
      sym(v, cx, w, y0 + j + 1, z, C.goldHi);
      if (hw > 9) sym(v, cx, w + 1, y0 + j + 1, z, C.gold), sym(v, cx, w + 1, y0 + j + 2, z, C.goldHi);
    }
  }
  const f = Math.max(2, Math.round(h * 0.28));
  for (let j = 1; j <= f; j++) sym(v, cx, 0, y0 + h + j, z, C.goldHi);
}
/** pointed arch opening filled with c (0 carves) */
function arch(v, cx, y0, hw, h, z0, z1, c) {
  for (let j = 0; j < h; j++) {
    const k = h - hw * 1.25;
    const t = j < k ? 0 : (j - k) / (h - k);
    const w = Math.round(hw * Math.sqrt(Math.max(0, 1 - t * t)));
    for (let x = 0; x < w; x++) for (let z = z0; z <= z1; z++) sym(v, cx, x, y0 + j, z, c);
  }
}
/** framed glowing window with a small flame on top */
function windowBay(v, cx, y0, z, hw, h) {
  arch(v, cx, y0 - 1, hw + 1, h + 2, z, z, C.gold);
  arch(v, cx, y0, hw, h, z, z, 0);
  arch(v, cx, y0, hw, h, z - 1, z - 1, C.warm);
  for (let j = 0; j < h - 2; j++) sym(v, cx, 0, y0 + j, z - 1, C.goldLo);
  for (let x = 0; x < hw; x++) sym(v, cx, x, y0 + Math.floor(h / 2) - 1, z - 1, C.goldLo);
  sym(v, cx, hw + 1, y0 - 1, z, C.gold2);
  flame(v, cx, y0 + h + 1, z, hw + 2, Math.round(h * 0.7), 2);
}
/** gilded bell-and-cone spire, round in plan */
function spire(v, cx, cz, y, R, Ht) {
  for (let j = 0; j < Ht; j++) {
    const t = j / Ht;
    let r, c = j % 3 === 2 ? C.gold2 : C.gold;
    if (t < 0.07) r = 1.12;
    else if (t < 0.13) (r = 0.96), (c = C.goldLo);
    else if (t < 0.4) r = 0.96 - 0.42 * Math.pow((t - 0.13) / 0.27, 1.6);
    else if (t < 0.45) (r = 0.66), (c = C.goldHi);
    else if (t < 0.74) (r = 0.5 - 0.3 * ((t - 0.45) / 0.29) + (j % 2 ? 0.07 : 0)), (c = j % 2 ? C.goldHi : C.gold2);
    else if (t < 0.86) r = 0.17 + 0.12 * Math.sin(((t - 0.74) / 0.12) * Math.PI);
    else if (t < 0.9) (r = 0.36), (c = C.goldHi);
    else if (t < 0.93) r = 0.1;
    else if (t < 0.96) r = 0.24;
    else r = 0.05;
    v.disc(Math.max(0.72, r * R), y + j, y + j, c, cx, cz);
  }
  v.disc(0.72, y + Ht, y + Ht, C.goldHi, cx, cz);
}
function miniStupa(v, cx, cz, y, w, Ht) {
  const b = Math.round(Ht * 0.36);
  v.sq(w, y, y + 1, C.shade, cx, cz);
  v.sq(w - 1, y + 2, y + b, C.white, cx, cz);
  v.sq(w, y + b + 1, y + b + 1, C.gold, cx, cz);
  spire(v, cx, cz, y + b + 2, w - 0.6, Ht - b - 2);
}
/** one of the twelve free-standing stupas */
function satellite(v, cx, cz, y, big) {
  v.sq(9, y, y + 1, C.shade, cx, cz);
  v.sq(8, y + 2, y + 4, C.white, cx, cz);
  v.sq(8, y + 5, y + 5, C.gold, cx, cz);
  v.sq(6, y + 6, y + 15, C.ivory, cx, cz);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const px = cx + (a > 0 ? 5 : -7), pz = cz + (b > 0 ? 5 : -7);
      v.box(px, y + 6, pz, px + 1, y + 14, pz + 1, C.white);
      v.box(px, y + 14, pz, px + 1, y + 14, pz + 1, C.gold);
      spire(v, cx + a * 7, cz + b * 7, y + 18, 1.6, 9);
    }
  // glowing niches on the four faces
  for (let s = 0; s < 4; s++) {
    const put = (a, h, d, c) => {
      const q = s === 0 ? [a, d] : s === 1 ? [a, -d - 1] : s === 2 ? [d, a] : [-d - 1, a];
      v.set(cx + q[0], h, cz + q[1], c);
    };
    for (let h = 0; h < 8; h++)
      for (let a = -3; a < 3; a++) {
        const e = a === -3 || a === 2;
        if (h > 5 && e) continue;
        put(a, y + 6 + h, 6, e || h > 5 ? C.gold : 0);
        if (!e && h <= 5) put(a, y + 6 + h, 5, h < 4 && Math.abs(a + 0.5) < 1.2 ? C.buddha : C.warm);
      }
    for (let h = 0; h < 5; h++) for (let a = -(3 - (h >> 1)); a < 3 - (h >> 1); a++) put(a, y + 14 + h, 7, h % 2 ? C.goldHi : C.gold);
  }
  v.sq(7, y + 16, y + 16, C.gold, cx, cz);
  v.sq(8, y + 17, y + 17, C.white, cx, cz);
  v.sq(6, y + 18, y + 19, C.white, cx, cz);
  v.sq(6, y + 20, y + 20, C.gold, cx, cz);
  spire(v, cx, cz, y + 21, 5.6, big ? 40 : 32);
}

// ---------------------------------------------------------------- temple
function templeVox() {
  const v = new Vox(-102, 0, -102, 102, 192, 102);
  // --- platform
  v.sq(101, 0, 1, C.shade);
  v.sq(99, 2, 5, C.ivory);
  v.four(() => {
    for (let x = -96; x < 96; x += 12) {
      v.box(x, 3, 99, x + 9, 4, 99, C.white);
      v.box(x + 10, 2, 99, x + 11, 5, 99, C.shade);
    }
  });
  v.sq(100, 6, 6, C.gold2);
  for (let z = -100; z < 100; z++)
    for (let x = -100; x < 100; x++) {
      const m = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
      let c = ((x + 200) >> 2) + ((z + 200) >> 2) & 1 ? C.marbleA : C.marbleB;
      if (m > 64 && m < 66) c = C.red;
      else if (m > 66 && m < 67) c = C.gold2;
      else if (m > 93) c = C.cream;
      if (Math.abs(x + 0.5) < 9 && z > 60) c = Math.abs(x + 0.5) > 7 ? C.gold2 : C.red; // carpet to the shrine
      v.set(x, 7, z, c);
    }
  // balustrade with an opening for the stairway (front, +z)
  v.four((r) => {
    for (let x = -99; x < 99; x++) {
      if (r === 0 && x >= -17 && x < 17) continue;
      const p = (x + 99) % 9;
      if (p < 2) {
        v.box(x, 8, 97, x, 13, 98, C.white);
        v.box(x, 14, 97, x, 14, 98, C.gold);
      } else {
        v.set(x, 8, 97, C.ivory);
        v.set(x, 12, 97, C.white);
        v.set(x, 11, 97, p % 2 ? C.gold2 : C.white);
        if (p % 2) v.box(x, 9, 97, x, 10, 97, C.ivory);
      }
    }
  });
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) v.box(a > 0 ? 95 : -99, 8, b > 0 ? 95 : -99, a > 0 ? 98 : -96, 15, b > 0 ? 98 : -96, C.white), spire(v, a * 97, b * 97, 16, 2, 10);

  // --- main body
  v.sq(50, 8, 9, C.shade);
  v.sq(49, 10, 11, C.white);
  v.sq(49, 12, 12, C.gold2);
  v.sq(47, 13, 13, C.white);
  v.sq(45, 14, 36, C.ivory);
  v.sq(46, 35, 36, C.white);
  v.sq(48, 37, 37, C.gold);
  v.sq(49, 38, 39, C.white);
  v.sq(50, 40, 40, C.gold2);
  v.edge(50, 41, 43, (i, y) => {
    const p = (i + 50) % 5;
    return y < 43 ? (p < 3 ? C.white : 0) : p === 1 ? C.gold : 0;
  });
  v.four(() => {
    for (const s of [-1, 1])
      for (const x of [24, 34, 43]) {
        const px = s > 0 ? x : -x - 3;
        v.box(px, 14, 45, px + 2, 34, 46, C.white);
        v.box(px, 14, 46, px + 2, 15, 47, C.shade);
        v.box(px, 33, 45, px + 2, 34, 47, C.gold);
      }
    windowBay(v, 31, 17, 45, 3, 11);
    windowBay(v, -31, 17, 45, 3, 11);
    windowBay(v, 40, 17, 45, 2, 9);
    windowBay(v, -40, 17, 45, 2, 9);
    // frieze of little gilt lozenges under the cornice
    for (let x = -44; x < 44; x += 4) v.box(x, 35, 46, x + 1, 35, 46, C.gold);
  });

  // --- four porches with stepped gables and flame pediments
  v.four(() => {
    v.box(-20, 8, 45, 19, 9, 66, C.shade);
    v.box(-19, 10, 45, 18, 10, 65, C.white);
    v.box(-17, 11, 45, 16, 31, 62, C.ivory);
    v.box(-18, 32, 45, 17, 32, 63, C.gold);
    v.box(-19, 33, 45, 18, 34, 64, C.white);
    v.box(-20, 35, 45, 19, 35, 65, C.gold2);
    for (let j = 0; j < 14; j++) {
      const w = Math.round(17 * Math.pow(1 - j / 14, 0.8));
      if (w < 1) break;
      v.box(-w, 36 + j, 45, w - 1, 36 + j, 61 - (j >> 2), j % 4 === 3 ? C.gold2 : C.white);
    }
    for (let z = 46; z < 60; z += 4) v.box(-1, 50, z, 0, 52 - ((z >> 2) & 1), z + 1, C.goldHi);
    // second gable stacked behind the first
    for (let j = 0; j < 16; j++) {
      const w = Math.round(13 * Math.pow(1 - j / 16, 0.8));
      if (w > 0) v.box(-w, 44 + j, 40, w - 1, 44 + j, 52, j % 4 === 3 ? C.gold2 : C.white);
    }
    flame(v, 0, 45, 53, 14, 19, 2);
    // corner columns
    for (const s of [-1, 1]) {
      const px = s > 0 ? 14 : -17;
      v.box(px, 11, 62, px + 2, 30, 63, C.white);
      v.box(px, 29, 62, px + 2, 31, 64, C.gold);
      v.box(px, 11, 62, px + 2, 12, 64, C.gold2);
      spire(v, s * 17, 62, 36, 2.6, 15);
    }
    // the white arched entrance
    arch(v, 0, 11, 10, 20, 62, 63, C.gold);
    arch(v, 0, 11, 9, 18, 62, 63, C.white);
    arch(v, 0, 11, 7, 16, 52, 63, 0);
    arch(v, 0, 11, 7, 16, 51, 51, C.warm);
    v.box(-7, 10, 52, 6, 10, 66, C.red);
    flame(v, 0, 31, 64, 18, 20, 2);
    flame(v, 0, 31, 65, 10, 9, 1, 0);
    // seated golden Buddha inside
    v.box(-5, 11, 52, 4, 12, 56, C.goldLo);
    v.ell(0, 14, 54, 4.6, 1.8, 2.4, C.buddha);
    v.ell(0, 17, 54, 2.7, 3.6, 1.8, C.buddha);
    v.ell(0, 21.4, 54, 1.7, 1.9, 1.7, C.buddha);
    v.box(-1, 23, 53, 0, 24, 53, C.goldHi);
    // side windows of the porch
  });
  v.four(() => {
    for (const s of [0, 1]) {
      for (let j = 0; j < 9; j++)
        for (let a = 0; a < 4; a++) {
          if (j > 6 && (a === 0 || a === 3)) continue;
          v.set(s ? 16 : -17, 16 + j, 53 + a, C.warmLo);
        }
      for (let j = -1; j < 11; j++) for (const a of [-1, 4]) v.set(s ? 17 : -18, 16 + j, 53 + a, C.gold);
      for (let a = -1; a < 5; a++) v.set(s ? 17 : -18, 26, 53 + a, C.goldHi), v.set(s ? 17 : -18, 15, 53 + a, C.gold);
    }
  });

  // --- receding terraces
  let y = 41;
  const tiers = [[41, 8], [36, 7], [31, 6], [26, 6], [22, 5]];
  tiers.forEach(([h, t], i) => {
    v.sq(h, y, y + t - 1, i % 2 ? C.white : C.ivory);
    v.sq(h + 1, y + t - 3, y + t - 3, C.shade);
    v.sq(h + 1, y + t - 2, y + t - 2, C.white);
    v.sq(h + 1, y + t - 1, y + t - 1, i % 2 ? C.gold : C.white);
    v.edge(h + 1, y + t, y + t + 1, (k, yy) => ((k + h + 1) % 4 < 2 ? (yy === y + t || (k + h + 1) % 8 < 4 ? C.white : C.gold) : 0));
    v.four(() => {
      for (let x = -h + 3; x < h - 3; x += 6) v.box(x, y + 1, h, x + 2, y + t - 5, h, C.shade);
    });
    y += t;
  });
  // terrace corner stupas and mid-face dormers stand on the ledges
  let ly = 41;
  const ledges = [[46, 22], [38, 20], [33, 18], [28, 16]];
  ledges.forEach(([o, ht], i) => {
    if (i) ly += tiers[i - 1][1];
    for (const a of [-1, 1]) for (const b of [-1, 1]) miniStupa(v, a * o, b * o, ly, i === 0 ? 4 : 3, ht + 6);
    v.four(() => {
      const z = [49, 41, 36, 31][i];
      if (i > 0) {
        const w = 6 - i;
        v.box(-w - 1, ly, z - 6, w, ly + 8, z - 1, C.white);
        arch(v, 0, ly + 1, w - 1, 7, z - 2, z - 1, 0);
        arch(v, 0, ly + 1, w - 1, 7, z - 3, z - 3, C.warm);
        flame(v, 0, ly + 8, z, w + 2, 10, 2);
      }
      const n = [30, 22, 18, 14][i];
      if (i % 2 === 0) for (const s of [-1, 1]) miniStupa(v, s * n, o, ly, 2, 13);
    });
  });

  // --- ribbed golden tower (sikhara)
  v.sq(19, y, y + 2, C.white);
  v.sq(20, y + 3, y + 3, C.gold);
  v.sq(18, y + 4, y + 6, C.ivory);
  v.sq(19, y + 7, y + 7, C.gold);
  const s0 = y + 8;
  const SH = 42;
  for (let j = 0; j < SH; j++) {
    const t = j / SH;
    const w = 16.5 * (1 - 0.56 * Math.pow(t, 1.9)) + (j % 5 === 4 ? 0.8 : 0);
    const R = Math.ceil(w);
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5);
        const hi = Math.max(a, b), lo = Math.min(a, b);
        const face = lo < w * 0.26 ? w : lo < w * 0.55 ? w - 1.2 : lo < w * 0.8 ? w - 2.4 : w - 3.8;
        if (hi > face) continue;
        let c = j % 5 === 4 ? C.goldHi : j % 5 === 0 ? C.goldLo : (Math.floor(lo) + j) % 4 === 0 ? C.gold2 : C.gold;
        if (lo < 2 && hi > w - 1.2 && j % 5 > 0 && j % 5 < 4) c = C.maroon;
        if (hi < w - 6) c = C.gold2;
        v.set(x, s0 + j, z, c);
      }
  }
  v.four(() => {
    flame(v, 0, s0, 17, 7, 13, 2);
    for (const s of [-1, 1]) miniStupa(v, s * 15, 15, y + 8, 3, 20);
  });
  // crown: amalaka, bell, banded cone, bud, hti
  let t = s0 + SH;
  v.disc(9.4, t, t + 1, C.goldHi);
  v.disc(8.4, t + 2, t + 2, C.goldLo);
  for (let j = 0; j < 9; j++) v.disc(8 - 3.6 * Math.pow(j / 9, 1.5), t + 3 + j, t + 3 + j, j % 4 === 3 ? C.goldHi : C.gold);
  t += 12;
  v.disc(5.6, t, t, C.goldHi);
  for (let j = 0; j < 13; j++) v.disc(4.8 - j * 0.24 + (j % 2 ? 0.5 : 0), t + 1 + j, t + 1 + j, j % 2 ? C.goldHi : C.gold2);
  t += 14;
  for (let j = 0; j < 9; j++) v.disc(1.5 + 1.1 * Math.sin((j / 8) * Math.PI), t + j, t + j, C.gold);
  t += 9;
  for (const [r, n] of [[4.2, 1], [1.2, 1], [3.4, 1], [1, 1], [2.5, 1], [0.8, 2]]) {
    v.disc(r, t, t + n - 1, r > 2 ? C.goldHi : C.gold2);
    t += n;
  }
  v.box(-1, t, -1, 0, t + 4, 0, C.goldHi);
  v.box(1, t + 2, -1, 3, t + 3, -1, C.gold); // vane
  v.box(-1, t + 5, -1, 0, t + 6, 0, C.jewel);

  // --- twelve satellite stupas on the platform
  const D = 83;
  const spots = [[-D, -D, 1], [D, -D, 1], [-D, D, 1], [D, D, 1]];
  for (const k of [-44, 44]) spots.push([k, D, 0], [k, -D, 0], [D, k, 0], [-D, k, 0]);
  for (const [a, b, big] of spots) satellite(v, a, b, 8, big);
  return v;
}

// ---------------------------------------------------------------- stairway
function stairVox() {
  const v = new Vox(-24, 8, 48, 24, 116, 206);
  for (let z = 52; z < 204; z++) {
    const wz = (z + 0.5) / 2;
    const s = Math.round(stairY(wz) * 2);
    const landing = stairY(wz - 0.6) === stairY(wz + 0.6);
    const floor = Math.max(8, s - 16);
    for (let x = -16; x < 16; x++)
      for (let y = floor; y < s; y++) {
        const ax = Math.abs(x + 0.5);
        let c = y === s - 1 ? (landing ? C.marbleA : C.white) : C.shade;
        if (y === s - 1 && ax > 13.6 && ax < 15) c = C.gold2;
        if (y === s - 1 && ax < 1) c = C.marbleB;
        v.set(x, y, z, c);
      }
    if (z >= 200) continue;
    const p = (z - 52) % 12;
    const hi = Math.round(stairY(Math.min(STAIR.z1 - 0.1, wz)) * 2);
    for (const q of [0, 1]) {
      const a = q ? 16 : -20, b = q ? 19 : -17;
      v.box(a, floor, z, b, hi, z, C.ivory);
      if (p < 3) {
        v.box(a, hi + 1, z, b, hi + 6, z, C.white);
        v.box(a, hi + 7, z, b, hi + 7, z, C.gold);
        if (p === 1) v.box(a + 1, hi + 8, z, b - 1, hi + 9, z, C.goldHi);
      } else {
        // pierced, carved panel
        v.box(a + 1, hi + 5, z, b - 1, hi + 5, z, C.white);
        v.box(a + 1, hi + 1, z, b - 1, hi + 1, z, C.white);
        if (p % 2) v.box(a + 1, hi + 2, z, b - 1, hi + 4, z, p === 7 ? C.gold : C.ivory);
        v.box(a, hi + 5, z, a, hi + 5, z, C.gold2);
        v.box(b, hi + 5, z, b, hi + 5, z, C.gold2);
      }
    }
  }
  return v;
}

// ---------------------------------------------------------------- gate at the foot of the stairs
function gateVox() {
  const v = new Vox(-40, 0, -14, 40, 84, 14);
  for (const s of [0, 1]) {
    const a = s ? 17 : -30, b = s ? 29 : -18;
    v.box(a - 1, 0, -10, b + 1, 2, 9, C.shade);
    v.box(a, 3, -9, b, 25, 8, C.ivory);
    v.box(a, 5, -9, b, 5, 8, C.gold2);
    for (const px of [a, b - 1]) v.box(px, 3, -10, px + 1, 24, 9, C.white), v.box(px, 22, -10, px + 1, 24, 9, C.gold);
  }
  v.box(-30, 26, -10, 29, 27, 9, C.gold);
  v.box(-31, 28, -11, 30, 30, 10, C.white);
  v.box(-30, 20, -9, 29, 25, 8, C.ivory);
  arch(v, 0, 0, 17, 25, -11, 10, 0);
  for (const z of [-10, 9]) {
    for (let j = 0; j < 27; j++)
      for (let x = 0; x < 20; x++) {
        const k = 25 - 17 * 1.25, f = (h, w) => { const t = j < k ? 0 : (j - k) / (h - k); return w * Math.sqrt(Math.max(0, 1 - t * t)); };
        if (x < Math.round(f(27, 19)) && x >= Math.round(f(25, 17))) sym(v, 0, x, j, z, C.goldHi);
      }
  }
  v.box(-4, 15, -1, 3, 19, 0, C.lamp); // hanging lantern
  v.box(-5, 20, -2, 4, 20, 1, C.gold);
  v.box(-1, 21, -1, 0, 26, 0, C.goldLo);
  // pyatthat: tiered roof with upturned corners
  let y = 31;
  [[33, 13], [26, 10], [19, 8], [12, 6]].forEach(([w, d], i) => {
    for (let j = 0; j < 4; j++) {
      v.box(-w + j * 2, y + j, -d + j, w - 1 - j * 2, y + j, d - 1 - j, j === 0 ? C.gold : j % 2 ? C.red : C.maroon);
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const cx = a > 0 ? w - 1 : -w, cz = b > 0 ? d - 1 : -d;
        for (let j = 0; j < 5; j++) v.set(cx + (j > 2 ? a : 0), y + 1 + j, cz, C.goldHi);
      }
    for (const z of [1, -1]) {
      const fz = z > 0 ? d - 1 : -d;
      for (let j = 0; j < 8 - i; j++) for (let x = 0; x < 7 - i - j * 0.8; x++) sym(v, 0, x, y + 1 + j, fz, x > 5 - i - j * 0.8 ? C.goldHi : C.gold2);
    }
    v.box(-w + 9, y + 4, -d + 4, w - 10, y + 7, d - 5, C.white);
    v.box(-w + 9, y + 7, -d + 4, w - 10, y + 7, d - 5, C.gold);
    for (let x = -w + 11; x < w - 11; x += 4) v.box(x, y + 5, d - 5, x + 1, y + 6, d - 5, C.warm);
    y += 8;
  });
  spire(v, 0, 0, y - 1, 3.4, 20);
  return v;
}

// ---------------------------------------------------------------- chinthe (guardian lion), faces +z
function chintheVox() {
  const v = new Vox(-12, 0, -16, 12, 42, 16);
  v.box(-10, 0, -13, 9, 1, 12, C.shade);
  v.box(-9, 2, -12, 8, 5, 11, C.ivory);
  v.box(-10, 6, -13, 9, 6, 12, C.gold);
  for (let x = -8; x < 8; x += 4) v.box(x, 3, 12, x + 1, 4, 12, C.gold2);
  const o = 7;
  for (const s of [-1, 1]) {
    v.ell(s * 4.8, o + 5.5, -5.5, 3.8, 6, 5.8, C.white); // haunch
    v.box(s > 0 ? 3 : -7, o, -5, s > 0 ? 6 : -4, o + 1, 2, C.white); // hind paw
    v.box(s > 0 ? 3 : -6, o, 4, s > 0 ? 5 : -4, o + 12, 7, C.white); // foreleg
    v.box(s > 0 ? 2 : -6, o, 5, s > 0 ? 5 : -3, o + 1, 10, C.white); // paw
    v.box(s > 0 ? 2 : -6, o, 10, s > 0 ? 5 : -3, o, 10, C.gold);
    v.box(s > 0 ? 3 : -6, o + 9, 3, s > 0 ? 5 : -4, o + 9, 8, C.gold);
  }
  v.ell(0, o + 9, -1.5, 5.2, 8, 7, C.white);
  v.ell(0, o + 12, 3.5, 5, 7.5, 4.4, C.white);
  // mane: rows of gilt curls
  v.ell(0, o + 19, 2.4, 7.4, 7, 5.8, (x, y, z) => ((x + 20) % 3 === 0 || (y + z + 40) % 4 === 0 ? C.gold : C.cream));
  v.ell(0, o + 21, 5.5, 5.4, 5.2, 5, C.white);
  v.box(-4, o + 17, 8, 3, o + 20, 12, C.white); // muzzle
  v.box(-3, o + 17, 12, 2, o + 18, 12, C.red); // open mouth
  v.box(-3, o + 18, 13, -3, o + 18, 13, C.white);
  v.box(2, o + 18, 13, 2, o + 18, 13, C.white);
  v.box(-2, o + 20, 13, 1, o + 21, 13, C.gold);
  v.box(-4, o + 16, 8, 3, o + 16, 12, C.gold);
  for (const s of [0, 1]) {
    v.box(s ? 2 : -4, o + 22, 10, s ? 3 : -3, o + 23, 10, C.black);
    v.box(s ? 2 : -4, o + 24, 10, s ? 4 : -5, o + 24, 10, C.goldHi);
    v.box(s ? 5 : -7, o + 24, 3, s ? 6 : -6, o + 28, 4, C.gold); // ear
  }
  v.sq(4, o + 26, o + 26, C.goldHi, 0, 4);
  spire(v, 0, 4, o + 27, 3, 8);
  v.box(-1, o + 8, 8, 0, o + 13, 8, C.goldHi); // chest pendant
  for (let j = 0; j < 16; j++) v.box(-1, o + 2 + j, -13 + Math.round(Math.sin(j / 4) * 1.4), 0, o + 2 + j, -12 + Math.round(Math.sin(j / 4) * 1.4), j > 11 ? C.goldHi : C.white);
  return v;
}

// ---------------------------------------------------------------- small props
export function lampGeo() {
  const v = new Vox(-4, 0, -4, 4, 22, 4);
  v.sq(3, 0, 0, C.shade);
  v.sq(2, 1, 2, C.goldLo);
  v.sq(1, 3, 12, C.gold2);
  v.sq(2, 7, 7, C.goldHi);
  v.sq(2, 13, 13, C.gold);
  v.sq(2, 14, 17, C.lamp);
  for (const a of [-2, 1]) for (const b of [-2, 1]) v.box(a, 14, b, a, 17, b, C.goldLo);
  v.sq(3, 18, 18, C.gold);
  v.sq(2, 19, 19, C.gold2);
  v.sq(1, 20, 21, C.goldHi);
  return meshVox(v, 0.3);
}
function censerGeo() {
  const v = new Vox(-12, 0, -12, 12, 18, 12);
  v.sq(7, 0, 1, C.shade);
  v.sq(5, 2, 3, C.white);
  v.disc(3, 4, 5, C.goldLo);
  for (let j = 0; j < 5; j++) v.disc(5 + j * 0.55, 6 + j, 6 + j, j % 2 ? C.gold : C.gold2);
  v.disc(7.6, 11, 11, C.goldHi);
  v.disc(6, 11, 11, C.dark);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 1 + (i % 4) * 1.1;
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
    v.box(x, 12, z, x, 14, z, C.red);
    v.set(x, 15, z, C.lamp);
  }
  return meshVox(v, 0.3);
}

// ---------------------------------------------------------------- assembly
export function buildTemple(scene) {
  const mat = voxMat(0.5, ['FLOOD']);
  const plain = voxMat(0.5);
  const put = (geo, m, x, y, z, ry = 0, parent = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const temple = put(meshVox(templeVox(), 0.5, { bottom: false }), mat, TEMPLE.x, TEMPLE.hill, TEMPLE.z);
  const stairs = put(meshVox(stairVox(), 0.5, { bottom: false }), plain, 0, 0, 0);
  const gate = put(meshVox(gateVox(), 0.5), plain, 0, STAIR.y1, 104);

  const lion = meshVox(chintheVox(), 0.3);
  const lionMat = voxMat(0.3, ['FLOOD']);
  const lions = new THREE.InstancedMesh(lion, lionMat, 8);
  const m4 = new THREE.Matrix4();
  const spots = [
    // x, y, z, yaw, scale: temple entrance, head of the stairs, gate
    [-12.6, 48, 13.2, 0, 0.9], [12.6, 48, 13.2, 0, 0.9],
    [-11.6, 48, 22, 0, 0.66], [11.6, 48, 22, 0, 0.66],
    [-12, 12, 113.5, 0, 1.05], [12, 12, 113.5, 0, 1.05],
    [-13.2, 48, -60.5, Math.PI, 0.9], [13.2, 48, -60.5, Math.PI, 0.9],
  ];
  spots.forEach(([x, y, z, r, s], i) => lions.setMatrixAt(i, m4.makeRotationY(r).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z)));
  lions.castShadow = lions.receiveShadow = true;
  scene.add(lions);

  // hill-top shrine on the crag
  const sv = new Vox(-14, 0, -14, 14, 66, 14);
  sv.sq(12, 0, 1, C.shade);
  satellite(sv, 0, 0, 2, true);
  const shrine = put(meshVox(sv, 0.5), plain, SHRINE.x, SHRINE.h, SHRINE.z);

  // incense burners in front of the entrance
  const censers = [[-8.4, 48, 18.5], [8.4, 48, 18.5]];
  const cg = censerGeo();
  const cm = voxMat(0.3);
  for (const [x, y, z] of censers) put(cg, cm, x, y, z);

  return { temple, stairs, gate, lions, shrine, censers: censers.map(([x, y, z]) => [x, y + 4.4, z]), peak: TEMPLE.hill + 88 };
}
