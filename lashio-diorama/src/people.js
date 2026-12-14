// Monks, villagers and animals. Each actor is a small skeleton whose bones
// carry coloured boxes; all boxes of all actors live in one InstancedMesh (one draw call).
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { TOPY, TM, BELL, BODHI, VIEW, UP, groundY, isOcc, isSolid, slopeAt, inWall, onStair } from './terrain.js';

const STALLS = [[31, 125, 0.9], [36.5, 138, 2.5], [47, 138.4, -2.6], [52.6, 128.6, -1.4], [34, 119.5, 0.5], [29, 133.6, 1.7]];

const M = THREE.Matrix4;
const V = THREE.Vector3;
const tmp = new M();
const e = new THREE.Euler();
const q = new THREE.Quaternion();
const ONE = new V(1, 1, 1);
/** out = parent * T(x,y,z) * R(rx,ry,rz) */
function bone(out, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
  tmp.compose(new V(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), ONE);
  return out.multiplyMatrices(parent, tmp);
}

// ---------------------------------------------------------------- paths
export class Path {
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
/** polyline with its corners rounded off */
export function soften(pts, rad = 4, closed = true) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(p);
      continue;
    }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(rad, la * 0.48, lb * 0.48);
    const s = [p[0] + ((a[0] - p[0]) / la) * q, p[1] + ((a[1] - p[1]) / la) * q], e2 = [p[0] + ((b[0] - p[0]) / lb) * q, p[1] + ((b[1] - p[1]) / lb) * q];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push([s[0] * u * u + p[0] * 2 * u * t + e2[0] * t * t, s[1] * u * u + p[1] * 2 * u * t + e2[1] * t * t]);
    }
  }
  return out;
}
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- body plans
const HIP = 1.5, TOR = 1.45;
// bones: 0 root, 1 torso, 2 head, 3 armL, 4 armR, 5 legL, 6 legR, 7 umbrella, 8/9 feet,
// 10 hem of the robe at the back, 11 its loose end over the shoulder
function humanParts(o) {
  const P = [];
  const add = (b, s, p, c, tag) => P.push({ b, s, p, c, tag });
  const skin = o.skin;
  if (o.kind === 'monk') {
    for (const b of [5, 6]) {
      add(b, [0.62, 1.12, 0.72], [0, -0.55, 0], o.robe);
      add(b, [0.3, 0.4, 0.34], [0, -1.24, 0.02], skin);
      add(b + 3, [0.34, 0.15, 0.62], [0, 0.08, 0.12], skin); // bare feet
    }
    add(1, [1.28, 1.5, 0.82], [0, 0.72, 0], o.robe);
    add(1, [0.5, 1.5, 0.86], [-0.34, 0.74, 0.02], o.robe2); // draped fold over the shoulder
    add(1, [0.4, 0.5, 0.84], [0.45, 1.27, 0], skin); // bare right shoulder
    add(10, [1.1, 1.0, 0.12], [0, -0.5, 0], o.robe), add(10, [1.12, 0.12, 0.14], [0, -0.96, 0], o.robe2);
    add(11, [0.42, 1.25, 0.12], [0, -0.6, 0], o.robe2);
    add(3, [0.42, 1.15, 0.5], [0, -0.5, 0], o.robe2);
    add(3, [0.3, 0.3, 0.32], [0, -1.15, 0.02], skin);
    add(4, [0.32, 1.25, 0.36], [0, -0.55, 0], skin);
    add(2, [0.86, 0.86, 0.86], [0, 0.45, 0], skin);
    add(2, [0.88, 0.2, 0.88], [0, 0.82, 0], '#6d5648'); // shaved crown
    if (o.bowl) {
      add(1, [0.78, 0.52, 0.62], [0, 0.42, 0.7], '#2b2523');
      add(1, [0.6, 0.14, 0.5], [0, 0.72, 0.7], '#1c1917');
    }
    if (o.broom) add(4, [0.1, 3.0, 0.1], [0, -1.5, 0.5], '#cfae6e'), add(4, [0.6, 0.9, 0.3], [0, -3.1, 0.5], '#a3854b'), add(4, [0.8, 0.4, 0.34], [0, -3.6, 0.5], '#8a6f3c');
    if (o.mallet) add(4, [0.14, 0.14, 2.0], [0, -1.15, 0.8], '#8d5232'), add(4, [0.5, 0.5, 0.8], [0, -1.15, 1.9], '#74482d');
  } else {
    const lower = o.lower;
    for (const b of [5, 6]) {
      add(b, [0.58, 1.2, 0.64], [0, -0.58, 0], lower); // longyi
      add(b, [0.6, 0.12, 0.66], [0, -0.95, 0], o.trim);
      add(b, [0.3, 0.3, 0.34], [0, -1.28, 0.02], skin);
      add(b + 3, [0.36, 0.14, 0.56], [0, 0.07, 0.08], '#3d2b22');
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
    if (o.goods) add(1, [0.9, 0.7, 0.6], [0, 0.5, 0.72], o.goods), add(1, [0.94, 0.1, 0.64], [0, 0.82, 0.72], '#ad8d52');
    if (o.bag) add(1, [0.2, 0.62, 0.62], [0.68, 0.05, 0.05], o.bag), add(1, [0.14, 1.5, 0.78], [0.16, 0.74, 0], o.bag);
    if (o.pack) add(1, [0.82, 0.95, 0.42], [0, 0.75, -0.55], o.pack);
    if (o.hat) add(2, [1.5, 0.14, 1.5], [0, 0.92, 0], '#d8b56c'), add(2, [0.8, 0.26, 0.8], [0, 1.08, 0], '#c79f55');
    if (o.offering) add(1, [0.5, 0.36, 0.4], [0, 1.0, 0.86], o.offering), add(1, [0.16, 0.4, 0.16], [0, 0.72, 0.86], '#4f8a3c');
    if (o.tray) add(2, [1.5, 0.12, 1.5], [0, 1.02, 0], '#a97a42'), add(2, [1.1, 0.34, 1.1], [0, 1.24, 0], o.tray), add(2, [0.5, 0.26, 0.5], [0.1, 1.5, 0.1], '#fff3c8');
  }
  for (const s of [-1, 1]) add(2, [0.13, 0.15, 0.06], [s * 0.2, 0.48, 0.43], '#241a18');
  // parasol: ladies carry theirs all day, the others raise one in rain or snow
  const pc = o.kind === 'monk' ? '#8c2f24' : o.parasol || '#d9822b';
  add(7, [0.1, 2.2, 0.1], [0, 0.6, 0], '#6b4a2c', 'umb');
  add(7, [2.5, 0.14, 1.7], [0, 1.6, 0], pc, 'umb');
  add(7, [1.7, 0.14, 2.5], [0, 1.6, 0], pc, 'umb');
  add(7, [1.7, 0.2, 1.7], [0, 1.78, 0], pc, 'umb');
  add(7, [1.2, 0.1, 1.2], [0, 1.9, 0], '#f3e6cc', 'umb');
  add(7, [0.6, 0.22, 0.6], [0, 2.0, 0], '#f2c14e', 'umb');
  return P;
}
// bones: 0 root, 1 body, 2 head, 3-6 legs, 7 tail
const BEAST = {
  // body height, head y, head z, hip height, half length, leg spread
  dog: [0.92, 0.2, 0.46, 0.62, 0.7, 0.2], buffalo: [1.8, 0.1, 1.45, 1.35, 1.35, 0.46], peacock: [1.25, 0.2, 0.4, 0.9, 0.3, 0.16],
  deer: [1.75, 0.45, 0.85, 1.45, 0.85, 0.24], doe: [1.65, 0.45, 0.85, 1.35, 0.85, 0.22], goat: [1.15, 0.36, 0.62, 0.8, 0.62, 0.22], squirrel: [0.34, 0.16, 0.42, 0.3, 0.28, 0.14],
};
function beastParts(k, col, add) {
  const P_ = (b, s, p, c, rz) => add(b, s, p, c, 0, rz);
  const legs = (w, h, c, hoof, sx) => {
    for (const b of [3, 4, 5, 6]) add(b, [w, h, w * 1.1], [sx, -h / 2, 0], c), hoof && add(b, [w * 1.15, h * 0.16, w * 1.3], [sx, -h * 0.95, 0.02], hoof);
  };
  return (ox = 0) => {
    if (k === 'deer' || k === 'doe') {
      // spotted hill deer
      add(1, [0.74, 0.82, 1.9], [0, 0, 0], col), add(1, [0.66, 0.2, 1.5], [0, -0.42, 0], '#e8d8bd');
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add(1, [0.06, 0.14, 0.16], [s * 0.36, 0.18 - (i % 2) * 0.22, -0.7 + i * 0.32], '#f3e6cc');
      add(2, [0.36, 0.95, 0.42], [0, 0.22, 0.06], col), add(2, [0.4, 0.42, 0.72], [0, 0.78, 0.3], col), add(2, [0.26, 0.24, 0.2], [0, 0.7, 0.7], '#2a1f1b');
      for (const s of [-1, 1]) {
        add(2, [0.32, 0.2, 0.1], [s * 0.3, 0.98, 0.08], col), add(2, [0.05, 0.1, 0.1], [s * 0.21, 0.84, 0.42], '#140e0c');
        if (k === 'deer') add(2, [0.09, 0.7, 0.09], [s * 0.2, 1.3, 0], '#b99a6a'), add(2, [0.09, 0.6, 0.09], [s * 0.34, 1.8, -0.08], '#c9ad7e'), add(2, [0.08, 0.08, 0.4], [s * 0.24, 1.42, 0.2], '#c9ad7e'), add(2, [0.34, 0.08, 0.08], [s * 0.44, 1.62, -0.04], '#c9ad7e');
      }
      legs(0.18, 1.45, col, '#2b2320', 0);
      add(7, [0.2, 0.36, 0.14], [0, -0.1, 0], '#f3e6cc');
    } else if (k === 'goat') {
      add(1, [0.66, 0.66, 1.3], [0, 0, 0], col), add(1, [0.6, 0.2, 1.0], [0, -0.36, 0], '#d8ccb8');
      add(2, [0.34, 0.5, 0.36], [0, 0.1, 0.04], col), add(2, [0.38, 0.4, 0.6], [0, 0.42, 0.24], col), add(2, [0.12, 0.3, 0.12], [0, 0.1, 0.5], '#f3ede0');
      for (const s of [-1, 1]) add(2, [0.1, 0.4, 0.12], [s * 0.12, 0.8, 0.06], '#8d8478'), add(2, [0.1, 0.12, 0.34], [s * 0.13, 0.98, -0.12], '#a59b8c'), add(2, [0.26, 0.12, 0.1], [s * 0.28, 0.5, 0.08], col), add(2, [0.04, 0.09, 0.09], [s * 0.2, 0.48, 0.36], '#140e0c');
      legs(0.17, 0.82, col, '#2b2320', 0);
      add(7, [0.14, 0.24, 0.12], [0, 0.06, 0], col);
    } else if (k === 'squirrel') {
      add(1, [0.32, 0.32, 0.8], [0, 0, 0], col), add(1, [0.24, 0.14, 0.6], [0, -0.14, 0.04], '#f0e2c8'), add(2, [0.3, 0.3, 0.34], [0, 0.04, 0.08], col), add(2, [0.12, 0.1, 0.1], [0, 0, 0.28], '#2a1f1b');
      for (const s of [-1, 1]) add(2, [0.08, 0.14, 0.06], [s * 0.1, 0.24, 0.04], col), add(2, [0.04, 0.07, 0.07], [s * 0.16, 0.08, 0.16], '#140e0c');
      for (const b of [3, 4, 5, 6]) add(b, [0.1, 0.3, 0.12], [0, -0.14, 0.02], col);
      add(7, [0.26, 0.26, 0.6], [0, 0.05, -0.28], col), add(7, [0.32, 0.6, 0.3], [0, 0.34, -0.58], col), add(7, [0.24, 0.26, 0.34], [0, 0.66, -0.42], '#d9a878');
    } else if (k === 'dog') {
      add(1, [0.6, 0.6, 1.3], [0, 0, 0], col), add(2, [0.52, 0.5, 0.56], [0, 0.3, 0.2], col), add(2, [0.28, 0.24, 0.34], [0, 0.2, 0.58], '#f1e3cd');
      for (const s of [-1, 1]) add(2, [0.14, 0.24, 0.12], [s * 0.18, 0.64, 0.12], '#5f3c22');
      legs(0.18, 0.62, col, null, 0);
      add(7, [0.14, 0.14, 0.6], [0, 0.1, -0.24], '#f1e3cd');
    } else if (k === 'buffalo') {
      add(1, [1.4, 1.3, 2.9], [0, 0, 0], col), add(1, [1.2, 0.3, 1.2], [0, 0.72, 0.7], col), add(1, [1.2, 0.3, 2.2], [0, -0.7, 0], '#5d5450');
      add(2, [0.72, 0.8, 1.1], [0, 0.1, 0.3], col), add(2, [0.6, 0.56, 0.6], [0, -0.05, 1.0], col), add(2, [0.5, 0.36, 0.16], [0, -0.08, 1.34], '#2a2422');
      // wide swept-back horns
      for (const s of [-1, 1]) add(2, [0.8, 0.2, 0.24], [s * 0.66, 0.5, 0.2], '#8d8478'), add(2, [0.24, 0.2, 0.8], [s * 1.04, 0.56, -0.2], '#a59b8c'), add(2, [0.16, 0.16, 0.5], [s * 0.94, 0.66, -0.78], '#c4baa8'), add(2, [0.5, 0.18, 0.2], [s * 0.52, 0.2, 0.36], col), add(2, [0.06, 0.12, 0.12], [s * 0.37, 0.22, 0.7], '#140e0c');
      legs(0.4, 1.35, col, '#2a2422', 0);
      add(7, [0.14, 1.2, 0.14], [0, -0.5, 0], col), add(7, [0.24, 0.3, 0.24], [0, -1.15, 0], '#2a2422');
    } else if (k === 'peacock') {
      add(1, [0.5, 0.56, 0.95], [0, 0, 0], '#1f6f8f'), add(1, [0.42, 0.4, 0.4], [0, 0.18, 0.46], '#1a58a8');
      add(2, [0.22, 0.95, 0.24], [0, 0.4, 0.06], '#1a58a8'), add(2, [0.28, 0.28, 0.4], [0, 0.95, 0.12], '#1a58a8'), add(2, [0.1, 0.1, 0.24], [0, 0.92, 0.42], '#d9b25a');
      for (const s of [-1, 0, 1]) add(2, [0.05, 0.34, 0.05], [s * 0.1, 1.25, 0.02], '#2f9a86'), add(2, [0.1, 0.1, 0.06], [s * 0.1, 1.44, 0.02], '#3fb0c0');
      for (const b of [3, 4]) add(b, [0.1, 0.9, 0.1], [0, -0.45, 0], '#8a7a68'), add(b, [0.22, 0.08, 0.34], [0, -0.88, 0.1], '#8a7a68');
      // the train: bone 7 lies flat, bone 8 fans out
      add(7, [0.6, 0.16, 2.4], [0, 0, -1.2], '#2f7d4e'), add(7, [0.9, 0.1, 1.3], [0, -0.02, -2.0], '#3a9460');
      for (let i = 0; i < 5; i++) add(7, [0.2, 0.06, 0.2], [(i % 2 ? 0.22 : -0.22), 0.1, -0.9 - i * 0.36], i % 2 ? '#e7b84d' : '#2b58b0');
      for (let i = 0; i < 11; i++) {
        const an = ((i - 5) / 5) * 1.35, R = 2.0;
        P_(8, [0.34, 2.1, 0.07], [Math.sin(an) * R * 0.52, Math.cos(an) * R * 0.52, 0], i % 2 ? '#2f7d4e' : '#3a9460', -an);
        P_(8, [0.42, 0.42, 0.1], [Math.sin(an) * R, Math.cos(an) * R, 0.02], '#e7b84d', -an), P_(8, [0.24, 0.24, 0.14], [Math.sin(an) * R, Math.cos(an) * R, 0.04], '#2347a0', -an);
      }
    }
  };
}
const bag = () => {
  const P = [];
  const add = (b, s, p, c, rx = 0, rz = 0) => P.push({ b, s, p, c, rx, rz });
  return [P, add];
};
function beast(k, col) {
  const [P, add] = bag();
  beastParts(k, col, add)();
  return P;
}
function birdParts(c = '#fbfaf5', c2 = '#8f98a3') {
  const [P, add] = bag();
  add(1, [0.4, 0.36, 1.1], [0, 0, 0], c), add(1, [0.3, 0.3, 0.36], [0, 0.12, 0.66], c), add(1, [0.12, 0.1, 0.22], [0, 0.08, 0.92], '#f0a030'), add(1, [0.36, 0.08, 0.5], [0, 0, -0.75], c2);
  for (const [b, s] of [[3, -1], [4, 1]]) add(b, [1.1, 0.09, 0.62], [s * 0.55, 0, 0], c), add(b, [0.5, 0.08, 0.4], [s * 1.25, 0, -0.06], c2);
  return P;
}
// ---------------------------------------------------------------- the crowd
const SKIN = ['#b97c52', '#c98f63', '#a86c46', '#d7a174', '#b5784c'];
const HAIR = ['#1d1715', '#2a1f1b', '#17120f'];
const TOPS = ['#f3e6cc', '#34507e', '#8fc2b4', '#e9c15a', '#2c3550', '#f0f0ea', '#d9705a', '#7fb0d8'];
const LOW = ['#2f7a6d', '#8b2523', '#4a4f9a', '#7a3f6e', '#b0622c', '#3f6f3a', '#a8324a', '#274a6b'];
const UMB = ['#d8433a', '#f0b63c', '#e88aa8', '#3f9a8a', '#f3e6cc', '#8a5bb0', '#e9782e'];
const FLOWER = ['#fff3c8', '#f08fae', '#f2c230', '#ff6f5a'];
// deep red for most, dark wine for some, a few in orange
const ROBES = [['#8a2420', '#a5352a'], ['#8a2420', '#a5352a'], ['#5f1a26', '#782433'], ['#92301f', '#ad4028'], ['#5f1a26', '#782433'], ['#c4682a', '#d98238']];
const XF = new M();
const Y = TOPY;

/** shift a polyline sideways; positive = to the right of the direction of travel */
function lane(pts, o) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [p[0] - ((b[1] - a[1]) / L) * o, p[1] + ((b[0] - a[0]) / L) * o];
  });
}
// from the market up the winding path and the white stairs, round the censer, into the hall
// and out again, then down on the other side: people always keep to the right
const CLIMB = [[40, 124], ...UP.slice(0, -1).map(([x, z]) => [x, z]), [-28, 100], [-28, 25], [-28, 16]];
const up = lane(CLIMB, 1.5), down = lane([...CLIMB].reverse(), 1.5);
export const LOOP = new Path(soften([...up, [-22.4, 10], [-22.4, -2], [-25.4, -8], [-25.4, -27.5], [-30.6, -27.5], [-30.6, -8], [-33.6, -2], [-33.6, 10], ...down, [38, 131], [45, 127]], 2.4));
const nearest = (path, x, z, from = 0) => {
  let best = 0, bd = 1e9;
  const o = {};
  for (let d = from; d < path.len; d += 0.5) {
    path.at(d, o);
    const k = Math.hypot(o.x - x, o.z - z);
    if (k < bd) (bd = k), (best = d);
  }
  return best;
};
export const HALL_D = nearest(LOOP, -25.4, -14);
export const STAIR_D = nearest(LOOP, -26.5, 98);
export const PATH_D = nearest(LOOP, -11, 116);

export class Crowd {
  constructor(scene, fx, trees, bell) {
    this.fx = fx;
    this.bell = bell;
    this.actors = [];
    this.umb = 0;
    this.r = rng(1885);
    const r = this.r, pick = (a) => a[Math.floor(r() * a.length)];
    const folk = (o = {}) => humanParts({ skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), lower: pick(LOW), trim: '#e7c46a', parasol: pick(UMB), ...o });
    const lady = (o = {}) => folk({ long: true, flower: pick(FLOWER), ...o });
    let mk = 0;
    const monk = (o = {}) => {
      const [robe, robe2] = ROBES[mk++ % ROBES.length];
      return humanParts({ kind: 'monk', skin: pick(SKIN), robe, robe2, ...o });
    };
    const path = (pts, rad = 4, closed = false) => new Path(soften(pts, rad, closed), closed);

    // ---------------------------------------------------------------- twenty-three monks
    // a file of seven with alms bowls on the stairs, four more further along the round
    for (let i = 0; i < 11; i++) {
      const d0 = i < 7 ? STAIR_D + 34 - i * 3.3 : STAIR_D + 150 - (i - 7) * 3.3;
      const a = this.walk(monk({ bowl: true }), LOOP, d0, 1.35, i === 6 || i === 10 ? 0.78 : 0.94, 'monk');
      a.file = i;
      a.d0 = d0;
      a.slot = HALL_D + i * 2.7; // where each one sits down for the night
    }
    // under the bodhi tree
    for (const [k, an] of [0.75, 1.75, 2.55, -0.35].entries()) this.add({ parts: monk(), mode: 'sit', role: 'monk', x: BODHI.x + Math.cos(an) * 5, z: BODHI.z + Math.sin(an) * 5, yaw: Math.PI / 2 - an, s: 0.94, ph: k * 2.1 });
    for (const x of [-3.6, 0, 3.6]) this.add({ parts: monk(), mode: 'kneel', role: 'monk', x: TM.x + x, z: TM.z - 2.4, yaw: Math.PI, s: 0.92, ph: x * 1.7 });
    const gallery = new Path([[-50.4, -55], [-50.4, -6]], false);
    for (const d of [8, 62]) this.walk(monk({ bowl: false }), gallery, d, 0.95, 0.94, 'monk');
    this.sweeper = this.walk(monk({ broom: true }), path([[-5, -7], [-3.4, -1], [-4.6, 11], [-10, 10.4], [-9, 2]], 2), 3, 0.34, 0.94, 'sweep');
    this.ringer = this.add({ parts: monk({ mallet: true }), mode: 'ring', role: 'monk', x: BELL.x - 4.3, z: BELL.z, yaw: Math.PI / 2, s: 0.94, ph: 0, hit: 0 });
    this.add({ parts: monk(), mode: 'look', role: 'monk', x: VIEW.x + 3.6, z: VIEW.z + 1.4, yaw: 1.2, s: 0.94, ph: 2 });

    // ---------------------------------------------------------------- villagers
    const road = path(lane([[-150, 136], [-118, 133], [-70, 138], [-20, 135], [24, 130], [30, 131], [52, 121], [56, 110], [64, 101], [84, 101], [100, 107], [120, 99], [130, 79], [135, 52], [154, 45]], 0.9), 5);
    const lakeWalk = path([[130, 76], [117, 62], [112, 48]], 4), south = path([[46, 156], [48, 142], [44, 130], [42, 122]], 4);
    const meet = nearest(road, 40, 128);
    for (const [p, d, o, l] of [[road, 20, { hat: true, goods: '#7bb04a' }, 0], [road, 66, { bag: '#b33a2b' }, 1], [road, 69, {}, 1], [road, meet - 14, { tray: '#f2a02e' }, 1], [road, meet + 46, { pack: '#b99a5c', hat: true }, 0], [road, meet + 92, {}, 1], [road, meet + 130, { hat: true }, 0], [lakeWalk, 6, {}, 1], [lakeWalk, 9, { bag: '#2f7a6d' }, 0], [south, 8, { goods: '#c98a3a' }, 0], [south, 46, { tray: '#e8455a' }, 1]]) this.walk(l ? lady(o) : folk(o), p, d, 1.2 + r() * 0.3, 0.88 + r() * 0.1, o.tray ? 'porter' : 'folk');
    const still = (parts, mode, x, z, yaw, o = {}) => this.add({ parts, mode, x, z, yaw, s: 0.9, ph: r() * 9, ...o });
    for (const [x, z, a] of STALLS) still(r() < 0.6 ? lady({ hat: r() < 0.4 }) : folk({ hat: true }), 'sell', x - Math.sin(a) * 2.4, z - Math.cos(a) * 2.4, a);
    for (const [x, z, yaw] of [[35.4, 128.4, -2.2], [40.6, 133.6, 0.4], [37.4, 133.2, -0.6], [49, 130.4, 1.7], [58.4, 128.6, 0.8], [60.4, 130.4, -2.3]]) still(r() < 0.5 ? lady() : folk({ bag: '#b9733a' }), 'chat', x, z, yaw);
    // alms are offered at the roadside soon after dawn
    for (const [x, z] of [[21.4, 124], [22.6, 121], [23.8, 118]]) still(lady({ offering: '#fff3c8', top: '#f3e6cc' }), 'offer', x, z, 1.35);
    // bent over rice, tea and cabbages
    for (const [x, z, yaw] of [[-101, 122, 0.4], [-93, 113, -0.7], [-76, 104, 2.4], [-105, 76, 1.4], [-88, 81, -1.3], [124, 26, 0.6]]) still(r() < 0.6 ? lady({ hat: true, flower: null }) : folk({ hat: true }), 'plant', x, z, yaw, { x0: x, z0: z });

    // ---------------------------------------------------------------- animals
    const clear = (cx, cz, R) => {
      for (let t = 0; t < 500; t++) {
        const x = cx + (r() - 0.5) * R, z = cz + (r() - 0.5) * R;
        if (isOcc(x, z) || isSolid(x, z) || slopeAt(x, z) > 1.5) continue;
        return [x, z];
      }
      return null;
    };
    for (const [k, c, cx, cz, R, s, v] of [
      ['peacock', '#1f6f8f', -44, -2, 8, 1, 0.9], ['peacock', '#1f6f8f', 118, 46, 18, 0.95, 0.9],
      ['deer', '#b0713f', 4, 72, 30, 0.96, 1.3], ['deer', '#a8683a', 8, 66, 30, 0.86, 1.3], ['doe', '#b87c48', 12, 70, 30, 0.8, 1.3], ['doe', '#b0713f', -78, 48, 30, 0.84, 1.3], ['deer', '#a8683a', -86, 52, 30, 0.92, 1.3],
      ['buffalo', '#6a605a', -134, 104, 24, 1, 0.8], ['buffalo', '#5c534f', -52, 104, 22, 0.94, 0.8], ['buffalo', '#776b63', -138, 138, 20, 0.8, 0.9],
      ['goat', '#efe6d6', 24, 86, 26, 0.95, 1.2], ['goat', '#8a6a4c', 30, 82, 26, 0.9, 1.2], ['goat', '#f5efe2', 134, 8, 24, 0.92, 1.2], ['goat', '#4c423c', 138, 2, 24, 0.7, 1.4],
      ['dog', '#c98f52', 46, 146, 14, 0.95, 2.2], ['dog', '#e3d2b4', -40, 142, 18, 0.9, 2.2], ['dog', '#6b4a34', 122, 128, 22, 0.95, 2.2],
    ]) {
      const p = inWall(cx, cz) ? [cx, cz] : clear(cx, cz, R) || clear(cx, cz, R * 2.4);
      if (p) this.add({ parts: beast(k, c), mode: 'roam', beast: k, x: p[0], z: p[1], hx: p[0], hz: p[1], tx: p[0], tz: p[1], yaw: r() * 6, s, speed: v, wait: r() * 4, ph: r() * 9, range: k === 'peacock' ? 4.5 : 11, rest: 0 });
    }
    // squirrels run between neighbouring trees and up their trunks
    const near = trees.filter((t) => !t.k.startsWith('ba') && Math.hypot(t.x - 10, t.z - 60) < 80);
    for (let i = 0; i < 6; i++) {
      const t = near[Math.floor(r() * near.length)];
      this.add({ parts: beast('squirrel', i % 3 ? '#a0562c' : '#5d4636'), mode: 'squirrel', trees: near, t, st: 0, k: 0, an: r() * 6, x: t.x, z: t.z, yaw: 0, s: 0.8, ph: r() * 9, wait: r() * 3 });
    }
    this.flocks = [{ t: 8, dir: 0.95, next: 4, y: 92, T: 38, off: -50 }, { t: 22, dir: 4.2, next: 8, y: 64, T: 44, off: 66 }];
    for (let i = 0; i < 9; i++) this.add({ parts: birdParts(), mode: 'fly', f: 0, i, x: 0, z: 0, yaw: 0, s: 1.3, ph: r() * 6 });
    for (let i = 0; i < 9; i++) this.add({ parts: birdParts('#4a4a52', '#2e2e36'), mode: 'fly', f: 1, i, x: 0, z: 0, yaw: 0, s: 1.05, ph: r() * 6 });
    // white doves live on the temple roof
    this.doves = [];
    for (let i = 0; i < 14; i++) {
      const sx = i % 2 ? 1 : -1, home = new V(TM.x + sx * (4 + ((i * 3.7) % 13)), Y + (i % 3 === 0 ? 31.6 : 19), TM.z + (i % 3 === 0 ? 12.4 : 18.6) - 0.6);
      this.doves.push(this.add({ parts: birdParts('#ffffff', '#e4e6ea'), mode: 'dove', home, x: home.x, y: home.y, z: home.z, yaw: (i * 1.7) % 6, s: 0.95, ph: r() * 6, t: 1, i, up: 0 }));
    }
    // birds flushed from the trees by a click
    this.flush = [];
    for (let i = 0; i < 16; i++) this.flush.push(this.add({ parts: birdParts(i % 3 ? '#4d7f9c' : '#c9573a', i % 3 ? '#2c4a5e' : '#7a2f22'), mode: 'flush', x: 0, y: -90, z: 0, yaw: 0, s: 0.95, ph: r() * 6, t: 99, i }));

    const total = this.actors.reduce((n, a) => n + a.parts.length, 0);
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'people and animals';
    let k = 0;
    const col = new THREE.Color();
    for (const a of this.actors) for (const p of a.parts) {
      mesh.setColorAt(k++, col.set(p.c));
      p.m = new M().compose(new V(...p.p), q.setFromEuler(e.set(p.rx || 0, 0, p.rz || 0)), new V(...p.s));
    }
    scene.add(mesh);
    this.mesh = mesh;
    this.bones = Array.from({ length: 12 }, () => new M());
    this.walkers = this.actors.filter((a) => a.mode === 'walk');
    this.monks = this.actors.filter((a) => a.role === 'monk' || a.role === 'sweep');
    this.file = this.walkers.filter((a) => a.file !== undefined);
    this.o = {};
    this.dust = 0;
  }
  add(a) {
    a.y = a.y ?? groundY(a.x, a.z);
    this.actors.push(a);
    return a;
  }
  walk(parts, path, d, speed, s, role) {
    const o = path.at(d, {});
    return this.add({ parts, mode: 'walk', path, d, speed, v: speed, off: 0, x: o.x, z: o.z, yaw: o.yaw, s, role, ph: this.r() * 6 });
  }
  /** put the file of monks somewhere on their round at once (after a jump in time, for the film) */
  stage(d) {
    this.file.forEach((a) => {
      a.d = d === undefined ? a.d0 : d === 'hall' ? a.slot : d - a.file * 3.3 + (a.file > 6 ? -60 : 0);
      a.feet = null;
      a.sit = d === 'hall' ? 1 : 0;
      a.y = undefined;
    });
  }
  /** the ringer swings his mallet; the bell answers through `onHit` */
  toll(onHit) {
    this.ringer.hit = 1;
    this.onHit = onHit;
  }
  /** doves leave the roof together, or birds start up from the trees around a point */
  fly() {
    for (const a of this.doves) if (a.t >= 1) (a.t = -a.i * 0.018), (a.turn = this.r() * 0.9);
  }
  startle(x, y, z) {
    for (const a of this.flush) {
      const an = this.r() * 6.28;
      Object.assign(a, { ox: x + Math.cos(an) * this.r() * 6, oz: z + Math.sin(an) * this.r() * 6, oy: y, dir: an, t: -this.r() * 0.6 });
    }
  }

  pace(a, dt, st) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    let v = a.speed, side = 0;
    for (const b of this.walkers) {
      if (b === a || b.hide > 0.5) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) + Math.abs(dz) > 6 || Math.abs((b.y || 0) - (a.y || 0)) > 3) continue;
      const ahead = dx * fx + dz * fz, d = Math.hypot(dx, dz), facing = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
      if (ahead < 0) continue;
      if (facing < -0.3 && a.path !== LOOP) side = 0.8;
      else if (d < 2.5 && Math.abs(dx * fz - dz * fx) < 0.9) v = Math.min(v, b.v * 0.7);
    }
    // uphill is slower; so is deep snow
    if (a.grade) v *= 1 - Math.min(0.28, Math.abs(a.grade) * 0.5);
    a.v += (v * (1 - st.thick * 0.2) - a.v) * Math.min(1, dt * 4);
    a.off += (side - a.off) * Math.min(1, dt * 1.6);
  }
  /** where a foot comes down when the body is at distance d; on stairs it finds the middle of a tread */
  land(a, d, k, out) {
    const o = a.path.at(d, out || {}), c = Math.cos(o.yaw), s = Math.sin(o.yaw), q2 = (k ? 0.3 : -0.3) * a.s - a.off;
    let x = o.x + c * q2, z = o.z - s * q2;
    if (onStair(x, z)) z = Math.floor(z) + 0.5;
    return { x, y: groundY(x, z), z, yaw: o.yaw };
  }
  /** feet are planted in the world and stay there until they are lifted again */
  stride(a, go, dt) {
    const L = onStair(a.x, a.z) ? 1 : 1.2 * a.s;
    if (!a.feet) {
      a.k = 0;
      a.f = 0;
      const A = this.land(a, a.d - L * 0.5, 0), C = this.land(a, a.d + L * 0.5, 1);
      a.feet = [{ ...A, from: A, to: this.land(a, a.d + L * 1.5, 0) }, { ...C, from: C, to: C }];
      a.y = (A.y + C.y) / 2;
    }
    a.f += (go * dt) / L;
    if (a.f >= 1) {
      a.f -= 1;
      if (a.f > 1) a.f = 0;
      const F = a.feet[a.k];
      Object.assign(F, F.to);
      if (F.y < Y + 2.8) this.fx.footprint(F.x, F.z, F.yaw, a.s * 0.8, 'foot', F.y);
      a.grade = (F.y - a.feet[1 - a.k].y) / L;
      a.k = 1 - a.k;
      const N2 = a.feet[a.k];
      N2.from = { x: N2.x, y: N2.y, z: N2.z, yaw: N2.yaw };
      N2.to = this.land(a, a.d + L * 1.5, a.k);
      a.stepped = true;
    }
    const F = a.feet[a.k], t = a.f, u = t * t * (3 - 2 * t);
    F.x = F.from.x + (F.to.x - F.from.x) * u;
    F.z = F.from.z + (F.to.z - F.from.z) * u;
    F.yaw = F.to.yaw;
    const rise = Math.max(F.from.y, F.to.y) - F.from.y, fall = F.to.y - F.from.y;
    // up first, then over: the toes clear the edge of the next step
    F.y = F.from.y + (fall > 0 ? fall * Math.min(1, t * 1.9) : fall * Math.max(0, t * 2 - 1)) + Math.sin(Math.PI * t) * (0.2 + rise * 0.16);
  }

  /** st: weather plus { night, hour, snow, rain, thick, wind } */
  update(dt, time, st) {
    const wantUmb = Math.max(st.rain, st.snow * 0.9) > 0.25 ? 1 : 0;
    this.umb += (wantUmb - this.umb) * Math.min(1, dt * 1.5);
    for (const f of this.flocks) {
      f.t += dt;
      if (f.t > f.T + f.next && st.night < 0.5) (f.t = 0), (f.dir = this.r() * 6.28), (f.next = 4 + this.r() * 12);
    }
    const hurry = 1 + st.rain * 0.2, bed = st.hour > 20.2 || st.hour < 4.9, home = st.hour > 21 || st.hour < 4.9, fields = st.hour > 6 && st.hour < 18.4 && st.rain < 0.5;
    const wind = Math.min(1.6, st.wind);
    let k = 0;
    const B = this.bones;
    for (const a of this.actors) {
      let hip = HIP, torso = 0, head = 0, look = 0, aL = 0, aR = 0, zL = 0.07, zR = -0.07, lL = 0, lR = 0, yL = 0, yR = 0, yaw = a.yaw, sway = 0.06, planted = false;
      let umb = this.umb;
      const t = time + a.ph;
      let size = a.s;
      if (a.mode === 'walk') {
        a.stepped = false;
        // monks come home at night and sit down in rows before the Buddha
        let goal = 1;
        if (a.file !== undefined) {
          const left = (((a.slot - a.d) % LOOP.len) + LOOP.len) % LOOP.len;
          if (bed && (left < 0.12 || a.sit > 0.5)) goal = 0;
          a.sit = (a.sit || 0) + ((goal ? 0 : 1) - (a.sit || 0)) * Math.min(1, dt * 2);
        } else if (a.role !== 'monk' && a.role !== 'sweep') {
          a.hide = (a.hide || 0) + ((home ? 1 : 0) - (a.hide || 0)) * Math.min(1, dt * 0.8);
          size *= 1 - a.hide;
        }
        this.pace(a, dt, st);
        const go = goal ? a.v * hurry : 0;
        a.d += go * dt;
        const o = a.path.at(a.d, this.o);
        a.x = o.x - Math.cos(o.yaw) * a.off;
        a.z = o.z + Math.sin(o.yaw) * a.off;
        a.yaw += angDiff(a.sit > 0.1 ? Math.PI : o.yaw, a.yaw) * Math.min(1, dt * 5);
        this.stride(a, go, dt);
        yaw = a.yaw;
        const F = a.feet, want = Math.min(F[1 - a.k].y, F[a.k].to.y) * 0.5 + (F[0].y + F[1].y) * 0.25;
        a.y = (a.y ?? want) + (want - (a.y ?? want)) * Math.min(1, dt * 7);
        const w = Math.cos(a.f * Math.PI) * (a.k ? 1 : -1); // which foot is in front
        aL = w * 0.46;
        aR = -w * 0.46;
        hip = HIP - 0.04 + Math.sin(a.f * Math.PI) * 0.07;
        torso = 0.05 + Math.max(0, a.grade || 0) * 0.22;
        look = Math.sin(t * 0.5) * 0.2;
        yaw += w * 0.05;
        sway = 0.12 + w * 0.1;
        planted = a.sit < 0.5 || a.file === undefined;
        if (a.role === 'monk') aL = aR = a.file === undefined ? -0.5 : -0.95 + w * 0.05; // hands folded round the bowl
        if (a.role === 'porter') aR = -2.7;
        if (a.role === 'sweep') {
          const c = Math.sin(t * 2.1);
          aL = -0.95 + c * 0.34, aR = -0.8 + c * 0.4, zL = 0.5, zR = -0.35 + c * 0.2, torso = 0.26, yaw += c * 0.22, umb = 0, head = 0.2;
          if (c > 0.96 && !a.swept) (a.swept = true), this.fx.puff(a.x + Math.sin(yaw) * 2, a.y + 0.3, a.z + Math.cos(yaw) * 2, 0.6, true);
          if (c < 0) a.swept = false;
        }
        if (a.sit > 0.5 && a.file !== undefined) (hip = 0.62), (lL = lR = -1.5), (yL = -0.75), (yR = 0.75), (aL = aR = -0.72), (zL = 0.34), (zR = -0.34), (torso = 0.02), (umb = 0), (look = 0), (head = 0.1), (a.y = groundY(a.x, a.z));
        if (a.y > Y + 2.6) umb = 0; // indoors
      } else if (a.mode === 'kneel') {
        const c = (t * 0.1) % 1;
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
      } else if (a.mode === 'sit') {
        // legs crossed, hands in the lap, slow breath
        const br = Math.sin(t * 0.8);
        hip = 0.62;
        lL = lR = -1.5;
        yL = -0.75, yR = 0.75;
        torso = 0.02 + br * 0.012;
        head = 0.1 - br * 0.02;
        aL = aR = -0.72 + br * 0.02;
        zL = 0.34, zR = -0.34;
        umb = 0;
      } else if (a.mode === 'ring') {
        // draw back, swing, strike
        if (a.hit > 0) {
          const p = a.hit;
          a.hit = Math.max(0, a.hit - dt * 0.75);
          if (p > 0.4 && a.hit <= 0.4) this.onHit?.();
          aR = p > 0.4 ? -1.3 - (1 - (p - 0.4) / 0.6) * 1.3 : -1.1 - (p / 0.4) * 0.3;
          aL = aR * 0.9;
          torso = p > 0.4 ? -0.16 : 0.2;
        } else (aR = -0.75), (aL = -0.6), (look = Math.sin(t * 0.3) * 0.5);
        umb = 0;
      } else if (a.mode === 'look') {
        aL = aR = 0.35; // hands behind the back
        zL = -0.25, zR = 0.25;
        look = Math.sin(t * 0.23) * 0.7;
        umb = 0;
      } else if (a.mode === 'chat') {
        aR = -0.5 - Math.max(0, Math.sin(t * 1.3)) * 0.8;
        aL = -0.2 - Math.max(0, Math.sin(t * 0.7 + 1)) * 0.5;
        look = Math.sin(t * 0.6) * 0.5;
        head = Math.sin(t * 1.7) * 0.08;
      } else if (a.mode === 'sell') {
        aR = -1.15 + Math.sin(t * 2.1) * 0.45;
        aL = -0.6 + Math.sin(t * 0.9) * 0.3;
        torso = 0.1 + Math.sin(t * 0.7) * 0.06;
        look = Math.sin(t * 0.6) * 0.5;
        umb = 0;
      } else if (a.mode === 'offer') {
        // kneeling with a bowl of rice until the monks have passed
        hip = 0.62, lL = lR = 1.42, aL = aR = -1.2 - Math.max(0, Math.sin(t * 0.5)) * 0.5, zL = 0.3, zR = -0.3, head = 0.12;
        umb = 0;
      } else if (a.mode === 'plant') {
        const c = Math.sin(t * 1.5), n = Math.floor(t / 14);
        // shuffle along the row now and then
        a.x = a.x0 + Math.sin(yaw) * ((n % 5) * 0.8 + Math.min(1, (t % 14) / 2) * 0.8 - 2);
        a.z = a.z0 + Math.cos(yaw) * ((n % 5) * 0.8 + Math.min(1, (t % 14) / 2) * 0.8 - 2);
        a.y = groundY(a.x, a.z);
        torso = 0.95 + c * 0.1, head = -0.35, aL = -1.2 - c * 0.35, aR = -1.2 + c * 0.35, lL = 0.16, lR = -0.14;
        umb = 0;
      }
      if (a.role !== 'monk' && ['chat', 'sell', 'offer', 'plant'].includes(a.mode)) {
        const there = a.mode === 'offer' ? st.hour > 5 && st.hour < 8.6 : a.mode === 'plant' ? fields : !home;
        a.hide = (a.hide ?? (there ? 0 : 1)) + ((there ? 0 : 1) - (a.hide ?? 1)) * Math.min(1, dt * 0.8);
        size *= 1 - a.hide;
      }

      const root = B[0];
      if (a.mode === 'roam') this.beast(a, dt, t, B, st);
      else if (a.mode === 'fly') this.bird(a, this.flocks[a.f], t, B);
      else if (a.mode === 'dove') this.dove(a, dt, t, B);
      else if (a.mode === 'flush') this.flushed(a, dt, t, B);
      else if (a.mode === 'squirrel') this.squirrel(a, dt, t, B, st);
      else {
        root.compose(new V(a.x, a.y, a.z), q.setFromEuler(e.set(0, yaw, 0)), new V(size, size, size));
        bone(B[1], root, 0, hip, 0, torso, 0, a.mode === 'walk' ? Math.cos(a.f * Math.PI) * (a.k ? 1 : -1) * 0.03 : 0);
        bone(B[2], B[1], 0, TOR, 0, head, look);
        const arm = umb > 0.02 ? aR + (-1.1 - aR) * umb : aR; // a raised umbrella keeps the right hand up
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, aL, 0, zL);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, arm, 0, zR);
        if (planted) {
          // legs reach from the hips to wherever the feet really are
          const c = Math.cos(yaw), s = Math.sin(yaw);
          for (let i = 0; i < 2; i++) {
            const F = a.feet[i], dx = F.x - a.x, dz = F.z - a.z, lx = (dx * c - dz * s) / size, lz = (dx * s + dz * c) / size, ly = (F.y - a.y) / size;
            const hx = i ? 0.32 : -0.32, gap = hip - ly, len = Math.hypot(lz, gap);
            bone(B[5 + i], root, hx, hip, 0, -Math.atan2(lz, gap), 0, Math.atan2(lx - hx, gap));
            B[5 + i].scale(SC.set(1, Math.min(1.3, Math.max(0.5, len / HIP)), 1));
            bone(B[8 + i], root, lx, ly, lz, i === a.k ? Math.sin(a.f * Math.PI) * 0.35 : 0, angDiff(F.yaw, yaw));
          }
        } else {
          bone(B[5], root, -0.32, hip, 0, lL, yL), bone(B[6], root, 0.32, hip, 0, lR, yR);
          bone(B[8], B[5], 0, -HIP, 0), bone(B[9], B[6], 0, -HIP, 0);
        }
        bone(B[7], B[1], 0.5, TOR + 0.2, 0.45, -torso + 0.08);
        // the loose ends of the robe follow the stride and the wind
        const fl = Math.sin(t * (2.2 + wind)) * (0.05 + wind * 0.09);
        bone(B[10], B[1], 0, 0.12, -0.42, sway - torso * 0.6 + wind * 0.06 + fl, 0, fl * 0.5);
        bone(B[11], B[1], -0.5, TOR - 0.06, -0.4, 0.1 + sway * 0.6 + wind * 0.1 - fl * 1.3, 0, fl);
      }
      for (const p of a.parts) {
        if (p.tag === 'umb') XF.makeScale(p.s[0] * umb, p.s[1] * umb, p.s[2] * umb).setPosition(p.p[0], p.p[1], p.p[2]).premultiply(B[p.b]);
        else XF.multiplyMatrices(B[p.b], p.m);
        this.mesh.setMatrixAt(k++, XF);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  legs(B, root, D, w, w2, amp = 0.52, rest = 0) {
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, fr = i < 2 ? 1 : -1;
      bone(B[3 + i], root, s * D[5], D[3] * (1 - rest * 0.72), fr * D[4] * 0.72, (i === 0 || i === 3 ? w : w2) * amp - rest * fr * 1.35);
    }
  }
  beast(a, dt, t, B, st) {
    const r = this.r;
    let move = 0;
    const sleepy = st.night > 0.6 && a.beast !== 'dog';
    a.rest += ((sleepy || a.nap ? 1 : 0) - a.rest) * Math.min(1, dt * 0.8);
    if (a.wait > 0) a.wait -= dt;
    else if (sleepy) a.wait = 3;
    else {
      a.nap = false;
      const dx = a.tx - a.x, dz = a.tz - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) {
        a.wait = 2.5 + r() * 7;
        a.nap = a.beast === 'buffalo' && r() < 0.3;
        for (let i = 0; i < 10; i++) {
          const an = r() * 6.28, l = a.range * (0.35 + r() * 0.65);
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          // the whole way there must be clear
          let ok = true, py = a.y;
          for (let s = 0.12; s <= 1.2 && ok; s += 0.12) {
            const X = a.x + (x - a.x) * s, Z = a.z + (z - a.z) * s, gy = groundY(X, Z);
            if ((isOcc(X, Z) && a.beast !== 'peacock') || isSolid(X, Z) || Math.abs(gy - py) > 2.2) ok = false;
            py = gy;
          }
          if (!ok) continue;
          a.tx = x;
          a.tz = z;
          break;
        }
      } else if (a.rest < 0.2) {
        move = 1;
        a.yaw += angDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 4);
        const s = Math.min(d, a.speed * dt);
        a.x += (dx / d) * s;
        a.z += (dz / d) * s;
      }
    }
    a.m = (a.m || 0) + (move - (a.m || 0)) * Math.min(1, dt * 6);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 8);
    const D = BEAST[a.beast], big = !['dog', 'peacock', 'goat'].includes(a.beast);
    a.step = (a.step || 0) + dt * a.m * (big ? 0.8 : 1.7);
    const w = Math.sin(a.step * Math.PI * 2) * a.m, w2 = Math.sin(a.step * Math.PI * 2 + 2.9) * a.m;
    const n = Math.floor(a.step * 2);
    if (a.m > 0.5 && n !== a.lastStep) {
      a.lastStep = n;
      this.fx.footprint(a.x + Math.cos(a.yaw) * (n % 2 ? 0.2 : -0.2), a.z - Math.sin(a.yaw) * (n % 2 ? 0.2 : -0.2), a.yaw, big ? 0.62 : 0.42);
    }
    B[0].compose(new V(a.x, a.y + Math.abs(w) * 0.05, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, D[0] - a.rest * D[3] * 0.72, 0);
    if (a.beast === 'peacock') {
      // every so often the train rises into a fan
      const want = a.m < 0.3 && a.rest < 0.2 && Math.sin(t * 0.21) > 0.1 ? 1 : 0;
      a.fan = (a.fan || 0) + (want - (a.fan || 0)) * Math.min(1, dt * 1.6);
      bone(B[2], B[1], 0, D[1], D[2], Math.sin(t * 2.2) * 0.08 + w * 0.12, Math.sin(t * 0.7) * 0.3);
      bone(B[3], B[0], -0.16, D[3], 0, w * 0.5), bone(B[4], B[0], 0.16, D[3], 0, w2 * 0.5);
      B[5].copy(B[0]), B[6].copy(B[0]);
      const f1 = 1 - a.fan * 0.9, f2 = Math.max(0.001, a.fan);
      bone(B[7], B[1], 0, 0.08, -0.4, -0.12 + a.fan * 0.1), B[7].scale(new V(f1, f1, f1));
      bone(B[8], B[1], 0, 0.1, -0.42, -0.24 + Math.sin(t * 13) * 0.012 * a.fan), B[8].scale(new V(f2, f2, f2));
      return;
    }
    const graze = a.beast === 'dog' ? Math.sin(t * 1.3) * 0.15 : Math.max(0, Math.sin(t * 0.35)) * (1 - a.m) * (1 - a.rest) * (big ? 1.2 : 0.9) + a.rest * 0.25;
    bone(B[2], B[1], 0, D[1], D[2], graze, Math.sin(t * 0.7) * 0.25 * (1 - a.m));
    this.legs(B, B[0], D, w, w2, 0.52, a.rest);
    bone(B[7], B[1], 0, big ? 0.45 : 0.22, -D[4], -0.2, Math.sin(t * (a.beast === 'dog' ? 9 : 2.2)) * (a.beast === 'dog' ? 0.6 : 0.3));
  }
  wings(a, B, x, y, z, yaw, pitch, s, flap) {
    B[0].compose(new V(x, y, z), q.setFromEuler(e.set(pitch, yaw, 0, 'YXZ')), new V(s, s, s));
    B[1].copy(B[0]);
    bone(B[3], B[0], -0.16, 0.08, 0, 0, 0, -flap);
    bone(B[4], B[0], 0.16, 0.08, 0, 0, 0, flap);
  }
  bird(a, f, t, B) {
    const p = (f.t / f.T) * 2 - 1;
    const row = Math.ceil(a.i / 2), side = a.i % 2 ? 1 : -1;
    const dx = Math.sin(f.dir), dz = Math.cos(f.dir);
    const along = p * 235 - row * 4.6, across = side * row * 3.6 + Math.sin(t * 0.8) * 0.8 + f.off;
    a.x = dx * along + dz * across;
    a.z = dz * along - dx * across;
    a.y = Math.max(f.y, Math.abs(a.x) < 158 && Math.abs(a.z) < 158 ? groundY(a.x, a.z) + 24 : 0);
    a.ly = (a.ly ?? a.y) + (a.y - (a.ly ?? a.y)) * 0.02;
    const s = Math.abs(p) <= 1 ? a.s * Math.min(1, (1 - Math.abs(p)) * 9) : 0;
    this.wings(a, B, a.x, a.ly + Math.sin(p * 2.4) * 5 + Math.sin(t * 0.9) * 1.2, a.z, f.dir, 0, s, Math.sin(t * 8.5) * 0.62 * (0.55 + 0.45 * Math.sin(t * 0.8)) + 0.1);
  }
  /** off the roof, two wide rounds above the temple, and home again */
  dove(a, dt, t, B) {
    if (a.t < 1) a.t = Math.min(1, a.t + dt / 26);
    const h = a.home;
    if (a.t <= 0 || a.t >= 1) {
      const peck = Math.max(0, Math.sin(t * 1.7)) * Math.max(0, Math.sin(t * 0.4));
      this.wings(a, B, h.x, h.y, h.z, a.yaw + Math.floor(t * 0.35) * 0.9, peck * 0.4, a.s, -0.05);
      bone(B[3], B[0], 0.1, 0.02, 0, 0, 0, 1.25), bone(B[4], B[0], -0.1, 0.02, 0, 0, 0, -1.25); // folded wings
      a.px = h.x, a.py = h.y, a.pz = h.z;
      return;
    }
    const p = a.t, k = Math.sin(Math.PI * Math.min(1, Math.min(p, 1 - p) * 3.2 * 0.5)) ** 1.5, an = p * 12.6 + (a.turn || 0) + a.i * 0.16, R = 30 + (a.i % 5) * 4;
    const x = h.x + (TM.x + Math.cos(an) * R - h.x) * k, z = h.z + (TM.z + 8 + Math.sin(an) * R * 0.85 - h.z) * k, y = h.y + k * (20 + (a.i % 4) * 2.6 + Math.sin(t * 0.8) * 1.6);
    const dx = x - a.px, dz = z - a.pz, dy = y - a.py;
    if (Math.hypot(dx, dz) > 1e-4) a.dir = Math.atan2(dx, dz);
    a.px = x, a.py = y, a.pz = z;
    this.wings(a, B, x, y, z, a.dir || 0, -Math.max(-0.5, Math.min(0.5, dy / Math.max(1e-3, Math.hypot(dx, dz)))) * 0.7, a.s * 1.25, Math.sin(t * (dy > 0 ? 17 : 10)) * 0.8 + 0.1);
  }
  flushed(a, dt, t, B) {
    a.t += dt;
    const p = a.t;
    if (p < 0 || p > 9) return this.wings(a, B, 0, -90, 0, 0, 0, 0, 0);
    const an = a.dir + p * 0.22, d = p * 7.5;
    this.wings(a, B, a.ox + Math.sin(an) * d, a.oy + 4 + 22 * (1 - Math.exp(-p * 0.6)) + Math.sin(t * 2) * 0.5, a.oz + Math.cos(an) * d, an + 0.3, -0.4 * Math.exp(-p * 0.7), a.s * Math.min(1, p * 5) * Math.min(1, (9 - p) * 0.8), Math.sin(t * 19) * 0.85);
  }
  /** st 0: on the ground, 1: up a trunk, 2: dash to the next tree */
  squirrel(a, dt, t, B, st) {
    const T = a.t, sleepy = st.night > 0.7;
    let y, pitch = 0, x, z;
    a.wait -= dt;
    if (a.st === 2) {
      const N2 = a.next, dx = N2.x - a.x, dz = N2.z - a.z, d = Math.hypot(dx, dz);
      a.yaw = Math.atan2(dx, dz);
      const s = Math.min(d, 6.5 * dt);
      a.x += (dx / d) * s, a.z += (dz / d) * s;
      x = a.x, z = a.z;
      a.gy = (a.gy ?? groundY(x, z)) + (groundY(x, z) - (a.gy ?? groundY(x, z))) * Math.min(1, dt * 14);
      y = a.gy + Math.abs(Math.sin(t * 13)) * 0.5;
      if (Math.floor(t * 4) !== a.lastStep) (a.lastStep = Math.floor(t * 4)), this.fx.footprint(x, z, a.yaw, 0.3);
      if (d < 1.4) (a.t = N2), (a.st = 1), (a.k = 0), (a.an = Math.atan2(-dz, -dx)), (a.wait = 2 + this.r() * 5);
    } else {
      const want = a.st === 1 ? 5.5 : 0;
      a.k += Math.sign(want - a.k) * Math.min(Math.abs(want - a.k), dt * 5);
      if (Math.abs(want - a.k) > 0.1) a.an += dt * 1.6; // spirals round the trunk
      const R = 0.75 * T.s + 0.35;
      x = T.x + Math.cos(a.an) * R, z = T.z + Math.sin(a.an) * R;
      y = Math.max(T.y + 0.4 + a.k, a.k < 0.2 ? groundY(x, z) : 0);
      if (a.k > 0.3) (pitch = a.st === 1 ? -1.45 : 1.45), (a.yaw = Math.atan2(-Math.cos(a.an), -Math.sin(a.an)));
      if (a.wait < 0 && !sleepy) {
        if (a.st === 1) (a.st = 0), (a.wait = 3 + this.r() * 5);
        else {
          const l = a.trees.filter((q2) => q2 !== T && Math.hypot(q2.x - T.x, q2.z - T.z) < 15 && Math.abs(q2.y - T.y) < 4);
          if (l.length) (a.next = l[Math.floor(this.r() * l.length)]), (a.x = x), (a.z = z), (a.st = 2), (a.gy = undefined);
          else (a.st = 1), (a.wait = 4);
        }
      }
    }
    const up = a.st === 0 && a.k < 0.1 ? 0.7 : 0; // sits up to look around
    B[0].compose(new V(x, y, z), q.setFromEuler(e.set(pitch - up, a.yaw, 0, 'YXZ')), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, 0.34 + up * 0.2, 0);
    bone(B[2], B[1], 0, 0.16, 0.42, up * 0.8, Math.sin(t * 3) * 0.4 * (up ? 1 : 0));
    const run = a.st === 2 || Math.abs((a.st === 1 ? 5.5 : 0) - a.k) > 0.1 ? Math.sin(t * 26) : 0;
    for (let i = 0; i < 4; i++) bone(B[3 + i], B[0], i % 2 ? 0.14 : -0.14, 0.3, i < 2 ? 0.28 : -0.28, (i < 2 ? run : -run) * 0.8 - (up && i < 2 ? 1 : 0));
    bone(B[7], B[1], 0, 0.1, -0.4, 0.5 + up * 0.4 + Math.sin(t * 5) * 0.1);
  }
}
const SC = new V();
