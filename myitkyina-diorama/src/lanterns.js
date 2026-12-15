// River lanterns: little paper boats with a candle, set on the water from the shingle of the Mali
// Kha and the N'Mai Kha. The current carries them down to the confluence, where the two streams
// turn them round each other, and on down the Ayeyarwady until they fade. One can carry a wish,
// written by the visitor, that follows it on the screen; or they go out one after another, or a
// hundred at once.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, GLOW, G } from './voxel.js';
import { flowAt } from './river.js';
import { terrainY } from './terrain.js';
import { RIVERS } from './layout.js';

const MAX = 160;
const L = {
  paper: pal('#f4e2b8', { e: 0.7, g: GLOW.RIVER }), red: pal('#d8443a', { e: 0.6, g: GLOW.RIVER }), gold: pal('#f2c24a', { e: 0.8, g: GLOW.RIVER }),
  flame: pal('#ffd070', { e: 1, g: GLOW.FLAME }), base: pal('#8a5a32'), leaf: pal('#3f8a3a'),
};
function lantern(k) {
  // a boat of banana leaf, a paper lantern on it in one of three colours, a candle inside
  const v = new Vox(-5, 0, -5, 5, 12, 5);
  v.box(-4, 0, -4, 3, 1, 3, L.leaf), v.box(-5, 1, -3, 4, 1, 2, L.leaf);
  const c = [L.paper, L.red, L.gold][k];
  v.box(-2, 2, -2, 1, 8, 1, c);
  v.box(-3, 9, -3, 2, 9, 2, L.base), v.box(-3, 2, -3, 2, 2, 2, L.base);
  v.box(-1, 4, -1, 0, 6, 0, L.flame);
  return meshVox(v, 0.1, { bottom: false });
}
export class Lanterns {
  constructor(scene) {
    const q = voxMat(0.1);
    this.meshes = [0, 1, 2].map((k) => {
      const m = new THREE.InstancedMesh(lantern(k), q, MAX);
      m.count = 0;
      m.frustumCulled = false;
      m.name = 'river lanterns';
      scene.add(m);
      return m;
    });
    this.list = [];
    this.o = new THREE.Object3D();
    this.f = [0, 0, 0, 0];
    this.stream = 0; // lanterns still to launch, one by one
    this.wait = 0;
    this.mode = 'one';
    this.wish = '';
    // where they are set on the water: the shingle banks a little above the confluence
    const up = (k, f) => {
      const p = RIVERS[k], i = Math.floor(p.length * f);
      return [p[i].x, p[i].z];
    };
    this.starts = [up('mali', 0.72), up('mali', 0.8), up('nmai', 0.74), up('nmai', 0.82)];
    this.rand = Math.random;
  }
  /** set one on the water at x, z (or at one of the launch places) */
  launch(at, wish = '') {
    if (this.list.length >= MAX) this.list.shift();
    const [x, z] = at || this.starts[Math.floor(this.rand() * this.starts.length)];
    const r = this.rand;
    const l = { x: x + (r() - 0.5) * 4, z: z + (r() - 0.5) * 4, vx: 0, vz: 0, yaw: r() * 6.28, spin: (r() - 0.5) * 0.6, age: 0, k: Math.floor(r() * 3), wish, ph: r() * 9, life: 150 + r() * 40 };
    this.list.push(l);
    return l;
  }
  /** one with a wish; a stream of them; or a hundred */
  go(mode, wish) {
    this.mode = mode;
    if (mode === 'one') return (this.last = this.launch(null, wish));
    if (mode === 'stream') this.stream = this.stream > 0 ? 0 : 1e9;
    if (mode === 'hundred') {
      this.stream = 0;
      for (let i = 0; i < 100; i++) {
        const l = this.launch();
        l.age = -i * 0.12; // they go out over twelve seconds
        l.hold = true;
      }
    }
    return null;
  }
  clear() {
    this.list.length = 0;
    this.stream = 0;
  }
  update(dt, time, st) {
    if (this.stream > 0 && (this.wait -= dt) < 0) (this.wait = 1.1), this.stream--, this.launch();
    const seaY = G.uSea.value, f = this.f, speed = st.flow ?? 1;
    const live = [];
    for (const l of this.list) {
      l.age += dt;
      if (l.age < 0) {
        live.push(l); // still waiting its turn on the bank
        continue;
      }
      flowAt(l.x, l.z, f);
      // the current, a little wander of their own, and they keep off the banks
      const wx = Math.sin(time * 0.3 + l.ph) * 0.15, wz = Math.cos(time * 0.27 + l.ph) * 0.15;
      l.vx += (f[0] * 1.6 * speed + wx - l.vx) * Math.min(1, dt * 0.8);
      l.vz += (f[1] * 1.6 * speed + wz - l.vz) * Math.min(1, dt * 0.8);
      let nx = l.x + l.vx * dt, nz = l.z + l.vz * dt;
      if (terrainY(nx, nz) > seaY - 0.3) {
        // aground: slide back towards deeper water
        let bx = 0, bz = 0;
        for (let a = 0; a < 6.28; a += 0.785) {
          const d = seaY - terrainY(l.x + Math.cos(a) * 2, l.z + Math.sin(a) * 2);
          bx += Math.cos(a) * d, bz += Math.sin(a) * d;
        }
        const n = Math.hypot(bx, bz) || 1;
        nx = l.x + (bx / n) * dt * 1.2, nz = l.z + (bz / n) * dt * 1.2;
        l.vx *= 0.5, l.vz *= 0.5;
      }
      l.x = nx, l.z = nz;
      l.yaw += (l.spin + (f[0] * l.vz - f[1] * l.vx) * 0.1) * dt;
      if (l.age < l.life && Math.abs(l.x) < 158 && Math.abs(l.z) < 158) live.push(l);
    }
    this.list = live;
    const counts = [0, 0, 0], o = this.o;
    for (const l of live) {
      if (l.age < 0) continue;
      const m = this.meshes[l.k], fade = Math.min(1, l.age * 2, (l.life - l.age) / 8);
      o.position.set(l.x, seaY + 0.05 + Math.sin(time * 1.6 + l.ph) * 0.04, l.z);
      o.rotation.set(Math.sin(time * 1.1 + l.ph) * 0.06, l.yaw, Math.cos(time * 1.3 + l.ph) * 0.06);
      o.scale.setScalar(fade);
      o.updateMatrix();
      m.setMatrixAt(counts[l.k]++, o.matrix);
    }
    this.meshes.forEach((m, k) => {
      m.count = counts[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }
  /** each lantern lights a little pool of water at night */
  lamps(lm, night) {
    const k = 0.35 + night * 0.65;
    for (const l of this.list) if (l.age > 0) lm.add(l.x, l.z, 2.6, 1.0 * k, 0.62 * k, 0.25 * k, 0);
  }
  /** screen position of the lantern with the wish, for its label */
  label(camera, w, h, out) {
    const l = this.last;
    if (!l || !l.wish || !this.list.includes(l)) return null;
    const v = new THREE.Vector3(l.x, G.uSea.value + 1.4, l.z).project(camera);
    if (v.z > 1) return null;
    out.x = (v.x * 0.5 + 0.5) * w;
    out.y = (-v.y * 0.5 + 0.5) * h;
    out.a = Math.min(1, l.age, (l.life - l.age) / 8);
    return out;
  }
}
