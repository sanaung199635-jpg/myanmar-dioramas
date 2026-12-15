// Frame pipeline: HDR scene (MSAA) -> half-res ambient occlusion -> bloom -> grade.
// Also owns quality presets and the adaptive resolution controller.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const QUALITY = {
  low: { dpr: 1, msaa: 0, ao: false, shadow: 1536, every: 3, density: 0.4, lod: 9, min: 0.6 },
  mid: { dpr: 1.25, msaa: 4, ao: true, shadow: 3072, every: 2, density: 0.7, lod: 2.4, min: 0.65 },
  high: { dpr: 2, msaa: 4, ao: true, shadow: 4096, every: 1, density: 1, lod: 1.45, min: 0.75 },
};

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const AO = /* glsl */ `
varying vec2 vU; uniform sampler2D tD; uniform vec2 uSize, uTexel; uniform float uRange;
// orthographic: depth is linear and view position is trivial
vec3 P(vec2 u){ return vec3((u - 0.5) * uSize, -texture2D(tD, u).r * uRange); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  float d = texture2D(tD, vU).r;
  if (d >= 0.9999) { gl_FragColor = vec4(1.0, d, 0.0, 1.0); return; }
  vec3 p = P(vU);
  vec3 r = P(vU + vec2(uTexel.x, 0.)) - p, l = p - P(vU - vec2(uTexel.x, 0.));
  vec3 t = P(vU + vec2(0., uTexel.y)) - p, b = p - P(vU - vec2(0., uTexel.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(t.z) < abs(b.z) ? t : b;
  vec3 N = normalize(cross(dx, dy));
  const float RAD = 7.0;
  float a0 = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0;
    float a = a0 + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * (RAD * f * sqrt(f) + 0.3);
    vec3 v = P(vU + o / uSize) - p;
    float vv = dot(v, v), vn = dot(v, N) - 0.12;
    float w = max(0.0, 1.0 - vv / (RAD * RAD));
    occ += w * w * max(vn, 0.0) / (sqrt(vv) + 0.15);
  }
  gl_FragColor = vec4(clamp(1.0 - occ / 14.0 * 3.4, 0.0, 1.0), d, 0.0, 1.0);
}`;
const BLUR = /* glsl */ `
varying vec2 vU; uniform sampler2D tA; uniform vec2 uDir; uniform float uRange;
void main(){ vec2 c = texture2D(tA, vU).rg; float s = c.r * 0.28, w = 0.28;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tA, vU + uDir * float(i)).rg;
    float k = exp(-float(i * i) * 0.16) * 0.28 * step(abs(q.g - c.g) * uRange, 2.2); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
const MERGE = /* glsl */ `
varying vec2 vU; uniform sampler2D tC, tA; uniform float uAO;
void main(){ vec4 c = texture2D(tC, vU); float a = uAO > 0.0 ? mix(1.0, texture2D(tA, vU).r, uAO) : 1.0;
  // occlusion is tinted so corners never go dead grey
  c.rgb = min(c.rgb, vec3(40.0)) * mix(vec3(0.16, 0.13, 0.2), vec3(1.0), a);
  gl_FragColor = vec4(c.rgb, 1.0); }`;
const GRADE = /* glsl */ `
varying vec2 vU; uniform sampler2D tC; uniform float uExp, uCold, uTime; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tC, vU).rgb * uExp * 0.78;
  c = mix(c, c * vec3(0.93, 1.0, 1.1), uCold);
  // part per-channel, part luminance mapping: keeps sunset oranges from bleaching to yellow
  float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 hue = c * (aces(vec3(L)).r / L);
  c = mix(aces(c), min(hue, vec3(1.0)), 0.38);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.14 - uCold * 0.16), 0.0);
  vec2 q = vU - 0.5;
  c *= 1.0 - dot(q, q) * 0.34;
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (h(vU * uRes + fract(uTime)) - 0.5) / 200.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Pipeline {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
    this.qc = new THREE.Camera();
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    const v2 = () => ({ value: new THREE.Vector2() });
    this.mAO = mk(AO, { tD: { value: null }, uSize: v2(), uTexel: v2(), uRange: { value: 1 } });
    this.mBlur = mk(BLUR, { tA: { value: null }, uDir: v2(), uRange: { value: 1 } });
    this.mMerge = mk(MERGE, { tC: { value: null }, tA: { value: null }, uAO: { value: 1 } });
    this.mGrade = mk(GRADE, { tC: { value: null }, uExp: { value: 1 }, uCold: { value: 0 }, uTime: { value: 0 }, uRes: v2() });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(64, 64), 0.4, 0.55, 1.0);
    this.q = QUALITY.high;
    this.css = [1, 1];
    this.fps = 60;
    this.reset();
  }
  reset() {
    this.scale = this.ceil = 1;
    this.times = [];
    this.hold = 90;
  }
  setQuality(q) {
    this.q = q;
    this.reset();
    this.build();
  }
  resize(w, h) {
    this.css = [w, h];
    this.build();
  }
  build() {
    const [w, h] = this.css;
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr);
    const r = this.renderer;
    r.setPixelRatio(dpr);
    r.setSize(w, h, false);
    const W = Math.max(2, Math.round(w * dpr * this.scale)), Hh = Math.max(2, Math.round(h * dpr * this.scale));
    for (const t of [this.rt, this.rtC, this.rtA, this.rtB]) {
      if (!t) continue;
      t.depthTexture?.dispose();
      t.dispose();
    }
    const half = { type: THREE.HalfFloatType };
    const flat = { ...half, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(W, Hh, { ...half, samples: this.q.msaa });
    this.rt.depthTexture = new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType);
    this.rtC = new THREE.WebGLRenderTarget(W, Hh, flat);
    this.rtA = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(Hh / 2), flat);
    this.rtB = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(Hh / 2), flat);
    this.bloom.setSize(W, Hh);
    this.mGrade.uniforms.uRes.value.set(W, Hh);
    this.W = W;
    this.H = Hh;
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qs, this.qc);
  }
  /** look: { ao, bloom, exposure, cold, time } */
  render(look) {
    const { renderer: r, camera: c } = this;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, c);
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    if (this.q.ao) {
      const u = this.mAO.uniforms, b = this.mBlur.uniforms;
      u.tD.value = this.rt.depthTexture;
      const v = c.view && c.view.enabled ? c.view : null; // a tile of a bigger picture
      u.uSize.value.set(((c.right - c.left) / c.zoom) * (v ? v.width / v.fullWidth : 1), ((c.top - c.bottom) / c.zoom) * (v ? v.height / v.fullHeight : 1));
      u.uTexel.value.set(1 / this.W, 1 / this.H);
      u.uRange.value = b.uRange.value = c.far - c.near;
      this.pass(this.mAO, this.rtA);
      b.tA.value = this.rtA.texture;
      b.uDir.value.set(1 / this.rtA.width, 0);
      this.pass(this.mBlur, this.rtB);
      b.tA.value = this.rtB.texture;
      b.uDir.value.set(0, 1 / this.rtA.height);
      this.pass(this.mBlur, this.rtA);
    }
    const m = this.mMerge.uniforms;
    m.tC.value = this.rt.texture;
    m.tA.value = this.rtA.texture;
    m.uAO.value = this.q.ao ? look.ao : 0;
    this.pass(this.mMerge, this.rtC);
    this.bloom.strength = look.bloom;
    this.bloom.render(r, null, this.rtC, 0, false);
    const g = this.mGrade.uniforms;
    g.tC.value = this.rtC.texture;
    g.uExp.value = look.exposure;
    g.uCold.value = look.cold;
    g.uTime.value = look.time;
    this.pass(this.mGrade, null);
  }
  /** nudge the internal resolution so the frame time stays near 60 fps */
  adapt(ms) {
    if (ms > 250) return; // tab switch
    this.times.push(ms);
    if (this.hold > 0) {
      if (--this.hold === 0) this.times.length = 0;
      return;
    }
    if (this.times.length < 45) return;
    const avg = this.times.reduce((a, b) => a + b, 0) / this.times.length;
    this.times.length = 0;
    this.fps = 1000 / avg;
    let s = this.scale;
    if (avg > 19.5 && s > this.q.min) {
      this.ceil = s - 0.01;
      s = Math.max(this.q.min, s * Math.max(0.8, Math.sqrt(16.7 / avg)));
    } else if (avg < 17.3 && s < this.ceil - 0.06) s = Math.min(this.ceil, s + 0.08);
    if (Math.abs(s - this.scale) > 0.02) {
      this.scale = s;
      this.hold = 30;
      this.build();
    }
  }
}
