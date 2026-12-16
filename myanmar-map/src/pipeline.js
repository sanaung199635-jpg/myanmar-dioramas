// Frame pipeline: HDR scene (MSAA) -> half-res ambient occlusion -> bloom -> depth of field
// (tilt-shift for the diorama camera, focus distance for the street cameras) -> ACES grade.
// Owns the four quality presets and the adaptive resolution controller.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const QUALITY = {
  low: { dpr: 1, msaa: 0, ao: false, shadow: 2048, every: 3, density: 0.35, refl: 0, min: 0.6, people: 0.6, cars: 0.6 },
  mid: { dpr: 1.25, msaa: 4, ao: true, shadow: 3072, every: 2, density: 0.65, refl: 0.35, min: 0.65, people: 0.8, cars: 0.8 },
  high: { dpr: 1.75, msaa: 4, ao: true, shadow: 4096, every: 1, density: 1, refl: 0.5, min: 0.72, people: 1, cars: 1 },
  ultra: { dpr: 2, msaa: 8, ao: true, shadow: 8192, every: 1, density: 1, refl: 0.75, min: 0.8, people: 1, cars: 1 },
};

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const AO = /* glsl */ `
varying vec2 vU; uniform sampler2D tD; uniform vec2 uSize, uTexel, uTan; uniform float uNear, uFar, uPersp, uRad;
float lin(float d){ return uPersp > 0.5 ? uNear * uFar / (uFar - d * (uFar - uNear)) : uNear + d * (uFar - uNear); }
vec3 P(vec2 u){ float z = lin(texture2D(tD, u).r);
  return uPersp > 0.5 ? vec3((u * 2.0 - 1.0) * uTan * z, -z) : vec3((u - 0.5) * uSize, -z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  float d = texture2D(tD, vU).r;
  if (d >= 0.9999) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
  vec3 p = P(vU);
  vec3 r = P(vU + vec2(uTexel.x, 0.)) - p, l = p - P(vU - vec2(uTexel.x, 0.));
  vec3 t = P(vU + vec2(0., uTexel.y)) - p, b = p - P(vU - vec2(0., uTexel.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(t.z) < abs(b.z) ? t : b;
  vec3 N = normalize(cross(dx, dy));
  vec2 toUv = uPersp > 0.5 ? 1.0 / (2.0 * uTan * -p.z) : 1.0 / uSize;
  float a0 = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float f = (float(i) + 0.5) / 12.0;
    float a = a0 + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * (uRad * f * sqrt(f) + 0.08);
    vec3 v = P(vU + o * toUv) - p;
    float vv = dot(v, v), vn = dot(v, N) - 0.03 * uRad;
    float w = max(0.0, 1.0 - vv / (uRad * uRad));
    occ += w * w * max(vn, 0.0) / (sqrt(vv) + 0.05 * uRad);
  }
  gl_FragColor = vec4(clamp(1.0 - occ / 12.0 * 2.8, 0.0, 1.0), d, 0.0, 1.0);
}`;
const BLUR = /* glsl */ `
varying vec2 vU; uniform sampler2D tA; uniform vec2 uDir;
void main(){ vec2 c = texture2D(tA, vU).rg; float s = c.r * 0.28, w = 0.28;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tA, vU + uDir * float(i)).rg;
    float k = exp(-float(i * i) * 0.16) * 0.28 * step(abs(q.g - c.g), 0.004); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
const MERGE = /* glsl */ `
varying vec2 vU; uniform sampler2D tC, tA; uniform float uAO;
void main(){ vec4 c = texture2D(tC, vU); float a = uAO > 0.0 ? mix(1.0, texture2D(tA, vU).r, uAO) : 1.0;
  c.rgb = min(c.rgb, vec3(40.0)) * mix(vec3(0.14, 0.13, 0.17), vec3(1.0), a);
  gl_FragColor = vec4(c.rgb, 1.0); }`;
// separable blur for the depth of field, weighted towards bright pixels for a little bokeh
const DOF = /* glsl */ `
varying vec2 vU; uniform sampler2D tC; uniform vec2 uDir;
void main(){ vec3 s = vec3(0.0); float w = 0.0;
  for (int i = -6; i <= 6; i++) { vec3 q = texture2D(tC, vU + uDir * float(i)).rgb; float k = exp(-float(i * i) * 0.05) * (1.0 + dot(q, vec3(0.2)));
    s += q * k; w += k; }
  gl_FragColor = vec4(s / w, 1.0); }`;
const GRADE = /* glsl */ `
varying vec2 vU; uniform sampler2D tC, tB, tD; uniform float uExp, uCold, uTime, uDof, uFocusY, uPersp, uFocus, uNear, uFar; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tC, vU).rgb;
  if (uDof > 0.001) {
    float coc;
    if (uPersp > 0.5) {
      float d = texture2D(tD, vU).r;
      float z = uNear * uFar / (uFar - d * (uFar - uNear));
      coc = clamp(abs(z - uFocus) / max(uFocus, 1.0) * 1.4 - 0.08, 0.0, 1.0);
    } else coc = smoothstep(0.1, 0.5, abs(vU.y - uFocusY));
    c = mix(c, texture2D(tB, vU).rgb, coc * uDof);
  }
  c *= uExp * 0.8;
  c = mix(c, c * vec3(0.92, 1.0, 1.1), uCold);
  float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 hue = c * (aces(vec3(L)).r / L);
  c = mix(aces(c), min(hue, vec3(1.0)), 0.32);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.06 - uCold * 0.12), 0.0);
  vec2 q = vU - 0.5;
  c *= 1.0 - dot(q, q) * 0.3;
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (h(vU * uRes + fract(uTime)) - 0.5) / 255.0;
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
    const f = (v = 0) => ({ value: v });
    this.mAO = mk(AO, { tD: f(null), uSize: v2(), uTexel: v2(), uTan: v2(), uNear: f(1), uFar: f(100), uPersp: f(0), uRad: f(3) });
    this.mBlur = mk(BLUR, { tA: f(null), uDir: v2() });
    this.mMerge = mk(MERGE, { tC: f(null), tA: f(null), uAO: f(1) });
    this.mDof = mk(DOF, { tC: f(null), uDir: v2() });
    this.mGrade = mk(GRADE, { tC: f(null), tB: f(null), tD: f(null), uExp: f(1), uCold: f(0), uTime: f(0), uDof: f(0), uFocusY: f(0.45), uPersp: f(0), uFocus: f(30), uNear: f(1), uFar: f(100), uRes: v2() });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(64, 64), 0.4, 0.5, 1.0);
    this.q = QUALITY.high;
    this.css = [1, 1];
    this.fps = 60;
    this.before = null; // called before the main render (reflections)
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
    for (const t of [this.rt, this.rtC, this.rtA, this.rtB, this.rtD, this.rtE]) {
      if (!t) continue;
      t.depthTexture?.dispose();
      t.dispose();
    }
    const half = { type: THREE.HalfFloatType };
    const flat = { ...half, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(W, Hh, { ...half, samples: this.q.msaa });
    this.rt.depthTexture = new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType);
    this.rtC = new THREE.WebGLRenderTarget(W, Hh, flat);
    const hw = Math.ceil(W / 2), hh = Math.ceil(Hh / 2);
    this.rtA = new THREE.WebGLRenderTarget(hw, hh, flat);
    this.rtB = new THREE.WebGLRenderTarget(hw, hh, flat);
    this.rtD = new THREE.WebGLRenderTarget(hw, hh, flat);
    this.rtE = new THREE.WebGLRenderTarget(hw, hh, flat);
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
  /** look: { ao, bloom, exposure, cold, time, dof, focusY, focus } */
  render(look) {
    const { renderer: r, camera: c } = this;
    this.before?.(c);
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, c);
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const persp = c.isPerspectiveCamera ? 1 : 0;
    if (this.q.ao) {
      const u = this.mAO.uniforms;
      u.tD.value = this.rt.depthTexture;
      u.uPersp.value = persp;
      u.uNear.value = c.near;
      u.uFar.value = c.far;
      if (persp) {
        const t = Math.tan((c.fov * Math.PI) / 360) / (c.zoom || 1);
        const v = c.view && c.view.enabled ? c.view : null;
        u.uTan.value.set(t * c.aspect * (v ? v.width / v.fullWidth : 1), t * (v ? v.height / v.fullHeight : 1));
        u.uRad.value = 0.9;
      } else {
        const v = c.view && c.view.enabled ? c.view : null;
        u.uSize.value.set(((c.right - c.left) / c.zoom) * (v ? v.width / v.fullWidth : 1), ((c.top - c.bottom) / c.zoom) * (v ? v.height / v.fullHeight : 1));
        u.uRad.value = Math.min(3.2, Math.max(0.7, u.uSize.value.y / 120));
      }
      u.uTexel.value.set(1 / this.W, 1 / this.H);
      this.pass(this.mAO, this.rtA);
      const b = this.mBlur.uniforms;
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
    const dof = look.dof || 0;
    if (dof > 0.001) {
      const d = this.mDof.uniforms;
      d.tC.value = this.rtC.texture;
      d.uDir.value.set(1.6 / this.rtD.width, 0);
      this.pass(this.mDof, this.rtD);
      d.tC.value = this.rtD.texture;
      d.uDir.value.set(0, 1.6 / this.rtD.height);
      this.pass(this.mDof, this.rtE);
      g.tB.value = this.rtE.texture;
    }
    g.tC.value = this.rtC.texture;
    g.tD.value = this.rt.depthTexture;
    g.uDof.value = dof;
    g.uFocusY.value = look.focusY ?? 0.45;
    g.uFocus.value = look.focus ?? 30;
    g.uPersp.value = persp;
    g.uNear.value = c.near;
    g.uFar.value = c.far;
    g.uExp.value = look.exposure;
    g.uCold.value = look.cold;
    g.uTime.value = look.time;
    this.pass(this.mGrade, null);
  }
  /** nudge the internal resolution so the frame time stays near 60 fps */
  adapt(ms) {
    if (ms > 250) return;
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
