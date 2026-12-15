// Frame pipeline: HDR scene (MSAA) -> half-res ambient occlusion and ray-marched
// volumetric mist with sun shafts -> bloom -> miniature depth of field and grade.
// Also owns quality presets and the adaptive resolution controller.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { G } from './voxel.js';

// lod: on-screen pixels per world unit above which the detailed models are shown
export const QUALITY = {
  low: { dpr: 1, msaa: 0, ao: false, fog: 10, dof: 0, shadow: 2048, every: 3, density: 0.35, lod: 9, min: 0.55 },
  mid: { dpr: 1.25, msaa: 2, ao: true, fog: 16, dof: 0, shadow: 3072, every: 2, density: 0.65, lod: 5, min: 0.6 },
  high: { dpr: 1.5, msaa: 4, ao: true, fog: 24, dof: 1, shadow: 4096, every: 1, density: 1, lod: 3.2, min: 0.7 },
  ultra: { dpr: 2, msaa: 4, ao: true, fog: 42, dof: 1, shadow: 6144, every: 1, density: 1.25, lod: 1.8, min: 0.85 },
};

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */ `
uniform sampler2D tD; uniform vec2 uNF, uTan;
float lin(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 P(vec2 u){ float z = lin(texture2D(tD, u).r); return vec3((u * 2.0 - 1.0) * uTan * z, -z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const AO = /* glsl */ `
varying vec2 vU; ${DEPTH} uniform vec2 uTexel;
void main(){
  float d = texture2D(tD, vU).r;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
  vec3 p = P(vU);
  vec3 r = P(vU + vec2(uTexel.x, 0.)) - p, l = p - P(vU - vec2(uTexel.x, 0.));
  vec3 t = P(vU + vec2(0., uTexel.y)) - p, b = p - P(vU - vec2(0., uTexel.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(t.z) < abs(b.z) ? t : b;
  vec3 N = normalize(cross(dx, dy));
  float RAD = min(7.0, -p.z * 0.16);
  vec2 sc = 0.5 / (uTan * -p.z);
  float a0 = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0;
    float a = a0 + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * (RAD * f * sqrt(f) + RAD * 0.04);
    vec3 v = P(vU + o * sc) - p;
    float vv = dot(v, v), vn = dot(v, N) - 0.017 * RAD;
    float w = max(0.0, 1.0 - vv / (RAD * RAD));
    occ += w * w * max(vn, 0.0) / (sqrt(vv) + 0.02 * RAD);
  }
  gl_FragColor = vec4(clamp(1.0 - occ / 14.0 * 3.2, 0.0, 1.0), -p.z, 0.0, 1.0);
}`;
const BLUR = /* glsl */ `
varying vec2 vU; uniform sampler2D tA; uniform vec2 uDir;
void main(){ vec2 c = texture2D(tA, vU).rg; float s = c.r * 0.28, w = 0.28;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tA, vU + uDir * float(i)).rg;
    float k = exp(-float(i * i) * 0.16) * 0.28 * step(abs(q.g - c.g), 0.6 + c.g * 0.002); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
const FOG = /* glsl */ `
#include <packing>
varying vec2 vU; ${DEPTH}
uniform mat4 uCam, uShM; uniform sampler2D tSh, uGround; uniform float uHasSh, uTime, uMist, uHaze, uMoat, uHill, uShaft, uSnow, uSeaY, uSea, uSeaT, uDens;
uniform vec3 uSunDir, uSunCol, uMistCol, uFocus; uniform vec2 uWind;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float lit(vec3 p){
  vec4 s = uShM * vec4(p, 1.0); s.xyz /= s.w;
  if (uHasSh < 0.5 || s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  return step(s.z - 0.003, unpackRGBAToDepth(texture2D(tSh, s.xy)));
}
// the rolling surface of the cloud sea: big swells with round heads on them
float swell(vec2 p){
  vec2 q = p * 0.0145 - vec2(uSeaT, uSeaT * 0.35);
  float a = n(q), b = 1.0 - abs(n(q * 2.3 + vec2(uSeaT * 0.6, 3.0)) * 2.0 - 1.0), c = 1.0 - abs(n(q * 5.6 - uSeaT * 0.9) * 2.0 - 1.0);
  return a * 13.0 + b * b * 10.0 + c * c * 3.6;
}
void main(){
  vec3 v = P(vU);
  float end = texture2D(tD, vU).r >= 0.99999 ? 1e5 : length(v);
  vec3 ro = uCam[3].xyz, rd = normalize(mat3(uCam) * v);
  // clip the ray to the air above the slab
  vec3 inv = 1.0 / (rd + vec3(1e-6));
  vec3 a = (vec3(-205.0, -14.0, -205.0) - ro) * inv, b = (vec3(205.0, 118.0, 205.0) - ro) * inv;
  vec3 mn = min(a, b), mx = max(a, b);
  float t0 = max(0.0, max(mn.x, max(mn.y, mn.z))), t1 = min(end, min(mx.x, min(mx.y, mx.z)));
  if (t1 <= t0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float ds = (t1 - t0) / float(STEPS), T = 1.0;
  vec3 sum = vec3(0.0);
  float j = ign(gl_FragCoord.xy);
  float mu = dot(rd, uSunDir);
  float phase = 0.42 + 0.95 * pow(max(mu, 0.0), 5.0) + 0.28 * mu * mu;
  vec2 fw = normalize(rd.xz + 1e-4);
  float open = end > 9e4 ? 0.3 : 1.0; // the sky itself stays clear above the trees
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (t0 + ds * (float(i) + j));
    float e = max(abs(p.x), abs(p.z));
    float g = texture2D(uGround, (clamp(p.xz, -159.0, 159.0) + 160.0) / 320.0).r * 255.0;
    float y = max(p.y - g, 0.0);
    float rim = smoothstep(196.0, 160.0, e);
    vec2 q = p.xz * 0.021 - uWind * uTime * 0.05;
    vec3 shade = vec3(1.0);
    float f = n(q + p.y * 0.02) * 0.6 + n(q * 2.7 - uTime * 0.02) * 0.4;
    // how far behind the centre of attention this bit of air lies
    float far = clamp(dot(p.xz - uFocus.xz, fw) / 190.0 + 0.3, 0.04, 1.35);
    float low = smoothstep(52.0, 16.0, p.y);
    float den = uMist * exp(-y / 7.5) * (0.35 + low) * smoothstep(0.26, 0.74, f) * 0.026
              + uHaze * exp(-y / 34.0) * far * 0.0046 * open
              // the cool breath of the lotus lake
              + uMoat * exp(-max(p.y - 10.0, 0.0) / 3.4) * smoothstep(46.0, 30.0, length((p.xz - vec2(104.0, -74.0)) * vec2(1.0, 0.92))) * smoothstep(0.25, 0.8, f) * 0.04;
    // scarves of cloud that wind round the hills, and the sea of cloud that fills the valley
    vec2 sq = p.xz * 0.017 - vec2(uSeaT, uSeaT * 0.35);
    float c1 = n(sq + p.y * 0.012), c2 = n(sq * 2.6 + vec2(uSeaT * 0.8, 3.0) - p.y * 0.03), c3 = n(sq * 6.3 - uSeaT * 1.4);
    float puff = c1 * 0.52 + c2 * 0.32 + c3 * 0.16;
    // the statue and its plaza stay in sight
    den += uHill * smoothstep(52.0, 96.0, length((p.xz - vec2(0.0, -70.0)) * vec2(1.0, 0.8))) * mix(0.12, 1.0, smoothstep(40.0, 66.0, length(p.xz - vec2(104.0, -74.0)))) * exp(-pow((p.y - uSeaY - 6.0 - puff * 12.0) / 9.0, 2.0)) * smoothstep(0.44, 0.7, puff) * 0.05;
    if (uSea > 0.004) {
      float h0 = swell(p.xz), top = uSeaY - 14.0 + h0 * (0.4 + uSea * 0.6);
      // it rests on the slab and only spills a little over the edge
      float over = smoothstep(166.0 + puff * 16.0, 154.0, e);
      float body = smoothstep(0.0, 3.2, top - p.y) * smoothstep(5.0, 11.0, p.y - max(e - 158.0, 0.0) * -0.25) * over;
      if (body > 0.01) {
        den += body * uSea * 0.42 * (0.2 + uDens);
        // light catches the side of each swell that faces the sun
        vec2 sl = normalize(uSunDir.xz + 1e-3);
        float face = clamp(0.5 + (h0 - swell(p.xz + sl * 9.0)) * 0.085, 0.0, 1.0);
        float crest = smoothstep(11.0, 0.0, top - p.y) * (0.35 + 0.65 * smoothstep(8.0, 20.0, h0));
        shade = mix(shade, mix(vec3(0.62, 0.71, 0.86), vec3(1.3, 1.24, 1.17), face * 0.55 + crest * 0.45), uSea);
      }
    }
    den *= rim * mix(1.0, open, 0.5);
    float k = 1.0 - exp(-den * ds);
    vec3 L = (uMistCol * 0.62 + uSunCol * lit(p) * phase * uShaft) * shade;
    sum += T * k * L;
    T *= 1.0 - k;
  }
  gl_FragColor = vec4(sum, T);
}`;
const FOGBLUR = /* glsl */ `
varying vec2 vU; ${DEPTH} uniform sampler2D tA; uniform vec2 uDir;
void main(){ float z = lin(texture2D(tD, vU).r); vec4 s = vec4(0.0); float w = 0.0;
  for (int i = -3; i <= 3; i++) { vec2 u = vU + uDir * float(i); float q = lin(texture2D(tD, u).r);
    float k = exp(-float(i * i) * 0.12) * (abs(q - z) < 2.0 + z * 0.01 ? 1.0 : 0.02); s += texture2D(tA, u) * k; w += k; }
  gl_FragColor = s / w; }`;
const MERGE = /* glsl */ `
varying vec2 vU; uniform sampler2D tC, tA, tF; uniform float uAO;
void main(){ vec4 c = texture2D(tC, vU); float a = uAO > 0.0 ? mix(1.0, texture2D(tA, vU).r, uAO) : 1.0;
  // occlusion is tinted so corners never go dead grey
  c.rgb = min(c.rgb, vec3(40.0)) * mix(vec3(0.17, 0.12, 0.16), vec3(1.0), a);
  vec4 f = texture2D(tF, vU);
  gl_FragColor = vec4(c.rgb * f.a + f.rgb, 1.0); }`;
const GRADE = /* glsl */ `
varying vec2 vU; ${DEPTH} uniform sampler2D tC; uniform float uExp, uCold, uTime, uDof, uFocusZ; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float coc(vec2 u){ float d = texture2D(tD, u).r; if (d >= 0.99999) return 0.0; float z = lin(d); return clamp(abs(z - uFocusZ) / (uFocusZ * uTan.y) * 0.75 - 0.42, 0.0, 1.0); }
void main(){
  vec3 c = texture2D(tC, vU).rgb;
  if (uDof > 0.0) {
    // tilt-shift style blur, the look of a photographed miniature
    float k = coc(vU) * uDof * uRes.y / 1080.0;
    if (k > 0.35) {
      float w = 1.0;
      for (int i = 0; i < 16; i++) {
        float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0) * k;
        vec2 u = vU + vec2(cos(a), sin(a)) * r / uRes;
        float m = min(1.0, coc(u) * 4.0 + 0.1);
        c += min(texture2D(tC, u).rgb, vec3(6.0)) * m; w += m;
      }
      c /= w;
    }
  }
  c *= uExp * 0.78;
  c = mix(c, c * vec3(0.92, 1.0, 1.11), uCold);
  // part per-channel, part luminance mapping: keeps sunset oranges from bleaching to yellow
  float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 hue = c * (aces(vec3(L)).r / L);
  c = mix(aces(c), min(hue, vec3(1.0)), 0.38);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.12 - uCold * 0.18), 0.0);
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
    const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), nul = () => ({ value: null }), f = (value = 0) => ({ value });
    this.dep = { tD: nul(), uNF: v2(), uTan: v2() };
    const mk = (fs, u, depth = true) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...(depth ? this.dep : {}), ...u }, depthTest: false, depthWrite: false });
    this.mAO = mk(AO, { uTexel: v2() });
    this.mBlur = mk(BLUR, { tA: nul(), uDir: v2() }, false);
    this.fogU = {
      uCam: f(new THREE.Matrix4()), uShM: f(new THREE.Matrix4()), tSh: nul(), uHasSh: f(), uGround: G.uGround, uTime: G.uTime, uWind: G.uWind, uSnow: G.uSnow,
      uMist: f(), uHaze: f(), uMoat: f(), uHill: f(), uSeaY: f(30), uSea: f(), uSeaT: f(), uDens: f(0.5), uShaft: f(), uSunDir: v3(), uSunCol: f(new THREE.Color()), uMistCol: f(new THREE.Color()), uFocus: v3(),
    };
    this.mFog = mk(FOG, this.fogU);
    this.mFogBlur = mk(FOGBLUR, { tA: nul(), uDir: v2() });
    this.mMerge = mk(MERGE, { tC: nul(), tA: nul(), tF: nul(), uAO: f(1) }, false);
    this.mGrade = mk(GRADE, { tC: nul(), uExp: f(1), uCold: f(), uTime: f(), uRes: v2(), uDof: f(), uFocusZ: f(1) });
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
    this.mFog.defines = { STEPS: q.fog };
    this.mFog.needsUpdate = true;
    this.reset();
    this.build();
  }
  resize(w, h) {
    this.css = [w, h];
    this.build();
  }
  build(force = 0) {
    const [w, h] = this.css;
    const dpr = force || Math.min(window.devicePixelRatio || 1, this.q.dpr);
    const scale = force ? 1 : this.scale;
    const r = this.renderer;
    r.setPixelRatio(dpr);
    r.setSize(w, h, false);
    const W = Math.max(2, Math.round(w * dpr * scale)), Hh = Math.max(2, Math.round(h * dpr * scale));
    this.free();
    const half = { type: THREE.HalfFloatType }, flat = { ...half, depthBuffer: false };
    const w2 = Math.ceil(W / 2), h2 = Math.ceil(Hh / 2);
    const R = (a, b, o) => new THREE.WebGLRenderTarget(a, b, o);
    this.rt = R(W, Hh, { ...half, samples: this.q.msaa });
    this.rt.depthTexture = new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType);
    this.rtC = R(W, Hh, flat);
    this.rtA = R(w2, h2, flat);
    this.rtB = R(w2, h2, flat);
    this.rtF = R(w2, h2, flat);
    this.rtG = R(w2, h2, flat);
    this.bloom.setSize(W, Hh);
    this.mGrade.uniforms.uRes.value.set(W, Hh);
    this.W = W;
    this.H = Hh;
  }
  free() {
    for (const t of [this.rt, this.rtC, this.rtA, this.rtB, this.rtF, this.rtG]) {
      if (!t) continue;
      t.depthTexture?.dispose();
      t.dispose();
    }
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qs, this.qc);
  }
  /** look: { ao, bloom, exposure, cold, time, dof, focus, light } */
  render(look) {
    const { renderer: r, camera: c } = this;
    this.before?.(); // the lake needs its mirror picture first
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, c);
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const d = this.dep, ty = Math.tan((c.fov * Math.PI) / 360);
    d.tD.value = this.rt.depthTexture;
    d.uNF.value.set(c.near, c.far);
    d.uTan.value.set(ty * c.aspect, ty);
    const A = this.rtA, dx = 1 / A.width, dy = 1 / A.height;
    if (this.q.ao) {
      const b = this.mBlur.uniforms;
      this.mAO.uniforms.uTexel.value.set(1 / this.W, 1 / this.H);
      this.pass(this.mAO, A);
      b.tA.value = A.texture;
      b.uDir.value.set(dx, 0);
      this.pass(this.mBlur, this.rtB);
      b.tA.value = this.rtB.texture;
      b.uDir.value.set(0, dy);
      this.pass(this.mBlur, A);
    }
    const g = this.fogU, sh = look.light.shadow;
    g.uCam.value.copy(c.matrixWorld);
    g.uHasSh.value = sh.map ? 1 : 0;
    g.tSh.value = sh.map ? sh.map.texture : null;
    g.uShM.value.copy(sh.matrix);
    this.pass(this.mFog, this.rtF);
    const fb = this.mFogBlur.uniforms;
    fb.tA.value = this.rtF.texture;
    fb.uDir.value.set(dx, 0);
    this.pass(this.mFogBlur, this.rtG);
    fb.tA.value = this.rtG.texture;
    fb.uDir.value.set(0, dy);
    this.pass(this.mFogBlur, this.rtF);

    const m = this.mMerge.uniforms;
    m.tC.value = this.rt.texture;
    m.tA.value = A.texture;
    m.tF.value = this.rtF.texture;
    m.uAO.value = this.q.ao ? look.ao : 0;
    this.pass(this.mMerge, this.rtC);
    this.bloom.strength = look.bloom;
    this.bloom.render(r, null, this.rtC, 0, false);
    const u = this.mGrade.uniforms;
    u.tC.value = this.rtC.texture;
    u.uExp.value = look.exposure;
    u.uCold.value = look.cold;
    u.uTime.value = look.time;
    u.uDof.value = this.q.dof ? look.dof : 0;
    u.uFocusZ.value = look.focus;
    this.pass(this.mGrade, null);
  }
  /** renders one frame at any size and hands back a PNG blob */
  async capture(look, w, h) {
    const css = this.css, asp = this.camera.aspect;
    const size = Math.min(1, this.renderer.capabilities.maxTextureSize / Math.max(w, h));
    this.css = [Math.round(w * size), Math.round(h * size)];
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.build(1);
    this.render(look);
    const blob = await new Promise((ok) => this.renderer.domElement.toBlob(ok, 'image/png'));
    this.css = css;
    this.camera.aspect = asp;
    this.camera.updateProjectionMatrix();
    this.build();
    this.hold = 60;
    return blob;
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
