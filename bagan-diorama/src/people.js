// Little voxel people, animals and carts. Each actor is a small skeleton whose bones carry
// coloured boxes; all boxes of all actors live in one InstancedMesh (one draw call).
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { FIELD, LM, HILL, ringRoad, groundY, terrainY, isOcc, isSolid, riverDist } from './terrain.js';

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
const BEAST = {
  // body height, head y, head z, hip height, half length, leg spread
  horse: [2.3, 0.55, 1.35, 1.9, 1.35, 0.34], cow: [1.75, 0.35, 1.35, 1.35, 1.25, 0.4], ox: [1.85, 0.3, 1.45, 1.4, 1.3, 0.4], dog: [0.92, 0.2, 0.46, 0.62, 0.7, 0.2], goat: [1.05, 0.3, 0.62, 0.78, 0.72, 0.22],
};
function beastParts(k, col, add) {
  const legs = (w, h, c, hoof, sx) => {
    for (const b of [3, 4, 5, 6]) add(b, [w, h, w * 1.1], [sx, -h / 2, 0], c), hoof && add(b, [w * 1.15, h * 0.16, w * 1.3], [sx, -h * 0.95, 0.02], hoof);
  };
  return (ox = 0) => {
    if (k === 'horse') {
      const mane = '#2b1c15';
      add(1, [1.06, 1.15, 2.9], [ox, 0, 0], col), add(1, [0.92, 0.3, 2.2], [ox, -0.6, 0], col), add(1, [0.96, 1.05, 0.5], [ox, 0.12, 1.4], col);
      add(2, [0.52, 1.5, 0.72], [ox, 0.5, 0.1], col), add(2, [0.5, 0.62, 1.25], [ox, 1.25, 0.55], col), add(2, [0.46, 0.46, 0.4], [ox, 1.16, 1.2], '#4a3024');
      add(2, [0.2, 1.6, 0.3], [ox, 0.72, -0.28], mane), add(2, [0.22, 0.3, 0.3], [ox, 1.66, 0.24], mane);
      for (const s of [-1, 1]) add(2, [0.12, 0.34, 0.14], [ox + s * 0.17, 1.7, 0.1], col), add(2, [0.06, 0.12, 0.14], [ox + s * 0.26, 1.36, 0.66], '#140e0c');
      legs(0.3, 1.9, col, '#2b2320', ox);
      add(7, [0.24, 1.5, 0.26], [ox, -0.6, 0], mane);
    } else if (k === 'cow' || k === 'ox') {
      const pale = k === 'ox' ? '#efe6d6' : col;
      add(1, [1.2, 1.25, 2.7], [ox, 0, 0], pale), add(1, [0.7, 0.5, 0.8], [ox, 0.78, 0.8], pale); // zebu hump
      if (k === 'cow') add(1, [1.24, 0.6, 0.9], [ox, 0.2, -0.5], '#f1e7d6');
      add(2, [0.66, 0.8, 0.9], [ox, 0.2, 0.2], pale), add(2, [0.6, 0.6, 0.8], [ox, 0.3, 0.75], pale), add(2, [0.44, 0.3, 0.2], [ox, 0.2, 1.2], '#4a3a33'), add(2, [0.2, 0.7, 0.7], [ox, -0.4, 0.1], pale);
      for (const s of [-1, 1]) add(2, [0.12, 0.7, 0.12], [ox + s * 0.34, 0.9, 0.6], '#d9cdb0'), add(2, [0.4, 0.16, 0.14], [ox + s * 0.5, 0.45, 0.45], pale), add(2, [0.06, 0.12, 0.12], [ox + s * 0.31, 0.42, 0.85], '#140e0c');
      legs(0.34, 1.4, pale, '#3a2d27', ox);
      add(7, [0.12, 1.1, 0.12], [ox, -0.5, 0], pale), add(7, [0.22, 0.3, 0.22], [ox, -1.1, 0], '#3a2d27');
    } else if (k === 'dog') {
      add(1, [0.6, 0.6, 1.3], [0, 0, 0], col), add(2, [0.52, 0.5, 0.56], [0, 0.3, 0.2], col), add(2, [0.28, 0.24, 0.34], [0, 0.2, 0.58], '#f1e3cd');
      for (const s of [-1, 1]) add(2, [0.14, 0.24, 0.12], [s * 0.18, 0.64, 0.12], '#5f3c22');
      legs(0.18, 0.62, col, null, 0);
      add(7, [0.14, 0.14, 0.6], [0, 0.1, -0.24], '#f1e3cd');
    } else if (k === 'goat') {
      add(1, [0.62, 0.7, 1.35], [0, 0, 0], col), add(1, [0.64, 0.3, 0.6], [0, 0.1, -0.3], '#7a4f33');
      add(2, [0.3, 0.6, 0.34], [0, 0.1, 0], col), add(2, [0.36, 0.38, 0.62], [0, 0.45, 0.2], col), add(2, [0.12, 0.3, 0.1], [0, 0.12, 0.42], '#e9e0d0');
      for (const s of [-1, 1]) add(2, [0.09, 0.42, 0.1], [s * 0.12, 0.8, 0.02], '#6a5a48'), add(2, [0.24, 0.1, 0.12], [s * 0.28, 0.5, 0.06], col);
      legs(0.17, 0.78, col, '#2b2320', 0);
      add(7, [0.12, 0.26, 0.12], [0, 0.1, 0], '#e9e0d0');
    }
  };
}
const bag = () => {
  const P = [];
  const add = (b, s, p, c, rx = 0) => P.push({ b, s, p, c, rx });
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
/** spoked wheels on bone 8: rim, hub and eight spokes, really turning */
function wheels(add, R, x, c, c2) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(8, [0.2, R * 0.56, 0.24], [s * x, Math.sin(a) * R, Math.cos(a) * R], c, -a);
    }
    for (let i = 0; i < 4; i++) add(8, [0.11, R * 2, 0.12], [s * x, 0, 0], c2, (i * Math.PI) / 4);
    add(8, [0.34, 0.44, 0.44], [s * x, 0, 0], '#c79a3c');
  }
  add(8, [x * 2, 0.16, 0.16], [0, 0, 0], '#3d2b20');
}
/** a seated figure fixed to the cart body */
function rider(add, x, y, z, top, lower, hat, skin = '#b97c52') {
  add(0, [1.0, 0.5, 1.2], [x, y, z + 0.25], lower), add(0, [1.0, 1.15, 0.66], [x, y + 0.8, z], top), add(0, [0.72, 0.7, 0.7], [x, y + 1.75, z], skin);
  for (const s of [-1, 1]) add(0, [0.26, 0.3, 0.9], [x + s * 0.56, y + 0.85, z + 0.3], top), add(0, [0.1, 0.12, 0.05], [x + s * 0.17, y + 1.78, z + 0.37], '#1c1412');
  if (hat) add(0, [1.4, 0.12, 1.4], [x, y + 2.16, z], '#d8b56c'), add(0, [0.76, 0.24, 0.76], [x, y + 2.32, z], '#c79f55');
  else add(0, [0.78, 0.3, 0.78], [x, y + 2.1, z - 0.02], '#1d1715');
}
/** painted Bagan horse carriage: arched canopy, tassels, two guests behind the driver */
function carriage(horse, cloth, trim) {
  const [P, add] = bag();
  beastParts('horse', horse, add)();
  add(1, [1.14, 0.3, 0.3], [0, 0.1, 1.2], '#7a2a20'), add(1, [1.12, 0.2, 0.4], [0, 0.62, 0], '#7a2a20'), add(2, [0.56, 0.12, 0.2], [0, 1.2, 0.9], '#7a2a20'), add(2, [0.18, 0.6, 0.18], [0, 2.1, 0.2], '#d8352e');
  wheels(add, 1.65, 1.75, '#7b4a26', '#a8713c');
  const y = 1.95;
  add(0, [2.7, 0.22, 4.2], [0, y, -0.2], '#7b4a26'), add(0, [2.74, 0.5, 0.16], [0, y + 0.3, 1.9], '#b8402f'), add(0, [2.9, 0.16, 4.3], [0, y - 0.16, -0.2], '#c79a3c');
  for (const s of [-1, 1]) {
    add(0, [0.14, 0.66, 2.6], [s * 1.32, y + 0.45, -0.95], '#b8402f'), add(0, [0.18, 0.12, 2.7], [s * 1.33, y + 0.84, -0.95], '#e0b04a');
    add(0, [0.16, 0.18, 5.4], [s * 0.82, y + 0.12, 3.9], '#5f3c22'); // shafts
    for (const z of [-2.15, 0.9]) add(0, [0.14, 3.0, 0.14], [s * 1.24, y + 1.6, z], '#c79a3c');
    for (let i = 0; i < 6; i++) add(0, [0.1, 0.34, 0.2], [s * 1.5, y + 2.96, -2.1 + i * 0.66], i % 2 ? trim : '#f6e6bd');
  }
  add(0, [2.5, 0.4, 0.8], [0, y + 0.3, -1.3], '#8c2f24');
  // vaulted canopy
  add(0, [3.0, 0.16, 3.9], [0, y + 3.14, -0.6], cloth), add(0, [2.6, 0.2, 3.8], [0, y + 3.32, -0.6], cloth), add(0, [1.9, 0.2, 3.7], [0, y + 3.5, -0.6], cloth), add(0, [0.9, 0.16, 3.6], [0, y + 3.66, -0.6], trim);
  add(0, [3.04, 0.2, 0.12], [0, y + 3.1, 1.38], trim), add(0, [3.04, 0.2, 0.12], [0, y + 3.1, -2.58], trim), add(0, [0.3, 0.5, 0.3], [0, y + 3.95, 1.1], '#f0b23a');
  rider(add, 0, y + 0.45, 1.25, '#f3ede1', '#3b5b8c', true);
  rider(add, -0.62, y + 0.5, -1.2, '#d9534a', '#39424f', false, '#d7a174'), rider(add, 0.62, y + 0.5, -1.2, '#3f86a8', '#7a2f4e', true, '#d7a174');
  return P;
}
function oxcart() {
  const [P, add] = bag();
  const b = beastParts('ox', '#efe6d6', add);
  b(-1.15), b(1.15);
  add(1, [3.7, 0.24, 0.3], [0, 0.78, 1.35], '#5f3c22');
  wheels(add, 1.95, 1.75, '#6b4527', '#8a5f3a');
  const y = 2.15;
  add(0, [2.6, 0.22, 4.6], [0, y, -0.4], '#7b5230'), add(0, [0.2, 0.2, 6.4], [0, y, 4.4], '#5f3c22');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) add(0, [0.14, 1.1, 0.14], [s * 1.25, y + 0.6, -2.4 + i], '#8a5f3a');
    add(0, [0.16, 0.14, 4.6], [s * 1.25, y + 1.15, -0.4], '#a97c4c');
  }
  add(0, [2.3, 1.1, 3.2], [0, y + 0.7, -0.95], '#dcbc66'), add(0, [1.9, 0.6, 2.7], [0, y + 1.5, -0.95], '#cda94f'), add(0, [1.1, 0.4, 1.8], [0, y + 1.95, -0.95], '#dcbc66');
  rider(add, 0, y + 0.3, 1.35, '#6f9e5a', '#8a5a2c', true);
  return P;
}

// ---------------------------------------------------------------- the crowd
const XF = new THREE.Matrix4();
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
    const S = 0.98;

    // ---- monks: one long file on the sandy ring road, one circling inside the enclosure
    const inner = new Path(ringRoad(74.4));
    for (let i = 0; i < 9; i++) this.walk(monk({ bowl: true, fan: i === 0 }), inner, 112 - i * 4.1, 2, i > 6 ? S * 0.84 : S, 'monk');
    const yard = new Path(ringRoad(59.3, 6));
    for (let i = 0; i < 5; i++) this.walk(monk({ bowl: r() < 0.5, fan: r() < 0.2 }), yard, 80 - i * 4.2, 1.9, S, 'monk');

    // ---- visitors strolling
    const yard2 = new Path([...ringRoad(57.6, 6)].reverse());
    for (const d of [40, 118, 236, 332]) this.walk(lay({ bag: pick(['#d9534a', '#3f86a8', null]), camera: r() < 0.5 }), yard2, d, 2.1 + r() * 0.5, S * (0.94 + r() * 0.1), 'visitor');
    const axis = new Path([[-2.4, 57], [-2.4, 78], [0, 92], [5, 104], [13, 124], [40, 122.4], [66, 122]], false);
    for (const [d, o] of [[6, { offering: '#ffd34f' }], [13, { offering: '#ff8fb0' }], [60, { tray: '#ff8fb0' }], [100, { hat: true }]]) this.walk(lay(o), axis, d, 2.2 + r() * 0.4, S, 'visitor');

    // ---- villagers in longyi
    const street = new Path([[22, 124], [40, 123.4], [82, 123.4], [120, 124.2], [156, 123.4]], false);
    for (const [d, o] of [[12, { hat: true }], [50, { tray: '#ffd34f' }], [84, { hat: true, bag: '#d9534a' }], [128, {}], [180, { tray: '#6f9e5a' }], [220, { hat: true }]]) this.walk(lay(o), street, d, 2.1 + r() * 0.5, S, 'villager');
    const west = new Path([[-64, 0], [-79, 2], [-79, 28], [-88, 41]], false);
    this.walk(lay({ pack: '#c2703a', camera: true }), west, 18, 2.2, S, 'visitor');

    // ---- devotees offering flowers and kneeling before the entrances
    for (const [x, z, yaw] of [[-2.6, 56.4, Math.PI], [0, 57, Math.PI], [2.6, 56.4, Math.PI], [-4.4, 58.2, Math.PI], [56.6, -1.8, -Math.PI / 2], [56.8, 1.6, -Math.PI / 2]]) this.add({ parts: lay({ offering: null }), mode: 'kneel', x, z, yaw: yaw + (r() - 0.5) * 0.12, s: S, ph: r() * 9 });
    for (const [x, z, yaw] of [[5.6, 57.4, 3.3], [-6.6, 56.6, 2.9], [57.6, 5.2, -1.7]]) this.add({ parts: lay({ offering: pick(['#ffd34f', '#ff8fb0', '#fff3c8']) }), mode: 'offer', x, z, yaw, s: S, ph: r() * 9 });

    // ---- tourists with cameras, and people watching the balloons
    const at = [
      [-20, 67.5, 2.7, 'photo'], [34, 69, -2.8, 'photo'], [68.5, 24, -1.8, 'photo'], [FIELD.x - 15, FIELD.z + 15, 2.4, 'photo'], [LM.sanda.x + 17, LM.sanda.z - 26, 0.7, 'photo'],
      [30.6, 66.6, 2.0, 'look'], [32.6, 67.2, 1.8, 'look'], [66.5, -40, 2.4, 'look'], [FIELD.x - 4, FIELD.z + 20, 3.0, 'look'], [FIELD.x + 9, FIELD.z + 19, -2.8, 'look'], [HILL.x + 7, HILL.z + 6.5, 1.0, 'look'],
    ];
    for (const [x, z, yaw, m] of at) this.add({ parts: lay({ camera: m === 'photo', pack: pick(['#4a6f5a', '#c2703a', '#4a5f96']), long: r() < 0.5 }), mode: m, x, z, yaw, s: S, ph: r() * 9 });
    // ---- market sellers
    for (const [x, z, yaw] of [[-16, 66.2, 0], [-25, 66.2, 0], [16, 66.2, 0], [25, 66.2, 0], [66.2, -15, Math.PI / 2], [70, 113.2, 0], [89, 131.8, Math.PI]]) this.add({ parts: lay({ hat: r() < 0.6, flower: '#ff8fb0' }), mode: 'sell', x, z, yaw, s: S, ph: r() * 9 });
    this.people = this.actors.length + 7; // plus the seven riders on the carts

    // ---- carts
    const lane = new Path([...ringRoad(79.6)].reverse());
    this.carts = [
      this.cart({ parts: carriage('#8a5230', '#b8402f', '#f0b23a'), beast: 'horse', path: lane, d: lane.len - 136, speed: 5.2, gap: 4.7, R: 1.65, track: 1.75, s: 0.94 }),
      this.cart({ parts: carriage('#d9cdb8', '#2f6b5c', '#f0c65a'), beast: 'horse', path: lane, d: lane.len - 390, speed: 4.8, gap: 4.7, R: 1.65, track: 1.75, s: 0.94 }),
      this.cart({ parts: oxcart(), beast: 'ox', path: new Path([[12, 120.6], [40, 120], [82, 120], [84, 121], [120, 121], [150, 120.4], [154, 122.6], [150, 125.4], [120, 125.6], [82, 125], [40, 125], [14, 127], [10, 124]]), d: 60, speed: 2.1, gap: 5.6, R: 1.95, track: 1.75, s: 0.92 }),
    ];

    // ---- animals
    const clear = (cx, cz, R) => {
      for (let i = 0; i < 500; i++) {
        const x = cx + (r() - 0.5) * R, z = cz + (r() - 0.5) * R;
        if (Math.abs(x) > 150 || Math.abs(z) > 150 || riverDist(x, z) < 6 || isOcc(x, z) || isOcc(x + 2.5, z) || isOcc(x - 2.5, z) || isOcc(x, z + 2.5) || isOcc(x, z - 2.5)) continue;
        return [x, z];
      }
      return null;
    };
    for (const [k, c, cx, cz, R, s, v] of [
      ['cow', '#a8663c', 92, 84, 60, 0.9, 1.1], ['cow', '#8a5230', 100, 88, 60, 0.94, 1.1], ['cow', '#c08a58', -110, 120, 60, 0.9, 1.1], ['cow', '#5a3a2a', -118, 126, 60, 0.86, 1.1], ['cow', '#a8663c', -60, -50, 80, 0.9, 1.1],
      ['horse', '#6b4128', 60, -100, 70, 0.94, 1.8], ['horse', '#c9a77c', 136, 78, 60, 0.94, 1.8],
      ['goat', '#e6dccb', 40, 112, 44, 1, 1.5], ['goat', '#d9cdb8', 44, 112, 44, 0.9, 1.5], ['goat', '#7a5238', 48, 116, 44, 0.96, 1.5], ['goat', '#e6dccb', 136, 120, 50, 0.9, 1.5],
      ['dog', '#c98f52', 70, 112, 30, 0.95, 2.4], ['dog', '#e3d2b4', 110, 114, 30, 0.9, 2.4], ['dog', '#6b4a34', 0, 84, 40, 0.95, 2.4], ['dog', '#c98f52', -88, 60, 40, 0.9, 2.4],
    ]) {
      const p = clear(cx, cz, R) || clear(0, 0, 280);
      if (p) this.add({ parts: beast(k, c), mode: 'roam', beast: k, x: p[0], z: p[1], hx: p[0], hz: p[1], tx: p[0], tz: p[1], yaw: r() * 6, s, speed: v, wait: r() * 4, ph: r() * 9 });
    }
    this.flocks = [{ t: 10, dir: 0.95, next: 4, y: 116, T: 34, off: -14 }, { t: 22, dir: 4.2, next: 8, y: 66, T: 40, off: 96 }];
    for (let i = 0; i < 11; i++) this.add({ parts: birdParts(), mode: 'fly', f: 0, i, x: 0, z: 0, yaw: 0, s: 1.5, ph: r() * 6 });
    for (let i = 0; i < 9; i++) this.add({ parts: birdParts('#4a4a52', '#2e2e36'), mode: 'fly', f: 1, i, x: 0, z: 0, yaw: 0, s: 1.15, ph: r() * 6 });

    const total = this.actors.reduce((n, a) => n + a.parts.length, 0);
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'people and animals';
    let k = 0;
    const col = new THREE.Color();
    for (const a of this.actors) for (const p of a.parts) {
      mesh.setColorAt(k++, col.set(p.c));
      p.m = new THREE.Matrix4().compose(new V(...p.p), q.setFromEuler(e.set(p.rx || 0, 0, 0)), new V(...p.s));
    }
    scene.add(mesh);
    this.mesh = mesh;
    this.bones = Array.from({ length: 9 }, () => new M());
    this.flash = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 7), transparent: true }));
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
    return this.add({ parts, mode: 'walk', path, d, speed, x: o.x, z: o.z, yaw: o.yaw, s, role, ph: this.r() * 6 });
  }
  cart(a) {
    const o = a.path.at(a.d, {});
    return this.add({ ...a, mode: 'cart', x: o.x, z: o.z, yaw: o.yaw, roll: 0, hy: groundY(o.x, o.z), ph: this.r() * 6 });
  }

  update(dt, time, st) {
    const wantUmb = Math.max(st.rain, st.snow * 0.9) > 0.25 ? 1 : 0;
    this.umb += (wantUmb - this.umb) * Math.min(1, dt * 1.5);
    this.flash.visible = false;
    for (const f of this.flocks) {
      f.t += dt;
      if (f.t > f.T + f.next) (f.t = 0), (f.dir = this.r() * 6.28), (f.next = 4 + this.r() * 12);
    }
    let k = 0;
    const B = this.bones;
    for (const a of this.actors) {
      let hip = HIP, torso = 0, head = 0, look = 0, aL = 0, aR = 0, zL = 0.07, zR = -0.07, lL = 0, lR = 0, lift = 0;
      let umb = this.umb;
      const t = time + a.ph;
      if (a.mode === 'walk') {
        a.d += a.speed * dt;
        const o = a.path.at(a.d, this.o);
        a.x = o.x;
        a.z = o.z;
        a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 5);
        a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 9);
        a.step += (a.speed * dt) / (1.25 * a.s);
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
        const c = (t * 0.14) % 1;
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
      } else if (a.mode === 'offer') {
        // holds the flowers out, then lowers the head
        const b = Math.max(0, Math.sin(t * 0.5));
        aL = aR = -1.15 - b * 0.35;
        zL = 0.2;
        zR = -0.2;
        torso = 0.05 + b * 0.28;
        head = b * 0.3;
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
        if (Math.abs(c - 0.34) < 0.005) {
          this.flash.visible = true;
          this.flash.position.set(a.x + Math.sin(a.yaw) * 1.4, a.y + 2.9 * a.s, a.z + Math.cos(a.yaw) * 1.4);
        }
      } else if (a.mode === 'look') {
        const p = Math.sin(t * 0.4) > 0.2;
        a.pt = (a.pt || 0) + ((p ? 1 : 0) - (a.pt || 0)) * Math.min(1, dt * 3);
        aR = -2.3 * a.pt;
        look = Math.sin(t * 0.33) * 0.6;
        head = -0.42;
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
      else if (a.mode === 'fly') this.bird(a, this.flocks[a.f], t, B);
      else if (a.mode === 'cart') this.haul(a, dt, t, B);
      else {
        root.compose(new V(a.x, a.y + lift * a.s, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
        bone(B[1], root, 0, hip, 0, torso);
        bone(B[2], B[1], 0, TOR, 0, head, look);
        const arm = umb > 0.02 ? aR + (-1.1 - aR) * umb : aR; // a raised parasol keeps the right hand up
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, aL, 0, zL);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, arm, 0, zR);
        bone(B[5], root, -0.32, hip, 0, lL);
        bone(B[6], root, 0.32, hip, 0, lR);
        bone(B[7], B[1], 0.5, TOR + 0.2, 0.45, -torso);
      }
      for (const p of a.parts) {
        if (p.tag === 'umb') XF.makeScale(p.s[0] * umb, p.s[1] * umb, p.s[2] * umb).setPosition(p.p[0], p.p[1], p.p[2]).premultiply(B[p.b]);
        else XF.multiplyMatrices(B[p.b], p.m);
        this.mesh.setMatrixAt(k++, XF);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  legs(B, root, D, w, w2) {
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, fr = i < 2 ? 1 : -1;
      bone(B[3 + i], root, s * D[5], D[3], fr * D[4] * 0.72, (i === 0 || i === 3 ? w : w2) * 0.52);
    }
  }
  /** horse or ox in front, two-wheeled cart behind; both follow the path so the rig bends */
  haul(a, dt, t, B) {
    a.d += a.speed * dt;
    const h = a.path.at(a.d + a.gap, this.o);
    const hx = h.x, hz = h.z;
    a.hyaw = a.hyaw === undefined ? h.yaw : a.hyaw + angDiff(h.yaw, a.hyaw) * Math.min(1, dt * 3);
    const c = a.path.at(a.d, this.o);
    a.x = c.x;
    a.z = c.z;
    a.yaw = Math.atan2(hx - a.x, hz - a.z);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 7);
    a.hy += (groundY(hx, hz) - a.hy) * Math.min(1, dt * 7);
    a.roll += (a.speed * dt) / (a.R * a.s);
    a.step += dt * (a.beast === 'horse' ? a.speed * 0.3 : a.speed * 0.36);
    const w = Math.sin(a.step * Math.PI * 2), w2 = Math.sin(a.step * Math.PI * 2 + Math.PI * 0.94);
    const bob = Math.abs(Math.sin(a.step * Math.PI * 2)) * 0.07;
    const D = BEAST[a.beast];
    const S3 = new V(a.s, a.s, a.s);
    const H = new M().compose(new V(hx, a.hy + bob * a.s, hz), q.setFromEuler(e.set(0, a.hyaw, 0)), S3);
    const pitch = Math.atan2(a.hy - a.y, a.gap);
    B[0].compose(new V(a.x, a.y + Math.abs(Math.sin(t * 7)) * 0.03, a.z), q.setFromEuler(e.set(-pitch * 0.6 + Math.sin(a.step * 6.28) * 0.008, a.yaw, Math.sin(t * 3.1) * 0.008, 'YXZ')), S3);
    bone(B[1], H, 0, D[0], 0, Math.sin(a.step * 12.57) * 0.02);
    bone(B[2], B[1], 0, D[1], D[2], 0.1 + Math.sin(a.step * 12.57) * 0.07);
    this.legs(B, H, D, w, w2);
    bone(B[7], B[1], 0, 0.5, -D[4] - 0.2, -0.25 + Math.sin(t * 2) * 0.1, Math.sin(t * 2.7) * 0.2);
    bone(B[8], B[0], 0, a.R, 0, a.roll);
    // dust on dry ground, ruts in the snow
    a.acc = (a.acc || 0) + a.speed * dt;
    if (a.acc > 0.85) {
      a.acc = 0;
      const sx = Math.cos(a.yaw) * a.track * a.s, sz = -Math.sin(a.yaw) * a.track * a.s;
      for (const s of [-1, 1]) {
        this.fx.footprint(a.x + sx * s, a.z + sz * s, a.yaw, a.s, 'rut');
        this.fx.puff(a.x + sx * s - Math.sin(a.yaw) * 1.4, a.y + 0.3, a.z + sz * s - Math.cos(a.yaw) * 1.4, a.beast === 'horse' ? 1 : 0.6);
      }
      this.fx.footprint(hx + (this.r() - 0.5) * 0.9, hz + (this.r() - 0.5) * 0.9, a.hyaw, 0.8);
    }
    const n = Math.floor(a.step * 2);
    a.hoof = n !== a.lastHoof;
    a.lastHoof = n;
  }

  beast(a, dt, t, B) {
    const r = this.r;
    let move = 0;
    if (a.wait > 0) a.wait -= dt;
    else {
      const dx = a.tx - a.x, dz = a.tz - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) {
        a.wait = 2.5 + r() * 7;
        for (let i = 0; i < 10; i++) {
          const an = r() * 6.28, l = 4 + r() * 11;
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          if (Math.abs(x) > 154 || Math.abs(z) > 154 || riverDist(x, z) < 4) continue;
          // the whole way there must be clear
          let ok = true;
          for (let s = 0.12; s <= 1.2 && ok; s += 0.12) {
            const X = a.x + (x - a.x) * s, Z = a.z + (z - a.z) * s;
            if (isOcc(X, Z) === 1 || isSolid(X, Z) || Math.abs(terrainY(X, Z) - a.y) > 4) ok = false;
          }
          if (!ok) continue;
          a.tx = x;
          a.tz = z;
          break;
        }
      } else {
        move = 1;
        a.yaw += angDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 4);
        const s = Math.min(d, a.speed * dt);
        a.x += (dx / d) * s;
        a.z += (dz / d) * s;
      }
    }
    a.m = (a.m || 0) + (move - (a.m || 0)) * Math.min(1, dt * 6);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 8);
    const D = BEAST[a.beast], big = a.beast === 'cow' || a.beast === 'horse';
    a.step += dt * a.m * (big ? 0.8 : 1.7);
    const w = Math.sin(a.step * Math.PI * 2) * a.m, w2 = Math.sin(a.step * Math.PI * 2 + 2.9) * a.m;
    const n = Math.floor(a.step * 2);
    if (a.m > 0.5 && n !== a.lastStep) {
      a.lastStep = n;
      this.fx.footprint(a.x + Math.cos(a.yaw) * (n % 2 ? 0.2 : -0.2), a.z - Math.sin(a.yaw) * (n % 2 ? 0.2 : -0.2), a.yaw, big ? 0.9 : 0.6);
    }
    B[0].compose(new V(a.x, a.y + Math.abs(w) * 0.05, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, D[0], 0);
    const graze = a.beast === 'dog' ? Math.sin(t * 1.3) * 0.15 : Math.max(0, Math.sin(t * 0.35)) * (1 - a.m) * (a.beast === 'horse' ? 1.75 : 1.1);
    bone(B[2], B[1], 0, D[1], D[2], graze, Math.sin(t * 0.7) * 0.25 * (1 - a.m));
    this.legs(B, B[0], D, w, w2);
    bone(B[7], B[1], 0, big ? 0.45 : 0.22, -D[4], -0.2, Math.sin(t * (a.beast === 'dog' ? 9 : 2.2)) * (a.beast === 'dog' ? 0.6 : 0.3));
  }
  bird(a, f, t, B) {
    const p = (f.t / f.T) * 2 - 1;
    const row = Math.ceil(a.i / 2), side = a.i % 2 ? 1 : -1;
    const dx = Math.sin(f.dir), dz = Math.cos(f.dir);
    const along = p * 235 - row * 4.6, across = side * row * 3.6 + Math.sin(t * 0.8) * 0.8 + f.off;
    a.x = dx * along + dz * across;
    a.z = dz * along - dx * across;
    a.y = f.y + Math.sin(p * 2.4) * 5 + Math.sin(t * 0.9) * 1.2;
    const s = Math.abs(p) <= 1 ? a.s * Math.min(1, (1 - Math.abs(p)) * 9) : 0;
    B[0].compose(new V(a.x, a.y, a.z), q.setFromEuler(e.set(0, f.dir, 0)), new V(s, s, s));
    B[1].copy(B[0]);
    const fl = Math.sin(t * 8.5) * 0.62 * (0.55 + 0.45 * Math.sin(t * 0.8)) + 0.1;
    bone(B[3], B[0], -0.16, 0.08, 0, 0, 0, -fl);
    bone(B[4], B[0], 0.16, 0.08, 0, 0, 0, fl);
  }
}
