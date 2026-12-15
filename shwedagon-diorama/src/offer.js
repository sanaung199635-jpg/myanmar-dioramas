// Offerings a visitor can make: flowers drifting down before the stupa, little clay oil
// lamps set in a ring round its foot, water poured over a planetary post, doves set free,
// and the festival of lights, when thousands of lamps fill the terrace.
import * as THREE from 'three';
import { rng } from './textures.js';

const FLOWERS = { jasmine: ['#fffdf6', '#f4efd8'], padauk: ['#f2c230', '#e8a81c'], rose: ['#d8435a', '#b8304a'], lotus: ['#f3a0bd', '#fbd0de'] };

export class Offerings {
  /** C: the stupa's centre; free(x, z): open floor; fx: transparent effects group; world: lit group */
  constructor({ world, fx, C, free, HX, HZ }) {
    Object.assign(this, { C, free, HX, HZ });
    const r = (this.r = rng(515));
    // petals: fall from above and stay where they land
    this.petalMax = 900;
    this.petals = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.012, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.8 }), this.petalMax);
    this.petals.count = 0;
    this.petals.frustumCulled = false;
    this.petals.receiveShadow = true;
    this.petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.petals.setColorAt(0, new THREE.Color());
    world.add(this.petals);
    this.falling = [];
    this.petalN = 0;
    // oil lamps: a clay cup and a flame each; the festival fills the terrace with them
    this.lampMax = 2600;
    this.cups = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.045, 0.05, 6), new THREE.MeshStandardMaterial({ color: '#9b4a2a', roughness: 0.9 }), this.lampMax);
    this.flames = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: '#ffcf6a', fog: false }), this.lampMax);
    // a warm pool of light on the stone round each flame, so a terrace of lamps reads from afar
    const pool = new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2);
    this.glowTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)'), g.addColorStop(0.35, 'rgba(255,255,255,0.45)'), g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })();
    this.pools = new THREE.InstancedMesh(pool, new THREE.MeshBasicMaterial({ color: '#ffb04a', map: this.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), this.lampMax);
    this.pools.count = 0;
    this.pools.frustumCulled = false;
    this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    fx.add(this.pools);
    for (const m of [this.cups, this.flames]) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      world.add(m);
    }
    this.lamps = []; // { x, z, born }
    this.mine = 0; // lamps the visitor lit
    this.fest = false;
    this.festSpots = this.layFestival();
    // water drops for the planetary post, doves
    this.drops = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.85, depthWrite: false });
    const dropGeo = new THREE.BoxGeometry(0.035, 0.07, 0.035);
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      fx.add(m);
      this.drops.push({ m, v: new THREE.Vector3(), life: 1 });
    }
    this.doves = [];
    const body = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.18), body));
      const wings = [];
      for (const sx of [-1, 1]) {
        const piv = new THREE.Group();
        piv.position.x = sx * 0.035;
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.1), body);
        w.position.x = sx * 0.11;
        piv.add(w);
        g.add(piv);
        wings.push({ piv, sx });
      }
      g.visible = false;
      world.add(g);
      this.doves.push({ g, wings, life: 2, v: new THREE.Vector3(), ph: r() * 6 });
    }
  }

  // ------------------------------------------------------------ flowers
  flowers(kind, at) {
    const [a, b] = FLOWERS[kind] || FLOWERS.jasmine;
    const c1 = new THREE.Color(a), c2 = new THREE.Color(b), r = this.r;
    for (let i = 0; i < 70; i++) {
      const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * 1.2;
      this.falling.push({
        p: new THREE.Vector3(at.x + Math.cos(ang) * rad * 0.6, 4 + r() * 3.5, at.z + Math.sin(ang) * rad * 0.6),
        land: new THREE.Vector3(at.x + Math.cos(ang) * rad, 0.012 + r() * 0.01, at.z + Math.sin(ang) * rad),
        sp: 0.9 + r() * 0.8, ph: r() * 6, spin: new THREE.Euler(r() * 6, r() * 6, r() * 6),
        col: (r() < 0.5 ? c1 : c2).clone(), slot: this.petalN++ % this.petalMax, delay: r() * 1.2,
      });
    }
    this.petals.count = Math.min(this.petalMax, Math.max(this.petals.count, this.petalN));
  }

  // ------------------------------------------------------------ lamps
  /** a spot on the ring of lamps round the stupa's foot */
  nextLampSpot() {
    const k = this.mine++;
    const ring = Math.floor(k / 54), i = k % 54;
    const rad = 9.15 + ring * 0.28, a = (i / 54) * Math.PI * 2 + ring * 0.05;
    return [this.C.x + Math.cos(a) * rad, this.C.z + Math.sin(a) * rad];
  }
  lamp() {
    if (this.mine >= 216) this.mine = 0;
    const [x, z] = this.nextLampSpot();
    if (!this.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 0.05)) this.lamps.push({ x, z, born: performance.now() / 1000, own: true });
    this.dirty = true;
    return new THREE.Vector3(x, 0.05, z);
  }
  layFestival() {
    const out = [], r = rng(818), { C, HX, HZ } = this;
    // rings round the stupa
    for (let ring = 0; ring < 7; ring++) {
      const rad = 9.6 + ring * 0.42, n = Math.round(rad * 2 * Math.PI / 0.3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.11;
        out.push([C.x + Math.cos(a) * rad, C.z + Math.sin(a) * rad]);
      }
    }
    // lines along the balustrade and scattered patterns on the open floor
    for (let t = -HX + 0.6; t < HX - 0.6; t += 0.3) out.push([t, HZ - 0.55], [t, -HZ + 0.55]);
    for (let t = -HZ + 0.6; t < HZ - 0.6; t += 0.3) out.push([HX - 0.55, t], [-HX + 0.55, t]);
    for (let i = 0; i < 9000 && out.length < this.lampMax; i++) {
      const x = (r() * 2 - 1) * (HX - 0.8), z = (r() * 2 - 1) * (HZ - 0.8);
      const gx = Math.round(x / 0.32) * 0.32, gz = Math.round(z / 0.32) * 0.32;
      if ((Math.round(gx / 0.32) + Math.round(gz / 0.32)) % 3) continue;
      if (Math.hypot(gx - C.x, gz - C.z) < 12.6) continue;
      out.push([gx, gz]);
    }
    return out.filter(([x, z]) => this.free(x, z, 0.06)).slice(0, this.lampMax - 216);
  }
  setFestival(on) {
    this.fest = on;
    const now = performance.now() / 1000, C = this.C;
    this.lamps = this.lamps.filter((l) => l.own);
    if (on)
      for (const [x, z] of this.festSpots) {
        // lit from the stupa outwards
        const d = Math.hypot(x - C.x, z - C.z);
        this.lamps.push({ x, z, born: now + (d - 9.5) * 0.18 + Math.random() * 0.4 });
      }
    this.dirty = true;
  }
  clearLamps() {
    this.lamps = this.lamps.filter((l) => !l.own);
    this.mine = 0;
    this.dirty = true;
  }

  // ------------------------------------------------------------ water and doves
  pour(at) {
    for (const [i, d] of this.drops.entries()) {
      d.m.position.set(at.x + 0.35, at.y + 0.5, at.z);
      d.v.set(-0.6 - Math.random() * 0.3, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.25);
      d.life = -i * 0.025;
      d.y0 = at.y - 0.6;
    }
  }
  release(at) {
    for (const d of this.doves) {
      d.g.position.set(at.x + (Math.random() - 0.5) * 0.8, 0.15, at.z + (Math.random() - 0.5) * 0.8);
      const a = Math.random() * Math.PI * 2;
      d.v.set(Math.cos(a) * 1.4, 2.2 + Math.random() * 1.2, Math.sin(a) * 1.4);
      d.life = -Math.random() * 0.4;
      d.g.visible = true;
    }
  }

  update(t, dt, night) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
    // petals
    if (this.falling.length) {
      for (const f of this.falling) {
        f.delay -= dt;
        if (f.delay > 0) continue;
        const k = Math.min(1, dt * f.sp);
        f.p.y = Math.max(f.land.y, f.p.y - dt * f.sp);
        f.p.x += (f.land.x - f.p.x) * k * 0.6 + Math.sin(t * 2 + f.ph) * dt * 0.4;
        f.p.z += (f.land.z - f.p.z) * k * 0.6 + Math.cos(t * 1.7 + f.ph) * dt * 0.4;
        const landed = f.p.y <= f.land.y + 0.001;
        if (landed) f.p.copy(f.land), (f.done = true);
        e.set(landed ? 0 : f.spin.x + t * 3, f.spin.y + (landed ? 0 : t * 2), landed ? 0 : f.spin.z + t * 2.5);
        m.compose(f.p, q.setFromEuler(e), s);
        this.petals.setMatrixAt(f.slot, m);
        this.petals.setColorAt(f.slot, f.col);
      }
      this.falling = this.falling.filter((f) => !f.done);
      this.petals.instanceMatrix.needsUpdate = true;
      this.petals.instanceColor.needsUpdate = true;
    }
    // lamps: each grows in when lit and flickers
    const now = performance.now() / 1000;
    let n = 0;
    const lit = this.dirty || this.lamps.some((l) => now - l.born < 1);
    for (const l of this.lamps) {
      const age = now - l.born;
      if (age < 0) continue;
      const g = Math.min(1, age * 2.5);
      if (lit) {
        m.compose(new THREE.Vector3(l.x, 0.025, l.z), q.identity(), s.set(g, g, g));
        this.cups.setMatrixAt(n, m);
        m.compose(new THREE.Vector3(l.x, 0.02, l.z), q.identity(), s.set(g, 1, g));
        this.pools.setMatrixAt(n, m);
      }
      const fl = 0.8 + 0.35 * Math.abs(Math.sin(t * 9 + l.x * 13 + l.z * 7));
      m.compose(new THREE.Vector3(l.x, 0.075 + 0.02 * fl * g, l.z), q.identity(), s.set(g, g * fl * 1.4, g));
      this.flames.setMatrixAt(n, m);
      n++;
    }
    this.dirty = false;
    this.cups.count = this.flames.count = this.pools.count = n;
    this.cups.instanceMatrix.needsUpdate = this.flames.instanceMatrix.needsUpdate = true;
    if (lit) this.pools.instanceMatrix.needsUpdate = true;
    this.pools.material.opacity = 0.25 + 0.75 * night;
    this.pools.material.color.setRGB(1, 0.62, 0.25).multiplyScalar(0.35 + 0.65 * night);
    this.flames.material.color.setRGB(1, 0.78 + 0.1 * night, 0.4).multiplyScalar(0.75 + night * 0.9);
    // water
    for (const d of this.drops) {
      if (d.life >= 1) continue;
      d.life += dt / 1.4;
      d.m.visible = d.life > 0 && d.life < 1;
      if (d.life <= 0) continue;
      d.v.y -= 9 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.m.position.y < d.y0) d.life = 1, (d.m.visible = false);
    }
    // doves: up and away, flapping hard
    for (const d of this.doves) {
      if (!d.g.visible) continue;
      d.life += dt / 6;
      if (d.life < 0) continue;
      d.v.y += dt * 0.25;
      d.v.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.5);
      d.g.position.addScaledVector(d.v, dt);
      d.g.rotation.set(-0.4, Math.atan2(d.v.x, d.v.z), 0);
      const flap = Math.sin(t * 22 + d.ph) * 0.9;
      for (const w of d.wings) w.piv.rotation.z = w.sx * flap;
      if (d.life > 1) d.g.visible = false;
    }
  }
}
