// The royal palace: the great audience hall with the Lion Throne, the seven-tiered spire, the
// Glass Palace and side apartments on one platform; the watch tower with its spiral stair,
// the bell tower, the long galleries and the garden pavilion around it. 0.5-unit voxels.
import * as THREE from 'three';
import { Vox, meshVox, voxMat, pal } from './voxel.js';
import { C, pair, rect, ring, carved, tier, pyatthat, gable, column, colonnade, railing, steps, instanced, place, lionGeo } from './build.js';
import { G0, GARDEN, BELL, TOWER, solidBox, floorBox, blockBox } from './terrain.js';

export const PAL_Z = -5; // the palace model is set back so the courtyard lies before it
const PY = 8; // platform height in voxels

/** recessed carved walls behind a row of columns, a skirt roof, then two nested gables */
function hall(v, cx, cz, hw, hd, h, axis, { small = false } = {}) {
  const y = PY;
  carved(v, cx, cz, hw - 4, hd - 4, y, h, 10);
  colonnade(v, cx, cz, hw, hd, y, y + h - 1);
  rect(v, cx, cz, hw, hd, y + h, y + h, C.redD);
  tier(v, cx, cz, y + h + 1, hw + 4, hd + 4, { rise: 5, inset: 8 });
  const b = y + h + 6, A = axis === 'z' ? [hw - 4, hd - 4] : [hd - 4, hw - 4];
  carved(v, cx, cz, hw - 5, hd - 5, b, 4, 8);
  if (small) return gable(v, cx, cz, b + 4, A[0] - 1, A[1], axis).y;
  const g = gable(v, cx, cz, b + 4, A[0], A[1], axis, { cut: Math.round(A[0] * 0.28) });
  const [bw, bd] = axis === 'z' ? [g.w - 1, A[1] - 4] : [A[1] - 4, g.w - 1];
  rect(v, cx, cz, bw, bd, g.y, g.y + 2, C.red);
  ring(v, cx, cz, bw, bd, g.y + 1, g.y + 1, (i) => (i % 2 ? C.gold : C.glowLo));
  return gable(v, cx, cz, g.y + 3, g.w + 2, A[1] - 2, axis).y;
}

function mainVox() {
  const v = new Vox(-84, -1, -112, 84, 206, 108);
  // ---- platform: brick core, ivory mouldings, gilt balustrade
  const PW = 70, Z0 = -100, Z1 = 92, pc = (Z0 + Z1) / 2, pd = (Z1 - Z0) / 2;
  rect(v, 0, pc, PW + 2, pd + 2, 0, 1, C.greyD);
  rect(v, 0, pc, PW + 1, pd + 1, 2, 2, C.white);
  rect(v, 0, pc, PW, pd, 3, PY - 2, C.ivory);
  ring(v, 0, pc, PW, pd, 3, PY - 3, (i, j) => (i % 8 < 5 && i % 8 > 0 ? (j === 1 && i % 8 === 2 ? C.gold : C.redL) : C.ivory));
  rect(v, 0, pc, PW + 1, pd + 1, PY - 1, PY - 1, C.white);
  for (let x = -PW; x < PW; x++) for (let z = Z0; z < Z1; z++) v.set(x, PY - 1, z, ((x >> 2) + (z >> 2)) & 1 ? C.ivory : C.ivoryD);
  const front = 15, side = 9, wings = [-20, 44];
  railing(v, 0, pc, PW + 1, pd + 1, PY, (s, i) => (s === 'z' ? i >= -front && i < front : wings.some((m) => i >= m - pc - side && i < m - pc + side)));
  steps(v, 0, 0, 'z', 1, Z1 + 1, front, PY);
  steps(v, 0, 0, 'z', -1, -Z0 + 1, front, PY);
  for (const z of wings) for (const s of [1, -1]) steps(v, 0, z, 'x', s, PW + 1, side, PY);

  // ---- rear apartments first, so the great roofs overlap them
  hall(v, 0, -38, 44, 14, 18, 'x');
  hall(v, 0, -72, 27, 22, 20, 'z', { small: true });
  pyatthat(v, 0, -72, PY + 24, 15, 5, { band: 6, rise: 5, top: 22, R: 5 }); // the Glass Palace
  for (const s of [-1, 1]) {
    hall(v, s * 52, -22, 14, 25, 16, 'z');
    pyatthat(v, s * 52, -22, PY + 26, 8, 3, { band: 5, rise: 4, top: 16, R: 4 });
    hall(v, s * 52, -74, 14, 20, 15, 'z');
    hall(v, s * 53, 44, 13, 22, 16, 'z');
    pyatthat(v, s * 53, 44, PY + 26, 8, 3, { band: 5, rise: 4, top: 16, R: 4 });
  }

  // ---- the spire hall
  carved(v, 0, 0, 24, 22, PY, 26, 10);
  colonnade(v, 0, 0, 28, 24, PY, PY + 24);
  tier(v, 0, 0, PY + 26, 33, 29, { rise: 6, inset: 9, orn: 4 });
  carved(v, 0, 0, 24, 21, PY + 32, 6, 8);
  tier(v, 0, 0, PY + 38, 29, 26, { rise: 5, inset: 7, orn: 4 });
  pyatthat(v, 0, 0, PY + 43, 23, 7, { ratio: 0.835, band: 10, rise: 7, top: 46, R: 8 });

  // ---- the great audience hall: open on three sides, the Lion Throne at its back
  const ax = 36, az = 48, ad = 28, top = PY + 24, tz = az - ad;
  v.box(-ax, PY, az - ad, ax - 1, top + 8, az + ad - 1, 0);
  for (let x = -ax; x < ax; x++) for (let z = az - ad; z < az + ad; z++) v.set(x, PY - 1, z, Math.abs(x + 0.5) < 6 ? (Math.abs(x + 0.5) > 5 ? C.gold : C.carpet) : (x >> 2) & 1 ? C.teak : C.teakL);
  colonnade(v, 0, az, ax, ad, PY, top);
  for (let z = az - ad + 10; z < az + ad - 4; z += 9) for (const x of [-24, -13, 11, 22]) column(v, x, z, PY, top);
  // coffered ceiling with hanging lamps
  rect(v, 0, az, ax, ad, top + 1, top + 2, C.deep);
  for (let x = -ax; x < ax; x++) for (let z = az - ad; z < az + ad; z++) if ((x + 84) % 6 === 0 || (z + 84) % 6 === 0) v.set(x, top + 1, z, C.goldLo);
  for (const x of [-18, 0, 17]) for (const z of [az - 10, az + 8]) v.box(x, top - 2, z, x, top, z, C.bronze), v.sq(2, top - 5, top - 3, C.lamp, x, z), v.sq(1, top - 6, top - 6, C.gold, x, z), v.sq(2, top - 2, top - 2, C.gold, x, z);
  // throne wall
  for (let x = -ax + 2; x < ax - 2; x++) for (let y = PY; y <= top; y++) {
    const a = Math.floor(Math.abs(x + 0.5)), p = a % 8, j = y - PY;
    v.box(x, y, tz, x, y, tz + 1, p === 0 || j === 0 || j === 24 ? C.gold : j < 5 ? (p % 2 ? C.bronze : C.teak) : (p + j) % 4 === 0 ? C.goldLo : C.deep);
  }
  for (let s = 0; s < 4; s++) v.box(-15 + s * 2, PY + s, tz + 2, 14 - s * 2, PY + s, tz + 13 - s * 3, s % 2 ? C.gold : C.redL);
  for (let j = 0; j < 8; j++) v.box(-9 + Math.abs(j - 4), PY + 4 + j, tz + 2, 8 - Math.abs(j - 4), PY + 4 + j, tz + 5, j % 2 ? C.goldHi : C.gold);
  for (let j = 0; j < 3; j++) pair(v, 0, 3 + j * 2, PY + 5, tz + 6, C.white), pair(v, 0, 3 + j * 2, PY + 6, tz + 6, C.white); // little lions
  v.box(-7, PY + 12, tz + 1, 6, top - 4, tz + 2, C.gold);
  v.box(-4, PY + 12, tz + 2, 3, top - 6, tz + 2, C.glow), v.box(-1, PY + 12, tz + 2, 0, top - 6, tz + 2, C.gold);
  for (let j = 0; j < 9; j++) for (let x = 0; x < 11 - j; x++) pair(v, 0, x, top - 8 + j, tz + 3, (x + j) % 3 ? C.gold : C.red);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    // white royal umbrellas beside the throne
    const x = s * (14 + k * 5), z = tz + 6;
    v.box(x, PY, z, x, PY + 17, z, C.gold), v.disc(3, PY + 12, PY + 12, C.white, x, z), v.disc(2.2, PY + 15, PY + 15, C.white, x, z), v.disc(1.5, PY + 18, PY + 18, C.goldHi, x, z);
  }
  tier(v, 0, az, top + 3, ax + 5, ad + 5, { rise: 6, inset: 10, orn: 4 });
  carved(v, 0, az, 29, 22, top + 9, 5, 8);
  const g = gable(v, 0, az, top + 14, 32, 25, 'z', { cut: 8 });
  rect(v, 0, az, g.w - 1, 20, g.y, g.y + 2, C.red);
  ring(v, 0, az, g.w - 1, 20, g.y + 1, g.y + 1, (i) => (i % 2 ? C.gold : C.glowLo));
  gable(v, 0, az, g.y + 3, g.w + 2, 23, 'z');

  // ---- portico with the gilded arch
  const pz = 82;
  v.box(-13, PY, pz - 6, 12, PY + 20, pz + 9, 0);
  for (const x of [-13, -8, 6, 11]) column(v, x, pz + 6, PY, PY + 18);
  for (const x of [-13, 11]) column(v, x, pz - 1, PY, PY + 18);
  rect(v, 0, pz + 1, 14, 8, PY + 19, PY + 20, C.redD);
  tier(v, 0, pz + 1, PY + 21, 17, 10, { rise: 3, inset: 5, gab: false });
  gable(v, 0, pz, PY + 24, 14, 10, 'z');
  for (let j = 0; j < 8; j++) {
    const w = Math.round(6 * Math.sqrt(1 - (j / 8) ** 2));
    for (let x = w; x < 7; x++) pair(v, 0, x, PY + 11 + j, pz + 7, x === w ? C.goldHi : C.gold);
  }
  for (let j = 0; j < 12; j++) {
    const w = Math.max(1, Math.round(9 * Math.pow(1 - j / 12, 0.75)));
    for (let x = 0; x < w; x++) pair(v, 0, x, PY + 22 + j, pz + 11, x >= w - 2 ? C.goldHi : (x + j) % 3 ? C.red : C.gold);
  }
  return v;
}

/** Nan Myint Saung: red drum, a stair winding almost three times around it, a pavilion on top */
function towerVox() {
  const v = new Vox(-24, 0, -24, 24, 122, 24), H = 58;
  v.disc(17, 0, 1, C.greyD), v.disc(15.5, 2, 3, C.ivory), v.disc(16, 4, 4, C.white);
  for (let y = 5; y < H; y++) v.disc(8.5 - (y / H) * 0.9, y, y, (x, yy, z) => {
    const a = Math.floor((Math.atan2(z + 0.5, x + 0.5) / Math.PI + 1) * 12 + (yy >> 3)) % 4;
    return yy % 12 === 4 ? C.gold : yy % 12 === 5 ? C.goldLo : a === 0 ? C.deep : a === 1 ? C.redL : C.red;
  });
  for (let y = 12; y < H - 6; y += 12) v.four(() => v.box(7, y, -1, 8, y + 4, 0, C.glow)); // lit slits
  // spiral stair with a gilt handrail
  const turns = 2.75, n = 520;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = t * turns * Math.PI * 2 + Math.PI / 4, y = Math.round(5 + t * (H - 5)), ca = Math.cos(a), sa = Math.sin(a);
    for (let r = 8; r < 13.2; r += 0.5) v.box(Math.floor(ca * r), y - 1, Math.floor(sa * r), Math.floor(ca * r), y, Math.floor(sa * r), y & 1 ? C.teakL : C.teak);
    const x = Math.floor(ca * 13.2), z = Math.floor(sa * 13.2);
    v.set(x, y, z, C.gold), v.set(x, y + 4, z, C.gold);
    if (i % 12 === 0) v.box(x, y, z, x, y + 4, z, C.goldLo);
    if (i % 40 === 20) v.box(Math.floor(ca * 12), 4, Math.floor(sa * 12), Math.floor(ca * 12), y - 2, Math.floor(sa * 12), C.teakD);
  }
  for (let k = 0; k < 5; k++) v.disc(9 + k * 1.3, H - 4 + k, H - 4 + k, k % 2 ? C.gold : C.deep);
  v.disc(15.5, H + 1, H + 2, C.teakL), v.disc(16, H + 3, H + 3, C.gold), v.disc(14.6, H + 3, H + 3, C.teak);
  const P = H + 4;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, x = Math.floor(Math.cos(a) * 15), z = Math.floor(Math.sin(a) * 15);
    v.set(x, P + 3, z, C.gold);
    if (i % 4 === 0) v.box(x, P, z, x, P + 4, z, C.gold);
  }
  for (const [x, z] of [[-9, -9], [7, -9], [-9, 7], [7, 7], [-1, -10], [-1, 8], [-10, -1], [8, -1]]) column(v, x, z, P, P + 13);
  v.sq(1, P + 8, P + 12, C.bronze), v.sq(2, P + 6, P + 8, C.lamp);
  v.sq(10, P + 14, P + 14, C.redD);
  tier(v, 0, 0, P + 15, 14, 14, { rise: 4, inset: 5 });
  pyatthat(v, 0, 0, P + 19, 8, 3, { band: 4, rise: 4, top: 18, R: 4 });
  return v;
}

/** timber bell tower, open on all sides; the bell itself hangs separately so it can swing */
function bellTowerVox() {
  const v = new Vox(-22, 0, -22, 22, 96, 30);
  v.sq(18, 0, 1, C.greyD), v.sq(17, 2, 5, C.ivory), v.sq(18, 6, 6, C.white), v.edge(17, 3, 4, (i) => ((i + 40) % 6 < 4 ? C.redL : 0));
  steps(v, 0, 0, 'z', 1, 18, 6, 7);
  v.four(() => {
    v.box(11, 7, 11, 13, 37, 13, C.teak), v.box(10, 7, 10, 14, 8, 14, C.gold), v.box(11, 33, 11, 13, 34, 13, C.gold);
    v.box(-13, 35, 11, 12, 37, 13, C.teakL), v.box(-13, 34, 12, 12, 34, 12, C.gold);
    for (let k = 0; k < 6; k++) pair(v, 0, 10 - k, 28 + k, 12, C.teakL), pair(v, 0, 9 - k, 28 + k, 12, C.gold);
    for (let x = -11; x < 11; x++) v.set(x, 10, 13, x % 2 ? C.gold : C.goldLo), x % 3 === 0 && v.box(x, 7, 13, x, 10, 13, C.gold);
  });
  v.box(-5, 7, 13, 4, 11, 13, 0);
  v.box(-12, 35, -2, 11, 38, 1, C.teakD);
  v.sq(15, 38, 38, C.redD);
  tier(v, 0, 0, 39, 20, 20, { rise: 6, inset: 8, orn: 4 });
  pyatthat(v, 0, 0, 45, 12, 3, { band: 5, rise: 5, top: 20, R: 5 });
  return v;
}
/** modelled hanging down from its pivot at 0,0,0 */
function bellGeo() {
  const v = new Vox(-12, -34, -12, 12, 2, 12);
  v.box(-1, -6, -1, 0, 0, 0, C.teakD), v.box(-3, -7, -1, 2, -5, 0, C.gold);
  for (let j = 0; j < 19; j++) {
    const t = j / 18, r = 4.6 + 1.6 * Math.sqrt(t) + (t > 0.82 ? (t - 0.82) * 12 : 0);
    v.disc(r, -8 - j, -8 - j, j === 3 || j === 4 || j === 13 ? C.gold : j % 7 === 0 ? C.bronzeD : C.bronze);
    if (j > 2) v.disc(r - 1.4, -8 - j, -8 - j, 0);
  }
  v.box(-1, -27, -1, 0, -11, 0, C.bronzeD), v.sq(2, -28, -27, C.bronzeD);
  return meshVox(v, 0.5);
}

/** the long red gallery: open between its columns, with a raised clerestory roof */
function galleryVox(len) {
  const v = new Vox(-14, 0, -len - 3, 14, 44, len + 3);
  rect(v, 0, 0, 10, len, 0, 1, C.greyD), rect(v, 0, 0, 9, len, 2, 2, C.teakL);
  for (let z = -len + 1; z < len; z += 7) for (const x of [-9, 7]) column(v, x, z, 3, 17);
  for (let z = -len + 4; z < len - 3; z += 14) v.box(-1, 14, z, 0, 17, z, C.bronzeD), v.sq(2, 11, 13, C.lamp, 0, z), v.sq(1, 10, 10, C.gold, 0, z);
  for (let z = -len; z < len; z++) for (const x of [-9, 8]) v.set(x, 6, z, C.gold), z % 2 && v.box(x, 4, z, x, 5, z, C.goldLo), z % 2 && v.set(x, 16, z, C.gold);
  for (const z of [-len + 4, len - 8]) v.box(-10, 3, z, 9, 6, z + 3, 0); // ways through
  rect(v, 0, 0, 10, len, 18, 18, C.redD);
  gable(v, 0, 0, 19, 12, len, 'z', { cut: 4 });
  rect(v, 0, 0, 5, len - 2, 23, 25, C.red), ring(v, 0, 0, 5, len - 2, 24, 24, (i) => (i % 2 ? C.gold : C.glowLo));
  gable(v, 0, 0, 26, 8, len - 1, 'z');
  return v;
}
function gazeboVox() {
  const v = new Vox(-14, 0, -14, 14, 60, 14);
  v.sq(11, 0, 1, C.ivory), v.sq(12, 2, 2, C.white), v.sq(10, 2, 2, C.teakL);
  for (const [x, z] of [[-9, -9], [7, -9], [-9, 7], [7, 7]]) column(v, x, z, 3, 16);
  v.edge(9, 5, 5, (i) => (Math.abs(i + 0.5) > 3 ? C.gold : 0)), v.edge(9, 3, 4, (i) => (i % 2 && Math.abs(i + 0.5) > 3 ? C.goldLo : 0));
  v.sq(9, 17, 17, C.redD), v.sq(2, 13, 15, C.lamp);
  tier(v, 0, 0, 18, 12, 12, { rise: 4, inset: 5 });
  pyatthat(v, 0, 0, 22, 6, 2, { band: 4, rise: 4, top: 14, R: 3.5 });
  return v;
}
/** tall mast with a gilt hintha bird; the banner is a separate waving cloth */
function mastGeo() {
  const v = new Vox(-5, 0, -5, 5, 96, 5);
  v.sq(4, 0, 2, C.ivory), v.sq(3, 3, 4, C.gold);
  for (let y = 5; y < 84; y++) v.sq(1, y, y, y % 12 < 2 ? C.gold : C.deep);
  v.sq(3, 84, 84, C.goldHi), v.sq(2, 85, 86, C.gold);
  v.box(-3, 87, -1, 2, 89, 0, C.goldHi), v.box(2, 89, -1, 3, 92, 0, C.gold), v.box(4, 91, -1, 4, 91, 0, C.red), v.box(-5, 89, -1, -3, 90, 0, C.gold);
  return meshVox(v, 0.3, { bottom: false });
}
function bannerGeo(a, b) {
  const v = new Vox(0, 0, -1, 26, 16, 1);
  for (let x = 0; x < 26; x++) for (let y = 0; y < 16; y++) {
    if (x > 18 && Math.abs(y - 7.5) < (x - 18) * 0.9) continue; // swallow tail
    const d = Math.hypot(x - 8.5, y - 7.5);
    v.set(x, y, 0, y === 0 || y === 15 || x === 0 ? C.gold : d < 4.6 ? (d < 2.2 ? C.red : d > 3.6 ? C.gold : b) : a);
  }
  return meshVox(v, 0.26);
}
function potGeo() {
  const v = new Vox(-6, 0, -6, 6, 20, 6), leaf = pal('#5b8f3c'), leafD = pal('#467530'), f = [pal('#e8455a'), pal('#ffd23f')];
  v.disc(3, 0, 0, C.gold), v.disc(3.6, 1, 4, C.deep), v.disc(4.2, 5, 5, C.gold), v.disc(3.7, 3, 3, C.goldLo);
  v.ell(0, 10, 0, 4.6, 4.6, 4.6, (x, y, z) => ((x * 3 + y * 5 + z * 7) % 11 === 0 ? f[(x + z) & 1] : (x + y + z) & 1 ? leaf : leafD));
  return meshVox(v, 0.3, { bottom: false });
}

export function buildPalace(scene) {
  const wood = voxMat(0.5, ['FLOOD']);
  const lights = [], warm = [1.0, 0.6, 0.24];
  const geo = (v) => meshVox(v, 0.5);
  const main = place(scene, geo(mainVox()), wood, 0, G0, PAL_Z, 'palace');
  const tower = place(scene, geo(towerVox()), wood, TOWER.x, G0, TOWER.z, 'watch tower');
  const belfry = place(scene, geo(bellTowerVox()), wood, BELL.x, G0, BELL.z, 'bell tower');
  const bell = place(scene, bellGeo(), voxMat(0.5), BELL.x, G0 + 17.6, BELL.z, 'bronze bell');
  const gal = geo(galleryVox(19)), gal2 = geo(galleryVox(13));
  const galleries = [-31, 31].map((x) => place(scene, gal, wood, x, G0, 53.5, 'gallery'));
  for (const [x, z] of [[-53, -46], [53, -46], [-53, -20], [53, -20]]) galleries.push(place(scene, gal2, wood, x, G0, z, 'gallery'));
  const gaz = place(scene, geo(gazeboVox()), wood, GARDEN.x + 11, G0, GARDEN.z - 11, 'garden pavilion');

  // ---- courtyard furniture
  const masts = [];
  for (const s of [-1, 1]) for (const z of [47.5, 61.5]) masts.push({ x: s * 21.5, y: G0, z });
  instanced(scene, mastGeo(), voxMat(0.3), masts, { name: 'flag mast' });
  const cloth = voxMat(0.26, ['FLAG'], { side: THREE.DoubleSide });
  [bannerGeo(C.red, C.goldHi), bannerGeo(C.goldLo, C.white)].forEach((g, k) => instanced(scene, g, cloth, masts.filter((_, i) => i % 2 === k).map((m) => ({ ...m, x: m.x + 0.3, y: G0 + 19.6 })), { name: 'banner' }));
  const pots = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) pots.push({ x: s * 24.6, y: G0, z: 45.6 + i * 5.6 });
    pots.push({ x: s * 13, y: G0, z: 44.4 });
    for (const t of [-1, 1]) s > 0 && pots.push({ x: GARDEN.x + 15, y: G0, z: GARDEN.z + t * 4 }), pots.push({ x: GARDEN.x + s * 4, y: G0, z: GARDEN.z + t * 15 }, { x: BELL.x + s * 10.2, y: G0, z: BELL.z + t * 10.2 });
  }
  instanced(scene, potGeo(), voxMat(0.3), pots, { name: 'flower pot' });
  instanced(scene, lionGeo(), voxMat(0.26), [{ x: -10.2, y: G0, z: 47 }, { x: 10.2, y: G0, z: 47 }], { name: 'stone lion' });

  // ---- where one can stand
  floorBox(-35, -55, 35, 41, G0 + PY / 2);
  floorBox(-8, 41, 8, 46, (x, z) => G0 + Math.max(0, Math.round(4 - (z - 41) * 0.9)));
  solidBox(-34, -52, 34, 4), solidBox(-34, 5, -20, 28), solidBox(20, 5, 34, 28);
  solidBox(-36, -56, -34.5, 41), solidBox(34.5, -56, 36, 41), solidBox(-35, 40.5, -9, 41.4), solidBox(8.4, 40.5, 35, 41.4);
  solidBox(TOWER.x - 7, TOWER.z - 7, TOWER.x + 7, TOWER.z + 7), solidBox(BELL.x - 9, BELL.z - 9, BELL.x + 9, BELL.z + 9);
  solidBox(GARDEN.x + 6, GARDEN.z - 16, GARDEN.x + 16, GARDEN.z - 6);
  for (const x of [-31, 31]) floorBox(x - 4, 44, x + 4, 63, G0 + 1);
  for (const x of [-53, 53]) solidBox(x - 5, -53, x + 5, -13);
  for (const p of pots) solidBox(p.x - 0.8, p.z - 0.8, p.x + 0.8, p.z + 0.8);
  blockBox(-42, -62, 42, 64), blockBox(-60, -56, -44, -10), blockBox(44, -56, 60, -10);
  blockBox(TOWER.x - 12, TOWER.z - 12, TOWER.x + 12, TOWER.z + 12), blockBox(BELL.x - 13, BELL.z - 13, BELL.x + 13, BELL.z + 13);

  // ---- warm pools of light
  for (const s of [-1, 1]) {
    for (let z = 46; z < 64; z += 6) lights.push([s * 31, z, 11, 0.6, ...warm]);
    for (const z of [-48, -32, -16, 0, 16, 34]) lights.push([s * 37, z, 17, 0.55, ...warm]);
    lights.push([s * 12, 44, 17, 0.75, ...warm]);
  }
  for (const x of [-18, 0, 18]) lights.push([x, -60, 16, 0.5, ...warm], [x, 20, 22, 0.5, ...warm]);
  lights.push([TOWER.x, TOWER.z, 19, 0.7, ...warm], [BELL.x, BELL.z, 20, 0.75, ...warm], [GARDEN.x + 11, GARDEN.z - 11, 14, 0.7, ...warm], [0, 54, 24, 0.5, ...warm]);

  // rain runs off these eaves: [x0, z0, x1, z1, y]
  const eaves = [
    [-20, PAL_Z + 40.5, 20, PAL_Z + 40.5, G0 + 17.5], [20.5, PAL_Z + 8, 20.5, PAL_Z + 40, G0 + 17.5], [33.4, PAL_Z + 9, 33.4, PAL_Z + 35, G0 + 12], [35, PAL_Z - 25, 35, PAL_Z + 3, G0 + 12],
    [37, 44, 37, 63, G0 + 9.5], [-25, 44, -25, 63, G0 + 9.5], [TOWER.x - 7, TOWER.z + 7, TOWER.x + 7, TOWER.z + 7, G0 + 38], [BELL.x - 10, BELL.z + 10, BELL.x + 10, BELL.z + 10, G0 + 19], [BELL.x + 10, BELL.z - 10, BELL.x + 10, BELL.z + 10, G0 + 19],
  ];
  return { main, tower, belfry, bell, galleries, gaz, lights, eaves, wood };
}
