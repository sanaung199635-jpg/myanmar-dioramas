// Little voxel people, animals, carts and rowers. Each actor is a small skeleton whose bones
// carry coloured boxes; all boxes of all actors live in one InstancedMesh (one draw call).
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { G0, WALL, GARDEN, TEA, groundY, terrainY, isOcc, isSolid, sq } from './terrain.js';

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
/** square road around the palace at distance r */
export const square = (r, c = 6) => soften([[-r, r], [r, r], [r, -r], [-r, -r]], c);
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
    if (o.royal) {
      // court dress: gilt collar, cuffs and panel, tall spired crown
      add(1, [1.4, 0.2, 0.96], [0, 1.36, 0], '#e7b84d'), add(1, [0.34, 1.3, 0.1], [0, 0.68, 0.4], '#e7b84d'), add(1, [1.24, 0.2, 0.8], [0, 0.16, 0], '#ffd873');
      for (const s of [-1, 1]) add(1, [0.42, 0.14, 0.6], [s * 0.72, 1.5, 0], '#ffd873'), add(s < 0 ? 3 : 4, [0.38, 0.16, 0.44], [0, -0.62, 0], '#e7b84d');
      add(2, [0.96, 0.22, 0.94], [0, 0.94, 0], '#e7b84d'), add(2, [0.6, 0.26, 0.6], [0, 1.16, 0], '#b33a2b'), add(2, [0.36, 0.26, 0.36], [0, 1.4, 0], '#e7b84d'), add(2, [0.14, 0.4, 0.14], [0, 1.7, 0], '#ffd873');
    }
    if (o.spear) add(4, [0.1, 4.6, 0.1], [0.06, -0.7, 0.3], '#723d25'), add(4, [0.2, 0.6, 0.12], [0.06, 1.8, 0.3], '#ffd873');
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
  horse: [2.3, 0.55, 1.35, 1.9, 1.35, 0.34], cow: [1.75, 0.35, 1.35, 1.35, 1.25, 0.4], ox: [1.85, 0.3, 1.45, 1.4, 1.3, 0.4], dog: [0.92, 0.2, 0.46, 0.62, 0.7, 0.2], buffalo: [1.8, 0.1, 1.45, 1.35, 1.35, 0.46], peacock: [1.25, 0.2, 0.4, 0.9, 0.3, 0.16], elephant: [4.1, 0.7, 2.3, 3.1, 2.3, 0.85],
};
function beastParts(k, col, add) {
  const P_ = (b, s, p, c, rz) => add(b, s, p, c, 0, rz);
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
    } else if (k === 'elephant') {
      const skin = col, inner = '#c9a79b';
      add(1, [3.0, 3.0, 4.8], [0, 0, 0], skin), add(1, [2.5, 0.5, 4.0], [0, 1.65, -0.1], skin), add(1, [2.4, 0.5, 3.6], [0, -1.6, 0], skin), add(1, [2.6, 2.6, 0.6], [0, 0, -2.55], skin);
      add(2, [2.1, 2.2, 1.9], [0, 0.3, 0.2], skin), add(2, [1.6, 0.6, 1.3], [0, 1.6, 0.1], skin), add(2, [1.5, 1.5, 0.7], [0, 0.0, 1.3], skin);
      for (const s of [-1, 1]) {
        add(9, [0.24, 2.1, 1.6], [s * 1.35, 0.2, -0.3], skin), add(9, [0.12, 1.7, 1.2], [s * 1.5, 0.1, -0.3], inner);
        add(2, [0.22, 0.22, 1.6], [s * 0.66, -0.75, 1.9], '#f5ecd8'), add(2, [0.24, 0.24, 0.3], [s * 0.66, -0.75, 1.9], '#e7b84d');
        add(2, [0.1, 0.2, 0.24], [s * 1.06, 0.5, 0.8], '#1a1210');
      }
      add(8, [0.86, 1.5, 0.86], [0, -0.6, 0], skin), add(10, [0.68, 1.4, 0.68], [0, -0.6, 0], skin), add(11, [0.52, 1.2, 0.52], [0, -0.5, 0], skin);
      for (const b of [3, 4, 5, 6]) add(b, [1.05, 3.1, 1.15], [0, -1.5, 0], skin), add(b, [1.15, 0.4, 1.25], [0, -2.9, 0.02], '#e9dccb'), add(b, [1.14, 0.2, 1.24], [0, -2.1, 0], '#e7b84d');
      add(7, [0.2, 2.2, 0.2], [0, -0.9, 0], skin), add(7, [0.34, 0.5, 0.2], [0, -2.1, 0], '#4a3f3c');
      // royal trappings: head cloth, caparison, gilt howdah with a spired roof
      add(2, [1.7, 0.2, 1.4], [0, 1.95, 0.1], '#b33a2b'), add(2, [1.2, 1.3, 0.12], [0, 0.95, 1.2], '#b33a2b'), add(2, [0.8, 0.8, 0.14], [0, 0.95, 1.26], '#e7b84d'), add(2, [0.36, 0.36, 0.2], [0, 0.95, 1.3], '#2f7a6d');
      add(1, [3.16, 2.2, 3.2], [0, 0.7, -0.1], '#b33a2b'), add(1, [3.2, 0.24, 3.3], [0, -0.45, -0.1], '#e7b84d'), add(1, [3.22, 0.2, 3.26], [0, 0.9, -0.1], '#e7b84d'), add(1, [3.24, 0.9, 0.9], [0, 0.3, -0.1], '#2f7a6d'), add(1, [3.26, 0.5, 0.5], [0, 0.3, -0.1], '#ffd873');
      add(1, [2.5, 0.3, 2.8], [0, 2.05, -0.2], '#8b2523'), add(1, [2.2, 0.5, 2.4], [0, 2.4, -0.2], '#e7b84d'), add(1, [1.9, 0.3, 2.0], [0, 2.7, -0.2], '#b33a2b');
      for (const s of [-1, 1]) for (const z of [-1.2, 0.8]) add(1, [0.16, 2.2, 0.16], [s * 0.95, 3.7, z], '#e7b84d');
      add(1, [2.7, 0.2, 2.9], [0, 4.85, -0.2], '#e7b84d'), add(1, [2.2, 0.34, 2.4], [0, 5.1, -0.2], '#8b2523'), add(1, [1.7, 0.16, 1.9], [0, 5.34, -0.2], '#e7b84d'), add(1, [1.3, 0.34, 1.4], [0, 5.58, -0.2], '#8b2523'), add(1, [0.8, 0.2, 0.8], [0, 5.84, -0.2], '#e7b84d'), add(1, [0.3, 0.9, 0.3], [0, 6.4, -0.2], '#ffd873');
      // mahout on the neck
      add(1, [1.2, 0.5, 0.9], [0, 2.1, 1.75], '#e7b84d'), add(1, [0.95, 1.1, 0.6], [0, 2.85, 1.7], '#b33a2b'), add(1, [0.7, 0.66, 0.66], [0, 3.75, 1.72], '#b97c52'), add(1, [0.86, 0.26, 0.82], [0, 4.14, 1.7], '#f3e6cc');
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
/** the royal carriage: red and gilt body, carved panels, a tiered pyatthat roof, two horses' worth of brass */
function carriage(horse) {
  const [P, add] = bag(), R = '#b33a2b', D = '#8b2523', A = '#e7b84d', H = '#ffd873';
  beastParts('horse', horse, add)();
  add(1, [1.14, 0.3, 0.3], [0, 0.1, 1.2], R), add(1, [1.12, 0.2, 0.4], [0, 0.62, 0], A), add(1, [1.12, 0.7, 1.3], [0, 0.3, -0.3], R), add(1, [1.14, 0.12, 1.4], [0, -0.02, -0.3], A);
  add(2, [0.56, 0.12, 0.2], [0, 1.2, 0.9], A), add(2, [0.2, 0.7, 0.2], [0, 2.1, 0.2], '#d8352e'), add(2, [0.28, 0.16, 0.28], [0, 1.82, 0.2], H);
  wheels(add, 1.65, 1.75, '#7b3a22', A);
  const y = 1.95;
  add(0, [2.7, 0.22, 4.3], [0, y, -0.2], D), add(0, [2.8, 0.16, 4.4], [0, y - 0.16, -0.2], A), add(0, [2.74, 0.6, 0.16], [0, y + 0.34, 1.95], R), add(0, [2.78, 0.12, 0.2], [0, y + 0.68, 1.95], H);
  for (const s of [-1, 1]) {
    add(0, [0.16, 1.1, 2.9], [s * 1.3, y + 0.66, -0.85], R), add(0, [0.2, 0.14, 3.0], [s * 1.31, y + 1.24, -0.85], H), add(0, [0.2, 0.14, 3.0], [s * 1.31, y + 0.18, -0.85], A);
    for (let i = 0; i < 3; i++) add(0, [0.2, 0.5, 0.5], [s * 1.31, y + 0.7, -1.8 + i * 0.95], A), add(0, [0.22, 0.24, 0.24], [s * 1.31, y + 0.7, -1.8 + i * 0.95], D);
    add(0, [0.16, 0.18, 5.4], [s * 0.82, y + 0.12, 3.9], '#723d25'); // shafts
    for (const z of [-2.2, 0.5]) add(0, [0.18, 3.0, 0.18], [s * 1.24, y + 1.6, z], A);
    for (let i = 0; i < 6; i++) add(0, [0.1, 0.34, 0.2], [s * 1.6, y + 2.96, -2.3 + i * 0.6], i % 2 ? H : R);
    add(0, [0.3, 0.5, 0.3], [s * 1.25, y + 1.0, 2.0], A), add(0, [0.22, 0.3, 0.22], [s * 1.25, y + 1.36, 2.0], '#ffe2a0'); // carriage lamps
  }
  add(0, [2.5, 0.4, 0.8], [0, y + 0.3, -1.5], D);
  // roof: three gilt-edged tiers and a finial
  add(0, [3.3, 0.16, 3.8], [0, y + 3.14, -0.85], A), add(0, [2.9, 0.26, 3.4], [0, y + 3.34, -0.85], D), add(0, [2.4, 0.14, 2.8], [0, y + 3.54, -0.85], A), add(0, [2.0, 0.26, 2.3], [0, y + 3.74, -0.85], D), add(0, [1.5, 0.14, 1.7], [0, y + 3.94, -0.85], A), add(0, [1.1, 0.26, 1.2], [0, y + 4.14, -0.85], D), add(0, [0.6, 0.2, 0.6], [0, y + 4.36, -0.85], H), add(0, [0.22, 0.7, 0.22], [0, y + 4.8, -0.85], H);
  rider(add, 0, y + 0.55, 1.25, R, A, false), add(0, [0.86, 0.3, 0.86], [0, y + 2.85, 1.25], H);
  rider(add, -0.6, y + 0.5, -1.3, A, D, false, '#d7a174'), rider(add, 0.6, y + 0.5, -1.3, '#f3e6cc', '#2f7a6d', false, '#d7a174');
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
const SKIN = ['#b97c52', '#c98f63', '#a86c46', '#d7a174', '#b5784c'];
const HAIR = ['#1d1715', '#2a1f1b', '#17120f'];
const TOPS = ['#f3e6cc', '#f7b7c4', '#8fc2b4', '#e9c15a', '#b9a0d8', '#f0f0ea', '#d9705a', '#7fb0d8'];
const LOW = ['#2f7a6d', '#8b2523', '#4a4f9a', '#7a3f6e', '#b0622c', '#3f6f3a', '#a8324a', '#274a6b'];
const UMB = ['#d8433a', '#f0b63c', '#e88aa8', '#3f9a8a', '#f3e6cc', '#8a5bb0', '#e9782e'];
const FLOWER = ['#fff3c8', '#f08fae', '#f2c230', '#ff6f5a'];
const XF = new M();

export class Crowd {
  constructor(scene, fx, boats) {
    this.fx = fx;
    this.actors = [];
    this.umb = 0;
    this.r = rng(1885);
    const r = this.r, pick = (a) => a[Math.floor(r() * a.length)];
    const folk = (o = {}) => humanParts({ skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), lower: pick(LOW), trim: '#e7c46a', parasol: pick(UMB), ...o });
    const lady = (o = {}) => folk({ long: true, flower: pick(FLOWER), ...o });
    const staff = (o = {}) => folk({ top: '#b33a2b', lower: '#8b2523', trim: '#e7b84d', royal: true, parasol: '#b33a2b', ...o });
    const monk = (o = {}) => humanParts({ kind: 'monk', skin: pick(SKIN), robe: '#8c2f24', robe2: '#a53a2a', ...o });
    const path = (pts, rad = 5, closed = true) => new Path(soften(pts, rad, closed), closed);

    // ---- roads. The two cart loops lie one inside the other and never cross.
    const L = 5.6;
    this.roadA = path([[-2.6, 128.2], [-2.6, 52], [9, 52], [9, 66.2], [66.2, 66.2], [66.2, -2.6], [128.2, -2.6], [128.2, 128.2]], 5.6);
    this.roadB = path([[2.6, 123.4], [123.4, 123.4], [123.4, 2.6], [71.4, 2.6], [71.4, 71.4], [2.6, 71.4]], 5.6);
    // people keep to the footways of the bridges
    const sw = path([[-L, 118], [-118, 118], [-118, L], [-74, L], [-74, 74], [-L, 74]], 4);
    const ws = path([[-L, 118], [-L, 74], [-74, 74], [-74, L], [-118, L], [-118, 118]], 4);
    const nw = path([[-L, -118], [-L, -70], [-70, -70], [-70, -L], [-118, -L], [-118, -118]], 4);
    const ne = path([[L, -118], [118, -118], [118, -L], [70, -L], [70, -70], [L, -70]], 4);
    const bankE = path([[14, 118], [117.6, 118], [117.6, 14]], 4, false);
    const court = path([[-L, 117], [-L, 57]], 3, false);
    const gardenWalk = path([[48, 30.5], [48, 39], [39, 46], [48, 53.5], [48, 61.5]], 3, false);
    const bellWalk = path([[-48, 33], [-60.5, 33], [-60.5, 59], [-35.8, 59], [-35.8, 33]], 3);
    const market = path([[16, 131.6], [46, 131.6]], 2, false);

    // ---- monks file along the bank, over the western bridge and back through the city
    for (let i = 0; i < 9; i++) this.walk(monk({ bowl: true, fan: i === 0 }), sw, 46 - i * 3.1, 1.5, i > 6 ? 0.74 : 0.92, 'monk');
    for (let i = 0; i < 2; i++) this.walk(monk({ bowl: false }), nw, 60 - i * 3, 1.4, 0.92, 'monk');
    // ---- ladies with paper parasols, visitors, porters
    for (const [p, d, n, gap] of [[ws, 6, 2, 2.6], [ws, 190, 2, 2.6], [ne, 30, 2, 2.6], [nw, 170, 2, 2.6], [bankE, 18, 2, 2.6], [court, 14, 1, 0]]) {
      for (let i = 0; i < n; i++) this.walk(lady(), p, d + i * gap, 1.35, 0.88 + r() * 0.06, 'lady');
    }
    for (const [p, d, o] of [[court, 46, { bag: '#b33a2b' }], [bankE, 70, { goods: '#c98a3a' }], [ne, 160, { hat: true, goods: '#7bb04a' }], [nw, 20, {}], [gardenWalk, 4, {}], [bellWalk, 12, { bag: '#2f7a6d' }], [bankE, 130, {}]]) this.walk(folk(o), p, d, 1.3 + r() * 0.3, 0.9 + r() * 0.1, 'visitor');
    for (const d of [6, 40]) this.walk(lady({ tray: '#f2a02e' }), market, d, 1.1, 0.9, 'porter');

    // ---- the court
    for (const s of [-1, 1]) {
      for (const x of [14, 20, 26]) this.add({ parts: staff(), mode: 'court', x: s * x, z: 39.2, yaw: 0, s: 0.95, ph: r() * 6 });
      this.add({ parts: staff({ spear: true, top: '#8b2523' }), mode: 'guard', x: s * 8.6, z: 75, yaw: (-s * Math.PI) / 2, s: 1, ph: r() * 6 });
      this.add({ parts: staff({ spear: true, top: '#8b2523' }), mode: 'guard', x: s * 7.4, z: 47.6, yaw: 0, s: 1, ph: r() * 6 });
      this.add({ parts: staff({ spear: true, top: '#8b2523' }), mode: 'guard', x: s * 31, z: WALL + 0.4, y: G0 + 14, yaw: 0, s: 0.95, ph: r() * 6 });
    }
    for (let i = 0; i < 4; i++) this.add({ parts: lady({ top: '#f3e6cc', lower: ['#b33a2b', '#2f7a6d', '#c8892c', '#7a3f6e'][i], trim: '#ffd873', royal: true }), mode: 'dance', x: 14.2 + (i % 2) * 5.2, z: 45.6 + (i >> 1) * 4.4, yaw: -0.5, s: 0.92, ph: i * 0.02, i });
    for (const s of [-1, 1]) this.add({ parts: folk({ offering: '#fff3c8' }), mode: 'kneel', x: s * 3.4, z: 21, yaw: Math.PI, s: 0.92, ph: s * 3 });
    this.add({ parts: monk(), mode: 'look', x: -GARDEN.x + 12.5, z: 46, yaw: -1.57, s: 0.92, ph: 2 });

    // ---- market and tea house
    for (const [x, z, yaw] of [[-12.2, 135, 1.57], [-12.2, 143, 1.57], [12.2, 135, -1.57], [12.2, 143, -1.57], [143, 12.2, Math.PI]]) this.add({ parts: r() < 0.6 ? lady({ hat: r() < 0.5 }) : folk({ hat: true }), mode: 'sell', x, z, yaw, s: 0.9, ph: r() * 9 });
    for (const [x, z, yaw] of [[-6.2, 136, -1.57], [6.3, 142.4, 1.57], [TEA[0] - 7.5, 132.4, 0.5], [TEA[0] - 5.4, 132.8, -0.7]]) this.add({ parts: r() < 0.5 ? lady() : folk({ bag: '#b9733a' }), mode: 'chat', x, z, yaw, s: 0.92, ph: r() * 9 });

    // ---- townspeople who stroll on the bank and gather by the bridge for the festival
    this.guests = [];
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1, k = i >> 1, g = { x: s * (23 + k * 2.7), z: 116.3 }, h = { x: s * (34 + k * 13 + r() * 4), z: 116.3 };
      this.guests.push(this.add({ parts: k % 2 ? lady({ offering: '#ffd27a' }) : folk(), mode: 'guest', g, h, x: h.x, z: h.z, yaw: Math.PI, s: 0.9 + r() * 0.08, ph: r() * 9, speed: 1.6 }));
    }

    // ---- wheels and hooves
    this.carts = [];
    const cart = (o) => this.carts.push(this.cart(o));
    cart({ parts: carriage('#efe9df'), kind: 'royal', beast: 'horse', path: this.roadA, d: 9, gap: 5.9, speed: 3.9, R: 1.65, track: 1.75, s: 0.86 });
    cart({ parts: oxcart(), kind: 'ox', beast: 'ox', path: this.roadB, d: 62, gap: 6.6, speed: 2.1, R: 1.95, track: 1.75, s: 0.82 });
    cart({ parts: carriage('#7a4a2c'), kind: 'royal', beast: 'horse', path: this.roadA, d: 330, gap: 5.9, speed: 3.9, R: 1.65, track: 1.75, s: 0.86 });
    cart({ parts: oxcart(), kind: 'ox', beast: 'ox', path: this.roadB, d: 290, gap: 6.6, speed: 2.1, R: 1.95, track: 1.75, s: 0.82 });
    cart({ parts: carriage('#efe9df'), kind: 'parked', beast: 'horse', path: new Path([[17.6, 64], [17.6, 50]], false), d: 1.4, gap: 5.9, speed: 0, R: 1.65, track: 1.75, s: 0.86 });

    // ---- the royal elephant waits by the western road until it is called
    this.elephant = this.add({ parts: beast('elephant', '#e6ddd6'), mode: 'elephant', path: path([[-66.6, 20], [-66.6, 66], [-11.5, 66], [-11.5, 51], [-18, 51], [-18, 69.4], [-69.6, 69.4], [-69.6, 20]], 3.2), d: 14, x: -66.6, z: 30, yaw: 0, s: 1.02, speed: 0, trunk: 0, call: 0, ph: 0, m: 0 });

    // ---- other animals
    const clear = (cx, cz, R) => {
      for (let t = 0; t < 500; t++) {
        const x = cx + (r() - 0.5) * R, z = cz + (r() - 0.5) * R;
        if (isOcc(x, z) || isSolid(x, z) || Math.abs(terrainY(x, z) - terrainY(cx, cz)) > 5 || (sq(x, z) > 80 && sq(x, z) < 131)) continue;
        return [x, z];
      }
      return null;
    };
    for (const [k, c, cx, cz, R, s, v] of [
      ['peacock', '#1f6f8f', GARDEN.x - 6, GARDEN.z + 6, 6, 1, 0.9], ['peacock', '#1f6f8f', GARDEN.x + 5, GARDEN.z + 7, 6, 0.92, 0.9], ['peacock', '#1f6f8f', -56, -2, 12, 0.96, 0.9],
      ['horse', '#6b4128', -137, 70, 18, 0.92, 1.6], ['horse', '#c9a77c', 137, -70, 18, 0.92, 1.6], ['horse', '#efe9df', 60, -30, 14, 0.9, 1.4],
      ['buffalo', '#6a605a', -138, 124, 22, 1, 0.9], ['buffalo', '#5c534f', -132, 130, 22, 0.94, 0.9], ['buffalo', '#776b63', 100, -137, 22, 1, 0.9], ['buffalo', '#6a605a', 92, -140, 22, 0.8, 1],
      ['cow', '#a8663c', 134, 92, 18, 0.88, 1], ['cow', '#8a5230', -60, 138, 22, 0.88, 1],
      ['dog', '#c98f52', 24, 134, 14, 0.95, 2.2], ['dog', '#e3d2b4', 134, 24, 14, 0.9, 2.2], ['dog', '#6b4a34', -100, 136, 24, 0.95, 2.2],
    ]) {
      const p = k === 'peacock' && cx > 0 ? [cx, cz] : clear(cx, cz, R) || clear(cx, cz, R * 2.4);
      if (p) this.add({ parts: beast(k, c), mode: 'roam', beast: k, x: p[0], z: p[1], hx: p[0], hz: p[1], tx: p[0], tz: p[1], yaw: r() * 6, s, speed: v, wait: r() * 4, ph: r() * 9, range: k === 'peacock' ? 3.4 : 11 });
    }
    this.flocks = [{ t: 8, dir: 0.95, next: 4, y: 112, T: 38, off: -10 }, { t: 22, dir: 4.2, next: 8, y: 74, T: 44, off: 92 }];
    for (let i = 0; i < 11; i++) this.add({ parts: birdParts(), mode: 'fly', f: 0, i, x: 0, z: 0, yaw: 0, s: 1.5, ph: r() * 6 });
    for (let i = 0; i < 9; i++) this.add({ parts: birdParts('#4a4a52', '#2e2e36'), mode: 'fly', f: 1, i, x: 0, z: 0, yaw: 0, s: 1.15, ph: r() * 6 });

    // ---- rowers, fixed to their boats
    for (const b of boats) {
      for (let i = 0; i < b.crew; i++) {
        const parts = b.royal ? staff() : folk({ hat: true });
        for (const s of [8, 9]) parts.push({ b: s, s: [0.12, 0.12, 4.4], p: [0, 0, 1.1], c: '#8d5a34' }, { b: s, s: [0.1, 0.5, 1.2], p: [0, 0, 3.5], c: b.royal ? '#e7b84d' : '#a9764a' });
        this.add({ parts, mode: 'row', boat: b, bx: b.royal ? (i % 2 ? 1 : -1) * 1.1 : 0, bz: b.royal ? (i < 2 ? 5.6 : -6.6) : -3.6, by: 1.1, x: b.x, z: b.z, yaw: 0, s: b.royal ? 0.74 : 0.84, ph: 0 });
      }
      if (b.royal) this.add({ parts: staff({ top: '#e7b84d' }), mode: 'sit', boat: b, bx: 0, bz: -2.6, by: 1.7, x: b.x, z: b.z, yaw: 0, s: 0.74, ph: 0 });
    }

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
    this.o = {};
    this.gates = [];
    this.people = this.actors.filter((a) => !['roam', 'fly', 'cart', 'elephant'].includes(a.mode)).length;
  }
  add(a) {
    a.y = a.y ?? (a.mode === 'fly' ? 100 : groundY(a.x, a.z));
    a.step = 0;
    this.actors.push(a);
    return a;
  }
  walk(parts, path, d, speed, s, role) {
    const o = path.at(d, {});
    return this.add({ parts, mode: 'walk', path, d, speed, v: speed, off: 0, x: o.x, z: o.z, yaw: o.yaw, s, role, ph: this.r() * 6 });
  }
  cart(a) {
    const o = a.path.at(a.d, {});
    return this.add({ ...a, mode: 'cart', v: a.speed, x: o.x, z: o.z, yaw: o.yaw, roll: 0, hy: groundY(o.x, o.z), ph: this.r() * 6 });
  }
  /** a closed gate right ahead? Waiting traffic asks the guards to open it. */
  shut(x, z, dx, dz, reach) {
    for (const g of this.gates) {
      if (g.open > 0.8 || Math.abs(x - g.x) + Math.abs(z - g.z) > reach + 12) continue;
      const along = (g.x - x) * dx + (g.z - z) * dz, across = Math.abs((g.x - x) * dz - (g.z - z) * dx);
      if (along > 1 && along < reach && across < g.w) return (g.asked = (g.asked || 0) + 1), true;
    }
    return false;
  }
  /** is anybody standing in the doorway? */
  inGate(g) {
    const hit = (x, z, r) => Math.abs(x - g.x) < r && Math.abs(z - g.z) < r;
    return this.carts.some((c) => hit(c.x, c.z, 10) || hit(c.hx ?? c.x, c.hz ?? c.z, 10)) || this.walkers.some((w) => hit(w.x, w.z, 7));
  }

  pace(a, dt) {
    // look ahead: wheels have right of way, friends keep their distance, strangers step aside
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    let v = a.speed, side = 0;
    for (const c of [...this.carts, this.elephant]) {
      if (c.kind === 'parked' || (c === this.elephant && c.v < 0.05)) continue;
      const cx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
      for (let t = 0; t <= 2.4; t += 0.8) {
        const X = (c.hx ?? c.x) * 0.5 + c.x * 0.5 + cx * c.v * t, Z = (c.hz ?? c.z) * 0.5 + c.z * 0.5 + cz * c.v * t;
        const now = Math.hypot(X - a.x, Z - a.z), next = Math.hypot(X - a.x - fx * 1.8, Z - a.z - fz * 1.8);
        if (next < 5 && next < now - 0.5) v = 0;
      }
    }
    for (const b of this.walkers) {
      if (b === a) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > 5) continue;
      const ahead = dx * fx + dz * fz;
      if (ahead < 0) continue;
      const facing = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
      if (facing < -0.3) side = 0.75;
      else if (facing > 0.5 && d < 2.3 && Math.abs(dx * fz - dz * fx) < 0.9) v = Math.min(v, b.v * 0.7);
    }
    if (this.shut(a.x, a.z, fx, fz, 8)) v = 0;
    a.v += (v - a.v) * Math.min(1, dt * 4);
    a.off += (side - a.off) * Math.min(1, dt * 1.6);
  }

  /** st: weather plus { fest, night } */
  update(dt, time, st) {
    const wantUmb = Math.max(st.rain, st.snow * 0.9) > 0.25 ? 1 : 0;
    this.umb += (wantUmb - this.umb) * Math.min(1, dt * 1.5);
    for (const f of this.flocks) {
      f.t += dt;
      if (f.t > f.T + f.next) (f.t = 0), (f.dir = this.r() * 6.28), (f.next = 4 + this.r() * 12);
    }
    const hurry = 1 + st.rain * 0.35;
    let k = 0;
    const B = this.bones;
    for (const a of this.actors) {
      let hip = HIP, torso = 0, head = 0, look = 0, aL = 0, aR = 0, zL = 0.07, zR = -0.07, lL = 0, lR = 0, lift = 0, yaw = a.yaw;
      let umb = this.umb;
      const t = time + a.ph;
      if (a.mode === 'walk' || a.mode === 'guest') {
        let moving = 0;
        if (a.mode === 'walk') {
          this.pace(a, dt);
          const go = a.v * hurry;
          a.d += go * dt;
          const o = a.path.at(a.d, this.o);
          a.x = o.x - Math.cos(o.yaw) * a.off;
          a.z = o.z + Math.sin(o.yaw) * a.off;
          a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 5);
          moving = go;
        } else {
          const to = st.fest > 0.4 ? a.g : a.h, dx = to.x - a.x;
          if (Math.abs(dx) > 0.15) (a.x += Math.sign(dx) * Math.min(Math.abs(dx), a.speed * dt)), (moving = a.speed);
          const want = moving ? Math.sign(dx) * 1.57 : Math.PI + Math.sin(t * 0.13) * 0.4;
          a.yaw += angDiff(want, a.yaw) * Math.min(1, dt * 3);
          if (!moving && st.fest > 0.4) aL = aR = -1.2 - Math.max(0, Math.sin(t * 1.6)) * 0.9, head = -0.2;
        }
        yaw = a.yaw;
        a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 9);
        a.step += (moving * dt) / (1.25 * a.s);
        a.go = (a.go || 0) + ((moving > 0.15 ? 1 : 0) - (a.go || 0)) * Math.min(1, dt * 7);
        const w = Math.sin(a.step * Math.PI) * a.go;
        lL = w * 0.62;
        lR = -w * 0.62;
        aL += -w * 0.5;
        aR += w * 0.5;
        lift = Math.abs(Math.cos(a.step * Math.PI)) * 0.09 * a.go;
        torso = 0.05 * a.go;
        look = Math.sin(t * 0.5) * 0.25;
        const n = Math.floor(a.step);
        if (n !== a.lastStep && a.go > 0.5) {
          a.lastStep = n;
          const s = n % 2 ? 0.3 : -0.3;
          this.fx.footprint(a.x + Math.cos(a.yaw) * s, a.z - Math.sin(a.yaw) * s, a.yaw, a.s);
        }
        if (a.role === 'monk') aL = aR = -0.95 + w * 0.06; // hands folded around the bowl
        if (a.role === 'porter') aR = -2.7;
        if (a.role === 'lady') umb = st.night > 0.6 ? this.umb : 1; // paper parasols all day long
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
      } else if (a.mode === 'court') {
        // hands together; a slow bow now and then
        const b = Math.max(0, Math.sin(t * 0.35) - 0.8) * 5;
        aL = aR = -1.15 - b * 0.5;
        zL = 0.3;
        zR = -0.3;
        torso = b * 0.5;
        head = b * 0.3;
      } else if (a.mode === 'guard') {
        aR = -0.75;
        look = Math.sin(t * 0.21) * 0.5;
        lift = Math.sin(t * 1.3) * 0.01;
        umb = 0;
      } else if (a.mode === 'dance') {
        // the bent wrists and slow turns of Burmese court dance
        const p = t * (0.9 + st.fest * 0.8), c = Math.sin(p), s = Math.sin(p * 0.5 + a.i);
        yaw = a.yaw + s * 0.9 * (0.4 + st.fest * 0.6);
        aL = -1.5 - c * 0.75;
        aR = -1.5 + c * 0.75;
        zL = 0.5 + s * 0.35;
        zR = -0.5 + s * 0.35;
        hip = HIP - 0.16 - Math.abs(c) * 0.14;
        lL = 0.18 + c * 0.2;
        lR = -0.18 - c * 0.2;
        torso = 0.08 + s * 0.06;
        head = Math.sin(p * 2) * 0.1;
        look = c * 0.4;
        umb = 0;
      } else if (a.mode === 'look') {
        const p = Math.sin(t * 0.4) > 0.2;
        a.pt = (a.pt || 0) + ((p ? 1 : 0) - (a.pt || 0)) * Math.min(1, dt * 3);
        aR = -2.1 * a.pt;
        look = Math.sin(t * 0.33) * 0.6;
        head = -0.3;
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
      }

      const root = B[0];
      if (a.mode === 'roam') this.beast(a, dt, t, B);
      else if (a.mode === 'fly') this.bird(a, this.flocks[a.f], t, B);
      else if (a.mode === 'cart') this.haul(a, dt, t, B);
      else if (a.mode === 'elephant') this.tusker(a, dt, t, B, st);
      else if (a.mode === 'row' || a.mode === 'sit') {
        // the stroke: lean forward, dip, pull, lift
        const b = a.boat, p = b.stroke * Math.PI * 2, pull = Math.sin(p), dip = Math.cos(p), S1 = a.s;
        tmp.makeTranslation(a.bx, a.by, a.bz);
        root.copy(b.mesh.matrix).multiply(tmp).scale(new V(S1, S1, S1));
        a.x = b.x;
        a.y = b.y;
        a.z = b.z;
        const row = a.mode === 'row';
        bone(B[1], root, 0, 0.3, 0, row ? -pull * 0.34 : 0);
        bone(B[2], B[1], 0, TOR, 0, row ? pull * 0.2 : 0, row ? 0 : Math.sin(t * 0.4) * 0.6);
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, row ? -1.15 + pull * 0.45 : -0.6, 0, 0.1);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, row ? -1.15 + pull * 0.45 : -0.6, 0, -0.1);
        bone(B[5], root, -0.32, 0.3, 0, -1.45), bone(B[6], root, 0.32, 0.3, 0, -1.45);
        bone(B[7], B[1], 0.5, TOR + 0.2, 0.45);
        umb = row ? 0 : this.umb;
        // oars turn about the gunwale
        const sides = a.boat.royal ? [a.bx < 0 ? -1 : 1] : [-1, 1], w = a.boat.royal ? 1.3 : 1.45;
        for (const i of [0, 1]) {
          const s = sides[i];
          if (!s || !row) B[8 + i].makeScale(0, 0, 0);
          else bone(B[8 + i], root, s * w, 1.0, 0.8, 0.34 + dip * 0.2, s * (1.57 - pull * 0.5));
        }
      } else {
        root.compose(new V(a.x, a.y + lift * a.s, a.z), q.setFromEuler(e.set(0, yaw, 0)), new V(a.s, a.s, a.s));
        bone(B[1], root, 0, hip, 0, torso);
        bone(B[2], B[1], 0, TOR, 0, head, look);
        const arm = umb > 0.02 ? aR + (-1.1 - aR) * umb : aR; // a raised parasol keeps the right hand up
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, aL, 0, zL);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, arm, 0, zR);
        bone(B[5], root, -0.32, hip, 0, lL);
        bone(B[6], root, 0.32, hip, 0, lR);
        bone(B[7], B[1], 0.5, TOR + 0.2, 0.45, -torso + 0.08);
      }
      for (const p of a.parts) {
        if (p.tag === 'umb') XF.makeScale(p.s[0] * umb, p.s[1] * umb, p.s[2] * umb).setPosition(p.p[0], p.p[1], p.p[2]).premultiply(B[p.b]);
        else XF.multiplyMatrices(B[p.b], p.m);
        this.mesh.setMatrixAt(k++, XF);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  legs(B, root, D, w, w2, amp = 0.52) {
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, fr = i < 2 ? 1 : -1;
      bone(B[3 + i], root, s * D[5], D[3], fr * D[4] * 0.72, (i === 0 || i === 3 ? w : w2) * amp);
    }
  }
  /** horse or ox in front, two-wheeled cart behind; both follow the path so the rig bends */
  haul(a, dt, t, B) {
    // give way to the cart ahead, to closed gates and to anyone already on the road
    let v = a.speed;
    const fx = Math.sin(a.hyaw ?? a.yaw), fz = Math.cos(a.hyaw ?? a.yaw), px = a.hx ?? a.x, pz = a.hz ?? a.z;
    if (a.film) {
      const d = a.film();
      v = dt ? Math.max(0, Math.min(9, (d - a.d) / dt)) : 0;
      a.d = d - v * dt;
      a.v = v;
    } else if (a.speed) {
      for (const c of this.carts) if (c !== a && c.path === a.path) {
        const g = (((c.d - a.d) % a.path.len) + a.path.len) % a.path.len;
        if (g < 24) v = Math.min(v, Math.max(0, (g - 15) * 0.5));
      }
      for (const w of [...this.walkers, this.elephant]) {
        const dx = w.x - px, dz = w.z - pz, al = dx * fx + dz * fz;
        if (al > 0 && al < 5.5 && Math.abs(dx * fz - dz * fx) < (w === this.elephant ? 3.6 : 1.5)) v = 0;
      }
      if (this.shut(px, pz, fx, fz, 12)) v = 0;
      a.v += (v - a.v) * Math.min(1, dt * 2.2);
      if (a.v < 0.02) a.v = 0;
    }
    v = a.v;
    a.d += v * dt;
    const h = a.path.at(a.d + a.gap, this.o);
    const hx = h.x, hz = h.z;
    a.hyaw = a.hyaw === undefined ? h.yaw : a.hyaw + angDiff(h.yaw, a.hyaw) * Math.min(1, dt * 3);
    const c = a.path.at(a.d, this.o);
    a.x = c.x;
    a.z = c.z;
    a.hx = hx;
    a.hz = hz;
    a.yaw = Math.atan2(hx - a.x, hz - a.z);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 7);
    a.hy += (groundY(hx, hz) - a.hy) * Math.min(1, dt * 7);
    a.roll += (v * dt) / (a.R * a.s);
    a.step += dt * (a.beast === 'horse' ? v * 0.3 : v * 0.36);
    const go = (a.go = (a.go || 0) + ((v > 0.2 ? 1 : 0) - (a.go || 0)) * Math.min(1, dt * 5));
    const w = Math.sin(a.step * Math.PI * 2) * go, w2 = Math.sin(a.step * Math.PI * 2 + Math.PI * 0.94) * go;
    const bob = Math.abs(Math.sin(a.step * Math.PI * 2)) * 0.07 * go;
    const D = BEAST[a.beast];
    const S3 = new V(a.s, a.s, a.s);
    const H = new M().compose(new V(hx, a.hy + bob * a.s, hz), q.setFromEuler(e.set(0, a.hyaw, 0)), S3);
    const pitch = Math.atan2(a.hy - a.y, a.gap);
    B[0].compose(new V(a.x, a.y + Math.abs(Math.sin(t * 7)) * 0.03 * go, a.z), q.setFromEuler(e.set(-pitch * 0.6 + Math.sin(a.step * 6.28) * 0.008, a.yaw, Math.sin(t * 3.1) * 0.008 * go, 'YXZ')), S3);
    bone(B[1], H, 0, D[0], 0, Math.sin(a.step * 12.57) * 0.02 * go);
    bone(B[2], B[1], 0, D[1], D[2], 0.1 + Math.sin(a.step * 12.57) * 0.07 * go + Math.sin(t * 0.6) * 0.12 * (1 - go), Math.sin(t * 0.4) * 0.2 * (1 - go));
    this.legs(B, H, D, w, w2);
    bone(B[7], B[1], 0, 0.5, -D[4] - 0.2, -0.25 + Math.sin(t * 2) * 0.1, Math.sin(t * 2.7) * 0.2);
    bone(B[8], B[0], 0, a.R, 0, a.roll);
    // dust on dry ground, ruts in the snow
    a.acc = (a.acc || 0) + v * dt;
    if (a.acc > 0.85) {
      a.acc = 0;
      const sx = Math.cos(a.yaw) * a.track * a.s, sz = -Math.sin(a.yaw) * a.track * a.s, r = sq(a.x, a.z);
      for (const s of [-1, 1]) {
        this.fx.footprint(a.x + sx * s, a.z + sz * s, a.yaw, a.s, 'rut');
        if (r > 119 || (r > 64 && r < 76)) this.fx.puff(a.x + sx * s - Math.sin(a.yaw) * 1.4, a.y + 0.3, a.z + sz * s - Math.cos(a.yaw) * 1.4, a.beast === 'horse' ? 1 : 0.6);
      }
      this.fx.footprint(hx + (this.r() - 0.5) * 0.9, hz + (this.r() - 0.5) * 0.9, a.hyaw, 0.8);
    }
    const n = Math.floor(a.step * 2);
    a.hoof = n !== a.lastHoof && go > 0.3;
    a.lastHoof = n;
  }

  /** the white elephant: slow sway, swinging trunk, flapping ears */
  tusker(a, dt, t, B, st) {
    const L = a.path.len;
    let v = 0;
    if (st.fest > 0.4 && !a.call) a.call = 1; // the festival calls it as well
    if (a.call) {
      const left = (((14 - a.d) % L) + L) % L; // how far back to its stand
      v = 2.3;
      if (a.walked > 20 && left < 1) st.fest > 0.4 ? (a.walked = 0) : ((a.call = 0), (a.walked = 0), (v = 0));
      // it stops in the courtyard and salutes
      const o = a.path.at(a.d, this.o);
      if (o.x > -19 && o.z < 54 && (a.pause ?? 7) > 0) (v = 0), (a.pause = (a.pause ?? 7) - dt), (a.salute = 1);
      else if (o.z > 60) a.pause = 7;
      for (const c of this.carts) if (c.kind !== 'parked' && Math.hypot(c.x - a.x, c.z - a.z) < 8 && (c.x - a.x) * Math.sin(a.yaw) + (c.z - a.z) * Math.cos(a.yaw) > 0) v = 0;
    }
    a.v = (a.v || 0) + (v - (a.v || 0)) * Math.min(1, dt * 1.6);
    if (a.v < 0.02) a.v = 0;
    a.d = (a.d + a.v * dt) % L;
    a.walked = (a.walked || 0) + a.v * dt;
    const o = a.path.at(a.d, this.o);
    a.x = o.x;
    a.z = o.z;
    a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 1.8);
    a.y += (groundY(a.x, a.z) - a.y) * Math.min(1, dt * 6);
    if (a.salute > 0) a.salute -= dt * 0.35;
    a.lift = (a.lift || 0) + ((a.salute > 0 ? 1 : 0) - (a.lift || 0)) * Math.min(1, dt * 2);
    a.step += dt * a.v * 0.19;
    const go = Math.min(1, a.v), p = a.step * Math.PI * 2, D = BEAST.elephant;
    const w = Math.sin(p) * go, w2 = Math.sin(p + 2.8) * go;
    B[0].compose(new V(a.x, a.y + Math.abs(w) * 0.08, a.z), q.setFromEuler(e.set(0, a.yaw, Math.sin(p) * 0.025 * go)), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, D[0], 0, 0, 0, Math.sin(p) * 0.02 * go);
    bone(B[2], B[1], 0, D[1], D[2] + 0.5, Math.sin(p * 2) * 0.04 * go - a.lift * 0.25, Math.sin(t * 0.5) * 0.14);
    this.legs(B, B[0], D, w, w2, 0.36);
    bone(B[7], B[1], 0, 0.7, -2.8, 0.1, 0, Math.sin(t * 1.4) * 0.35);
    bone(B[9], B[2], 0, 0.2, 0, 0, 0);
    // the trunk curls up in greeting and swings while walking
    const sw = Math.sin(t * 1.15), up = a.lift;
    bone(B[8], B[2], 0, -0.3, 1.55, -0.28 - up * 1.25 + sw * 0.1, 0, sw * 0.22);
    bone(B[10], B[8], 0, -1.25, 0, 0.12 - up * 0.75 + Math.sin(t * 1.15 - 0.7) * 0.2, 0, Math.sin(t * 1.15 - 0.7) * 0.2);
    bone(B[11], B[10], 0, -1.2, 0, 0.3 - up * 0.8 + Math.sin(t * 1.15 - 1.4) * 0.26, 0, Math.sin(t * 1.15 - 1.4) * 0.22);
    const n = Math.floor(a.step * 2);
    if (go > 0.5 && n !== a.lastStep) (a.lastStep = n), this.fx.footprint(a.x, a.z, a.yaw, 2);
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
          const an = r() * 6.28, l = a.range * (0.35 + r() * 0.65);
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          // the whole way there must be clear
          let ok = true;
          for (let s = 0.12; s <= 1.2 && ok; s += 0.12) {
            const X = a.x + (x - a.x) * s, Z = a.z + (z - a.z) * s;
            if ((isOcc(X, Z) && a.beast !== 'peacock') || isSolid(X, Z) || Math.abs(terrainY(X, Z) - a.y) > 4) ok = false;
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
    const D = BEAST[a.beast], big = !['dog', 'peacock'].includes(a.beast);
    a.step += dt * a.m * (big ? 0.8 : 1.7);
    const w = Math.sin(a.step * Math.PI * 2) * a.m, w2 = Math.sin(a.step * Math.PI * 2 + 2.9) * a.m;
    const n = Math.floor(a.step * 2);
    if (a.m > 0.5 && n !== a.lastStep) {
      a.lastStep = n;
      this.fx.footprint(a.x + Math.cos(a.yaw) * (n % 2 ? 0.2 : -0.2), a.z - Math.sin(a.yaw) * (n % 2 ? 0.2 : -0.2), a.yaw, big ? 0.9 : 0.6);
    }
    B[0].compose(new V(a.x, a.y + Math.abs(w) * 0.05, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), new V(a.s, a.s, a.s));
    bone(B[1], B[0], 0, D[0], 0);
    if (a.beast === 'peacock') {
      // every so often the train rises into a fan
      const want = a.m < 0.3 && Math.sin(t * 0.21) > 0.1 ? 1 : 0;
      a.fan = (a.fan || 0) + (want - (a.fan || 0)) * Math.min(1, dt * 1.6);
      bone(B[2], B[1], 0, D[1], D[2], Math.sin(t * 2.2) * 0.08 + w * 0.12, Math.sin(t * 0.7) * 0.3);
      bone(B[3], B[0], -0.16, D[3], 0, w * 0.5), bone(B[4], B[0], 0.16, D[3], 0, w2 * 0.5);
      B[5].copy(B[0]), B[6].copy(B[0]);
      bone(B[7], B[1], 0, 0.08, -0.4, -0.12 + a.fan * 0.1), B[7].scale(new V(1 - a.fan * 0.9, 1 - a.fan * 0.9, 1 - a.fan * 0.9));
      bone(B[8], B[1], 0, 0.1, -0.42, -0.24 + Math.sin(t * 13) * 0.012 * a.fan), B[8].scale(new V(Math.max(0.001, a.fan), Math.max(0.001, a.fan), Math.max(0.001, a.fan)));
      return;
    }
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
