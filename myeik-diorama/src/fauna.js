// Life in the water. Schools of reef fish steer as boids round their reef, clownfish keep to their
// anemones, turtles graze and come up to breathe, mantas glide, a reef shark patrols, a whale
// shark cruises the deep, jellyfish drift and pulse, dolphins ride along the surface and leap.
// Every swimmer looks ahead and turns away from the floor, the rocks and the shore.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, GLOW } from './voxel.js';
import { LO, HI, terrainY, isSolid, kindAt, K } from './terrain.js';
import { REEF, WRECK, CAVE, PEARL_BAY } from './layout.js';
import { G } from './voxel.js';

const P = (h, o) => pal(h, { s: 0, ...o });
const glowP = (h, e = 0.25) => pal(h, { s: 0, e, g: GLOW.FEST });
const A = {
  or: P('#f26a1c'), wh: P('#fbf8f0'), bk: P('#1d1b1e'), ye: P('#f6d02c'), yeL: P('#ffe680'), bl: P('#2f5fd0'), blL: P('#4fa0f0'), blD: P('#1c3f9a'),
  si: P('#c8d4dc', { m: 0.5 }), siD: P('#8a9cac', { m: 0.5 }), gr: P('#6a7a8a'), grL: P('#a8b4c0'), grD: P('#4a5866'), be: P('#e8ecee'),
  tu: P('#6a7a3a'), tuD: P('#4a5a2a'), tuL: P('#8a9a4a'), sk: P('#9aa06a'), mt: P('#2a2e3a'), mtW: P('#eef0f2'), ws: P('#3a4e66'), wsS: P('#dfe8ee'),
  je: glowP('#f4c8e8', 0.3), jeB: glowP('#a8d8ff', 0.35), jeT: glowP('#f8e4ff', 0.2), sh: P('#f2c040'), oc: P('#d8603a'), ocL: P('#f0906a'), lb: P('#3a5a8a'), lbR: P('#c04a30'),
  cr: P('#d84a2a'), crL: P('#f07a4a'), sq: glowP('#f4d8d0', 0.12), sqD: P('#d8a8a0'), pu: P('#7a4ab0'), eye: P('#101010'),
};
// ---------------------------------------------------------------- bodies; nose to +z, about one unit long unless scaled
const body = (s, w, h, d, fn) => {
  const v = new Vox(-w, -h, -d, w, h, d);
  fn(v);
  const g = meshVox(v, s, { bottom: true });
  g.computeBoundingSphere();
  return g;
};
const fishShape = (v, L, H, W, col, tail, fins) => {
  for (let z = -L; z <= L; z++) {
    const t = (z + L) / (2 * L), h = Math.sin(Math.min(1, t * 1.15) * Math.PI) * H + 0.6, w = Math.sin(Math.min(1, t * 1.1) * Math.PI) * W + 0.4;
    for (let y = -Math.round(h); y <= Math.round(h); y++) for (let x = -Math.round(w); x <= Math.round(w); x++) if ((x / (w + 0.5)) ** 2 + (y / (h + 0.5)) ** 2 <= 1) v.set(x, y, z, col(x, y, z, t));
  }
  for (let y = -Math.round(H * 0.9); y <= Math.round(H * 0.9); y++) for (let k = 0; k < 3; k++) v.set(0, y, -L - 1 - k - (Math.abs(y) > H * 0.5 ? 1 : 0), tail);
  if (fins) for (let z = -L + 2; z < L - 2; z++) v.set(0, Math.round(H + 1 + Math.sin(((z + L) / (2 * L)) * Math.PI) * 1.5), z, fins), v.set(0, -Math.round(H + 1), z, fins);
  v.set(1, Math.round(H * 0.3), L - 2, A.eye), v.set(-1, Math.round(H * 0.3), L - 2, A.eye);
};
const BODIES = {
  clown: () => body(1 / 16, 3, 5, 12, (v) => fishShape(v, 8, 3.5, 2, (x, y, z) => (Math.abs(z - 4) < 1 || Math.abs(z + 2) < 1 ? A.wh : Math.abs(z - 4) < 2 || Math.abs(z + 2) < 2 ? A.bk : A.or), A.or, A.or)),
  butterfly: () => body(1 / 16, 2, 8, 10, (v) => fishShape(v, 7, 6, 1.4, (x, y, z) => (z > 3 && z < 5 ? A.bk : y > 1 ? A.ye : A.wh), A.ye, A.ye)),
  angel: () => body(1 / 16, 2, 11, 10, (v) => fishShape(v, 7, 6.5, 1.4, (x, y, z) => ((z + y * 0.5) % 4 < 1.2 ? A.ye : A.bl), A.ye, A.blL)),
  tangB: () => body(1 / 16, 3, 7, 11, (v) => fishShape(v, 8, 4.5, 1.8, (x, y, z) => (y > 2 && z < 2 && z > -5 ? A.blD : A.bl), A.ye, A.blD)),
  tangY: () => body(1 / 16, 3, 7, 10, (v) => fishShape(v, 7, 4.5, 1.6, () => A.ye, A.yeL, A.ye)),
  sardine: () => body(1 / 16, 2, 3, 11, (v) => fishShape(v, 8, 1.8, 1.2, (x, y) => (y > 0 ? A.siD : A.si), A.siD, 0)),
  turtle: () => body(1 / 8, 16, 6, 16, (v) => {
    v.ell(0, 0, 0, 9, 4.5, 11, (x, y, z) => (y < -1 ? A.sk : (x + z + 40) % 5 === 0 || Math.abs(x) % 4 === 0 ? A.tuD : y > 2 ? A.tuL : A.tu));
    v.ell(0, 0, 12, 3, 2.4, 3.4, A.sk), v.set(2, 1, 14, A.eye), v.set(-3, 1, 14, A.eye);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 9; k++) v.box(s * (8 + k) - (s > 0 ? 0 : 1), -1, 5 - Math.round(k * 0.5), s * (8 + k) - (s > 0 ? 0 : 1), 0, 7 - Math.round(k * 0.6), A.sk);
      for (let k = 0; k < 4; k++) v.box(s * (6 + k), -1, -9 - k, s * (6 + k), -1, -8 - k, A.sk);
    }
  }),
  dolphin: () => body(1 / 8, 8, 8, 24, (v) => {
    for (let z = -20; z <= 20; z++) {
      const t = (z + 20) / 40, r = Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.95) * 4 + 0.8;
      for (let y = -Math.round(r); y <= Math.round(r); y++) for (let x = -Math.round(r); x <= Math.round(r); x++) if (x * x + y * y <= r * r) v.set(x, y, z, y < -1 ? A.be : y > 2 ? A.grD : A.gr);
    }
    v.box(0, 0, 21, 0, 0, 23, A.gr), v.box(-1, -1, 21, 1, 0, 22, A.grL);
    for (let k = 0; k < 5; k++) v.box(0, 4 + k, -2 - k, 0, 4 + k, 2 - k, A.grD);
    for (let k = 0; k < 6; k++) v.box(-1 - k, -2, 9 - k, 1 + k, -2, 9 - k, A.gr);
    for (let k = 0; k < 6; k++) v.box(-2 - k, 0, -21 - (k >> 1), 1 + k, 0, -21 - (k >> 1), A.grD);
    v.set(2, 1, 15, A.eye), v.set(-3, 1, 15, A.eye);
  }),
  manta: () => body(1 / 8, 26, 3, 14, (v) => {
    for (let z = -10; z <= 10; z++) {
      const w = Math.round((1 - Math.abs(z - 2) / 12) * 24);
      for (let x = -w; x <= w; x++) {
        const t = Math.abs(x) / 24;
        v.set(x, Math.round(-t * 1.5), z - Math.round(t * t * 6), A.mt);
        v.set(x, Math.round(-t * 1.5) - 1, z - Math.round(t * t * 6), A.mtW);
      }
    }
    for (const s of [-1, 1]) v.box(s * 4 - 1, -1, 11, s * 4, 0, 13, A.mt);
    for (let z = -11; z > -26; z--) v.set(0, 0, z, A.mt);
  }),
  shark: () => body(1 / 8, 14, 10, 26, (v) => {
    fishShape(v, 20, 4, 3.2, (x, y) => (y < -1 ? A.be : A.grD), A.grD, 0);
    for (let k = 0; k < 7; k++) v.box(0, 5 + k, 2 - k, 0, 5 + k, 6 - k, k > 4 ? A.bk : A.grD);
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) v.box(s * (3 + k), -3 - (k >> 2), 8 - k, s * (3 + k), -3 - (k >> 2), 10 - k, k > 5 ? A.bk : A.grD);
    for (let k = 0; k < 8; k++) v.set(0, k, -22 - (k >> 1), A.grD), v.set(0, -Math.round(k * 0.6), -22 - (k >> 2), A.grD);
  }),
  whale: () => body(1 / 4, 14, 10, 30, (v) => {
    for (let z = -26; z <= 26; z++) {
      const t = (z + 26) / 52, w = Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.92) * 9 + 1, h = w * 0.62;
      for (let y = -Math.round(h); y <= Math.round(h); y++) for (let x = -Math.round(w); x <= Math.round(w); x++) {
        if ((x / (w + 0.4)) ** 2 + (y / (h + 0.4)) ** 2 > 1) continue;
        const spot = (x * 7 + z * 13 + y * 3) % 9 === 0 && y > -1;
        v.set(x, y, z, y < -2 ? A.be : spot ? A.wsS : A.ws);
      }
    }
    v.box(-6, -2, 26, 5, -1, 27, A.mt); // the wide mouth
    for (let k = 0; k < 6; k++) v.box(0, 6 + k, -4 - k, 0, 6 + k, 0 - k, A.ws);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) v.box(s * (8 + k), -3, 10 - k, s * (8 + k), -3, 13 - k, A.ws);
    for (let k = 0; k < 11; k++) v.set(0, k, -27 - (k >> 1), A.ws), v.set(0, -Math.round(k * 0.5), -27 - (k >> 2), A.ws);
  }),
  jelly: () => body(1 / 10, 6, 14, 6, (v) => {
    v.ell(0, 0, 0, 5, 4, 5, (x, y, z) => (y < 0 ? 0 : x * x + z * z < 6 ? A.jeB : A.je));
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785, x = Math.round(Math.cos(a) * 3), z = Math.round(Math.sin(a) * 3);
      v.box(x, -10 - (k % 3) * 2, z, x, -1, z, A.jeT);
    }
    v.box(-1, -6, -1, 0, -1, 0, A.je);
  }),
  seahorse: () => body(1 / 16, 4, 12, 4, (v) => {
    for (let y = -10; y < 10; y++) {
      const z = Math.round(Math.sin(y * 0.25) * 2), r = y > 5 ? 1.5 : y < -6 ? 0.6 : 2;
      v.box(-Math.round(r), y, z - Math.round(r), Math.round(r) - 1, y, z + Math.round(r) - 1, y % 3 ? A.sh : A.or);
    }
    v.box(0, 8, 2, 0, 9, 4, A.sh);
    for (let k = 0; k < 4; k++) v.set(0, -10 + (k > 1 ? 1 : 0), -1 + k, A.sh);
  }),
  octopus: () => body(1 / 10, 12, 8, 12, (v) => {
    v.ell(0, 4, -1, 4, 4.5, 4.6, (x, y) => (y > 6 ? A.ocL : A.oc)), v.set(2, 4, 3, A.eye), v.set(-3, 4, 3, A.eye);
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785;
      for (let t = 0; t < 10; t++) v.set(Math.round(Math.cos(a + t * 0.12) * (2 + t)), Math.round(-Math.sin(t * 0.4) * 1.5), Math.round(Math.sin(a + t * 0.12) * (2 + t)), t % 3 ? A.oc : A.ocL);
    }
  }),
  lobster: () => body(1 / 12, 10, 4, 14, (v) => {
    for (let z = -10; z <= 4; z++) v.box(-2, 0, z, 1, 2, z, z % 3 ? A.lb : A.lbR);
    for (let z = 5; z < 8; z++) v.box(-2, 0, z, 1, 3, z, A.lb);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) v.box(s * (2 + k), 0, 8 + k, s * (2 + k) + (s < 0 ? 1 : 0), 1, 8 + k, A.lbR);
      for (let k = 0; k < 13; k++) v.set(s * (1 + (k >> 2)), 2 + (k >> 3), 8 + k, A.lbR);
      for (let k = 0; k < 4; k++) v.box(s * 3, -1, -2 + k * 2, s * 5, -1, -2 + k * 2, A.lb);
    }
    for (let k = 0; k < 4; k++) v.box(-3 - k, 0, -11 - k, 2 + k, 0, -11 - k, A.lb);
  }),
  crab: () => body(1 / 12, 12, 6, 10, (v) => {
    v.ell(0, 2, 0, 6, 3, 4.5, (x, y) => (y > 3 ? A.crL : A.cr)), v.box(-2, 5, 3, -2, 6, 3, A.eye), v.box(1, 5, 3, 1, 6, 3, A.eye);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) v.box(s * 6, 0, -3 + k * 2, s * 9, 1, -3 + k * 2, A.cr), v.box(s * 9, -2, -3 + k * 2, s * 9, 0, -3 + k * 2, A.cr);
      v.box(s * 4, 2, 5, s * 7 + (s < 0 ? 1 : 0), 4, 8, A.crL);
    }
  }),
  squid: () => body(1 / 12, 5, 4, 16, (v) => {
    for (let z = -6; z <= 10; z++) {
      const r = z > 6 ? 2 - (z - 6) * 0.4 : 2.4;
      v.box(-Math.round(r), -Math.round(r), z, Math.round(r) - 1, Math.round(r) - 1, z, z % 3 ? A.sq : A.sqD);
    }
    for (const s of [-1, 1]) v.box(s * 3 - (s < 0 ? 0 : 1), -1, 6, s * 3 - (s < 0 ? 0 : 1), 0, 10, A.sq);
    for (let k = 0; k < 6; k++) v.box(-2 + k % 4, -1 + (k >> 2), -14, -2 + k % 4, -1 + (k >> 2), -7, A.sqD);
    v.set(1, 1, -4, A.eye), v.set(-2, 1, -4, A.eye);
  }),
};
// what each one is called, in the three languages of the page
export const NAMES = {
  clown: ['小丑鱼', 'Clownfish', 'လူပြက်ငါး'], butterfly: ['蝴蝶鱼', 'Butterflyfish', 'လိပ်ပြာငါး'], angel: ['神仙鱼', 'Angelfish', 'နတ်သမီးငါး'],
  tangB: ['蓝色热带鱼', 'Blue tang', 'ငါးပြာ'], tangY: ['黄色热带鱼', 'Yellow tang', 'ငါးဝါ'], sardine: ['银色鱼群', 'Silver sardines', 'ငါးသေတ္တာ အုပ်'],
  turtle: ['海龟', 'Sea turtle', 'ပင်လယ်လိပ်'], dolphin: ['海豚', 'Dolphin', 'လင်းပိုင်'], manta: ['魔鬼鱼', 'Manta ray', 'မန်တာ လိပ်ပြာငါး'],
  shark: ['礁鲨', 'Reef shark', 'သန္တာ ငါးမန်း'], whale: ['鲸鲨', 'Whale shark', 'ဝေလငါးမန်း'], jelly: ['水母', 'Jellyfish', 'ရေဘဝဲ'],
  seahorse: ['海马', 'Seahorse', 'ပင်လယ်မြင်း'], octopus: ['章鱼', 'Octopus', 'ခြေရှစ်ချောင်း ကင်းမွန်'], lobster: ['龙虾', 'Lobster', 'ပုဇွန်ထုပ်'],
  crab: ['螃蟹', 'Crab', 'ဂဏန်း'], squid: ['鱿鱼', 'Squid', 'ကင်းမွန်'],
};

const V = THREE.Vector3;
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SC = new V();
const clampV = (v, n) => (v.length() > n ? v.setLength(n) : v);

export class Fauna {
  constructor(scene, sea, { dense = 1, anemones = [] } = {}) {
    this.sea = sea;
    this.r = rng(2024);
    this.kinds = {};
    this.all = [];
    this.splash = null; // set from outside: (x, z, size) when something breaks the surface
    const r = this.r;
    const mats = {
      fish: voxMat(1 / 16, ['FISH'], { flex: 1.3, age: 0.5 }), fluke: voxMat(1 / 8, ['FLUKE'], { flex: 1.2, age: 0.1 }),
      side: voxMat(1 / 8, ['FLUKE'], { flex: 0.8, age: -0.07 }), whale: voxMat(1 / 4, ['FLUKE'], { flex: 0.35, age: -0.02 }), flap: voxMat(1 / 8, ['FLAP'], { flex: 1, age: 0.6 }),
      jelly: voxMat(1 / 10, ['PULSE'], { transparent: true, opacity: 0.78, depthWrite: false }), still: voxMat(1 / 12), slow: voxMat(1 / 16, ['FISH'], { flex: 0.3, age: 0.3 }),
      turtle: voxMat(1 / 8, ['FLAP'], { flex: 0.5, age: 0.5 }),
    };
    const reg = (k, n, mat, size, o = {}) => {
      const m = new THREE.InstancedMesh(BODIES[k](), mat, Math.max(1, n));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = o.cast ?? false;
      m.receiveShadow = true;
      m.name = NAMES[k][1].toLowerCase();
      scene.add(m);
      const kind = { k, mesh: m, list: [], size, ...o };
      this.kinds[k] = kind;
      return kind;
    };
    // cells of water by depth, to pick destinations from
    this.deep = [];
    for (let z = LO + 6; z < HI - 6; z += 4) for (let x = LO + 6; x < HI - 6; x += 4) {
      const d = -terrainY(x, z);
      if (d > 3) this.deep.push([x, z, d]);
    }
    const where = (minD, test = () => true) => {
      for (let t = 0; t < 400; t++) {
        const c = this.deep[Math.floor(r() * this.deep.length)];
        if (c[2] >= minD && test(c[0], c[1])) return c;
      }
      return this.deep[0];
    };
    const onReef = (x, z) => Math.hypot(x - REEF.x, z - REEF.z) < REEF.r - 2;
    const agent = (kind, x, y, z, o = {}) => {
      const a = { kind, p: new V(x, y, z), v: new V(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.5), yaw: r() * 6.28, pitch: 0, roll: 0, ph: r() * 9, s: kind.size * (0.85 + r() * 0.3), flee: 0, ...o };
      kind.list.push(a);
      this.all.push(a);
      return a;
    };
    // ---- schools round the reef and over the sea grass, a great shoal of sardines in the open
    this.schools = [];
    const school = (k, n, cx, cz, R, minD, speed, o = {}) => {
      const s = { k, c: new V(cx, -minD * 0.6, cz), goal: new V(cx, -minD * 0.6, cz), home: [cx, cz, R], minD, speed, members: [], wait: 0, ...o };
      for (let i = 0; i < n; i++) s.members.push(agent(this.kinds[k], cx + (r() - 0.5) * 4, -3 - r() * 3, cz + (r() - 0.5) * 4, { school: s }));
      this.schools.push(s);
    };
    const n = (x) => Math.round(x * dense);
    reg('tangB', n(110), mats.fish, 1.4), reg('tangY', n(90), mats.fish, 1.3), reg('sardine', n(160), mats.fish, 0.9);
    reg('butterfly', n(40), mats.fish, 1.3), reg('angel', n(24), mats.slow, 1.5), reg('clown', n(36), mats.fish, 1.1);
    for (const [k, cnt, cx, cz, R, d] of [['tangB', 40, 108, 24, 28, 4], ['tangB', 36, 96, -18, 26, 4], ['tangB', 34, 40, 80, 30, 6], ['tangY', 30, 126, 10, 26, 3], ['tangY', 30, 80, 0, 30, 4], ['tangY', 30, -70, 60, 40, 5],
      ['sardine', 80, 60, 110, 50, 12], ['sardine', 80, 100, 120, 40, 12], ['butterfly', 14, 112, -10, 20, 3], ['butterfly', 14, 104, 30, 20, 3], ['butterfly', 12, 0, 120, 20, 5], ['angel', 8, 118, 18, 18, 4], ['angel', 8, 100, -4, 18, 4], ['angel', 8, 80, 84, 16, 8]]) {
      if (this.kinds[k].list.length + cnt * dense > this.kinds[k].mesh.count + 1) continue;
      school(k, n(cnt), cx, cz, R, d, k === 'sardine' ? 3.4 : k === 'angel' ? 1.1 : 1.8, { tight: k === 'sardine' ? 1.6 : 1 });
    }
    // clownfish in pairs and threes at anemones on the reef
    const homes = anemones.filter((a) => onReef(a.x, a.z)).slice(0, 14);
    homes.forEach((h, i) => {
      for (let k = 0; k < (i % 2 ? 2 : 3); k++) if (this.kinds.clown.list.length < this.kinds.clown.mesh.count) agent(this.kinds.clown, h.x, h.y + 1, h.z, { home: new V(h.x, h.y + 1.1 * h.s, h.z), hover: true });
    });
    // ---- the big ones
    const cruise = (k, cnt, mat, size, minD, speed, test, o = {}) => {
      reg(k, cnt, mat, size, o);
      for (let i = 0; i < cnt; i++) {
        const c = where(minD, test);
        agent(this.kinds[k], c[0], -Math.min(c[2] * 0.5, 8), c[1], { cruise: true, minD, speed: speed * (0.85 + r() * 0.3), goal: null, ...o.agent });
      }
    };
    cruise('turtle', n(8), mats.turtle, 0.75, 4, 1.2, (x, z) => onReef(x, z) || kindAt(x, z) === K.WEED, { cast: true });
    cruise('manta', 3, mats.flap, 1.2, 9, 2.0, () => true);
    cruise('shark', 2, mats.side, 1, 6, 2.6, (x, z) => Math.hypot(x - REEF.x, z - REEF.z) < REEF.r + 20);
    cruise('whale', 1, mats.whale, 1.1, 15, 2.2, () => true, { agent: { big: true } });
    cruise('squid', 7, mats.slow, 0.8, 8, 0.8, (x, z) => Math.hypot(x - WRECK.x, z - WRECK.z) < 30);
    // jellyfish drift in the open water, a little crowd of them in the south-west
    reg('jelly', n(32), mats.jelly, 1.3);
    for (let i = 0; i < n(32); i++) {
      const c = where(6, (x, z) => i < 14 || (x < 20 && z > 40));
      agent(this.kinds.jelly, c[0], -2 - r() * Math.min(c[2] - 3, 12), c[1], { drift: true, base: -2 - r() * Math.min(c[2] - 3, 12) });
    }
    // dolphins: a pod near the surface
    reg('dolphin', 5, mats.fluke, 0.8, { cast: true });
    this.pod = { c: new V(70, -1.6, 96), goal: null, leap: 0, follow: null };
    for (let i = 0; i < 5; i++) agent(this.kinds.dolphin, 70 + i * 3, -1.6, 96 + (i % 2) * 3, { dolphin: true, jump: -1, next: 4 + r() * 10, slot: new V(Math.cos(i * 1.3) * (2 + i), 0, Math.sin(i * 1.3) * (2 + i)) });
    // on the floor: seahorses in the grass, octopus on rocks, lobsters near the cave, crabs everywhere
    reg('seahorse', n(14), mats.still, 1), reg('octopus', 4, mats.still, 0.8), reg('lobster', 6, mats.still, 0.8), reg('crab', n(30), mats.still, 0.7, { cast: true });
    const floorAt = (k, cnt, test, o = {}) => {
      for (let i = 0; i < cnt; i++) {
        const c = where(2.5, test);
        const x = c[0] + (r() - 0.5) * 3, z = c[1] + (r() - 0.5) * 3;
        agent(this.kinds[k], x, terrainY(x, z) + (k === 'seahorse' ? 0.9 : 0), z, { floor: true, home: new V(x, 0, z), ...o });
      }
    };
    floorAt('seahorse', n(14), (x, z) => kindAt(x, z) === K.WEED || kindAt(x, z) === K.REEF);
    floorAt('octopus', 4, (x, z) => onReef(x, z));
    floorAt('lobster', 6, (x, z) => Math.hypot(x - CAVE.x, z - CAVE.z) < 22 || Math.hypot(x - WRECK.x, z - WRECK.z) < 20);
    floorAt('crab', n(18), (x, z) => onReef(x, z) || Math.hypot((x - PEARL_BAY.x) / PEARL_BAY.a, (z - PEARL_BAY.z) / PEARL_BAY.b) < 1.2, { walk: true });
    // crabs on the beaches too: they scuttle about at low tide
    for (let i = 0, t = 0; i < n(12) && t < 4000; t++) {
      const x = LO + 5 + r() * (HI - LO - 10), z = LO + 5 + r() * (HI - LO - 10), y = terrainY(x, z);
      if (kindAt(x, z) !== K.SAND || y < -1.6 || y > 1.6) continue;
      agent(this.kinds.crab, x, y, z, { floor: true, walk: true, beach: true, home: new V(x, 0, z) }), i++;
    }
    this.count = Object.fromEntries(Object.entries(this.kinds).map(([k, v]) => [k, v.list.length]));
    this.count.fish = ['tangB', 'tangY', 'sardine', 'butterfly', 'angel', 'clown'].reduce((s, k) => s + this.kinds[k].list.length, 0);
    this.tmp = new V();
    this.tmp2 = new V();
    this.time = 0;
  }

  /** is this a free place for a swimmer: in the water, above the floor, off the piles */
  free(x, y, z, clear = 0.8) {
    if (x < LO + 1.5 || x > HI - 1.5 || z < LO + 1.5 || z > HI - 1.5) return false;
    if (y > G.uSea.value - 0.4) return false;
    if (y < terrainY(x, z) + clear) return false;
    return !isSolid(x, z) || y < -6;
  }
  /** steer a velocity away from the floor, the surface, the edge of the slab and the shore */
  avoid(a, v, clear, look) {
    const p = a.p, sp = Math.max(0.5, v.length()), d = this.tmp.copy(v).normalize();
    for (const L of [look * 0.5, look]) {
      const x = p.x + d.x * L * sp, z = p.z + d.z * L * sp, y = p.y + d.y * L * sp;
      if (this.free(x, y, z, clear)) continue;
      // which way is open: left, right, up, back
      const side = (an) => {
        const c = Math.cos(an), s = Math.sin(an), nx = d.x * c - d.z * s, nz = d.x * s + d.z * c;
        return this.free(p.x + nx * L * sp, p.y, p.z + nz * L * sp, clear) ? [nx, nz] : null;
      };
      const o = side(0.9) || side(-0.9) || side(1.8) || side(-1.8) || [-d.x, -d.z];
      v.x += (o[0] * sp - v.x) * 0.25;
      v.z += (o[1] * sp - v.z) * 0.25;
      const floor = terrainY(x, z);
      if (y < floor + clear + 0.5) v.y += 0.6;
      if (y > G.uSea.value - 1) v.y -= 0.6;
      return true;
    }
    return false;
  }
  /** scare the fish away from a point (a click on the water, a diver, a boat) */
  scare(x, z, R = 16, y = null) {
    for (const a of this.all) {
      if (!a.school && !a.hover) continue;
      const dx = a.p.x - x, dz = a.p.z - z, d = Math.hypot(dx, dz);
      if (d > R || (y !== null && Math.abs(a.p.y - y) > 8)) continue;
      a.flee = 2.2;
      a.fv = new V(dx / (d + 0.1), -0.3, dz / (d + 0.1)).multiplyScalar(6 + (R - d) * 0.3);
    }
  }
  /** a show: each dolphin leaps in turn, a few times over */
  show(n = 3) {
    const L = this.kinds.dolphin.list;
    L.forEach((a, i) => ((a.next = 0.3 + i * 0.55), (a.shows = n)));
  }
  nearestOf(k, x, y, z) {
    let best = null, bd = 1e9;
    for (const a of this.kinds[k].list) {
      const d = a.p.distanceTo(this.tmp.set(x, y, z));
      if (d < bd) (bd = d), (best = a);
    }
    return best;
  }
  /** the dolphins come alongside this boat ({ x, z, yaw, speed }) or go back to their own ways */
  follow(boat) {
    this.pod.follow = boat;
  }

  update(dt, time, st) {
    this.time = time;
    const r = this.r, seaY = G.uSea.value, tmp = this.tmp2;
    // ---- schools: each has a goal that wanders round its home; members flock to it
    for (const s of this.schools) {
      if ((s.wait -= dt) < 0 || s.c.distanceTo(s.goal) < 3) {
        s.wait = 6 + r() * 8;
        for (let t = 0; t < 20; t++) {
          const x = s.home[0] + (r() - 0.5) * 2 * s.home[2], z = s.home[1] + (r() - 0.5) * 2 * s.home[2], fl = terrainY(x, z);
          if (seaY - fl < s.minD * 0.6 || !this.free(x, fl + 2, z)) continue;
          s.goal.set(x, Math.max(fl + 1.6, Math.min(seaY - 1.2, fl + 2 + r() * (seaY - fl - 3) * 0.5)), z);
          break;
        }
      }
      const c = s.c.set(0, 0, 0), av = this.tmp.set(0, 0, 0), m = s.members;
      for (const a of m) c.add(a.p), av.add(a.v);
      c.divideScalar(m.length || 1);
      av.divideScalar(m.length || 1);
      for (let i = 0; i < m.length; i++) {
        const a = m[i], v = a.v;
        if (a.flee > 0) {
          a.flee -= dt;
          v.lerp(a.fv, Math.min(1, dt * 4));
        } else {
          // cohesion, alignment, a pull to the goal, separation from close neighbours
          tmp.copy(c).sub(a.p).multiplyScalar(0.6 * s.tight);
          v.addScaledVector(tmp, dt);
          v.addScaledVector(av.clone().sub(v), dt * 1.2);
          tmp.copy(s.goal).sub(a.p);
          v.addScaledVector(tmp.setLength(Math.min(tmp.length(), 4)), dt * 0.35);
          for (let j = Math.max(0, i - 6); j < Math.min(m.length, i + 6); j++) {
            if (j === i) continue;
            const b = m[j], dx = a.p.x - b.p.x, dy = a.p.y - b.p.y, dz = a.p.z - b.p.z, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < 0.8 && d2 > 1e-6) v.x += (dx / d2) * dt * 1.4, v.y += (dy / d2) * dt * 0.8, v.z += (dz / d2) * dt * 1.4;
          }
          v.x += Math.sin(time * 0.7 + a.ph) * dt * 0.4;
          v.z += Math.cos(time * 0.6 + a.ph * 1.3) * dt * 0.4;
          v.y *= 1 - dt * 1.5;
        }
        this.avoid(a, v, 0.9, 1.2);
        clampV(v, a.flee > 0 ? 8 : s.speed * (1 + Math.sin(time + a.ph) * 0.15));
        this.move(a, dt, 0.9);
      }
    }
    // ---- clownfish hover over their anemone and dart back into it when scared
    for (const a of this.kinds.clown.list) {
      const h = a.home, t = time * 0.8 + a.ph;
      const want = tmp.set(h.x + Math.sin(t) * 0.9, h.y + 0.4 + Math.sin(t * 1.3) * 0.3 - (a.flee > 0 ? 0.6 : 0), h.z + Math.cos(t * 0.9) * 0.9);
      if (a.flee > 0) a.flee -= dt;
      a.v.copy(want).sub(a.p).multiplyScalar(2.2);
      this.move(a, dt, 0.3, true);
    }
    // ---- the cruisers: turtles, mantas, sharks, the whale shark, squid
    for (const k of ['turtle', 'manta', 'shark', 'whale', 'squid']) for (const a of this.kinds[k].list) {
      if (!a.goal || a.p.distanceTo(a.goal) < 4 || (a.wait = (a.wait || 0) - dt) < -40) {
        a.wait = 0;
        const R = k === 'squid' ? 18 : k === 'turtle' ? 40 : 90;
        for (let t = 0; t < 30; t++) {
          const c = this.deep[Math.floor(r() * this.deep.length)];
          if (c[2] < a.minD || Math.hypot(c[0] - a.p.x, c[1] - a.p.z) > R || Math.hypot(c[0] - a.p.x, c[1] - a.p.z) < 8) continue;
          if (k === 'squid' && Math.hypot(c[0] - WRECK.x, c[1] - WRECK.z) > 30) continue;
          const fl = -c[2];
          a.goal = new V(c[0], k === 'turtle' && r() < 0.3 ? seaY - 0.8 : fl + Math.max(2, Math.min(c[2] - 2.5, c[2] * (0.3 + r() * 0.4))), c[1]);
          break;
        }
        if (!a.goal) a.goal = a.p.clone();
      }
      tmp.copy(a.goal).sub(a.p);
      const want = tmp.setLength(a.speed);
      a.v.lerp(want, Math.min(1, dt * (k === 'whale' ? 0.25 : 0.6)));
      const clear = k === 'whale' ? 4.5 : k === 'manta' ? 2.5 : 1.6;
      this.avoid(a, a.v, clear, k === 'whale' ? 5 : 3);
      clampV(a.v, a.speed * 1.4);
      this.move(a, dt, clear);
      // a turtle at the top takes a breath, then dives
      if (k === 'turtle' && a.p.y > seaY - 1.3 && !a.breath) (a.breath = 1), this.splash?.(a.p.x, a.p.z, 0.8);
      if (a.p.y < seaY - 3) a.breath = 0;
    }
    // ---- jellyfish rise with each beat and sink between
    for (const a of this.kinds.jelly.list) {
      const t = time * 2.2 + a.p.x * 1.3 + a.p.z * 0.7;
      a.v.set(0.25 + Math.sin(time * 0.05 + a.ph) * 0.2, Math.max(0, Math.sin(t)) * 0.45 - 0.16, 0.1 + Math.cos(time * 0.04 + a.ph) * 0.2);
      if (a.p.y < a.base - 3) a.v.y += 0.3;
      if (!this.free(a.p.x + a.v.x * 3, a.p.y, a.p.z + a.v.z * 3, 1.5)) a.v.x *= -1, a.v.z *= -1, (a.ph += 3.1);
      a.p.addScaledVector(a.v, dt);
      if (!this.free(a.p.x, a.p.y, a.p.z, 1.2)) a.p.y = Math.min(seaY - 1, Math.max(a.p.y, terrainY(a.p.x, a.p.z) + 1.5));
      a.yaw = a.ph, a.pitch = 0;
    }
    // ---- dolphins: swim as a pod near the top, leap one by one
    this.dolphins(dt, time, seaY);
    // ---- on the floor
    for (const k of ['seahorse', 'octopus', 'lobster', 'crab']) for (const a of this.kinds[k].list) {
      if (a.walk) {
        // sideways scuttles, pauses, back towards home
        a.t = (a.t || 0) - dt;
        if (a.t < 0) (a.t = 1 + r() * 3), (a.dir = r() < 0.4 ? 0 : (r() < 0.5 ? 1 : -1) * (0.8 + r() * 0.8));
        const hx = a.home.x - a.p.x, hz = a.home.z - a.p.z, side = a.yaw + Math.PI / 2;
        let vx = Math.sin(side) * a.dir, vz = Math.cos(side) * a.dir;
        if (Math.hypot(hx, hz) > 4) (vx += hx * 0.2), (vz += hz * 0.2);
        const nx = a.p.x + vx * dt, nz = a.p.z + vz * dt, ny = terrainY(nx, nz);
        // beach crabs keep to the wet sand; the others stay under water
        const ok = a.beach ? ny > seaY - 0.8 && ny < seaY + 1.5 : ny < seaY - 1;
        if (ok && Math.abs(ny - a.p.y) < 0.8) (a.p.x = nx), (a.p.z = nz), (a.p.y = ny);
        else a.dir = -a.dir;
        a.yaw += Math.sin(time * 0.3 + a.ph) * dt * 0.3;
        a.hide = a.beach ? (seaY > a.p.y + 0.4 ? 1 : 0) : 0; // under the incoming tide they dig in
      } else if (k === 'seahorse') {
        a.p.y = terrainY(a.home.x, a.home.z) + 1 + Math.sin(time * 0.8 + a.ph) * 0.15;
        a.yaw = a.ph + Math.sin(time * 0.3 + a.ph) * 0.4;
      } else if (k === 'octopus') {
        const t = time * 0.12 + a.ph;
        a.p.x = a.home.x + Math.sin(t) * 2, a.p.z = a.home.z + Math.cos(t * 0.8) * 2;
        a.p.y = terrainY(a.p.x, a.p.z) + 0.3 + Math.max(0, Math.sin(t * 3)) * 0.8;
        a.yaw = t;
      } else {
        a.yaw = a.ph + Math.sin(time * 0.2 + a.ph) * 0.3;
        a.p.y = terrainY(a.p.x, a.p.z) + 0.2;
      }
    }
    // ---- write the matrices
    for (const k in this.kinds) {
      const kind = this.kinds[k], m = kind.mesh;
      kind.list.forEach((a, i) => {
        Q.setFromEuler(E.set(-a.pitch, a.yaw, a.roll || 0, 'YXZ'));
        const s = a.hide ? 0.001 : a.s;
        m.setMatrixAt(i, M4.compose(a.p, Q, SC.set(s, s, s)));
      });
      m.count = kind.list.length;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  /** move along the velocity, turning the body smoothly to face it */
  move(a, dt, clear, hover = false) {
    const v = a.v, p = a.p;
    const nx = p.x + v.x * dt, ny = p.y + v.y * dt, nz = p.z + v.z * dt;
    if (this.free(nx, ny, nz, clear * 0.6)) p.set(nx, ny, nz);
    else if (this.free(nx, p.y, nz, clear * 0.6)) p.x = nx, p.z = nz, v.y *= -0.5;
    else v.multiplyScalar(-0.3);
    const h = Math.hypot(v.x, v.z);
    if (h > 0.05 || !hover) {
      const want = Math.atan2(v.x, v.z), d = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw));
      a.yaw += d * Math.min(1, dt * (a.kind.size > 3 ? 1.2 : 6));
      a.roll = -d * 0.4;
    }
    a.pitch += (Math.atan2(v.y, Math.max(h, 0.3)) * 0.8 - a.pitch) * Math.min(1, dt * 3);
  }
  dolphins(dt, time, seaY) {
    const pod = this.pod, r = this.r, L = this.kinds.dolphin.list;
    // the pod's goal: alongside a boat if there is one to follow, else somewhere out in the open
    if (pod.follow && pod.follow.speed > 1.5) {
      const b = pod.follow;
      pod.goal = new V(b.x + Math.cos(b.yaw) * 7 + Math.sin(b.yaw) * 4, seaY - 1.6, b.z - Math.sin(b.yaw) * 7 + Math.cos(b.yaw) * 4);
    } else if (!pod.goal || pod.c.distanceTo(pod.goal) < 6) {
      for (let t = 0; t < 40; t++) {
        const c = this.deep[Math.floor(r() * this.deep.length)];
        if (c[2] > 8 && Math.hypot(c[0] - pod.c.x, c[1] - pod.c.z) < 80) {
          pod.goal = new V(c[0], seaY - 1.6, c[1]);
          break;
        }
      }
    }
    if (pod.goal) {
      const d = this.tmp.copy(pod.goal).sub(pod.c);
      d.y = 0;
      const sp = pod.follow && pod.follow.speed > 1.5 ? Math.max(4, pod.follow.speed * 1.1) : 3.2;
      if (d.length() > 0.5) pod.c.addScaledVector(d.setLength(Math.min(d.length(), sp * dt)), 1);
      if (!this.free(pod.c.x, seaY - 2, pod.c.z, 2)) pod.goal = null;
    }
    for (const a of L) {
      if (a.jump >= 0) {
        // the leap: a parabola out of the water and back in, the body pitched along it
        a.jump += dt / 1.5;
        const t = a.jump, H = a.high || 4.2;
        a.p.x += Math.sin(a.yaw) * dt * 7, a.p.z += Math.cos(a.yaw) * dt * 7;
        a.p.y = seaY - 1.2 + Math.sin(t * Math.PI) * H;
        a.pitch = Math.cos(t * Math.PI) * 0.9;
        if (t > 0.92 && !a.dove) (a.dove = true), this.splash?.(a.p.x, a.p.z, 1.6);
        if (t >= 1) (a.jump = -1), (a.dove = false), (a.next = a.shows > 0 ? 1.4 + r() : 5 + r() * 12), a.shows && a.shows--;
        continue;
      }
      const want = this.tmp.copy(pod.c).add(a.slot);
      want.y = seaY - 1.4 - Math.sin(time * 1.4 + a.ph) * 0.7;
      a.v.lerp(want.sub(a.p).multiplyScalar(1.4), Math.min(1, dt * 2));
      clampV(a.v, 9);
      a.p.addScaledVector(a.v, dt);
      const fl = terrainY(a.p.x, a.p.z);
      if (a.p.y < fl + 1.5) a.p.y = fl + 1.5;
      const h = Math.hypot(a.v.x, a.v.z);
      if (h > 0.2) a.yaw += Math.atan2(Math.sin(Math.atan2(a.v.x, a.v.z) - a.yaw), Math.cos(Math.atan2(a.v.x, a.v.z) - a.yaw)) * Math.min(1, dt * 3);
      a.pitch = Math.sin(time * 1.4 + a.ph) * 0.15;
      // time to leap? only where the water is deep enough
      if ((a.next -= dt) < 0 && seaY - fl > 4 && this.free(a.p.x + Math.sin(a.yaw) * 10, seaY - 2, a.p.z + Math.cos(a.yaw) * 10, 2)) {
        a.jump = 0;
        a.high = 3.5 + r() * 2.5;
        this.splash?.(a.p.x, a.p.z, 1.2);
      } else if (a.next < 0) a.next = 1;
    }
  }
}
