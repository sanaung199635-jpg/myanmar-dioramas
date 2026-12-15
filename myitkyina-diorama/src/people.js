// The people of Myitkyina and its hills: villagers weaving under their houses, planting the
// terraces, carrying baskets on their backs, feeding the hens; tea drinkers, market sellers and
// buyers in town, the night market by the river, jade dealers with their torches, cutters at their
// wheels, passengers on the platform; and on the Manau ground the dancers in Kachin dress, in
// winding lines behind their leaders round the painted posts. Each actor is a small skeleton whose
// bones carry coloured boxes; all boxes of all actors live in one InstancedMesh. Hornbills cross
// the sky, egrets stand on the banks, hens peck round the houses.
import * as THREE from 'three';
import { unitBox, voxMat, rng } from './voxel.js';
import { groundY, terrainY, isOcc, kindAt, K, SEA, TIDE } from './terrain.js';
import { PLAN } from './town.js';
import { FIELDS, nearestRiver } from './layout.js';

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
    let lo = 1, hi = this.s.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (this.s[m] < d) lo = m + 1;
      else hi = m;
    }
    const i = lo, t = (d - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1);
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
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q2 = Math.min(rad, la * 0.48, lb * 0.48);
    const s = [p[0] + ((a[0] - p[0]) / la) * q2, p[1] + ((a[1] - p[1]) / la) * q2], e2 = [p[0] + ((b[0] - p[0]) / lb) * q2, p[1] + ((b[1] - p[1]) / lb) * q2];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push([s[0] * u * u + p[0] * 2 * u * t + e2[0] * t * t, s[1] * u * u + p[1] * 2 * u * t + e2[1] * t * t]);
    }
  }
  return out;
}
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- dress
/** the troupes of the Manau: the colours of skirt, its bands, the turban, the leader's robe */
export const TROUPES = [
  { skirt: '#b82532', band: '#202326', band2: '#32704c', turban: '#b82532', robe: '#b82532', robe2: '#d5a54b', men: '#32704c' },
  { skirt: '#32704c', band: '#d5a54b', band2: '#202326', turban: '#f5ebd8', robe: '#32704c', robe2: '#f5ebd8', men: '#315d89' },
  { skirt: '#315d89', band: '#f5ebd8', band2: '#b82532', turban: '#d5a54b', robe: '#315d89', robe2: '#d5a54b', men: '#202326' },
  { skirt: '#f5ebd8', band: '#b82532', band2: '#315d89', turban: '#b82532', robe: '#202326', robe2: '#b82532', men: '#b82532' },
];

const HIP = 1.5, TOR = 1.45;
// bones: 0 root, 1 torso, 2 head, 3 armL, 4 armR, 5 legL, 6 legR, 7 umbrella, 8/9 feet,
// 10 hem at the back, 11 loose end over the shoulder (or the basket on the back)
function humanParts(o) {
  const P = [];
  const add = (b, s, p, c, tag) => P.push({ b, s, p, c, tag });
  const skin = o.skin;
  if (o.kind === 'manau') {
    // women: a red woven skirt banded in black and green, a black velvet jacket hung with
    // silver discs, a red headcloth. Men: a black jacket, a checked longyi, a turban, the red
    // shoulder bag. The leader wears a long robe and the crown of hornbill beak and feathers.
    const lead = o.lead, wom = o.woman && !lead;
    for (const b of [5, 6]) {
      if (lead) add(b, [0.62, 1.2, 0.66], [0, -0.58, 0], o.T.robe, 'robe');
      else if (wom) {
        add(b, [0.62, 1.2, 0.68], [0, -0.58, 0], o.T.skirt, 'skirt');
        add(b, [0.64, 0.14, 0.7], [0, -0.3, 0], o.T.band, 'band');
        add(b, [0.64, 0.12, 0.7], [0, -0.78, 0], o.T.band2, 'band2');
        add(b, [0.32, 0.36, 0.36], [0, -1.26, 0.02], '#1d1b1e'); // black leggings
      } else {
        add(b, [0.56, 1.2, 0.62], [0, -0.58, 0], o.T.men, 'men');
        add(b, [0.3, 0.3, 0.34], [0, -1.28, 0.02], skin);
      }
      add(b + 3, [0.36, 0.14, 0.56], [0, 0.07, 0.08], '#2a2220');
    }
    add(1, [1.18, 1.42, 0.74], [0, 0.72, 0], lead ? o.T.robe : '#1d1b1e', lead ? 'robe' : null);
    if (wom) {
      // rows of silver discs over the shoulders and down the front
      for (let i = 0; i < 5; i++) add(1, [0.2, 0.2, 0.06], [-0.4 + i * 0.2, 1.22, 0.39], '#e4e6e8');
      for (let i = 0; i < 4; i++) add(1, [0.18, 0.18, 0.06], [-0.3 + i * 0.2, 1.0, 0.39], '#d6d9dc');
      add(1, [0.6, 0.16, 0.06], [0, 0.78, 0.39], '#d6d9dc');
      add(1, [1.2, 0.1, 0.76], [0, 1.46, 0], '#d6d9dc'); // the collar of silver
    } else if (lead) {
      add(1, [1.2, 0.18, 0.76], [0, 1.2, 0], o.T.robe2, 'robe2'), add(1, [0.3, 1.42, 0.78], [0, 0.72, 0], o.T.robe2, 'robe2');
    } else {
      add(1, [0.18, 1.5, 0.8], [0.3, 0.75, 0], '#b82532'), add(1, [0.24, 0.6, 0.6], [0.66, 0.05, 0.05], '#b82532'); // the shoulder bag
      add(1, [0.1, 0.1, 1.7], [-0.62, 0.35, -0.2], '#b8b2a6'); // the dah in its sheath
    }
    for (const b of [3, 4]) {
      add(b, [0.34, 0.72, 0.4], [0, -0.3, 0], lead ? o.T.robe : '#1d1b1e', lead ? 'robe' : null);
      add(b, [0.28, 0.6, 0.3], [0, -0.92, 0], skin);
      // a fan or a cloth in the hand
      add(b, [0.08, 0.5, 0.5], [0, -1.32, 0.12], wom ? '#f5ebd8' : '#b82532');
    }
    add(2, [0.82, 0.8, 0.8], [0, 0.42, 0], skin);
    add(2, [0.9, 0.3, 0.88], [0, 0.74, -0.02], '#1d1715');
    if (wom) add(2, [0.98, 0.42, 0.96], [0, 0.88, 0], o.T.turban, 'turban'), add(2, [0.98, 0.1, 0.96], [0, 0.66, 0], '#d6d9dc');
    else if (lead) {
      // the crown: a band, the hornbill's casque in front, a fan of long feathers behind
      add(2, [1.0, 0.36, 0.98], [0, 0.9, 0], '#d5a54b');
      add(2, [0.3, 0.34, 0.9], [0, 1.18, 0.4], '#f2c14e'), add(2, [0.24, 0.2, 0.4], [0, 1.2, 0.86], '#c84a2a');
      for (let i = -2; i <= 2; i++) add(2, [0.14, 1.9, 0.1], [i * 0.2, 1.9, -0.3 - Math.abs(i) * 0.05], ['#2a6a4a', '#1d3f8a', '#d5a54b', '#1d3f8a', '#2a6a4a'][i + 2]);
    } else add(2, [0.96, 0.36, 0.94], [0, 0.88, 0], o.T.turban, 'turban'), add(2, [0.2, 0.5, 0.2], [0.4, 1.0, -0.2], o.T.turban, 'turban');
  } else {
    const lower = o.lower;
    for (const b of [5, 6]) {
      add(b, [0.58, 1.2, 0.64], [0, -0.58, 0], lower);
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
    if (o.wrap) add(2, [0.96, 0.4, 0.94], [0, 0.86, 0], o.wrap);
    if (o.goods) add(1, [0.9, 0.7, 0.6], [0, 0.5, 0.72], o.goods), add(1, [0.94, 0.1, 0.64], [0, 0.82, 0.72], '#ad8d52');
    if (o.bag) add(1, [0.2, 0.62, 0.62], [0.68, 0.05, 0.05], o.bag), add(1, [0.14, 1.5, 0.78], [0.16, 0.74, 0], o.bag);
    if (o.basket) {
      // the tall cane basket of the hills, carried on the back from a strap round the forehead
      add(11, [1.0, 1.5, 0.8], [0, -0.5, 0], '#b08a52'), add(11, [1.04, 0.14, 0.84], [0, 0.22, 0], '#8f6c3a'), add(11, [1.04, 0.14, 0.84], [0, -0.6, 0], '#8f6c3a');
      if (o.load) add(11, [0.9, 0.3, 0.7], [0, 0.38, 0], o.load);
      add(2, [0.9, 0.1, 0.1], [0, 0.72, 0.38], '#8f6c3a');
    }
    if (o.hat) add(2, [1.5, 0.14, 1.5], [0, 0.92, 0], '#d8b56c'), add(2, [0.8, 0.26, 0.8], [0, 1.08, 0], '#c79f55');
    if (o.torch) add(4, [0.16, 0.16, 0.5], [0, -1.2, 0.3], '#2b2b2b'), add(4, [0.12, 0.12, 0.08], [0, -1.2, 0.58], '#fff6c8');
    if (o.tool) add(4, [0.1, 0.1, 1.2], [0, -1.15, 0.5], '#8d5232');
    if (o.sash) add(1, [0.36, 1.42, 0.78], [-0.36, 0.74, 0], o.sash);
    if (o.loom) add(0, [1.4, 0.12, 2.2], [0, 0.6, 1.4], '#c8a46a'), add(0, [1.3, 0.06, 1.6], [0, 0.68, 1.5], o.loom), add(0, [1.6, 0.16, 0.16], [0, 0.66, 2.5], '#8a6a3a');
    if (o.stick) add(3, [0.12, 2.6, 0.12], [0, -1.3, 0.3], '#7a5a34');
  }
  for (const s of [-1, 1]) add(2, [0.13, 0.15, 0.06], [s * 0.2, 0.48, 0.43], '#241a18');
  const pc = o.parasol || '#d9822b';
  add(7, [0.1, 2.2, 0.1], [0, 0.6, 0], '#6b4a2c', 'umb');
  add(7, [2.5, 0.14, 1.7], [0, 1.6, 0], pc, 'umb');
  add(7, [1.7, 0.14, 2.5], [0, 1.6, 0], pc, 'umb');
  add(7, [1.7, 0.2, 1.7], [0, 1.78, 0], pc, 'umb');
  add(7, [0.6, 0.22, 0.6], [0, 2.0, 0], '#f2c14e', 'umb');
  return P;
}
const bag = () => {
  const P = [];
  const add = (b, s, p, c, rx = 0, rz = 0) => P.push({ b, s, p, c, rx, rz });
  return [P, add];
};
/** a flying bird: body, head and beak, tail, two wings in two parts */
function birdParts(kind) {
  const [P, add] = bag();
  if (kind === 'hornbill') {
    // black with white in the tail and the wing, the great yellow bill and casque
    add(1, [0.7, 0.62, 1.8], [0, 0, 0], '#1d1d1f'), add(1, [0.5, 0.5, 0.6], [0, 0.16, 1.1], '#1d1d1f');
    add(1, [0.24, 0.3, 1.1], [0, 0.06, 1.85], '#f2c14e'), add(1, [0.22, 0.24, 0.8], [0, 0.34, 1.6], '#e9a23a');
    add(1, [0.7, 0.1, 1.1], [0, 0, -1.4], '#f4f1e8'), add(1, [0.7, 0.12, 0.4], [0, 0, -1.0], '#1d1d1f');
    for (const [b, s] of [[3, -1], [4, 1]]) add(b, [1.8, 0.1, 1.0], [s * 0.9, 0, 0], '#1d1d1f'), add(b, [0.9, 0.09, 0.8], [s * 2.1, 0, -0.06], '#f4f1e8');
  } else if (kind === 'hen') {
    add(1, [0.6, 0.6, 0.9], [0, 0.2, 0], '#b8643a'), add(1, [0.34, 0.4, 0.34], [0, 0.6, 0.46], '#c87a44'), add(1, [0.1, 0.2, 0.24], [0, 0.86, 0.5], '#d0302a');
    add(1, [0.12, 0.1, 0.16], [0, 0.6, 0.7], '#e8b030'), add(1, [0.3, 0.5, 0.2], [0, 0.5, -0.5], '#3a2a24');
    for (const [b, s] of [[3, -1], [4, 1]]) add(b, [0.5, 0.08, 0.6], [s * 0.25, 0, 0], '#9a5030');
  } else {
    // egret: white, long neck, yellow bill
    add(1, [0.44, 0.42, 1.1], [0, 0, 0], '#fbfaf5'), add(1, [0.2, 0.8, 0.2], [0, 0.5, 0.5], '#fbfaf5'), add(1, [0.26, 0.26, 0.4], [0, 0.9, 0.62], '#fbfaf5');
    add(1, [0.1, 0.1, 0.5], [0, 0.88, 1.0], '#f0c030'), add(1, [0.08, 0.9, 0.08], [0.12, -0.6, 0], '#2a2a2a'), add(1, [0.08, 0.9, 0.08], [-0.12, -0.6, 0], '#2a2a2a');
    for (const [b, s] of [[3, -1], [4, 1]]) add(b, [1.2, 0.09, 0.7], [s * 0.6, 0, 0], '#fbfaf5'), add(b, [0.6, 0.08, 0.5], [s * 1.4, 0, -0.06], '#eef0ee');
  }
  return P;
}
// ---------------------------------------------------------------- the crowd
const SKIN = ['#b97c52', '#c98f63', '#a86c46', '#d7a174', '#b5784c', '#c58a5e'];
const HAIR = ['#1d1715', '#2a1f1b', '#17120f'];
const TOPS = ['#fbf8f0', '#3f87c8', '#e8c060', '#d8564a', '#6fae8a', '#f3ecdc', '#8a6ab0', '#2f6f8a', '#f0a0a0', '#1d1b1e'];
const LOW = ['#7a4a32', '#3f6f5a', '#8a3f4f', '#4a5a8f', '#a8783a', '#5f4a6e', '#2f6a6d', '#8b2f2a', '#b82532', '#32704c'];
const UMB = ['#d8433a', '#f0b63c', '#3f9a8a', '#315d89', '#8a5bb0', '#e9782e', '#202326'];
const WRAP = ['#b82532', '#f5ebd8', '#315d89', '#e3b23c', '#32704c'];
const XF = new M();
const P2 = (pts, closed = false, rad = 2.5) => new Path(soften(pts, rad, closed), closed);
/** a point in a building's own frame, turned into the world */
const local = (b, lx, lz) => [b.x + lx * Math.cos(b.rot) + lz * Math.sin(b.rot), b.z - lx * Math.sin(b.rot) + lz * Math.cos(b.rot)];

/** the rings of the dance round the posts: wavy loops that never touch each other */
const RINGS = [{ R: 17.0, A: 1.0, k: 7, ph: 0 }, { R: 14.0, A: 0.9, k: 6, ph: 1.3 }, { R: 11.2, A: 0.7, k: 5, ph: 2.1 }];
export const MAX_DANCERS = 300;

export class Crowd {
  constructor(scene, fx, { town, nature } = {}) {
    this.fx = fx;
    this.actors = [];
    this.umb = 0;
    this.r = rng(1946);
    const r = this.r, pick = (a) => a[Math.floor(r() * a.length)];
    const folk = (o = {}) => humanParts({ skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), lower: pick(LOW), trim: pick(['#e7c46a', '#1d1b1e', '#f5ebd8']), parasol: pick(UMB), ...o });
    const lady = (o = {}) => folk({ long: true, wrap: r() < 0.4 ? pick(WRAP) : null, ...o });
    const any = (o = {}) => (r() < 0.5 ? lady(o) : folk(o));
    const S = 0.56;
    const still = (parts, mode, x, z, yaw, o = {}) => this.add({ parts, mode, x, z, yaw, s: S * (0.92 + r() * 0.12), ph: r() * 9, ...o });
    const W = (parts, path, d, speed, o = {}) => Object.assign(this.walk(parts, path, d, speed * S * 1.4, S * (0.9 + r() * 0.14), o.role || 'folk'), o);
    const P = PLAN;
    // ---------------------------------------------------------------- the village
    const houses = P.village;
    houses.forEach((h, i) => {
      const fr = (d) => [h.x + Math.sin(h.rot) * d, h.z + Math.cos(h.rot) * d];
      if (i % 3 === 0) {
        // a woman at her backstrap loom in the shade under the house
        const [x, z] = fr(1.5);
        still(lady({ loom: pick(['#b82532', '#315d89', '#32704c', '#e3b23c']) }), 'weave', x, z, h.rot, { hours: [7, 17.5] });
      } else if (i % 3 === 1) {
        // cooking at the fire in front
        const [x, z] = fr(5.2);
        still(any(), 'vend', x, z, h.rot + Math.PI, { hours: [5.4, 8.5], cook: true });
        still(any(), 'vend', x + 0.8, z - 0.6, h.rot + Math.PI * 0.7, { hours: [17, 20], cook: true });
      } else {
        // scattering grain for the hens
        const [x, z] = fr(4.5);
        still(lady(), 'feed', x, z, h.rot + 0.6, { hours: [6, 9.5] });
      }
    });
    for (const l of P.longs) {
      const [x, z] = local(l, 0, 7);
      for (let k = 0; k < 3; k++) still(any(), 'bench', x + (k - 1) * 1.2, z, l.rot, { hours: [16, 21.5], y: groundY(x, z) });
    }
    // on the terraces: people bent over the young rice, under their hats
    for (let t = 0, n = 0; n < 12 && t < 600; t++) {
      const x = FIELDS.x + (r() - 0.5) * FIELDS.a * 1.6, z = FIELDS.z + (r() - 0.5) * FIELDS.b * 1.6;
      if (kindAt(x, z) !== K.PADDY || isOcc(x, z) === 2) continue;
      still(any({ hat: true }), 'plant', x, z, r() * 6.28, { hours: [6.5, 17.2] }), n++;
    }
    // paths: the village to the Manau ground and on to the bridge; the village to the fields.
    // Morning: out to work with baskets; evening: home again.
    const dirt = P.roads.filter((q2) => q2.dirt);
    for (const [i, rd] of dirt.entries()) {
      const path = P2(rd.pts, false, 6);
      for (let k = 0; k < 5; k++) W(any({ basket: r() < 0.7, load: pick(['#f2d040', '#5c9a3c', '#c8a45a', '#f08a2e', null]), hat: r() < 0.3 }), path, (path.len / 5) * k * 2 + r() * 6, 0.8 + r() * 0.2, { hours: i ? [6, 18.8] : [5.6, 19.5] });
    }
    // ---------------------------------------------------------------- the town
    for (const rd of P.roads.filter((q2) => !q2.dirt && !q2.walk)) {
      const path = P2(rd.pts, false), n = Math.max(1, Math.round(path.len / 26));
      for (let k = 0; k < n; k++) W(any({ bag: r() < 0.4 ? pick(['#d8b56c', '#b82532', '#3f87c8']) : null, goods: r() < 0.1 ? pick(['#f2d040', '#f08a2e']) : null }), path, r() * path.len * 2, 0.85 + r() * 0.25, { hours: [5.8, 21.5] });
    }
    for (const b of P.big.filter((q2) => q2.kind === 'tea' || q2.kind === 'restaurant')) for (const lx of [-3, 0, 3]) {
      const [x, z] = local(b, lx, -1.9);
      still(folk(), 'bench', x, z, b.rot + Math.PI + (r() - 0.5) * 0.6, { hours: b.kind === 'tea' ? [5.5, 21] : [11, 22.5], y: groundY(x, z) + 0.25 });
    }
    const mk = P.big.find((b) => b.kind === 'market');
    if (mk) {
      for (let lx = -5.5; lx <= 5.5; lx += 2.2) for (const lz of [-2.2, 1.8]) if (r() < 0.75) {
        const [x, z] = local(mk, lx, lz);
        still(lady({ goods: r() < 0.3 ? pick(['#f2d040', '#f08a2e', '#5c9a3c']) : null }), 'vend', x, z, mk.rot + (lz < 0 ? 0 : Math.PI), { hours: [5, 17.5] });
      }
      const aisle = P2([local(mk, -7, 0), local(mk, 7, 0)]);
      for (let i = 0; i < 6; i++) W(any({ bag: pick(['#d8b56c', '#b82532', '#e06a4a']) }), aisle, r() * 30, 0.45, { hours: [5.5, 17] });
    }
    // the night market and the quay
    for (const n of P.night) {
      const [x, z] = local(n, 0, 1.6);
      still(any(), 'vend', x, z, n.rot + Math.PI, { hours: [17.2, 23.6] });
    }
    const quay = P2(P.quay.map(([x, z]) => [x + 2.5, z]), false, 3);
    for (let i = 0; i < 14; i++) W(any({ hat: r() < 0.1 }), quay, (quay.len / 14) * i * 2 + r() * 3, 0.7 + r() * 0.2, { hours: i < 6 ? [6, 9.5] : [16.5, 23] });
    // the pagoda and the church
    const pg = P.big.find((b) => b.kind === 'pagoda'), ch = P.big.find((b) => b.kind === 'church');
    if (pg) for (let i = 0; i < 4; i++) {
      const a = i * 1.6, x = pg.x + Math.sin(a) * 4.6, z = pg.z + Math.cos(a) * 4.6;
      still(lady({ sash: '#e8c070' }), 'kneel', x, z, a + Math.PI, { hours: [5.5, 20] });
    }
    if (ch) for (let i = 0; i < 3; i++) {
      const [x, z] = local(ch, (i - 1) * 1.2, 9.5);
      still(any(), 'look', x, z, ch.rot + Math.PI, { hours: [7, 11] });
    }
    // ---------------------------------------------------------------- the jade market
    for (const s of P.jade) {
      // the dealer behind the counter of rough stones; a buyer before it with a torch
      const [x, z] = local(s, 0, -0.4), [bx, bz] = local(s, (r() - 0.5) * 2, -3.2);
      still(any(), 'vend', x, z, s.rot + Math.PI, { hours: [6, 18.5] });
      if (r() < 0.8) still(folk({ torch: true, bag: '#b82532' }), 'torch', bx, bz, s.rot, { hours: [7, 18] });
    }
    for (const w of P.works) {
      const [x, z] = local(w, -1, -2.2);
      still(folk({ tool: true }), 'carve', x, z, w.rot, { hours: [7, 19] });
    }
    const jh = P.big.find((b) => b.kind === 'jadehall');
    if (jh) {
      const loop = P2([local(jh, -9, 7.5), local(jh, 9, 7.5), local(jh, 9, -7.5), local(jh, -9, -7.5)], true, 3);
      for (let i = 0; i < 6; i++) W(any({ bag: '#315d89' }), loop, (loop.len / 6) * i, 0.55, { hours: [8, 17.5] });
    }
    // ---------------------------------------------------------------- the platform
    const st = P.station;
    this.platform = [];
    for (let i = 0; i < 10; i++) {
      const [x, z] = local(st, -11 + i * 2.4, -0.4 + (i % 2) * 0.5);
      this.platform.push(still(any({ bag: r() < 0.6 ? pick(['#b82532', '#315d89', '#d8b56c']) : null, basket: r() < 0.2 }), 'look', x, z, st.rot + Math.PI, { y: groundY(x, z) + 0.6, hours: [5, 22.5], pax: true, hx: x, hz: z }));
    }
    // ---------------------------------------------------------------- the Manau ground
    const MN = P.manau;
    this.dancers = [];
    this.dance = { n: 40, on: true, paused: false, troupe: 0, t: 0, speed: 0.55, beat: 0 };
    this.rings = RINGS.map((g) => {
      const pts = [];
      for (let i = 0; i < 360; i++) {
        const a = (i / 360) * Math.PI * 2, R = g.R + g.A * Math.sin(a * g.k + g.ph);
        pts.push([MN.x + Math.cos(-a) * R, MN.z + Math.sin(-a) * R]);
      }
      return new Path(pts, true);
    });
    for (let i = 0; i < MAX_DANCERS; i++) {
      const T = TROUPES[0];
      const a = this.add({ parts: humanParts({ kind: 'manau', T, skin: pick(SKIN), woman: i % 3 !== 1, lead: false }), mode: 'dance', x: MN.x, z: MN.z, yaw: 0, s: S * (0.94 + r() * 0.1), ph: r() * 9, i, slot: -1 });
      this.dancers.push(a);
    }
    // the leaders, one per ring
    this.leaders = RINGS.map((g, i) => this.add({ parts: humanParts({ kind: 'manau', T: TROUPES[0], skin: pick(SKIN), lead: true }), mode: 'dance', x: MN.x, z: MN.z, yaw: 0, s: S * 1.04, ph: r() * 9, lead: i, slot: -1 }));
    // the band on the stage: two great drums, gongs, cymbals; the crowd on the stand
    const sg = P.big.find((b) => b.kind === 'stage'), sd = P.big.find((b) => b.kind === 'stand');
    this.band = [];
    if (sg) for (let i = 0; i < 4; i++) {
      const [x, z] = local(sg, -2.4 + i * 1.6, 0.4);
      this.band.push(still(folk({ top: '#1d1b1e', wrap: '#b82532' }), i < 2 ? 'drum' : 'gong', x, z, sg.rot, { y: (sg.top ?? groundY(x, z)) + 0.75, fest: true, k: i }));
    }
    if (sd) for (let i = 0; i < 18; i++) {
      const [x, z] = local(sd, -7.5 + (i % 9) * 1.9, -1.2 + Math.floor(i / 9) * 1.4);
      still(any(), 'bench', x, z, sd.rot, { y: (sd.top ?? groundY(x, z)) + 0.5 + Math.floor(i / 9) * 0.7, fest: true });
    }
    this.count = this.actors.length;

    // ---------------------------------------------------------------- birds
    // hornbills: a pair or three crossing the valley on slow heavy wingbeats
    this.flocks = [{ t: 4, dir: 0.6, next: 8, y: 52, T: 46, off: -30 }, { t: 30, dir: 2.4, next: 14, y: 40, T: 52, off: 40 }];
    for (let i = 0; i < 6; i++) this.add({ parts: birdParts('hornbill'), mode: 'fly', f: i < 3 ? 0 : 1, i: i % 3, x: 0, z: 0, yaw: 0, s: 0.9, ph: r() * 6 });
    // egrets stand along the banks and fly off when startled; hens peck round the houses
    this.doves = [];
    for (let t = 0, n = 0; n < 16 && t < 4000; t++) {
      const x = -150 + r() * 300, z = -150 + r() * 300, rv = nearestRiver(x, z);
      if (rv.e < 0.5 || rv.e > 3 || terrainY(x, z) < SEA + 0.3 || isOcc(x, z) === 2) continue;
      const h = new V(x, Math.max(terrainY(x, z), SEA + TIDE * 0.2), z);
      this.doves.push(this.add({ parts: birdParts('egret'), mode: 'dove', home: h, peck: 0, hx: x, hz: z, tx: x, tz: z, wait: r() * 5, x, y: h.y, z, yaw: r() * 6, s: 0.6, ph: r() * 6, t: 1, i: n++, egret: true }));
    }
    for (const [i, h] of houses.entries()) if (i % 3 === 2) for (let k = 0; k < 3; k++) {
      const x = h.x + Math.sin(h.rot) * 5 + (r() - 0.5) * 3, z = h.z + Math.cos(h.rot) * 5 + (r() - 0.5) * 3, hm = new V(x, groundY(x, z), z);
      this.doves.push(this.add({ parts: birdParts('hen'), mode: 'dove', home: hm, peck: 1, hen: true, hx: x, hz: z, tx: x, tz: z, wait: r() * 5, x, y: hm.y, z, yaw: r() * 6, s: 0.42, ph: r() * 6, t: 1, i: 100 + k }));
    }
    this.rest = 24;

    const total = this.actors.reduce((n, a) => n + a.parts.length, 0);
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'people and birds';
    let k = 0;
    const col = new THREE.Color();
    for (const a of this.actors) {
      a.k0 = k;
      for (const p of a.parts) {
        mesh.setColorAt(k++, col.set(p.c));
        p.m = new M().compose(new V(...p.p), q.setFromEuler(e.set(p.rx || 0, 0, p.rz || 0)), new V(...p.s));
      }
    }
    scene.add(mesh);
    this.mesh = mesh;
    this.bones = Array.from({ length: 12 }, () => new M());
    this.walkers = this.actors.filter((a) => a.mode === 'walk');
    this.o = {};
    this.layout();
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

  // ---------------------------------------------------------------- the dance
  /** share the dancers out over the rings: the outer ring first, each line behind its leader */
  layout() {
    const D = this.dance, n = Math.min(MAX_DANCERS, Math.max(0, Math.round(D.n)));
    const caps = this.rings.map((p) => Math.floor(p.len / 1.12) - 1);
    let left = n;
    this.lines = this.rings.map((p, i) => {
      const k = Math.min(left, caps[i], i === 0 ? caps[0] : Infinity);
      left -= k;
      // a few dancers make a short line with room between them; a full ring closes up
      const gap = k ? Math.max(1.12, Math.min(1.5, (p.len - 3) / (k + 1))) : 1.4;
      return { k, gap, path: p };
    });
    // a short troupe: split it into two lines on the outer ring so it winds like a snake
    let j = 0;
    this.lines.forEach((L, i) => {
      for (let s = 0; s < L.k; s++) {
        const a = this.dancers[j++];
        a.ring = i, a.slot = s + 1;
      }
    });
    for (; j < MAX_DANCERS; j++) this.dancers[j].slot = -1;
    this.leaders.forEach((l, i) => (l.slot = this.lines[i].k ? 0 : -1));
  }
  setCount(n) {
    this.dance.n = n;
    this.layout();
  }
  /** a new troupe takes the ground: their colours replace the others' */
  setTroupe(t) {
    const T = TROUPES[(this.dance.troupe = t % TROUPES.length)], col = new THREE.Color();
    for (const a of [...this.dancers, ...this.leaders]) a.parts.forEach((p, i) => {
      if (p.tag && T[p.tag]) this.mesh.setColorAt(a.k0 + i, col.set(T[p.tag]));
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
  /** where a dancer of this line and slot is along its ring */
  spot(a) {
    const L = this.lines[a.lead ?? a.ring];
    return this.dance.t * this.dance.speed - a.slot * L.gap;
  }
  /** the dancer nearest to a point, for clicks */
  nearestDancer(x, z, R = 3) {
    let best = null, bd = R;
    for (const a of [...this.leaders, ...this.dancers]) {
      if (a.slot < 0 || a.hide > 0.5) continue;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bd) (bd = d), (best = a);
    }
    return best;
  }

  /** is this one out and about now: by the hour; a few go home in heavy rain */
  there(a, st) {
    if (a.fest) return st.dance > 0.5 && (st.fest || this.dance.n > 60);
    const h = a.hours ? st.hour > a.hours[0] && st.hour < a.hours[1] : st.hour > 5 && st.hour < 22;
    return h && !(a.mode === 'plant' && st.rain > 0.6) && !(a.mode === 'weave' && st.rain > 0.8);
  }
  pace(a, dt, st) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    let v = a.speed, side = 0;
    for (const b of this.walkers) {
      if (b === a || b.hide > 0.5) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) + Math.abs(dz) > 4) continue;
      const ahead = dx * fx + dz * fz, d = Math.hypot(dx, dz), facing = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
      if (ahead < 0) continue;
      if (facing < -0.3) side = 0.4 * a.s;
      else if (d < 1.4 && Math.abs(dx * fz - dz * fx) < 0.5) v = Math.min(v, b.v * 0.7);
    }
    if (a.grade) v *= 1 - Math.min(0.28, Math.abs(a.grade) * 0.5);
    a.v += (v * (1 - st.thick * 0.2) - a.v) * Math.min(1, dt * 4);
    a.off += (side - a.off) * Math.min(1, dt * 1.6);
  }
  land(a, d, k, out) {
    const o = a.path.at(d, out || {}), c = Math.cos(o.yaw), s = Math.sin(o.yaw), q2 = (k ? 0.3 : -0.3) * a.s - a.off;
    const x = o.x + c * q2, z = o.z - s * q2;
    return { x, y: groundY(x, z), z, yaw: o.yaw };
  }
  /** feet are planted in the world and stay there until they are lifted again */
  stride(a, go, dt) {
    const L = 1.2 * a.s;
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
    }
    const F = a.feet[a.k], t = a.f, u = t * t * (3 - 2 * t);
    F.x = F.from.x + (F.to.x - F.from.x) * u;
    F.z = F.from.z + (F.to.z - F.from.z) * u;
    F.yaw = F.to.yaw;
    const rise = Math.max(F.from.y, F.to.y) - F.from.y, fall = F.to.y - F.from.y;
    F.y = F.from.y + (fall > 0 ? fall * Math.min(1, t * 1.9) : fall * Math.max(0, t * 2 - 1)) + Math.sin(Math.PI * t) * (0.2 + rise * 0.16);
  }

  /** st: { hour, night, rain, snow, thick, wind, dance (0..1 on), fest, train } */
  update(dt, time, st) {
    const wantUmb = Math.max(st.rain, st.snow * 0.9) > 0.25 ? 1 : 0;
    this.umb += (wantUmb - this.umb) * Math.min(1, dt * 1.5);
    for (const f of this.flocks) {
      f.t += dt;
      if (f.t > f.T + f.next && st.night < 0.5) (f.t = 0), (f.dir = this.r() * 6.28), (f.next = 10 + this.r() * 20);
    }
    if ((this.rest -= dt) < 0) (this.rest = 30 + this.r() * 30), st.night < 0.6 && st.rain < 0.3 && this.startle(this.doves[0]?.hx ?? 0, 0, this.doves[0]?.hz ?? 0, 14);
    const D = this.dance;
    if (!D.paused && st.dance > 0.5) D.t += dt;
    D.beat = D.t * D.speed / 1.2;
    const hurry = 1 + st.rain * 0.2, wind = Math.min(1.6, st.wind);
    // passengers: when the train stands with its doors open, the platform empties into it
    const tr = st.train;
    let k = 0;
    const B = this.bones;
    for (const a of this.actors) {
      let hip = HIP, torso = 0, head = 0, look = 0, aL = 0, aR = 0, zL = 0.07, zR = -0.07, lL = 0, lR = 0, yL = 0, yR = 0, yaw = a.yaw, sway = 0.06, planted = false;
      let umb = this.umb;
      const t = time + a.ph;
      let size = a.s;
      if (a.mode === 'walk') {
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
        const w = Math.cos(a.f * Math.PI) * (a.k ? 1 : -1);
        aL = w * 0.46;
        aR = -w * 0.46;
        hip = HIP - 0.04 + Math.sin(a.f * Math.PI) * 0.07;
        torso = 0.05 + Math.max(0, a.grade || 0) * 0.22;
        look = Math.sin(t * 0.5) * 0.2;
        yaw += w * 0.05;
        sway = 0.12 + w * 0.1;
        planted = true;
      } else if (a.mode === 'dance') {
        const on = a.slot >= 0 && st.dance > 0.5;
        a.hide = (a.hide ?? 1) + ((on ? 0 : 1) - (a.hide ?? 1)) * Math.min(1, dt * 1.6);
        size *= 1 - a.hide;
        if (a.slot >= 0) {
          const L = this.lines[a.lead ?? a.ring], d = this.spot(a), o = L.path.at(d, this.o);
          a.x = o.x, a.z = o.z, a.y = groundY(o.x, o.z);
          a.yaw += angDiff(o.yaw, a.yaw) * Math.min(1, dt * 6);
          yaw = a.yaw;
          // the Manau step: forward on one foot, a little dip, forward on the other; the arms
          // swing up and down together with a fan or a cloth in each hand
          const moving = !D.paused, ph = (d / 1.2) * Math.PI;
          const s = moving ? Math.sin(ph) : 0, c = moving ? Math.cos(ph) : 1;
          lL = s * 0.42, lR = -s * 0.42;
          hip = HIP - 0.05 - Math.abs(s) * 0.06;
          const arm = moving ? -0.55 - Math.cos(ph * 0.5) * 0.65 : -0.15 + Math.sin(t) * 0.03;
          aL = arm - 0.1, aR = arm + (a.lead !== undefined ? -0.5 : 0.1);
          zL = 0.3 + Math.max(0, -arm) * 0.15, zR = -zL;
          torso = 0.08 + Math.abs(c) * 0.04;
          yaw += s * 0.16;
          look = s * 0.18;
          umb = 0;
          if (a.lead !== undefined) (aR = -1.6 - Math.sin(t * 2) * 0.2), (zR = -0.2); // the leader's arm held high
        }
      } else if (a.mode === 'drum' || a.mode === 'gong') {
        // the beat of the dance: big drums on each step, gongs on every other
        const ph = D.beat * Math.PI * 2 + a.k * 0.4, hit = Math.max(0, Math.sin(ph)) ** 3;
        if (a.mode === 'drum') (aL = -0.8 - hit * 0.7), (aR = -0.8 - Math.max(0, Math.sin(ph + Math.PI)) ** 3 * 0.7), (zL = 0.4), (zR = -0.4), (torso = 0.15);
        else (aR = -1.1 - Math.max(0, Math.sin(ph * 0.5)) ** 3 * 0.6), (aL = -0.9), (zL = 0.2);
        umb = 0;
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
      } else if (a.mode === 'weave') {
        // sitting with legs out, leaning back on the strap; the hands pass the shuttle across
        const c = Math.sin(t * 1.6);
        hip = 0.62, lL = lR = -1.5, yL = -0.08, yR = 0.08, torso = -0.12 + Math.max(0, c) * 0.05;
        aL = -1.05 + c * 0.12, aR = -1.05 - c * 0.12, zL = 0.2 + c * 0.2, zR = -0.2 + c * 0.2, head = 0.22, umb = 0;
      } else if (a.mode === 'plant') {
        // bent double, pressing the seedlings in, a step back now and then
        const c = Math.sin(t * 2.2);
        hip = HIP - 0.2, lL = 0.2, lR = -0.15, torso = 1.15 + c * 0.05, head = -0.4;
        aL = -0.3 + c * 0.35, aR = -0.3 - c * 0.35, zL = 0.15, zR = -0.15, umb = 0;
      } else if (a.mode === 'feed') {
        const c = (t * 0.6) % 1, fling = c < 0.2 ? c / 0.2 : 0;
        aL = -0.9, zL = 0.35, aR = -0.6 - fling * 1.1, zR = -0.3 - fling * 0.4, torso = 0.1, look = Math.sin(t * 0.4) * 0.4, umb = 0;
      } else if (a.mode === 'torch') {
        // shining a torch through the skin of a rough stone, bent close to look
        aR = -1.35 + Math.sin(t * 0.7) * 0.1, zR = 0.15, aL = -1.0, zL = 0.35, torso = 0.32, head = 0.2, look = Math.sin(t * 0.3) * 0.2, umb = 0;
      } else if (a.mode === 'carve') {
        const c = Math.sin(t * 5);
        hip = 1.5, lL = -1.18, lR = -1.24, torso = 0.35, head = 0.3, aL = -1.2 + c * 0.05, aR = -1.15 + c * 0.12, zL = 0.25, zR = -0.25, umb = 0;
      } else if (a.mode === 'bench') {
        hip = 1.5, lL = -1.18, lR = -1.24, yL = -0.08, yR = 0.08, torso = -0.05, aL = aR = -0.55, look = Math.sin(t * 0.3) * 0.6;
        if (a.fest) (aL = aR = -0.6 - Math.max(0, Math.sin(D.beat * Math.PI * 2)) * 0.5), (zL = 0.4), (zR = -0.4);
      } else if (a.mode === 'vend') {
        const c = Math.sin(t * 1.3);
        hip = 0.7, lL = lR = -2.05, yL = -0.3, yR = 0.3, torso = 0.38 + c * 0.05, head = -0.15;
        aL = -0.9 + Math.max(0, c) * 0.5, aR = -1.1 + Math.sin(t * 2.1) * 0.35, zL = 0.3, zR = -0.3, look = Math.sin(t * 0.4) * 0.5, umb = 0;
      } else if (a.mode === 'look') {
        aL = aR = 0.35;
        zL = -0.25, zR = 0.25;
        look = Math.sin(t * 0.23) * 0.7;
        if (a.pax) this.passenger(a, dt, tr);
        if (a.going) {
          // walking to or from a door
          const ph2 = a.walkPh = (a.walkPh || 0) + dt * 5;
          lL = Math.sin(ph2) * 0.45, lR = -lL, aL = -lL * 0.8, aR = lL * 0.8, zL = 0.07, zR = -0.07;
          yaw = a.yaw;
        }
      }
      if (a.mode !== 'walk' && a.mode !== 'fly' && a.mode !== 'dove' && a.mode !== 'dance') {
        const there = this.there(a, st) && !a.gone;
        a.hide = (a.hide ?? (there ? 0 : 1)) + ((there ? 0 : 1) - (a.hide ?? 1)) * Math.min(1, dt * (a.pax ? 3 : 0.8));
        size *= 1 - a.hide;
      }

      const root = B[0];
      if (a.mode === 'fly') this.bird(a, this.flocks[a.f], t, B);
      else if (a.mode === 'dove') this.dove(a, dt, t, B);
      else {
        root.compose(new V(a.x, a.y, a.z), q.setFromEuler(e.set(0, yaw, 0)), new V(size, size, size));
        bone(B[1], root, 0, hip, 0, torso, 0, a.mode === 'walk' ? Math.cos(a.f * Math.PI) * (a.k ? 1 : -1) * 0.03 : 0);
        bone(B[2], B[1], 0, TOR, 0, head, look);
        const arm = umb > 0.02 ? aR + (-1.1 - aR) * umb : aR;
        bone(B[3], B[1], -0.76, TOR - 0.12, 0, aL, 0, zL);
        bone(B[4], B[1], 0.76, TOR - 0.12, 0, arm, 0, zR);
        if (planted) {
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
        const fl = Math.sin(t * (2.2 + wind)) * (0.05 + wind * 0.09);
        bone(B[10], B[1], 0, 0.12, -0.42, sway - torso * 0.6 + wind * 0.06 + fl, 0, fl * 0.5);
        // the basket rides on the back
        bone(B[11], B[1], 0, 0.95, -0.85, 0.08);
      }
      for (const p of a.parts) {
        if (p.tag === 'umb') XF.makeScale(p.s[0] * umb, p.s[1] * umb, p.s[2] * umb).setPosition(p.p[0], p.p[1], p.p[2]).premultiply(B[p.b]);
        else XF.multiplyMatrices(B[p.b], p.m);
        this.mesh.setMatrixAt(k++, XF);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** one waiting passenger: to the nearest door when the train stands, then gone; back later */
  passenger(a, dt, tr) {
    if (tr && tr.open) {
      if (!a.going && !a.gone && !a.door) {
        let bd = 1e9;
        for (const d of tr.doors) {
          const k = Math.hypot(d[0] - a.x, d[1] - a.z);
          if (k < bd) (bd = k), (a.door = d);
        }
        a.going = true;
        a.wait = this.r() * 1.5;
      }
    }
    if (a.going) {
      if ((a.wait -= dt) > 0) return;
      const tx = a.gone ? a.hx : a.door[0], tz = a.gone ? a.hz : a.door[1], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
      a.yaw = Math.atan2(dx, dz);
      if (d < 0.2) {
        a.going = false;
        if (!a.gone) a.gone = true; // aboard
      } else (a.x += (dx / d) * Math.min(d, dt * 1.1)), (a.z += (dz / d) * Math.min(d, dt * 1.1));
    }
    // when the train has gone, new people come up onto the platform
    if (a.gone && (!tr || !tr.here)) {
      a.gone = false;
      a.door = null;
      a.x = a.hx, a.z = a.hz;
      a.yaw = PLAN.station.rot + Math.PI;
    }
  }
  /** those that sit near a point start up */
  startle(x, y, z, R = 13) {
    let n = 0;
    for (const a of this.doves) if (a.t >= 1 && Math.hypot(a.home.x - x, a.home.z - z) < R) (a.t = -n++ * 0.05), (a.turn = this.r()), (a.dur = a.hen ? 2 : 16), (a.far = false);
    return n;
  }

  wings(a, B, x, y, z, yaw, pitch, s, flap) {
    B[0].compose(new V(x, y, z), q.setFromEuler(e.set(pitch, yaw, 0, 'YXZ')), new V(s, s, s));
    B[1].copy(B[0]);
    bone(B[3], B[0], -0.16, 0.08, 0, 0, 0, -flap);
    bone(B[4], B[0], 0.16, 0.08, 0, 0, 0, flap);
  }
  bird(a, f, t, B) {
    const p = (f.t / f.T) * 2 - 1;
    const row = a.i, side = a.i % 2 ? 1 : -1;
    const dx = Math.sin(f.dir), dz = Math.cos(f.dir);
    const along = p * 235 - row * 7, across = side * row * 5 + Math.sin(t * 0.5) * 1.5 + f.off;
    a.x = dx * along + dz * across;
    a.z = dz * along - dx * across;
    a.y = Math.max(f.y, Math.abs(a.x) < 158 && Math.abs(a.z) < 158 ? groundY(a.x, a.z) + 16 : 0);
    a.ly = (a.ly ?? a.y) + (a.y - (a.ly ?? a.y)) * 0.02;
    a.yaw = f.dir;
    const s = Math.abs(p) <= 1 ? a.s * Math.min(1, (1 - Math.abs(p)) * 9) : 0;
    // hornbills: a few slow heavy beats, then a long glide
    const glide = Math.sin(t * 0.7) > 0.2;
    this.wings(a, B, a.x, a.ly + Math.sin(p * 2.4) * 4, a.z, f.dir, 0, s, glide ? 0.08 : Math.sin(t * 5.5) * 0.7 + 0.1);
    a.p = a.p || new V();
    a.p.set(a.x, a.ly, a.z);
  }
  /** egrets: up from the bank, a slow round over the river and back; hens: a flutter */
  dove(a, dt, t, B) {
    if (a.t < 1) a.t = Math.min(1, a.t + dt / (a.dur || 16));
    const h = a.home;
    if (a.t <= 0 || a.t >= 1) {
      let m = 0;
      if (a.peck) {
        if ((a.wait -= dt) < 0) {
          a.wait = 1 + this.r() * 4;
          const an = this.r() * 6.28, l = this.r() * 3;
          const x = a.hx + Math.cos(an) * l, z = a.hz + Math.sin(an) * l;
          if (isOcc(x, z) !== 1 || a.hen) (a.tx = x), (a.tz = z);
        }
        const dx = a.tx - h.x, dz = a.tz - h.z, d = Math.hypot(dx, dz);
        if (d > 0.1) (m = 1), (h.x += (dx / d) * Math.min(d, dt * 1.1)), (h.z += (dz / d) * Math.min(d, dt * 1.1)), (h.y = groundY(h.x, h.z)), (a.yaw += angDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 9));
      }
      const peck = m ? Math.max(0, Math.sin(t * 14)) * 0.2 : Math.max(0, Math.sin(t * (a.egret ? 1.5 : 5))) * Math.max(0, Math.sin(t * 0.7)) * (a.egret ? 0.8 : 1.3);
      this.wings(a, B, h.x, h.y + (a.egret ? 0.9 : 0.12), h.z, a.yaw, peck * 0.5, a.s, -0.05);
      bone(B[3], B[0], 0.1, 0.02, 0, 0, 0, 1.25), bone(B[4], B[0], -0.1, 0.02, 0, 0, 0, -1.25);
      a.px = h.x, a.py = h.y, a.pz = h.z;
      a.x = h.x, a.y = h.y, a.z = h.z;
      return;
    }
    const p = a.t, u = Math.min(1, Math.min(p, 1 - p) * 4.2), k = u * u * (3 - 2 * u);
    let x, y, z;
    if (a.hen) (x = h.x + Math.sin(p * 9) * 0.6 * k), (z = h.z + Math.cos(p * 9) * 0.6 * k), (y = h.y + Math.sin(p * Math.PI) * 1.2);
    else {
      const an = p * 6.28 + (a.turn || 0) * 6;
      x = h.x + (Math.sin(an) * 22) * k, z = h.z + (1 - Math.cos(an)) * 14 * k, y = h.y + (8 + Math.sin(an * 2) * 3) * k;
    }
    const dx = x - a.px, dz = z - a.pz, dy = y - a.py;
    if (Math.hypot(dx, dz) > 1e-4) a.dir = Math.atan2(dx, dz);
    a.px = x, a.py = y, a.pz = z;
    a.x = x, a.y = y, a.z = z;
    this.wings(a, B, x, y, z, a.dir || 0, -Math.max(-0.5, Math.min(0.5, dy / Math.max(1e-3, Math.hypot(dx, dz)))) * 0.7, a.s * 1.2, Math.sin(t * (a.hen ? 24 : 6)) * 0.8 + 0.1);
  }
}
const SC = new V();
