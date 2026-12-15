// Everything that moves on wheels or keels. The train: a diesel at each end and three coaches,
// out of the tunnel in the hills, over the viaduct and down to the station, where it stands with
// its doors open, then away again; its wheels turn with the distance run, its windows light at
// dusk. The river boats: long-tails up and down the Ayeyarwady, a ferry across it between the two
// landing stages, fishing boats on the Mali Kha by the shingle. The road: motorbikes, trishaws,
// a small bus and pickups in town, an ox cart from the village to the bridge.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, GLOW, G } from './voxel.js';
import { groundY, terrainY, isSolid, SEA, TIDE } from './terrain.js';
import { RIVERS, nearestRiver, CONFLUENCE } from './layout.js';
import { PLAN } from './town.js';
import { Path, soften } from './people.js';

const V = THREE.Vector3;
const C = {
  blue: pal('#1f4f8f'), blueD: pal('#183e70'), yel: pal('#f2c42c'), cream: pal('#efe4c8'), creamD: pal('#ddd0b0'), roof: pal('#c9ccd0', { m: 0.3 }), roofD: pal('#9aa0a6', { m: 0.3 }),
  red: pal('#b82532'), dark: pal('#2a2a2e'), steel: pal('#5a5e62', { m: 0.6 }), glass: pal('#3a5060'), win: pal('#ffd48a', { e: 0.9, g: GLOW.WINDOW }),
  head: pal('#fff4c8', { e: 1, g: GLOW.LAMP }), tail: pal('#ff4a3a', { e: 1, g: GLOW.LAMP }), door: pal('#8a6a3a'),
  wood: pal('#9a6a42'), woodD: pal('#6a4628'), woodL: pal('#c09060'), deck: pal('#b89068'), bottom: pal('#6a3a2a'),
  hullB: pal('#2f6fb0'), hullR: pal('#c8402e'), hullG: pal('#2f8a5a'), hullY: pal('#e8b830'), stripe: pal('#f8f4ea'), canvas: pal('#e8e0c8'), engine: pal('#5a5a5a', { m: 0.5 }), metal: pal('#a0a4a8', { m: 0.6 }),
  skin: pal('#b5784c'), shirt: pal('#e8e4da'), shirtB: pal('#3f6fb0'), longyi: pal('#6a3a5a'), hat: pal('#d8b56c'), lampW: pal('#ffe6a0', { e: 1, g: GLOW.LAMP }),
  tire: pal('#222222'), chrome: pal('#c8ccd0', { m: 0.7 }), bike1: pal('#c8402e'), bike2: pal('#2f6fb0'), bike3: pal('#2a2a2e'), bus: pal('#e8b830'), bus2: pal('#2f8a5a'), pick: pal('#f4f0e8'),
  ox: pal('#c9b490'), oxD: pal('#a89470'), cart: pal('#8a5c3a'), wheelW: pal('#6a4628'), net: pal('#c8c0a8'),
};
const person = (v, x, y, z, shirt = C.shirt, hat = true) => {
  v.box(x, y, z, x + 1, y + 2, z + 1, C.longyi);
  v.box(x, y + 3, z, x + 1, y + 5, z + 1, shirt);
  v.box(x, y + 6, z, x + 1, y + 7, z + 1, C.skin);
  if (hat) v.box(x - 1, y + 8, z - 1, x + 2, y + 8, z + 2, C.hat), v.box(x, y + 9, z, x + 1, y + 9, z + 1, C.hat);
};

// ---------------------------------------------------------------- the train
/** a car along z: the loco has a cab and lamps at its outer end (+z) */
function loco() {
  const v = new Vox(-7, 0, -17, 7, 20, 17);
  v.box(-6, 3, -16, 5, 4, 16, C.dark); // the frame
  v.box(-5, 5, -15, 4, 14, 15, C.blue);
  v.box(-5, 9, -15, 4, 10, 15, C.yel); // the stripe
  v.box(-6, 15, -16, 5, 16, 16, C.roof);
  // the cab at the outer end with its windscreen and a headlamp; grilles along the hood
  v.box(-5, 11, 13, 4, 13, 15, C.glass), v.box(-1, 7, 15, 0, 8, 15, C.head), v.set(-4, 5, 15, C.tail), v.set(3, 5, 15, C.tail);
  for (let z = -12; z < 10; z += 3) for (const x of [-5, 4]) v.box(x, 6, z, x, 8, z + 1, C.blueD);
  for (let z = 6; z < 12; z += 2) for (const x of [-5, 4]) v.box(x, 11, z, x, 13, z, C.glass);
  v.box(-1, 17, -6, 0, 18, -2, C.roofD);
  return v;
}
function coach(seed) {
  const v = new Vox(-7, 0, -15, 7, 18, 15);
  v.box(-6, 3, -14, 5, 4, 14, C.dark);
  v.box(-5, 5, -14, 4, 9, 14, C.blue);
  v.box(-5, 10, -14, 4, 14, 14, C.cream);
  for (let z = -11; z < 12; z += 4) for (const x of [-5, 4]) v.box(x, 11, z, x, 13, z + 2, C.win);
  for (const z of [-14, 13]) v.box(-2, 5, z, 1, 13, z, C.door);
  for (const s of [-12, 11]) for (const x of [-5, 4]) v.box(x, 5, s, x, 13, s + 1, C.creamD);
  v.box(-6, 15, -15, 5, 15, 15, C.roof), v.box(-4, 16, -14, 3, 16, 14, C.roofD);
  void seed;
  return v;
}
function wheel() {
  const v = new Vox(-1, -3, -3, 1, 3, 3);
  for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
    const d = Math.hypot(y, z);
    if (d < 3.4) v.box(-1, y, z, 0, y, z, d > 2.4 ? C.steel : y === 0 || z === 0 ? C.chrome : C.dark);
  }
  return v;
}
const CARS = [{ k: 'loco', L: 8.5 }, { k: 'coach', L: 7.5 }, { k: 'coach', L: 7.5 }, { k: 'coach', L: 7.5 }, { k: 'loco', L: 8.5, rev: true }];
const GAP = 0.6;

export class Train {
  constructor(scene) {
    const P = PLAN;
    this.pts = P.rail;
    this.lvl = P.railY;
    this.mouth = P.railMouth;
    this.n = this.pts.length;
    // where the head of the train stops: by the far end of the platform
    const st = P.station;
    let si = 0, bd = 1e9;
    this.pts.forEach(([x, z], i) => {
      const d = Math.hypot(x - st.x, z - (st.z + 10));
      if (d < bd) (bd = d), (si = i);
    });
    this.stopAt = Math.min(this.n - 4, si);
    this.len = CARS.reduce((a, c) => a + c.L + GAP, -GAP);
    this.home = this.mouth - this.len - 6; // standing out of sight in the tunnel
    this.s = this.home;
    this.v = 0;
    this.state = 'away';
    this.wait = 6;
    this.dir = 1;
    this.turns = 0;
    const q = voxMat(0.25);
    this.meshes = CARS.map((c) => {
      const m = new THREE.Mesh(meshVox(c.k === 'loco' ? loco() : coach(1), 0.25, { bottom: false }), q);
      m.castShadow = m.receiveShadow = true;
      m.name = 'train';
      scene.add(m);
      return m;
    });
    this.wheels = new THREE.InstancedMesh(meshVox(wheel(), 0.25, { bottom: false }), q, CARS.length * 4);
    this.wheels.castShadow = true;
    this.wheels.frustumCulled = false;
    this.wheels.name = 'train wheels';
    scene.add(this.wheels);
    this.o = new THREE.Object3D();
    this.onArrive = this.onDepart = this.onHorn = () => {};
    this.doors = [];
    this.open = false;
    this.cars = CARS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 }));
    this.place();
  }
  /** a point at distance s along the line, with the level of its bed */
  at(s, out) {
    const i = Math.max(0, Math.min(this.n - 1.001, s)), k = Math.floor(i), t = i - k, a = this.pts[k], b = this.pts[Math.min(this.n - 1, k + 1)];
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    out.y = this.lvl[k] + (this.lvl[Math.min(this.n - 1, k + 1)] - this.lvl[k]) * t;
    return out;
  }
  /** set every car from the position of the head */
  place() {
    let s = this.s;
    const A = {}, Bq = {}, o = this.o;
    let w = 0;
    CARS.forEach((c, i) => {
      const mid = s - c.L / 2;
      this.at(mid + c.L * 0.32, A), this.at(mid - c.L * 0.32, Bq);
      const yaw = Math.atan2(A.x - Bq.x, A.z - Bq.z), pitch = -Math.atan2(A.y - Bq.y, Math.hypot(A.x - Bq.x, A.z - Bq.z));
      const m = this.meshes[i];
      m.position.set((A.x + Bq.x) / 2, (A.y + Bq.y) / 2 + 0.1, (A.z + Bq.z) / 2);
      m.rotation.set(pitch, yaw + (c.rev ? Math.PI : 0), 0, 'YXZ');
      // out of sight inside the hill
      m.visible = mid > this.mouth - c.L * 0.5 - 1;
      Object.assign(this.cars[i], { x: m.position.x, y: m.position.y, z: m.position.z, yaw });
      for (const k of [-1, 1]) for (const side of [-1, 1]) {
        o.position.set(side * 1.25, 0.8, k * c.L * 0.3).applyEuler(m.rotation).add(m.position);
        o.rotation.set(pitch, yaw, 0, 'YXZ');
        o.rotateX(this.spin);
        o.scale.setScalar(m.visible ? 1 : 0);
        o.updateMatrix();
        this.wheels.setMatrixAt(w++, o.matrix);
      }
      s -= c.L + GAP;
    });
    this.wheels.instanceMatrix.needsUpdate = true;
    // the doors of the coaches, on the platform side
    this.doors = this.cars.slice(1, 4).map((c) => [c.x + Math.cos(c.yaw) * 2.2, c.z - Math.sin(c.yaw) * 2.2]);
  }
  get spin() {
    return (this.s / 0.85) % (Math.PI * 2);
  }
  /** call it now: if it waits in the tunnel, it sets off at once */
  call() {
    if (this.state === 'away') this.wait = 0;
    else if (this.state === 'stand') this.wait = Math.min(this.wait, 26);
  }
  /** back into the tunnel at once, to set off again in `wait` seconds */
  reset(wait = 0) {
    Object.assign(this, { s: this.home, v: 0, state: 'away', wait, open: false });
    this.place();
  }
  /** for the film: running at full speed with its head at z, on the way in */
  runFrom(z) {
    const o = {};
    let s = this.home;
    while (s < this.stopAt - 1) {
      this.at(s, o);
      if (o.z > z) break;
      s += 0.5;
    }
    Object.assign(this, { s, v: 5.4, state: 'in', wait: 0, open: false });
    this.place();
  }
  update(dt, st) {
    const amax = 0.9, vmax = 5.4;
    // the timetable: none between half past ten at night and five
    const runs = st.hour > 5 && st.hour < 22.5;
    if (this.state === 'away') {
      this.v = 0;
      if (runs && (this.wait -= dt) < 0) (this.state = 'in'), this.onHorn(this.cars[0]);
    } else if (this.state === 'in') {
      // slow down so as to stop with the head at the end of the platform
      const left = this.stopAt - this.s, want = Math.min(vmax * (st.snow > 0.5 ? 0.6 : 1), Math.sqrt(Math.max(0, 2 * amax * 0.8 * left)));
      this.v += Math.max(-amax * 1.5, Math.min(amax, (want - this.v) * 2)) * dt;
      this.s += this.v * dt;
      if (left < 0.05) (this.s = this.stopAt), (this.v = 0), (this.state = 'stand'), (this.wait = 26), (this.open = true), this.onArrive(this);
    } else if (this.state === 'stand') {
      if ((this.wait -= dt) < 0) (this.state = 'out'), (this.open = false), this.onDepart(this), this.onHorn(this.cars[0]);
    } else if (this.state === 'out') {
      // back the way it came: the loco at the other end leads
      this.v = Math.min(vmax, this.v + amax * dt);
      this.s -= this.v * dt;
      if (this.s < this.home) (this.s = this.home), (this.state = 'away'), (this.wait = 30 + Math.random() * 40);
    }
    this.place();
    this.here = this.state === 'stand' || (this.state === 'in' && this.stopAt - this.s < 20);
  }
  /** headlamps and lit windows on the ground at night */
  lamps(lm, night) {
    if (night < 0.05 || this.state === 'away') return;
    const front = this.state === 'out' ? this.cars[4] : this.cars[0], dir = this.state === 'out' ? -1 : 1;
    lm.add(front.x + Math.sin(front.yaw) * 6 * dir, front.z + Math.cos(front.yaw) * 6 * dir, 7, 0.9 * night, 0.85 * night, 0.6 * night, 0);
    for (const c of this.cars.slice(1, 4)) lm.add(c.x, c.z, 5, 0.6 * night, 0.45 * night, 0.25 * night, 0);
  }
  pose() {
    const c = this.state === 'out' ? this.cars[4] : this.cars[0];
    return { x: c.x, y: c.y, z: c.z, yaw: c.yaw + (this.state === 'out' ? Math.PI : 0) };
  }
}

// ---------------------------------------------------------------- boats
function hull(v, L, W, top, side, below, { bow = 4 } = {}) {
  for (let z = -L; z <= L; z++) {
    const t = (z + L) / (2 * L), nose = t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.6 : 1, tail = t < 0.08 ? 0.85 + t * 1.8 : 1;
    const w = Math.max(1, Math.round(W * nose * tail)), rise = Math.round(Math.max(0, t - 0.7) * bow * 3.3);
    for (let y = -4; y <= top + rise; y++) {
      const k = y < 0 ? 1 - (y + 4) / 4 : 0, ww = Math.round(w * (1 - k * 0.55));
      for (let x = -ww; x < ww; x++) {
        const edge = x === -ww || x === ww - 1 || z === -L || (t > 0.7 && Math.abs(x) >= ww - 2);
        if (y === top + rise || edge || y === -4) v.set(x, y, z, y < -1 ? below : y >= top + rise - 1 ? C.stripe : side);
      }
    }
    for (let x = -w + 1; x < w - 1; x++) v.set(x, Math.min(top - 2, 1), z, C.deck);
  }
}
const BOATS = {
  longtail: { L: 6, speed: 4.2, make: (seed) => {
    const v = new Vox(-8, -6, -30, 8, 18, 30), c = [C.hullB, C.hullY, C.hullR, C.hullG][seed % 4];
    hull(v, 24, 5, 3, c, C.bottom, { bow: 9 });
    v.box(-2, 3, -24, 1, 7, -21, C.engine);
    for (let k = 0; k < 10; k++) v.box(0, 3 - Math.round(k * 0.4), -25 - k, 0, 3 - Math.round(k * 0.4), -25 - k, C.metal);
    v.box(-3, 7, -8, 2, 7, 8, C.canvas);
    for (const z of [-8, 8]) v.box(-3, 2, z, -3, 6, z, C.woodD), v.box(2, 2, z, 2, 6, z, C.woodD);
    person(v, -1, 1, -19, C.shirtB);
    for (let z = -4; z < 8; z += 4) person(v, -1, 1, z, [C.shirt, C.hullR, C.hullY][(z + 8) % 3], z === 0);
    for (let y = 8; y < 13; y++) v.set(0, y, 23, y % 2 ? C.hullR : C.hullY);
    v.set(0, 8, -22, C.lampW);
    return v;
  } },
  ferry: { L: 8, speed: 2.4, make: () => {
    // a flat ferry with a tin roof, people and a motorbike aboard
    const v = new Vox(-12, -6, -36, 12, 24, 36);
    hull(v, 32, 10, 4, C.hullB, C.bottom, { bow: 2 });
    for (let x = -8; x <= 7; x += 15) for (let z = -24; z <= 20; z += 11) v.box(x, 2, z, x, 13, z, C.metal);
    for (let x = -9; x <= 8; x++) for (let z = -26; z <= 22; z++) v.set(x, 14, z, (x >> 1) % 2 ? C.roof : C.roofD);
    for (let z = -20; z < 18; z += 6) for (const x of [-6, 3]) person(v, x, 2, z, [C.shirt, C.hullR, C.shirtB, C.hullY][(x + z + 40) % 4], (x + z) % 4 === 0);
    v.box(-2, 2, -30, 1, 7, -27, C.engine);
    for (let z = -24; z < 22; z += 6) v.set(-9, 13, z, C.lampW), v.set(8, 13, z, C.lampW);
    return v;
  } },
  sampan: { L: 3.2, speed: 1.2, make: (seed) => {
    const v = new Vox(-6, -6, -16, 6, 14, 16);
    hull(v, 12, 4, 2, C.wood, C.woodD, { bow: 4 });
    person(v, -1, 1, -6, seed % 2 ? C.shirtB : C.shirt);
    person(v, -1, 1, 4, C.shirt, true);
    for (let k = 0; k < 9; k++) v.set(-3 - k, 3 - (k >> 1), -5 - (k >> 2), C.woodL);
    v.ell(0, 3, 9, 2, 1, 2, C.net);
    return v;
  } },
};

export class Boats {
  constructor(scene, river) {
    this.river = river;
    const r = (this.r = rng(77));
    this.list = [];
    const q = voxMat(0.25);
    const add = (type, seed, o) => {
      const T = BOATS[type], g = new THREE.Mesh(meshVox(T.make(seed), 0.25, { bottom: false }), q);
      g.castShadow = g.receiveShadow = true;
      g.name = 'boat';
      scene.add(g);
      const b = { type, T, g, x: 0, z: 0, yaw: 0, v: 0, d: 0, wake: 0, ...o };
      this.list.push(b);
      return b;
    };
    // lanes up and down the Ayeyarwady: on the right of the current, as on a road
    const aye = RIVERS.aye.filter((p) => p.z < 150), mali = RIVERS.mali.filter((p) => p.x > -150);
    const lane = (pts, side) => pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      return [p.x - (dz / l) * side * p.w * 0.38, p.z + (dx / l) * side * p.w * 0.38];
    });
    // a loop: down the right lane of the Ayeyarwady, turn, up the other lane, into the Mali, back
    const down = lane(aye, 1), up = lane(aye, -1).reverse(), mup = lane(mali, -1).reverse().slice(0, Math.floor(mali.length * 0.6)).reverse();
    const loop = new Path(soften([...down, ...up, ...mup.reverse(), ...lane(mali, 1).slice(-Math.floor(mali.length * 0.6))], 6, true), true);
    this.loop = loop;
    for (let i = 0; i < 4; i++) add('longtail', i, { path: loop, d: (loop.len / 4) * i, speed: BOATS.longtail.speed * (0.85 + r() * 0.3), role: 'cruise' });
    // the ferry between the two landing stages
    const [ja, jb] = PLAN.jetties;
    this.ferry = add('ferry', 0, { role: 'ferry', from: jb.b, to: ja.b, t: 0, wait: 8, leg: 0 });
    // fishing boats on the Mali Kha by the shingle
    for (let i = 0; i < 2; i++) {
      const p = RIVERS.mali[RIVERS.mali.length - 2 - i * 2];
      add('sampan', i, { role: 'fish', hx: p.x + (r() - 0.5) * 8, hz: p.z + (r() - 0.5) * 6, x: p.x, z: p.z, cast: r() * 6 });
    }
    this.o = {};
  }
  update(dt, time, st) {
    const seaY = G.uSea.value, r = this.r;
    for (const b of this.list) {
      let x = b.x, z = b.z, yaw = b.yaw, sp = 0;
      if (b.role === 'cruise') {
        // with the current faster, against it slower; slow behind another boat
        let v = b.speed * (1 - st.storm * 0.5);
        for (const o of this.list) if (o !== b && o.role === 'cruise') {
          const ahead = ((o.d - b.d) % b.path.len + b.path.len) % b.path.len;
          if (ahead < 9) v = Math.min(v, o.v * 0.8);
        }
        if (this.ride === b && st.helm) v *= 1;
        b.v += (v - b.v) * Math.min(1, dt);
        b.d += b.v * dt;
        const p = b.path.at(b.d, this.o);
        x = p.x, z = p.z, yaw = p.yaw, sp = b.v;
      } else if (b.role === 'ferry') {
        if (b.wait > 0) {
          b.wait -= dt;
          const at = b.leg ? b.to : b.from;
          (x = at[0]), (z = at[1]), (yaw = Math.atan2((b.leg ? b.from : b.to)[0] - at[0], (b.leg ? b.from : b.to)[1] - at[1]));
          if (b.wait <= 0) b.t = 0;
        } else {
          const A = b.leg ? b.to : b.from, Bq = b.leg ? b.from : b.to, L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]);
          b.t = Math.min(1, b.t + (dt * b.T.speed) / L);
          const u = b.t * b.t * (3 - 2 * b.t);
          // the current pushes it downstream in the middle; it crabs against it
          const drift = Math.sin(u * Math.PI) * 4;
          x = A[0] + (Bq[0] - A[0]) * u, z = A[1] + (Bq[1] - A[1]) * u + drift;
          yaw = Math.atan2(Bq[0] - A[0], Bq[1] - A[1]) - Math.sin(u * Math.PI) * 0.25;
          sp = b.T.speed * Math.sin(u * Math.PI);
          if (b.t >= 1) (b.leg = 1 - b.leg), (b.wait = 14 + r() * 8);
        }
      } else if (b.role === 'fish') {
        // drifting, turning slowly; now and then the net goes out in a ring
        const a = time * 0.05 + b.hx;
        x = b.hx + Math.sin(a) * 3, z = b.hz + Math.cos(a * 0.7) * 2, yaw = a * 0.6 + b.hz;
        b.cast -= dt;
        if (b.cast < 0) (b.cast = 9 + r() * 9), this.river.drop(x + Math.sin(yaw + 1.6) * 3, z + Math.cos(yaw + 1.6) * 3, 2.4, 0.5);
      }
      // a wake behind boats under way
      if (sp > 1 && (b.wake -= dt) < 0) (b.wake = 0.35), this.river.drop(x - Math.sin(yaw) * b.T.L * 0.8, z - Math.cos(yaw) * b.T.L * 0.8, 1.2, 0.25 * Math.min(1, sp / 4));
      b.x = x, b.z = z, b.yaw = yaw;
      const bob = Math.sin(time * 1.3 + b.x) * 0.06, roll = Math.sin(time * 1.1 + b.z) * 0.04 * (1 + st.storm * 3);
      b.g.position.set(x, seaY + 0.15 + bob, z);
      b.g.rotation.set(Math.sin(time * 0.9 + x) * 0.02 - Math.min(0.06, sp * 0.008), yaw, roll, 'YXZ');
    }
  }
  lamps(lm, night) {
    if (night < 0.1) return;
    for (const b of this.list) lm.add(b.x, b.z, b.role === 'ferry' ? 7 : 4, 0.6 * night, 0.5 * night, 0.3 * night, 0);
  }
  nearest(x, z, R = 6) {
    let best = null, bd = R;
    for (const b of this.list) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bd) (bd = d), (best = b);
    }
    return best;
  }
}

// ---------------------------------------------------------------- the road
const RIDE = {
  moto: { L: 1.1, speed: 4, make: (seed) => {
    const v = new Vox(-3, 0, -6, 3, 12, 6), c = [C.bike1, C.bike2, C.bike3][seed % 3];
    for (const z of [-4, 4]) v.box(0, 0, z - 1, 0, 2, z + 1, C.tire);
    v.box(-1, 2, -3, 0, 4, 3, c), v.box(-1, 5, 2, 0, 7, 2, C.chrome), v.box(-2, 7, 2, 1, 7, 2, C.chrome);
    person(v, -1, 4, -2, seed % 2 ? C.shirtB : C.shirt, false);
    v.box(-1, 11, -2, 0, 12, -1, [C.hullR, C.hullY, C.stripe][seed % 3]); // the helmet
    v.set(0, 5, 4, C.lampW);
    return v;
  } },
  trishaw: { L: 1.6, speed: 2.2, make: (seed) => {
    const v = new Vox(-6, 0, -7, 4, 12, 7);
    for (const z of [-5, 5]) v.box(0, 0, z - 1, 0, 2, z + 1, C.tire);
    v.box(-5, 0, 0, -5, 2, 2, C.tire);
    v.box(-1, 3, -5, 0, 3, 5, C.steel), v.box(-6, 3, -1, -2, 4, 3, [C.hullB, C.hullR, C.hullG][seed % 3]), v.box(-6, 5, -1, -6, 8, 3, [C.hullB, C.hullR, C.hullG][seed % 3]);
    person(v, -1, 3, -3, C.shirt, true);
    person(v, -5, 4, 1, C.hullY, false);
    return v;
  } },
  bus: { L: 3.6, speed: 3.2, make: (seed) => {
    const v = new Vox(-7, 0, -16, 7, 18, 16), c = seed % 2 ? C.bus : C.bus2;
    for (const z of [-11, 10]) for (const x of [-6, 5]) v.box(x, 0, z - 2, x, 3, z + 2, C.tire);
    v.box(-6, 2, -15, 5, 4, 15, C.dark);
    v.box(-6, 5, -15, 5, 15, 15, c);
    for (let z = -12; z < 10; z += 4) for (const x of [-6, 5]) v.box(x, 10, z, x, 13, z + 2, C.glass);
    v.box(-5, 9, 15, 4, 13, 15, C.glass), v.box(-6, 16, -15, 5, 16, 15, C.roof);
    for (let z = -12; z < 12; z += 5) v.box(-4, 17, z, 3, 18, z + 3, [C.hullR, C.canvas, C.hullB][(z + 12) % 3]); // luggage on the roof
    v.set(-4, 6, 15, C.lampW), v.set(3, 6, 15, C.lampW);
    return v;
  } },
  pickup: { L: 2.4, speed: 3.6, make: (seed) => {
    const v = new Vox(-6, 0, -11, 6, 14, 11);
    for (const z of [-7, 7]) for (const x of [-5, 4]) v.box(x, 0, z - 1, x, 2, z + 1, C.tire);
    v.box(-5, 3, -10, 4, 6, 10, seed % 2 ? C.pick : C.hullB);
    v.box(-5, 7, 2, 4, 11, 8, seed % 2 ? C.pick : C.hullB), v.box(-4, 8, 8, 3, 10, 8, C.glass);
    for (let z = -9; z < 1; z += 3) person(v, (z % 2) * 3 - 2, 6, z, [C.shirt, C.hullR, C.shirtB][(z + 9) % 3], false);
    v.set(-4, 4, 10, C.lampW), v.set(3, 4, 10, C.lampW);
    return v;
  } },
  oxcart: { L: 3.4, speed: 0.9, make: () => {
    const v = new Vox(-6, 0, -12, 6, 14, 14);
    // two oxen under a yoke, the cart on two big wooden wheels, the driver
    for (const x of [-3, 2]) {
      v.box(x - 1, 4, 4, x + 1, 7, 11, C.ox), v.box(x - 1, 6, 12, x + 1, 8, 13, C.ox), v.set(x - 1, 9, 12, C.oxD), v.set(x + 1, 9, 12, C.oxD);
      for (const z of [5, 10]) v.box(x - 1, 0, z, x - 1, 3, z, C.oxD), v.box(x + 1, 0, z, x + 1, 3, z, C.oxD);
    }
    v.box(-5, 8, 11, 4, 8, 11, C.woodD);
    v.box(0, 5, -2, 0, 5, 4, C.woodD);
    v.box(-4, 5, -10, 3, 6, -2, C.cart), v.box(-4, 7, -10, -4, 9, -2, C.cart), v.box(3, 7, -10, 3, 9, -2, C.cart);
    for (const x of [-5, 4]) for (let y = 0; y < 8; y++) for (let z = -9; z < -2; z++) if (Math.hypot(y - 3.5, z + 5.5) < 3.8 && Math.hypot(y - 3.5, z + 5.5) > 2.6) v.set(x, y, z, C.wheelW);
    v.box(-3, 7, -9, 2, 8, -4, C.hat);
    person(v, -1, 6, -3, C.shirt, true);
    return v;
  } },
};
export class Cars {
  constructor(scene) {
    const r = rng(9), q = voxMat(0.25), P = PLAN;
    this.list = [];
    const add = (type, seed, path, d, o = {}) => {
      const T = RIDE[type], g = new THREE.Mesh(meshVox(T.make(seed), 0.25, { bottom: false }), q);
      g.castShadow = g.receiveShadow = true;
      g.name = 'vehicle';
      scene.add(g);
      this.list.push({ type, T, g, path, d, v: T.speed, x: 0, y: 0, z: 0, yaw: 0, ...o });
    };
    const roads = P.roads.filter((q2) => !q2.dirt && !q2.walk);
    roads.forEach((rd, i) => {
      const path = new Path(soften(rd.pts, 3, false), false);
      if (path.len < 12) return;
      add(i % 3 === 2 ? 'trishaw' : 'moto', i, path, r() * path.len * 2);
      if (i % 2 === 0) add('moto', i + 5, path, r() * path.len * 2);
      if (i % 4 === 1) add('pickup', i, path, r() * path.len * 2);
    });
    // the bus: from the town over the bridge and out along the far bank
    const B = P.bridge;
    this.deck = B.path;
    const bpts = [...B.path.map((p) => [p[0], p[2]])];
    const busPath = new Path(soften([[B.b[0] + 26, B.b[1] - 4], ...bpts.slice().reverse(), [B.a[0] - 20, B.a[1] + 8]], 4, false), false);
    add('bus', 0, busPath, 10);
    add('pickup', 3, busPath, busPath.len * 1.2);
    // the ox cart from the village to the bridge and back
    const dirt = P.roads.filter((q2) => q2.dirt);
    if (dirt[0]) add('oxcart', 0, new Path(soften(dirt[0].pts, 6, false), false), 3);
    this.o = {};
  }
  update(dt, time, st) {
    for (const c of this.list) {
      // slow behind another on the same road going the same way
      let v = c.T.speed * (1 - st.thick * 0.4) * (st.rain > 0.6 ? 0.7 : 1);
      for (const o of this.list) if (o !== c && o.path === c.path) {
        const L = c.path.len * 2, ahead = ((o.d - c.d) % L + L) % L;
        if (ahead < 4 + c.T.L) v = Math.min(v, o.v * 0.7);
      }
      const night = st.hour < 5.5 || st.hour > 23;
      if (night && c.type !== 'bus') v = 0;
      c.v += (v - c.v) * Math.min(1, dt * 1.5);
      c.d += c.v * dt;
      const p = c.path.at(c.d, this.o);
      // keep to the right of the road
      const side = 0.9;
      c.x = p.x + Math.cos(p.yaw) * side, c.z = p.z - Math.sin(p.yaw) * side;
      c.yaw += Math.atan2(Math.sin(p.yaw - c.yaw), Math.cos(p.yaw - c.yaw)) * Math.min(1, dt * 6);
      c.y = this.level(c.x, c.z);
      c.g.position.set(c.x, c.y + (c.type === 'oxcart' ? 0 : Math.sin(time * 20 + c.d) * 0.02), c.z);
      c.g.rotation.y = c.yaw;
      c.g.visible = !(night && c.type !== 'bus' && c.type !== 'oxcart') || c.v > 0.1;
      if (G.uSnow.value > 0.3 && c.v > 0.5 && Math.random() < dt * 4) this.fx?.footprint(c.x, c.z, c.yaw, 1, 'rut', c.y);
    }
  }
  /** the ground, or the deck of the bridge where the road runs over it */
  level(x, z) {
    let y = groundY(x, z), bd = 2.6;
    for (const p of this.deck) {
      const d = Math.abs(p[0] - x) + Math.abs(p[2] - z);
      if (d < bd) (bd = d), (y = Math.max(y, p[1]));
    }
    return y;
  }
  lamps(lm, night) {
    if (night < 0.2) return;
    for (const c of this.list) if (c.v > 0.3) lm.add(c.x + Math.sin(c.yaw) * 3, c.z + Math.cos(c.yaw) * 3, 3.5, 0.5 * night, 0.46 * night, 0.32 * night, 0);
  }
}
