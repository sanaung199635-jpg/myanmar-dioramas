// What grows, floats and lives between the pagodas: old rain trees, toddy palms, cactus and
// dry grass, loose bricks, the thatched village with its stalls and fences, river boats.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, halve, GLOW, rng, fbm, hash2 } from './voxel.js';
import { HALF, HOUSES, ROADS, FIELD, HILL, RIVER, WATER, terrainY, isOcc, block, solidBox, roadDist, riverDist } from './terrain.js';
import { instanced, lodCells } from './temples.js';

const C = {
  bark: pal('#6b4e37'), barkD: pal('#523a2a'), palmT: pal('#83684c'), palmD: pal('#665039'),
  l1: pal('#6f8a3c'), l2: pal('#5b7433'), l3: pal('#879e4b'), l4: pal('#465c2b'),
  d1: pal('#a08f45'), d2: pal('#8a7a3a'), d3: pal('#b8a556'),
  p1: pal('#6f9148'), p2: pal('#587839'), p3: pal('#8ea85a'), pd: pal('#a88a4e'),
  nut: pal('#5a3a2c'), cac: pal('#4f7d4c'), cacL: pal('#6a9a5e'), cacF: pal('#e5688c'),
  g1: pal('#c9b25e'), g2: pal('#ad964a'), g3: pal('#8f9448'),
  wood: pal('#8a5f3a'), woodD: pal('#5f4028'), woodL: pal('#a97c4c'),
  bam: pal('#cfae6e'), bamD: pal('#ad8d52'), th1: pal('#b9975a'), th2: pal('#a08049'), th3: pal('#cbab6c'),
  win: pal('#ffc56e', { e: 1, g: GLOW.WINDOW }), lampC: pal('#ffd58a', { e: 1, g: GLOW.LAMP }),
  clay: pal('#a65a3a'), straw: pal('#dcbc66'), strawD: pal('#bf9c4b'),
  k1: pal('#a9543a'), k2: pal('#8f4630'), k3: pal('#c79a72'), s1: pal('#a8937a'), s2: pal('#8d7a64'),
  snow: pal('#f4f9ff'), skin: pal('#b97c52'), shirt: pal('#e9e1d0'), blue: pal('#3f6f94'), cone: pal('#d8b56c'),
  sail: pal('#e8d3a6'), sail2: pal('#c98748'), net: pal('#d8d2c0'), gold: pal('#f0b23a', { m: 0.88 }),
};
const CLOTH = ['#b8402f', '#e0a63a', '#4a7f86', '#7a8f4a', '#f0e6cf'].map((c) => pal(c));

// ---------------------------------------------------------------- plants (0.5-unit voxels)
function leafy(v, blobs, r, pals) {
  for (const [x, y, z, s, f = 0.62] of blobs)
    v.ell(x, y, z, s, s * f, s, (X, Y, Z, a, b, c) => {
      const d = a * a + b * b + c * c;
      if (d > 0.72 && r() < 0.28) return v.get(X, Y, Z);
      if (b < -0.45) return pals[3];
      const q = hash2((X >> 1) + 50, (Z >> 1) + 50 + (Y >> 1) * 7, 4);
      return b > 0.35 ? (q < 0.55 ? pals[2] : pals[0]) : q < 0.6 ? pals[0] : pals[1];
    });
}
function limb(v, a, b, w, c) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
    const q = t < 0.5 ? w : Math.max(1, w - 1);
    v.box(p[0] - (q >> 1), p[1], p[2] - (q >> 1), p[0] + ((q - 1) >> 1), p[1], p[2] + ((q - 1) >> 1), c);
  }
}
/** wide umbrella-crowned rain tree */
function rainTree(seed) {
  const v = new Vox(-17, 0, -17, 17, 34, 17), r = rng(seed), bl = [];
  limb(v, [0, 0, 0], [0, 10, 0], 4, C.bark);
  for (let i = 0; i < 5; i++) v.box(Math.round(Math.cos(i * 1.26) * 2.4) - 1, 0, Math.round(Math.sin(i * 1.26) * 2.4) - 1, Math.round(Math.cos(i * 1.26) * 2.4), 1, Math.round(Math.sin(i * 1.26) * 2.4), C.barkD);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r() * 0.5, d = 7 + r() * 3, h = 18 + r() * 4;
    limb(v, [0, 9, 0], [Math.cos(a) * d, h, Math.sin(a) * d], 2, C.barkD);
    bl.push([Math.cos(a) * d, h + 2, Math.sin(a) * d, 5.4 + r() * 1.6]);
  }
  bl.push([0, 24, 0, 7.4], [2, 26, -3, 5]);
  leafy(v, bl, r, [C.l1, C.l2, C.l3, C.l4]);
  return v;
}
function acacia(seed, dry) {
  const v = new Vox(-12, 0, -12, 12, 24, 12), r = rng(seed), bl = [];
  limb(v, [0, 0, 0], [0, 8, 0], 2, C.bark);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + r(), d = 3 + r() * 3, h = 12 + r() * 4;
    limb(v, [0, 7, 0], [Math.cos(a) * d, h, Math.sin(a) * d], 1, C.barkD);
    bl.push([Math.cos(a) * d, h + 1, Math.sin(a) * d, 3.4 + r() * 1.6, 0.55]);
  }
  leafy(v, bl, r, dry ? [C.d1, C.d2, C.d3, C.d2] : [C.l1, C.l2, C.l3, C.l4]);
  return v;
}
/** toddy palm: dark trunk, stiff fan leaves in a ball */
function toddy(ht, seed) {
  const v = new Vox(-10, 0, -10, 10, ht + 12, 10), r = rng(seed);
  for (let y = 0; y < ht; y++) v.sq(1, y, y, y % 4 === 3 ? C.palmD : C.palmT);
  v.sq(2, 0, 1, C.palmD);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, el = -0.7 + (i / 22) * 2.1, L = 6.5 + r() * 1.5;
    const dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el);
    for (let t = 1; t < L; t += 0.5) {
      const w = t > 3 ? Math.round((t - 2.4) * 0.5) : 0;
      for (let k = -w; k <= w; k++) v.set(Math.round(dx * t - dz * k - 0.5), Math.round(ht + dy * t + Math.abs(k) * 0.4), Math.round(dz * t + dx * k - 0.5), el < -0.35 ? C.pd : t > L - 1.5 ? C.p3 : (i & 1 ? C.p1 : C.p2));
    }
  }
  for (const [x, z] of [[1, 1], [-2, 0], [0, -2], [1, -1]]) v.box(x, ht - 2, z, x, ht - 1, z, C.nut);
  return v;
}
/** coconut palm leaning towards the river */
function coco(ht, seed) {
  const v = new Vox(-12, 0, -12, 14, ht + 7, 12), r = rng(seed);
  const bend = (y) => Math.round(Math.pow(y / ht, 1.8) * 4);
  for (let y = 0; y < ht; y++) v.box(bend(y) - 1, y, -1, bend(y), y, 0, y % 3 === 2 ? C.palmD : C.palmT);
  const cx = bend(ht);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + r() * 0.2, L = 9 + r() * 2;
    for (let t = 0; t < L; t += 0.5) {
      const y = ht + Math.sin(t * 0.36 + 0.3) * 3 - t * t * 0.055;
      const x = cx + Math.cos(a) * t, z = Math.sin(a) * t;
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
const bush = (seed, dry) => small(6, 8, 0.45, (v) => leafy(v, [[0, 2, 0, 4, 0.8], [2, 3, 1, 3, 0.8], [-2, 2, -1, 3, 0.8]], rng(seed), dry ? [C.d1, C.d2, C.d3, C.d2] : [C.l1, C.l2, C.l3, C.l4]));
const tuft = (a, b, c) => small(4, 7, 0.3, (v) => [[0, 0, 5], [-2, 0, 3], [1, 1, 4], [-1, -2, 3], [2, -1, 2], [0, 2, 3], [-3, 2, 1]].forEach(([x, z, h]) => v.box(x, 0, z, x, h, z, h > 3 ? a : h > 2 ? b : c)));
const cactus = (seed) => small(6, 20, 0.4, (v) => {
  const r = rng(seed);
  const arm = (x, z, y0, y1) => {
    for (let y = y0; y <= y1; y++) v.box(x - 1, y, z - 1, x, y, z, (y + x) & 1 ? C.cac : C.cacL);
    if (r() < 0.6) v.set(x, y1 + 1, z, C.cacF);
  };
  arm(0, 0, 0, 14);
  v.box(-4, 6, -1, -2, 7, 0, C.cac), arm(-3, 0, 6, 12);
  v.box(0, 4, -1, 3, 5, 0, C.cac), arm(4, 0, 4, 10);
  v.box(-1, 8, 0, 0, 9, 3, C.cac), arm(0, 4, 8, 13);
});
const boulder = (seed) => small(7, 8, 0.5, (v) => {
  const f = (x, y, z) => (hash2((x >> 1) + 9, (z >> 1) + y + 9, seed) < 0.5 ? C.s1 : C.s2);
  v.ell(0, 1, 0, 4.6, 4, 3.6, f), v.ell(2.6, 0.6, 1.8, 2.8, 2.6, 2.8, f);
});
const bricks = (seed) => small(7, 4, 0.34, (v) => {
  const r = rng(seed);
  for (let i = 0; i < 11; i++) {
    const x = Math.round((r() - 0.5) * 11), z = Math.round((r() - 0.5) * 11), t = r() < 0.5, y = r() < 0.25 ? 1 : 0;
    v.box(x, 0, z, x + (t ? 2 : 1), y, z + (t ? 1 : 2), [C.k1, C.k2, C.k3][i % 3]);
  }
});
const drift = () => small(8, 4, 0.6, (v) => (v.ell(0, 0, 0, 7, 2.4, 5, C.snow), v.ell(3, 0, 2, 4, 1.8, 4, C.snow), v.ell(-3, 0, -2, 4, 1.6, 4, C.snow)));

// ---------------------------------------------------------------- village
function thatch(v, hx, hz, y, over) {
  const rows = hz + over;
  for (let j = 0; j <= rows; j++) {
    const d = rows - j;
    const c = [C.th1, C.th2, C.th3][(j * 7) % 3];
    const sag = Math.max(0, d - hz) > 0 ? 0 : 0;
    v.box(-hx - over, y + j - sag, -d - 1, hx + over - 1, y + j, d, c);
    if (d > 2) v.box(-hx - over + 1, y + j, -d + 1, hx + over - 2, y + j, d - 2, j < 2 ? 0 : C.woodD);
  }
  for (let x = -hx - over; x < hx + over; x++) if (x % 2) v.set(x, y - 1, rows, C.th2), v.set(x, y - 1, -rows - 1, C.th2); // ragged fringe
  v.box(-hx - over, y + rows, -1, hx + over - 1, y + rows + 1, 0, C.th2);
  for (const x of [-hx - over, hx + over - 1]) for (let k = 0; k < 4; k++) v.set(x, y + rows + k, -2 - k, C.woodL), v.set(x, y + rows + k, 1 + k, C.woodL);
}
function lit(v, x, y, z, side) {
  for (let j = -1; j < 5; j++)
    for (let a = -1; a < 5; a++) {
      const f = j < 0 || j > 3 || a < 0 || a > 3;
      const c = f || a === 1 ? C.woodD : C.win;
      side ? v.set(x, y + j, z + a, c) : v.set(x + a, y + j, z, c);
    }
}
function house(k) {
  const v = new Vox(-21, 0, -18, 21, 42, 23);
  const W = [12, 14, 11][k], D = [8, 8, 9][k], F = [7, 5, 9][k], wh = 9;
  for (let x = -W; x < W; x += (W * 2 - 2) / 3) for (const z of [-D, 0, D - 2]) v.box(Math.round(x), 0, z, Math.round(x) + 1, F, z + 1, C.woodD);
  v.box(-W - 2, F, -D - 1, W + 1, F, D + 5, C.woodL);
  v.box(-W, F + 1, -D, W - 1, F + wh, D - 1, C.bam);
  for (let y = F + 1; y <= F + wh; y++)
    for (let a = -W; a < W; a++) if (((a + 40) >> 1) + (y >> 1) & 1) {
      v.set(a, y, D - 1, C.bamD), v.set(a, y, -D, C.bamD);
      if (a >= -D && a < D) v.set(W - 1, y, a, C.bamD), v.set(-W, y, a, C.bamD);
    }
  for (const x of [-W, W - 1]) for (const z of [-D, D - 1]) v.box(x, F + 1, z, x, F + wh, z, C.woodD);
  lit(v, -W + 3, F + 4, D - 1, 0), lit(v, W - 7, F + 4, D - 1, 0), lit(v, -2, F + 4, -D, 0), lit(v, W - 1, F + 4, -2, 1), lit(v, -W, F + 4, -2, 1);
  v.box(-2, F + 1, D - 1, 1, F + 7, D - 1, C.woodD), v.box(-1, F + 1, D - 1, 0, F + 6, D - 1, C.win);
  for (let x = -W - 2; x < W + 2; x++) if (Math.abs(x + 0.5) > 3) v.set(x, F + 3, D + 5, C.wood), x % 4 === 0 && v.box(x, F + 1, D + 5, x, F + 2, D + 5, C.woodD);
  for (const x of [-W - 2, W + 1]) v.box(x, F + 1, D + 5, x, F + wh, D + 5, C.woodD);
  for (let j = 0; j < F; j++) v.box(-3, 0, D + 6 + j, 2, F - 1 - j, D + 6 + j, j & 1 ? C.wood : C.woodL);
  thatch(v, W, D, F + wh + 1, 3);
  // clay jars and firewood under the floor
  for (const x of [-7, -4]) v.ell(x, 1.5, D - 4, 1.6, 2, 1.6, C.clay);
  v.box(4, 0, -4, 8, 2, 1, C.wood);
  return meshVox(v, 0.5, { bottom: false });
}
function stall(seed) {
  const v = new Vox(-12, 0, -9, 12, 22, 9), r = rng(seed), a = CLOTH[seed % 4], b = CLOTH[4];
  for (const x of [-10, 9]) for (const z of [-6, 5]) v.box(x, 0, z, x, 14, z, C.woodD);
  v.box(-9, 4, -3, 8, 5, 4, C.wood), v.box(-9, 0, 4, 8, 3, 4, C.bam);
  for (let j = 0; j < 4; j++) for (let x = -11; x < 11; x++) v.box(x, 15 + j, -8 + j * 2, x, 15 + j, 7 - j * 2, ((x + 12) >> 1) & 1 ? a : b);
  for (let x = -11; x < 11; x++) v.box(x, 13 + (x & 1), 7, x, 14, 7, ((x + 12) >> 1) & 1 ? a : b);
  const goods = seed === 1 ? ['#ffb02e', '#f25f3a', '#fff3d0'] : seed === 2 ? ['#a6462a', '#33231b', '#c98b3a'] : ['#f25f7f', '#ffd23f', '#f7f2ff'];
  const g = goods.map((c) => pal(c));
  for (let x = -8; x < 8; x += 3) for (let z = -2; z < 4; z += 3) v.box(x, 6, z, x + 1, 6 + (r() < 0.5 ? 1 : 0), z + 1, g[Math.floor(r() * 3)]);
  v.box(-1, 12, 0, 0, 13, 1, C.lampC);
  return meshVox(v, 0.36, { bottom: false });
}
const hay = () => small(7, 14, 0.5, (v) => {
  for (let y = 0; y < 11; y++) v.disc(5.6 * Math.pow(1 - y / 11.5, 0.6), y, y, (x, yy, z) => ((x * 3 + yy * 5 + z * 7) & 3 ? C.straw : C.strawD));
  v.box(-1, 10, -1, 0, 12, 0, C.woodD);
});
const fence = () => small(6, 8, 0.4, (v) => {
  for (const x of [-6, -2, 2]) v.box(x, 0, 0, x, 6 - (x & 1), 0, C.woodL);
  v.box(-6, 2, 0, 5, 2, 0, C.bam), v.box(-6, 5, 0, 5, 5, 0, C.bamD);
});
const well = () => small(8, 18, 0.4, (v) => {
  v.disc(6, 0, 4, C.k3), v.disc(6.6, 5, 5, C.s1), v.disc(4.4, 1, 5, 0), v.disc(4.4, 1, 2, C.blue);
  v.box(-7, 0, -1, -7, 14, 0, C.woodD), v.box(6, 0, -1, 6, 14, 0, C.woodD), v.box(-7, 14, -1, 6, 14, 0, C.wood), v.box(-1, 7, -1, 0, 13, 0, C.barkD), v.box(-2, 5, -2, 1, 7, 1, C.woodL);
});

// ---------------------------------------------------------------- boats
function boat(k) {
  const v = new Vox(-6, -2, -19, 6, 34, 19);
  for (let z = -18; z < 18; z++) {
    const t = Math.abs(z + 0.5) / 18, w = Math.max(0.6, 4.4 * Math.pow(1 - t * t, 0.7)), up = Math.round(5 * t ** 3);
    for (let x = -5; x < 5; x++) {
      const a = Math.abs(x + 0.5);
      if (a > w) continue;
      const rim = a > w - 1.2;
      for (let y = -1; y <= (rim ? 3 : 0); y++) v.set(x, y + up, z, y === 3 ? C.woodL : y < 1 ? C.woodD : C.wood);
    }
  }
  if (k === 0) {
    // fisherman with a conical hat and a long pole
    v.box(-1, 1, 10, 0, 4, 11, C.blue), v.box(-2, 5, 10, 1, 8, 11, C.shirt), v.box(-1, 9, 10, 0, 10, 11, C.skin);
    v.disc(2.6, 11, 11, C.cone, 0, 11), v.disc(1.4, 12, 12, C.cone, 0, 11);
    for (let j = 0; j < 20; j++) v.set(2, j - 1, 14 - (j >> 2), C.bam);
    v.box(-2, 1, -6, 1, 2, -1, C.net);
  } else if (k === 1) {
    // rice barge with a woven cabin
    for (let z = -9; z < 5; z++) for (let a = 0; a <= 12; a++) {
      const t = (a / 12) * Math.PI;
      v.set(Math.round(Math.cos(t) * 4 - 0.5), 3 + Math.round(Math.sin(t) * 5), z, (z + a) & 1 ? C.bam : C.bamD);
    }
    v.box(-1, 5, 4, 0, 6, 4, C.lampC);
    v.box(-1, 2, 12, 0, 5, 13, C.clay), v.box(-2, 6, 12, 1, 8, 13, C.shirt), v.box(-1, 9, 12, 0, 10, 13, C.skin), v.box(-1, 11, 12, 0, 11, 13, C.woodD);
  } else {
    // square-rigged sailing boat
    v.box(-1, 1, -2, 0, 30, -1, C.woodL);
    for (let y = 8; y < 29; y++) {
      const w = 5;
      for (let x = -w; x < w; x++) v.set(x, y, 0 + (Math.abs(x + 0.5) < 3 ? 1 : 0), y % 6 === 0 ? C.sail2 : C.sail);
    }
    v.box(-6, 29, 0, 5, 29, 0, C.wood), v.box(-6, 7, 0, 5, 7, 0, C.wood);
    v.box(-1, 2, 11, 0, 5, 12, C.clay), v.box(-2, 6, 11, 1, 8, 12, C.blue), v.box(-1, 9, 11, 0, 10, 12, C.skin), v.disc(2.2, 11, 11, C.cone, 0, 12);
  }
  return meshVox(v, 0.4);
}
const len = (p) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
export class Boats {
  constructor(scene) {
    const mat = voxMat(0.4);
    const geo = [0, 1, 2].map(boat);
    this.L = len(RIVER);
    this.list = [[0, 104, 5, 1.5], [2, 120, -4, 2.1], [1, 190, 4, 1.2], [0, 215, -6, 1.7], [2, 238, 5, 1.9], [0, 160, 0, 1.4]].map(([k, d, off, sp], i) => {
      const m = new THREE.Mesh(geo[k], mat);
      m.castShadow = m.receiveShadow = true;
      m.name = 'boat';
      scene.add(m);
      return { m, d, off, sp: (i % 2 ? -1 : 1) * sp, ph: i * 1.7 };
    });
  }
  update(dt, time, wind) {
    for (const b of this.list) {
      b.d += b.sp * dt * (0.8 + wind * 0.3);
      // boats turn back well before the falls, and before the spring at the other end
      if (b.d > this.L - 70) b.sp = -Math.abs(b.sp);
      if (b.d < 96) b.sp = Math.abs(b.sp);
      let d = b.d, i = 0, l;
      while (d > (l = Math.hypot(RIVER[i + 1][0] - RIVER[i][0], RIVER[i + 1][1] - RIVER[i][1])) && i < RIVER.length - 2) (d -= l), i++;
      const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1], t = d / l;
      const x = ax + (bx - ax) * t - ((bz - az) / l) * b.off, z = az + (bz - az) * t + ((bx - ax) / l) * b.off;
      const yaw = Math.atan2(bx - ax, bz - az) + (b.sp < 0 ? Math.PI : 0);
      b.yaw = b.yaw === undefined ? yaw : b.yaw + Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * Math.min(1, dt * 0.6);
      // sail past the far edge of the slab instead of popping out of view
      const edge = HALF - 4 - Math.max(Math.abs(x), Math.abs(z));
      b.m.visible = edge > -1;
      b.m.scale.setScalar(Math.min(1, Math.max(0.01, edge / 8)));
      b.m.position.set(x, WATER + 0.35 + Math.sin(time * 1.1 + b.ph) * 0.14, z);
      b.m.rotation.set(Math.sin(time * 0.9 + b.ph) * 0.02, b.yaw, Math.sin(time * 1.2 + b.ph * 2) * 0.05);
    }
  }
}

// ---------------------------------------------------------------- build
export function buildNature(scene) {
  const r = rng(777);
  const lights = [], lod = [], chimneys = [];
  const warm = [1.0, 0.58, 0.22];

  // ---- village
  const hl = [[], [], []], fe = [];
  for (const [x, z, q, k] of HOUSES) {
    const y = terrainY(x, z);
    hl[k].push({ x, y, z, r: (q * Math.PI) / 2, s: 0.94, c: new THREE.Color().setScalar(0.94 + r() * 0.12) });
    lights.push([x, z, 14, 0.6, ...warm]);
    solidBox(x - 6.5, z - 5, x + 6.5, z + 5);
    if (k !== 1) chimneys.push([x + 3, y + 14, z]);
    const back = q === 2 ? 1 : -1;
    for (let i = -2; i <= 2; i++) fe.push({ x: x + i * 4.8, z: z + back * 10.6 });
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) if (Math.abs(x + s * 11.6) < HALF - 3) fe.push({ x: x + s * 11.6, z: z + i * 4.8 + back * 4, r: Math.PI / 2 });
  }
  const hm = voxMat(0.5);
  hl.forEach((l, k) => l.length && instanced(scene, house(k), hm, l, { name: 'village house' }));
  const fl = fe.filter((f) => roadDist(f.x, f.z) > 1.4 && Math.abs(f.z) < HALF - 3);
  for (const f of fl) f.y = terrainY(f.x, f.z), block(f.x, f.z, 1.5);
  instanced(scene, fence(), voxMat(0.4), fl, { name: 'fence' });
  const stalls = [
    { x: -16, z: 68, r: 0, k: 1 }, { x: -25, z: 68, r: 0, k: 0 }, { x: 16, z: 68, r: 0, k: 2 }, { x: 25, z: 68, r: 0, k: 1 },
    { x: 68, z: -15, r: Math.PI / 2, k: 0 }, { x: 70, z: 115, r: 0, k: 2 }, { x: 89, z: 130, r: Math.PI, k: 1 },
  ];
  const sm = voxMat(0.36);
  for (const k of [0, 1, 2]) instanced(scene, stall(k), sm, stalls.filter((s) => s.k === k).map((s) => ({ ...s, y: terrainY(s.x, s.z) })), { name: 'market stall' });
  for (const s of stalls) block(s.x, s.z, 5), solidBox(s.x - 3, s.z - 3, s.x + 3, s.z + 3), lights.push([s.x, s.z, 11, 0.8, ...warm]);
  instanced(scene, hay(), voxMat(0.5), [[62, 116, 1], [116, 114, 0.8], [140, 130, 1.1], [44, 128, 0.7]].filter(([x, z]) => roadDist(x, z) > 2).map(([x, z, s]) => (block(x, z, 4), solidBox(x - 2, z - 2, x + 2, z + 2), { x, z, y: terrainY(x, z), s })), { name: 'hay' });
  instanced(scene, well(), voxMat(0.4), [[94, 116]].map(([x, z]) => (block(x, z, 4), solidBox(x - 2, z - 2, x + 2, z + 2), { x, z, y: terrainY(x, z) })), { name: 'well' });

  // ---- trees
  const kinds = {
    rain: [rainTree(3), 7.6], rain2: [rainTree(9), 7.6], acacia: [acacia(5), 4.6], dry: [acacia(12, true), 4.4],
    toddy: [toddy(25, 4), 2.6], toddy2: [toddy(19, 7), 2.6], coco: [coco(20, 2), 3],
  };
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []]));
  const trees = [];
  const clear = (x, z, rad) => {
    if (Math.abs(x) > HALF - rad * 0.7 - 1 || Math.abs(z) > HALF - rad * 0.7 - 1 || isOcc(x, z)) return false;
    for (let i = 0; i < 10; i++) if (isOcc(x + Math.cos(i * 0.628) * rad, z + Math.sin(i * 0.628) * rad)) return false;
    return true;
  };
  const plant = (k, x, z, s) => {
    const shade = 0.88 + r() * 0.24;
    const t = { x, z, y: terrainY(x, z) - 0.3, r: r() * 6.28, s, sy: s * (0.92 + r() * 0.2), c: new THREE.Color(shade * (0.96 + r() * 0.1), shade, shade * 0.95), k };
    lists[k].push(t);
    trees.push(t);
    const big = k.startsWith('rain');
    block(x, z, big ? 5.5 * s : k.startsWith('t') || k === 'coco' ? 1.8 : 3.2 * s);
    solidBox(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  };
  // shade trees of the temple courtyard and the village green
  for (const [x, z] of [[-24, 56], [24, 56], [-56, 24], [56, 24], [-56, -24], [56, -24], [-24, -56], [24, -56]]) plant('acacia', x, z, 0.8);
  for (const [x, z] of [[-41, 30], [41, 30], [-30, -41], [30, -41]]) plant('toddy2', x * 1.35, z * 1.05, 0.72);
  for (const [k, n, gap] of [['rain', 9, 1], ['rain2', 8, 1], ['acacia', 62, 0.5], ['dry', 52, 0.5], ['toddy', 48, 0.6], ['toddy2', 44, 0.6]]) {
    for (let i = 0, t = 0; i < n && t < 5000; t++) {
      const x = (r() - 0.5) * 2 * HALF, z = (r() - 0.5) * 2 * HALF, s = 0.8 + r() * 0.4;
      const grove = fbm(x / 34, z / 34, k[0] === 't' ? 88 : 89, 2);
      if (r() > Math.pow(grove, 2) * 2.6 + 0.04) continue;
      if (riverDist(x, z) < 9 || Math.hypot(x - HILL.x, z - HILL.z) < 14 || !clear(x, z, kinds[k][1] * s * 0.86 + gap)) continue;
      plant(k, x, z, s);
      i++;
      // toddy palms like company
      if (k[0] === 't' && r() < 0.6) for (let j = 0; j < 2; j++) {
        const a = r() * 6.28, X = x + Math.cos(a) * 5, Z = z + Math.sin(a) * 5;
        if (clear(X, Z, 2.4) && riverDist(X, Z) > 9) plant(k, X, Z, s * (0.75 + r() * 0.3)), i++;
      }
    }
  }
  for (let i = 0, t = 0; i < 34 && t < 4000; t++) {
    const x = (r() - 0.5) * 2 * HALF, z = (r() - 0.5) * 2 * HALF, d = riverDist(x, z);
    if (d < 7 || d > 18 || !clear(x, z, 2.6)) continue;
    plant('coco', x, z, 0.85 + r() * 0.35);
    i++;
  }
  const hiM = voxMat(0.5, ['SWAY']), loM = voxMat(1, ['SWAY']);
  for (const k in kinds) if (lists[k].length) lodCells(scene, meshVox(kinds[k][0], 0.5, { bottom: true }), meshVox(halve(kinds[k][0]), 1), hiM, loM, lists[k], lod, `tree ${k}`, 80);

  // ---- ground cover
  const open = (tries, fn) => {
    for (let i = 0; i < tries; i++) {
      const x = (r() - 0.5) * (2 * HALF - 4), z = (r() - 0.5) * (2 * HALF - 4);
      if (!isOcc(x, z)) fn(x, z, terrainY(x, z), fbm(x / 33, z / 33, 141, 3));
    }
  };
  const gold = [], green = [];
  open(9000, (x, z, y, m) => (m > 0.5 || r() < 0.22) && (m > 0.56 && r() < 0.5 ? green : gold).push({ x, y, z, r: r() * 6.3, s: 0.7 + r() * 0.9 }));
  for (let i = 0; i < 900; i++) {
    const x = (r() - 0.5) * 2 * HALF, z = (r() - 0.5) * 2 * HALF, d = riverDist(x, z);
    if (d > 0.4 && d < 4 && r() < 0.8) green.push({ x, y: terrainY(x, z), z, r: r() * 6, s: 1.1 + r() * 0.8 });
  }
  const grass = [
    { m: instanced(scene, tuft(C.g1, C.g2, C.g3), voxMat(0.3), gold, { cast: false, name: 'dry grass' }), n: gold.length },
    { m: instanced(scene, tuft(C.l3, C.l1, C.l2), voxMat(0.3), green, { cast: false, name: 'grass' }), n: green.length },
  ];
  const bl = [], bd = [];
  open(900, (x, z, y, m) => (m > 0.47 || r() < 0.3) && (r() < 0.45 ? bl : bd).push({ x, y: y - 0.2, z, r: r() * 6.3, s: 0.6 + r() * 0.8 }));
  instanced(scene, bush(4), voxMat(0.45), bl, { name: 'shrub' });
  instanced(scene, bush(7, true), voxMat(0.45), bd, { name: 'dry shrub' });
  const cl = [], rl = [], kl = [];
  open(420, (x, z, y, m) => m < 0.5 && r() < 0.32 && cl.push({ x, y: y - 0.1, z, r: r() * 6.3, s: 0.6 + r() * 0.6 }));
  open(420, (x, z, y) => r() < 0.45 && rl.push({ x, y: y - 0.4, z, r: r() * 6.3, s: 0.35 + r() * 0.6 }));
  open(520, (x, z, y) => kl.push({ x, y: y - 0.06, z, r: r() * 6.3, s: 0.7 + r() * 0.5 }));
  instanced(scene, cactus(6), voxMat(0.4), cl, { name: 'cactus' });
  instanced(scene, boulder(6), voxMat(0.5), rl, { name: 'rock' });
  instanced(scene, bricks(3), voxMat(0.34), kl, { cast: false, name: 'loose bricks' });
  const dl = [];
  open(2100, (x, z, y) => dl.push({ x, y: y - 0.25, z, r: r() * 6.3, s: 0.6 + r() * 1.1 }));
  for (const o of HOUSES) for (let i = 0; i < 5; i++) dl.push({ x: o[0] + (r() - 0.5) * 24, z: o[1] + (r() < 0.5 ? -9 : 9.5), r: r() * 6, s: 0.8, y: terrainY(o[0], o[1]) - 0.2 });
  const drifts = instanced(scene, drift(), voxMat(0.6, ['MOUND']), dl, { cast: false, name: 'snow drifts' });

  return { lights, lod, trees, chimneys, stalls, drifts, grass };
}
