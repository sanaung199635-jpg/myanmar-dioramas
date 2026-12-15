// Everything that lives on the lotus lake: pink and white lotus that really open petal by petal,
// lily pads, koi and small fry that scatter, white ducks and egrets, and the lamps set afloat
// on the night of a thousand lights.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, GLOW } from './voxel.js';
import { instanced } from './build.js';
import { WATER, LAKE, ISLE, POOLS, smooth, wetAt, bankAt } from './terrain.js';

const C = {
  pk: [pal('#f7a8c4'), pal('#f07ba6'), pal('#fbd0df')], wh: [pal('#fdf6ee'), pal('#f3dfe0'), pal('#ffffff')],
  pod: pal('#e3b63c'), podG: pal('#9aa83c'), pad: pal('#4f9a52'), pad2: pal('#3f8547'), pad3: pal('#69b061'), rim: pal('#8fbf6a'), stem: pal('#4d7a3c'),
  glow: pal('#ffd58a', { e: 1, g: GLOW.FLAME, s: 0 }), glowP: pal('#ffc4b0', { e: 0.35, g: GLOW.FLAME, s: 0 }),
  white: pal('#f8f5ec'), black: pal('#2b2a2c'), orange: pal('#f08a2c'), redK: pal('#e2452f'), yel: pal('#f3b93a'),
};
const TAU = Math.PI * 2;
/** still water, this far from the shore */
const pool = (x, z, d) => wetAt(x, z) === 1 && bankAt(x, z) >= d;

// ---------------------------------------------------------------- lotus
function merge(parts) {
  const n = parts.reduce((a, p) => a + p.g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), dat = new Uint8Array(n * 4), pet = new Float32Array(n * 4), idx = [];
  let o = 0;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { g, m, pet: w } of parts) {
    const P = g.attributes.position, Nn = g.attributes.normal, c = P.count;
    nm.getNormalMatrix(m);
    for (let i = 0; i < c; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (o + i) * 3);
      v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize().toArray(nor, (o + i) * 3);
      pet.set(w, (o + i) * 4);
    }
    col.set(g.attributes.aCol.array, o * 4);
    dat.set(g.attributes.aData.array, o * 4);
    for (const i of g.index.array) idx.push(i + o);
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 4, true));
  g.setAttribute('aPet', new THREE.BufferAttribute(pet, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
function lotusGeo([a, b, c]) {
  const petal = (len, w) => {
    const v = new Vox(-1, -1, -4, len + 2, 5, 4);
    for (let t = 0; t < len; t++) {
      const k = t / (len - 1), hw = Math.max(0, Math.round(w * Math.sin(Math.PI * (0.16 + k * 0.78))));
      for (let z = -hw; z <= hw; z++) v.set(t, Math.round(k * k * 1.6) + (Math.abs(z) === hw && hw > 1 ? 1 : 0), z, k > 0.72 ? b : Math.abs(z) === hw ? a : c);
    }
    return meshVox(v, 0.15);
  };
  const parts = [], M = THREE.Matrix4;
  const ring = (n, len, w, r, y, tilt, off) => {
    const g = petal(len, w);
    for (let i = 0; i < n; i++) {
      const an = ((i + off) / n) * TAU;
      const m = new M().makeRotationY(-an).multiply(new M().makeTranslation(r, y, 0)).multiply(new M().makeRotationZ(tilt));
      parts.push({ g, m, pet: [an, r, y, 1] });
    }
  };
  ring(8, 10, 2, 0.16, 0.5, 0.3, 0);
  ring(8, 9, 2, 0.14, 0.58, 0.62, 0.5);
  ring(6, 7, 1.7, 0.1, 0.66, 0.98, 0.2);
  const v = new Vox(-5, -8, -5, 5, 8, 5);
  v.sq(1, -8, 3, C.stem), v.disc(1.9, 3, 4, C.podG), v.disc(2.4, 5, 6, C.pod), v.disc(1.7, 7, 7, C.podG);
  parts.push({ g: meshVox(v, 0.13), m: new M(), pet: [0, 0, 0, 0] });
  return merge(parts);
}
function padGeo(R, seed) {
  const v = new Vox(-R - 1, 0, -R - 1, R + 1, 3, R + 1), r = rng(seed), notch = r() * 6;
  for (let x = -R; x < R; x++) for (let z = -R; z < R; z++) {
    const d = Math.hypot(x + 0.5, z + 0.5), a = Math.atan2(z + 0.5, x + 0.5);
    if (d > R - 0.2 || Math.abs(Math.atan2(Math.sin(a - notch), Math.cos(a - notch))) < 0.24) continue;
    const vein = Math.abs(Math.sin(a * 5)) < 0.2;
    v.set(x, 0, z, d > R - 1.3 ? C.rim : vein ? C.pad3 : (x + z) & 1 ? C.pad : C.pad2);
    if (d > R - 1.3 && r() < 0.5) v.set(x, 1, z, C.pad3);
  }
  return meshVox(v, 0.26, { bottom: false });
}
/** paper lotus with a candle in its heart */
function floatGeo() {
  const v = new Vox(-6, 0, -6, 6, 7, 6);
  for (let j = 0; j < 4; j++) v.disc(2.6 + j * 0.9, j, j, (x, y, z) => (Math.hypot(x + 0.5, z + 0.5) < 1.6 + j * 0.8 ? (j ? 0 : C.pk[1]) : Math.cos(Math.atan2(z + 0.5, x + 0.5) * 8) < -0.35 + j * 0.2 ? 0 : j > 2 ? C.pk[2] : C.glowP));
  v.sq(1, 1, 3, C.wh[0]), v.sq(1, 4, 5, C.glow);
  return meshVox(v, 0.2, { bottom: false });
}

// ---------------------------------------------------------------- fish and birds
function koiGeo(a, b) {
  const v = new Vox(-4, -2, -8, 4, 4, 8);
  for (let z = -6; z < 7; z++) {
    const w = z > 4 ? 1 : z > -3 ? 2 : 1;
    v.box(-w, 0, z, w - 1, 1, z, (z * 7 + w) % 5 < 2 || (z > 0 && z < 3) ? b : a);
    if (z > -4 && z < 4) v.box(-1, 2, z, 0, 2, z, z % 3 ? a : b);
  }
  v.box(-1, 0, -8, 0, 2, -7, b), v.box(-4, 0, 2, -3, 0, 3, a), v.box(2, 0, 2, 3, 0, 3, a);
  v.set(-2, 1, 5, C.black), v.set(1, 1, 5, C.black);
  return meshVox(v, 0.14);
}
function fryGeo() {
  const v = new Vox(-2, 0, -4, 2, 2, 4), s = pal('#9fb9b4'), d = pal('#6f8f8c');
  v.box(-1, 0, -2, 0, 1, 2, s), v.box(-1, 1, -2, 0, 1, 1, d), v.box(-1, 0, -4, 0, 1, -3, d);
  return meshVox(v, 0.13);
}
function duckGeo(body, head) {
  const v = new Vox(-5, -1, -7, 5, 11, 8);
  v.ell(0, 1.6, -0.5, 3, 2.3, 4.6, body), v.box(-1, 3, -6, 0, 4, -5, body), v.box(-1, 3, 2, 0, 7, 3, head), v.box(-2, 6, 2, 1, 8, 5, head), v.box(-1, 6, 6, 0, 6, 7, C.orange);
  v.set(-2, 7, 4, C.black), v.set(1, 7, 4, C.black), v.box(-3, 2, -3, -3, 3, 1, pal('#e6e0d2')), v.box(2, 2, -3, 2, 3, 1, pal('#e6e0d2'));
  return meshVox(v, 0.2, { bottom: false });
}
function egretGeo() {
  const v = new Vox(-4, 0, -6, 4, 20, 7), w = C.white;
  v.box(-1, 0, 0, -1, 6, 0, C.black), v.box(1, 0, 0, 1, 6, 0, C.black);
  v.ell(0, 8.6, -0.6, 2, 2, 4, w), v.box(-1, 9, 2, 0, 13, 3, w), v.box(-1, 13, 1, 0, 16, 2, w), v.box(-1, 16, 1, 0, 17, 4, w), v.box(-1, 16, 5, 0, 16, 6, C.yel);
  return meshVox(v, 0.2, { bottom: false });
}


export class Lakelife {
  constructor(scene, water) {
    this.water = water;
    const r = (this.r = rng(8));
    // ---------------------------------------------------------------- lotus beds, out of the current
    const fl = [[], []], pads = [[], [], []];
    // ducks keep the middle of the lake open, and nothing hides the naga king
    const calm = (x, z) => Math.hypot((x - LAKE.x) / 20, (z - LAKE.z - 12) / 11) > 1.3 && Math.hypot(x - ISLE.x, z - ISLE.z) > 14;
    this.beds = POOLS.map(([x, z]) => [x, z, 4]);
    for (let t = 0; this.beds.length < 23 && t < 6000; t++) {
      const x = LAKE.x + (r() - 0.5) * 76, z = LAKE.z + (r() - 0.5) * 84, d = bankAt(x, z);
      if (wetAt(x, z) !== 1 || d < 2.4 || d > 9 || !calm(x, z) || this.beds.some((b) => Math.hypot(b[0] - x, b[1] - z) < 8.5)) continue;
      this.beds.push([x, z, 5]);
    }
    for (const [x, z, R] of this.beds) {
      const n = 10 + Math.floor(r() * 6);
      for (let k = 0; k < n; k++) {
        const a = r() * TAU, l = Math.sqrt(r()) * R, px = x + Math.cos(a) * l, pz = z + Math.sin(a) * l;
        if (pool(px, pz, 1.1)) pads[Math.floor(r() * 3)].push({ x: px, y: WATER + 0.04 + k * 0.012, z: pz, r: r() * 6, s: 0.75 + r() * 0.6 });
      }
      for (let k = 0; k < (R > 4 ? 4 : 3); k++) {
        const a = k * 1.75 + r(), l = R * (0.2 + r() * 0.62), px = x + Math.cos(a) * l, pz = z + Math.sin(a) * l;
        if (pool(px, pz, 1.4)) fl[r() < 0.64 ? 0 : 1].push({ x: px, y: WATER + 0.32, z: pz, r: r() * 6, s: 0.95 + r() * 0.55 });
      }
    }
    this.flowers = [];
    this.lotus = fl.map((l, k) => {
      const g = lotusGeo(k ? C.wh : C.pk), open = new THREE.InstancedBufferAttribute(new Float32Array(l.length).fill(0.6), 1);
      g.setAttribute('iOpen', open);
      const m = instanced(scene, g, voxMat(0.15, ['BOB', 'LOTUS']), l, { cast: false, name: 'lotus' });
      l.forEach((o, i) => this.flowers.push({ ...o, open, i, v: 0.6, hold: 0, ph: r() * 9 }));
      return { m, open };
    });
    pads.forEach((l, k) => instanced(scene, padGeo([4, 5, 7][k], k + 3), voxMat(0.26, ['BOB']), l, { cast: false, name: 'lily pads' }));

    // ---------------------------------------------------------------- fish
    this.schools = [];
    for (const [n, kind, x, z, R] of [[7, 0, 104, -60, 15], [6, 0, 84, -66, 12], [6, 0, 124, -66, 12], [14, 1, 112, -56, 14], [12, 1, 88, -92, 10], [12, 1, 122, -92, 10], [3, 0, ...POOLS[0], 3], [3, 0, ...POOLS[1], 3], [3, 0, ...POOLS[2], 3], [3, 0, ...POOLS[3], 3]]) {
      const c = { kind, x, z, hx: x, hz: z, R, tx: x, tz: z, fear: 0, wait: r() * 4, fish: [] };
      for (let i = 0; i < n; i++) c.fish.push({ x: x + r() * 3 - 1.5, z: z + r() * 3 - 1.5, yaw: r() * 6, ox: (r() - 0.5) * 5, oz: (r() - 0.5) * 5, sp: 0, k: 0.8 + r() * 0.5 });
      this.schools.push(c);
    }
    const all = [[], [], []];
    for (const c of this.schools) c.fish.forEach((f, i) => ((f.m = c.kind ? 2 : i % 2), (f.i = all[f.m].length), all[f.m].push(f)));
    const fm = voxMat(0.14, ['FISH']);
    this.fishM = [koiGeo(C.white, C.redK), koiGeo(C.yel, C.orange), fryGeo()].map((g, k) => {
      const m = instanced(scene, g, fm, all[k].map((f) => ({ x: f.x, y: WATER, z: f.z })), { cast: false, receive: false, name: 'fish' });
      m.frustumCulled = false;
      return m;
    });

    // ---------------------------------------------------------------- waterbirds
    this.ducks = Array.from({ length: 6 }, (_, i) => ({ i, x: LAKE.x, z: LAKE.z + 12, yaw: 0, ph: r() * 9, size: i > 1 ? 0.75 : 1 }));
    this.duckM = [0, 1].map((k) => {
      const l = this.ducks.filter((d) => (d.i ? 1 : 0) === k);
      l.forEach((d, n) => ((d.n = n), (d.k = k)));
      const m = instanced(scene, duckGeo(C.white, k ? pal('#efe6d2') : C.white), voxMat(0.2), l, { name: 'waterbirds' });
      m.frustumCulled = false;
      return m;
    });
    const eg = [];
    for (const [cx, cz] of [[82, -104], [128, -48], [76, -52]]) {
      for (let t = 0; t < 400; t++) {
        const x = cx + (r() - 0.5) * 16, z = cz + (r() - 0.5) * 16, d = bankAt(x, z);
        if (wetAt(x, z) !== 1 || d > 2 || d < 0.6) continue;
        eg.push({ x, y: WATER - 0.6, z, r: r() * 6, s: 1.1 });
        break;
      }
    }
    if (eg.length) instanced(scene, egretGeo(), voxMat(0.2), eg, { name: 'egret' });
    // lamps set afloat: they ride the waves and drift slowly round
    const fl2 = [];
    for (let t = 0; fl2.length < 110 && t < 8000; t++) {
      const x = LAKE.x + (r() - 0.5) * 76, z = LAKE.z + (r() - 0.5) * 84;
      if (pool(x, z, 2) && !fl2.some((f) => Math.hypot(f.x - x, f.z - z) < 2.6)) fl2.push({ x, z, y: WATER + 0.06, r: r() * 6, hx: x, hz: z, ph: r() * 6.3, s: 1.15 + r() * 0.5 });
    }
    this.floats = fl2;
    this.floatM = instanced(scene, floatGeo(), voxMat(0.2, ['BOB']), fl2, { cast: false, name: 'floating lamps' });
    this.floatM.frustumCulled = false;
    this.lit = 0;
    this.O = new THREE.Object3D();
  }

  /** the flower nearest to a point opens wide; the fish around it dart away */
  bloom(x, z) {
    let best = null, bd = 1e9;
    for (const f of this.flowers) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bd) (bd = d), (best = f);
    }
    best.v = Math.min(best.v, 0.12);
    best.hold = 16;
    this.scare(best.x, best.z, 9);
    this.water.drop(best.x, best.z, 0.8, 0.25);
    return best;
  }
  scare(x, z, R = 8) {
    for (const s of this.schools) if (Math.hypot(s.x - x, s.z - z) < R + 5) (s.fear = 2.6), (s.fx = x), (s.fz = z);
  }

  /** st: { hour, night, ice, wind, afloat } */
  update(dt, time, st) {
    const r = this.r, O = this.O;
    // ---- lotus follow the sun: shut at night, wide open at noon
    const day = smooth(5.6, 9.5, st.hour) * (1 - smooth(16.5, 20, st.hour));
    for (const f of this.flowers) {
      if (f.hold > 0) f.hold -= dt;
      const want = f.hold > 0 ? 1.12 : (0.26 + day * 0.72 + Math.sin(time * 0.2 + f.ph) * 0.04) * (1 - st.ice * 0.5);
      f.v += Math.sign(want - f.v) * Math.min(Math.abs(want - f.v), dt * (f.hold > 0 ? 0.26 : 0.07));
      f.open.array[f.i] = f.v;
    }
    for (const l of this.lotus) l.open.needsUpdate = true;

    // ---- fish
    for (const c of this.schools) {
      c.wait -= dt;
      const calm = c.fear <= 0;
      if (c.fear > 0) c.fear -= dt;
      if (calm && (c.wait < 0 || Math.hypot(c.tx - c.x, c.tz - c.z) < 0.6)) {
        c.wait = 5 + r() * 9;
        for (let t = 0; t < 12; t++) {
          const a = r() * TAU, l = Math.sqrt(r()) * c.R, x = c.hx + Math.cos(a) * l, z = c.hz + Math.sin(a) * l;
          if (pool(x, z, 3) && pool((x + c.x) / 2, (z + c.z) / 2, 2)) {
            (c.tx = x), (c.tz = z);
            break;
          }
        }
      }
      const sp = (c.kind ? 1.5 : 1.0) * dt, L = Math.hypot(c.tx - c.x, c.tz - c.z) || 1;
      c.x += ((c.tx - c.x) / L) * Math.min(L, sp * 0.8);
      c.z += ((c.tz - c.z) / L) * Math.min(L, sp * 0.8);
      const y = WATER - (c.kind ? 0.2 : 0.13) - st.ice * 0.5;
      for (const f of c.fish) {
        let gx = c.x + f.ox + Math.sin(time * 0.4 + f.k * 30) * 1.6, gz = c.z + f.oz + Math.cos(time * 0.33 + f.k * 47) * 1.6, v = c.kind ? 1.8 : 1.3;
        if (!calm) {
          const dx = f.x - c.fx, dz = f.z - c.fz, d = Math.hypot(dx, dz) || 1;
          (gx = f.x + (dx / d) * 8), (gz = f.z + (dz / d) * 8), (v = c.fear > 1.2 ? 9 * f.k : 3);
        }
        const want = Math.atan2(gx - f.x, gz - f.z), q = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw));
        f.yaw += q * Math.min(1, dt * (calm ? 2 : 9));
        f.sp += (v * (0.5 + 0.5 * Math.max(0, Math.cos(q))) - f.sp) * Math.min(1, dt * 5);
        const nx = f.x + Math.sin(f.yaw) * f.sp * dt, nz = f.z + Math.cos(f.yaw) * f.sp * dt;
        // the banks are walls: turn along them instead of swimming ashore
        if (pool(nx, nz, 1.7) || bankAt(nx, nz) > bankAt(f.x, f.z)) (f.x = nx), (f.z = nz);
        else (f.yaw += dt * 5), (f.sp *= 0.6);
        O.position.set(f.x, y, f.z);
        O.rotation.set(0, f.yaw, 0);
        O.scale.setScalar(f.k * (c.kind ? 1 : 1.15));
        O.updateMatrix();
        this.fishM[f.m].setMatrixAt(f.i, O.matrix);
      }
      if (calm && !c.kind && r() < dt * 0.05 && st.ice < 0.4) this.water.drop(c.x, c.z, 0.5, 0.14);
    }
    for (const m of this.fishM) m.instanceMatrix.needsUpdate = true;

    // ---- ducks paddle round the lake in a line
    for (const d of this.ducks) {
      const p = time * 0.045 - d.i * 0.1, x = LAKE.x + Math.cos(p) * 20, z = LAKE.z + 12 + Math.sin(p) * 11, dx = x - d.x, dz = z - d.z;
      if (Math.hypot(dx, dz) > 0.002) d.yaw = Math.atan2(dx, dz);
      d.x = x;
      d.z = z;
      O.position.set(x, WATER - 0.12 + Math.sin(time * 1.8 + d.ph) * 0.05, z);
      O.rotation.set(Math.max(0, Math.sin(time * 0.31 + d.ph) - 0.94) * 14, d.yaw, 0, 'YXZ');
      O.scale.setScalar(d.size);
      O.updateMatrix();
      this.duckM[d.k].setMatrixAt(d.n, O.matrix);
      if (dt && r() < dt * 0.5) this.water.drop(x, z, 0.5, 0.08);
    }
    for (const m of this.duckM) m.instanceMatrix.needsUpdate = true;

    // ---- floating lamps are set down one after another from the near platform
    this.lit += Math.sign(st.afloat - this.lit) * Math.min(Math.abs(st.afloat - this.lit), dt * 0.12);
    this.floatM.visible = this.lit > 0.005;
    if (this.floatM.visible) {
      const n = this.floats.length;
      this.floats.forEach((f, i) => {
        const k = Math.max(0, Math.min(1, (this.lit * 1.2 - (i / n)) * 6));
        const x = f.hx + Math.sin(time * 0.05 + f.ph) * 1.5, z = f.hz + Math.cos(time * 0.043 + f.ph * 1.7) * 1.5;
        O.position.set(x, f.y, z);
        O.rotation.set(0, f.r + time * 0.04, 0);
        O.scale.setScalar(Math.max(0.001, f.s * k));
        O.updateMatrix();
        this.floatM.setMatrixAt(i, O.matrix);
        if (i % 3 === 0) st.lm.add(x, z, 7, 0.75 * k, 0.45 * k, 0.2 * k, 0);
      });
      this.floatM.instanceMatrix.needsUpdate = true;
    }
  }
}
