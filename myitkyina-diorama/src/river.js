// The two rivers and the Ayeyarwady. One surface over the whole slab at the level of the water:
// a flow map baked from the rivers' lines carries ripples, foam and floating light downstream,
// faster in the N'Mai's gorge and over the rapids, slow and wide below Myitsone. Below the
// confluence the jade water of the Mali Kha and the blue-green of the N'Mai Kha run side by side
// and mix slowly along a wavering seam. Ripples from clicks, rain, fish and boats in a small GPU
// simulation; the hills, sky and snow peaks mirrored on it; light through it to the stones.
import * as THREE from 'three';
import { G, GOFF, WAVE, WC } from './voxel.js';
import { N, LO, HI, H, SEA, FLOOR } from './terrain.js';
import { RIVERS, riverAt, FLOW, CONFLUENCE, STREAMS, FALLS } from './layout.js';

const RES = 512, DROPS = 24;
const glslV = (v) => `vec2(${v.map((n) => n.toFixed(1)).join(', ')})`;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// whirlpools where the rivers meet: x, z, radius, turn
export const EDDIES = [[6, -16, 9, 1], [-16, 6, 8, -1], [26, 34, 7, 1]];

/** the flow field: velocity, colour mix and roughness per cell of one unit */
export const FLOWF = new Float32Array(N * N * 4);
function bakeFlow() {
  // which side of the Ayeyarwady the Mali's water arrives on
  const mEnd = RIVERS.mali.at(-2), sideMali = Math.sign(riverAt('aye', mEnd.x, mEnd.z).lat) || 1;
  const tex = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = j + LO + 0.5, n = i + j * N;
    let vx = 0, vz = 0, wsum = 0, mixv = 0, rough = 0;
    for (const k in RIVERS) {
      const r = riverAt(k, x, z);
      if (r.e > 3) continue;
      // fastest in the middle of the stream, slack by the banks
      const across = Math.min(1, r.d / r.w), sp = FLOW[k] * (1 - across * across * 0.75);
      const w = sm(3, -4, r.e) + 1e-3;
      vx += r.dx * sp * w;
      vz += r.dz * sp * w;
      wsum += w;
      let m = k === 'mali' ? 0 : k === 'nmai' ? 1 : 0.5;
      if (k === 'aye') {
        // the two waters keep to their own banks for a long way, then blend
        const keep = 1 - sm(10, 190, r.s);
        const side = Math.tanh((r.lat * sideMali) / (r.w * 0.22)) * 0.5 + 0.5; // 1 on the Mali side
        m = 0.5 + (0.5 - side) * keep * 0.98;
      }
      mixv += m * w;
      // the N'Mai runs white over rocks in its gorge
      if (k === 'nmai') rough = Math.max(rough, (0.35 + 0.65 * sm(70, 160, -z)) * sm(0.2, 0.7, 1 - across) * 0.9);
      if (k === 'mali') rough = Math.max(rough, 0.25 * sm(100, 160, -x));
    }
    if (wsum > 0) (vx /= wsum), (vz /= wsum), (mixv /= wsum);
    else mixv = 0.5;
    // eddies where the waters meet
    for (const [ex, ez, er, turn] of EDDIES) {
      const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz);
      if (d < er) {
        const k = Math.sin((d / er) * Math.PI) * 1.4 * turn;
        vx += (-dz / (d + 0.01)) * k;
        vz += (dx / (d + 0.01)) * k;
        rough = Math.max(rough, 0.25 * (1 - d / er));
      }
    }
    // the seam itself churns a little just below the meeting point
    const cf = Math.hypot(x - CONFLUENCE.x, z - CONFLUENCE.z);
    rough = Math.max(rough, sm(26, 4, cf) * 0.35 * sm(0.38, 0.5, 0.5 - Math.abs(mixv - 0.5)));
    // streams in their beds
    for (const S of STREAMS) for (let s = 0; s + 1 < S.length; s++) {
      const [ax, az] = S[s], [bx, bz] = S[s + 1], l = Math.hypot(bx - ax, bz - az), t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l)));
      if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < 3) (vx = ((bx - ax) / l) * 3), (vz = ((bz - az) / l) * 3), (rough = 0.6), (mixv = 0.2);
    }
    for (const F of FALLS) if (Math.hypot(x - F.x, z - F.z) < 6) rough = Math.max(rough, 1 - Math.hypot(x - F.x, z - F.z) / 6);
    FLOWF.set([vx, vz, mixv, rough], n * 4);
    tex.set([Math.round(128 + vx * 24), Math.round(128 + vz * 24), Math.round(mixv * 255), Math.round(rough * 255)], n * 4);
  }
  const t = new THREE.DataTexture(tex, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** velocity of the water at x, z (bilinear), written into out = [vx, vz, mix, rough] */
export function flowAt(x, z, out = [0, 0, 0, 0]) {
  const fx = Math.min(N - 1.001, Math.max(0, x - LO - 0.5)), fz = Math.min(N - 1.001, Math.max(0, z - LO - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  for (let k = 0; k < 4; k++) {
    const a = FLOWF[(i + j * N) * 4 + k], b = FLOWF[(i + 1 + j * N) * 4 + k], c = FLOWF[(i + (j + 1) * N) * 4 + k], d = FLOWF[(i + 1 + (j + 1) * N) * 4 + k];
    out[k] = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  return out;
}

export class River {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.queue = [];
    G.uFlowT.value = bakeFlow();
    // ---------------------------------------------------------------- ripple simulation
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.b = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.simU = {
      uBed: G.uBed, uSea: G.uSea, tH: { value: null }, uRain: { value: 0 }, uSeed: { value: 0 }, uFlowT: G.uFlowT, uSpeed: { value: 1 },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.simU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform sampler2D tH, uBed, uFlowT; uniform float uRain, uSeed, uSea, uSpeed; uniform vec4 uDrop[${DROPS}];
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec2 w = (vU - 0.5) * ${WAVE.toFixed(1)} + ${glslV(WC)}, px = vec2(${(1 / RES).toFixed(8)}, 0.0);
          vec2 tuv = (w + 160.0) / 320.0;
          float bed = texture2D(uBed, tuv).r * 255.0 - ${GOFF.toFixed(1)};
          if (bed > uSea - 0.15) { gl_FragColor = vec4(0.0); return; }
          // the current carries the rings downstream
          vec2 fl = (texture2D(uFlowT, tuv).rg * 255.0 - 128.0) / 24.0 * uSpeed;
          vec2 uv = vU - fl * ${(1 / 60 / WAVE).toFixed(8)};
          vec2 c = texture2D(tH, uv).rg;
          float e = texture2D(tH, uv + px.xy).r, f = texture2D(tH, uv - px.xy).r, n = texture2D(tH, uv + px.yx).r, s = texture2D(tH, uv - px.yx).r;
          float lap = e + f + n + s - 4.0 * c.r;
          float v = (c.r - c.g) * 0.982;
          float H = (c.r + v + lap * 0.08) * 0.99;
          for (int i = 0; i < ${DROPS}; i++) {
            float d = length(w - uDrop[i].xy) / uDrop[i].z;
            H -= uDrop[i].w * exp(-d * d * 3.0);
          }
          if (uRain > 0.01) {
            vec2 g = floor(vU * 220.0);
            if (h(g) < uRain * 0.002) H -= 0.14 * exp(-dot(fract(vU * 220.0) - 0.5, fract(vU * 220.0) - 0.5) * 16.0);
          }
          gl_FragColor = vec4(clamp(H, -1.5, 1.5), c.r, 0.0, 1.0);
        }`,
    }));
    quad.frustumCulled = false;
    this.sim = new THREE.Scene();
    this.sim.add(quad);
    this.cam = new THREE.Camera();
    this.acc = 0;

    // ---------------------------------------------------------------- mirrored view
    this.mirror = new THREE.PerspectiveCamera();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.scale = 0.5;
    this.frame = 0;
    this.every = 1;

    // ---------------------------------------------------------------- the surface
    this.u = {
      uSky: { value: new THREE.Color() }, uGlint: { value: new THREE.Color() }, uSunV: { value: new THREE.Vector3(0, 1, 0) },
      tRefl: { value: this.rt.texture }, uMirror: { value: new THREE.Matrix4() }, uHas: { value: 1 }, uRainW: { value: 0 },
      uAmp: { value: 0.6 }, uFoam: { value: 1 }, uUnder: { value: 0 }, uMoon: { value: 0 }, uSpeed: this.simU.uSpeed, uClear: { value: 1 },
      uPhase: { value: 0 },
    };
    const shared = { uTime: G.uTime, uSea: G.uSea, uBed: G.uBed, uWave: G.uWave, uLight: G.uLight, uLampPow: G.uLampPow, uSnow: G.uSnow, uFlash: G.uFlash, uShallow: G.uShallow, uDeepC: G.uDeepC, uShallow2: G.uShallow2, uDeep2: G.uDeep2, uAbs: G.uAbs, uWaterL: G.uWaterL, uWind: G.uWind, uFlowT: G.uFlowT, uMud: G.uMud, ...this.u };
    // a grid of one unit; cells far inland are left out
    const pos = [], idx = [];
    const n = N + 1;
    const keep = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      pos.push(LO + i, 0, LO + j);
      let low = 99;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const I = Math.min(N - 1, Math.max(0, i + a)), J = Math.min(N - 1, Math.max(0, j + b));
        low = Math.min(low, H[I + J * N]);
      }
      keep[i + j * n] = low < SEA + 4.5 ? 1 : 0;
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = i + j * n, b = a + 1, c = a + n, d = c + 1;
      if (!(keep[a] || keep[b] || keep[c] || keep[d])) continue;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const HEAD = /* glsl */ `
      uniform float uTime, uSea, uLampPow, uSnow, uFlash, uHas, uRainW, uFoam, uUnder, uWaterL, uMoon, uAmp, uSpeed, uClear, uMud, uPhase;
      uniform vec2 uWind;
      uniform vec3 uSky, uGlint, uSunV, uShallow, uDeepC, uShallow2, uDeep2, uAbs;
      uniform sampler2D uBed, uWave, tRefl, uLight, uFlowT;
      uniform mat4 uMirror;
      float bedAt(vec2 p){ return texture2D(uBed, (p + 160.0) / 320.0).r * 255.0 - ${GOFF.toFixed(1)}; }
      vec4 flowAt(vec2 p){ vec4 f = texture2D(uFlowT, (p + 160.0) / 320.0); return vec4((f.rg * 255.0 - 128.0) / 24.0, f.b, f.a); }
      vec2 simUV(vec2 p){ return (p - ${glslV(WC)}) / ${WAVE.toFixed(1)} + 0.5; }`;
    const surf = new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `${HEAD}
        varying vec3 vW; varying vec4 vMir;
        void main(){
          vec3 p = position;
          float sim = texture2D(uWave, simUV(p.xz)).r;
          vec4 f = flowAt(p.xz);
          // standing waves over the rapids
          p.y = uSea - sim * 0.35 + f.a * sin(p.x * 1.3 + p.z * 1.1 - uTime * 2.0) * 0.12 * uAmp;
          vW = p;
          vMir = uMirror * vec4(p.x, uSea, p.z, 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `${HEAD}
        varying vec3 vW; varying vec4 vMir;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
        // ripples and their slope, sampled where the current has carried them from
        vec3 rip(vec2 p, float s){
          float a = wn(p * s), b = wn(p * s + vec2(0.37, 0.0)), c = wn(p * s + vec2(0.0, 0.37));
          return vec3(a, (b - a), (c - a)) ;
        }
        void main(){
          // pixel art: shade on the half-voxel lattice
          vec2 cp = (floor(vW.xz * 2.0) + 0.5) / 2.0;
          float bed = bedAt(cp), dep = uSea - bed;
          if (dep < -0.05) discard;
          vec4 fl = flowAt(cp);
          vec2 v = fl.xy * uSpeed;
          float spd = length(v);
          // two phases of the flow map, cross-faded so the pattern never stretches too far
          float t = uTime * 0.22 * uSpeed, p0 = fract(t), p1 = fract(t + 0.5), k = abs(p0 * 2.0 - 1.0);
          vec2 q0 = cp - v * p0 * 4.5, q1 = cp - v * p1 * 4.5;
          vec3 r0 = rip(q0, 0.55) * 0.6 + rip(q0 + 9.0, 1.3) * 0.4, r1 = rip(q1 + 3.1, 0.55) * 0.6 + rip(q1 + 12.1, 1.3) * 0.4;
          vec3 r = mix(r0, r1, k);
          vec2 su = simUV(cp); float px = ${(1 / RES).toFixed(6)};
          float sim = texture2D(uWave, su).r;
          vec2 sg = vec2(texture2D(uWave, su + vec2(px, 0.0)).r - texture2D(uWave, su - vec2(px, 0.0)).r, texture2D(uWave, su + vec2(0.0, px)).r - texture2D(uWave, su - vec2(0.0, px)).r);
          vec2 grad = r.yz * (0.5 + spd * 0.25 + fl.a * 1.6) * uAmp * 2.2 + sg * 1.6 + vec2(wn(cp * 0.4 + uWind * uTime * 0.3) - 0.5) * length(uWind) * 0.12;
          vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
          vec3 V = normalize(cameraPosition - vW);
          bool below = !gl_FrontFacing || cameraPosition.y < uSea - 0.05 && abs(cameraPosition.x) < 160.0 && abs(cameraPosition.z) < 160.0;

          // white water: over the rapids, at the foot of the falls, along the banks and the seam
          float edge = smoothstep(1.4, 0.0, dep) * step(0.5, wn(cp * 1.5 - v * uTime * 0.6));
          float rapid = smoothstep(0.25, 0.9, fl.a) * smoothstep(0.42, 0.75, r.x + fl.a * 0.25);
          float streak = smoothstep(0.75, 0.92, wn(vec2(dot(cp, normalize(v + 1e-4)) * 0.25, dot(cp, normalize(vec2(-v.y, v.x) + 1e-4)) * 2.6) - vec2(uTime * spd * 0.25, 0.0))) * smoothstep(0.6, 2.4, spd) * 0.5;
          float trail = smoothstep(0.08, 0.35, abs(sim)) * step(0.35, wn(cp * 2.3 + uTime));
          float foam = clamp(edge * 0.7 + rapid + streak * 0.6 + trail * 0.7, 0.0, 1.0) * uFoam;

          // the colour of each river, its seam wavering as it is carried down
          float m = clamp(fl.b + (r.x - 0.5) * 0.5 * (1.0 - abs(fl.b - 0.5) * 1.6) + (wn(q0 * 0.12) - 0.5) * 0.35 * (1.0 - abs(fl.b - 0.5) * 2.0), 0.0, 1.0);
          vec3 shal = mix(uShallow, uShallow2, m), deep = mix(uDeepC, uDeep2, m);
          // in the rainy season the rivers run full and the colour of tea
          shal = mix(shal, vec3(0.66, 0.45, 0.2), uMud * 0.88);
          deep = mix(deep, vec3(0.36, 0.22, 0.09), uMud * 0.88);

          if (below) {
            float up = abs(dot(n, V));
            vec3 win = uSky * 1.35 + uGlint * 0.4;
            vec3 col = mix(deep * uWaterL * 0.9, win, smoothstep(0.62, 0.78, up));
            gl_FragColor = vec4(col * 0.85 + foam * 0.3 * uWaterL, 0.85);
            return;
          }
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec2 uvm = vMir.xy / vMir.w + grad * 0.05;
          vec4 rf = texture2D(tRefl, clamp(uvm, 0.002, 0.998)) * uHas;
          vec3 sky = uSky * (0.9 + r.x * 0.2);
          vec3 refl = mix(sky, min(rf.rgb, vec3(8.0)), rf.a);
          float kk = clamp(fres * 0.9 + 0.06, 0.0, 0.88);
          vec3 col = refl * kk;
          float a = kk;
          // the body of the water: a thin veil over the shallows, jade further out
          vec3 body = mix(shal, deep, smoothstep(0.5, 12.0, dep)) * uWaterL;
          float veil = mix(0.1, 0.55, smoothstep(0.2, 9.0, dep)) * mix(1.6, 0.85, uClear);
          veil = min(veil + uMud * 0.4, 0.92);
          col += body * veil * (1.0 - kk);
          a += veil * (1.0 - kk);
          // sun glitter
          vec3 Hv = normalize(V + uSunV);
          float spec = pow(max(dot(n, Hv), 0.0), 380.0) * 3.0 + pow(max(dot(n, Hv), 0.0), 40.0) * 0.12;
          float tw = step(0.93, wh(cp + floor(uTime * 3.0 + wh(cp) * 9.0))) * smoothstep(0.6, 0.85, r.x) * 0.5;
          col += uGlint * (spec + tw * pow(max(dot(n, Hv), 0.0), 8.0));
          // rings of the rain, carried a little by the current
          vec2 rp = vW.xz - v * fract(uTime * 0.5);
          vec2 rc = floor(rp / 2.2); float rt = fract(uTime * 1.4 + wh(rc)); vec2 ro = (rc + 0.5 + (vec2(wh(rc + 3.0), wh(rc + 5.0)) - 0.5) * 0.6) * 2.2;
          float ring = uRainW * (1.0 - rt) * smoothstep(0.22, 0.0, abs(length(rp - ro) - rt * 1.1));
          col += (uSky * 0.6 + 0.04) * ring;
          // lamps on the banks, lanterns on the water
          vec3 lm = texture2D(uLight, vW.xz / 380.0 + 0.5).rgb * uLampPow;
          col += lm * (0.2 + kk * 0.7) * (0.8 + r.x * 0.4);
          a = clamp(a + length(lm) * 0.05, 0.0, 1.0);
          col += uSky * uFlash * 0.5;
          vec3 fc = vec3(0.95, 0.99, 1.0) * (uSky * 0.55 + uGlint * 0.35 + 0.08);
          col = mix(col, fc, foam * 0.85);
          a = mix(a, 0.94, foam * 0.85);
          // a rim of thin ice along the banks on the coldest days; the middle keeps running
          float ice = smoothstep(0.55, 1.0, uSnow) * smoothstep(2.6, 0.6, dep) * smoothstep(1.6, 0.4, spd) * step(0.3, wn(cp * 0.45));
          col = mix(col, vec3(0.8, 0.9, 0.97) * (uSky * 0.6 + 0.25), ice * 0.85);
          a = mix(a, 0.96, ice * 0.85);
          gl_FragColor = vec4(col, a);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, surf);
    this.mesh.name = 'river';
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1); // never mirrored in itself
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);

    // ---------------------------------------------------------------- the cut sides, where a river leaves the slab
    const wp = [], wi = [], wt = [];
    const side = (fixed, isX) => {
      for (let i = 0; i <= N; i++) {
        const X = isX ? fixed : LO + i, Z = isX ? LO + i : fixed;
        const I = Math.min(N - 1, Math.max(0, Math.floor(X - LO - (isX && fixed > 0 ? 1 : 0)))), J = Math.min(N - 1, Math.max(0, Math.floor(Z - LO - (!isX && fixed > 0 ? 1 : 0))));
        const bed = H[I + J * N], b = wp.length / 3;
        wp.push(X, bed, Z, X, 0, Z);
        wt.push(0, 1);
        if (i < N) wi.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    };
    side(HI, true), side(LO, true), side(HI, false), side(LO, false);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    wg.setAttribute('aTop', new THREE.Float32BufferAttribute(wt, 1));
    wg.setIndex(wi);
    const wall = new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `${HEAD}
        attribute float aTop; varying vec3 vW;
        void main(){
          vec3 p = position;
          if (aTop > 0.5) p.y = max(uSea, bedAt(clamp(p.xz, vec2(-159.5), vec2(159.5))));
          vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `${HEAD}
        varying vec3 vW;
        void main(){
          float d = uSea - vW.y;
          if (d < 0.0) discard;
          vec4 fl = flowAt(clamp(vW.xz, vec2(-159.5), vec2(159.5)));
          vec3 c0 = mix(mix(uShallow, uShallow2, fl.b), mix(uDeepC, uDeep2, fl.b), smoothstep(0.0, 14.0, d));
          c0 = mix(c0, vec3(0.58, 0.4, 0.2), uMud * 0.8);
          // a pane of river water: bright at the top, jade below, streaks running with the current
          float top = smoothstep(1.2, 0.0, d);
          float run = 0.05 * sin((vW.x + vW.z) * 0.6 - uTime * 2.0 * length(fl.xy) + vW.y * 0.8);
          vec3 c = (c0 * (0.55 + run) + uSky * top * 0.5) * uWaterL;
          gl_FragColor = vec4(c * 0.62, 0.46 + top * 0.2 + uMud * 0.3);
        }`,
    });
    this.walls = new THREE.Mesh(wg, wall);
    this.walls.name = 'river sides';
    this.walls.frustumCulled = false;
    this.walls.layers.set(1);
    this.walls.renderOrder = 3;
    scene.add(this.walls);
    this.dir = new THREE.Vector3();
    this.tgt = new THREE.Vector3();
    this.plane = new THREE.Plane();
  }

  /** height of the water at a point, near enough for boats and lanterns */
  heightAt(x, z) {
    return G.uSea.value;
  }
  /** a ring: world x, z, size, strength (positive pushes the surface down) */
  drop(x, z, size = 1.2, k = 0.5) {
    if (x < LO || x > HI || z < LO || z > HI) return;
    if (this.queue.length < 160) this.queue.push([x, z, size, k]);
  }
  resize(w, h) {
    const s = this.scale;
    this.rt.setSize(Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s)));
  }
  simulate(dt, rain) {
    const r = this.renderer;
    this.acc = Math.min(this.acc + dt, 0.05);
    const u = this.simU;
    u.uRain.value = rain;
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      u.uSeed.value = Math.random();
      for (let i = 0; i < DROPS; i++) {
        const d = this.queue.shift();
        d ? u.uDrop.value[i].set(...d) : u.uDrop.value[i].set(0, 0, 1, 0);
      }
      u.tH.value = this.a.texture;
      r.setRenderTarget(this.b);
      r.render(this.sim, this.cam);
      [this.a, this.b] = [this.b, this.a];
    }
    r.setRenderTarget(null);
    G.uWave.value = this.a.texture;
  }

  /** draws the world upside down above the water line, for the reflections */
  reflect(camera) {
    const under = camera.position.y < G.uSea.value && Math.abs(camera.position.x) < 160 && Math.abs(camera.position.z) < 160;
    this.u.uHas.value = this.every && !under ? 1 : 0;
    if (!this.every || under || this.frame++ % this.every) return;
    const m = this.mirror, r = this.renderer, Y = G.uSea.value;
    camera.updateMatrixWorld();
    const p = camera.position, dir = camera.getWorldDirection(this.dir);
    const t = this.tgt.copy(p).add(dir);
    m.position.set(p.x, 2 * Y - p.y, p.z);
    m.up.set(0, -1, 0);
    m.lookAt(t.x, 2 * Y - t.y, t.z);
    m.near = camera.near;
    m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    this.u.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // oblique near plane: nothing below the surface may show
    const plane = this.plane.set(new THREE.Vector3(0, 1, 0), -Y + 0.05).applyMatrix4(m.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = m.projectionMatrix, e = P.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(2 / c.dot(q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z + 1;
    e[14] = c.w;
    m.projectionMatrixInverse.copy(P).invert();
    const need = r.shadowMap.needsUpdate, old = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha();
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, m);
    r.setRenderTarget(old);
    r.setClearColor(col, al);
    r.shadowMap.needsUpdate = need;
  }
}
export { FLOOR };
