// The Bagan balloon fleet. Every balloon is an envelope, a separately hung basket that
// swings, and a burner flame. Each one lives its own flight: inflate, rise, drift across
// the temples with the wind, climb away.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW, rng } from './voxel.js';
import { FIELD, terrainY, groundY } from './terrain.js';

const B = (hex, e = 0.55, m = 0) => pal(hex, { e, g: GLOW.BALLOON, s: 0.6, m });
const C = {
  wine: B('#7d1f2c'), wineL: B('#9a2e38'), red: B('#c9302b'), white: B('#f8f0dd'), gold: B('#e8ab35', 0.7), goldL: B('#ffd06a', 0.8), goldD: B('#bd7d22', 0.6),
  green: B('#1f5a41'), greenL: B('#2f7a56'), orange: B('#ec7a26'), orangeD: B('#cf5a1c'), cream: B('#f3e0b4'), teal: B('#1d7e84'), brown: B('#6a3b22'),
  crown: pal('#4a3426'),
  wick: pal('#a5733e'), wickD: pal('#7c5230'), rim: pal('#5a3320'), rope: pal('#43342a'), steel: pal('#a4a8ae', { m: 0.8 }),
  skinA: pal('#c68a5e'), hair: pal('#241b1b'), shA: pal('#e7e0d2'), shB: pal('#3d7d8d'), shC: pal('#c2502f'), shD: pal('#e0a63a'),
  flame: pal('#ffb13d', { e: 0.8, g: GLOW.FLAME, s: 0 }), flameHi: pal('#fff0b0', { e: 1, g: GLOW.FLAME, s: 0 }),
};
export const VS = 0.5;
const HT = 36, NECK = 9; // envelope height, gap between basket rim and mouth

function envelope(paint) {
  const v = new Vox(-16, 0, -16, 16, HT + 3, 16);
  for (let y = 0; y < HT; y++) {
    const t = (y + 0.5) / HT;
    const r = t < 0.58 ? 3.6 + 11 * Math.pow(Math.sin((t / 0.58) * Math.PI * 0.5), 0.92) : 14.6 * Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.42) ** 2));
    const R = Math.ceil(r) + 1, inner = r - 2.2;
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        const a = Math.atan2(z + 0.5, x + 0.5) / (Math.PI * 2) + 0.5;
        // 16 gores: the cloth bulges between the load tapes
        const g = Math.abs(((a * 16) % 1) - 0.5) * 2;
        if (d > r - 0.5 * g * g * Math.min(1, r / 8) + 0.1 || (d < inner && y < HT - 3 && y > 0) || (y < 2 && d < 2.6)) continue;
        v.set(x, y, z, t > 0.965 ? C.crown : paint(a, t, y, g, Math.floor(a * 16)));
      }
  }
  v.sq(1, HT, HT + 1, C.crown);
  return v;
}
/** origin = the point the basket hangs from (the envelope's mouth) */
function basket(k) {
  const v = new Vox(-6, -NECK - 8, -6, 6, 1, 6);
  const y0 = -NECK - 7, rim = -NECK - 2;
  v.box(-5, y0, -4, 4, y0, 3, C.wickD);
  for (let y = y0; y <= rim; y++)
    for (let x = -5; x < 5; x++)
      for (let z = -4; z < 4; z++) if (x === -5 || x === 4 || z === -4 || z === 3) v.set(x, y, z, y === rim ? C.rim : ((x + z + 20) >> 1) + y & 1 ? C.wick : C.wickD);
  for (const a of [-5, 4]) for (const b of [-4, 3]) for (let y = rim + 1; y <= 0; y++) {
    const t = (y - rim) / -rim;
    v.set(Math.round(a * (1 - 0.35 * t) - (a < 0 ? 0 : 0.2)), y, Math.round(b * (1 - 0.1 * t)), C.rope);
  }
  // passengers lean on the rim; one points, one films
  const man = (x, z, shirt, arm) => {
    v.box(x, rim - 1, z, x + 1, rim + 1, z + 1, shirt);
    v.box(x, rim + 2, z, x + 1, rim + 3, z + 1, C.skinA);
    v.box(x, rim + 4, z, x + 1, rim + 4, z + 1, C.hair);
    if (arm) v.box(x + arm * 2, rim + 1, z, x + arm * 2, rim + 1, z, C.skinA), v.set(x + arm * 2, rim + 2, z, k & 1 ? C.hair : C.skinA);
  };
  man(-4, -3, C.shA, 0), man(2, -3, C.shB, 1), man(-4, 1, C.shC, 0), man(2, 1, C.shD, 0), man(-1, 1, C.shA, 0);
  v.box(-2, rim + 5, -1, 1, rim + 5, 0, C.steel), v.box(-1, rim + 6, -1, 0, rim + 6, 0, C.steel);
  return v;
}
function flame() {
  const v = new Vox(-2, -3, -2, 2, 6, 2);
  v.sq(1, -2, 1, C.flameHi), v.sq(2, -1, 0, C.flame), v.sq(1, 2, 3, C.flame), v.set(0, 4, 0, C.flame);
  return v;
}

const stripes = (cols) => (a, t, y, g, i) => cols[i % cols.length];
/** lotus petals, lozenges and kanote scrolls in two colours */
const burmese = (base, base2, ink, ink2) => (a, t, y, g, i) => {
  if (y < 2 || (y > 10 && y < 13) || (y > 25 && y < 27)) return ink;
  if (y <= 10) return y < 3 + (1 - g) * 8 ? ink2 : base2; // lotus petals around the mouth
  if (y >= 27) return y > 27 + g * 6 ? base2 : ink2;
  const u = Math.abs((((a * 8) % 1) + 1) % 1 - 0.5) * 2, w = Math.abs(y - 19) / 7;
  const m = u + w;
  return Math.abs(m - 0.92) < 0.14 ? ink2 : m < 0.45 ? ink : Math.abs(m - 0.62) < 0.09 ? ink2 : base;
};
const PAINT = {
  wine: (a, t, y, g, i) => (y < 2 || y === 24 ? C.gold : t > 0.86 ? C.gold : i % 2 ? C.wine : C.wineL),
  gold: (a, t, y, g, i) => (y < 2 || t > 0.9 ? C.wine : g > 0.86 ? C.goldD : i % 2 ? C.gold : C.goldL),
  stripe: (a, t, y, g, i) => (y < 2 || t > 0.9 ? C.red : stripes([C.red, C.white])(a, t, y, g, i)),
  green: (a, t, y, g, i) => (y < 2 || (y > 18 && y < 21) ? C.gold : t > 0.88 ? C.goldL : i % 2 ? C.green : C.greenL),
  orange: (a, t, y, g, i) => {
    const zig = (1 - g) * 4;
    return y < 2 || t > 0.9 ? C.cream : y > 14 + zig && y < 18 + zig ? C.cream : y > 20 + zig && y < 22 + zig ? C.wine : i % 2 ? C.orange : C.orangeD;
  },
  kanote: burmese(C.wine, C.wineL, C.gold, C.goldL),
  lotus: burmese(C.cream, C.white, C.teal, C.red),
};
export const TYPES = [
  { k: 'kanote', zh: '缅甸传统金纹热气球', en: 'Burmese kanote pattern', my: 'ကနုတ်ပန်းမီးပုံးပျံ' },
  { k: 'stripe', zh: '红白条纹热气球', en: 'Red & white stripes', my: 'အနီအဖြူစင်းမီးပုံးပျံ' },
  { k: 'gold', zh: '金色热气球', en: 'Golden balloon', my: 'ရွှေရောင်မီးပုံးပျံ' },
  { k: 'wine', zh: '酒红色热气球', en: 'Burgundy balloon', my: 'ဝိုင်နီရောင်မီးပုံးပျံ' },
  { k: 'green', zh: '深绿色热气球', en: 'Deep green balloon', my: 'အစိမ်းရင့်ရောင်မီးပုံးပျံ' },
  { k: 'orange', zh: '橙色热气球', en: 'Orange balloon', my: 'လိမ္မော်ရောင်မီးပုံးပျံ' },
  { k: 'lotus', zh: '莲花纹热气球', en: 'Lotus pattern', my: 'ကြာပန်းပုံစံမီးပုံးပျံ' },
];

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const BASE = (NECK + 8) * VS; // basket floor below the mouth
export class Balloons {
  constructor(scene) {
    this.scene = scene;
    this.r = rng(4242);
    this.glow = 0;
    this.list = [];
    this.next = 0;
    this.auto = 5;
    this.min = 14;
    this.cap = 20;
    this.swirl = 0;
    this.show = 1;
    this.visible = true;
    this.geo = Object.fromEntries(TYPES.map((t) => [t.k, meshVox(envelope(PAINT[t.k]), VS)]));
    this.bask = [0, 1].map((k) => meshVox(basket(k), VS));
    this.fire = meshVox(flame(), VS);
    // the opening sky: most are already up, a few have only just left the ground
    const open = [
      [0, 0.1, 118, 88], [1, 0.62, 92, 112], [2, 1.12, 132, 96], [3, 1.62, 70, 122], [4, 2.1, 124, 78], [5, 2.5, 138, 106],
      [6, 3.05, 96, 100], [0, 3.55, 134, 84], [1, 4.05, 108, 118], [2, 4.6, 86, 98], [3, 5.1, 132, 108], [5, 5.7, 104, 92],
    ];
    open.forEach(([k, a, rad, y]) => this.spawn(k, { a, rad, y }));
    this.spawn(1, { x: FIELD.x - 12, z: FIELD.z + 10, y: 42, rising: true });
    this.spawn(6, { x: FIELD.x + 8, z: FIELD.z - 10, y: 29, rising: true });
    this.spawn(4);
  }
  spawn(type = this.next++ % TYPES.length, pre = null) {
    const T = TYPES[type], r = this.r;
    const mat = voxMat(VS, ['BALLOON']);
    const mesh = new THREE.Group(); // its origin is the envelope's mouth
    const env = new THREE.Mesh(this.geo[T.k], mat);
    const hang = new THREE.Mesh(this.bask[type & 1], mat);
    const fire = new THREE.Mesh(this.fire, mat);
    env.castShadow = hang.castShadow = env.receiveShadow = hang.receiveShadow = true;
    fire.position.y = -2.2;
    mesh.add(env, hang, fire);
    mesh.name = `balloon ${T.en}`;
    let jx = 0, jz = 0, room = -1;
    for (let i = 0; i < 12; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 17;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      let near = 99;
      for (const o of this.list) if (o.y < 52) near = Math.min(near, Math.hypot(o.mesh.position.x - FIELD.x - x, o.mesh.position.z - FIELD.z - z));
      if (near > room) (room = near), (jx = x), (jz = z);
    }
    const b = {
      T, mesh, mat, hang, fire,
      state: pre ? (pre.rising ? 'rise' : 'cruise') : 'inflate',
      t: 0, age: pre ? r() * 70 : 0, life: 190 + r() * 160,
      x: FIELD.x + jx, z: FIELD.z + jz, vy: pre?.rising ? 3 : 0,
      speed: 3 + r() * 3.2, targetY: 84 + r() * 42, mid: 100 + r() * 20, amp: 18 + r() * 26,
      w: 0.026 + r() * 0.02, va: 0,
      spin: (0.03 + r() * 0.09) * (r() < 0.5 ? -1 : 1), yaw: r() * 6.28, ph: r() * 6.28, f: 0.3 + r() * 0.45,
      size: 0.92 + r() * 0.24, burn: 0, nextBurn: r() * 5, burnT: 0, sx: 0, sz: 0, vx: 0, vz: 0,
    };
    if (pre) {
      b.x = pre.x ?? Math.sin(pre.a) * pre.rad;
      b.z = pre.z ?? Math.cos(pre.a) * pre.rad;
      b.y = pre.y;
      if (!pre.rising) (b.targetY = pre.y), (b.mid = pre.rad), (b.amp *= 0.6);
    } else b.y = terrainY(b.x, b.z) + BASE * b.size;
    b.ang = Math.atan2(b.x, b.z);
    b.slot = pre && !pre.rising ? b.ang - this.swirl : this.freeSlot();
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
  /** user launch: when the sky is full the oldest balloon drifts off */
  release(type) {
    const active = this.list.filter((b) => b.state !== 'leave');
    const full = active.length >= this.cap;
    if (full) {
      const old = active.filter((b) => !b.followed && b.state === 'cruise').sort((a, b) => b.age - a.age)[0];
      if (old) (old.state = 'leave'), (old.t = 0);
    }
    return { b: this.spawn(type ?? undefined), full };
  }
  get count() {
    return this.list.filter((b) => b.state !== 'leave').length;
  }
  update(dt, time, wind, lm, fx) {
    this.auto -= dt;
    this.swirl += dt * 0.0075 * (0.4 + wind * 0.6);
    if (this.auto <= 0 && this.count < this.min) {
      this.spawn();
      this.auto = 6 + this.r() * 7;
    }
    this.show += ((this.visible ? 1 : 0) - this.show) * Math.min(1, dt * 2.4);
    this.roar = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], m = b.mesh;
      b.t += dt;
      b.age += dt;
      let s = 1, sy = 1;
      const px = m.position.x, pz = m.position.z;
      if (b.state === 'inflate') {
        const k = b.t / 4;
        s = 0.3 + 0.7 * ease(k * 1.1);
        sy = 0.14 + 0.86 * ease(k);
        b.burnT = 0.2;
        if (k >= 1) (b.state = 'rise'), (b.t = 0);
      } else {
        const up = b.state === 'rise' ? b.speed : b.state === 'leave' ? b.speed * 1.5 : (b.targetY - b.y) * 0.12;
        b.vy += (up - b.vy) * Math.min(1, dt * 0.6);
        b.y += b.vy * dt;
        if (b.state === 'rise' && b.y > b.targetY) b.state = 'cruise';
        if (b.state === 'cruise' && b.age > b.life && !b.followed && this.count > this.min) (b.state = 'leave'), (b.t = 0);
        const lift = Math.min(1, Math.max(0, (b.y - 34) / 36));
        const off = this.swirl + b.slot - b.ang;
        const want = Math.max(-b.w, Math.min(b.w, Math.atan2(Math.sin(off), Math.cos(off)) * 0.1)) * lift;
        b.va += (want - b.va) * Math.min(1, dt * 0.4);
        b.ang += b.va * dt;
        const rad = b.mid + Math.sin(time * 0.021 + b.ph) * b.amp;
        b.rad += (rad - b.rad) * Math.min(1, dt * 0.07 * lift);
        if (b.state === 'leave') s = sy = Math.min(1, Math.max(0, 1 - (b.t - 7) / 12));
      }
      // burner: short roars every few seconds, longer while climbing
      b.nextBurn -= dt;
      if (b.nextBurn <= 0) {
        b.burnT = b.state === 'rise' ? 1.6 + this.r() * 1.6 : 0.7 + this.r() * 1.1;
        b.nextBurn = b.burnT + (b.state === 'rise' ? 1.2 : 3.5) + this.r() * 5;
        b.fired = true;
      }
      b.burnT -= dt;
      b.burn += ((b.burnT > 0 ? 1 : 0) - b.burn) * Math.min(1, dt * 11);

      const air = b.state === 'inflate' ? 0 : Math.min(1, b.t / 9 + (b.state === 'rise' && b.y < 60 ? 0 : 1));
      const gx = (Math.sin(time * 0.23 + b.ph) * 3.2 + Math.sin(time * 0.61 + b.ph * 2) * 1.1 * wind) * air;
      const gz = Math.cos(time * 0.19 + b.ph * 1.4) * 3.2 * air;
      b.yaw += b.spin * dt * (0.3 + 0.7 * air);
      // high enough to clear the golden spire when the wind carries it over the temple
      const r0 = b.rad, over = r0 < 46 ? (46 - r0) * 1.2 : 0;
      b.lift = (b.lift || 0) + ((b.state === 'cruise' ? Math.max(0, 112 + over * 0.2 - b.y) * (r0 < 60 ? 1 : 0) : 0) - (b.lift || 0)) * Math.min(1, dt * 0.3);
      m.position.set(Math.sin(b.ang) * b.rad + gx, b.y + b.lift + Math.sin(time * b.f + b.ph) * 1.5 * air, Math.cos(b.ang) * b.rad + gz);
      const k = b.size;
      const gy = groundY(m.position.x, m.position.z);
      const floor = gy + BASE * k;
      if (m.position.y < floor) m.position.y = floor;
      const q = s * k * this.show;
      m.visible = q > 0.01;
      m.scale.set(q, sy * k * this.show, q);
      const ax = Math.sin(time * 0.5 + b.ph) * 0.035 * air, az = Math.cos(time * 0.43 + b.ph) * 0.035 * air;
      m.rotation.set(ax, b.yaw, az);
      // the basket is a damped pendulum driven by the balloon's own acceleration
      if (dt > 0) {
        const vx = (m.position.x - px) / dt, vz = (m.position.z - pz) / dt;
        const acx = Math.max(-4, Math.min(4, (vx - (b.pvx ?? vx)) / dt)), acz = Math.max(-4, Math.min(4, (vz - (b.pvz ?? vz)) / dt));
        (b.pvx = vx), (b.pvz = vz);
        b.vx += (-b.sx * 5 - b.vx * 0.5 + acx * 0.05 + Math.sin(time * 1.9 + b.ph) * 0.12 * wind) * dt;
        b.vz += (-b.sz * 5 - b.vz * 0.5 + acz * 0.05 + Math.cos(time * 1.6 + b.ph) * 0.12 * wind) * dt;
        b.sx = Math.max(-0.22, Math.min(0.22, b.sx + b.vx * dt));
        b.sz = Math.max(-0.22, Math.min(0.22, b.sz + b.vz * dt));
      }
      b.hang.rotation.set(b.sz * air - ax, 0, -b.sx * air - az);
      b.fire.scale.set(0.9 + 0.2 * Math.sin(time * 27 + b.ph), 0.4 + b.burn * (0.85 + 0.35 * Math.sin(time * 33 + b.ph)), 0.9);
      const u = b.mat.userData.u;
      u.uBurn.value = b.burn;
      u.uGlow.value = this.glow * (0.28 + 0.95 * b.burn);
      const hgt = Math.max(0, m.position.y - gy);
      const near = Math.max(0, 1 - hgt / 150) * s * this.show;
      const g = this.glow * (0.3 + b.burn) * Math.max(0, 1 - hgt / 80) * 0.8 * s * this.show;
      lm.add(m.position.x, m.position.z, 9 + hgt * 0.11, g, g * 0.55, g * 0.2, 0.3 * near);
      if (b.state === 'leave' && s <= 0.01) {
        this.scene.remove(m);
        b.mat.dispose();
        b.gone = true;
        this.list.splice(i, 1);
      }
    }
  }
}
