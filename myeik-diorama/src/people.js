// The people of the port: sellers and buyers in the fish market, porters, fishermen mending nets and
// sitting with a line off the piers, tea drinkers, a few monks on their morning round, visitors on
// the resort beach, and gulls over the harbour. Each actor is a small skeleton whose bones carry
// coloured boxes; all boxes of all actors live in one InstancedMesh.
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { groundY, terrainY, isOcc, kindAt, K, SEA, TIDE } from './terrain.js';
import { PLAN, DECK } from './port.js';
import { ISLES, HARBOR } from './layout.js';

/** on the wide stairs every foot comes down on the middle of a tread */
const onStair = () => false;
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
    if (o.cushion) add(0, [2.3, 0.26, 2.1], [0, 0.13, 0.25], '#b98a3c');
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
    if (o.offering) {
      // a lotus bud between the palms, or a few of them
      add(1, [0.14, 0.7, 0.14], [0, 0.8, 0.92], '#4f8a3c'), add(1, [0.42, 0.42, 0.42], [0, 1.3, 0.92], o.offering), add(1, [0.2, 0.24, 0.2], [0, 1.6, 0.92], '#fff6ee');
    }
    if (o.cushion) add(0, [2.3, 0.26, 2.1], [0, 0.13, 0.25], o.cushion);
    if (o.rod) add(4, [0.1, 0.1, 5.2], [0, -1.05, 2.4], '#8a6a3a', 'rod'), add(4, [0.04, 3.2, 0.04], [0, -2.6, 4.95], '#e8e4da');
    if (o.can) add(4, [0.6, 0.66, 0.6], [0, -1.6, 0.16], '#6f8f8c'), add(4, [0.14, 0.14, 0.8], [0, -1.5, 0.7], '#8fa9a6'), add(4, [0.3, 0.16, 0.16], [0, -1.42, 1.1], '#8fa9a6');
    if (o.sweep) add(4, [0.1, 3.0, 0.1], [0, -1.5, 0.5], '#cfae6e'), add(4, [0.6, 0.9, 0.3], [0, -3.1, 0.5], '#a3854b'), add(4, [0.8, 0.4, 0.34], [0, -3.6, 0.5], '#8a6f3c');
    if (o.sash) add(1, [0.36, 1.42, 0.78], [-0.36, 0.74, 0], o.sash); // the shawl worn to a pagoda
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
const bag = () => {
  const P = [];
  const add = (b, s, p, c, rx = 0, rz = 0) => P.push({ b, s, p, c, rx, rz });
  return [P, add];
};
function birdParts(c = '#fbfaf5', c2 = '#8f98a3') {
  const [P, add] = bag();
  add(1, [0.4, 0.36, 1.1], [0, 0, 0], c), add(1, [0.3, 0.3, 0.36], [0, 0.12, 0.66], c), add(1, [0.12, 0.1, 0.22], [0, 0.08, 0.92], '#f0a030'), add(1, [0.36, 0.08, 0.5], [0, 0, -0.75], c2);
  for (const [b, s] of [[3, -1], [4, 1]]) add(b, [1.1, 0.09, 0.62], [s * 0.55, 0, 0], c), add(b, [0.5, 0.08, 0.4], [s * 1.25, 0, -0.06], c2);
  return P;
}
// ---------------------------------------------------------------- the crowd
const SKIN = ['#b97c52', '#c98f63', '#a86c46', '#d7a174', '#b5784c'];
const HAIR = ['#1d1715', '#2a1f1b', '#17120f'];
const TOPS = ['#fbf8f0', '#3f87c8', '#e8c060', '#d8564a', '#6fae8a', '#f3ecdc', '#8a6ab0', '#2f6f8a', '#f0a0a0'];
const TOURIST = ['#ff8a5a', '#f6e05a', '#5ac8e8', '#ffffff', '#f07aa8', '#7ae0a0'];
const LOW = ['#7a4a32', '#3f6f5a', '#8a3f4f', '#4a5a8f', '#a8783a', '#5f4a6e', '#2f6a6d', '#8b2f2a'];
const SASH = ['#c98a3a', '#8a5a34', '#a8444a'];
const UMB = ['#d8433a', '#f0b63c', '#e88aa8', '#3f9a8a', '#f3e6cc', '#8a5bb0', '#e9782e'];
const FLOWER = ['#fff3c8', '#f08fae', '#f2c230', '#ff6f5a'];
// deep red for most, dark wine for some, a few in orange
const ROBES = [['#8a2420', '#a5352a'], ['#8a2420', '#a5352a'], ['#5f1a26', '#782433'], ['#92301f', '#ad4028'], ['#5f1a26', '#782433'], ['#c4682a', '#d98238']];
const NUN = ['#f0b3b4', '#e79aa0'];
const XF = new M();

const nearest = (path, x, z) => {
  let best = 0, bd = 1e9;
  const o = {};
  for (let d = 0; d < path.len; d += 0.5) {
    path.at(d, o);
    const k = Math.hypot(o.x - x, o.z - z);
    if (k < bd) (bd = k), (best = d);
  }
  return best;
};
const P2 = (pts, closed = false, rad = 2.5) => new Path(soften(pts, rad, closed), closed);
/** a point in a building's own frame, turned into the world */
const local = (b, lx, lz) => [b.x + lx * Math.cos(b.rot) + lz * Math.sin(b.rot), b.z - lx * Math.sin(b.rot) + lz * Math.cos(b.rot)];

export class Crowd {
  constructor(scene, fx, { huts = [], loungers = [] } = {}) {
    this.fx = fx;
    this.actors = [];
    this.umb = 0;
    this.r = rng(1885);
    const r = this.r, pick = (a) => a[Math.floor(r() * a.length)];
    const folk = (o = {}) => humanParts({ skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), lower: pick(LOW), trim: '#e7c46a', parasol: pick(UMB), ...o });
    const lady = (o = {}) => folk({ long: true, flower: pick(FLOWER), ...o });
    const any = (o = {}) => (r() < 0.5 ? lady(o) : folk(o));
    const guest = (o = {}) => humanParts({ skin: pick(['#f0c8a8', '#e0b090', '#c98f63', '#a86c46']), hair: pick(['#e8c878', '#6a4a2a', '#1d1715', '#a85a2a']), top: pick(TOURIST), lower: pick(['#3f6fb0', '#f4f0e8', '#2f2f3a', '#e86a4a']), trim: pick(TOURIST), parasol: pick(UMB), hat: r() < 0.4, ...o });
    let mk = 0;
    const monk = (o = {}) => {
      const [robe, robe2] = ROBES[mk++ % ROBES.length];
      return humanParts({ kind: 'monk', skin: pick(SKIN), robe, robe2, ...o });
    };
    const S = 0.56;
    const still = (parts, mode, x, z, yaw, o = {}) => this.add({ parts, mode, x, z, yaw, s: S * (0.92 + r() * 0.12), ph: r() * 9, ...o });
    const W = (parts, path, d, speed, o = {}) => Object.assign(this.walk(parts, path, d, speed * S * 1.4, S * (0.9 + r() * 0.14), o.role || 'folk'), o);
    const hall = PLAN.big.find((b) => b.kind === 'hall');
    // ---------------------------------------------------------------- the fish market
    // sellers squat behind their baskets in two rows under the hall roof
    for (const lz of [-2.2, 2.2]) for (let lx = -8.4; lx <= 8.4; lx += 2.4) {
      if (r() < 0.2) continue;
      const [x, z] = local(hall, lx, lz);
      still(r() < 0.65 ? lady({ goods: pick(['#c8d4dc', '#f08a5a', '#8ab0c8']) }) : folk(), 'vend', x, z, hall.rot + (lz < 0 ? 0 : Math.PI), { hours: [4.8, 13.5] });
    }
    // buyers walk the aisle and round the hall
    const aisle = P2([local(hall, -9, 0), local(hall, 9, 0)]);
    for (let i = 0; i < 7; i++) W(any({ bag: r() < 0.6 ? pick(['#d8b56c', '#3f87c8', '#e06a4a']) : null }), aisle, r() * 40, 0.5, { hours: [5, 13] });
    const strand = P2(PLAN.strand);
    for (let i = 0; i < 12; i++) W(r() < 0.3 ? lady({ goods: pick(['#d8b56c', '#c8a45a']) }) : any(), strand, i * 13 + r() * 5, 0.9 + r() * 0.2);
    // porters carry the catch from the piers up to the market in the morning
    for (const [k, pr] of PLAN.piers.slice(0, 3).entries()) {
      const path = P2([pr.b, pr.a, local(hall, (k - 1) * 6, 4.5)]);
      for (let i = 0; i < 2; i++) W(folk({ goods: pick(['#3f87c8', '#c4473a', '#d8b56c']), hat: r() < 0.5 }), path, i * 9 + k * 4, 1.0, { hours: [6, 12.5] });
    }
    // the streets and the jetty
    for (const [path, n] of [[P2(PLAN.paths.main), 6], [P2(PLAN.paths.east), 5], [P2(PLAN.paths.jetty), 5], [P2(PLAN.boardwalk), 7]]) for (let i = 0; i < n; i++) W(any({ hat: r() < 0.2 }), path, (path.len / n) * i * 2 + r() * 4, 0.85 + r() * 0.2);
    // ---------------------------------------------------------------- the water's edge
    // fishermen sit at the end of each pier with a line in the water; others mend nets by the racks
    for (const pr of PLAN.piers.slice(0, 4)) {
      const dx = pr.b[0] - pr.a[0], dz = pr.b[1] - pr.a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = Math.atan2(ux, uz);
      for (const s of [-1, 1]) if (r() < 0.8) still(folk({ hat: true, rod: true }), 'fish', pr.b[0] - ux * 0.2 + uz * s * 0.8, pr.b[1] - uz * 0.2 - ux * s * 0.8, yaw, { y: DECK - 0.8, hours: [5, 19] });
    }
    for (const rk of PLAN.racks.slice(0, 8)) still(any({ hat: r() < 0.5 }), 'sit', rk.x + Math.cos(rk.rot || 0) * 1.6, rk.z - Math.sin(rk.rot || 0) * 1.6, (rk.rot || 0) + Math.PI / 2, { hours: [7, 17], mend: true });
    // tea drinkers at the tea shops; diners at the restaurant on its deck
    for (const b of PLAN.big.filter((q) => q.kind === 'tea')) for (const s of [-1, 1]) {
      const [x, z] = local(b, s * 1.5, 4.4);
      still(folk(), 'bench', x, z, b.rot + Math.PI + s * 0.5, { hours: [5.5, 21] });
    }
    const R = PLAN.restaurant;
    for (let i = 0; i < 6; i++) {
      const [x, z] = local(R, -3 + (i % 3) * 3, (i < 3 ? -1 : 1) * 1.2);
      still(r() < 0.5 ? guest() : any(), 'bench', x, z, R.rot + (i < 3 ? 0 : Math.PI), { y: DECK + 0.3, hours: [11, 22.5] });
    }
    // people looking out from the lighthouse mole and the lookout
    for (let i = 0; i < 3; i++) {
      const m = PLAN.mole[PLAN.mole.length - 2], n = PLAN.mole[PLAN.mole.length - 1];
      still(any(), 'look', m[0] + (n[0] - m[0]) * (0.3 + i * 0.2), m[1] + (n[1] - m[1]) * (0.3 + i * 0.2), Math.atan2(n[1] - m[1], -(n[0] - m[0])), { hours: [6, 19.5] });
    }
    // monks on their alms round at dawn, up the strand in a file
    this.file = [];
    for (let i = 0; i < 5; i++) this.file.push(W(monk({ bowl: true }), strand, 60 - i * 2.2, 0.75, { role: 'monk', hours: [5.2, 8.5], file: i }));
    // ---------------------------------------------------------------- the resort island
    const I = ISLES.beach, ring = [];
    for (let a = 0; a < 6.28; a += 0.25) {
      // the walk along the top of the beach: as far out as the sand stays dry
      let k = 1.2;
      while (k > 0.3 && terrainY(I.x + Math.cos(a) * I.a * k, I.z + Math.sin(a) * I.b * k) < SEA + TIDE + 0.4) k -= 0.03;
      ring.push([I.x + Math.cos(a) * I.a * k, I.z + Math.sin(a) * I.b * k]);
    }
    const beach = new Path(soften(ring, 4), true);
    for (let i = 0; i < 12; i++) W(guest(), beach, (beach.len / 12) * i + r() * 4, 0.7 + r() * 0.3, { hours: [6.5, 19], role: 'guest' });
    for (const l of loungers.slice(0, 14)) if (r() < 0.75) still(guest({ hat: false }), 'lie', l.x, l.z, l.r - Math.PI / 2, { y: l.y + 0.35, hours: [8, 17.5] });
    for (const h of huts) still(guest(), 'look', h.x + Math.sin(h.r) * 3.2, h.z + Math.cos(h.r) * 3.2, h.r, { y: h.y + 0.1, hours: [6, 21] });
    // children paddle at the water's edge on the town beach
    this.count = this.actors.length;

    // ---------------------------------------------------------------- gulls
    this.flocks = [{ t: 8, dir: 0.95, next: 6, y: 30, T: 42, off: 20 }];
    for (let i = 0; i < 9; i++) this.add({ parts: birdParts('#fbfbf8', '#9aa4ae'), mode: 'fly', f: 0, i, x: 0, z: 0, yaw: 0, s: 0.9, ph: r() * 6 });
    this.doves = [];
    // they sit on the mole, the pier heads and the market roof, and walk the strand
    const seats = [];
    for (let k = 0; k + 1 < PLAN.mole.length; k++) for (let t = 0.1; t < 1; t += 0.2) seats.push([PLAN.mole[k][0] + (PLAN.mole[k + 1][0] - PLAN.mole[k][0]) * t, PLAN.mole[k][1] + (PLAN.mole[k + 1][1] - PLAN.mole[k][1]) * t, 1]);
    for (const pr of PLAN.piers) seats.push([pr.b[0], pr.b[1], 0]);
    for (let i = 0; i < 28; i++) {
      let h, walk = 0;
      if (i < 12) {
        const p = PLAN.strand[(i * 3) % PLAN.strand.length];
        (h = new V(p[0] + (r() - 0.5) * 2, 0, p[1] + (r() - 0.5) * 2)), (walk = 1);
      } else {
        const s2 = seats[i % seats.length];
        h = new V(s2[0] + (r() - 0.5) * 1.5, 0, s2[1] + (r() - 0.5) * 1.5);
      }
      h.y = Math.max(groundY(h.x, h.z), terrainY(h.x, h.z), SEA + TIDE + 0.2);
      this.doves.push(this.add({ parts: birdParts('#ffffff', '#a8b0b8'), mode: 'dove', home: h, peck: walk, hx: h.x, hz: h.z, tx: h.x, tz: h.z, wait: r() * 5, x: h.x, y: h.y, z: h.z, yaw: (i * 1.7) % 6, s: 0.62, ph: r() * 6, t: 1, i }));
    }
    this.rest = 24;

    const total = this.actors.reduce((n, a) => n + a.parts.length, 0);
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'people and gulls';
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
  stage() {}
  /** the ringer swings his mallet; the bell answers through `onHit` */
  toll(onHit) {
    this.ringer.hit = 1;
    this.onHit = onHit;
  }
  /** the doves rise together and circle over the stupas; n of them, or all */
  fly(n = 99, dur = 30) {
    for (const a of this.doves) if (a.t >= 1 && a.i < n) (a.t = -a.i * 0.012), (a.turn = this.r() * 0.5), (a.dur = dur), (a.far = n > 40);
  }
  /** those that sit near a point start up */
  startle(x, y, z, R = 13) {
    let n = 0;
    for (const a of this.doves) if (a.t >= 1 && Math.hypot(a.home.x - x, a.home.z - z) < R) (a.t = -n++ * 0.012), (a.turn = this.r()), (a.dur = 17), (a.far = false);
    return n;
  }

  /** is this one out and about now: by the hour, and the visitors keep in from the rain */
  there(a, st) {
    const h = a.hours ? st.hour > a.hours[0] && st.hour < a.hours[1] : st.hour > 5 && st.hour < 22;
    return h && !(a.role === 'guest' && st.rain > 0.5) && !(a.mode === 'lie' && (st.rain > 0.2 || st.snow > 0.2));
  }
  pace(a, dt, st) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    let v = a.speed, side = 0;
    for (const b of this.walkers) {
      if (b === a || b.hide > 0.5) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) + Math.abs(dz) > 4 || Math.abs((b.y || 0) - (a.y || 0)) > 3) continue;
      const ahead = dx * fx + dz * fz, d = Math.hypot(dx, dz), facing = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
      if (ahead < 0) continue;
      if (facing < -0.3) side = 0.4 * a.s;
      else if (d < 1.4 && Math.abs(dx * fz - dz * fx) < 0.5) v = Math.min(v, b.v * 0.7);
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
      this.fx?.footprint(F.x, F.z, F.yaw, a.s * 0.8, 'foot', F.y);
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
    const hurry = 1 + st.rain * 0.2, home = !st.fest && (st.hour > 22 || st.hour < 4.8), work = st.hour > 5.6 && st.hour < 18.2 && st.rain < 0.5 && st.snow < 0.4;
    // now and then a few of them fly a round by themselves
    if ((this.rest -= dt) < 0) (this.rest = 22 + this.r() * 26), st.night < 0.6 && st.rain < 0.3 && this.startle(this.r() < 0.5 ? -26 : 26, 0, -8, 12);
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
        {
          const there = this.there(a, st);
          a.hide = (a.hide ?? (there ? 0 : 1)) + ((there ? 0 : 1) - (a.hide ?? 1)) * Math.min(1, dt * 0.8);
          size *= 1 - a.hide;
        }
        this.pace(a, dt, st);
        const go = a.v * hurry;
        a.d += go * dt;
        const o = a.path.at(a.d, this.o);
        a.x = o.x - Math.cos(o.yaw) * a.off;
        a.z = o.z + Math.sin(o.yaw) * a.off;
        a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 5);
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
        planted = true;
        if (a.role === 'monk') aL = aR = a.file === undefined ? -0.5 : -0.95 + w * 0.05; // hands folded round the bowl
        if (a.role === 'giver') (aL = aR = -1.15), (zL = 0.38), (zR = -0.38); // a lotus held before the chest
        if (a.role === 'water') (aR = -0.75 + Math.sin(t * 0.8) * 0.12), (torso = 0.12), (head = 0.25), (umb = 0);
        if (a.role === 'sweep') {
          const c = Math.sin(t * 2.1);
          aL = -0.95 + c * 0.34, aR = -0.8 + c * 0.4, zL = 0.5, zR = -0.35 + c * 0.2, torso = 0.26, yaw += c * 0.22, umb = 0, head = 0.2;
          if (c > 0.96 && !a.swept) (a.swept = true), this.fx?.puff(a.x + Math.sin(yaw) * 2, a.y + 0.3, a.z + Math.cos(yaw) * 2, 0.6, true);
          if (c < 0) a.swept = false;
        }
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
        umb *= 1 - b;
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
        if (a.role === 'monk') umb = 0;
      } else if (a.mode === 'bench') {
        hip = 1.5, lL = -1.18, lR = -1.24, yL = -0.08, yR = 0.08, torso = -0.05, aL = aR = -0.55, look = Math.sin(t * 0.3) * 0.6;
      } else if (a.mode === 'read') {
        // follows the lines with a finger
        aR = -1.25 + Math.sin(t * 0.5) * 0.12, zR = 0.18 * Math.sin(t * 1.1), torso = 0.16, head = 0.12 + Math.sin(t * 0.5) * 0.08, look = Math.sin(t * 1.1) * 0.16;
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
      } else if (a.mode === 'vend') {
        // squatting behind the baskets, weighing, handing over, calling out
        const c = Math.sin(t * 1.3);
        hip = 0.7, lL = lR = -2.05, yL = -0.3, yR = 0.3, torso = 0.38 + c * 0.05, head = -0.15;
        aL = -0.9 + Math.max(0, c) * 0.5, aR = -1.1 + Math.sin(t * 2.1) * 0.35, zL = 0.3, zR = -0.3, look = Math.sin(t * 0.4) * 0.5, umb = 0;
      } else if (a.mode === 'fish') {
        // on the edge of the pier, legs over the water, the rod held out
        hip = 1.5, lL = -0.45 + Math.sin(t * 0.6) * 0.15, lR = -0.35 - Math.sin(t * 0.6) * 0.15, torso = 0.08, aR = -0.95 + Math.sin(t * 0.25) * 0.06 + (Math.sin(t * 0.07) > 0.97 ? -0.5 : 0), aL = -0.4, zL = 0.25, look = Math.sin(t * 0.2) * 0.3, umb = 0;
      } else if (a.mode === 'lie') {
        hip = 0.62, lL = lR = -1.55, yL = -0.05, yR = 0.05, torso = -1.28, head = -0.6 + Math.sin(t * 0.2) * 0.05, aL = aR = 0.25, zL = 0.6, zR = -0.6, umb = 0;
      } else if (a.mode === 'look') {
        aL = aR = 0.35; // hands behind the back
        zL = -0.25, zR = 0.25;
        look = Math.sin(t * 0.23) * 0.7;
      }
      if (a.mode !== 'walk' && a.mode !== 'fly' && a.mode !== 'dove') {
        const there = this.there(a, st);
        a.hide = (a.hide ?? (there ? 0 : 1)) + ((there ? 0 : 1) - (a.hide ?? 1)) * Math.min(1, dt * 0.8);
        size *= 1 - a.hide;
      }

      const root = B[0];
      if (a.mode === 'fly') this.bird(a, this.flocks[a.f], t, B);
      else if (a.mode === 'dove') this.dove(a, dt, t, B);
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
    a.y = Math.max(f.y, Math.abs(a.x) < 158 && Math.abs(a.z) < 158 ? groundY(a.x, a.z) + 14 : 0);
    a.ly = (a.ly ?? a.y) + (a.y - (a.ly ?? a.y)) * 0.02;
    const s = Math.abs(p) <= 1 ? a.s * Math.min(1, (1 - Math.abs(p)) * 9) : 0;
    this.wings(a, B, a.x, a.ly + Math.sin(p * 2.4) * 5 + Math.sin(t * 0.9) * 1.2, a.z, f.dir, 0, s, Math.sin(t * 8.5) * 0.62 * (0.55 + 0.45 * Math.sin(t * 0.8)) + 0.1);
  }
  /** from the plaza over the stupas, out into the sky and home again */
  dove(a, dt, t, B) {
    if (a.t < 1) a.t = Math.min(1, a.t + dt / (a.dur || 28));
    const h = a.home;
    if (a.t <= 0 || a.t >= 1) {
      let m = 0;
      if (a.peck) {
        // a few quick steps, then the head goes down
        if ((a.wait -= dt) < 0) {
          a.wait = 1.5 + this.r() * 5;
          const an = this.r() * 6.28, l = this.r() * 3.4;
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          if (isOcc(x, z) !== 1) (a.tx = x), (a.tz = z);
        }
        const dx = a.tx - h.x, dz = a.tz - h.z, d = Math.hypot(dx, dz);
        if (d > 0.1) (m = 1), (h.x += (dx / d) * Math.min(d, dt * 1.3)), (h.z += (dz / d) * Math.min(d, dt * 1.3)), (a.yaw += angDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 9));
        a.n = Math.floor(t * 3);
        if (m && a.n !== a.l) (a.l = a.n), this.fx?.footprint(h.x, h.z, a.yaw, 0.26);
      }
      const peck = m ? Math.max(0, Math.sin(t * 14)) * 0.2 : Math.max(0, Math.sin(t * 5)) * Math.max(0, Math.sin(t * 0.7)) * 1.3;
      this.wings(a, B, h.x, h.y + 0.24, h.z, a.yaw, peck * 0.4, a.s, -0.05);
      bone(B[3], B[0], 0.1, 0.02, 0, 0, 0, 1.25), bone(B[4], B[0], -0.1, 0.02, 0, 0, 0, -1.25); // folded wings
      a.px = h.x, a.py = h.y, a.pz = h.z;
      return;
    }
    const p = a.t, u = Math.min(1, Math.min(p, 1 - p) * 4.2), k = u * u * (3 - 2 * u), an = p * (a.far ? 11.5 : 6.6) + (a.turn || 0) + a.i * 0.09 - 1.2;
    const q = a.far ? Math.sin(Math.PI * Math.max(0, Math.min(1, (p - 0.4) / 0.5))) ** 2 : 0, R = a.far ? 1 : 0.5;
    // the wide round, and in the middle of it a long reach for the far sky
    const ox = HARBOR.x + Math.sin(an) * (40 + (a.i % 5) * 4) * R - q * 120, oz = HARBOR.z - Math.cos(an) * (38 + (a.i % 4) * 4) * R - q * 90, oy = 16 + (a.i % 6) * 1.5 + Math.sin(an * 2) * 4 + q * 30;
    const x = h.x + (ox - h.x) * k, z = h.z + (oz - h.z) * k, y = h.y + (oy - h.y + Math.sin(t * 0.8) * 1.6) * k;
    const dx = x - a.px, dz = z - a.pz, dy = y - a.py;
    if (Math.hypot(dx, dz) > 1e-4) a.dir = Math.atan2(dx, dz);
    a.px = x, a.py = y, a.pz = z;
    this.wings(a, B, x, y, z, a.dir || 0, -Math.max(-0.5, Math.min(0.5, dy / Math.max(1e-3, Math.hypot(dx, dz)))) * 0.7, a.s * 1.3, Math.sin(t * (dy > 0 ? 17 : 10)) * 0.8 + 0.1);
  }
}
const SC = new V();
