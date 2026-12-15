// The animals of the Kachin hills, built like the people from coloured boxes on small skeletons:
// a working elephant with its mahout that goes down to bathe in the Mali Kha, water buffalo on the
// terraces and in the shallows, barking deer and wild boar in the forest, squirrels running up the
// trunks, macaques in the crowns, peacocks that open their tails, and fish that jump in the rivers.
// Each keeps to its own ground, walks from place to place, grazes, rests, flees when startled, and
// keeps its distance from the others.
import * as THREE from 'three';
import { unitBox, voxMat, rng, G } from './voxel.js';
import { groundY, terrainY, slopeAt, isOcc, isSolid, kindAt, K, SEA, LO, HI } from './terrain.js';
import { nearestRiver, VILLAGE, FIELDS, MANAU, RIVERS, PEBBLES } from './layout.js';

const V = THREE.Vector3, M = THREE.Matrix4;
const q = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new M(), ONE = new V(1, 1, 1), XF = new M();
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function bone(out, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
  tmp.compose(new V(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), ONE);
  return out.multiplyMatrices(parent, tmp);
}
// bones: 0 root, 1 body, 2 head, 3 tail, 4-7 legs (front left, front right, back left, back right), 8 rider
function quad(o) {
  const P = [], add = (b, s, p, c, tag) => P.push({ b, s, p, c, tag });
  const { L, W, H, leg, c, c2 = c, c3 = c } = o;
  add(1, [W, H, L], [0, 0, 0], c);
  if (o.hump) add(1, [W * 0.8, H * 0.3, L * 0.4], [0, H * 0.55, L * 0.15], c2);
  for (let i = 0; i < 4; i++) {
    add(4 + i, [o.legW, leg, o.legW], [0, -leg / 2, 0], c2);
    add(4 + i, [o.legW * 1.1, o.legW * 0.4, o.legW * 1.2], [0, -leg + 0.05, 0.03], c3);
  }
  for (const p of o.head) add(2, ...p);
  for (const p of o.tail || []) add(3, ...p);
  for (const p of o.extra || []) add(...p);
  return P;
}
const KINDS = {
  elephant: {
    size: 1, speed: 1.1, r: 2.4, legH: 2.1, L: 4.6, n: 2,
    parts: () => quad({
      L: 4.6, W: 2.6, H: 2.6, leg: 2.1, legW: 0.95, c: '#7d756f', c2: '#716a64', c3: '#5f5853',
      head: [[[1.7, 1.9, 1.3], [0, 0.4, 0.6], '#7d756f'], [[2.9, 2.2, 0.2], [0, 0.4, 0.1], '#857c76'], // the head and the ears
        [[0.5, 1.6, 0.5], [0, -0.7, 1.15], '#756e68'], [[0.4, 1.2, 0.4], [0, -1.9, 1.25], '#6e6761'], // the trunk
        [[0.16, 0.16, 0.7], [0.45, -0.3, 1.3], '#f2ead6'], [[0.16, 0.16, 0.7], [-0.45, -0.3, 1.3], '#f2ead6'], [[0.14, 0.14, 0.05], [0.55, 0.7, 1.26], '#241a18'], [[0.14, 0.14, 0.05], [-0.55, 0.7, 1.26], '#241a18']],
      tail: [[[0.14, 1.4, 0.14], [0, -0.7, 0], '#5f5853']],
      // the mahout on its neck, in a green longyi and a red turban, and a blanket
      extra: [[1, [2.0, 0.2, 1.6], [0, 1.4, 0.9], '#b82532'], [1, [2.06, 0.1, 1.66], [0, 1.32, 0.9], '#d5a54b'],
        [8, [0.6, 0.7, 0.4], [0, 0.35, 0], '#f3ecdc'], [8, [0.4, 0.4, 0.4], [0, 0.95, 0], '#c98f63'], [8, [0.46, 0.22, 0.46], [0, 1.2, 0], '#b82532'], [8, [0.3, 0.6, 0.6], [0.35, -0.1, 0], '#32704c'], [8, [0.3, 0.6, 0.6], [-0.35, -0.1, 0], '#32704c']],
    }),
  },
  buffalo: {
    size: 0.6, speed: 0.9, r: 1.4, legH: 1.0, L: 2.6, n: 6,
    parts: () => quad({
      L: 2.6, W: 1.3, H: 1.2, leg: 1.0, legW: 0.38, c: '#4a4744', c2: '#3c3a38', c3: '#2a2826',
      head: [[[0.8, 0.8, 0.9], [0, 0.1, 0.5], '#4a4744'], [[0.6, 0.4, 0.3], [0, -0.1, 0.95], '#6a6460'],
        [[0.9, 0.18, 0.2], [0.6, 0.45, 0.4], '#c9bca4'], [[0.9, 0.18, 0.2], [-0.6, 0.45, 0.4], '#c9bca4'], [[0.2, 0.3, 0.2], [1.0, 0.65, 0.3], '#c9bca4'], [[0.2, 0.3, 0.2], [-1.0, 0.65, 0.3], '#c9bca4']],
      tail: [[[0.1, 0.9, 0.1], [0, -0.45, 0], '#2a2826']],
    }),
  },
  deer: {
    size: 0.5, speed: 1.6, r: 1, legH: 1.0, L: 1.6, n: 5, shy: 14,
    parts: () => quad({
      L: 1.6, W: 0.7, H: 0.8, leg: 1.0, legW: 0.18, c: '#a86a3a', c2: '#97602f', c3: '#3a2a20',
      head: [[[0.32, 0.9, 0.34], [0, 0.4, 0.2], '#a86a3a'], [[0.4, 0.38, 0.6], [0, 0.95, 0.4], '#a86a3a'], [[0.14, 0.14, 0.14], [0, 0.9, 0.72], '#241a18'],
        [[0.08, 0.6, 0.08], [0.16, 1.4, 0.3], '#c9b48a'], [[0.08, 0.6, 0.08], [-0.16, 1.4, 0.3], '#c9b48a'], [[0.2, 0.24, 0.06], [0.24, 1.1, 0.2], '#a86a3a'], [[0.2, 0.24, 0.06], [-0.24, 1.1, 0.2], '#a86a3a']],
      tail: [[[0.2, 0.3, 0.12], [0, -0.1, 0], '#f4efe4']],
    }),
  },
  boar: {
    size: 0.45, speed: 1.2, r: 0.9, legH: 0.55, L: 1.5, n: 4, shy: 10,
    parts: () => quad({
      L: 1.5, W: 0.8, H: 0.9, leg: 0.55, legW: 0.22, c: '#3d3430', c2: '#2f2824', c3: '#1d1916', hump: true,
      head: [[[0.6, 0.6, 0.7], [0, 0, 0.35], '#3d3430'], [[0.34, 0.3, 0.3], [0, -0.1, 0.8], '#6a5a52'], [[0.06, 0.2, 0.06], [0.2, 0.02, 0.85], '#f2ead6'], [[0.06, 0.2, 0.06], [-0.2, 0.02, 0.85], '#f2ead6'],
        [[0.16, 0.24, 0.1], [0.24, 0.38, 0.2], '#2f2824'], [[0.16, 0.24, 0.1], [-0.24, 0.38, 0.2], '#2f2824']],
      tail: [[[0.06, 0.4, 0.06], [0, -0.2, 0], '#1d1916']],
    }),
  },
  peacock: {
    size: 0.5, speed: 0.6, r: 0.8, legH: 0.7, L: 0.8, n: 3, bird: true,
    parts: () => quad({
      L: 0.8, W: 0.5, H: 0.55, leg: 0.7, legW: 0.08, c: '#1e5fa8', c2: '#8a8070', c3: '#8a8070',
      head: [[[0.18, 0.7, 0.18], [0, 0.35, 0.25], '#1e6fb8'], [[0.24, 0.26, 0.3], [0, 0.75, 0.32], '#1e6fb8'], [[0.06, 0.06, 0.16], [0, 0.72, 0.52], '#3a3530'],
        [[0.04, 0.2, 0.04], [0, 1.0, 0.3], '#1e6fb8'], [[0.1, 0.06, 0.06], [0, 1.1, 0.3], '#2a9a8a']],
      // the train of feathers: lies along the ground, opens to a great fan
      tail: [[[0.5, 0.1, 1.8], [0, 0, -0.9], '#2a8a5a', 'fan'], [[1.0, 0.08, 1.5], [0, 0.02, -1.0], '#2f9a6a', 'fan'], [[1.5, 0.06, 1.0], [0, 0.04, -1.2], '#3aa878', 'fan'],
        [[0.2, 0.09, 0.2], [0, 0.07, -1.5], '#d5a54b', 'fan'], [[0.2, 0.09, 0.2], [0.45, 0.07, -1.3], '#d5a54b', 'fan'], [[0.2, 0.09, 0.2], [-0.45, 0.07, -1.3], '#d5a54b', 'fan'],
        [[0.12, 0.1, 0.12], [0, 0.08, -1.5], '#1d3f8a', 'fan'], [[0.12, 0.1, 0.12], [0.45, 0.08, -1.3], '#1d3f8a', 'fan'], [[0.12, 0.1, 0.12], [-0.45, 0.08, -1.3], '#1d3f8a', 'fan']],
    }),
  },
  squirrel: {
    size: 0.2, speed: 1.6, r: 0.3, legH: 0.3, L: 0.6, n: 8, tree: 'trunk',
    parts: () => quad({
      L: 0.6, W: 0.3, H: 0.3, leg: 0.3, legW: 0.1, c: '#8a5a30', c2: '#7a4a24', c3: '#5a3a1e',
      head: [[[0.26, 0.26, 0.3], [0, 0.1, 0.3], '#8a5a30'], [[0.06, 0.1, 0.04], [0.08, 0.28, 0.3], '#7a4a24'], [[0.06, 0.1, 0.04], [-0.08, 0.28, 0.3], '#7a4a24']],
      tail: [[[0.3, 0.8, 0.3], [0, 0.3, -0.1], '#9a6a3a']],
    }),
  },
  monkey: {
    size: 0.35, speed: 1.4, r: 0.6, legH: 0.6, L: 0.7, n: 7, tree: 'crown',
    parts: () => quad({
      L: 0.7, W: 0.5, H: 0.6, leg: 0.6, legW: 0.14, c: '#8f7a5a', c2: '#7f6a4a', c3: '#5a4a36',
      head: [[[0.42, 0.42, 0.4], [0, 0.3, 0.3], '#8f7a5a'], [[0.3, 0.26, 0.1], [0, 0.26, 0.52], '#e0a090'], [[0.08, 0.08, 0.04], [0.08, 0.34, 0.58], '#241a18'], [[0.08, 0.08, 0.04], [-0.08, 0.34, 0.58], '#241a18']],
      tail: [[[0.1, 0.1, 0.9], [0, 0, -0.45], '#7f6a4a']],
    }),
  },
};
export const ANIMAL_KEYS = Object.keys(KINDS);

export class Animals {
  constructor(scene, { trees = [], river, dense = 1 } = {}) {
    this.river = river;
    this.r = rng(4242);
    const r = this.r;
    this.list = [];
    this.kinds = {};
    const ok = (k, x, z) => {
      if (x < LO + 4 || z < LO + 4 || x > HI - 4 || z > HI - 4 || isOcc(x, z) === 2 || isSolid(x, z)) return false;
      const y = terrainY(x, z), kd = kindAt(x, z), sl = slopeAt(x, z, 1);
      if (y < SEA + 0.6 || sl > 1.4) return false;
      if (k === 'elephant') return Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 70 || nearestRiver(x, z).e < 10;
      if (k === 'buffalo') return kd === K.PADDY || kd === K.MEADOW || kd === K.GRASS || kd === K.SHINGLE;
      if (k === 'deer' || k === 'boar') return (kd === K.FOREST || kd === K.GRASS) && y > 6 && y < 32;
      if (k === 'peacock') return (kd === K.GRASS || kd === K.MEADOW || kd === K.FOREST) && Math.hypot(x - MANAU.x, z - MANAU.z) < 70;
      return true;
    };
    this.ok = ok;
    const forest = trees.filter((t) => /^(rain|fig|tall|dark|young|mango)/.test(t.k) && t.y < 32 && t.y > SEA + 2);
    this.trees = forest;
    for (const k of ANIMAL_KEYS) {
      const kd = KINDS[k], n = Math.max(1, Math.round(kd.n * Math.min(1, 0.5 + dense * 0.5)));
      this.kinds[k] = { list: [], k, ...kd };
      for (let i = 0, t = 0; i < n && t < 6000; t++) {
        let x, z, tree = null;
        if (kd.tree) {
          tree = forest[Math.floor(r() * forest.length)];
          if (!tree) break;
          x = tree.x, z = tree.z;
        } else if (k === 'buffalo' && i < 3) (x = FIELDS.x + (r() - 0.5) * FIELDS.a * 1.4), (z = FIELDS.z + (r() - 0.5) * FIELDS.b * 1.4);
        else if (k === 'elephant') (x = VILLAGE.x + 30 + (r() - 0.5) * 30), (z = VILLAGE.z - 30 + (r() - 0.5) * 30);
        else (x = LO + 10 + r() * (HI - LO - 20)), (z = LO + 10 + r() * (HI - LO - 20));
        if (!tree && !ok(k, x, z)) continue;
        const a = { kind: this.kinds[k], k, i, parts: kd.parts(), p: new V(x, groundY(x, z), z), yaw: r() * 6.28, state: 'idle', wait: r() * 6, v: 0, ph: r() * 9, tree, h: 0, fan: 0 };
        if (tree) a.h = r() * 4;
        this.kinds[k].list.push(a), this.list.push(a), i++;
      }
    }
    // the elephant's round: a few marks from the village down to the water and back
    const el = this.kinds.elephant.list[0];
    if (el) {
      const bank = [];
      for (let t = 0; t < 400 && bank.length < 1; t++) {
        const x = VILLAGE.x + 40 + r() * 50, z = VILLAGE.z - 50 - r() * 40, rv = nearestRiver(x, z);
        if (rv.k === 'mali' && rv.e > -6 && rv.e < -2) bank.push([x, z]);
      }
      el.route = [[VILLAGE.x + 26, VILLAGE.z - 18], ...(bank.length ? bank : [[-60, -20]]), [VILLAGE.x + 40, VILLAGE.z - 10]];
      el.ri = 0;
      el.mahout = true;
    }
    // fish: jumping arcs out of the rivers
    this.fish = [];
    for (let i = 0; i < 14; i++) this.fish.push({ t: -r() * 20, x: 0, z: 0, dir: 0, parts: null });
    const fishParts = [{ b: 1, s: [0.22, 0.34, 0.9], p: [0, 0, 0], c: '#a8b4b8' }, { b: 1, s: [0.06, 0.3, 0.3], p: [0, 0, -0.55], c: '#8a969a' }, { b: 1, s: [0.04, 0.18, 0.3], p: [0, 0.22, 0], c: '#8a969a' }];
    for (const f of this.fish) f.parts = fishParts.map((p) => ({ ...p }));

    const total = this.list.reduce((n, a) => n + a.parts.length, 0) + this.fish.length * 3;
    const mesh = new THREE.InstancedMesh(unitBox(0), voxMat(0.25), total);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'animals';
    const col = new THREE.Color();
    let k = 0;
    for (const a of [...this.list, ...this.fish]) for (const p of a.parts) {
      mesh.setColorAt(k++, col.set(p.c));
      p.m = new M().compose(new V(...p.p), q.identity(), new V(...p.s));
    }
    scene.add(mesh);
    this.mesh = mesh;
    this.B = Array.from({ length: 9 }, () => new M());
    this.scareAt = null;
  }
  /** everything near a point runs off */
  scare(x, z, R = 14) {
    for (const a of this.list) if (Math.hypot(a.p.x - x, a.p.z - z) < R) {
      if (a.kind.tree) (a.state = 'climb'), (a.goal = a.h > 2 ? 0.4 : 5);
      else if (a.k !== 'elephant') {
        const ang = Math.atan2(a.p.x - x, a.p.z - z);
        a.target = [a.p.x + Math.sin(ang) * 16, a.p.z + Math.cos(ang) * 16];
        a.state = 'run';
      }
    }
  }
  nearest(x, z, R = 4) {
    let best = null, bd = R;
    for (const a of this.list) {
      const d = Math.hypot(a.p.x - x, a.p.z - z);
      if (d < bd) (bd = d), (best = a);
    }
    return best;
  }
  /** pick somewhere new to go: near, on good ground, in the way of no one */
  pick(a) {
    const r = this.r;
    if (a.route) {
      a.ri = (a.ri + 1) % a.route.length;
      return a.route[a.ri];
    }
    for (let t = 0; t < 30; t++) {
      const ang = r() * 6.28, d = 6 + r() * 18, x = a.p.x + Math.sin(ang) * d, z = a.p.z + Math.cos(ang) * d;
      if (this.ok(a.k, x, z)) return [x, z];
    }
    return [a.p.x, a.p.z];
  }
  update(dt, time, st) {
    const r = this.r, B = this.B;
    let k = 0;
    for (const a of this.list) {
      const K2 = a.kind, t = time + a.ph;
      let gait = 0, headDown = 0, lift = 0, pitch = 0;
      if (K2.tree) {
        // up and down the trunk; across from crown to crown in a leap
        const tr = a.tree;
        if (a.state === 'leap') {
          a.lt += dt / 1.1;
          const u = Math.min(1, a.lt), s = a.from, d = a.to;
          a.p.set(s.x + (d.x - s.x) * u, s.y + (d.y - s.y) * u + Math.sin(u * Math.PI) * 3, s.z + (d.z - s.z) * u);
          a.yaw = Math.atan2(d.x - s.x, d.z - s.z);
          gait = 1;
          if (u >= 1) (a.state = 'idle'), (a.tree = a.next), (a.wait = 2 + r() * 6);
        } else {
          const top = tr.y + (K2.tree === 'crown' ? 9 : 7) * tr.sy;
          if (a.state === 'climb') {
            a.h += Math.sign(a.goal - a.h) * dt * K2.speed * 2.6;
            gait = 1;
            if (Math.abs(a.goal - a.h) < 0.1) (a.state = 'idle'), (a.wait = 3 + r() * 8);
          } else if ((a.wait -= dt) < 0) {
            if (K2.tree === 'crown' && r() < 0.5) {
              // to the nearest other crown
              let best = null, bd = 12;
              for (const o of this.treeList(a)) {
                const d = Math.hypot(o.x - tr.x, o.z - tr.z);
                if (o !== tr && d > 3 && d < bd) (bd = d), (best = o);
              }
              if (best) {
                a.state = 'leap', a.lt = 0, a.from = a.p.clone(), a.next = best;
                a.to = new V(best.x + 1.2, best.y + 8 * best.sy, best.z);
                continue;
              }
            }
            a.state = 'climb', a.goal = r() < 0.5 ? 0.3 : (top - tr.y) * (0.5 + r() * 0.5);
          }
          if (a.state !== 'leap') {
            const ang = a.i * 1.7;
            if (K2.tree === 'trunk') (a.p.set(tr.x + Math.sin(ang) * 0.55, tr.y + a.h, tr.z + Math.cos(ang) * 0.55)), (pitch = a.state === 'climb' ? -Math.sign(a.goal - a.h) * 1.45 : -1.3), (a.yaw = ang + Math.PI);
            else a.p.set(tr.x + Math.sin(ang) * 1.6, tr.y + Math.max(a.h, 0.3) + (a.h > 2 ? 0 : 0), tr.z + Math.cos(ang) * 1.6);
            if (K2.tree === 'crown' && a.h < 1) a.p.y = groundY(a.p.x, a.p.z);
          }
        }
      } else {
        if (a.state === 'idle' || a.state === 'graze') {
          headDown = a.state === 'graze' ? 1 : 0;
          if ((a.wait -= dt) < 0) {
            a.target = this.pick(a);
            a.state = 'walk';
          }
          // the peacock opens its tail now and then
          if (a.k === 'peacock') a.fan += ((Math.sin(t * 0.12) > 0.55 ? 1 : 0) - a.fan) * Math.min(1, dt * 1.5);
        }
        if (a.state === 'walk' || a.state === 'run') {
          const [tx, tz] = a.target, dx = tx - a.p.x, dz = tz - a.p.z, d = Math.hypot(dx, dz);
          const sp = K2.speed * (a.state === 'run' ? 2.6 : 1) * (1 - st.thick * 0.3);
          if (d < 0.6) {
            a.state = r() < 0.6 ? 'graze' : 'idle';
            a.wait = (a.k === 'elephant' ? 10 : 4) + r() * 10;
            a.v = 0;
          } else {
            const want = Math.atan2(dx, dz);
            a.yaw += angDiff(want, a.yaw) * Math.min(1, dt * 2.5);
            a.v += (sp - a.v) * Math.min(1, dt * 2);
            let nx = a.p.x + Math.sin(a.yaw) * a.v * dt, nz = a.p.z + Math.cos(a.yaw) * a.v * dt;
            // keep apart from the others
            for (const b of this.list) {
              if (b === a || b.kind.tree) continue;
              const ex = nx - b.p.x, ez = nz - b.p.z, ed = Math.hypot(ex, ez), m = K2.r + b.kind.r;
              if (ed < m && ed > 1e-3) (nx += (ex / ed) * (m - ed) * 0.5), (nz += (ez / ed) * (m - ed) * 0.5);
            }
            const wet = a.k === 'elephant' || a.k === 'buffalo';
            if ((isSolid(nx, nz) || isOcc(nx, nz) === 2 || (!wet && terrainY(nx, nz) < SEA + 0.4)) && a.state !== 'run') (a.target = this.pick(a)), (a.v *= 0.3);
            else if (!isSolid(nx, nz)) (a.p.x = nx), (a.p.z = nz);
            else a.state = 'idle', a.wait = 1;
            gait = a.v / K2.speed;
          }
        }
        const g = groundY(a.p.x, a.p.z), seaY = G.uSea.value;
        // in the water up to the belly
        a.p.y = g > seaY - 0.2 ? g : Math.max(g, seaY - K2.legH * 0.85);
        // the elephant at the bank: a spray of water from its trunk
        if (a.k === 'elephant' && g < seaY && a.state !== 'walk' && Math.sin(t * 0.9) > 0.98 && this.river) this.river.drop(a.p.x + Math.sin(a.yaw) * 3, a.p.z + Math.cos(a.yaw) * 3, 1.4, 0.4);
        a.ph2 = (a.ph2 || 0) + dt * gait * K2.speed * (a.state === 'run' ? 7 : 4.5) / Math.max(0.6, K2.legH);
        lift = a.state === 'run' ? Math.abs(Math.sin(a.ph2)) * K2.legH * 0.15 : 0;
      }
      // pose
      const s = K2.size === 1 ? 1 : 1, L = K2.L, lh = K2.legH;
      B[0].compose(new V(a.p.x, a.p.y + lift, a.p.z), q.setFromEuler(e.set(pitch, a.yaw, 0, 'YXZ')), new V(s, s, s));
      const body = lh + (K2.bird ? 0.25 : 0.55) * (a.k === 'elephant' ? 2.3 : a.k === 'buffalo' ? 1.1 : 1);
      bone(B[1], B[0], 0, body, 0, 0, 0, Math.sin(a.ph2 || 0) * 0.03);
      const breath = Math.sin(t * 0.8) * 0.03;
      bone(B[2], B[1], 0, (a.k === 'elephant' ? 0.4 : 0.25), L * 0.5, headDown * 0.9 + breath + (a.k === 'elephant' ? Math.sin(t * 0.6) * 0.08 : 0), Math.sin(t * 0.3) * 0.25 * (1 - gait));
      const fan = a.fan || 0;
      bone(B[3], B[1], 0, K2.bird ? 0.1 : 0.2, -L * 0.5, K2.bird ? -fan * 1.35 : 0.25 + Math.sin(t * 2.2) * 0.15, 0, K2.bird ? 0 : Math.sin(t * 1.7) * 0.2);
      if (K2.bird) B[3].scale(SC.set(1 + fan * 0.6, 1, 1 + fan * 0.5));
      const sw = Math.sin(a.ph2 || 0) * 0.55 * Math.min(1, gait + (K2.tree && a.state === 'climb' ? 1 : 0));
      const lx = K2.bird ? 0.1 : (a.k === 'elephant' ? 0.85 : 0.45) * (KINDS[a.k].L / 2.6 + 0.4) * 0.5, lz = L * 0.36;
      const legs = K2.bird ? [[-lx, 0], [lx, 0]] : [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]];
      for (let i = 0; i < 4; i++) {
        const [x, z] = legs[Math.min(i, legs.length - 1)], ph = K2.bird ? (i ? -1 : 1) : i === 0 || i === 3 ? 1 : -1;
        bone(B[4 + i], B[1], x * (K2.bird ? 1 : 1), -(K2.bird ? 0.2 : 0), z, sw * ph);
      }
      bone(B[8], B[1], 0, (a.k === 'elephant' ? 1.4 : 0), L * 0.28);
      for (const p of a.parts) {
        if (p.b === 8 && !a.mahout) XF.makeScale(0, 0, 0);
        else XF.multiplyMatrices(B[p.b], p.m);
        this.mesh.setMatrixAt(k++, XF);
      }
    }
    // fish: now and then one leaps out of the river and falls back with a splash
    const seaY = G.uSea.value;
    for (const f of this.fish) {
      f.t += dt;
      if (f.t > 1.1) {
        if (f.t > 1.2 && f.wet === false) (f.wet = true), this.river?.drop(f.x + Math.sin(f.dir) * 1.2, f.z + Math.cos(f.dir) * 1.2, 0.8, 0.35);
        if (f.t > 6 + r() * 10 * (1 - st.calm)) {
          // somewhere in the rivers, deep enough
          const keys = Object.keys(RIVERS), R = RIVERS[keys[Math.floor(r() * keys.length)]], p = R[Math.floor(r() * R.length)];
          const x = p.x + (r() - 0.5) * p.w, z = p.z + (r() - 0.5) * p.w;
          if (terrainY(x, z) < seaY - 1.5 && Math.abs(x) < 155 && Math.abs(z) < 155) (f.x = x), (f.z = z), (f.dir = r() * 6.28), (f.t = 0), (f.wet = false), this.river?.drop(x, z, 0.6, 0.25);
        }
      }
      const u = Math.min(1, f.t / 1.1), on = f.t < 1.1;
      const x = f.x + Math.sin(f.dir) * u * 1.2, z = f.z + Math.cos(f.dir) * u * 1.2, y = seaY + Math.sin(u * Math.PI) * 1.4 - 0.2;
      B[0].compose(new V(x, y, z), q.setFromEuler(e.set(-Math.cos(u * Math.PI) * 0.9, f.dir, Math.sin(time * 9) * 0.2, 'YXZ')), on ? ONE : new V(0, 0, 0));
      for (const p of f.parts) this.mesh.setMatrixAt(k++, XF.multiplyMatrices(B[0], p.m));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** trees within reach of this animal's ground */
  treeList(a) {
    return this.trees.length ? this.trees : [a.tree];
  }
}
const SC = new V();
