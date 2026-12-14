// Little voxel people and animals. Each actor is a small skeleton whose bones carry
// coloured boxes; all boxes of all actors live in one InstancedMesh (one draw call).
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { TEMPLE, STAIR, PLAZA, FIELD, groundY, terrainY, isOcc } from './terrain.js';

const M = THREE.Matrix4;
const V = THREE.Vector3;
const tmp = new M();
const tmp2 = new M();
const e = new THREE.Euler();
const q = new THREE.Quaternion();
const ONE = new V(1, 1, 1);
/** out = parent * T(x,y,z) * R(rx,ry,rz) */
function bone(out, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
  tmp.compose(new V(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), ONE);
  return out.multiplyMatrices(parent, tmp);
}

// ---------------------------------------------------------------- paths
class Path {
  constructor(pts, closed = true) {
    this.p = closed ? [...pts, pts[0]] : pts;
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]));
    this.len = this.s[this.s.length - 1];
    this.closed = closed;
  }
  at(d, out) {
    if (this.closed) d = ((d % this.len) + this.len) % this.len;
    else {
      // there and back again
      const L = this.len * 2;
      d = ((d % L) + L) % L;
      out.back = d > this.len;
      if (out.back) d = L - d;
    }
    let i = 1;
    while (i < this.s.length - 1 && this.s[i] < d) i++;
    const t = (d - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1);
    const a = this.p[i - 1], b = this.p[i];
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (out.back ? Math.PI : 0);
    return out;
  }
}
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- body plans
const HIP = 1.5, TOR = 1.45;
// bones: 0 root, 1 torso, 2 head, 3 armL, 4 armR, 5 legL, 6 legR, 7 parasol
function humanParts(o) {
  const P = [];
  const add = (b, s, p, c, tag) => P.push({ b, s, p, c, tag });
  const skin = o.skin;
  if (o.kind === 'monk') {
    for (const b of [5, 6]) {
      add(b, [0.62, 1.15, 0.72], [0, -0.55, 0], o.robe);
      add(b, [0.34, 0.3, 0.4], [0, -1.25, 0.04], skin);
      add(b, [0.4, 0.14, 0.62], [0, -1.43, 0.1], '#5a3a28');
    }
    add(1, [1.28, 1.5, 0.82], [0, 0.72, 0], o.robe);
    add(1, [0.5, 1.5, 0.86], [-0.34, 0.74, 0.02], o.robe2); // draped fold over the shoulder
    add(1, [0.4, 0.5, 0.84], [0.45, 1.27, 0], skin); // bare right shoulder
    add(3, [0.42, 1.15, 0.5], [0, -0.5, 0], o.robe2);
    add(3, [0.3, 0.3, 0.32], [0, -1.15, 0.02], skin);
    add(4, [0.32, 1.25, 0.36], [0, -0.55, 0], skin);
    add(2, [0.86, 0.86, 0.86], [0, 0.45, 0], skin);
    add(2, [0.88, 0.2, 0.88], [0, 0.82, 0], '#6d5648'); // shaved crown
    if (o.bowl) {
      add(1, [0.78, 0.52, 0.62], [0, 0.42, 0.7], '#2b2523');
      add(1, [0.82, 0.1, 0.66], [0, 0.7, 0.7], '#c79a3c');
    }
    if (o.fan) add(4, [0.1, 1.3, 0.9], [0.05, -1.2, 0.45], '#c98a3a');
  } else {
    const lower = o.lower;
    for (const b of [5, 6]) {
      add(b, [0.58, 1.2, 0.64], [0, -0.58, 0], lower); // longyi
      add(b, [0.6, 0.12, 0.66], [0, -0.95, 0], o.trim);
      add(b, [0.32, 0.24, 0.36], [0, -1.28, 0.02], skin);
      add(b, [0.36, 0.12, 0.56], [0, -1.44, 0.08], '#3d2b22');
    }
    add(1, [1.16, 1.4, 0.72], [0, 0.72, 0], o.top);
    add(1, [1.18, 0.16, 0.74], [0, 0.08, 0], o.trim);
    for (const b of [3, 4]) {
      add(b, [0.34, 0.72, 0.4], [0, -0.3, 0], o.top);
      add(b, [0.28, 0.6, 0.3], [0, -0.92, 0], skin);
    }
    add(2, [0.82, 0.8, 0.8], [0, 0.42, 0], skin);
    add(2, [0.9, 0.36, 0.88], [0, 0.78, -0.02], o.hair);
    add(2, [0.9, 0.6, 0.26], [0, 0.5, -0.36], o.hair);
    if (o.long) add(2, [0.6, 0.9, 0.24], [0, 0.0, -0.44], o.hair);
    if (o.flower) add(2, [0.28, 0.28, 0.28], [0.44, 0.62, -0.1], o.flower);
    if (o.bag) add(1, [0.2, 0.62, 0.62], [0.68, 0.05, 0.05], o.bag), add(1, [0.14, 1.5, 0.78], [0.16, 0.74, 0], o.bag);
    if (o.pack) add(1, [0.82, 0.95, 0.42], [0, 0.75, -0.55], o.pack);
    if (o.hat) add(2, [1.5, 0.14, 1.5], [0, 0.92, 0], '#d8b56c'), add(2, [0.8, 0.26, 0.8], [0, 1.08, 0], '#c79f55');
    if (o.camera) add(4, [0.5, 0.36, 0.34], [-0.28, -1.28, 0.1], '#22242a'), add(4, [0.2, 0.2, 0.22], [-0.28, -1.4, 0.2], '#7fa4c4');
    if (o.offering) add(1, [0.5, 0.36, 0.4], [0, 1.0, 0.86], o.offering), add(1, [0.16, 0.4, 0.16], [0, 0.72, 0.86], '#4f8a3c');
    if (o.tray) add(2, [1.5, 0.12, 1.5], [0, 1.02, 0], '#a97a42'), add(2, [1.1, 0.34, 1.1], [0, 1.24, 0], o.tray), add(2, [0.5, 0.26, 0.5], [0.1, 1.5, 0.1], '#fff3c8');
  }
  for (const s of [-1, 1]) add(2, [0.13, 0.15, 0.06], [s * 0.2, 0.48, 0.43], '#241a18');
  // parasol, only raised in rain or snow
  const pc = o.kind === 'monk' ? '#8c2f24' : o.parasol || '#d9822b';
  add(7, [0.1, 2.2, 0.1], [0, 0.6, 0], '#6b4a2c', 'umb');
  add(7, [2.5, 0.16, 2.5], [0, 1.6, 0], pc, 'umb');
  add(7, [1.7, 0.2, 1.7], [0, 1.78, 0], pc, 'umb');
  add(7, [0.6, 0.22, 0.6], [0, 1.96, 0], '#f2c14e', 'umb');
  return P;
}
// bones: 0 root, 1 body, 2 head, 3-6 legs, 7 tail
function beastParts(k) {
  const P = [];
  const add = (b, s, p, c) => P.push({ b, s, p, c });
  if (k === 'deer') {
    add(1, [0.9, 0.95, 2.1], [0, 0, 0], '#a9713f');
    add(1, [0.7, 0.2, 1.6], [0, -0.42, 0], '#e3c49a');
    for (let i = 0; i < 5; i++) add(1, [0.94, 0.14, 0.14], [0, 0.22 - (i % 2) * 0.24, -0.7 + i * 0.35], '#f1dcb8');
    add(2, [0.42, 1.2, 0.5], [0, 0.4, 0.1], '#a9713f');
    add(2, [0.5, 0.5, 0.9], [0, 1.05, 0.4], '#b57c47');
    add(2, [0.3, 0.26, 0.2], [0, 0.97, 0.9], '#33231b');
    for (const s of [-1, 1]) {
      add(2, [0.1, 0.8, 0.1], [s * 0.2, 1.62, 0.1], '#e0cfae');
      add(2, [0.1, 0.1, 0.5], [s * 0.2, 1.8, 0.3], '#e0cfae');
      add(2, [0.3, 0.14, 0.1], [s * 0.42, 1.24, 0.12], '#a9713f');
    }
    for (const b of [3, 4, 5, 6]) add(b, [0.24, 1.35, 0.26], [0, -0.62, 0], '#8f5d33');
    add(7, [0.24, 0.4, 0.16], [0, 0, 0], '#f1e6d0');
  } else if (k === 'rabbit') {
    const c = '#e9ded0';
    add(1, [0.6, 0.55, 0.9], [0, 0, 0], c);
    add(2, [0.46, 0.46, 0.5], [0, 0.16, 0.2], c);
    for (const s of [-1, 1]) add(2, [0.12, 0.5, 0.1], [s * 0.13, 0.6, 0.1], '#f4d5cc');
    for (const b of [3, 4, 5, 6]) add(b, [0.18, 0.3, 0.3], [0, -0.1, 0], c);
    add(7, [0.26, 0.26, 0.22], [0, 0, 0], '#ffffff');
  } else if (k === 'dog') {
    const c = '#c98f52';
    add(1, [0.6, 0.6, 1.3], [0, 0, 0], c);
    add(2, [0.52, 0.5, 0.56], [0, 0.3, 0.2], c);
    add(2, [0.28, 0.24, 0.34], [0, 0.2, 0.58], '#f1e3cd');
    for (const s of [-1, 1]) add(2, [0.14, 0.24, 0.12], [s * 0.18, 0.64, 0.12], '#7c4f2a');
    for (const b of [3, 4, 5, 6]) add(b, [0.18, 0.62, 0.2], [0, -0.3, 0], c);
    add(7, [0.14, 0.6, 0.14], [0, 0.24, 0], '#f1e3cd');
  } else if (k === 'bird') {
    add(1, [0.4, 0.36, 1.1], [0, 0, 0], '#fbfaf5');
    add(1, [0.3, 0.3, 0.36], [0, 0.12, 0.66], '#fbfaf5');
    add(1, [0.12, 0.1, 0.22], [0, 0.08, 0.92], '#f0a030');
    add(1, [0.36, 0.08, 0.5], [0, 0, -0.75], '#e6e4dc');
    add(3, [1.1, 0.09, 0.62], [-0.55, 0, 0], '#fbfaf5');
    add(3, [0.5, 0.08, 0.4], [-1.25, 0, -0.06], '#aeb4bd');
    add(4, [1.1, 0.09, 0.62], [0.55, 0, 0], '#fbfaf5');
    add(4, [0.5, 0.08, 0.4], [1.25, 0, -0.06], '#aeb4bd');
  }
  return P;
}

// ---------------------------------------------------------------- the crowd
export class Crowd {
  constructor(scene, fx) {
    this.fx = fx;
    this.actors = [];
    this.umb = 0;
    const r = (this.r = rng(60606));
    const skins = ['#c98f63', '#b97c52', '#d7a174', '#a96d46'];
    const tops = ['#f3ede1', '#d9534a', '#3f86a8', '#e5a93b', '#6f9e5a', '#b0629a', '#4a5f96', '#e88c6c'];
    const lowers = ['#3b5b8c', '#7a2f4e', '#2f6b5c', '#8a5a2c', '#5a3f7a', '#a33f35', '#39424f'];
    const trims = ['#f0c65a', '#f6efdf', '#d98b3a', '#9fd0d8'];
    const pick = (a) => a[Math.floor(r() * a.length)];
    const lay = (o = {}) => humanParts({ kind: 'lay', skin: pick(skins), top: pick(tops), lower: pick(lowers), trim: pick(trims), hair: pick(['#1d1715', '#2b1f1a', '#3a2a20']), long: r() < 0.5, flower: r() < 0.4 ? pick(['#ffffff', '#ff8fb0', '#ffd34f']) : null, parasol: pick(['#d9822b', '#c7443c', '#3f8f83', '#b7559a']), ...o });
    const monk = (o = {}) => humanParts({ kind: 'monk', skin: pick(skins), robe: '#7c1f1d', robe2: '#92302a', ...o });
    const S = 1.18;

    // monks: up the left side of the stairs, clockwise around the temple, down the right side
    const z0 = STAIR.z0, cz = TEMPLE.z, R = 35;
    const loop = new Path([
      [-4, 112], [-4, 100], [-4, z0], [-5.4, 20], [-5.4, cz + R + 1], [-R, cz + R], [-R, cz - R], [R, cz - R], [R, cz + R], [5.4, cz + R + 1], [5.4, 20], [4, z0], [4, 100], [4, 112],
    ]);
    for (const [d, n] of [[14, 3], [52, 3], [190, 2], [loop.len - 60, 2]]) for (let i = 0; i < n; i++) this.walk(monk({ bowl: r() < 0.6, fan: r() < 0.2 }), loop, d + i * 4.4, 2.1, S, 'monk');
    // visitors on the stairs
    const climb = new Path([[-1.6, 112], [-1.6, z0 - 3], [-9, 14], [-24, 11.3], [-30, 9.5], [-24, 11.3], [-9, 14], [1.6, z0 - 3], [1.6, 112]]);
    for (const d of [20, 70, 116, 160, 196]) this.walk(lay({ bag: pick(['#d9534a', '#3f86a8', null]), offering: r() < 0.4 ? pick(['#ffd34f', '#ff8fb0']) : null }), climb, d, 2.5 + r() * 0.5, S * (0.94 + r() * 0.1), 'visitor');
    // villagers on the road
    const road = new Path([[-70, 108], [-56, 107], [-34, 106], [-14, 108], [14, 108], [34, 97], [56, 91], [80, 88], [100, 86], [104, 70], [101, 52]], false);
    for (const [d, o] of [[20, { hat: true }], [95, { tray: '#ff8fb0' }], [150, { hat: true, bag: '#d9534a' }], [215, {}], [270, { tray: '#ffd34f' }]]) this.walk(lay(o), road, d, 2.3 + r() * 0.6, S, 'villager');

    // devotees kneeling before the entrance
    for (const [x, z] of [[-2.5, 15], [0, 15.4], [2.5, 15], [-1.3, 18.8], [1.3, 18.6]]) this.add({ parts: lay({ offering: null }), mode: 'kneel', x, z, yaw: Math.PI + (r() - 0.5) * 0.12, s: S, ph: r() * 9 });
    // tourists: photographs on the platform, sightseeing at the edge and on the festival field
    for (const [x, z, yaw, m] of [[-27, 22, 2.5, 'photo'], [29, 20.5, -2.6, 'photo'], [FIELD.x - 9, FIELD.z + 13, 2.4, 'photo'], [33, 23.3, 0.5, 'look'], [35.4, 23.2, 0.2, 'look'], [FIELD.x + 4, FIELD.z + 15, -2.9, 'look']])
      this.add({ parts: lay({ camera: m === 'photo', pack: pick(['#4a6f5a', '#c2703a', '#4a5f96']), long: r() < 0.5 }), mode: m, x, z, yaw, s: S, ph: r() * 9 });
    // flower sellers behind their stalls
    for (const [x, z, yaw] of [[-24.4, 102, Math.PI / 2], [-24.4, 113, Math.PI / 2], [24.4, 114, -Math.PI / 2], [82.6, 10.2, 0.7]]) this.add({ parts: lay({ hat: r() < 0.6, flower: '#ff8fb0' }), mode: 'sell', x, z, yaw, s: S, ph: r() * 9 });
    this.people = this.actors.length;

    // animals roam between random forest clearings
    const clear = () => {
      for (let i = 0; i < 400; i++) {
        const x = (r() - 0.5) * 230, z = (r() - 0.5) * 230;
        if (isOcc(x, z) || isOcc(x + 2, z) || isOcc(x, z + 2) || terrainY(x, z) > 36) continue;
        return [x, z];
      }
      return [60, 60];
    };
    for (const [k, n, s, v] of [['deer', 4, 1, 1.7], ['rabbit', 6, 0.95, 2.6], ['dog', 2, 1, 2.4]])
      for (let i = 0; i < n; i++) {
        const [x, z] = k === 'dog' ? [PLAZA.x + (i ? 12 : -12), PLAZA.z + 2] : clear();
        this.add({ parts: beastParts(k), mode: 'roam', beast: k, x, z, hx: x, hz: z, tx: x, tz: z, yaw: r() * 6, s, speed: v, wait: r() * 4, ph: r() * 9 });
      }
    // a flock that now and then crosses over the spire
    this.flock = { t: 24, dir: 0.6, next: 6 };
    for (let i = 0; i < 9; i++) this.add({ parts: beastParts('bird'), mode: 'fly', i, x: 0, z: 0, yaw: 0, s: 1.5, ph: r() * 6 });

    const total = this.actors.reduce((n, a) => n + a.parts.length, 0);
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    let k = 0;
    const col = new THREE.Color();
    for (const a of this.actors) for (const p of a.parts) mesh.setColorAt(k++, col.set(p.c));
    scene.add(mesh);
    this.mesh = mesh;
    this.bones = Array.from({ length: 8 }, () => new M());
    // photo flashes
    this.flash = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 7), transparent: true }));
    this.flash.visible = false;
    scene.add(this.flash);
    this.o = {};
  }
  add(a) {
    a.y = a.mode === 'fly' ? 100 : groundY(a.x, a.z);
    a.step = 0;
    this.actors.push(a);
    return a;
  }
  walk(parts, path, d, speed, s, role) {
    const o = path.at(d, {});
    this.add({ parts, mode: 'walk', path, d, speed, x: o.x, z: o.z, yaw: o.yaw, s, role, ph: this.r() * 6 });
  }

  update(dt, time, st) {
    const wantUmb = Math.max(st.rain, st.snow * 0.9) > 0.25 ? 1 : 0;
    this.umb += (wantUmb - this.umb) * Math.min(1, dt * 1.5);
    this.flash.visible = false;
    const f = this.flock;
    f.t += dt;
    if (f.t > 26 + f.next) {
      f.t = 0;
      f.dir = this.r() * 6.28;
      f.next = this.r() * 14;
    }
    let k = 0;
    const B = this.bones;
    for (const a of this.actors) {
      let hip = HIP, torso = 0, head = 0, look = 0, aL = 0, aR = 0, zL = 0.07, zR = -0.07, lL = 0, lR = 0, lift = 0;
      let umb = this.umb;
      const t = time + a.ph;
      if (a.mode === 'walk') {
        const sp = a.speed * (a.path.len > 0 ? 1 : 0);
        a.d += sp * dt;
        const o = a.path.at(a.d, this.o);
        a.x = o.x;
        a.z = o.z;
        a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 5);
        const y = groundY(a.x, a.z);
        a.y += (y - a.y) * Math.min(1, dt * 9);
        a.step += (sp * dt) / (1.25 * a.s);
        const w = Math.sin(a.step * Math.PI);
        lL = w * 0.62;
        lR = -w * 0.62;
        aL = -w * 0.5;
        aR = w * 0.5;
        lift = Math.abs(Math.cos(a.step * Math.PI)) * 0.09;
        torso = 0.05;
        look = Math.sin(t * 0.5) * 0.25;
        const n = Math.floor(a.step);
        if (n !== a.lastStep) {
          a.lastStep = n;
          const s = n % 2 ? 0.3 : -0.3;
          this.fx.footprint(a.x + Math.cos(a.yaw) * s, a.z - Math.sin(a.yaw) * s, a.yaw, a.s);
        }
        if (a.role === 'monk') aL = aR = -0.95 + w * 0.06; // hands folded around the bowl
      } else if (a.mode === 'kneel') {
        // raise joined hands, then bow to the floor
        const c = (t * 0.16) % 1;
        const bow = c < 0.45 ? 0 : c < 0.58 ? (c - 0.45) / 0.13 : c < 0.74 ? 1 : c < 0.88 ? 1 - (c - 0.74) / 0.14 : 0;
        const b = bow * bow * (3 - 2 * bow);
        hip = 0.62;
        lL = lR = 1.42;
        torso = 0.06 + b * 1.18;
        head = b * 0.35;
        aL = aR = -2.0 - b * 0.5;
        zL = 0.34 * (1 - b);
        zR = -zL;
        umb = 0;
      } else if (a.mode === 'photo') {
        const c = (t * 0.11) % 1;
        const up = c < 0.6 ? Math.min(1, c * 12) : Math.max(0, 1 - (c - 0.6) * 12);
        aL = aR = -1.75 * up;
        zL = 0.36 * up;
        zR = -0.3 * up;
        look = (1 - up) * Math.sin(t * 0.7) * 0.5;
        head = -0.16 * up;
        umb = 0;
        if (Math.abs(c - 0.34) < 0.006) {
          this.flash.visible = true;
          this.flash.position.set(a.x + Math.sin(a.yaw) * 1.6, a.y + 3.4 * a.s, a.z + Math.cos(a.yaw) * 1.6);
        }
      } else if (a.mode === 'look') {
        const p = Math.sin(t * 0.4) > 0.2;
        a.pt = (a.pt || 0) + ((p ? 1 : 0) - (a.pt || 0)) * Math.min(1, dt * 3);
        aR = -1.8 * a.pt;
        look = Math.sin(t * 0.33) * 0.6;
        head = -0.15;
        lift = Math.sin(t * 1.4) * 0.02;
      } else if (a.mode === 'sell') {
        aR = -1.15 + Math.sin(t * 2.1) * 0.45;
        aL = -0.6 + Math.sin(t * 0.9) * 0.3;
        torso = 0.1 + Math.sin(t * 0.7) * 0.06;
        look = Math.sin(t * 0.6) * 0.5;
        umb = 0;
      }

      const root = B[0];
      if (a.mode === 'roam') this.beast(a, dt, t, B);
      else if (a.mode === 'fly') this.bird(a, f, t, B);
      else {
        root.compose(new V(a.x, a.y + lift * a.s, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
        bone(B[1], root, 0, hip, 0, torso);
        bone(B[2], B[1], 0, TOR, 0, head, look);
        // a raised parasol keeps the right hand up
        const arm = umb > 0.02 ? aR + (-1.1 - aR) * umb : aR;
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, aL, 0, zL);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, arm, 0, zR);
        bone(B[5], root, -0.32, hip, 0, lL);
        bone(B[6], root, 0.32, hip, 0, lR);
        bone(B[7], B[1], 0.5, TOR + 0.2, 0.45, -torso);
      }
      for (const p of a.parts) {
        const s = p.tag === 'umb' ? umb : 1;
        tmp2.makeScale(p.s[0] * s, p.s[1] * s, p.s[2] * s).setPosition(p.p[0], p.p[1], p.p[2]);
        tmp2.premultiply(B[p.b]);
        this.mesh.setMatrixAt(k++, tmp2);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  beast(a, dt, t, B) {
    const r = this.r;
    let move = 0;
    if (a.wait > 0) a.wait -= dt;
    else {
      const dx = a.tx - a.x, dz = a.tz - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) {
        a.wait = 1.5 + r() * 5;
        for (let i = 0; i < 8; i++) {
          const an = r() * 6.28, l = 4 + r() * 9;
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          if (Math.abs(x) > 122 || Math.abs(z) > 122 || (a.beast !== 'dog' && isOcc(x, z)) || Math.abs(terrainY(x, z) - terrainY(a.x, a.z)) > 6) continue;
          a.tx = x;
          a.tz = z;
          break;
        }
      } else {
        move = 1;
        a.yaw += angDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 5);
        const s = Math.min(d, a.speed * dt);
        a.x += (dx / d) * s;
        a.z += (dz / d) * s;
      }
    }
    a.m = (a.m || 0) + (move - (a.m || 0)) * Math.min(1, dt * 6);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 8);
    a.step += dt * a.m * (a.beast === 'rabbit' ? 2.4 : 1.7);
    const w = Math.sin(a.step * Math.PI * 2) * a.m;
    const n = Math.floor(a.step * 2);
    if (a.m > 0.5 && n !== a.lastStep) {
      a.lastStep = n;
      this.fx.footprint(a.x + Math.cos(a.yaw) * (n % 2 ? 0.2 : -0.2), a.z - Math.sin(a.yaw) * (n % 2 ? 0.2 : -0.2), a.yaw, 0.6);
    }
    const D = { deer: [1.75, 0.3, 0.8, 1.3, 1.1], rabbit: [0.5, 0.2, 0.28, 0.24, 0.5], dog: [0.92, 0.2, 0.46, 0.62, 0.7] }[a.beast];
    const hop = a.beast === 'rabbit' ? Math.abs(Math.sin(a.step * Math.PI * 2)) * 0.75 * a.m : Math.abs(w) * 0.06;
    B[0].compose(new V(a.x, a.y + hop, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, D[0], 0, a.beast === 'rabbit' ? -w * 0.2 : 0);
    const graze = a.beast === 'deer' ? Math.max(0, Math.sin(t * 0.5)) * (1 - a.m) * 1.5 : Math.sin(t * 1.3) * 0.15;
    bone(B[2], B[1], 0, D[1], D[2], graze, Math.sin(t * 0.7) * 0.3 * (1 - a.m));
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, fr = i < 2 ? 1 : -1;
      bone(B[3 + i], B[0], s * 0.26, D[3], fr * D[4] * 0.66, s * fr * w * 0.6);
    }
    bone(B[7], B[1], 0, 0.22, -D[4], -0.5, Math.sin(t * 9) * (a.beast === 'dog' ? 0.6 : 0.1));
  }
  bird(a, f, t, B) {
    const p = (f.t / 26) * 2 - 1;
    const on = Math.abs(p) <= 1;
    const row = Math.ceil(a.i / 2), side = a.i % 2 ? 1 : -1;
    const dx = Math.sin(f.dir), dz = Math.cos(f.dir);
    const along = p * 230 - row * 4.6, across = side * row * 3.6 + Math.sin(t * 0.8) * 0.8;
    a.x = dx * along + dz * across + 6;
    a.z = dz * along - dx * across + TEMPLE.z;
    a.y = 140 + Math.sin(p * 2.4) * 5 + Math.sin(t * 0.9) * 1.2;
    const s = on ? a.s : 0;
    B[0].compose(new V(a.x, a.y, a.z), q.setFromEuler(e.set(0, f.dir, 0)), new V(s, s, s));
    B[1].copy(B[0]);
    const fl = Math.sin(t * 8.5) * 0.62 * (0.55 + 0.45 * Math.sin(t * 0.8)) + 0.1;
    bone(B[3], B[0], -0.16, 0.08, 0, 0, 0, -fl);
    bone(B[4], B[0], 0.16, 0.08, 0, 0, 0, fl);
  }
}
