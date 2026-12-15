// GPU-animated atmosphere. Every particle is a real 3D box: snowflakes, rain, splashes,
// incense and kitchen smoke, fireflies, sky lanterns, fireworks, plus drifting mist
// sheets and voxel clouds.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, rng } from './voxel.js';
import { FIELD, PLAZA, groundY } from './terrain.js';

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
float gnd(vec2 p){ vec2 q = (p + 128.0) / 256.0; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -60.0; return textureLod(uGround, q, 0.0).r * 255.0; }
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
function boxes(scene, count, body, { uniforms = {}, blending = THREE.NormalBlending, seed = 1, order = 5 } = {}) {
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

export const MAX_SNOW = 9000;
export const MAX_RAIN = 3600;

export class Fx {
  constructor(scene, { censers, chimneys, trees }) {
    this.scene = scene;
    this.density = 1; // quality scale
    this.snow = boxes(scene, MAX_SNOW, /* glsl */ `
      float k = fract(aR.w * 13.7), sp = mix(8.0, 21.0, aR.w);
      float y = 185.0 - mod(aR.y * 225.0 + uFall * sp, 225.0);
      float sway = sin(uTime * (0.6 + k) + aR.x * 60.0) * (1.2 + k * 1.6);
      float dr = 0.55 + fract(aR.w * 7.3) * 0.9;
      c.x = mod(aR.x * 320.0 + uDrift.x * dr + sway, 320.0) - 160.0;
      c.z = mod(aR.z * 320.0 + uDrift.y * dr + cos(uTime * 0.7 + aR.z * 50.0) * 1.6, 320.0) - 160.0;
      c.y = y;
      s = vec3(mix(0.38, 1.15, k * k));
      if (k > 0.8) s *= vec3(1.0, 0.45, 1.0);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = rotY(uTime * (k - 0.5) * 3.0 + aR.x * 6.0) * rotX(uTime * (aR.w - 0.3) * 2.0 + aR.z * 6.0);
      col = vec4(uTint * 1.15, mix(0.5, 0.98, fract(aR.w * 31.0)) * smoothstep(185.0, 160.0, y) * smoothstep(-40.0, -15.0, y));`, { seed: 5 });
    this.rain = boxes(scene, MAX_RAIN, /* glsl */ `
      float sp = mix(120.0, 165.0, aR.w);
      float y = 180.0 - mod(aR.y * 220.0 + uFall * sp, 220.0);
      vec2 w = uWind * 0.11;
      c = vec3(mod(aR.x * 320.0 + uDrift.x * 2.0 - y * w.x, 320.0) - 160.0, y, mod(aR.z * 320.0 + uDrift.y * 2.0 - y * w.y, 320.0) - 160.0);
      s = vec3(0.13, mix(3.5, 7.0, aR.w), 0.13);
      if (y < gnd(c.xz)) s = vec3(0.0);
      R = mat3(1.0, 0.0, 0.0, -w.x, 1.0, -w.y, 0.0, 0.0, 1.0);
      col = vec4(uTint * vec3(0.72, 0.85, 1.0), 0.42);`, { seed: 6 });
    this.splash = boxes(scene, 1500, /* glsl */ `
      float t = uTime * 2.4 + aR.w * 9.0, f = fract(t), n = floor(t);
      vec2 p = vec2(h1(aR.x * 91.0 + n), h1(aR.y * 57.0 + n * 1.7)) * 254.0 - 127.0;
      c = vec3(p.x, gnd(p) + 0.1 + f * (1.0 - f) * 2.6, p.y);
      s = vec3(0.28 + f * 0.9, 0.2 * (1.0 - f), 0.28 + f * 0.9);
      R = rotY(aR.z * 6.0);
      col = vec4(uTint * vec3(0.85, 0.95, 1.05), (1.0 - f) * 0.5);`, { seed: 7 });

    const V4 = THREE.Vector4;
    const src = [...censers, ...censers].map(([x, y, z]) => new V4(x, y, z, 1));
    for (const [x, y, z] of chimneys) src.push(new V4(x, y, z, 1.7));
    while (src.length < 8) src.push(src[src.length % 4]);
    src.length = 8;
    this.smoke = boxes(scene, 240, /* glsl */ `
      int i = int(aR.x * 7.99);
      vec4 o = uSrc[i];
      float t = fract(uTime * 0.075 * (0.8 + aR.w * 0.4) + aR.y);
      float a = aR.z * 6.28 + t * 3.0;
      c = o.xyz + vec3(cos(a), 0.0, sin(a)) * t * 1.5 * o.w + vec3(uWind.x, 0.0, uWind.y) * t * t * 6.0;
      c.y += t * 15.0 * o.w;
      s = vec3((0.3 + t * 1.5) * o.w);
      R = rotY(a) * rotX(a * 0.7);
      col = vec4(uTint * 1.05, 0.4 * smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.3));`, { uniforms: { uSrc: { value: src } }, seed: 8 });

    // fireflies hover around random trees
    const homes = [];
    const r = rng(99);
    for (let i = 0; i < 32; i++) {
      const t = trees[Math.floor(r() * trees.length)];
      homes.push(new THREE.Vector3(t.x, t.y + 2, t.z));
    }
    this.flies = boxes(scene, 260, /* glsl */ `
      vec3 o = uHome[int(aR.x * 31.99)];
      float t = uTime * (0.25 + aR.w * 0.3) + aR.y * 40.0;
      c = o + vec3(sin(t) * 5.0 + sin(t * 2.3) * 1.6, 1.8 + sin(t * 1.7 + aR.z * 9.0) * 1.8 + aR.z * 3.0, cos(t * 0.9) * 5.0 + cos(t * 2.9) * 1.4);
      s = vec3(0.3);
      float b = pow(max(0.0, sin(uTime * (1.1 + aR.z) + aR.w * 40.0)), 3.0);
      col = vec4(vec3(1.4, 2.6, 0.45) * (0.5 + b * 1.6), b * uOn);`, { uniforms: { uHome: { value: homes }, uOn: { value: 0 } }, seed: 9 });

    // festival sky lanterns rising from the field and the plaza
    this.lanterns = boxes(scene, 130, /* glsl */ `
      float t = fract(uTime * 0.0125 * (0.75 + aR.w * 0.5) + aR.y);
      vec2 o = aR.x < 0.62 ? uField.xy : uField.zw;
      vec2 j = vec2(cos(aR.z * 6.28), sin(aR.z * 6.28)) * (4.0 + 12.0 * aR.w);
      float y0 = gnd(o);
      c = vec3(o.x + j.x, y0 + 1.5 + t * 165.0, o.y + j.y);
      c.xz += uWind * t * 34.0 * (aR.w - 0.3) + vec2(sin(uTime * 0.4 + aR.x * 30.0), cos(uTime * 0.33 + aR.z * 30.0)) * (1.0 + t * 9.0);
      c.xz -= normalize(o) * t * 46.0 * aR.z;
      s = vec3(1.25, 1.75, 1.25) * uOn * smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.86, t);
      R = rotY(uTime * 0.3 + aR.x * 6.0);
      float fl = 0.88 + 0.12 * sin(uTime * 9.0 + aR.x * 60.0);
      col = vec4(mix(vec3(1.9, 0.72, 0.2), vec3(2.6, 1.35, 0.5), step(0.2, -position.y)) * fl, 0.95);`, {
      uniforms: { uField: { value: new V4(FIELD.x, FIELD.z, PLAZA.x, PLAZA.z) }, uOn: { value: 0 } }, seed: 10,
    });
    this.lanterns.mesh.material.depthWrite = true;

    // fireworks: 8 shells of 110 sparks
    const SH = 8;
    this.shells = Array.from({ length: SH }, () => ({ t: 99, o: new V4(0, 0, 0, 99), c: new V4(1, 1, 1, 30) }));
    this.sparks = boxes(scene, SH * 110, /* glsl */ `
      int i = gl_InstanceID % ${SH};
      vec4 o = uO[i]; vec4 k = uK[i];
      float t = o.w;
      float u = aR.x * 2.0 - 1.0, a = aR.y * 6.2832;
      vec3 d = vec3(sqrt(1.0 - u * u) * cos(a), u, sqrt(1.0 - u * u) * sin(a));
      float sp = k.w * (aR.z < 0.7 ? 1.0 : 0.55);
      c = o.xyz + d * sp * (1.0 - exp(-t * 1.9));
      c.y -= t * t * 3.4;
      float life = clamp(1.0 - t / (2.0 + aR.w * 0.9), 0.0, 1.0);
      s = vec3(1.35 * life + 0.15);
      R = rotY(aR.w * 6.0 + t * 3.0);
      vec3 w = aR.z < 0.7 ? k.rgb : vec3(1.0, 0.85, 0.5);
      float tw = 0.65 + 0.35 * sin(uTime * 30.0 + aR.w * 80.0);
      col = vec4(mix(vec3(1.0), w, smoothstep(0.0, 0.18, t)) * 2.3 * (0.35 + 0.65 * life) * tw, smoothstep(0.0, 0.35, life));
      if (life <= 0.0 || t < 0.0) s = vec3(0.0);`, {
      uniforms: { uO: { value: this.shells.map((s) => s.o) }, uK: { value: this.shells.map((s) => s.c) } }, blending: THREE.AdditiveBlending, seed: 11,
    });

    this.buildMist();
    this.buildClouds();
    this.buildPrints();
  }

  // ---------------------------------------------------------------- mist sheets hugging the slopes
  buildMist() {
    this.mistU = { uTime: G.uTime, uGround: G.uGround, uDrift: COMMON.uDrift, uAmt: { value: 0 }, uCol: { value: new THREE.Color('#ffffff') } };
    this.sheets = [];
    const geo = new THREE.PlaneGeometry(330, 330);
    geo.rotateX(-Math.PI / 2);
    [15, 18.5, 22, 26, 30.5, 35].forEach((y, i) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { ...this.mistU, uLay: { value: i } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.); }',
        fragmentShader: /* glsl */ `
          varying vec3 vP; uniform float uTime, uAmt, uLay; uniform vec2 uDrift; uniform vec3 uCol; uniform sampler2D uGround;
          float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          void main(){
            vec2 c = floor(vP.xz) + 0.5;
            vec2 q = c * 0.021 - uDrift * 0.006 + uLay * 7.3;
            float f = n(q) * 0.5 + n(q * 2.1 + uTime * 0.015) * 0.3 + n(q * 4.3 - uTime * 0.02) * 0.2;
            float g = texture2D(uGround, (clamp(c, -127.0, 127.0) + 128.0) / 256.0).r * 255.0;
            float over = smoothstep(0.0, 7.0, vP.y - g) * smoothstep(30.0, 6.0, vP.y - g);
            float e = max(abs(c.x), abs(c.y));
            float rim = smoothstep(150.0, 112.0, e);
            over = mix(over, 0.75, smoothstep(126.0, 130.0, e));
            float a = smoothstep(0.62 - uAmt * 0.3, 0.92 - uAmt * 0.2, f + 0.1) * over * rim;
            a = floor(a * 14.0 + h(c) * 0.9) / 14.0;
            a *= min(1.0, uAmt * 1.3) * 0.4;
            if (a < 0.004) discard;
            gl_FragColor = vec4(uCol, a);
          }`,
      });
      const p = new THREE.Mesh(geo, m);
      p.position.y = y;
      p.renderOrder = 2 + i * 0.1;
      this.scene.add(p);
      this.sheets.push(p);
    });
  }

  // ---------------------------------------------------------------- voxel clouds
  buildClouds() {
    const w = pal('#ffffff'), w2 = pal('#f1f4fa'), w3 = pal('#dfe6f2');
    const r = rng(31);
    this.cloudMat = voxMat(1.5, [], { transparent: true, opacity: 0.88 });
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
    // need: mist level above which the cloud exists
    for (let i = 0; i < 9; i++) add({ a: i * 0.7 + r() * 0.3, rad: 96 + r() * 26, y: 27 + r() * 13, w: 0.006 + r() * 0.006, s: 0.5 + r() * 0.26, need: i % 3 === 0 ? 0 : 0.5 });
    for (let i = 0; i < 8; i++) add({ a: i * 0.79 + r() * 0.3, rad: 158 + r() * 30, y: -34 + r() * 34, w: 0.004 + r() * 0.005, s: 0.75 + r() * 0.5, need: i % 2 ? 0.45 : 0 });
    for (let i = 0; i < 5; i++) add({ a: i * 1.26 + r(), rad: 66 + r() * 22, y: 34 + r() * 8, w: 0.008 + r() * 0.006, s: 0.36 + r() * 0.16, need: 0.6 });
  }

  // ---------------------------------------------------------------- footprints in the snow
  buildPrints() {
    this.PN = 520;
    const mat = new THREE.MeshStandardMaterial({ color: '#8fa6c6', roughness: 1, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.prints = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.74), mat, this.PN);
    this.prints.receiveShadow = true;
    this.prints.frustumCulled = false;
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
  footprint(x, z, yaw, size = 1) {
    if (G.uSnow.value < 0.3) return;
    const i = this.pi;
    this.pi = (i + 1) % this.PN;
    this.pAge[i] = 0;
    this.pData[i] = { x, y: groundY(x, z) + 0.04, z, r: yaw, s: size };
  }

  burst(x, y, z, color, power = 30) {
    const s = this.shells.reduce((a, b) => (a.t > b.t ? a : b));
    s.t = 0;
    s.o.set(x, y, z, 0);
    s.c.set(color.r, color.g, color.b, power);
  }

  /** st: { snow, rain, mist, cloud, wind, tint, mistCol, flies, lanterns } */
  update(dt, st, lm) {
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
    set(this.splash, 1500 * st.rain * this.density);
    this.flies.u.uOn.value = st.flies;
    this.flies.mesh.visible = st.flies > 0.01;
    this.lanterns.u.uOn.value = st.lanterns;
    this.lanterns.mesh.visible = st.lanterns > 0.01;

    this.mistU.uAmt.value = st.mist;
    this.mistU.uCol.value.copy(st.mistCol);
    this.sheets.forEach((s, i) => (s.visible = st.mist > 0.02 && (this.density > 0.6 || i % 2 === 0)));
    const time = G.uTime.value;
    for (const c of this.clouds) {
      const want = Math.max(st.mist, st.cloud || 0) > c.need ? 1 : 0;
      c.k += (want - c.k) * Math.min(1, dt * 0.45);
      c.a += c.w * dt * (0.5 + st.wind * 0.6);
      c.m.visible = c.k > 0.03;
      c.m.scale.setScalar(c.s * c.k);
      const cx = Math.sin(c.a) * c.rad, cz = Math.cos(c.a) * c.rad;
      // ride over the slopes instead of cutting through them
      const floor = c.rad < 130 ? Math.max(groundY(cx, cz), groundY(cx + 9, cz), groundY(cx - 9, cz), groundY(cx, cz + 9), groundY(cx, cz - 9)) + 13 : -99;
      const want2 = Math.max(c.y, Math.min(floor, 58));
      c.h = c.h === undefined ? want2 : c.h + (want2 - c.h) * Math.min(1, dt * 0.35);
      c.m.position.set(cx, c.h + Math.sin(time * 0.2 + c.a * 9) * 1.2, cz);
      c.m.rotation.y = c.a;
    }

    let any = false;
    for (const s of this.shells) {
      s.t += dt;
      s.o.w = s.t;
      if (s.t < 3) {
        any = true;
        const f = Math.exp(-s.t * 2.2) * 2.2;
        lm.add(s.o.x * 0.7, s.o.z * 0.7, 95, s.c.x * f, s.c.y * f, s.c.z * f, 0);
      }
    }
    this.sparks.mesh.visible = any;

    // footprints slowly fill in again (faster while it snows, or when it melts)
    const fill = dt * (0.5 + st.snow * 1.2 + (G.uSnow.value < 0.3 ? 8 : 0));
    this.prints.visible = G.uSnow.value > 0.12;
    if (this.prints.visible) {
      const d = this.pd;
      for (let i = 0; i < this.PN; i++) {
        this.pAge[i] += fill;
        const p = this.pData[i];
        const k = Math.max(0, 1 - this.pAge[i] / 34);
        d.position.set(p.x, p.y, p.z);
        d.rotation.y = p.r;
        d.scale.setScalar(k > 0 ? Math.min(1, k * 1.8) * (p.s || 1) : 0);
        d.updateMatrix();
        this.prints.setMatrixAt(i, d.matrix);
      }
      this.prints.instanceMatrix.needsUpdate = true;
    }
  }
}
