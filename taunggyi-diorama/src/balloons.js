// Tazaungdaing hot-air balloon fleet: sculpted voxel models, each balloon flying its
// own life cycle (inflate, rise, cruise, depart).
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW, rng } from './voxel.js';
import { FIELD, terrainY, groundY } from './terrain.js';

const B = (hex, e = 0.55, m = 0) => pal(hex, { e, g: GLOW.BALLOON, s: 0.6, m });
const C = {
  red: B('#d8352e'), white: B('#fdf6e6'), yellow: B('#ffc933'), orange: B('#f4812a'), blue: B('#2f74c9'), teal: B('#1fa39a'), green: B('#55a843'), pink: B('#ea5f93'), purple: B('#7d4fb5'),
  paper: B('#f7e7c0', 0.7), paperD: B('#e9cf97', 0.6), gold: B('#ffc23d', 0.95, 0.35), goldD: B('#f09a22', 0.85, 0.35), goldHi: B('#ffe28a', 1, 0.2), maroon: B('#97282a'),
  ele: B('#f4efe6', 0.5), eleD: B('#d8cfc4', 0.45), elePink: B('#f2b9b4', 0.55),
  pea: B('#1c5fc4', 0.6), peaD: B('#164a9c', 0.5), peaG: B('#1f9b6b', 0.55), peaL: B('#6fca58', 0.6), peaT: B('#17b0b4', 0.6),
  spark: pal('#ffe2a0', { e: 1, g: GLOW.BALLOON, s: 0 }),
  basket: pal('#9a6836'), basketD: pal('#74492a'), rope: pal('#4a3626'), black: pal('#241b1b'), skin: pal('#c68a5e'), shirtA: pal('#e7e0d2'), shirtB: pal('#3d7d8d'), metal: pal('#8b8e94', { m: 0.7 }),
  flame: pal('#ffb13d', { e: 1, g: GLOW.FLAME, s: 0 }), flameHi: pal('#fff0b0', { e: 1, g: GLOW.FLAME, s: 0 }),
};
const VS = 0.6;

function envelope(v, Ht, R, neck, paint) {
  for (let y = 0; y < Ht; y++) {
    const t = (y + 0.5) / Ht;
    const r = t < 0.6 ? neck + (R - neck) * Math.pow(Math.sin((t / 0.6) * Math.PI * 0.5), 0.9) : R * Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2));
    v.disc(Math.max(0.8, r), y, y, (x, yy, z) => paint(Math.atan2(z + 0.5, x + 0.5) / (Math.PI * 2) + 0.5, t, y, x, z));
  }
}
function basket(v) {
  v.box(-3, -12, -3, 2, -8, 2, C.basket);
  v.edge(3, -12, -8, (i, y) => ((i + y) & 1 ? C.basketD : C.basket));
  v.edge(3, -8, -8, C.rope);
  v.box(-2, -8, -2, 1, -8, 1, 0);
  for (const a of [-3, 2]) for (const b of [-3, 2]) v.box(a, -7, b, a, -1, b, C.rope);
  // two passengers
  v.box(-2, -8, -1, -1, -7, 0, C.shirtA);
  v.box(-2, -6, -1, -1, -5, 0, C.skin);
  v.box(-2, -4, -1, -1, -4, 0, C.black);
  v.box(0, -8, 0, 1, -7, 1, C.shirtB);
  v.box(0, -6, 0, 1, -5, 1, C.skin);
  v.box(0, -4, 0, 1, -4, 1, C.black);
  v.box(-1, -3, -1, 0, -3, 0, C.metal);
  v.box(-1, -2, -1, 0, -1, 0, C.flame);
  v.set(0, 0, 0, C.flameHi);
}
const frame = (top = 34) => new Vox(-16, -22, -16, 16, top, 16);
const gores = (cols, n) => (a) => cols[Math.floor(a * n) % cols.length];

const MODELS = {
  rainbow() {
    const v = frame();
    const g = gores([C.red, C.orange, C.yellow, C.green, C.blue, C.purple], 12);
    envelope(v, 28, 12.5, 4, (a, t, y) => (y < 2 ? C.white : t > 0.9 ? C.yellow : g(a)));
    basket(v);
    return v;
  },
  sunset() {
    const v = frame();
    envelope(v, 28, 12.5, 4, (a, t, y) => {
      const zig = Math.abs(((a * 12) % 1) - 0.5) * 5;
      const k = Math.floor((y + zig) / 4);
      return [C.teal, C.white, C.orange, C.yellow, C.teal, C.white, C.pink][k % 7];
    });
    basket(v);
    return v;
  },
  redwhite() {
    const v = frame();
    const g = gores([C.red, C.white], 14);
    envelope(v, 28, 12.5, 4, (a, t, y) => (y < 2 || t > 0.93 ? C.red : t > 0.5 && t < 0.58 ? C.yellow : g(a)));
    basket(v);
    return v;
  },
  /** tall paper fire-balloon whose skin is stitched with rows of tiny lamps */
  paper() {
    const v = frame(40);
    envelope(v, 36, 10.5, 5.5, (a, t, y) => {
      const u = a * 16;
      if (y < 2) return C.maroon;
      if (y === 8 || y === 27) return C.red;
      // lozenges outlined with lamps, each eight voxels wide
      const m = Math.abs((u % 2) - 1) + Math.abs(y - 17.5) / 8.5;
      if (y > 8 && y < 27 && Math.abs(m - 0.95) < 0.13) return C.spark;
      if (y > 8 && y < 27 && m < 0.5) return C.red;
      if (y > 28 && y % 3 === 0 && Math.floor(u * 2) % 2) return C.spark;
      return Math.floor(u) % 2 ? C.paper : C.paperD;
    });
    v.box(-1, -2, -1, 0, -1, 0, C.flame);
    v.edge(3, -1, -1, C.rope);
    tail(v);
    return v;
  },
  gold() {
    const v = frame(36);
    envelope(v, 31, 12, 4.5, (a, t, y) => {
      const u = a * 12;
      const petal = Math.abs((u % 1) - 0.5) * 2;
      if (t < 0.34 && y > 1) return y < 11 - petal * 8 ? C.goldD : C.gold;
      if (t > 0.5 && t < 0.56) return C.maroon;
      if (y % 6 === 0) return C.goldHi;
      return petal > 0.8 ? C.goldD : C.gold;
    });
    v.disc(1.6, 31, 33, C.goldHi);
    v.box(-1, -2, -1, 0, -1, 0, C.flame);
    tail(v);
    return v;
  },
  elephant() {
    const v = new Vox(-18, -4, -22, 18, 38, 30);
    for (const x of [-5.5, 5.5]) for (const z of [-7, 7]) {
      v.ell(x, 4, z, 3.6, 6, 3.6, C.ele);
      for (let a = -2; a <= 1; a++) v.set(Math.round(x) + a, 0, Math.round(z + 3), C.eleD);
    }
    v.ell(0, 14, 0, 10, 9.5, 13, (x, y, z) => {
      if (Math.abs(z) < 7 && y > 9) {
        if (Math.abs(z) > 5 || y === 10) return C.gold;
        return (x + z + 60) % 5 === 0 && y % 3 === 0 ? C.goldHi : C.red;
      }
      return y < 8 ? C.eleD : C.ele;
    });
    v.ell(0, 18, 14, 7, 7.4, 6.6, C.ele);
    for (const s of [-1, 1]) {
      v.ell(s * 10, 18, 12, 5, 7, 1.8, (x, y, z, a, b) => (a * a + b * b < 0.5 ? C.elePink : C.eleD));
      v.box(s > 0 ? 3 : -4, 12, 19, s > 0 ? 4 : -3, 13, 25, C.white);
      v.box(s > 0 ? 3 : -4, 14, 24, s > 0 ? 4 : -3, 15, 26, C.white);
      v.box(s > 0 ? 4 : -5, 20, 19, s > 0 ? 5 : -4, 21, 20, C.black);
    }
    for (let j = 0; j < 22; j++) {
      const t = j / 21;
      v.ell(0, 17 - 12 * Math.sin(t * 2.1), 19 + t * 7, 2.6 - t * 0.9, 2.2, 2.6 - t * 0.9, j % 4 === 0 ? C.eleD : C.ele);
    }
    // golden headdress and howdah
    for (let j = 0; j < 5; j++) v.box(-3 + (j >> 1), 22 + j, 17 - j, 2 - (j >> 1), 22 + j, 20 - j, j % 2 ? C.gold : C.red);
    v.box(-5, 23, -5, 4, 24, 4, C.gold);
    for (const a of [-5, 4]) for (const b of [-5, 4]) v.box(a, 25, b, a, 28, b, C.goldD);
    for (let j = 0; j < 5; j++) v.box(-6 + j, 29 + j, -6 + j, 5 - j, 29 + j, 5 - j, j % 2 ? C.red : C.gold);
    v.box(-1, 34, -1, 0, 36, 0, C.goldHi);
    v.box(-1, 8, -15, 0, 17, -14, C.eleD);
    v.box(-1, 6, -15, 0, 8, -14, C.black);
    v.box(-1, 2, -1, 0, 4, 0, C.flame);
    return v;
  },
  peacock() {
    const v = new Vox(-22, -4, -16, 22, 42, 20);
    // fan
    for (let y = 2; y < 41; y++)
      for (let x = -20; x < 20; x++) {
        const dx = x + 0.5, dy = y - 15;
        const d = Math.hypot(dx, dy * 0.95);
        if (d > 20 + Math.cos(Math.atan2(dx, dy) * 14) * 0.9 || dy < -9) continue;
        const a = Math.atan2(dx, dy) / 0.32;
        const k = Math.abs(a - Math.round(a)) * 2;
        const rim = d - (Math.round(a) & 1 ? 12.5 : 16.5);
        const e = Math.hypot(rim, k * d * 0.16);
        let c = k < 0.16 ? C.peaL : d % 4 < 1.2 ? C.peaT : C.peaG;
        if (e < 1.1) c = C.peaD;
        else if (e < 2.1) c = C.gold;
        else if (e < 2.9) c = C.peaL;
        if (d > 18.8) c = C.goldD;
        v.set(x, y, -8, c);
        v.set(x, y, -9, c);
        if (d < 13) v.set(x, y, -7, C.peaG);
      }
    v.ell(0, 12, 1, 7, 8.4, 10, (x, y, z) => (Math.abs(x) > 4 && y > 8 && z < 4 ? ((x + y + z + 60) % 3 ? C.peaT : C.gold) : (y + z + 60) % 5 === 0 ? C.peaD : C.pea));
    for (let j = 0; j < 14; j++) v.ell(0, 14 + j, 9 + Math.sin(j / 4) * 1.5, 3.6 - j * 0.1, 2, 3.4 - j * 0.08, j % 4 === 3 ? C.gold : C.pea);
    v.ell(0, 29, 10.5, 3.6, 3.4, 4, C.pea);
    v.box(-1, 28, 14, 0, 29, 17, C.gold);
    for (const s of [0, 1]) v.box(s ? 2 : -3, 29, 13, s ? 2 : -3, 30, 13, C.white), v.set(s ? 2 : -3, 30, 14, C.black);
    for (const x of [-3, -1, 1]) v.box(x, 32, 10, x, 35, 10, C.peaD), v.box(x - 0, 36, 10, x, 37, 10, C.goldHi);
    v.box(-1, 2, 0, 0, 4, 1, C.flame);
    return v;
  },
};
/** string of little lanterns trailing under the traditional balloons */
function tail(v) {
  v.box(0, -20, 0, 0, -3, 0, C.rope);
  for (let i = 0; i < 4; i++) {
    const y = -6 - i * 4, w = 3 - (i >> 1);
    v.sq(w, y, y, C.maroon);
    v.sq(w, y - 2, y - 1, i % 2 ? C.gold : C.spark);
  }
}
export const TYPES = [
  { k: 'rainbow', zh: '彩条热气球', en: 'Rainbow balloon', my: 'ရောင်စုံမီးပုံးပျံ' },
  { k: 'paper', zh: '传统纸制热气球', en: 'Traditional paper balloon', my: 'ရိုးရာစက္ကူမီးပုံးပျံ' },
  { k: 'elephant', zh: '白象热气球', en: 'White elephant balloon', my: 'ဆင်ဖြူတော်မီးပုံးပျံ' },
  { k: 'gold', zh: '金色灯火热气球', en: 'Golden lantern balloon', my: 'ရွှေရောင်မီးပုံးပျံ' },
  { k: 'redwhite', zh: '红白热气球', en: 'Red and white balloon', my: 'အနီအဖြူမီးပုံးပျံ' },
  { k: 'peacock', zh: '孔雀热气球', en: 'Peacock balloon', my: 'ဒေါင်းမီးပုံးပျံ' },
  { k: 'sunset', zh: '晚霞热气球', en: 'Sunset balloon', my: 'ဆည်းဆာမီးပုံးပျံ' },
];
const OFFSET = { rainbow: 12, sunset: 12, redwhite: 12, paper: 20, gold: 20, elephant: 0.5, peacock: 1 };

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
export class Balloons {
  constructor(scene) {
    this.scene = scene;
    this.r = rng(4242);
    this.geo = {};
    this.glow = 0; // set by the time of day
    this.list = [];
    this.next = 0;
    this.auto = 4;
    this.min = 10;
    this.cap = 15;
    this.swirl = 0;
    for (const t of TYPES) this.geo[t.k] = meshVox(MODELS[t.k](), VS);
    // the opening sky: ten balloons already cruising around the hill
    const open = [
      [0, 0.15, 112, 96], [1, 0.75, 92, 112], [2, 1.42, 104, 84], [3, 2.15, 88, 104], [4, 2.8, 112, 78],
      [5, 3.4, 102, 96], [6, 4.05, 96, 108], [0, 4.62, 108, 88], [1, 5.2, 94, 72], [3, 5.75, 112, 108],
    ];
    open.forEach(([k, a, rad, y]) => this.spawn(k, { a, rad, y }));
    this.spawn(4, { a: 0.3, rad: 106, y: 46, rising: true });
  }
  spawn(type = this.next++ % TYPES.length, pre = null) {
    const T = TYPES[type];
    const mat = voxMat(VS, ['BALLOON']);
    const mesh = new THREE.Mesh(this.geo[T.k], mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const r = this.r;
    // take off from the emptiest of a few spots on the field
    let jx = 0, jz = 0, room = -1;
    for (let i = 0; i < 10; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 17;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      let near = 99;
      for (const o of this.list) if (o.y < 45) near = Math.min(near, Math.hypot(o.mesh.position.x - FIELD.x - x, o.mesh.position.z - FIELD.z - z));
      if (near > room) (room = near), (jx = x), (jz = z);
    }
    const b = {
      T, mesh, mat,
      id: Math.floor(r() * 1e9),
      state: pre && !pre.rising ? 'cruise' : pre ? 'rise' : 'inflate',
      t: 0,
      age: pre ? r() * 60 : 0,
      life: 150 + r() * 130,
      x: FIELD.x + jx, z: FIELD.z + jz,
      base: OFFSET[T.k] * VS,
      vy: 0,
      speed: 3.6 + r() * 3.4, // climb rate
      targetY: 74 + r() * 46,
      targetR: 86 + r() * 34,
      w: 0.028 + r() * 0.02, // top angular speed while finding its place
      va: 0,
      spin: (0.06 + r() * 0.14) * (r() < 0.5 ? -1 : 1),
      yaw: r() * 6.28,
      ph: r() * 6.28,
      f: 0.35 + r() * 0.4,
      size: 0.92 + r() * 0.22,
      flick: r() * 10,
    };
    if (pre) {
      b.x = Math.sin(pre.a) * pre.rad;
      b.z = Math.cos(pre.a) * pre.rad;
      b.targetR = pre.rad;
      b.y = pre.y;
      if (!pre.rising) b.targetY = pre.y;
    } else {
      b.y = terrainY(b.x, b.z) + b.base;
    }
    b.ang = Math.atan2(b.x, b.z);
    b.slot = pre ? b.ang - this.swirl : this.freeSlot();
    b.rad = Math.hypot(b.x, b.z);
    this.scene.add(mesh);
    this.list.push(b);
    return b;
  }
  /** middle of the widest angular gap between the balloons already flying */
  freeSlot() {
    const T = Math.PI * 2;
    const a = this.list.filter((b) => b.state !== 'leave').map((b) => ((b.slot % T) + T) % T).sort((x, y) => x - y);
    if (!a.length) return 0;
    let best = 0, gap = -1;
    a.forEach((x, i) => {
      const g = (i + 1 < a.length ? a[i + 1] : a[0] + T) - x;
      if (g > gap) (gap = g), (best = x + g / 2);
    });
    return best;
  }
  /** user / festival launch: the oldest balloon drifts off when the sky is full */
  release(type) {
    const active = this.list.filter((b) => b.state !== 'leave');
    let full = false;
    if (active.length >= this.cap) {
      full = true;
      const old = active.filter((b) => !b.followed).sort((a, b) => b.age - a.age)[0];
      if (old) (old.state = 'leave'), (old.t = 0);
    }
    return { b: this.spawn(type ?? undefined), full };
  }
  get count() {
    return this.list.filter((b) => b.state !== 'leave').length;
  }
  update(dt, time, wind, lm) {
    this.auto -= dt;
    this.swirl += dt * 0.0065 * (0.6 + wind * 0.5);
    if (this.auto <= 0 && this.count < this.min) {
      this.spawn();
      this.auto = 7 + this.r() * 6;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.t += dt;
      b.age += dt;
      let s = 1, sy = 1;
      if (b.state === 'inflate') {
        const k = b.t / 3.2;
        s = 0.25 + 0.75 * ease(k * 1.1);
        sy = 0.12 + 0.88 * ease(k);
        if (k >= 1) (b.state = 'rise'), (b.t = 0);
      } else {
        const up = b.state === 'rise' ? b.speed : b.state === 'leave' ? b.speed * 1.7 : (b.targetY - b.y) * 0.12;
        b.vy += (up - b.vy) * Math.min(1, dt * 0.7);
        b.y += b.vy * dt;
        if (b.state === 'rise' && b.y > b.targetY) b.state = 'cruise';
        if (b.state === 'cruise' && b.age > b.life && !b.followed && this.count > this.min) (b.state = 'leave'), (b.t = 0);
        const lift = Math.min(1, Math.max(0, (b.y - 30) / 30));
        const off = this.swirl + b.slot - b.ang;
        const want = Math.max(-b.w, Math.min(b.w, Math.atan2(Math.sin(off), Math.cos(off)) * 0.1)) * lift;
        b.va += (want - b.va) * Math.min(1, dt * 0.4);
        b.ang += b.va * dt;
        b.rad += (b.targetR - b.rad) * Math.min(1, dt * 0.06 * lift);
        // departing balloons climb away and dwindle, so they never pile up
        if (b.state === 'leave') s = sy = Math.min(1, Math.max(0, 1 - (b.t - 6) / 10));
      }
      const gx = Math.sin(time * 0.23 + b.ph) * 3.2 + Math.sin(time * 0.61 + b.ph * 2) * 1.1 * wind;
      const gz = Math.cos(time * 0.19 + b.ph * 1.4) * 3.2;
      const air = b.state === 'inflate' ? 0 : Math.min(1, b.t / 8 + (b.state === 'rise' ? 0 : 1));
      b.yaw += b.spin * dt * (0.3 + 0.7 * air);
      const m = b.mesh;
      m.position.set(Math.sin(b.ang) * b.rad + gx * air, b.y + Math.sin(time * b.f + b.ph) * 1.6 * air, Math.cos(b.ang) * b.rad + gz * air);
      // never brush the hillside
      const floor = groundY(m.position.x, m.position.z) + b.base + (b.state === 'inflate' ? 0 : 0.5);
      if (m.position.y < floor) m.position.y = floor;
      m.rotation.set(Math.sin(time * 0.5 + b.ph) * 0.045 * air, b.yaw, Math.cos(time * 0.43 + b.ph) * 0.045 * air);
      const k = b.size;
      m.scale.set(s * k, sy * k, s * k);
      const fl = 1 + 0.1 * Math.sin(time * 9 + b.flick) + 0.06 * Math.sin(time * 23 + b.flick);
      b.mat.userData.u.uGlow.value = this.glow * fl * (b.state === 'inflate' ? 0.4 + 0.6 * ease(b.t / 2) : 1);
      // soft contact shadow and warm glow on the ground below
      const gy = groundY(m.position.x, m.position.z);
      const hgt = Math.max(0, m.position.y - gy);
      const near = Math.max(0, 1 - hgt / 130) * s;
      const g = this.glow * Math.max(0, 1 - hgt / 75) * 0.9 * s;
      lm.add(m.position.x, m.position.z, 9 + hgt * 0.12, g, g * 0.55, g * 0.2, 0.3 * near);
      if (b.state === 'leave' && s <= 0.01) {
        this.scene.remove(m);
        b.mat.dispose();
        b.gone = true;
        this.list.splice(i, 1);
      }
    }
  }
}
