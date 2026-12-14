// Everything that lives on the moat: lotus that really open petal by petal, lily pads, koi and
// small fry that scatter, ducks and egrets, wooden boats, the gilded royal barge, and the
// glowing lotus lanterns people set on the water.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW, rng } from './voxel.js';
import { C as K, instanced } from './build.js';
import { G0, WATER, M0, M1, LANE, GARDEN, POND, smooth } from './terrain.js';
import { Path, square } from './people.js';

const C = {
  pk: [pal('#f7a8c4'), pal('#f07ba6'), pal('#fbd0df')], wh: [pal('#fdf6ee'), pal('#f3dfe0'), pal('#ffffff')],
  pod: pal('#e3b63c'), podG: pal('#9aa83c'), pad: pal('#4f9a52'), pad2: pal('#3f8547'), pad3: pal('#69b061'), rim: pal('#8fbf6a'), stem: pal('#4d7a3c'),
  wood: pal('#8a5a38'), woodD: pal('#5a3723'), woodL: pal('#b07f50'),
  lampP: pal('#ff9fb8', { e: 0.75, g: GLOW.RIVER }), lampC: pal('#ffd27a', { e: 1, g: GLOW.RIVER }), lampG: pal('#5f9a50', { e: 0.18, g: GLOW.RIVER }),
  white: pal('#f8f5ec'), black: pal('#2b2a2c'), orange: pal('#f08a2c'), redK: pal('#e2452f'), yel: pal('#f3b93a'),
};
const TAU = Math.PI * 2;
/** a quarter turn s of the point (along, distance from the palace) */
const side = (s, t, d) => [[t, d], [d, -t], [-t, -d], [-d, t]][s];

// ---------------------------------------------------------------- lotus
function merge(parts) {
  const n = parts.reduce((a, p) => a + p.g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), dat = new Uint8Array(n * 4), pet = new Float32Array(n * 4), idx = [];
  let o = 0;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { g, m, pet: w } of parts) {
    const P = g.attributes.position, Nn = g.attributes.normal, c = P.count;
    nm.getNormalMatrix(m);
    for (let i = 0; i < c; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (o + i) * 3);
      v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize().toArray(nor, (o + i) * 3);
      pet.set(w, (o + i) * 4);
    }
    col.set(g.attributes.aCol.array, o * 4);
    dat.set(g.attributes.aData.array, o * 4);
    for (const i of g.index.array) idx.push(i + o);
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 4, true));
  g.setAttribute('aPet', new THREE.BufferAttribute(pet, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
function lotusGeo([a, b, c]) {
  const petal = (len, w) => {
    const v = new Vox(-1, -1, -4, len + 2, 5, 4);
    for (let t = 0; t < len; t++) {
      const k = t / (len - 1), hw = Math.max(0, Math.round(w * Math.sin(Math.PI * (0.16 + k * 0.78))));
      for (let z = -hw; z <= hw; z++) v.set(t, Math.round(k * k * 1.6) + (Math.abs(z) === hw && hw > 1 ? 1 : 0), z, k > 0.72 ? b : Math.abs(z) === hw ? a : c);
    }
    return meshVox(v, 0.15);
  };
  const parts = [], M = THREE.Matrix4;
  const ring = (n, len, w, r, y, tilt, off) => {
    const g = petal(len, w);
    for (let i = 0; i < n; i++) {
      const an = ((i + off) / n) * TAU;
      const m = new M().makeRotationY(-an).multiply(new M().makeTranslation(r, y, 0)).multiply(new M().makeRotationZ(tilt));
      parts.push({ g, m, pet: [an, r, y, 1] });
    }
  };
  ring(8, 10, 2, 0.16, 0.5, 0.3, 0);
  ring(8, 9, 2, 0.14, 0.58, 0.62, 0.5);
  ring(6, 7, 1.7, 0.1, 0.66, 0.98, 0.2);
  const v = new Vox(-5, -8, -5, 5, 8, 5);
  v.sq(1, -8, 3, C.stem), v.disc(1.9, 3, 4, C.podG), v.disc(2.4, 5, 6, C.pod), v.disc(1.7, 7, 7, C.podG);
  parts.push({ g: meshVox(v, 0.13), m: new M(), pet: [0, 0, 0, 0] });
  return merge(parts);
}
function padGeo(R, seed) {
  const v = new Vox(-R - 1, 0, -R - 1, R + 1, 3, R + 1), r = rng(seed), notch = r() * 6;
  for (let x = -R; x < R; x++) for (let z = -R; z < R; z++) {
    const d = Math.hypot(x + 0.5, z + 0.5), a = Math.atan2(z + 0.5, x + 0.5);
    if (d > R - 0.2 || Math.abs(Math.atan2(Math.sin(a - notch), Math.cos(a - notch))) < 0.24) continue;
    const vein = Math.abs(Math.sin(a * 5)) < 0.2;
    v.set(x, 0, z, d > R - 1.3 ? C.rim : vein ? C.pad3 : (x + z) & 1 ? C.pad : C.pad2);
    if (d > R - 1.3 && r() < 0.5) v.set(x, 1, z, C.pad3);
  }
  return meshVox(v, 0.26, { bottom: false });
}

// ---------------------------------------------------------------- fish and birds
function koiGeo(a, b) {
  const v = new Vox(-4, -2, -8, 4, 4, 8);
  for (let z = -6; z < 7; z++) {
    const w = z > 4 ? 1 : z > -3 ? 2 : 1;
    v.box(-w, 0, z, w - 1, 1, z, (z * 7 + w) % 5 < 2 || (z > 0 && z < 3) ? b : a);
    if (z > -4 && z < 4) v.box(-1, 2, z, 0, 2, z, z % 3 ? a : b);
  }
  v.box(-1, 0, -8, 0, 2, -7, b), v.box(-4, 0, 2, -3, 0, 3, a), v.box(2, 0, 2, 3, 0, 3, a);
  v.set(-2, 1, 5, C.black), v.set(1, 1, 5, C.black);
  return meshVox(v, 0.14);
}
function fryGeo() {
  const v = new Vox(-2, 0, -4, 2, 2, 4), s = pal('#9fb9b4'), d = pal('#6f8f8c');
  v.box(-1, 0, -2, 0, 1, 2, s), v.box(-1, 1, -2, 0, 1, 1, d), v.box(-1, 0, -4, 0, 1, -3, d);
  return meshVox(v, 0.13);
}
function duckGeo(body, head) {
  const v = new Vox(-5, -1, -7, 5, 11, 8);
  v.ell(0, 1.6, -0.5, 3, 2.3, 4.6, body), v.box(-1, 3, -6, 0, 4, -5, body), v.box(-1, 3, 2, 0, 7, 3, head), v.box(-2, 6, 2, 1, 8, 5, head), v.box(-1, 6, 6, 0, 6, 7, C.orange);
  v.set(-2, 7, 4, C.black), v.set(1, 7, 4, C.black), v.box(-3, 2, -3, -3, 3, 1, pal('#d8d2c2')), v.box(2, 2, -3, 2, 3, 1, pal('#d8d2c2'));
  return meshVox(v, 0.2, { bottom: false });
}
function egretGeo() {
  const v = new Vox(-4, 0, -6, 4, 20, 7), w = C.white;
  v.box(-1, 0, 0, -1, 6, 0, C.black), v.box(1, 0, 0, 1, 6, 0, C.black);
  v.ell(0, 8.6, -0.6, 2, 2, 4, w), v.box(-1, 9, 2, 0, 13, 3, w), v.box(-1, 13, 1, 0, 16, 2, w), v.box(-1, 16, 1, 0, 17, 4, w), v.box(-1, 16, 5, 0, 16, 6, C.yel);
  return meshVox(v, 0.2, { bottom: false });
}

// ---------------------------------------------------------------- boats; the bow points to +z
/** Burmese teak boat: long, low, with a high carved stern */
function hull(v, L, W, shade, trim, floor) {
  for (let z = -L; z < L; z++) {
    const t = (z + 0.5) / L, w = Math.max(1, Math.round(W * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)))));
    const rise = Math.round(Math.pow(Math.abs(t), 3) * (t < 0 ? 9 : 6));
    for (let y = 0; y < 5; y++) {
      const q = Math.max(1, w - Math.max(0, 2 - y));
      v.box(-q, y + rise, z, q - 1, y + rise, z, y === 4 ? trim : shade[(z + 40 + y) % 5 === 0 ? 1 : 0]);
      if (y > 1 && q > 1) v.box(-q + 1, y + rise, z, q - 2, y + rise, z, y === 2 ? floor : 0);
    }
  }
}
function boatVox(k) {
  const v = new Vox(-9, -2, -30, 9, 24, 30);
  hull(v, 20, 4, [C.wood, C.woodD], k === 1 ? K.red : C.woodL, C.woodL);
  for (const z of [-9, -1, 6]) v.box(-3, 4, z, 2, 4, z + 1, C.woodL);
  v.box(-1, 13, -20, 0, 16, -19, K.gold), v.box(-1, 10, 18, 0, 12, 19, K.gold);
  if (k === 0) {
    // a load of fruit and jars
    for (const [x, z] of [[-2, -6], [1, -5], [-1, -4]]) v.ell(x, 4.6, z, 1.6, 1.7, 1.6, pal('#a65a3a'));
    v.box(-2, 4, 2, 1, 5, 4, pal('#7bb04a')), v.box(-2, 6, 2, 1, 6, 3, pal('#f2c230'));
  } else if (k === 1) {
    // woven canopy
    for (const z of [-7, 4]) for (const x of [-4, 3]) v.box(x, 5, z, x, 10, z, C.woodD);
    for (let j = 0; j < 3; j++) v.box(-5 + j, 11 + j, -9, 4 - j, 11 + j, 6, j % 2 ? pal('#cfae6e') : pal('#ad8d52'));
    v.box(-1, 9, -2, 0, 10, -1, K.lamp);
  } else {
    v.box(-2, 4, -7, 1, 4, 3, pal('#b3382c')), v.box(-1, 5, 14, 0, 9, 14, C.woodD), v.box(-2, 9, 13, 1, 11, 15, K.lamp);
  }
  return v;
}
/** the royal barge: twin gilded hintha birds carry the hull, a tiered pavilion in the middle */
function bargeVox() {
  const v = new Vox(-14, -2, -46, 14, 30, 48);
  hull(v, 32, 7, [K.deep, K.redD], K.goldHi, K.teakL);
  for (let z = -27; z < 27; z++) for (const s of [-1, 1]) {
    const t = (z + 0.5) / 32, w = Math.max(1, Math.round(7 * Math.sqrt(1 - Math.pow(Math.abs(t), 2.6))));
    v.set(s > 0 ? w : -w - 1, 2 + Math.round(Math.pow(Math.abs(t), 3) * (t < 0 ? 9 : 6)), z, z % 3 ? K.gold : K.red);
  }
  // hintha at the bow
  v.box(-2, 8, 29, 1, 13, 33, K.gold), v.box(-1, 13, 31, 0, 18, 33, K.goldHi), v.box(-2, 18, 31, 1, 20, 35, K.gold), v.box(-1, 18, 36, 0, 18, 39, K.red), v.box(-1, 21, 31, 0, 23, 32, K.goldHi), v.set(-3, 19, 34, K.jewel), v.set(2, 19, 34, K.jewel);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) v.box(s > 0 ? 2 + k : -3 - k, 8 + k, 25 + k, s > 0 ? 2 + k : -3 - k, 12 + k, 31 - k, k % 2 ? K.goldLo : K.gold);
  // swept tail at the stern
  for (let k = 0; k < 9; k++) v.box(-2, 11 + k, -33 - (k >> 1), 1, 13 + k, -31 - (k >> 1), k % 2 ? K.gold : K.goldHi);
  // pavilion, low enough for the middle arch
  v.box(-5, 4, -13, 4, 4, 12, K.carpet);
  for (const z of [-11, -1, 9]) for (const x of [-5, 4]) v.box(x, 5, z, x, 12, z, K.red), v.set(x, 5, z, K.gold), v.set(x, 12, z, K.gold);
  v.box(-6, 13, -14, 5, 13, 12, K.gold), v.box(-5, 14, -13, 4, 14, 11, K.roof), v.box(-4, 15, -11, 3, 15, 9, K.gold), v.box(-3, 16, -9, 2, 16, 7, K.roof), v.box(-1, 17, -6, 0, 17, 4, K.goldHi);
  v.box(-1, 10, -6, 0, 12, -5, K.lamp), v.box(-1, 10, 4, 0, 12, 5, K.lamp), v.box(-3, 5, -10, 2, 7, -8, K.red), v.box(-3, 8, -10, 2, 10, -10, K.gold);
  for (const z of [-20, 18]) for (const s of [-4, 3]) v.box(s, 6, z, s, 12, z, K.gold), v.box(s, 11, z - 3, s, 12, z - 1, K.red);
  return v;
}

/** a paper lotus with a candle in it */
function lanternGeo() {
  const v = new Vox(-7, 0, -7, 7, 9, 7);
  v.disc(4.6, 0, 0, C.lampG);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, x = Math.cos(a), z = Math.sin(a);
    for (let k = 0; k < 4; k++) v.box(Math.round(x * (2.4 + k * 0.8) - 0.5), 1 + k, Math.round(z * (2.4 + k * 0.8) - 0.5), Math.round(x * (2.4 + k * 0.8) + 0.2), 1 + k, Math.round(z * (2.4 + k * 0.8) + 0.2), k === 3 ? C.lampP : i % 2 ? C.lampP : C.lampC);
  }
  v.sq(1, 1, 4, C.lampC), v.sq(1, 5, 5, K.lamp);
  return meshVox(v, 0.17);
}

export const MAX_LAMPS = 170;
export class Moatlife {
  constructor(scene, moat) {
    this.moat = moat;
    const r = (this.r = rng(8));
    // ---------------------------------------------------------------- lotus beds
    const fl = [[], []], pads = [[], [], []], free = (t, d) => {
      const a = Math.abs(t);
      if (a < 13 && d > 86) return false;
      if (d > 106 && a > 12 && a < 22) return false;
      return ![40, 58].some((j) => Math.abs(a - j) < 4 && d > 106);
    };
    this.beds = [];
    for (let i = 0, tries = 0; i < 34 && tries < 600; tries++) {
      const s = Math.floor(r() * 4), inner = r() < 0.45, d = inner ? 90 + r() * 3.5 : 108.5 + r() * 3.4, t = (r() - 0.5) * (inner ? 168 : 212);
      const [x, z] = side(s, t, d);
      if (!free(t, d) || this.beds.some((b) => Math.hypot(b[0] - x, b[1] - z) < 9)) continue;
      this.beds.push([x, z, s, t, d]), i++;
    }
    // the bed every visitor sees first lies beside the front bridge
    for (const [t, d] of [[24, 108.6], [34, 110], [-26, 109], [-38, 108.4], [44, 109.4]]) this.beds.push([...side(0, t, d), 0, t, d]);
    const put = (x, z, y) => {
      const n = 4 + Math.floor(r() * 6);
      for (let k = 0; k < n; k++) {
        const a = r() * TAU, l = Math.sqrt(r()) * (y ? 4.4 : 4.6), px = x + Math.cos(a) * l, pz = z + Math.sin(a) * l, rr = Math.max(Math.abs(px), Math.abs(pz));
        if (!y && (rr < M0 + 0.9 || rr > M1 - 1.2)) continue;
        pads[Math.floor(r() * 3)].push({ x: px, y: (y || WATER) + 0.04 + k * 0.012, z: pz, r: r() * 6, s: 0.8 + r() * 0.7 });
      }
      const m = y ? 4 : 1 + Math.floor(r() * 3);
      for (let k = 0; k < m; k++) {
        const a = r() * TAU, l = y ? 3 + r() : r() * 3.2, px = x + Math.cos(a) * l, pz = z + Math.sin(a) * l, rr = Math.max(Math.abs(px), Math.abs(pz));
        if (!y && (rr < M0 + 1.4 || rr > M1 - 1.8)) continue;
        fl[r() < 0.64 ? 0 : 1].push({ x: px, y: (y || WATER) + 0.32, z: pz, r: r() * 6, s: 0.95 + r() * 0.5 });
      }
    };
    for (const [x, z] of this.beds) put(x, z);
    put(GARDEN.x, GARDEN.z, POND.y);
    this.flowers = [];
    this.lotus = fl.map((l, k) => {
      const g = lotusGeo(k ? C.wh : C.pk), open = new THREE.InstancedBufferAttribute(new Float32Array(l.length).fill(0.6), 1);
      g.setAttribute('iOpen', open);
      const m = instanced(scene, g, voxMat(0.15, ['BOB', 'LOTUS']), l, { cast: false, name: 'lotus' });
      l.forEach((o, i) => this.flowers.push({ ...o, open, i, v: 0.6, hold: 0, ph: r() * 9 }));
      return { m, open };
    });
    pads.forEach((l, k) => instanced(scene, padGeo([4, 5, 7][k], k + 3), voxMat(0.26, ['BOB']), l, { cast: false, name: 'lily pads' }));

    // ---------------------------------------------------------------- fish
    this.schools = [];
    const school = (n, kind, x, z, s, pond) => {
      const c = { kind, s, pond, x, z, tx: x, tz: z, fear: 0, wait: r() * 4, fish: [] };
      for (let i = 0; i < n; i++) c.fish.push({ x: x + r() * 3, z: z + r() * 3, yaw: r() * 6, ox: (r() - 0.5) * 5, oz: (r() - 0.5) * 5, sp: 0, k: 0.8 + r() * 0.5 });
      this.schools.push(c);
    };
    const near = this.beds.slice(-5);
    near.forEach(([x, z, s]) => (school(5, 0, x, z - 4, s), school(9, 1, x + 5, z - 5, s)));
    for (let i = 0; i < 9; i++) {
      const b = this.beds[i * 3];
      school(i % 2 ? 3 : 11, i % 2 ? 0 : 1, b[0], b[1], b[2]);
    }
    school(5, 0, GARDEN.x, GARDEN.z, 0, true);
    const all = [[], [], []];
    for (const c of this.schools) c.fish.forEach((f, i) => ((f.m = c.kind ? 2 : i % 2), (f.i = all[f.m].length), all[f.m].push(f)));
    const fm = voxMat(0.14, ['FISH']);
    this.fishM = [koiGeo(C.white, C.redK), koiGeo(C.yel, C.orange), fryGeo()].map((g, k) => {
      const m = instanced(scene, g, fm, all[k].map((f) => ({ x: f.x, y: WATER, z: f.z })), { cast: false, receive: false, name: 'fish' });
      m.frustumCulled = false;
      return m;
    });

    // ---------------------------------------------------------------- waterbirds
    this.ducks = [];
    for (const [s, t, n, k] of [[0, 52, 4, 0], [1, -30, 3, 1], [3, 24, 4, 0], [0, -58, 3, 1]]) {
      const [x, z] = side(s, t, 99);
      for (let i = 0; i < n; i++) this.ducks.push({ s, t0: t, i, k, x, z, yaw: 0, ph: r() * 9, size: i && i > 1 ? 0.62 : 1 });
    }
    const dg = [duckGeo(C.white, C.white), duckGeo(pal('#8c6b48'), pal('#2f6b4a'))];
    this.duckM = dg.map((g, k) => {
      const l = this.ducks.filter((d) => d.k === k);
      l.forEach((d, i) => (d.n = i));
      const m = instanced(scene, g, voxMat(0.2), l, { name: 'waterbirds' });
      m.frustumCulled = false;
      return m;
    });
    const eg = [];
    for (const [s, t, d] of [[0, 64, 113.2], [0, 67, 112.8], [1, 26, 113], [3, -40, 113.1], [0, -72, 89.2], [2, 30, 113]]) {
      const [x, z] = side(s, t, d);
      eg.push({ x, y: WATER - 0.5, z, r: r() * 6, s: 1.15 });
    }
    instanced(scene, egretGeo(), voxMat(0.2), eg, { name: 'egret' });

    // ---------------------------------------------------------------- boats
    const path = new Path(square(LANE, 13));
    this.path = path;
    // distance along the path for a point on the front side
    const at = (x, z) => {
      let best = 0, bd = 1e9;
      const o = {};
      for (let d = 0; d < path.len; d += 1) {
        path.at(d, o);
        const q = Math.hypot(o.x - x, o.z - z);
        if (q < bd) (bd = q), (best = d);
      }
      return best;
    };
    this.frontD = at(0, LANE);
    this.boats = [
      { d: this.frontD - 25, sp: 2.5, vox: boatVox(1), s: 0.36, name: 'wooden boat', crew: 1 },
      { d: this.frontD + 62, sp: 2.2, vox: bargeVox(), s: 0.32, name: 'royal barge', royal: true, crew: 4 },
      { d: at(LANE, -40), sp: 2.4, vox: boatVox(0), s: 0.36, name: 'wooden boat', crew: 1 },
      { d: at(-LANE, -10), sp: 2.6, vox: boatVox(2), s: 0.36, name: 'wooden boat', crew: 1 },
    ];
    this.boats.forEach((b, i) => {
      b.mesh = new THREE.Mesh(meshVox(b.vox, b.s), voxMat(b.s, b.royal ? ['FLOOD'] : []));
      b.vox = null;
      b.mesh.castShadow = b.mesh.receiveShadow = true;
      b.mesh.name = b.name;
      b.ph = i * 1.7;
      b.stroke = i;
      scene.add(b.mesh);
    });

    // ---------------------------------------------------------------- lotus lanterns
    const m = new THREE.InstancedMesh(lanternGeo(), voxMat(0.17, ['BOB']), MAX_LAMPS);
    m.count = 0;
    m.frustumCulled = false;
    m.name = 'lotus lantern';
    scene.add(m);
    this.lampM = m;
    this.lamps = [];
    this.amount = 0;
    this.spawn = 0;
    this.o = {};
    this.O = new THREE.Object3D();
    this.placeBoats(0, 0);
  }

  // ---------------------------------------------------------------- things people do
  /** the flower nearest to a point opens wide; the fish around it dart away */
  bloom(x, z) {
    let best = null, bd = 1e9;
    for (const f of this.flowers) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bd) (bd = d), (best = f);
    }
    best.v = Math.min(best.v, 0.12);
    best.hold = 16;
    this.scare(best.x, best.z, 9);
    this.moat.drop(best.x, best.z, 0.8, 0.25);
    return best;
  }
  scare(x, z, R = 8) {
    for (const s of this.schools) if (Math.hypot(s.x - x, s.z - z) < R + 4) (s.fear = 2.6), (s.fx = x), (s.fz = z);
  }
  release(festive = false, quiet = false) {
    const L = this.lamps;
    if (L.length >= MAX_LAMPS) {
      const i = L.findIndex((l) => !l.user);
      L.splice(i < 0 ? 0 : i, 1);
    }
    const r = this.r, lane = r() < 0.5 ? -1 : 1;
    let l;
    if (quiet) l = { d: r() * this.path.len, off: lane * (3.2 + r() * 2.6), sp: 0.25 + r() * 0.5, age: 2, s: 0.8 + r() * 0.35, ph: r() * 9 };
    else l = { d: this.frontD + (r() < 0.5 ? 9 + r() * 13 : -22 + r() * 13), off: 2.4 + r() * 4, sp: 0.5 + r() * 0.4, age: 0, s: 1.1 + r() * 0.2, ph: r() * 9, user: !festive };
    l.o0 = l.off;
    L.push(l);
    if (!quiet) {
      this.path.at(l.d, this.o);
      this.lampXZ(l);
      setTimeout(() => this.moat.drop(l.x, l.z, 1.1, 0.4), 1150);
    }
    return l;
  }
  lampXZ(l) {
    const o = this.path.at(l.d, this.o);
    l.x = o.x - Math.cos(o.yaw) * l.off; // positive offsets lie to the right of the stream, towards the far bank
    l.z = o.z + Math.sin(o.yaw) * l.off;
  }

  placeBoats(dt, time, wind = 0.5) {
    for (const b of this.boats) {
      // keep a polite distance to the boat in front
      let v = b.sp;
      for (const c of this.boats) if (c !== b) {
        const g = (((c.d - b.d) % this.path.len) + this.path.len) % this.path.len;
        if (g < 26) v = Math.min(v, c.sp * 0.8, Math.max(0, (g - 17) * 0.4));
      }
      b.v = (b.v ?? v) + (v - (b.v ?? v)) * Math.min(1, dt * 2);
      b.stroke += dt * 0.34 * (b.royal ? 0.9 : 1);
      const pull = 0.72 + 0.5 * Math.max(0, Math.sin(b.stroke * TAU));
      b.d = (b.d + b.v * pull * dt) % this.path.len;
      const o = this.path.at(b.d, this.o), x = o.x, z = o.z;
      const fwd = this.path.at(b.d + 4, {}), back = this.path.at(b.d - 4, {});
      b.x = x;
      b.z = z;
      b.yaw = Math.atan2(fwd.x - back.x, fwd.z - back.z);
      b.y = WATER - (b.royal ? 0.5 : 0.42) + Math.sin(time * 1.1 + b.ph) * 0.07;
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.set(Math.sin(time * 0.9 + b.ph) * 0.012 + (pull - 0.9) * 0.02, b.yaw, Math.sin(time * 1.3 + b.ph) * 0.022 * (0.6 + wind), 'YXZ');
      b.mesh.updateMatrix();
      const n = Math.floor(b.stroke);
      if (dt && n !== b.last) {
        b.last = n;
        // oars dip on both sides, the stern leaves a wake
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw), w = b.royal ? 4.2 : 2.7;
        for (const q of [-1, 1]) for (const l of b.royal ? [-5, 1, 6] : [-2]) this.moat.drop(b.x + c * q * w + s * l, b.z - s * q * w + c * l, 0.75, 0.2);
        this.moat.drop(b.x - s * (b.royal ? 10 : 6.6), b.z - c * (b.royal ? 10 : 6.6), 1.1, 0.16);
      }
    }
  }

  /** st: { hour, night, ice, wind, fest, lm } */
  update(dt, time, st) {
    const r = this.r, O = this.O;
    this.placeBoats(dt, time, st.wind);
    // ---- lotus follow the sun: shut at night, wide open at noon
    const day = smooth(5.6, 9.5, st.hour) * (1 - smooth(16.5, 20, st.hour));
    for (const f of this.flowers) {
      if (f.hold > 0) f.hold -= dt;
      const want = f.hold > 0 ? 1.12 : (0.26 + day * 0.72 + Math.sin(time * 0.2 + f.ph) * 0.04) * (1 - st.ice * 0.5);
      f.v += Math.sign(want - f.v) * Math.min(Math.abs(want - f.v), dt * (f.hold > 0 ? 0.26 : 0.07));
      f.open.array[f.i] = f.v;
    }
    for (const l of this.lotus) l.open.needsUpdate = true;

    // ---- fish
    for (const c of this.schools) {
      c.wait -= dt;
      const calm = c.fear <= 0;
      if (c.fear > 0) c.fear -= dt;
      if (calm && (c.wait < 0 || Math.hypot(c.tx - c.x, c.tz - c.z) < 0.6)) {
        c.wait = 5 + r() * 9;
        if (c.pond) {
          const a = r() * TAU;
          (c.tx = GARDEN.x + Math.cos(a) * 3.2), (c.tz = GARDEN.z + Math.sin(a) * 3.2);
        } else {
          // wander along the bank, never under the boats
          const horiz = c.s % 2 === 0, t = horiz ? c.x : c.z, d = Math.abs(horiz ? c.z : c.x), sg = Math.sign(horiz ? c.z : c.x);
          let nt = t + (r() - 0.5) * 24;
          nt = Math.max(-84, Math.min(84, nt));
          if (Math.abs(nt) < 11) nt = Math.sign(nt || 1) * 12;
          if (Math.sign(nt) !== Math.sign(t)) nt = -nt;
          const nd = d > LANE ? 106 + r() * 4 : 92 + r() * 4;
          horiz ? ((c.tx = nt), (c.tz = sg * nd)) : ((c.tz = nt), (c.tx = sg * nd));
        }
      }
      const sp = (c.kind ? 1.5 : 1.0) * dt, L = Math.hypot(c.tx - c.x, c.tz - c.z) || 1;
      c.x += ((c.tx - c.x) / L) * Math.min(L, sp * 0.8);
      c.z += ((c.tz - c.z) / L) * Math.min(L, sp * 0.8);
      const y = (c.pond ? POND.y : WATER) - (c.kind ? 0.2 : 0.13) - st.ice * 0.5;
      for (const f of c.fish) {
        let gx = c.x + f.ox * (c.pond ? 0.6 : 1) + Math.sin(time * 0.4 + f.k * 30) * 1.6, gz = c.z + f.oz * (c.pond ? 0.6 : 1) + Math.cos(time * 0.33 + f.k * 47) * 1.6, v = c.kind ? 1.8 : 1.3;
        if (!calm) {
          const dx = f.x - c.fx, dz = f.z - c.fz, d = Math.hypot(dx, dz) || 1;
          (gx = f.x + (dx / d) * 8), (gz = f.z + (dz / d) * 8), (v = c.fear > 1.2 ? 9 * f.k : 3);
        }
        const want = Math.atan2(gx - f.x, gz - f.z), q = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw));
        f.yaw += q * Math.min(1, dt * (calm ? 2 : 9));
        f.sp += (v * (0.5 + 0.5 * Math.max(0, Math.cos(q))) - f.sp) * Math.min(1, dt * 5);
        let nx = f.x + Math.sin(f.yaw) * f.sp * dt, nz = f.z + Math.cos(f.yaw) * f.sp * dt;
        if (c.pond) {
          const d = Math.hypot(nx - GARDEN.x, nz - GARDEN.z);
          if (d > 5.2) (nx = GARDEN.x + ((nx - GARDEN.x) / d) * 5.2), (nz = GARDEN.z + ((nz - GARDEN.z) / d) * 5.2);
        } else {
          // the banks are walls
          const a = Math.abs(nx) > Math.abs(nz), rr = a ? Math.abs(nx) : Math.abs(nz), cl = Math.min(M1 - 2, Math.max(M0 + 2, rr));
          if (cl !== rr) a ? (nx = Math.sign(nx) * cl) : (nz = Math.sign(nz) * cl);
        }
        f.x = nx;
        f.z = nz;
        O.position.set(nx, y, nz);
        O.rotation.set(0, f.yaw, 0);
        O.scale.setScalar(f.k * (c.pond ? 0.8 : c.kind ? 1 : 1.15));
        O.updateMatrix();
        this.fishM[f.m].setMatrixAt(f.i, O.matrix);
      }
      if (calm && !c.kind && r() < dt * 0.05 && st.ice < 0.4) this.moat.drop(c.x, c.z, 0.5, 0.14);
    }
    for (const m of this.fishM) m.instanceMatrix.needsUpdate = true;

    // ---- ducks paddle in family lines
    for (const d of this.ducks) {
      const p = time * 0.11 + d.ph * 0 - d.i * 0.16 + d.t0, t = d.t0 + Math.sin(p) * 17, q = 98 + Math.sin(p * 2) * 2.4 + (d.t0 < 0 ? 8 : -2);
      const [x, z] = side(d.s, t, q), dx = x - d.x, dz = z - d.z;
      if (Math.hypot(dx, dz) > 0.002) d.yaw = Math.atan2(dx, dz);
      d.x = x;
      d.z = z;
      O.position.set(x, WATER - 0.12 + Math.sin(time * 1.8 + d.ph) * 0.05, z);
      O.rotation.set(Math.max(0, Math.sin(time * 0.31 + d.ph) - 0.94) * 14, d.yaw, 0, 'YXZ');
      O.scale.setScalar(d.size);
      O.updateMatrix();
      this.duckM[d.k].setMatrixAt(d.n, O.matrix);
      if (dt && r() < dt * 0.5) this.moat.drop(x, z, 0.5, 0.08);
    }
    for (const m of this.duckM) m.instanceMatrix.needsUpdate = true;

    // ---- lanterns: some every night, many at the festival, one more for every click
    this.amount = st.fest > 0.4 ? 120 : st.night > 0.45 ? 48 : 0;
    const L = this.lamps;
    this.spawn -= dt;
    const own = L.reduce((n, l) => n + (l.user || l.gone ? 0 : 1), 0);
    if (own < this.amount && this.spawn < 0) (this.spawn = st.fest > 0.4 ? 0.06 : 0.12), this.release(true, own % 5 > 0);
    if (own > this.amount + 4 && this.spawn < 0) {
      this.spawn = 0.1;
      const l = L.find((q) => !q.user && !q.gone);
      if (l) l.gone = 0.01;
    }
    let n = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i];
      l.age += dt;
      if (l.gone) l.gone += dt * 0.5;
      if ((l.user && l.age > 420) || l.gone > 1) {
        L.splice(i, 1);
        continue;
      }
      l.d = (l.d + l.sp * dt * (0.5 + st.wind * 0.6) * Math.min(1, l.age * 0.4)) % this.path.len;
      // drift aside for boats
      let want = l.o0 + Math.sin(time * 0.13 + l.ph) * 0.8;
      this.lampXZ(l);
      for (const b of this.boats) if (Math.abs(b.x - l.x) + Math.abs(b.z - l.z) < 16) want = Math.sign(l.o0) * Math.max(Math.abs(want), b.royal ? 5.4 : 4.4);
      l.off += (want - l.off) * Math.min(1, dt * 0.8);
      const fall = Math.min(1, l.age / 1.2), s = l.s * (1 - (l.gone || 0)) * Math.min(1, 0.4 + l.age);
      O.position.set(l.x, WATER + 0.06 + (1 - fall * fall) * 4, l.z);
      O.rotation.set(0, l.ph + time * 0.12, 0);
      O.scale.setScalar(s);
      O.updateMatrix();
      this.lampM.setMatrixAt(n++, O.matrix);
      const fl = (0.5 + 0.1 * Math.sin(time * 7 + l.ph * 5)) * s * fall;
      st.lm.add(l.x, l.z, 4.6, fl, fl * 0.5, fl * 0.24, 0);
      if (dt && r() < dt * 0.05) this.moat.drop(l.x, l.z, 0.5, 0.07);
    }
    this.lampM.count = n;
    this.lampM.instanceMatrix.needsUpdate = true;
  }
}
