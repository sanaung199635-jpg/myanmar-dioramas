// GPU-animated atmosphere. Every particle is a real 3D box: snowflakes, rain, splashes, drips
// from the eaves, kitchen smoke, cart dust, fireflies, butterflies, dragonflies, floating
// leaves, sky lanterns, fireworks. Also lightning, the voxel clouds, the rainbow, and the
// footprints and wheel ruts that carts and people press into the snow.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, rng } from './voxel.js';
import { groundY, WATER, LO, HI, MID, M0, M1, LANE } from './terrain.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const COMMON = {
  uTime: G.uTime,
  uGround: G.uGround,
  uTint: { value: new THREE.Color(1, 1, 1) }, // ambient colour so particles follow the light
  uFall: { value: 0 },
  uDrift: { value: new THREE.Vector2() },
  uWind: G.uWind,
};
const HEAD = /* glsl */ `
attribute vec4 aR;
uniform float uTime, uFall;
uniform vec2 uDrift, uWind;
uniform vec3 uTint;
uniform sampler2D uGround;
varying vec4 vC;
float gnd(vec2 p){ vec2 q = (p + 172.0) / 320.0; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -60.0; return textureLod(uGround, q, 0.0).r * 255.0; }
float h1(float n){ return fract(sin(n) * 43758.5453); }
mat3 rotY(float a){ float s = sin(a), c = cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float s = sin(a), c = cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
`;
function typeOf(v) {
  const x = Array.isArray(v) ? v[0] : v;
  if (x === null || x?.isTexture) return 'sampler2D';
  if (typeof x === 'number') return 'float';
  if (x.isVector4) return 'vec4';
  if (x.isVector3 || x.isColor) return 'vec3';
  return 'vec2';
}
function boxes(scene, count, body, { uniforms = {}, blending = THREE.NormalBlending, seed = 1, order = 5, attr = '' } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = boxGeo.index;
  g.setAttribute('position', boxGeo.attributes.position);
  g.setAttribute('normal', boxGeo.attributes.normal);
  const r = rng(seed);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < a.length; i++) a[i] = r();
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  const decl = Object.keys(uniforms)
    .map((k) => `uniform ${typeOf(uniforms[k].value)} ${k}${Array.isArray(uniforms[k].value) ? `[${uniforms[k].value.length}]` : ''};`)
    .join('\n');
  const m = new THREE.ShaderMaterial({
    uniforms: { ...COMMON, ...uniforms },
    transparent: true,
    depthWrite: false,
    blending,
    vertexShader: `${HEAD}${decl}
      ${attr}
      void main(){ vec3 c = vec3(0.0), s = vec3(1.0); vec4 col = vec4(1.0); mat3 R = mat3(1.0);
        ${body}
        float sh = 0.74 + 0.26 * dot(R * normal, vec3(0.3, 0.85, 0.42));
        vC = vec4(col.rgb * sh, col.a);
        gl_Position = projectionMatrix * viewMatrix * vec4(c + R * (position * s), 1.0); }`,
    fragmentShader: 'varying vec4 vC; void main(){ if (vC.a < 0.004) discard; gl_FragColor = vC; }',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.layers.set(1); // not mirrored in the moat
  scene.add(mesh);
  return { mesh, u: uniforms, geo: g };
}

export const MAX_SNOW = 18000;
export const MAX_RAIN = 5200;

export class Fx {
  constructor(scene, { chimneys, trees, flowers, eaves }) {
    this.scene = scene;
    this.density = 1; // quality scale
    this.snow = boxes(scene, MAX_SNOW, /* glsl */ `
      float k = fract(aR.w * 13.7), sp = mix(8.0, 21.0, aR.w);
      float y = 190.0 - mod(aR.y * 230.0 + uFall * sp, 230.0);
      float sway = sin(uTime * (0.6 + k) + aR.x * 60.0) * (1.2 + k * 1.6);
      float dr = 0.55 + fract(aR.w * 7.3) * 0.9;
      c.x = mod(aR.x * 400.0 + uDrift.x * dr + sway, 400.0) - 212.0;
      c.z = mod(aR.z * 400.0 + uDrift.y * dr + cos(uTime * 0.7 + aR.z * 50.0) * 1.6, 400.0) - 212.0;
      c.y = y;
      s = vec3(mix(0.34, 1.3, k * k));
      if (k > 0.8) s *= vec3(1.0, 0.45, 1.0);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = rotY(uTime * (k - 0.5) * 3.0 + aR.x * 6.0) * rotX(uTime * (aR.w - 0.3) * 2.0 + aR.z * 6.0);
      vec3 lm = textureLod(uLight, c.xz / 380.0 + 0.5, 0.0).rgb * smoothstep(20.0, 3.0, y - gnd(c.xz)) * uLampPow;
      col = vec4(uTint * 1.15 + lm * 1.1, mix(0.5, 0.98, fract(aR.w * 31.0)) * smoothstep(190.0, 165.0, y) * smoothstep(-40.0, -15.0, y));`, { uniforms: { uLight: G.uLight, uLampPow: G.uLampPow }, seed: 5 });
    this.rain = boxes(scene, MAX_RAIN, /* glsl */ `
      float sp = mix(120.0, 165.0, aR.w);
      float y = 180.0 - mod(aR.y * 220.0 + uFall * sp, 220.0);
      vec2 w = uWind * 0.11;
      c = vec3(mod(aR.x * 400.0 + uDrift.x * 2.0 - y * w.x, 400.0) - 212.0, y, mod(aR.z * 400.0 + uDrift.y * 2.0 - y * w.y, 400.0) - 212.0);
      s = vec3(0.13, mix(3.5, 7.0, aR.w), 0.13);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = mat3(1.0, 0.0, 0.0, -w.x, 1.0, -w.y, 0.0, 0.0, 1.0);
      col = vec4(uTint * vec3(0.72, 0.85, 1.0), 0.42);`, { seed: 6 });
    this.splash = boxes(scene, 2200, /* glsl */ `
      float t = uTime * 2.4 + aR.w * 9.0, f = fract(t), n = floor(t);
      vec2 p = vec2(h1(aR.x * 91.0 + n), h1(aR.y * 57.0 + n * 1.7)) * 318.0 - 171.0;
      c = vec3(p.x, gnd(p) + 0.1 + f * (1.0 - f) * 2.6, p.y);
      s = vec3(0.28 + f * 0.9, 0.2 * (1.0 - f), 0.28 + f * 0.9);
      R = rotY(aR.z * 6.0);
      col = vec4(uTint * vec3(0.85, 0.95, 1.05), (1.0 - f) * 0.5);`, { seed: 7 });

    const V4 = THREE.Vector4;
    const src = chimneys.map(([x, y, z]) => new V4(x, y, z, 1.5));
    while (src.length < 12) src.push(src[src.length % Math.max(1, chimneys.length)]);
    src.length = 12;
    this.smoke = boxes(scene, 360, /* glsl */ `
      int i = int(aR.x * 11.99);
      vec4 o = uSrc[i];
      float t = fract(uTime * 0.075 * (0.8 + aR.w * 0.4) + aR.y);
      float a = aR.z * 6.28 + t * 3.0;
      c = o.xyz + vec3(cos(a), 0.0, sin(a)) * t * 1.5 * o.w + vec3(uWind.x, 0.0, uWind.y) * t * t * 6.0;
      c.y += t * 15.0 * o.w;
      s = vec3((0.22 + t * 0.85) * o.w);
      R = rotY(a) * rotX(a * 0.7);
      col = vec4(uTint * uTint * 1.02, 0.28 * smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.5));`, { uniforms: { uSrc: { value: src } }, seed: 8 });

    // fireflies hover around random trees
    const homes = [];
    const r = rng(99);
    for (let i = 0; i < 32; i++) {
      // by the water and among the trees
      const t = trees[Math.floor(r() * trees.length)], a = (r() - 0.5) * 200, q = [[a, 113], [113, a], [-a, -113], [-113, a]][i % 4];
      homes.push(i % 3 ? new THREE.Vector3(t.x, t.y + 2, t.z) : new THREE.Vector3(q[0], 9, q[1]));
    }
    this.flies = boxes(scene, 320, /* glsl */ `
      vec3 o = uHome[int(aR.x * 31.99)];
      float t = uTime * (0.25 + aR.w * 0.3) + aR.y * 40.0;
      c = o + vec3(sin(t) * 5.0 + sin(t * 2.3) * 1.6, 1.8 + sin(t * 1.7 + aR.z * 9.0) * 1.8 + aR.z * 3.0, cos(t * 0.9) * 5.0 + cos(t * 2.9) * 1.4);
      s = vec3(0.3);
      float b = pow(max(0.0, sin(uTime * (1.1 + aR.z) + aR.w * 40.0)), 3.0);
      col = vec4(vec3(1.4, 2.6, 0.45) * (0.5 + b * 1.6), b * uOn);`, { uniforms: { uHome: { value: homes }, uOn: { value: 0 } }, seed: 9 });

    // rain runs off the eaves in strings of drops
    const E0 = eaves.map(([a, b, c, d]) => new V4(a, b, c, d)), E1 = eaves.map((l) => l[4]);
    this.drips = boxes(scene, 760, /* glsl */ `
      int i = int(aR.x * ${(eaves.length - 0.01).toFixed(2)});
      vec4 l = uEave[i]; float y0 = uEaveY[i];
      float t = fract(uTime * (0.85 + aR.w * 0.3) + aR.y * 7.0), k = floor(aR.z * 46.0) / 46.0;
      c = vec3(mix(l.x, l.z, k), y0 - t * t * 24.0, mix(l.y, l.w, k));
      s = vec3(0.16, 0.5 + t * 0.9, 0.16);
      if (c.y < gnd(c.xz)) s = vec3(0.0);
      col = vec4(uTint * vec3(0.85, 0.96, 1.08), 0.72 * uOn);`, { uniforms: { uEave: { value: E0 }, uEaveY: { value: E1 }, uOn: { value: 0 } }, seed: 21 });

    // ---------------------------------------------------------------- small wings
    const pickN = (list, n) => Array.from({ length: n }, () => {
      const f = list[Math.floor(r() * list.length)];
      return new THREE.Vector3(f.x, f.y, f.z);
    });
    // butterflies: a body and two wings that really beat
    this.butter = boxes(scene, 3 * 54, /* glsl */ `
      float id = floor(float(gl_InstanceID) / 3.0), part = mod(float(gl_InstanceID), 3.0);
      float a1 = h1(id * 1.7 + 0.3), a2 = h1(id * 2.9 + 4.1), a3 = h1(id * 5.3 + 1.7);
      vec3 o = uHome[int(a1 * 17.99)];
      float t = uTime * (0.35 + a2 * 0.3) + a3 * 40.0;
      vec3 b = o + vec3(sin(t) * 4.0 + sin(t * 2.7) * 1.3, 2.0 + sin(t * 1.9 + a1 * 9.0) * 0.9 + sin(uTime * 9.0 + id) * 0.16, cos(t * 0.8) * 4.0 + cos(t * 2.1) * 1.4);
      float yaw = atan(cos(t) * 4.0 + cos(t * 2.7) * 3.5, -sin(t * 0.8) * 3.2 - sin(t * 2.1) * 2.9);
      mat3 Y = rotY(-yaw);
      float q = part < 0.5 ? 0.0 : part < 1.5 ? 1.0 : -1.0, fl = sin(uTime * 19.0 + id * 3.0) * 1.05;
      float ca = cos(fl * q), sa = sin(fl * q);
      R = Y * mat3(ca, sa, 0., -sa, ca, 0., 0., 0., 1.);
      c = b + R * vec3(q * 0.32, 0.0, 0.0);
      s = q == 0.0 ? vec3(0.1, 0.1, 0.5) : vec3(0.56, 0.05, 0.6);
      vec3 w = a2 < 0.3 ? vec3(1.0, 0.72, 0.16) : a2 < 0.55 ? vec3(0.95, 0.4, 0.2) : a2 < 0.8 ? vec3(0.45, 0.65, 1.0) : vec3(1.0, 0.95, 0.85);
      col = vec4((q == 0.0 ? vec3(0.1) : w) * uTint, uOn);`, { uniforms: { uHome: { value: pickN(flowers, 18) }, uOn: { value: 0 } }, seed: 22 });
    // dragonflies dart and hover over the lotus
    this.dragon = boxes(scene, 4 * 34, /* glsl */ `
      float id = floor(float(gl_InstanceID) / 4.0), part = mod(float(gl_InstanceID), 4.0);
      float a1 = h1(id * 1.3 + 0.7), a2 = h1(id * 3.1 + 2.1);
      vec3 o = uHome[int(a1 * 17.99)];
      float T = uTime * 0.42 + a2 * 30.0, n = floor(T), f = smoothstep(0.0, 0.34, fract(T)); // dash, then hang still
      vec3 p0 = vec3(h1(n + id * 7.0), h1(n * 1.7 + id * 3.0), h1(n * 2.3 + id)), p1 = vec3(h1(n + 1.0 + id * 7.0), h1((n + 1.0) * 1.7 + id * 3.0), h1((n + 1.0) * 2.3 + id));
      vec3 b = o + mix(p0, p1, f) * vec3(9.0, 2.2, 9.0) + vec3(-4.5, 1.0 + sin(uTime * 3.0 + id) * 0.12, -4.5);
      vec2 dd = p1.xz - p0.xz; float yaw = atan(dd.x, dd.y);
      R = rotY(-yaw);
      if (part < 0.5) { c = b; s = vec3(0.11, 0.11, 1.15); col = vec4(mix(vec3(0.1, 0.6, 0.65), vec3(0.85, 0.2, 0.15), step(0.5, a2)) * uTint, uOn); }
      else if (part < 1.5) { c = b + R * vec3(0.0, 0.03, 0.56); s = vec3(0.24); col = vec4(vec3(0.1, 0.3, 0.3) * uTint, uOn); }
      else { c = b + R * vec3(0.0, 0.08 + sin(uTime * 60.0 + part) * 0.05, part < 2.5 ? 0.34 : 0.12); s = vec3(1.35, 0.03, 0.2); col = vec4(vec3(0.85, 0.95, 1.0) * uTint, 0.55 * uOn); }`, { uniforms: { uHome: { value: pickN(this.reedHomes(r), 18) }, uOn: { value: 0 } }, seed: 23 });
    // fallen leaves ride the current
    this.leaves = boxes(scene, 170, /* glsl */ `
      float L = 404.0, d = fract(aR.x + uTime * 0.0011 * (0.6 + aR.w)) * 4.0, sd = floor(d), a = (fract(d) - 0.5) * 2.0;
      float rr = mix(${(M0 + 2).toFixed(1)}, ${(M1 - 2).toFixed(1)}, aR.z) + sin(uTime * 0.2 + aR.y * 30.0) * 0.8;
      vec2 p = vec2(a * rr, rr);
      p = sd < 0.5 ? p : sd < 1.5 ? vec2(p.y, -p.x) : sd < 2.5 ? -p : vec2(-p.y, p.x);
      c = vec3(p.x, ${(WATER + 0.06).toFixed(2)} + sin(uTime + aR.y * 20.0) * 0.04, p.y);
      s = vec3(0.5, 0.06, 0.28) * (0.6 + aR.w * 0.6);
      R = rotY(aR.y * 6.28 + sin(uTime * 0.3 + aR.x * 40.0) * 0.8);
      col = vec4(mix(vec3(0.62, 0.36, 0.1), vec3(0.45, 0.5, 0.14), step(0.5, aR.y)) * uTint, 0.95);`, { seed: 24, order: 2 });

    // ---------------------------------------------------------------- festival: sky lanterns and fireworks
    this.lanterns = boxes(scene, 46, /* glsl */ `
      float t = fract(uTime * 0.0135 * (0.75 + aR.w * 0.5) + aR.y);
      vec2 o = aR.x < 0.5 ? vec2((aR.x - 0.25) * 90.0, 118.0) : vec2((aR.x - 0.75) * 60.0, 56.0);
      c = vec3(o.x, gnd(o) + 2.0 + t * 150.0, o.y + aR.z * 8.0);
      c.xz += uWind * t * 30.0 * (aR.w - 0.2) + vec2(sin(uTime * 0.4 + aR.x * 30.0), cos(uTime * 0.33 + aR.z * 30.0)) * (1.0 + t * 9.0);
      s = vec3(1.3, 1.85, 1.3) * uOn * smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.86, t);
      R = rotY(uTime * 0.3 + aR.x * 6.0);
      col = vec4(mix(vec3(1.9, 0.72, 0.2), vec3(2.6, 1.35, 0.5), step(0.2, -position.y)) * (0.88 + 0.12 * sin(uTime * 9.0 + aR.x * 60.0)), 0.95);`, { uniforms: { uOn: { value: 0 } }, seed: 10 });
    const SH = 8;
    this.shells = Array.from({ length: SH }, () => ({ o: new V4(0, 0, 0, 99), c: new V4(1, 1, 1, 30) }));
    this.sparks = boxes(scene, SH * 130, /* glsl */ `
      int i = gl_InstanceID % ${SH};
      vec4 o = uO[i]; vec4 k = uK[i];
      float t = o.w;
      float u = aR.x * 2.0 - 1.0, a = aR.y * 6.2832;
      vec3 d = vec3(sqrt(1.0 - u * u) * cos(a), u, sqrt(1.0 - u * u) * sin(a));
      float sp = k.w * (aR.z < 0.7 ? 1.0 : 0.55);
      c = o.xyz + d * sp * (1.0 - exp(-t * 1.9));
      c.y -= t * t * 3.4;
      float life = clamp(1.0 - t / (2.0 + aR.w * 0.9), 0.0, 1.0);
      s = vec3(1.35 * life + 0.15) * uBig * smoothstep(-0.06, 0.22, t);
      R = rotY(aR.w * 6.0 + t * 3.0);
      // rising shell: a short tail of sparks before it bursts
      if (t < 0.0) { float q = -t; c = o.xyz - vec3(sin(aR.x * 40.0) * 0.4, q * 62.0 + aR.y * 7.0, cos(aR.x * 40.0) * 0.4); life = step(aR.z, 0.16) * (1.0 - aR.y) * 0.7; s = vec3(0.5); if (c.y < 12.0) life = 0.0; }
      vec3 w = aR.z < 0.7 ? k.rgb : vec3(1.0, 0.85, 0.5);
      float tw = 0.65 + 0.35 * sin(uTime * 30.0 + aR.w * 80.0);
      col = vec4(mix(vec3(1.0, 0.8, 0.5), w, smoothstep(0.0, 0.18, t)) * 2.3 * (0.35 + 0.65 * life) * tw, smoothstep(0.0, 0.35, life));
      if (life <= 0.0) s = vec3(0.0);`, { uniforms: { uBig: { value: 1 }, uO: { value: this.shells.map((q) => q.o) }, uK: { value: this.shells.map((q) => q.c) } }, blending: THREE.AdditiveBlending, seed: 11 });
    // the mirror shows them too
    this.sparks.mesh.layers.enable(0);
    this.lanterns.mesh.layers.enable(0);

    this.buildBolt();

    // dust kicked up by hooves and wheels: a ring buffer of puffs
    this.puffN = 220;
    this.puffs = boxes(scene, this.puffN * 3, /* glsl */ `
      float t = (uTime - aP.w) * 0.42;
      vec3 j = aR.xyz - 0.5;
      c = aP.xyz + j * vec3(1.6, 0.5, 1.6) + vec3(j.x, 0.0, j.z) * t * 5.0 + vec3(uWind.x, 0.0, uWind.y) * t * t * 4.0;
      c.y += t * (1.6 + aR.w * 2.6);
      s = vec3(0.22 + t * 1.5) * step(0.0, t) * step(t, 1.0) * uOn;
      R = rotY(aR.w * 6.0 + t) * rotX(aR.x * 6.0);
      col = vec4(uTint * vec3(0.98, 0.8, 0.56), 0.34 * (1.0 - t) * (1.0 - t));`, { uniforms: { uOn: { value: 1 } }, seed: 13, attr: 'attribute vec4 aP;' });
    this.puffA = new THREE.InstancedBufferAttribute(new Float32Array(this.puffN * 12).fill(-99), 4);
    this.puffs.geo.setAttribute('aP', this.puffA);
    this.puffI = 0;

    this.buildClouds();
    this.buildPrints();
    this.buildRainbow();
  }

  reedHomes(r) {
    return Array.from({ length: 60 }, (_, i) => {
      const t = (r() - 0.5) * 190, d = i % 2 ? 110 : 92, p = [[t, d], [d, -t], [-t, -d], [-d, t]][i % 4];
      return { x: p[0], y: WATER, z: p[1] };
    });
  }
  /** fires one shell; resolves its colour for the light map */
  burst(x, y, z, hex, size = 30) {
    const k = (this.shellI = ((this.shellI || 0) + 1) % this.shells.length), q = this.shells[k], c = new THREE.Color(hex);
    q.o.set(x, y, z, -1.1);
    q.c.set(c.r, c.g, c.b, size);
    q.fresh = true;
    return q;
  }

  // ---------------------------------------------------------------- lightning
  buildBolt() {
    this.boltM = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 6, 9), transparent: true, depthWrite: false }), 90);
    this.boltM.count = 0;
    this.boltM.frustumCulled = false;
    this.boltM.name = 'lightning';
    this.scene.add(this.boltM);
    this.boltT = 9;
  }
  strike(x, z) {
    const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    const run = (a, steps, w, lean) => {
      for (let i = 0; i < steps && n < 90; i++) {
        const b = a.clone().add(new THREE.Vector3((Math.random() - 0.5) * 11 + lean, -5 - Math.random() * 5, (Math.random() - 0.5) * 11));
        const v = b.clone().sub(a), l = v.length();
        d.position.copy(a).add(b).multiplyScalar(0.5);
        d.quaternion.setFromUnitVectors(up, v.normalize());
        d.scale.set(w, l, w);
        d.updateMatrix();
        this.boltM.setMatrixAt(n++, d.matrix);
        if (w > 0.6 && Math.random() < 0.3) run(b, 4 + Math.floor(Math.random() * 4), 0.4, (Math.random() - 0.5) * 9);
        a = b;
        if (a.y < groundY(a.x, a.z) + 2) break;
      }
    };
    run(new THREE.Vector3(x, 165, z), 24, 0.9, 0);
    this.boltM.count = n;
    this.boltM.instanceMatrix.needsUpdate = true;
    this.boltT = 0;
  }

  // ---------------------------------------------------------------- voxel clouds
  buildClouds() {
    const w = pal('#ffffff'), w2 = pal('#f1f4fa'), w3 = pal('#dfe6f2');
    const r = rng(31);
    this.cloudMat = voxMat(1.5, [], { transparent: true, opacity: 0.86 });
    this.clouds = [];
    const geos = [];
    for (let k = 0; k < 4; k++) {
      const v = new Vox(-18, -5, -11, 18, 9, 11);
      const n = 6 + k;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) - 0.5;
        const s = 3.4 + r() * 2.6 * (1 - Math.abs(t));
        v.ell(t * 24, 0, (r() - 0.5) * 8, s * 1.35, s * 0.8, s, (x, y) => (y < -1 ? w3 : y < 1 ? w2 : w));
      }
      for (let x = -18; x < 18; x++) for (let z = -11; z < 11; z++) for (let y = -5; y < -2; y++) v.set(x, y, z, 0);
      geos.push(meshVox(v, 1.5));
    }
    const add = (o) => {
      const m = new THREE.Mesh(geos[this.clouds.length % 4], this.cloudMat);
      m.renderOrder = 3;
      m.layers.set(1);
      this.scene.add(m);
      this.clouds.push({ m, k: 0, ...o });
    };
    // need: cloudiness above which the cloud exists
    for (let i = 0; i < 9; i++) add({ x: -230 + i * 56 + r() * 20, z: MID + (r() - 0.5) * 300, y: 142 + r() * 20, sp: 1.6 + r() * 1.4, s: 0.85 + r() * 0.55, need: 0.12 + (i % 3) * 0.16 });
    for (let i = 0; i < 7; i++) add({ x: -230 + i * 70 + r() * 20, z: MID + (i % 2 ? 1 : -1) * (196 + r() * 40), y: -20 + r() * 46, sp: 1 + r(), s: 0.8 + r() * 0.5, need: i % 2 ? 0.1 : 0.3 });
  }

  // ---------------------------------------------------------------- footprints in the snow
  buildPrints() {
    this.PN = 1100;
    const mat = new THREE.MeshStandardMaterial({ color: '#8fa6c6', roughness: 1, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.prints = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.74), mat, this.PN);
    this.prints.receiveShadow = true;
    this.prints.frustumCulled = false;
    this.prints.name = 'footprints';
    this.prints.renderOrder = 1;
    this.pAge = new Float32Array(this.PN).fill(1e9);
    this.pData = Array.from({ length: this.PN }, () => ({ x: 0, y: -999, z: 0, r: 0 }));
    this.pi = 0;
    this.pd = new THREE.Object3D();
    this.pd.scale.setScalar(0);
    this.pd.updateMatrix();
    for (let i = 0; i < this.PN; i++) this.prints.setMatrixAt(i, this.pd.matrix);
    this.scene.add(this.prints);
  }
  footprint(x, z, yaw, size = 1, kind = 'foot') {
    if (G.uSnow.value < 0.3) return;
    const i = this.pi;
    this.pi = (i + 1) % this.PN;
    this.pAge[i] = 0;
    this.pData[i] = { x, y: groundY(x, z) + 0.04, z, r: yaw, s: size, rut: kind === 'rut' };
  }

  puff(x, y, z, k = 1) {
    if (G.uWet.value > 0.35 || G.uSnow.value > 0.5) return;
    for (let i = 0; i < 3; i++) if (i === 0 || Math.random() < k) this.puffA.setXYZW(this.puffI * 3 + i, x, y, z, G.uTime.value);
    this.puffI = (this.puffI + 1) % this.puffN;
    this.puffA.needsUpdate = true;
  }

  // ---------------------------------------------------------------- rainbow after rain
  buildRainbow() {
    const seg = 120, bands = 14, pos = [], uv = [], ind = [];
    for (let b = 0; b <= bands; b++) for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI, R = 150 + (b / bands) * 22;
      pos.push(Math.cos(a) * R, Math.sin(a) * R, 0), uv.push(i / seg, b / bands);
    }
    for (let b = 0; b < bands; b++) for (let i = 0; i < seg; i++) {
      const n = b * (seg + 1) + i;
      ind.push(n, n + 1, n + seg + 2, n, n + seg + 2, n + seg + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    this.bowU = { uA: { value: 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.bowU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vU; varying float vY; uniform float uA;
        vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
        void main(){ float b = (floor(vU.y * 14.0) + 0.5) / 14.0; // stepped, pixel-art bands
          vec3 c = hue(0.78 * (1.0 - b)); float f = sin(b * 3.1416);
          gl_FragColor = vec4(mix(c, vec3(1.0), 0.18) * 1.05, min(1.0, f * 1.5) * uA * 0.5 * smoothstep(8.0, 70.0, vY)); }`,
    }));
    m.renderOrder = 1.5;
    m.frustumCulled = false;
    m.layers.set(1);
    this.bow = m;
    this.scene.add(m);
  }

  /** st: { snow, rain, cloud, wind, tint, flies, wings, fest, bow, camAz } */
  update(dt, st) {
    COMMON.uFall.value += dt;
    COMMON.uDrift.value.x += G.uWind.value.x * dt * 4.2;
    COMMON.uDrift.value.y += G.uWind.value.y * dt * 4.2;
    COMMON.uTint.value.copy(st.tint);
    const set = (f, n) => {
      f.geo.instanceCount = Math.floor(n);
      f.mesh.visible = n >= 1;
    };
    set(this.snow, MAX_SNOW * st.snow * this.density);
    set(this.rain, MAX_RAIN * st.rain * this.density);
    set(this.splash, 2200 * st.rain * this.density);
    set(this.drips, 760 * Math.min(1, st.rain * 1.2) * this.density);
    this.drips.u.uOn.value = Math.min(1, st.rain * 1.5);
    const day = st.wings;
    for (const f of [this.butter, this.dragon]) (f.u.uOn.value = day), (f.mesh.visible = day > 0.02);
    this.lanterns.u.uOn.value = st.fest;
    this.lanterns.mesh.visible = st.fest > 0.02;
    let lit = false;
    for (const q of this.shells) q.o.w < 5 && ((q.o.w += dt), (lit = true));
    this.sparks.mesh.visible = lit;
    this.sparks.u.uBig.value = st.big; // still bright dots from far away
    // two quick flickers, then dark again
    this.boltT += dt;
    const b = this.boltT, fl = b < 0.09 ? 1 : b < 0.15 ? 0.15 : b < 0.3 ? 0.85 : Math.max(0, 0.6 - (b - 0.3) * 2.2);
    G.uFlash.value = b < 0.8 ? fl * 0.9 : 0;
    this.boltM.visible = b < 0.5;
    this.boltM.material.opacity = fl;
    this.flies.u.uOn.value = st.flies;
    this.flies.mesh.visible = st.flies > 0.01;
    this.puffs.u.uOn.value = 1 - Math.min(1, G.uWet.value * 2);
    this.bowU.uA.value = st.bow;
    this.bow.visible = st.bow > 0.01;
    if (this.bow.visible) {
      // always stands on the far side, facing the viewer
      const a = st.camAz;
      this.bow.position.set(MID - Math.sin(a) * 128, 2, MID - Math.cos(a) * 128);
      this.bow.rotation.y = a;
    }
    const time = G.uTime.value;
    for (const c of this.clouds) {
      const want = st.cloud > c.need ? 1 : 0;
      c.k += (want - c.k) * Math.min(1, dt * 0.6);
      c.x += c.sp * dt * (0.3 + st.wind);
      if (c.x > 250) c.x = -250;
      const edge = Math.min(1, (250 - Math.abs(c.x)) / 45);
      const s = c.s * c.k * Math.max(0, edge);
      // a cloud that drifts in front of the palace (seen from the camera) thins away
      const ca = Math.cos(st.camAz), sa = Math.sin(st.camAz), side = c.x * ca - c.z * sa, front = c.x * sa + c.z * ca;
      const lift = c.y - 60 - front * 0.7; // height on screen relative to the spire
      const hide = front > -110 ? Math.max(0, 1 - Math.hypot(side / 92, lift / 92)) : 0;
      const clear = 1 - Math.min(1, hide * 3);
      c.m.visible = s * clear > 0.03;
      c.m.scale.setScalar(Math.max(0.001, s * clear));
      c.m.position.set(c.x, c.y + Math.sin(time * 0.2 + c.z) * 1.2, c.z);
    }

    // footprints slowly fill in again (faster while it snows, or when it melts)
    const fill = dt * (0.5 + st.snow * 0.9 + (G.uSnow.value < 0.3 ? 8 : 0));
    this.prints.visible = G.uSnow.value > 0.12;
    if (this.prints.visible) {
      const d = this.pd;
      for (let i = 0; i < this.PN; i++) {
        this.pAge[i] += fill;
        const p = this.pData[i];
        const k = Math.max(0, 1 - this.pAge[i] / 34);
        d.position.set(p.x, p.y, p.z);
        d.rotation.y = p.r;
        const s = k > 0 ? Math.min(1, k * 1.8) * (p.s || 1) : 0;
        d.scale.set(s * (p.rut ? 1.1 : 1), s, s * (p.rut ? 1.5 : 1));
        d.updateMatrix();
        this.prints.setMatrixAt(i, d.matrix);
      }
      this.prints.instanceMatrix.needsUpdate = true;
    }
  }
}
