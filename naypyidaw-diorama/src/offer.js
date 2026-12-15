// What visitors offer: lotus and yellow flowers that come down and gather into bouquets on the
// left stand before the throne, and little lamps that keep burning on the right one.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW } from './voxel.js';
import { C, place } from './build.js';
import { BUD, TERR_Y, solidBox, blockBox } from './terrain.js';

const Z = BUD.z + 33, X = 22.5; // middle of the two stands
const TIERS = [[2.1, 1], [0.1, 2.25], [-1.9, 3.5]]; // depth from the middle, height
const leaf = pal('#4f8a4a'), leafD = pal('#2f6339'), stem = pal('#6d9a50'), seed = pal('#e8c24c');
const HUES = {
  white: ['#fffdf6', '#f3efe2', '#dfe6d4'],
  pink: ['#f9b7cc', '#f08bae', '#ffdfe8'],
  red: ['#d8465c', '#b02a44', '#ee8090'],
  yellow: ['#f7cf3f', '#e5a91f', '#ffe78a'],
};
export const FLOWERS = Object.keys(HUES);

function standGeo() {
  const v = new Vox(-32, 0, -14, 32, 18, 14);
  for (const [k, [z, y]] of TIERS.entries()) {
    const z1 = z * 4 + 5, top = y * 4;
    v.box(-28, 0, -12, 27, top - 1, z1, k ? C.white : C.ivory);
    v.box(-28, top - 2, z1, 27, top - 2, z1, C.gold), v.box(-29, top - 1, -13, 28, top - 1, z1 + 1, C.ivory);
    for (let x = -25; x < 25; x += 7) v.box(x, top - 4, z1, x + 3, top - 4, z1, C.goldLo);
  }
  return meshVox(v, 0.25, { bottom: false });
}
function flowerGeo(hues, wide) {
  const [a, b, c] = hues.map((h) => pal(h));
  const v = new Vox(-6, -2, -6, 6, 14, 6);
  v.box(0, -2, 0, 0, 6, 0, stem);
  v.box(-3, 2, 0, -1, 2, 1, leaf), v.box(1, 3, -1, 3, 3, 0, leafD);
  if (wide) {
    // a marigold: a dense round head
    v.ell(0.5, 8.5, 0.5, 4, 2.6, 4, (x, y, z) => ((x * 3 + y * 5 + z * 7) & 3 ? a : b)), v.box(0, 10, 0, 1, 11, 1, c);
  } else {
    // a lotus: cupped rings of petals, paler at the tips
    const ring = (r, y, n, off, col, tip) => {
      for (let i = 0; i < n; i++) {
        const an = ((i + off) / n) * Math.PI * 2, x = Math.round(Math.cos(an) * r), z = Math.round(Math.sin(an) * r);
        v.box(x, y, z, x, y + 1, z, col), v.box(Math.round(Math.cos(an) * (r + 0.7)), y + 2, Math.round(Math.sin(an) * (r + 0.7)), Math.round(Math.cos(an) * (r + 0.7)), y + 3, Math.round(Math.sin(an) * (r + 0.7)), tip);
      }
    };
    v.disc(2, 6, 6, b), v.disc(1.2, 7, 8, seed);
    ring(3.4, 6, 10, 0, b, a), ring(2.2, 8, 8, 0.5, a, c), ring(1.3, 9, 5, 0.2, a, c);
  }
  return meshVox(v, 0.12, { bottom: false });
}
function vaseGeo() {
  const v = new Vox(-5, 0, -5, 5, 8, 5);
  v.disc(2.4, 0, 0, C.gold), v.disc(3.6, 1, 4, C.white), v.disc(2.6, 5, 5, C.ivoryD), v.disc(3.2, 6, 6, C.gold), v.disc(2.2, 6, 6, leafD);
  return meshVox(v, 0.12, { bottom: false });
}
function lampGeo() {
  const v = new Vox(-5, 0, -5, 5, 14, 5), f = pal('#ffb347', { e: 1, g: GLOW.FLAME, s: 0 }), h = pal('#ffe9b0', { e: 1, g: GLOW.FLAME, s: 0 });
  v.disc(2.6, 0, 0, C.goldLo), v.sq(1, 1, 2, C.gold), v.disc(3.6, 3, 3, C.gold), v.disc(4, 4, 4, C.goldHi), v.disc(3, 4, 4, C.bronzeD);
  v.box(0, 5, 0, 0, 5, 0, C.bronzeD), v.sq(1, 6, 8, f), v.box(-1, 9, 0, 0, 10, 0, h), v.box(0, 11, 0, 0, 11, 0, h);
  return meshVox(v, 0.12, { bottom: false });
}

const PER = 7, CAP = 252;
const smooth = (t) => t * t * (3 - 2 * t);

export class Offerings {
  constructor(scene) {
    const marble = voxMat(0.25, ['MARBLE']);
    for (const s of [-1, 1]) {
      place(scene, standGeo(), marble, s * X, TERR_Y, Z, 'offering stand');
      solidBox(s * X - 7.4, Z - 3.4, s * X + 7.4, Z + 3.8), blockBox(s * X - 8, Z - 4, s * X + 8, Z + 4, 2);
    }
    // 36 vases, twelve on each step; a bouquet is seven flowers
    this.vases = [];
    for (const [z, y] of TIERS) for (let i = 0; i < 12; i++) this.vases.push([-X + (i - 5.5) * 1.12, TERR_Y + y, Z + z + (i % 2 ? 0.3 : -0.3)]);
    this.vases.sort((a, b) => Math.abs(a[0] + X) - Math.abs(b[0] + X) + (b[2] - a[2]) * 0.4); // from the middle outwards
    const mat = voxMat(0.12);
    const make = (geo, n, name) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.name = name;
      scene.add(m);
      return m;
    };
    this.O = new THREE.Object3D();
    this.jar = make(vaseGeo(), this.vases.length, 'vases');
    this.vases.forEach((p, i) => this.put(this.jar, i, p[0], p[1], p[2], 0, 0, 0, 1));
    this.jar.count = this.vases.length;
    this.mesh = FLOWERS.map((k) => make(flowerGeo(HUES[k], k === 'yellow'), CAP, `offered ${k}`));
    this.free = FLOWERS.map(() => []); // places in the meshes whose flower was taken away
    this.flowers = [];
    this.given = this.turn = 0;
    this.seats = [];
    for (const [z, y] of TIERS) for (let i = 0; i < 12; i++) for (const q of [-0.45, 0.6]) this.seats.push([X + (i - 5.5) * 1.12 + (q > 0 ? 0.3 : 0), TERR_Y + y, Z + z + q]);
    this.seats.sort((a, b) => Math.abs(a[0] - X) - Math.abs(b[0] - X) + (b[2] - a[2]) * 0.4);
    this.lampM = make(lampGeo(), this.seats.length, 'offered lamps');
    this.lamps = [];
    this.lit = 0;
    // others were here before: a few bouquets and lamps already stand
    for (let i = 0; i < 73; i++) this.flower(FLOWERS[(i * 5 + (i >> 2)) % 4], true);
    for (let i = 0; i < 14; i++) this.light(true);
    this.given = this.lit = 0;
  }
  put(m, i, x, y, z, rx, ry, rz, s) {
    const O = this.O;
    O.position.set(x, y, z);
    O.rotation.set(rx, ry, rz, 'YXZ');
    O.scale.setScalar(Math.max(0.001, s));
    O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
    m.instanceMatrix.needsUpdate = true;
  }
  /** one flower comes down and joins the bouquet that is being gathered */
  flower(kind, at = false) {
    const n = this.flowers.length, k = FLOWERS.indexOf(kind), m = this.mesh[k];
    const old = n >= this.vases.length * PER ? this.flowers[this.turn++ % n] : null; // all vases full: the oldest is renewed
    if (old) this.free[old.k].push(old.i), this.put(this.mesh[old.k], old.i, 0, -90, 0, 0, 0, 0, 0);
    const slot = old ? old.slot : n, v = this.vases[Math.floor(slot / PER)], j = slot % PER;
    const a = j * 2.4 + slot, r = j ? 0.14 + j * 0.028 : 0;
    const i = this.free[k].length ? this.free[k].pop() : m.count++;
    const f = { k, i, slot, t: at ? 1 : 0, x: v[0] + Math.cos(a) * r, y: v[1] + 0.86 - r * 0.5, z: v[2] + Math.sin(a) * r, rx: Math.sin(a) * r * 1.5, rz: -Math.cos(a) * r * 1.5, ry: slot * 1.9 };
    if (old) this.flowers[this.flowers.indexOf(old)] = f;
    else this.flowers.push(f);
    this.put(m, i, f.x, f.y + (at ? 0 : 9), f.z, f.rx, f.ry, f.rz, at ? 1 : 0);
    this.given++;
    return f;
  }
  /** one more lamp */
  light(at = false) {
    const n = this.lamps.length, full = n >= this.seats.length;
    const i = full ? this.lit % n : n, p = this.seats[i], l = { i, p, t: at ? 1 : 0 };
    if (full) this.lamps[i] = l;
    else this.lamps.push(l), (this.lampM.count = n + 1);
    this.put(this.lampM, i, p[0], p[1], p[2], 0, i, 0, at ? 1 : 0);
    this.lit++;
    return l;
  }
  /** lm: the light map */
  update(dt, time, lm, dark) {
    for (const f of this.flowers) {
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / 2.6);
      const u = 1 - (1 - f.t) ** 3, q = 1 - u;
      this.put(this.mesh[f.k], f.i, f.x + Math.sin(f.t * 5) * q * 1.6, f.y + q * 8, f.z + q * 3, f.rx + q * 0.7, f.ry + q * 5, f.rz, smooth(Math.min(1, f.t * 3)) * (1 + q * 0.9));
    }
    let k = 0;
    for (const l of this.lamps) {
      if (l.t < 1) (l.t = Math.min(1, l.t + dt / 1.4)), this.put(this.lampM, l.i, l.p[0], l.p[1], l.p[2], 0, l.i, 0, smooth(l.t));
      k += l.t;
    }
    if (dark > 0.05) {
      const b = Math.min(1, 0.2 + k / 26) * dark * (0.92 + 0.08 * Math.sin(time * 6.1) * Math.sin(time * 3.7));
      for (const q of [-4, 0, 4]) lm.add(X + q, Z + 1.5, 9, 0.85 * b, 0.52 * b, 0.22 * b, 0);
    }
  }
}
export const STANDS = { x: X, z: Z };
