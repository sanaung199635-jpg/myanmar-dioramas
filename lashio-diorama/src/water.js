// Water from the hilltop to the edge of the slab:
//  - the lake and lower river: a small GPU wave simulation (clicks, rain and the falls send out
//    rings), a mirrored render of the scene, and a surface shader that runs with the current,
//  - the mountain stream on its three ledges and the falls between them: sheets of running
//    water whose streaks speed up and widen with the rain and freeze from the sides in winter,
//  - shallow water on the rice terraces.
import * as THREE from 'three';
import { G, WAVE, WC } from './voxel.js';
import { WATER, LEVEL, FALLS, RIVER, RIVER_W, PADDY, N, LO, WET, BANK, streamX, terrainY, lineDist, smooth } from './terrain.js';

/** per cell: wet, distance to the bank, direction of the current */
function maskTexture() {
  const a = new Uint8Array(N * N * 4);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const n = i + k * N;
    if (WET[n] !== 1) continue;
    const x = i + LO + 0.5, z = k + LO + 0.5, [d, t] = lineDist(x, z, RIVER), s = Math.min(RIVER.length - 2, Math.floor(t));
    const p = RIVER[s], q = RIVER[s + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    // the lake drifts from the foot of the falls to the mouth of the river
    const run = smooth(RIVER_W + 7, RIVER_W - 1, d) * smooth(14, 30, z), lx = (92 - x) * 0.02, lz = 0.3 + 0.5 * Math.exp(-(((x - 92) / 10) ** 2));
    const fx = lx * (1 - run) + ((q[0] - p[0]) / L) * run, fz = lz * (1 - run) + ((q[1] - p[1]) / L) * run;
    a.set([255, Math.min(255, BANK[n] * 16), 128 + fx * 100, 128 + fz * 100], n * 4);
  }
  const t = new THREE.DataTexture(a, N, N);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const RES = 512, DROPS = 14;

export class Water {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    const mask = { value: maskTexture() };
    // ---------------------------------------------------------------- wave simulation
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.b = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.queue = [];
    this.simU = {
      uMask: mask, tH: { value: null }, uRain: { value: 0 }, uSeed: { value: 0 }, uIce: { value: 0 },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.simU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform sampler2D tH, uMask; uniform float uRain, uSeed, uIce; uniform vec4 uDrop[${DROPS}];
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec2 w = (vU - 0.5) * ${WAVE.toFixed(1)} + vec2(${WC.map((v) => v.toFixed(1))}), px = vec2(${(1 / RES).toFixed(8)}, 0.0);
          vec2 mk = texture2D(uMask, (w + 160.0) / 320.0).rg;
          if (mk.r < 0.5) { gl_FragColor = vec4(0.0); return; }
          vec2 c = texture2D(tH, vU).rg;
          float e = texture2D(tH, vU + px.xy).r, f = texture2D(tH, vU - px.xy).r, n = texture2D(tH, vU + px.yx).r, s = texture2D(tH, vU - px.yx).r;
          float lap = e + f + n + s - 4.0 * c.r;
          float v = (c.r - c.g) * 0.985;
          float H = (c.r + v + lap * 0.075) * 0.9965;
          for (int i = 0; i < ${DROPS}; i++) {
            float d = length(w - uDrop[i].xy) / uDrop[i].z;
            H -= uDrop[i].w * exp(-d * d * 3.0);
          }
          if (uRain > 0.01) {
            vec2 g = floor(vU * 150.0);
            if (h(g) < uRain * 0.0016) H -= 0.16 * exp(-dot(fract(vU * 150.0) - 0.5, fract(vU * 150.0) - 0.5) * 16.0);
          }
          H *= 1.0 - uIce * smoothstep(5.0, 0.0, mk.g * 16.0) * 0.4;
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

    // ---------------------------------------------------------------- surface
    this.u = {
      uSky: { value: new THREE.Color() }, uGlint: { value: new THREE.Color() }, uDeep: { value: new THREE.Color('#07665f') }, uMid: { value: new THREE.Color('#12a283') }, uShoal: { value: new THREE.Color('#58c99b') },
      uLit: { value: 1 }, tRefl: { value: this.rt.texture }, uMirror: { value: new THREE.Matrix4() }, uHas: { value: 1 }, uMistW: { value: 0 }, uSunV: { value: new THREE.Vector3() },
    };
    const pos = [], idx = [], pond = [];
    const rect = (x0, z0, x1, z1, y, p) => {
      const n = pos.length / 3;
      pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0), pond.push(p, p, p, p);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) if (WET[i + k * N] === 1) {
      let e = i;
      while (e < N && WET[e + k * N] === 1) e++;
      // one cell of overlap under the banks hides the seam
      rect(i + LO - 0.6, k + LO, Math.min(N, e) + LO + (e < N ? 0.6 : 0), k + LO + 1, WATER, 0);
      i = e;
    }
    for (let z = PADDY.z0; z <= PADDY.z1; z++) for (let x = PADDY.x0; x < PADDY.x1; x += 15) {
      const gz = (PADDY.z1 - z - 0.5) % 9;
      if (gz > 1.2 && gz < 8 && z < PADDY.z1) rect(x + 1, z, Math.min(PADDY.x1, x + 15), z + 1, terrainY(x + 6, z + 0.5) + 0.16, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aPond', new THREE.Float32BufferAttribute(pond, 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#2f9a86', roughness: 0.1, metalness: 0.0, transparent: true });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow, uWet: G.uWet, uWind: G.uWind, uLight: G.uLight, uLampPow: G.uLampPow, uWave: G.uWave, uFlash: G.uFlash, uMask: mask }, this.u);
      sh.vertexShader = 'attribute float aPond; varying vec3 vWPos; varying vec4 vMir; varying float vPond; uniform mat4 uMirror;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPond = aPond; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vMir = uMirror * vec4(vWPos, 1.0);');
      sh.fragmentShader = /* glsl */ `
        varying vec3 vWPos; varying vec4 vMir; varying float vPond;
        uniform float uTime, uSnow, uWet, uLampPow, uLit, uHas, uMistW, uFlash; uniform vec2 uWind; uniform vec3 uSky, uGlint, uDeep, uMid, uShoal, uSunV;
        uniform sampler2D uWave, tRefl, uLight, uMask;
        vec2 gFlow; float gPh;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
        float swellAt(vec2 p){
          float g = 0.55 + length(uWind) * 0.55;
          return (wn(p * 0.16 + uWind * uTime * 0.12) * 0.55 + wn(p * 0.42 - uWind.yx * uTime * 0.2 + 4.0) * 0.28 + wn(p * 1.05 + vec2(uTime * 0.5, -uTime * 0.36)) * 0.15) * g;
        }
        // two copies of the ripples slide with the current and take turns, so they never shear apart
        float swell(vec2 p){
          float a = fract(uTime * 0.22), b = fract(uTime * 0.22 + 0.5);
          return mix(swellAt(p - gFlow * a * 9.0), swellAt(p - gFlow * b * 9.0 + 17.0), abs(a * 2.0 - 1.0));
        }
        vec3 gWater;\n` +
        sh.fragmentShader
          .replace('#include <color_fragment>', /* glsl */ `
            // everything is sampled on a half-voxel lattice, so ripples stay pixel art
            vec2 cp = (floor(vWPos.xz * 2.0) + 0.5) / 2.0;
            vec4 mk = texture2D(uMask, (cp + 160.0) / 320.0);
            gFlow = (mk.ba * 2.55 - 1.28) * (1.0 - vPond) * (1.0 + uWet * 0.6);
            float bank = mix(mk.g * 16.0, 1.2, vPond), run = length(gFlow);
            vec2 wu = (cp - vec2(${WC.map((v) => v.toFixed(1))})) / ${WAVE.toFixed(1)} + 0.5;
            float px = ${(1 / RES).toFixed(8)}, moat = 1.0 - vPond;
            float wv = texture2D(uWave, wu).r * moat;
            vec2 grad = vec2(texture2D(uWave, wu + vec2(px, 0.0)).r - texture2D(uWave, wu - vec2(px, 0.0)).r, texture2D(uWave, wu + vec2(0.0, px)).r - texture2D(uWave, wu - vec2(0.0, px)).r) * moat * 1.5;
            float s0 = swell(cp);
            grad += (vec2(swell(cp + vec2(0.6, 0.0)), swell(cp + vec2(0.0, 0.6))) - s0) * 0.5;
            // thin ice grows in from the banks while the middle keeps flowing
            float iceN = wn(cp * 0.45) * 0.6 + wh(floor(cp * 2.0)) * 0.4;
            // streaks of foam where the river hurries over its stones
            float foam = smoothstep(0.62, 0.8, s0 * 0.8 + wn(vec2(dot(cp, vec2(0.9, -0.3)), dot(cp, vec2(0.3, 0.9)) * 0.3 - uTime * 1.6)) * 0.45) * smoothstep(0.5, 0.95, run);
            foam = max(foam, smoothstep(17.0, 2.0, length((cp - vec2(92.0, -18.0)) * vec2(0.9, 1.0))) * step(0.48, wn(cp * 1.1 - vec2(0.0, uTime * 2.6))));
            foam *= 1.0 - vPond;
            float ice = smoothstep(0.45, 0.9, uSnow) * step(bank + iceN * 3.0, mix(-1.0, 5.4, uSnow)) * moat;
            grad *= 1.0 - ice * 0.9;
            vec3 wN = normalize(vec3(-grad.x, 1.0, -grad.y));
            // depth: jade shoals, teal channel
            float dep = smoothstep(0.5, 12.5, bank + (s0 - 0.4) * 2.4);
            vec3 body = mix(uShoal, uMid, smoothstep(0.0, 0.42, dep));
            body = mix(body, uDeep, smoothstep(0.35, 1.0, dep));
            body *= 0.86 + s0 * 0.42 + wv * 0.9;
            vec3 V = normalize(cameraPosition - vWPos);
            float fres = 0.12 + 0.88 * pow(1.0 - max(dot(wN, V), 0.0), 3.6);
            vec2 uvm = vMir.xy / vMir.w + grad * 0.075;
            vec4 rf = texture2D(tRefl, clamp(uvm, 0.002, 0.998)) * uHas * (1.0 - vPond);
            vec3 sky = uSky * (0.75 + s0 * 0.5);
            vec3 refl = mix(sky, min(rf.rgb, vec3(8.0)), rf.a);
            refl = mix(refl, refl * vec3(0.5, 1.05, 0.92), 0.65); // seen through jade
            float k = clamp(fres + 0.14, 0.0, 0.88) * (1.0 - ice * 0.75) * (1.0 - uWet * 0.25);
            gWater = refl * k;
            gWater += body * dot(uSky, vec3(0.333)) * 0.42; // its own colour, whatever the light
            // sparkle where the sun or the moon looks back
            vec3 Hv = normalize(V + uSunV);
            float spec = pow(max(dot(wN, Hv), 0.0), 220.0), tw = step(0.82, wh(cp + floor(uTime * 2.4 + wh(cp) * 7.0)));
            gWater += uGlint * (spec * 2.2 + tw * smoothstep(0.52, 0.75, s0) * 0.5) * (1.0 - ice);
            gWater += uGlint * smoothstep(0.05, 0.4, abs(wv)) * 0.16 + uSky * max(wv, 0.0) * 0.5;
            // lamps on the bank warm the surface
            vec3 lm = texture2D(uLight, vWPos.xz / 380.0 + 0.5).rgb;
            gWater += (body * 0.5 + 0.06) * lm * uLampPow * 0.35;
            // rings left by rain, drawn on top of the simulated ones
            vec2 rc = floor(vWPos.xz / 2.2); float rt = fract(uTime * 1.4 + wh(rc)); vec2 ro = (rc + 0.5 + (vec2(wh(rc + 3.0), wh(rc + 5.0)) - 0.5) * 0.6) * 2.2;
            gWater += (uSky * 0.55 + 0.03) * uMistW * (1.0 - rt) * smoothstep(0.2, 0.0, abs(length(vWPos.xz - ro) - rt * 1.1));
            gWater += uSky * uFlash * 0.6;
            gWater = mix(gWater, (uSky * 1.1 + uGlint * 0.18) * 0.62, foam * 0.75);
            vec3 iceC = mix(vec3(0.62, 0.78, 0.86), vec3(0.88, 0.95, 1.0), iceN);
            // the lip of foam where water meets stone
            float lip = smoothstep(0.75, 0.1, bank) * step(0.35, wn(cp * 1.3 + uTime * 0.25)) * moat;
            body = mix(body, vec3(0.75, 0.88, 0.82), lip * 0.4);
            diffuseColor.rgb = mix(body * (1.0 - k * 0.55), iceC, ice * 0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.97, 0.97), foam * 0.7);
            diffuseColor.a = mix(mix(mix(0.5, 0.88, dep), 0.95, foam), 0.94, ice) * mix(1.0, 0.75, vPond);`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.16, 0.5, ice);')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gWater;');
    };
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'lake';
    this.mesh.layers.set(1); // never mirrored in itself
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.buildFalls(scene);
    this.ball = new THREE.Sphere(new THREE.Vector3(94, WATER, 60), 112);
    this.fr = new THREE.Frustum();
    this.fm = new THREE.Matrix4();
  }

  // ---------------------------------------------------------------- mountain stream and falls
  buildFalls(scene) {
    const pos = [], co = [], idx = [];
    // co: across, along (grows downstream), half width, kind (0 ledge, 1 fall)
    const quad = (v) => {
      const n = pos.length / 3;
      for (const [x, y, z, a, l, w, k] of v) pos.push(x, y, z), co.push(a, l, w, k);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const w = WET[i + k * N];
      if (w < 2) continue;
      const x = i + LO, z = k + LO, y = LEVEL[w - 2] - 0.2, sx = streamX(z + 0.5), b = BANK[i + k * N];
      const p = (X, Z) => [X, y, Z, X - sx, Z, b + Math.abs(x + 0.5 - sx), 0];
      const land = (q) => WET[q] !== w, g = 0.5;
      const x0 = land(i - 1 + k * N) ? x - g : x, x1 = land(i + 1 + k * N) ? x + 1 + g : x + 1;
      quad([p(x0, z + 1), p(x1, z + 1), p(x1, z), p(x0, z)]);
    }
    const sheet = (f, n0, reach) => {
      const H = f.y0 - f.y1, rows = Math.round(H / 0.8), cols = Math.round(f.w * 2);
      const at = (c, r) => {
        const t = r / rows, u = c / cols - 0.5, bulge = Math.sqrt(t) * reach * (1 - u * u * 1.6);
        return [f.x + u * 2 * f.w, f.y0 - 0.2 - t * H, f.z - 0.2 + bulge + 0.5 * Math.sin(c * 1.9) * t, u * 2 * f.w, n0 + t * H, f.w, 1];
      };
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) quad([at(c, r + 1), at(c + 1, r + 1), at(c + 1, r), at(c, r)]);
    };
    FALLS.forEach((f, i) => sheet(f, i * 100, 3.2));
    // the river leaves the slab and is lost in the air
    let a = 99, b = -99;
    for (let i = 0; i < N; i++) if (WET[i + (N - 1) * N] === 1) (a = Math.min(a, i + LO)), (b = Math.max(b, i + LO + 1));
    this.out = { x: (a + b) / 2, w: (b - a) / 2, z: LO + N, y0: WATER, y1: -26 };
    sheet(this.out, 400, 2.4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aCo', new THREE.Float32BufferAttribute(co, 4));
    g.setIndex(idx);
    this.fallU = { uTime: G.uTime, uSnow: G.uSnow, uLight: G.uLight, uLampPow: G.uLampPow, uFlash: G.uFlash, uFlow: { value: 0 }, uT: { value: 0 }, uAmb: { value: new THREE.Color() }, uSun: { value: new THREE.Color() } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.fallU, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: `attribute vec4 aCo; varying vec4 vC; varying vec3 vW; void main(){ vC = aCo; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec4 vC; varying vec3 vW; uniform float uTime, uSnow, uFlow, uT, uLampPow, uFlash; uniform vec3 uAmb, uSun; uniform sampler2D uLight;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 c = floor(vC.xy * 2.0) / 2.0; // a lattice of half-voxel cells
          float fall = vC.w, sp = mix(0.42, 1.0, fall), W = vC.z;
          float run = c.y - uT * sp;
          float a = n(vec2(c.x * 0.75, run * mix(0.34, 0.11, fall))), b = n(vec2(c.x * 1.9 + 7.0, run * mix(0.7, 0.27, fall)));
          float cell = h(floor(vec2(c.x * 2.0, run * 1.2)));
          float edge = W * mix(0.8, 1.0, fall * uFlow + (1.0 - fall)) - abs(c.x); // distance to the rim of the sheet
          // from the sides the fall freezes; the middle keeps running
          float ice = smoothstep(0.35, 0.9, uSnow) * smoothstep(0.0, 0.8, W * 0.42 * uSnow + (n(c * 0.5) - 0.5) * 3.0 - edge);
          float fr = n(vec2(c.x * 1.4, c.y * 0.22));
          a = mix(a, fr, ice); b = mix(b, n(c * vec2(2.0, 0.5)), ice);
          float white = smoothstep(0.34, 0.74, a * 0.62 + b * 0.38 + fall * 0.1 + uFlow * 0.05);
          white = max(white, (1.0 - fall) * step(0.55, b) * smoothstep(3.4, 0.6, edge));
          vec3 col = mix(vec3(0.07, 0.44, 0.4), vec3(0.30, 0.74, 0.68), b);
          col = mix(col, vec3(0.86, 0.97, 0.97), white * mix(0.55, 0.95, fall));
          col = mix(col, mix(vec3(0.62, 0.82, 0.92), vec3(0.95, 0.99, 1.0), fr), ice);
          col *= 0.9 + cell * 0.18;
          vec3 lm = texture2D(uLight, vW.xz / 380.0 + 0.5).rgb * uLampPow;
          vec3 o = col * (uAmb + uSun * (0.45 + 0.4 * white) + uFlash) + col * lm * 0.35;
          o += uSun * step(0.93, cell) * white * 0.5 * (1.0 - ice);
          float al = mix(0.74, 0.8 + white * 0.2, fall);
          al *= mix(1.0, step((n(vec2(c.x * 3.0, run * 0.16)) - 0.2) * 2.2, edge + 0.6), fall * (1.0 - ice));
          al = mix(al, 0.95, ice);
          if (vW.z > 159.0) al *= smoothstep(-25.0, 2.0, vW.y + (a - 0.5) * 12.0);
          if (al < 0.02) discard;
          gl_FragColor = vec4(o, al);
        }`,
    }));
    m.name = 'waterfall';
    m.renderOrder = 1;
    scene.add(m);
    this.falls = m;
  }

  /** a ring: world x, z, size, strength (positive pushes the surface down) */
  drop(x, z, size = 1.2, k = 0.5) {
    if (this.queue.length < 90) this.queue.push([x, z, size, k]);
  }
  resize(w, h) {
    const s = this.scale;
    this.rt.setSize(Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s)));
  }

  simulate(dt, rain, ice) {
    const r = this.renderer;
    this.acc = Math.min(this.acc + dt, 0.05);
    const u = this.simU, fu = this.fallU;
    fu.uFlow.value += (Math.min(1, rain * 1.15) - fu.uFlow.value) * Math.min(1, dt * 0.25); // the stream swells slowly
    fu.uT.value = (fu.uT.value + dt * (17 + fu.uFlow.value * 9)) % 10000;
    // the last fall stirs the lake
    if (Math.random() < dt * (16 + fu.uFlow.value * 18)) this.drop(92 + (Math.random() - 0.5) * 15, -17.5 + Math.random() * 3, 1 + Math.random(), 0.2 + fu.uFlow.value * 0.16);
    u.uRain.value = rain;
    u.uIce.value = ice;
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

  /** draws the world upside down below the water line */
  reflect(camera) {
    this.u.uHas.value = this.every ? 1 : 0;
    if (!this.every || this.frame++ % this.every) return;
    const m = this.mirror, r = this.renderer;
    // no lake in the picture, no mirror needed
    camera.updateMatrixWorld();
    this.fr.setFromProjectionMatrix(this.fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!this.fr.intersectsSphere(this.ball)) return;
    const p = camera.position, dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    const t = (this.tgt || (this.tgt = new THREE.Vector3())).copy(p).add(dir);
    m.position.set(p.x, 2 * WATER - p.y, p.z);
    m.up.set(0, -1, 0).applyAxisAngle(dir, 0);
    m.up.set(0, -1, 0);
    m.lookAt(t.x, 2 * WATER - t.y, t.z);
    m.near = camera.near;
    m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    // the matrix that carries a surface point to its place in the mirrored picture
    this.u.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // oblique near plane: nothing below the surface may show
    const plane = (this.plane || (this.plane = new THREE.Plane())).set(new THREE.Vector3(0, 1, 0), -WATER + 0.02).applyMatrix4(m.matrixWorldInverse);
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
