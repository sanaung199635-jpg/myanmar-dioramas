// The royal city's defences: 2 x 2 furlongs of red brick wall with battlements, twelve gates
// with working doors, corner towers, four stone bridges over the moat, lamps and lanterns,
// and the golden pagodas with their covered stairway on Mandalay Hill.
import * as THREE from 'three';
import { Vox, meshVox, voxMat, pal, hash2, noise2, rng } from './voxel.js';
import { C, pair, rect, ring, carved, tier, finial, pyatthat, column, instanced, place, lionGeo } from './build.js';
import { G0, WATER, WALL, WT, GATES, BRIDGE, M0, M1, PEAK, KNOLLS, STAIR, deck, terrainY, solidBox, block } from './terrain.js';

const B = {
  a: pal('#983529'), b: pal('#862b23'), c: pal('#a64334'), d: pal('#6c221d'), e: pal('#b3503c'), moss: pal('#6f7a3a'), mossD: pal('#566330'), cap: pal('#a5574a'),
  st: pal('#c2beb4'), st2: pal('#b0aca1'), st3: pal('#d2cec4'), stD: pal('#918c80'),
};
const WH = 28; // wall height in voxels, before the battlements
/** red brick laid in courses, each brick its own shade, moss low down */
function brick(x, y, z, seed = 0) {
  const n = hash2(Math.floor((x + (y & 1) * 1.5 + z) / 3), y, 17 + seed);
  const m = noise2((x + z) / 9 + seed, y / 7, 33);
  if (y < 8 && m > 0.55 + y * 0.035) return n < 0.5 ? B.moss : B.mossD;
  if (m > 0.8) return B.d;
  return n < 0.4 ? B.a : n < 0.62 ? B.b : n < 0.82 ? B.c : n < 0.92 ? B.e : B.d;
}
/** one 8-unit bay of wall; the outside faces +z */
function wallBay(seed) {
  const v = new Vox(-8, 0, -8, 8, 40, 9);
  const T = WT * 2;
  for (let y = 0; y < WH; y++) for (let x = -8; x < 8; x++) {
    const batter = y < 4 ? 1 : 0; // a wider foot
    for (let z = -T - batter; z < T + batter; z++) if (z < -T - batter + 2 || z >= T + batter - 2 || y > WH - 2) v.set(x, y, z, brick(x + seed * 16, y, z > 0 ? 1 : 40, seed));
      else v.set(x, y, z, B.b);
  }
  // string courses and the wall walk
  v.box(-8, WH - 6, T, 7, WH - 6, T, B.e), v.box(-8, WH - 1, T, 7, WH - 1, T, B.cap), v.box(-8, 12, T, 7, 12, T, B.c);
  for (let x = -8; x < 8; x += 2) v.set(x, WH - 2, T, B.d);
  // battlements: stepped merlons outside, a low kerb inside
  for (let x = -8; x < 8; x++) {
    const p = (x + 8) % 8;
    for (let z = T - 3; z < T; z++) {
      v.set(x, WH, z, brick(x, WH, 1, seed));
      if (p > 0 && p < 7) for (let y = WH + 1; y < WH + 5; y++) v.set(x, y, z, brick(x, y, 1, seed));
      if (p > 1 && p < 6) v.set(x, WH + 5, z, B.c);
      if (p > 2 && p < 5) v.set(x, WH + 6, z, B.e);
    }
    v.set(x, WH, -T, B.c), x % 4 === 0 && v.set(x, WH + 1, -T, B.c);
  }
  // a few bricks have weathered out
  const r = rng(seed * 77 + 5);
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(r() * 14) - 8, y = 9 + Math.floor(r() * 14);
    v.box(x, y, T - 1, x + 2, y, T - 1, B.d);
  }
  return meshVox(v, 0.5, { bottom: false });
}

/** brick gate block with an arched way through; hw: half opening in voxels */
function gateBlock(hw, W, H) {
  const v = new Vox(-W - 4, 0, -12, W + 4, H + 14, 12), T = 9;
  for (let y = 0; y < H; y++) for (let x = -W; x < W; x++) for (let z = -T; z < T; z++) {
    const skin = x < -W + 2 || x >= W - 2 || z < -T + 2 || z >= T - 2 || y > H - 2;
    v.set(x, y, z, skin ? brick(x + 200, y, Math.abs(z) >= T - 2 ? 1 : z) : B.b);
  }
  const ah = Math.round(hw * 1.5) + 13; // height of the opening
  const open = (y) => {
    const s = ah - hw;
    return y < s ? hw : Math.floor(hw * Math.sqrt(Math.max(0, 1 - ((y - s) / hw) ** 2)));
  };
  for (let y = 0; y < ah; y++) {
    const w = open(y + 0.5);
    for (let x = 0; x < w; x++) for (let z = -T; z < T; z++) pair(v, 0, x, y, z, 0);
    // gilt arch frame with a carved rim
    for (const z of [T, -T - 1]) {
      pair(v, 0, w, y, z, C.gold), pair(v, 0, w + 1, y, z, y % 3 ? C.deep : C.goldHi), pair(v, 0, w + 2, y, z, C.gold);
    }
  }
  for (const z of [T, -T - 1]) {
    for (let x = 0; x < hw + 3; x++) pair(v, 0, x, ah, z, C.goldHi), pair(v, 0, x, ah + 1, z, x % 2 ? C.gold : C.deep);
    // flame crest above the arch
    for (let j = 0; j < 10 && ah + 2 + j < H + 4; j++) {
      const w = Math.max(1, Math.round((hw - 1) * Math.pow(1 - j / 10, 0.8)));
      for (let x = 0; x < w; x++) pair(v, 0, x, ah + 2 + j, z, x >= w - 1 ? C.goldHi : (x + j) % 3 ? C.red : C.gold);
    }
    // corner piers
    for (const x of [W - 4, -W]) v.box(x, 0, z, x + 3, H - 1, z, B.e), v.box(x, H - 4, z, x + 3, H - 4, z, C.gold), v.box(x, 2, z, x + 3, 2, z, B.cap);
  }
  // floor, cornice, merlons
  v.box(-hw, 0, -T - 1, hw - 1, 0, T, C.greyD);
  rect(v, 0, 0, W + 1, T + 2, H - 1, H - 1, B.cap);
  ring(v, 0, 0, W + 1, T + 2, H, H + 4, (i, j) => (j === 0 ? B.c : i % 6 < 4 ? (j < 4 || i % 6 === 1 || i % 6 === 2 ? B.a : 0) : 0));
  return { v, ah, open };
}
/** timber pavilion that crowns a gate: columns, then n roofs */
function gateHouse(W, n, w0, base) {
  const v = new Vox(-W - 6, 0, -18, W + 6, 150, 18);
  rect(v, 0, 0, W, 9, 0, 1, C.teakL);
  carved(v, 0, 0, W - 4, 6, 2, base, 8);
  for (let i = 0; i <= 4; i++) for (const z of [-8, 6]) column(v, Math.round(-W + 1 + (i * (W * 2 - 4)) / 4), z, 2, base);
  rect(v, 0, 0, W, 8, base + 1, base + 1, C.redD);
  tier(v, 0, 0, base + 2, W + 3, 12, { rise: 5, inset: 6, orn: 4 });
  carved(v, 0, 0, W - 5, 6, base + 7, 5, 6);
  tier(v, 0, 0, base + 12, W - 1, 10, { rise: 4, inset: 5 });
  pyatthat(v, 0, 0, base + 16, w0, n, { band: 6, rise: 5, top: 10 + n * 3, R: 4 });
  return v;
}
/** one door leaf, hinged along x = 0, reaching towards +x */
function leafGeo(w, h, open) {
  const v = new Vox(0, 0, -2, w + 1, h + 1, 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (w - x > open(y + 0.5)) continue; // the arch trims the hinge side
    v.set(x, y, -1, C.deep), v.set(x, y, 0, x % 4 === 0 ? C.redD : C.deep);
    if (y % 9 === 1) v.set(x, y, 1, C.bronzeD), v.set(x, y, -2, C.bronzeD);
    if (y % 9 > 2 && y % 3 === 2 && x % 3 === 1) v.set(x, y, 1, C.bronze), v.set(x, y, -2, C.bronze); // studs
  }
  v.box(w - 2, 14, 1, w - 2, 17, 1, C.gold), v.box(w - 2, 14, -2, w - 2, 17, -2, C.gold);
  return meshVox(v, 0.5);
}

/** bastion that carries the corner towers and the small wall pavilions */
function bastion(h, H) {
  const v = new Vox(-h - 2, 0, -h - 2, h + 2, H + 12, h + 2);
  for (let y = 0; y < H; y++) for (let x = -h; x < h; x++) for (let z = -h; z < h; z++) {
    const e = Math.min(x + h, h - 1 - x, z + h, h - 1 - z);
    v.set(x, y, z, e < 2 ? brick(e === 0 && (z === -h || z === h - 1) ? x : z + 60, y, 1, 3) : B.b);
  }
  v.sq(h + 1, H - 1, H - 1, B.cap), v.edge(h, H - 6, H - 6, B.e), v.edge(h + 1, 0, 2, B.d);
  v.edge(h + 1, H, H + 4, (i, y) => {
    const p = (i + 600) % 6;
    return y === H ? B.c : p < 4 && (y < H + 4 || p === 1 || p === 2) ? B.a : 0;
  });
  return v;
}
function pavilion(w, n, posts = 12) {
  const v = new Vox(-w - 8, 0, -w - 8, w + 8, 110, w + 8);
  v.sq(w, 0, 1, C.teakL);
  for (const a of [-w + 1, w - 3]) for (const b of [-w + 1, w - 3]) column(v, a, b, 2, posts);
  if (w > 9) for (const a of [-w + 1, w - 3]) column(v, a, -1, 2, posts), column(v, -1, a, 2, posts);
  v.sq(2, posts - 3, posts - 1, C.lamp);
  v.sq(w, posts + 1, posts + 1, C.redD);
  tier(v, 0, 0, posts + 2, w + 4, w + 4, { rise: 5, inset: 6, orn: 4 });
  pyatthat(v, 0, 0, posts + 7, Math.round(w * 0.72), n, { band: 5, rise: 4, top: 8 + n * 3, R: 4 });
  return v;
}

/** arched stone bridge along z, modelled from the wall (z = 0) outwards to the far bank */
function bridgeGeo() {
  const L = (BRIDGE.b - BRIDGE.a) * 2, W = BRIDGE.half * 2, y0 = Math.floor(WATER - 5);
  const v = new Vox(-W - 3, y0 * 2, -2, W + 3, 60, L + 2);
  const stone = (x, y, z) => {
    const n = hash2(Math.floor((x + (y & 1) * 2 + z) / 4), y >> 1, 9);
    return n < 0.4 ? B.st : n < 0.7 ? B.st2 : n < 0.93 ? B.st3 : B.stD;
  };
  const mid = (LANE_ - BRIDGE.a) * 2;
  for (let z = 0; z < L; z++) {
    const r = BRIDGE.a + (z + 0.5) / 2, top = Math.round(deck(r) * 2);
    for (let x = -W; x < W; x++) for (let y = y0 * 2; y < top; y++) {
      // three arches: boats take the wide one in the middle
      let hole = false;
      const d = Math.abs(z + 0.5 - mid);
      if (d < 14) hole = y < WATER * 2 + 18.5 * Math.sqrt(1 - (d / 14.5) ** 2);
      for (const c of [-20.5, 20.5]) {
        const q = Math.abs(z + 0.5 - mid - c);
        if (q < 4) hole = y < WATER * 2 + 4 + 5 * Math.sqrt(1 - (q / 4.2) ** 2);
      }
      if (r < M0 - 1 || r > M1 + 1) hole = y < G0 * 2 - 1;
      if (hole) continue;
      const deckC = y === top - 1;
      const worn = hash2(x >> 1, z >> 1, 4);
      v.set(x, y, z, deckC ? (Math.abs(x + 0.5) > W - 3 ? B.st3 : Math.abs(Math.abs(x + 0.5) - 5.5) < 1 && worn < 0.5 ? B.stD : stone(x, 2, z)) : Math.abs(x + 0.5) > W - 2 ? stone(z, y, 0) : B.st2);
    }
    // white railing that follows the curve
    for (const x of [-W, W - 1]) {
      const p = z % 8;
      if (p === 0 || p === 1) v.box(x - (x < 0 ? 0 : 1), top, z, x + (x < 0 ? 1 : 0), top + 6, z, C.white), v.box(x - (x < 0 ? 0 : 1), top + 7, z, x + (x < 0 ? 1 : 0), top + 7, z, C.gold);
      else v.set(x, top + 4, z, C.white), v.set(x, top + 5, z, C.ivory), v.set(x, top, z, C.ivory), p % 2 && v.box(x, top + 1, z, x, top + 3, z, C.ivory);
    }
  }
  // cutwaters in front of the piers, voussoirs around the great arch
  for (const c of [-15.5, 15.5]) for (let k = 0; k < 3; k++) for (let y = y0 * 2; y < WATER * 2 + 7 - k; y++) for (const s of [1, -1]) v.box(s > 0 ? W + k : -W - 1 - k, y, Math.round(mid + c - 1.5 + k * 0.5), s > 0 ? W + k : -W - 1 - k, y, Math.round(mid + c + 1.5 - k * 0.5), B.st2);
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI, z = Math.round(mid + Math.cos(a) * 14.6 - 0.5), y = Math.round(WATER * 2 + Math.sin(a) * 18.6);
    for (const x of [-W - 1, W]) v.set(x, y, z, i % 4 < 2 ? C.white : B.stD);
  }
  return meshVox(v, 0.5);
}
const LANE_ = (M0 + M1) / 2;

function lampGeo() {
  const v = new Vox(-4, 0, -4, 4, 34, 4);
  v.sq(3, 0, 1, C.ivory), v.sq(2, 2, 3, C.white), v.sq(1, 4, 20, C.gold), v.sq(2, 12, 12, C.goldHi), v.sq(2, 5, 5, C.goldLo);
  v.sq(2, 20, 20, C.goldHi), v.sq(2, 21, 24, C.lamp), v.sq(3, 25, 25, C.gold), v.sq(2, 26, 26, C.goldLo), v.sq(1, 27, 29, C.goldHi);
  return meshVox(v, 0.25, { bottom: false });
}
/** hanging lantern; k = material: everyday gold glass or festival red silk */
function lanternGeo(c) {
  const v = new Vox(-4, -10, -4, 4, 5, 4);
  v.box(-1, 0, -1, 0, 4, 0, C.goldLo), v.sq(2, -1, 0, C.gold), v.sq(3, -2, -2, C.deep), v.sq(3, -6, -3, c), v.sq(4, -5, -4, c), v.sq(3, -7, -7, C.gold), v.sq(1, -10, -8, C.goldLo);
  return meshVox(v, 0.26);
}
function stupaGeo(R, Ht) {
  const v = new Vox(-R * 2, 0, -R * 2, R * 2, Ht + 6, R * 2);
  let y = 0;
  for (let k = 0; k < 4; k++) v.sq(Math.round(R * (1.75 - k * 0.22)), y, y + 2, k % 2 ? C.gold : k ? C.goldLo : C.white), v.sq(Math.round(R * (1.75 - k * 0.22)) + (k ? 0 : 1), y + 2, y + 2, C.goldHi), (y += 3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) finial(v, Math.round(a * R * 1.4), Math.round(b * R * 1.4), 3, Math.max(1.4, R * 0.24), Math.round(Ht * 0.24));
  const bh = Math.round(Ht * 0.3);
  for (let j = 0; j < bh; j++) {
    const t = j / bh, r = t < 0.12 ? R * 1.08 : R * (1 - 0.12 * t - 0.45 * Math.pow(Math.max(0, (t - 0.25) / 0.75), 2));
    v.disc(r, y + j, y + j, Math.abs(t - 0.5) < 0.06 ? C.goldHi : t < 0.12 ? C.goldHi : C.gold);
  }
  finial(v, 0, 0, y + bh, R * 0.55, Ht - y - bh);
  return meshVox(v, 0.5, { bottom: false });
}
/** the hilltop temple: white arcades under golden roofs around a tall stupa */
function summitGeo() {
  const v = new Vox(-20, 0, -20, 20, 74, 20);
  v.sq(18, 0, 1, C.greyD), v.sq(17, 2, 3, C.white), v.sq(18, 4, 4, C.gold);
  v.four(() => {
    for (let x = -15; x < 15; x += 6) v.box(x, 5, 13, x + 1, 14, 14, C.white), v.box(x - 1, 14, 13, x + 2, 14, 14, C.gold);
    v.box(-16, 15, 11, 15, 16, 15, C.deep);
    for (let j = 0; j < 4; j++) v.box(-16 + j, 17 + j, 11, 15 - j, 17 + j, 16 - j, j ? C.roof : C.gold);
    for (let x = -15; x < 16; x += 4) v.set(x, 18, 16, C.goldHi);
  });
  for (const a of [-14, 14]) for (const b of [-14, 14]) finial(v, a, b, 19, 3, 16);
  for (let k = 0; k < 3; k++) v.sq(10 - k * 2, 5 + k * 5, 9 + k * 5, k % 2 ? C.gold : C.white), v.sq(11 - k * 2, 9 + k * 5, 9 + k * 5, C.goldHi);
  for (let j = 0; j < 16; j++) {
    const t = j / 16;
    v.disc(t < 0.15 ? 8 : 7.4 * (1 - 0.12 * t - 0.4 * t * t), 20 + j, 20 + j, t < 0.15 || j === 8 ? C.goldHi : C.gold);
  }
  finial(v, 0, 0, 36, 5, 34);
  return meshVox(v, 0.5, { bottom: false });
}
/** one step of the covered stairway */
function stairBay() {
  const v = new Vox(-6, -6, -5, 6, 18, 5);
  v.box(-4, -6, -4, 3, 0, 3, C.white), v.box(-5, 1, -4, -5, 3, 3, C.ivory), v.box(4, 1, -4, 4, 3, 3, C.ivory);
  for (const x of [-5, 4]) v.box(x, 1, -1, x, 9, 0, C.white);
  v.box(-5, 10, -5, 4, 10, 4, C.gold), v.box(-4, 11, -5, 3, 11, 4, C.roofL), v.box(-3, 12, -5, 2, 12, 4, C.roof), v.box(-1, 13, -5, 0, 13, 4, C.gold);
  return meshVox(v, 0.5);
}

// ---------------------------------------------------------------- gates, as things that move
const turn = (s, x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][s]; // quarter turns of the front side
export class Gate {
  constructor(g, hinge, w) {
    Object.assign(this, g, { hinge, w, open: 0, want: 0, speed: 0.2 });
  }
  toggle() {
    this.want = this.want > 0.5 ? 0 : 1;
    this.hold = 12; // seconds before traffic may open it again
    return this.want > 0.5;
  }
  step(dt) {
    if (this.hold > 0) this.hold -= dt;
    const d = this.want - this.open;
    this.moving = Math.abs(d) > 1e-3;
    if (!this.moving) return (this.open = this.want);
    this.open += Math.sign(d) * Math.min(Math.abs(d), dt * this.speed);
    // heavy timber: slow to start, slow to stop
    const k = this.open * this.open * (3 - 2 * this.open);
    this.hinge[0].rotation.y = k * 1.62;
    this.hinge[1].rotation.y = -k * 1.62;
  }
}

export function buildCity(scene) {
  const brickM = voxMat(0.5, ['BRICK'], { age: 0.85 }), wood = voxMat(0.5, ['FLOOD']), stoneM = voxMat(0.5, ['BRICK'], { age: 0.35 });
  const lights = [], warm = [1.0, 0.6, 0.24];

  // ---------------------------------------------------------------- walls
  const bays = [[], [], []], pav = [], lanterns = [];
  const skip = (t) => GATES.some((g) => Math.abs(t - g) < (g ? 11 : 15)) || Math.abs(t) > 72.5;
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < 20; i++) {
      const t = -76 + i * 8;
      if (GATES.some((g) => Math.abs(t - g) < (g ? 7 : 8))) continue; // the gateways stay open
      const [x, z] = turn(s, t, WALL);
      bays[(i * 7 + s * 3) % 3].push({ x, y: G0, z, r: (s * Math.PI) / 2 });
    }
    for (const t of [-23, 23]) {
      const [x, z] = turn(s, t, WALL);
      pav.push({ x, y: G0 + WH / 2, z, r: (s * Math.PI) / 2 });
    }
    // lanterns on both faces of the wall
    for (let i = 0; i < 39; i++) {
      const t = -76 + i * 4;
      if (skip(t)) continue;
      for (const o of [1, -1]) {
        if (o < 0 && i % 2) continue;
        const [x, z] = turn(s, t, WALL + o * (WT + 1.1));
        lanterns.push({ x, y: G0 + 11.2, z, out: o, i });
      }
    }
  }
  bays.forEach((l, k) => instanced(scene, wallBay(k + 1), brickM, l, { name: 'city wall' }));
  const pv = new Vox(-9, 0, -9, 9, 3, 9);
  pv.sq(8, 0, 1, B.cap), pv.sq(9, 2, 2, C.gold);
  instanced(scene, meshVox(pv, 0.5), brickM, pav, { name: 'wall pavilion base' });
  const small = meshVox(pavilion(7, 1, 9), 0.5);
  instanced(scene, small, wood, pav.map((p) => ({ ...p, y: p.y + 1.4 })), { name: 'wall pavilion' });

  // ---------------------------------------------------------------- corner towers
  const cs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => ({ x: a * WALL, y: G0, z: b * WALL }));
  const TH = 38;
  instanced(scene, meshVox(bastion(17, TH), 0.5, { bottom: false }), brickM, cs, { name: 'corner bastion' });
  instanced(scene, meshVox(pavilion(13, 2, 12), 0.5), wood, cs.map((c) => ({ ...c, y: G0 + TH / 2 })), { name: 'corner tower' });
  for (const c of cs) solidBox(c.x - 8.5, c.z - 8.5, c.x + 8.5, c.z + 8.5), lights.push([c.x, c.z, 17, 0.5, ...warm]);

  // ---------------------------------------------------------------- twelve gates
  const kinds = {
    front: { hw: 13, W: 29, H: 42, n: 3, w0: 13, base: 12 },
    main: { hw: 13, W: 27, H: 40, n: 2, w0: 12, base: 10 },
    side: { hw: 8, W: 20, H: 33, n: 1, w0: 9, base: 7 },
  };
  const gates = [];
  for (const k in kinds) {
    const o = kinds[k], list = [];
    for (let s = 0; s < 4; s++) for (const g of GATES) {
      const kind = g ? 'side' : s === 0 ? 'front' : 'main';
      if (kind !== k) continue;
      const [x, z] = turn(s, g, WALL);
      list.push({ x, y: G0, z, r: (s * Math.PI) / 2, side: s, along: g, kind });
    }
    const b = gateBlock(o.hw, o.W, o.H);
    instanced(scene, meshVox(b.v, 0.5), brickM, list, { name: 'gate' });
    instanced(scene, meshVox(gateHouse(o.W - 2, o.n, o.w0, o.base), 0.5), wood, list.map((l) => ({ ...l, y: G0 + o.H / 2 })), { name: 'gate pavilion' });
    const leaf = leafGeo(o.hw, b.ah, b.open), leafM = voxMat(0.5);
    for (const l of list) {
      const root = new THREE.Group();
      root.position.set(l.x, G0, l.z);
      root.rotation.y = l.r;
      root.name = 'gate doors';
      const hinge = [1, -1].map((q) => {
        const h = new THREE.Group();
        h.position.set((-q * o.hw) / 2, 0, 1.2);
        const m = new THREE.Mesh(leaf, leafM);
        if (q < 0) m.rotation.y = Math.PI; // the same leaf, turned to face its twin
        m.castShadow = m.receiveShadow = true;
        m.name = 'gate door';
        h.add(m);
        root.add(h);
        return h;
      });
      scene.add(root);
      gates.push(new Gate({ x: l.x, z: l.z, side: l.side, along: l.along, kind: k, r: l.r, top: o.H / 2 + 34 }, hinge, o.hw / 2));
      const [nx, nz] = turn(l.side, 0, 1);
      for (const q of [8, -8]) lights.push([l.x + nx * q, l.z + nz * q, k === 'side' ? 13 : 18, 0.85, ...warm]);
      // keep the piers solid, leave the way through to the doors
      const hw = o.hw / 2, wide = o.W / 2 + 0.5;
      for (const q of [1, -1]) {
        const [ax, az] = turn(l.side, l.along + q * hw, WALL - 4.6), [bx, bz] = turn(l.side, l.along + q * wide, WALL + 4.6);
        solidBox(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      }
    }
  }
  const front = gates.find((g) => g.kind === 'front');

  // ---------------------------------------------------------------- bridges
  const bg = bridgeGeo(), bl = [];
  for (let s = 0; s < 4; s++) {
    const [x, z] = turn(s, 0, BRIDGE.a);
    bl.push({ x, y: 0, z, r: (s * Math.PI) / 2 });
    for (const q of [1, -1]) {
      const [ax, az] = turn(s, q * BRIDGE.half, BRIDGE.a), [bx, bz] = turn(s, q * (BRIDGE.half + 0.4), BRIDGE.b - 1);
      solidBox(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
    }
  }
  const bridges = instanced(scene, bg, stoneM, bl, { name: 'stone bridge' });

  // ---- lamps and lions along them
  const posts = [], lions = [];
  for (let s = 0; s < 4; s++) {
    for (const q of [1, -1]) {
      for (const r of [91, 97.5, 104.5, 111]) {
        const [x, z] = turn(s, q * 8.7, r);
        posts.push({ x, y: deck(r) - 0.2, z });
      }
      for (const [a, r, f] of [[10.8, 115.6, 0], [10.4, 87, 0]]) {
        const [x, z] = turn(s, q * a, r);
        lions.push({ x, y: G0, z, r: (s * Math.PI) / 2 + f, s: 0.85 });
      }
      for (const g of [-46, 46]) {
        const [x, z] = turn(s, g + q * 7, 87);
        lions.push({ x, y: G0, z, r: (s * Math.PI) / 2, s: 0.72 });
      }
    }
    // along the promenade and the inner road
    for (let t = -108; t <= 108; t += 18) if (Math.abs(t) > 12) {
      const [x, z] = turn(s, t, 115.6);
      posts.push({ x, y: G0, z });
    }
    for (const t of [-57, -35, -13, 13, 35, 57]) {
      const [x, z] = turn(s, t, 63.6);
      posts.push({ x, y: G0, z });
    }
  }
  const lg = lampGeo();
  instanced(scene, lg, voxMat(0.25), posts, { name: 'lamp post' });
  for (const p of posts) lights.push([p.x, p.z, 11, p.y > G0 + 0.5 ? 0.3 : 0.75, ...warm]); // the white bridges need less
  instanced(scene, lionGeo(), voxMat(0.26), lions, { name: 'stone lion' });
  for (const l of lions) solidBox(l.x - 1.5, l.z - 1.5, l.x + 1.5, l.z + 1.5);

  // ---------------------------------------------------------------- lanterns: gold every night, red for the festival
  const lm = voxMat(0.26);
  instanced(scene, lanternGeo(C.lamp), lm, lanterns.filter((l) => l.i % 2 === 0), { cast: false, name: 'wall lantern' });
  const festL = lanterns.filter((l) => l.i % 2 === 1).map((l) => ({ ...l, s: 1.25 }));
  for (const l of lanterns) if (l.i % 2 === 0) lights.push([l.x, l.z, 8, 0.55, ...warm]);
  const fest = instanced(scene, lanternGeo(C.fest), lm, festL, { cast: false, name: 'festival lantern' });
  fest.visible = false;

  // ---------------------------------------------------------------- Mandalay Hill
  const hillM = voxMat(0.5, ['FLOOD']);
  place(scene, summitGeo(), hillM, PEAK.x, PEAK.h, PEAK.z, 'hilltop pagoda');
  lights.push([PEAK.x, PEAK.z, 16, 0.9, ...warm]);
  const st = [];
  KNOLLS.forEach(([x, z], i) => (st.push({ x, y: terrainY(x, z), z, s: [1, 1.05, 0.82][i] }), lights.push([x, z, 10, 0.8, ...warm])));
  for (const [x, z] of [[-166, -139], [-139, -166], [-128, -152], [-166, -92], [-94, -165]]) st.push({ x, y: terrainY(x, z), z, s: 0.55 }), block(x, z, 4);
  instanced(scene, stupaGeo(7, 40), hillM, st, { name: 'hill pagoda' });
  const sb = [];
  for (let i = 0; i + 1 < STAIR.length; i++) {
    const [ax, az] = STAIR[i], [bx, bz] = STAIR[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 2.1);
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      sb.push({ x, y: terrainY(x, z), z, r: Math.atan2(bx - ax, bz - az), s: 0.9 });
    }
  }
  instanced(scene, stairBay(), voxMat(0.5), sb, { name: 'hill stairway' });
  for (const q of [-1, 1]) block(STAIR[0][0], STAIR[0][1] + q * 4, 2);
  instanced(scene, lionGeo(), voxMat(0.26), [-1, 1].map((q) => ({ x: STAIR[0][0] + 2, y: terrainY(STAIR[0][0] + 2, STAIR[0][1] + 4 + q * 2.4), z: STAIR[0][1] + 4 + q * 2.4, r: 0.9, s: 1 })), { name: 'stone lion' });

  const eaves = [[-16, 88.5, 16, 88.5, G0 + 28], [88.5, -15, 88.5, 15, G0 + 27], [73, 91, 91, 91, G0 + 26.5], [91, 73, 91, 91, G0 + 26.5]];
  return { gates, front, bridges, lights, fest, festL, eaves, wood: [wood, hillM] };
}
export { turn };
