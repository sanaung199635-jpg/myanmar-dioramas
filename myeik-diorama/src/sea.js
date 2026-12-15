// The Andaman Sea. One surface over the whole slab: swells from the open sea that slow and
// steepen over the shallows and break in white lines on the beaches, ripples from clicks, rain,
// fish and boats in a small GPU simulation, the sky and the islands mirrored on it, light
// through it. Its four cut sides are panes of water through which the reef and the wreck are
// seen. The same waves are evaluated on the CPU so boats ride them.
import * as THREE from 'three';
import { G, GOFF, WAVE, WC } from './voxel.js';
import { N, LO, HI, H, SEA, TIDE, FLOOR } from './terrain.js';

// direction x, z (towards where the wave runs), wavelength, amplitude, phase
// prettier-ignore
const W = [
  [-0.74, -0.67, 36, 0.5, 0.0], [-0.95, -0.31, 21, 0.32, 1.7], [-0.4, -0.92, 13.5, 0.2, 4.1],
  [0.6, -0.8, 8.2, 0.1, 2.3], [-0.9, 0.44, 5.4, 0.055, 5.2],
].map(([x, z, L, A, p]) => {
  const n = Math.hypot(x, z), k = (2 * Math.PI) / L;
  return { x: x / n, z: z / n, k, A, p, w: Math.sqrt(9.8 * k) * 0.55 };
});
const f = (v) => v.toFixed(5);
/** GLSL: height of the swell at p, given the depth of water there */
export const WAVES = /* glsl */ `
uniform float uAmp, uChop;
float shoal(float dep){ return smoothstep(0.15, 5.5, dep) * (1.0 + 0.45 * smoothstep(9.0, 2.5, dep)); }
vec3 swell(vec2 p, float t, float dep){
  float s = shoal(dep), h = 0.0; vec2 g = vec2(0.0);
  ${W.map((w) => `{ float a = ${f(w.k)} * dot(vec2(${f(w.x)}, ${f(w.z)}), p) - ${f(w.w)} * t + ${f(w.p)}; float c = cos(a), sn = sin(a);
    h += ${f(w.A)} * (sn + uChop * (sn * sn - 0.5) * 0.6); g += ${f(w.A * w.k)} * vec2(${f(w.x)}, ${f(w.z)}) * c * (1.0 + uChop * sn * 1.2); }`).join('\n  ')}
  return vec3(h, g) * uAmp * s;
}`;
/** the same on the CPU: height of the swell at x, z */
export function swellAt(x, z, t, amp, chop, dep = 20) {
  const s = Math.min(1, Math.max(0, (dep - 0.15) / 5.35)), sh = s * s * (3 - 2 * s) * (1 + 0.45 * Math.min(1, Math.max(0, (9 - dep) / 6.5)));
  let h = 0;
  for (const w of W) {
    const sn = Math.sin(w.k * (w.x * x + w.z * z) - w.w * t + w.p);
    h += w.A * (sn + chop * (sn * sn - 0.5) * 0.6);
  }
  return h * amp * sh;
}

const RES = 512, DROPS = 24;
const glslV = (v) => `vec2(${v.map((n) => n.toFixed(1)).join(', ')})`;

export class Sea {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.queue = [];
    // ---------------------------------------------------------------- ripple simulation
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.b = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.simU = {
      uBed: G.uBed, uSea: G.uSea, tH: { value: null }, uRain: { value: 0 }, uSeed: { value: 0 }, uIce: { value: 0 },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.simU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform sampler2D tH, uBed; uniform float uRain, uSeed, uIce, uSea; uniform vec4 uDrop[${DROPS}];
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec2 w = (vU - 0.5) * ${WAVE.toFixed(1)} + ${glslV(WC)}, px = vec2(${(1 / RES).toFixed(8)}, 0.0);
          float bed = texture2D(uBed, (w + 160.0) / 320.0).r * 255.0 - ${GOFF.toFixed(1)};
          if (bed > uSea - 0.15) { gl_FragColor = vec4(0.0); return; }
          vec2 c = texture2D(tH, vU).rg;
          float e = texture2D(tH, vU + px.xy).r, f = texture2D(tH, vU - px.xy).r, n = texture2D(tH, vU + px.yx).r, s = texture2D(tH, vU - px.yx).r;
          float lap = e + f + n + s - 4.0 * c.r;
          float v = (c.r - c.g) * 0.985;
          float H = (c.r + v + lap * 0.08) * 0.993;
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
      uAmp: { value: 0.6 }, uChop: { value: 0.2 }, uFoam: { value: 1 }, uGlowC: { value: new THREE.Color('#3fe8ff') }, uUnder: { value: 0 },
      uFlow: { value: new THREE.Vector2(0.3, 0.1) }, uMoon: { value: 0 }, uGlowR: { value: 5 },
    };
    const shared = { uTime: G.uTime, uSea: G.uSea, uBed: G.uBed, uWave: G.uWave, uLight: G.uLight, uLampPow: G.uLampPow, uSnow: G.uSnow, uFlash: G.uFlash, uShallow: G.uShallow, uDeepC: G.uDeepC, uAbs: G.uAbs, uWaterL: G.uWaterL, uGlow: G.uGlow, uWind: G.uWind, ...this.u };
    // a grid of one unit; cells far inland are left out
    const pos = [], idx = [];
    const S = 1, n = N / S + 1;
    const keep = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      pos.push(LO + i * S, 0, LO + j * S);
      let low = 99;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const I = Math.min(N - 1, Math.max(0, i + a)), J = Math.min(N - 1, Math.max(0, j + b));
        low = Math.min(low, H[I + J * N]);
      }
      keep[i + j * n] = low < SEA + TIDE + 1.5 ? 1 : 0;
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
      uniform float uTime, uSea, uLampPow, uSnow, uFlash, uHas, uRainW, uFoam, uUnder, uWaterL, uGlow, uMoon, uGlowR;
      uniform vec2 uWind, uFlow;
      uniform vec3 uSky, uGlint, uSunV, uShallow, uDeepC, uAbs, uGlowC;
      uniform sampler2D uBed, uWave, tRefl, uLight;
      uniform mat4 uMirror;
      float bedAt(vec2 p){ return texture2D(uBed, (p + 160.0) / 320.0).r * 255.0 - ${GOFF.toFixed(1)}; }
      vec2 simUV(vec2 p){ return (p - ${glslV(WC)}) / ${WAVE.toFixed(1)} + 0.5; }
      ${WAVES}`;
    const surf = new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `${HEAD}
        varying vec3 vW; varying float vDep, vCrest; varying vec4 vMir;
        void main(){
          vec3 p = position;
          float dep = uSea - bedAt(p.xz);
          vec3 s = swell(p.xz, uTime, dep);
          float sim = texture2D(uWave, simUV(p.xz)).r;
          p.y = uSea + s.x - sim * 0.35;
          vDep = dep;
          vCrest = s.x / max(uAmp, 0.05);
          vW = p;
          vMir = uMirror * vec4(p.x, uSea, p.z, 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `${HEAD}
        varying vec3 vW; varying float vDep, vCrest; varying vec4 vMir;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
        void main(){
          // pixel art: shade on the half-voxel lattice
          vec2 cp = (floor(vW.xz * 2.0) + 0.5) / 2.0;
          float dep = uSea - bedAt(cp);
          if (dep < -0.05) discard;
          vec3 s = swell(cp, uTime, dep);
          vec2 su = simUV(cp); float px = ${(1 / RES).toFixed(6)};
          float sim = texture2D(uWave, su).r;
          vec2 sg = vec2(texture2D(uWave, su + vec2(px, 0.0)).r - texture2D(uWave, su - vec2(px, 0.0)).r, texture2D(uWave, su + vec2(0.0, px)).r - texture2D(uWave, su - vec2(0.0, px)).r);
          // small ripples riding on the swell, carried by the wind
          vec2 fl = uWind * uTime * 0.55;
          float r1 = wn(cp * 0.9 - fl), r2 = wn(cp * 2.1 + fl.yx * 1.3 + 7.0);
          vec2 rg = vec2(wn(cp * 0.9 - fl + vec2(0.5, 0.0)) - r1, wn(cp * 0.9 - fl + vec2(0.0, 0.5)) - r1) * 0.5 + vec2(wn(cp * 2.1 + fl.yx * 1.3 + vec2(7.5, 7.0)) - r2, wn(cp * 2.1 + fl.yx * 1.3 + vec2(7.0, 7.5)) - r2) * 0.35;
          vec2 grad = s.yz + rg * (0.25 + length(uWind) * 0.35) + sg * 1.6;
          vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
          vec3 V = normalize(cameraPosition - vW);
          bool below = !gl_FrontFacing || cameraPosition.y < uSea - 0.05 && abs(cameraPosition.x) < 160.0 && abs(cameraPosition.z) < 160.0;

          // white water: lines running up the beach, crests in a blow, the trails of boats
          float edge = smoothstep(2.4, 0.0, dep);
          float run = fract(dep * 0.55 - uTime * 0.28 + wn(cp * 0.3) * 0.6);
          float shore = edge * smoothstep(0.82, 0.92, run) + smoothstep(0.55, 0.1, dep) * step(0.45, wn(cp * 1.4 + uTime * 0.6));
          float crest = smoothstep(0.7, 0.98, vCrest) * smoothstep(0.75, 1.3, uAmp) * step(0.45, wn(cp * 0.8 + uTime * 0.4));
          float trail = smoothstep(0.08, 0.35, abs(sim)) * step(0.35, wn(cp * 2.3 + uTime));
          float foam = clamp(shore * 0.9 + crest + trail * 0.7, 0.0, 1.0) * uFoam;

          if (below) {
            // from under the water: a bright window to the sky overhead, mirror-dark beyond it
            float up = abs(dot(n, V));
            vec3 win = uSky * 1.35 + uGlint * 0.4;
            vec3 col = mix(uDeepC * uWaterL * 0.9, win, smoothstep(0.62, 0.78, up));
            col += uGlint * pow(max(dot(n, -uSunV), 0.0), 60.0) * 0.6;
            gl_FragColor = vec4(col * 0.85 + foam * 0.3 * uWaterL, 0.85);
            return;
          }
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec2 uvm = vMir.xy / vMir.w + grad * 0.06;
          vec4 rf = texture2D(tRefl, clamp(uvm, 0.002, 0.998)) * uHas;
          vec3 sky = uSky * (0.9 + r1 * 0.2);
          vec3 refl = mix(sky, min(rf.rgb, vec3(8.0)), rf.a);
          float k = clamp(fres * 0.92 + 0.05, 0.0, 0.9);
          vec3 col = refl * k;
          float a = k;
          // the colour of the water itself, a thin veil where it is shallow
          vec3 body = mix(uShallow, uDeepC, smoothstep(0.5, 30.0, dep)) * uWaterL;
          float veil = mix(0.06, 0.32, smoothstep(0.3, 14.0, dep));
          col += body * veil * (1.0 - k);
          a += veil * (1.0 - k);
          // sun glitter
          vec3 Hv = normalize(V + uSunV);
          float spec = pow(max(dot(n, Hv), 0.0), 380.0) * 3.0 + pow(max(dot(n, Hv), 0.0), 40.0) * 0.12;
          float tw = step(0.93, wh(cp + floor(uTime * 3.0 + wh(cp) * 9.0))) * smoothstep(0.6, 0.85, r2) * 0.5;
          col += uGlint * (spec + tw * pow(max(dot(n, Hv), 0.0), 8.0));
          // rings of the rain
          vec2 rc = floor(vW.xz / 2.2); float rt = fract(uTime * 1.4 + wh(rc)); vec2 ro = (rc + 0.5 + (vec2(wh(rc + 3.0), wh(rc + 5.0)) - 0.5) * 0.6) * 2.2;
          float ring = uRainW * (1.0 - rt) * smoothstep(0.22, 0.0, abs(length(vW.xz - ro) - rt * 1.1));
          col += (uSky * 0.6 + 0.04) * ring;
          // lamps on the quays
          vec3 lm = texture2D(uLight, vW.xz / 380.0 + 0.5).rgb * uLampPow;
          col += lm * (0.18 + k * 0.6);
          a = clamp(a + length(lm) * 0.05, 0.0, 1.0);
          col += uSky * uFlash * 0.5;
          // foam is white by day, blue fire on a glowing night
          vec3 fc = mix(vec3(0.95, 0.99, 1.0) * (uSky * 0.55 + uGlint * 0.35 + 0.08), uGlowC * 2.2, uGlow);
          col = mix(col, fc, foam * 0.85);
          a = mix(a, 0.92, foam * 0.85);
          // the blue tears: sparks in the shallows even without foam
          float spark = uGlow * smoothstep(uGlowR, 0.5, dep) * step(0.93, wh(floor(cp * 1.5) + floor(uTime * 1.5 + wh(floor(cp * 1.5)) * 5.0))) * (0.4 + abs(sim) * 3.0);
          col += uGlowC * spark * 1.6;
          a = max(a, spark * 0.5);
          // a skin of ice in the bays on the coldest days
          float ice = smoothstep(0.55, 1.0, uSnow) * smoothstep(3.0, 0.8, dep) * step(0.35, wn(cp * 0.45));
          col = mix(col, vec3(0.8, 0.9, 0.97) * (uSky * 0.6 + 0.25), ice * 0.8);
          a = mix(a, 0.95, ice * 0.8);
          gl_FragColor = vec4(col, a);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, surf);
    this.mesh.name = 'sea';
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1); // never mirrored in itself
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);

    // ---------------------------------------------------------------- the four cut sides
    const wp = [], wi = [], wt = [];
    const side = (ax, az, nx, nz) => {
      for (let i = 0; i <= N; i++) {
        const x = ax + nz * i * 0 + (nx ? 0 : i) * (nz ? 1 : 0), z = az + (nz ? 0 : i);
        const X = nz ? LO + i : ax, Z = nz ? az : LO + i;
        const I = Math.min(N - 1, Math.max(0, Math.floor(X - LO - (nx > 0 ? 1 : 0)))), J = Math.min(N - 1, Math.max(0, Math.floor(Z - LO - (nz > 0 ? 1 : 0))));
        const bed = H[I + J * N];
        const b = wp.length / 3;
        wp.push(X, bed, Z, X, 0, Z);
        wt.push(0, 1);
        if (i < N) wi.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        void x, void z;
      }
    };
    side(HI, 0, 1, 0), side(LO, 0, -1, 0), side(0, HI, 0, 1), side(0, LO, 0, -1);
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
        attribute float aTop; varying vec3 vW; varying float vTop;
        void main(){
          vec3 p = position;
          if (aTop > 0.5) {
            float dep = uSea - bedAt(clamp(p.xz, vec2(-159.5), vec2(159.5)));
            p.y = max(uSea + swell(p.xz, uTime, max(dep, 0.0)).x, bedAt(clamp(p.xz, vec2(-159.5), vec2(159.5))));
          }
          vW = p; vTop = aTop;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `${HEAD}
        varying vec3 vW; varying float vTop;
        void main(){
          float d = uSea + 0.6 - vW.y;
          if (d < 0.0) discard;
          // a clear pane: a band of light at the water line, a faint sheen below it
          float top = smoothstep(1.4, 0.0, d);
          float sheen = 0.05 + 0.05 * sin(vW.y * 0.9 + (vW.x + vW.z) * 0.08 + uTime * 0.6);
          vec3 c = uSky * (top * 0.55 + sheen) * uWaterL + uShallow * uWaterL * 0.05;
          c += uGlowC * uGlow * top * 0.6;
          gl_FragColor = vec4(c, top * 0.45 + sheen * 0.6);
        }`,
    });
    this.walls = new THREE.Mesh(wg, wall);
    this.walls.name = 'sea sides';
    this.walls.frustumCulled = false;
    this.walls.layers.set(1);
    this.walls.renderOrder = 3;
    scene.add(this.walls);

    this.ball = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 240);
    this.fr = new THREE.Frustum();
    this.fm = new THREE.Matrix4();
  }

  /** swell height at a point, the same as the shader draws it */
  heightAt(x, z, t = G.uTime.value) {
    const I = Math.min(N - 1, Math.max(0, Math.floor(x - LO))), J = Math.min(N - 1, Math.max(0, Math.floor(z - LO)));
    const dep = G.uSea.value - H[I + J * N];
    return G.uSea.value + swellAt(x, z, t, this.u.uAmp.value, this.u.uChop.value, dep);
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
    const p = camera.position, dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    const t = (this.tgt || (this.tgt = new THREE.Vector3())).copy(p).add(dir);
    m.position.set(p.x, 2 * Y - p.y, p.z);
    m.up.set(0, -1, 0);
    m.lookAt(t.x, 2 * Y - t.y, t.z);
    m.near = camera.near;
    m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    this.u.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // oblique near plane: nothing below the surface may show
    const plane = (this.plane || (this.plane = new THREE.Plane())).set(new THREE.Vector3(0, 1, 0), -Y + 0.05).applyMatrix4(m.matrixWorldInverse);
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
