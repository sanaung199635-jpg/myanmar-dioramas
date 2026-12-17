// Maps and particles.
// - Light pools: every lamp, sign, floodlight and headlight is one soft sprite in a top-down
//   map that the materials read, so hundreds of lights cost a texture tap.
// - Sky occlusion: the height of the highest surface over each point, rendered once from
//   above. Snow and rain wetness only reach what the sky can see (none under eaves).
// - Trails: feet and tyres stamp into a map that wears the snow away.
// - Particles, animated on the GPU: rain streaks, snowflakes, splashes, smoke and steam,
//   incense, waterfall spray, festival water, and a flock of pigeons round the pagoda.
import * as THREE from 'three';
import { G, rng, clamp, BOX } from './core.js';

const S = BOX.size, X0 = BOX.x, Z0 = BOX.z;
const KINDS = { lamp: 0, sign: 1, gold: 2, head: 3 };

// ---------------------------------------------------------------- light pools
export class LightPool {
  constructor(renderer, statics, size = 512) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    G.tPool.value = this.rt.texture;
    const MAX = statics.length + 400;
    const quad = new THREE.PlaneGeometry(2, 2);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    geo.setAttribute('aP', this.pos);
    geo.setAttribute('aC', this.col);
    this.geo = geo;
    this.uK = { value: new THREE.Vector4(0, 0, 0, 0) };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uK: this.uK },
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aP; attribute vec4 aC; uniform vec4 uK; varying vec2 vU; varying vec3 vC;
        void main(){ vU = position.xy; int k = int(aC.a + 0.5);
          float m = k == 0 ? uK.x : k == 1 ? uK.y : k == 2 ? uK.z : uK.w;
          vC = aC.rgb * m;
          vec2 p = (aP.xy + position.xy * aP.z - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${S.toFixed(1)} * 2.0 - 1.0;
          gl_Position = vec4(p, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC;
        void main(){ float d = length(vU); float f = max(0.0, 1.0 - d); f = f * f * (0.6 + 1.4 * f); gl_FragColor = vec4(vC * f, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.Camera();
    this.n = 0;
    const c = new THREE.Color();
    for (const l of statics) {
      c.set(l.c).convertSRGBToLinear().multiplyScalar(l.i ?? 1);
      this.add(l.x, l.z, l.r, c.r, c.g, c.b, KINDS[l.k] ?? 0);
    }
    this.base = this.n;
    this.MAX = MAX;
    this.frame = 0;
  }
  add(x, z, r, cr, cg, cb, k) {
    if (this.n >= this.MAX) return;
    this.pos.setXYZ(this.n, x, z, r);
    this.col.setXYZW(this.n, cr, cg, cb, k);
    this.n++;
  }
  /** dynamic lights (headlights) each frame; k: { lamp, sign, gold, head } brightness */
  render(dyn, k) {
    this.uK.value.set(k.lamp, k.sign, k.gold, k.head);
    if (++this.frame % 2 && dyn.length) return;
    this.n = this.base;
    const c = new THREE.Color();
    for (const l of dyn) {
      c.set(l.c).convertSRGBToLinear().multiplyScalar(l.i ?? 1);
      this.add(l.x, l.z, l.r, c.r, c.g, c.b, KINDS[l.k] ?? 3);
    }
    this.geo.instanceCount = this.n;
    this.pos.needsUpdate = this.col.needsUpdate = true;
    const r = this.renderer, old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(old);
    r.setClearColor(cc, ca);
  }
}

// ---------------------------------------------------------------- sky occlusion (top-down height)
export function renderOcclusion(renderer, scene, hideList = [], size = 1024) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: true });
  // any camera that sees the whole slab (for culling); the shader maps world x, z straight to the target
  const cam = new THREE.OrthographicCamera(-320, 320, 320, -320, 1, 1400);
  cam.position.set(0, 700, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vY; void main(){ vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 w = modelMatrix * p; vY = w.y;
      gl_Position = vec4((w.x - (${X0.toFixed(1)})) / ${S.toFixed(1)} * 2.0 - 1.0, (w.z - (${Z0.toFixed(1)})) / ${S.toFixed(1)} * 2.0 - 1.0, clamp((150.0 - w.y) / 200.0, -1.0, 1.0), 1.0); }`,
    fragmentShader: `varying float vY; void main(){ gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`,
  });
  const vis = hideList.map((o) => o.visible);
  hideList.forEach((o) => (o.visible = false));
  const old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  scene.overrideMaterial = mat;
  const bg = scene.background;
  scene.background = null;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(new THREE.Color(-100, 0, 0), 1);
  renderer.clear();
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  scene.background = bg;
  renderer.setRenderTarget(old);
  renderer.setClearColor(cc, ca);
  hideList.forEach((o, i) => (o.visible = vis[i]));
  G.tOcc.value = rt.texture;
  return rt;
}

// ---------------------------------------------------------------- snow trails
export class Trails {
  constructor(renderer, size = 2048) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
    G.tTrail.value = this.rt.texture;
    const MAX = 2000;
    this.MAX = MAX;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
    g.setAttribute('position', this.pos);
    this.geo = g;
    const px = size / S;
    const m = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `void main(){ vec2 p = (position.xy - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${S.toFixed(1)} * 2.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); gl_PointSize = max(1.5, position.z * ${px.toFixed(3)}); }`,
      fragmentShader: `void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.35 * smoothstep(1.0, 0.3, d)), 1.0); }`,
    });
    this.pts = new THREE.Points(g, m);
    this.pts.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.pts);
    this.cam = new THREE.Camera();
    this.n = 0;
    this.dirty = false;
  }
  stamp(x, z, r) {
    if (this.n >= this.MAX) return;
    this.pos.setXYZ(this.n++, x, z, r);
  }
  flush(clear = false) {
    const r = this.renderer, old = r.getRenderTarget(), ac = r.autoClear;
    r.setRenderTarget(this.rt);
    if (clear) {
      const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      r.setClearColor(0, 1);
      r.clear();
      r.setClearColor(cc, ca);
    }
    if (this.n) {
      this.geo.setDrawRange(0, this.n);
      this.pos.needsUpdate = true;
      r.autoClear = false;
      r.render(this.scene, this.cam);
      r.autoClear = ac;
    }
    r.setRenderTarget(old);
    this.n = 0;
  }
}

// ---------------------------------------------------------------- GPU particles
const quad = new THREE.PlaneGeometry(1, 1);
const HEAD = /* glsl */ `
attribute vec4 aR;
uniform float uTime, uFall;
uniform vec2 uDrift, uWind;
uniform vec3 uTint;
uniform sampler2D tOcc;
varying vec4 vC; varying vec2 vQ;
float top(vec2 p){ vec2 q = (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${S.toFixed(1)}; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -60.0; return textureLod(tOcc, q, 0.0).r; }
float h1(float n){ return fract(sin(n) * 43758.5453); }
`;
function typeOf(v) {
  const x = Array.isArray(v) ? v[0] : v;
  if (typeof x === 'number') return 'float';
  if (x.isVector4) return 'vec4';
  if (x.isVector3 || x.isColor) return 'vec3';
  return 'vec2';
}
/**
 * body sets: c (centre), s (vec2 size), col (vec4), mode: 0 camera-facing, 1 vertical streak.
 * frag: 0 soft round, 1 hard streak, 2 ring
 */
function sprites(scene, count, body, { uniforms = {}, blending = THREE.NormalBlending, seed = 1, order = 6, frag = 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  const r = rng(seed);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < a.length; i++) a[i] = r();
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  const decl = Object.keys(uniforms)
    .map((k) => `uniform ${typeOf(uniforms[k].value)} ${k}${Array.isArray(uniforms[k].value) ? `[${uniforms[k].value.length}]` : ''};`)
    .join('\n');
  const U = { uTime: G.uTime, uFall: COMMON.uFall, uDrift: COMMON.uDrift, uWind: G.uWind, uTint: COMMON.uTint, tOcc: G.tOcc, ...uniforms };
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending,
    vertexShader: `${HEAD}${decl}
      void main(){ vec3 c = vec3(0.0); vec2 s = vec2(1.0); vec4 col = vec4(1.0); int mode = 0;
        ${body}
        vC = col; vQ = position.xy;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = mode == 1 ? vec3(0.0, 1.0, 0.0) : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (mode == 2) { right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, 1.0); }
        vec3 wp_ = c + right * position.x * s.x + up * position.y * s.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp_, 1.0); }`,
    fragmentShader: `varying vec4 vC; varying vec2 vQ;
      void main(){ if (vC.a < 0.003) discard; float d = length(vQ) * 2.0; float a;
        ${frag === 1 ? 'a = smoothstep(1.0, 0.2, abs(vQ.x) * 2.0) * smoothstep(0.5, 0.2, abs(vQ.y));' : frag === 2 ? 'a = smoothstep(0.12, 0.0, abs(d - 0.8)) ;' : 'a = smoothstep(1.0, 0.0, d); a *= a;'}
        gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  return { mesh, u: m.uniforms, geo: g };
}
const COMMON = { uFall: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uTint: { value: new THREE.Color(1, 1, 1) } };

export class Fx {
  constructor(scene, { smoke = [], fall = null, pagoda = null } = {}) {
    this.scene = scene;
    this.density = 1;
    const RAIN = 26000, SNOW = 30000;
    this.maxRain = RAIN;
    this.maxSnow = SNOW;
    this.rain = sprites(scene, RAIN, /* glsl */ `
      float sp = mix(55.0, 75.0, aR.w);
      float H = 140.0;
      float y = H - mod(aR.y * (H + 20.0) + uFall * sp, H + 20.0);
      vec2 w = uWind * 0.12;
      c = vec3(aR.x * 600.0 - 300.0 + uDrift.x * 0.3 - y * w.x, y, aR.z * 600.0 - 300.0 + uDrift.y * 0.3 - y * w.y);
      float t = top(c.xz);
      s = vec2(0.045, mix(1.4, 2.6, aR.w));
      if (y < t) s = vec2(0.0);
      mode = 1;
      col = vec4(uTint * vec3(0.78, 0.86, 1.0), 0.32 * uOn);`, { uniforms: { uOn: { value: 0 } }, seed: 6, frag: 1 });
    this.snow = sprites(scene, SNOW, /* glsl */ `
      float k = fract(aR.w * 13.7), sp = mix(3.5, 7.0, aR.w);
      float H = 140.0;
      float y = H - mod(aR.y * (H + 10.0) + uFall * sp, H + 10.0);
      float sway = sin(uTime * (0.6 + k) + aR.x * 60.0) * (0.8 + k);
      c.x = mod(aR.x * 600.0 + uDrift.x * (0.6 + k) + sway, 600.0) - 300.0;
      c.z = mod(aR.z * 600.0 + uDrift.y * (0.6 + k) + cos(uTime * 0.7 + aR.z * 50.0), 600.0) - 300.0;
      c.y = y;
      s = vec2(mix(0.12, 0.32, k * k) * uSize);
      if (y < top(c.xz)) s = vec2(0.0);
      col = vec4(uTint * 1.25, mix(0.55, 0.95, fract(aR.w * 31.0)) * uOn);`, { uniforms: { uOn: { value: 0 }, uSize: { value: 1 } }, seed: 5 });
    this.splash = sprites(scene, 5000, /* glsl */ `
      float t = uTime * 2.2 + aR.w * 9.0, f = fract(t), n = floor(t);
      vec2 p = vec2(h1(aR.x * 91.0 + n), h1(aR.y * 57.0 + n * 1.7)) * 600.0 - 300.0;
      float y = top(p);
      c = vec3(p.x, y + 0.04, p.y);
      s = vec2(0.2 + f * 0.7);
      mode = 2;
      col = vec4(uTint * vec3(0.85, 0.92, 1.0), (1.0 - f) * 0.55 * uOn * step(-20.0, y));`, { uniforms: { uOn: { value: 0 } }, seed: 7, frag: 2 });
    // smoke sources: bbq and chimneys (grey), steam (white), incense (thin blue)
    const V4 = THREE.Vector4;
    const src = smoke.slice(0, 48).map((s) => new V4(s.x, s.y, s.z, s.k === 'bbq' ? 1.4 : s.k === 'incense' ? 0.6 : 1.0));
    while (src.length < 48) src.push(new V4(0, -999, 0, 0));
    this.smokeSrc = src;
    this.smoke = sprites(scene, 1400, /* glsl */ `
      int i = int(aR.x * 47.99);
      vec4 o = uSrc[i];
      float t = fract(uTime * 0.12 * (0.8 + aR.w * 0.4) + aR.y);
      float a = aR.z * 6.28 + t * 3.0;
      c = o.xyz + vec3(cos(a), 0.0, sin(a)) * t * 0.6 * o.w + vec3(uWind.x, 0.0, uWind.y) * t * t * 5.0;
      c.y += t * 5.5 * o.w;
      s = vec2((0.25 + t * 1.6) * o.w);
      float grey = o.w > 1.2 ? 0.78 : o.w < 0.8 ? 0.88 : 1.05;
      col = vec4(uTint * grey, (o.w > 1.2 ? 0.32 : o.w < 0.8 ? 0.22 : 0.28) * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.4) * uOn);`, { uniforms: { uSrc: { value: src }, uOn: { value: 1 } }, seed: 8 });
    // waterfall spray
    const f = fall || new THREE.Vector3(0, -999, 0);
    this.spray = sprites(scene, 160, /* glsl */ `
      float t = fract(uTime * 0.3 + aR.y);
      c = uF + vec3((aR.x - 0.5) * 4.0, t * 3.5, (aR.z - 0.5) * 4.0);
      s = vec2(0.6 + t * 1.6);
      col = vec4(uTint * 1.1, 0.25 * (1.0 - t) * smoothstep(0.0, 0.1, t));`, { uniforms: { uF: { value: f } }, seed: 11 });
    // festival water: arcs from each splasher (positions given each frame)
    this.waterSrc = Array.from({ length: 24 }, () => new V4(0, -999, 0, 0));
    this.water = sprites(scene, 1800, /* glsl */ `
      int i = int(aR.x * 23.99);
      vec4 o = uSrc[i];
      float t = fract(uTime * 0.9 + aR.y);
      float a = o.w + (aR.z - 0.5) * 0.9;
      vec3 dir = vec3(sin(a), 0.0, cos(a));
      float v = 5.0 + aR.w * 4.0;
      c = o.xyz + dir * v * t * 0.9 + vec3(0.0, 1.6 + 4.5 * t - 9.0 * t * t, 0.0);
      s = vec2(0.12 + aR.w * 0.12);
      col = vec4(uTint * vec3(0.75, 0.9, 1.1) + 0.15, 0.75 * uOn * step(-100.0, o.y) * (1.0 - t));`, { uniforms: { uSrc: { value: this.waterSrc }, uOn: { value: 0 } }, seed: 12 });
    // pigeons: little birds wheeling round the pagoda, landing and taking off
    this.birds = null;
    if (pagoda) {
      const bg = new THREE.BufferGeometry();
      // body and two wings as one small mesh; wings flap in the vertex shader
      const P = [0, 0, 0.2, 0.08, 0, -0.18, -0.08, 0, -0.18, 0, 0.02, 0.05, 0.42, 0.02, -0.05, 0, 0.02, -0.12, 0, 0.02, 0.05, -0.42, 0.02, -0.05, 0, 0.02, -0.12];
      const W = [0, 0, 0, 0, 1, 0, 0, 1, 0];
      bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      bg.setAttribute('aWing', new THREE.Float32BufferAttribute(W.flatMap((w) => [w]), 1));
      bg.computeVertexNormals();
      const N = 36;
      const ig = new THREE.InstancedBufferGeometry();
      ig.setAttribute('position', bg.attributes.position);
      ig.setAttribute('aWing', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 0, 1, 0], 1));
      const rr = rng(21), a = new Float32Array(N * 4);
      for (let i = 0; i < a.length; i++) a[i] = rr();
      ig.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
      ig.instanceCount = N;
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: G.uTime, uC: { value: pagoda.center.clone() }, uTint: COMMON.uTint },
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `attribute vec4 aR; attribute float aWing; uniform float uTime; uniform vec3 uC; uniform vec3 uTint; varying vec3 vC;
          void main(){
            float cyc = fract(uTime * 0.02 + aR.x);
            float fly = smoothstep(0.0, 0.08, cyc) * smoothstep(0.62, 0.52, cyc);
            float a = uTime * (0.35 + aR.y * 0.2) + aR.z * 6.28;
            float R = 14.0 + aR.w * 14.0;
            vec3 air = uC + vec3(cos(a) * R, 4.0 + sin(uTime * 0.5 + aR.x * 9.0) * 3.0 + aR.y * 8.0, sin(a) * R);
            vec3 ground = uC + vec3(cos(aR.z * 6.28) * (18.0 + aR.w * 4.0), -17.8, sin(aR.z * 6.28) * (18.0 + aR.w * 4.0));
            vec3 c = mix(ground, air, fly);
            float yaw = mix(aR.x * 6.28, -a, fly);
            float flap = sin(uTime * 16.0 + aR.x * 30.0) * 0.6 * fly;
            vec3 p = position;
            p.y += aWing * abs(p.x) * flap * 1.6;
            float cs = cos(yaw), sn = sin(yaw);
            p = vec3(p.x * cs + p.z * sn, p.y, -p.x * sn + p.z * cs) * 1.3;
            vC = uTint * mix(vec3(0.42, 0.44, 0.5), vec3(0.62, 0.64, 0.7), aR.w);
            gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.0); }`,
        fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }',
      });
      this.birds = new THREE.Mesh(ig, m);
      this.birds.frustumCulled = false;
      scene.add(this.birds);
    }
    // mist sheets over the whole valley
    this.mist = new THREE.Group();
    const mm = new THREE.ShaderMaterial({
      uniforms: { uTime: G.uTime, uMist: { value: 0 }, uTint: COMMON.uTint },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `uniform float uTime, uMist; uniform vec3 uTint; varying vec3 vW;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ vec2 p = vW.xz * 0.012 + vec2(uTime * 0.008, vW.y * 0.1);
          float m = n(p) * 0.55 + n(p * 2.7 + 3.0) * 0.3 + n(p * 6.0) * 0.15;
          float edge = smoothstep(300.0, 270.0, max(abs(vW.x), abs(vW.z)));
          gl_FragColor = vec4(uTint * 1.1, smoothstep(0.32, 0.85, m) * uMist * 0.3 * edge); }`,
    });
    for (const y of [3, 9, 18, 32]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mm);
      pl.rotation.x = -Math.PI / 2;
      pl.position.y = y;
      pl.renderOrder = 4;
      this.mist.add(pl);
    }
    this.mistU = mm.uniforms;
    scene.add(this.mist);
    this.fall = 0;
    this.drift = new THREE.Vector2();
  }
  /** w: { rain, snow, flake, mist, fest, smoke }, tint: ambient colour */
  update(dt, w, tint) {
    COMMON.uTint.value.copy(tint);
    this.fall += dt * (w.snow > 0.01 && w.rain < 0.01 ? w.fallRate ?? 1 : 1);
    COMMON.uFall.value = this.fall;
    this.drift.addScaledVector(G.uWind.value, dt * 3);
    COMMON.uDrift.value.copy(this.drift);
    const d = this.density;
    this.rain.u.uOn.value = Math.min(1, w.rain * 1.5);
    this.rain.geo.instanceCount = Math.round(this.maxRain * clamp(w.rain, 0, 1) * d);
    this.rain.mesh.visible = w.rain > 0.01;
    this.splash.u.uOn.value = w.rain;
    this.splash.geo.instanceCount = Math.round(5000 * clamp(w.rain, 0, 1) * d);
    this.splash.mesh.visible = w.rain > 0.05;
    this.snow.u.uOn.value = Math.min(1, w.snow * 2);
    this.snow.u.uSize.value = w.flake ?? 1;
    this.snow.geo.instanceCount = Math.round(this.maxSnow * clamp(w.snow * (w.density ?? 1), 0, 1) * d);
    this.snow.mesh.visible = w.snow > 0.01;
    this.mistU.uMist.value = w.mist;
    this.mist.visible = w.mist > 0.01;
    this.water.u.uOn.value = w.fest;
    this.water.mesh.visible = w.fest > 0.01;
    this.smoke.u.uOn.value = w.smoke ?? 1;
  }
  /** festival splashers: [x, y, z, yaw] (up to 24) */
  setSplash(list) {
    list.slice(0, 24).forEach(([x, y, z, f], i) => this.waterSrc[i].set(x + Math.sin(f) * 0.5, y + 1.3, z + Math.cos(f) * 0.5, f));
  }
  hideList() {
    return [this.rain.mesh, this.snow.mesh, this.splash.mesh, this.smoke.mesh, this.spray.mesh, this.water.mesh, this.mist, this.birds].filter(Boolean);
  }
}
