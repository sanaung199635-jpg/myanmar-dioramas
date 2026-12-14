// GPU-animated atmosphere. Every particle is a real 3D box: snowflakes, rain, splashes,
// blown sand, incense and kitchen smoke, cart dust, fireflies. Also the voxel clouds, the
// rainbow, and the footprints and wheel ruts that carts and people press into the snow.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, rng } from './voxel.js';
import { groundY, FALL, WATER } from './terrain.js';
import { SOURCE } from './source.js';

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
float gnd(vec2 p){ vec2 q = (p + 160.0) / 320.0; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -60.0; return textureLod(uGround, q, 0.0).r * 255.0; }
float h1(float n){ return fract(sin(n) * 43758.5453); }
mat3 rotY(float a){ float s = sin(a), c = cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float s = sin(a), c = cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
`;
function typeOf(v) {
  const x = Array.isArray(v) ? v[0] : v;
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
  scene.add(mesh);
  return { mesh, u: uniforms, geo: g };
}

export const MAX_SNOW = 18000;
export const MAX_RAIN = 5200;
export const MAX_SAND = 4200;

export class Fx {
  constructor(scene, { censers, chimneys, trees }) {
    this.scene = scene;
    this.density = 1; // quality scale
    this.snow = boxes(scene, MAX_SNOW, /* glsl */ `
      float k = fract(aR.w * 13.7), sp = mix(8.0, 21.0, aR.w);
      float y = 190.0 - mod(aR.y * 230.0 + uFall * sp, 230.0);
      float sway = sin(uTime * (0.6 + k) + aR.x * 60.0) * (1.2 + k * 1.6);
      float dr = 0.55 + fract(aR.w * 7.3) * 0.9;
      c.x = mod(aR.x * 400.0 + uDrift.x * dr + sway, 400.0) - 200.0;
      c.z = mod(aR.z * 400.0 + uDrift.y * dr + cos(uTime * 0.7 + aR.z * 50.0) * 1.6, 400.0) - 200.0;
      c.y = y;
      s = vec3(mix(0.3, 1.1, k * k));
      if (k > 0.8) s *= vec3(1.0, 0.45, 1.0);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = rotY(uTime * (k - 0.5) * 3.0 + aR.x * 6.0) * rotX(uTime * (aR.w - 0.3) * 2.0 + aR.z * 6.0);
      col = vec4(uTint * 1.15, mix(0.5, 0.98, fract(aR.w * 31.0)) * smoothstep(190.0, 165.0, y) * smoothstep(-40.0, -15.0, y));`, { seed: 5 });
    this.rain = boxes(scene, MAX_RAIN, /* glsl */ `
      float sp = mix(120.0, 165.0, aR.w);
      float y = 180.0 - mod(aR.y * 220.0 + uFall * sp, 220.0);
      vec2 w = uWind * 0.11;
      c = vec3(mod(aR.x * 400.0 + uDrift.x * 2.0 - y * w.x, 400.0) - 200.0, y, mod(aR.z * 400.0 + uDrift.y * 2.0 - y * w.y, 400.0) - 200.0);
      s = vec3(0.13, mix(3.5, 7.0, aR.w), 0.13);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = mat3(1.0, 0.0, 0.0, -w.x, 1.0, -w.y, 0.0, 0.0, 1.0);
      col = vec4(uTint * vec3(0.72, 0.85, 1.0), 0.42);`, { seed: 6 });
    this.splash = boxes(scene, 2200, /* glsl */ `
      float t = uTime * 2.4 + aR.w * 9.0, f = fract(t), n = floor(t);
      vec2 p = vec2(h1(aR.x * 91.0 + n), h1(aR.y * 57.0 + n * 1.7)) * 318.0 - 159.0;
      c = vec3(p.x, gnd(p) + 0.1 + f * (1.0 - f) * 2.6, p.y);
      s = vec3(0.28 + f * 0.9, 0.2 * (1.0 - f), 0.28 + f * 0.9);
      R = rotY(aR.z * 6.0);
      col = vec4(uTint * vec3(0.85, 0.95, 1.05), (1.0 - f) * 0.5);`, { seed: 7 });

    // sandstorm: streaks of grit racing along the ground
    this.sand = boxes(scene, MAX_SAND, /* glsl */ `
      float sp = mix(20.0, 46.0, aR.w);
      vec2 w = normalize(uWind + 1e-4);
      float run = mod(aR.x * 420.0 + uTime * sp, 420.0) - 210.0, side = (aR.z - 0.5) * 420.0 + sin(uTime * 0.6 + aR.x * 40.0) * 5.0;
      c.xz = w * run + vec2(-w.y, w.x) * side;
      float lift = pow(aR.y, 2.2) * 58.0;
      c.y = max(gnd(c.xz), 4.0) + 0.5 + lift + sin(uTime * 2.2 + aR.w * 50.0 + run * 0.06) * 1.8;
      float edge = smoothstep(205.0, 160.0, max(abs(c.x), abs(c.z)));
      s = vec3(mix(1.2, 4.6, aR.w), 0.2, 0.2) * mix(0.6, 1.2, fract(aR.w * 9.0));
      R = mat3(w.x, 0.0, w.y, 0.0, 1.0, 0.0, -w.y, 0.0, w.x);
      col = vec4(uTint * vec3(0.86, 0.62, 0.36), 0.5 * edge * (1.0 - lift / 70.0));`, { seed: 12 });

    const V4 = THREE.Vector4;
    const src = [...censers, ...censers].map(([x, y, z]) => new V4(x, y, z, 1));
    for (const [x, y, z] of chimneys) src.push(new V4(x, y, z, 1.7));
    while (src.length < 12) src.push(src[src.length % 4]);
    src.length = 12;
    this.smoke = boxes(scene, 360, /* glsl */ `
      int i = int(aR.x * 11.99);
      vec4 o = uSrc[i];
      float t = fract(uTime * 0.075 * (0.8 + aR.w * 0.4) + aR.y);
      float a = aR.z * 6.28 + t * 3.0;
      c = o.xyz + vec3(cos(a), 0.0, sin(a)) * t * 1.5 * o.w + vec3(uWind.x, 0.0, uWind.y) * t * t * 6.0;
      c.y += t * 15.0 * o.w;
      s = vec3((0.3 + t * 1.5) * o.w);
      R = rotY(a) * rotX(a * 0.7);
      col = vec4(uTint * uTint * 1.02, 0.34 * smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.3));`, { uniforms: { uSrc: { value: src } }, seed: 8 });

    // fireflies hover around random trees
    const homes = [];
    const r = rng(99);
    for (let i = 0; i < 32; i++) {
      const t = trees[Math.floor(r() * trees.length)];
      homes.push(new THREE.Vector3(t.x, t.y + 2, t.z));
    }
    this.flies = boxes(scene, 320, /* glsl */ `
      vec3 o = uHome[int(aR.x * 31.99)];
      float t = uTime * (0.25 + aR.w * 0.3) + aR.y * 40.0;
      c = o + vec3(sin(t) * 5.0 + sin(t * 2.3) * 1.6, 1.8 + sin(t * 1.7 + aR.z * 9.0) * 1.8 + aR.z * 3.0, cos(t * 0.9) * 5.0 + cos(t * 2.9) * 1.4);
      s = vec3(0.3);
      float b = pow(max(0.0, sin(uTime * (1.1 + aR.z) + aR.w * 40.0)), 3.0);
      col = vec4(vec3(1.4, 2.6, 0.45) * (0.5 + b * 1.6), b * uOn);`, { uniforms: { uHome: { value: homes }, uOn: { value: 0 } }, seed: 9 });

    // the falls: droplets thrown clear of the curtain, and the mist they end in
    const uF = { uFz: { value: new THREE.Vector2(FALL.z0, FALL.z1) } };
    const lip = `${FALL.x.toFixed(1)}`, wy = WATER.toFixed(1);
    this.drops = boxes(scene, 900, /* glsl */ `
      float t = fract(uTime * 0.34 + aR.y), n = floor(uTime * 0.34 + aR.y);
      float tt = t * (1.7 + aR.w * 0.9);
      float d = tt * tt * 13.0;
      c = vec3(${lip} - 1.0 - sqrt(d) * (1.1 + aR.w * 0.55) - h1(aR.x * 37.0 + n) * 1.6, ${wy} + 0.5 - d + sin(min(tt, 0.5) * 6.28) * aR.z * 1.3, mix(uFz.x, uFz.y, h1(aR.x * 91.0 + n)) + (aR.z - 0.5) * t * 5.0);
      s = vec3(0.3 + aR.w * 0.35) * vec3(1.0, 1.0 + tt * 0.8, 1.0);
      col = vec4(uTint * vec3(0.95, 1.03, 1.08), 0.75 * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.6, 1.0, t)));`, { uniforms: { ...uF }, seed: 41 });
    this.spray = boxes(scene, 420, /* glsl */ `
      float t = fract(uTime * 0.11 * (0.7 + aR.w * 0.6) + aR.y), k = fract(aR.w * 17.0);
      float y = mix(-74.0, -24.0, k);
      c = vec3(${lip} - 6.0 - (1.0 - k) * 4.0 - t * (5.0 + aR.z * 9.0), y + t * 7.0, mix(uFz.x - 3.0, uFz.y + 3.0, aR.x) + (aR.z - 0.5) * t * 12.0);
      c.xz += uWind * t * t * 3.0;
      s = vec3(1.0 + t * 4.2 + aR.z * 1.4);
      R = rotY(aR.z * 6.28 + t) * rotX(aR.x * 6.28);
      col = vec4(uTint * vec3(0.97, 1.02, 1.06), 0.17 * smoothstep(0.0, 0.2, t) * (1.0 - t) * mix(1.0, 0.45, k));`, { uniforms: { ...uF }, seed: 42 });

    // the spring: spray jumping where the water lands, and a little standing mist
    const v2 = (a) => `vec2(${a[0].toFixed(3)}, ${a[1].toFixed(3)})`;
    this.spring = boxes(scene, 420, /* glsl */ `
      float big = step(0.62, aR.w), sp = mix(1.15, 0.16, big), n = floor(uTime * sp + aR.y * 9.0), t = fract(uTime * sp + aR.y * 9.0);
      float r1 = h1(aR.x * 71.0 + n), up = step(0.7, aR.z);
      vec2 p = ${v2(SOURCE.o)} + ${v2(SOURCE.f)} * (mix(15.5, 9.5, up) + aR.z * 2.0 + t * mix(3.0, 6.0, big)) + ${v2(SOURCE.a)} * (r1 - 0.5) * mix(21.0, 18.0, up);
      float y = mix(${wy}, 16.0, up);
      c = vec3(p.x, y + mix(t * (1.0 - t) * (7.0 + aR.x * 6.0), 1.0 + t * 8.0, big), p.y);
      c.xz += uWind * t * t * 2.0 * big;
      s = vec3(mix(0.32 + aR.x * 0.3, 1.2 + t * 3.4, big));
      R = rotY(aR.x * 6.28 * big) * rotX(aR.z * 6.28 * big);
      col = vec4(uTint * vec3(0.96, 1.03, 1.07), mix(0.8 * (1.0 - t), 0.15 * smoothstep(0.0, 0.2, t) * (1.0 - t), big));`, { seed: 43 });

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
      this.scene.add(m);
      this.clouds.push({ m, k: 0, ...o });
    };
    // need: cloudiness above which the cloud exists
    for (let i = 0; i < 9; i++) add({ x: -230 + i * 56 + r() * 20, z: (r() - 0.5) * 300, y: 138 + r() * 20, sp: 1.6 + r() * 1.4, s: 0.85 + r() * 0.55, need: 0.12 + (i % 3) * 0.16 });
    for (let i = 0; i < 7; i++) add({ x: -230 + i * 70 + r() * 20, z: (i % 2 ? 1 : -1) * (196 + r() * 40), y: -20 + r() * 46, sp: 1 + r(), s: 0.8 + r() * 0.5, need: i % 2 ? 0.1 : 0.3 });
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
    this.bow = m;
    this.scene.add(m);
  }

  /** st: { snow, rain, sand, cloud, wind, tint, flies, bow, camAz } */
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
    set(this.drops, 900 * this.density);
    set(this.spring, 420 * Math.max(0.5, this.density));
    set(this.spray, 420 * Math.max(0.5, this.density));
    set(this.sand, MAX_SAND * st.sand * this.density);
    this.flies.u.uOn.value = st.flies;
    this.flies.mesh.visible = st.flies > 0.01;
    this.puffs.u.uOn.value = 1 - Math.min(1, G.uWet.value * 2);
    this.bowU.uA.value = st.bow;
    this.bow.visible = st.bow > 0.01;
    if (this.bow.visible) {
      // always stands on the far side, facing the viewer
      const a = st.camAz;
      this.bow.position.set(-Math.sin(a) * 128, 2, -Math.cos(a) * 128);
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
      // a cloud that drifts in front of the temple (seen from the camera) thins away
      const ca = Math.cos(st.camAz), sa = Math.sin(st.camAz), side = c.x * ca - c.z * sa, front = c.x * sa + c.z * ca;
      const lift = c.y - 60 - front * 0.7; // height on screen relative to the sikhara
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
