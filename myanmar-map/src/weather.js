// Weather over the whole country. A coarse field (64 x 128 cells) holds cloud, rain, snow and
// fog for every place; each cell eases towards its target, so weather fronts move and blend
// with no square edges. Modes: one weather for the country, per state/region, per city,
// seasons from the real month, and fantasy. Clouds, rain, snow, valley fog, lightning,
// rainbows and the national snow front all read the same field.
import * as THREE from 'three';
import { U, FIELD } from './shared.js';

export const TYPES = ['clear', 'cloudy', 'fog', 'drizzle', 'rain', 'storm', 'snow', 'blizzard', 'rainbow', 'cloudsea'];
// cloud, rain, snowfall, fog, thunder, rainbow, cloud sea
const V = {
  clear: [0.04, 0, 0, 0, 0, 0, 0],
  cloudy: [0.75, 0, 0, 0.05, 0, 0, 0],
  fog: [0.25, 0, 0, 0.9, 0, 0, 0],
  drizzle: [0.7, 0.35, 0, 0.15, 0, 0, 0],
  rain: [0.92, 0.9, 0, 0.2, 0, 0, 0],
  storm: [1, 1, 0, 0.15, 1, 0, 0],
  snow: [0.8, 0, 0.6, 0.15, 0, 0, 0],
  blizzard: [1, 0, 1, 0.45, 0, 0, 0],
  rainbow: [0.25, 0.05, 0, 0, 0, 1, 0],
  cloudsea: [0.08, 0, 0, 0, 0, 0, 1],
};
const NC = 7;
const FW = 64, FH = 128;

// seasons: by the real month, per state/region id (1..15)
function seasonOf(month, id) {
  const coast = [6, 14, 5, 8, 13, 3, 11].includes(id), north = [1, 10].includes(id), dry = [9, 12, 15].includes(id), hills = [7, 2, 4].includes(id);
  if (month >= 6 && month <= 9) return coast ? (id % 2 ? 'storm' : 'rain') : north ? 'rain' : dry ? 'drizzle' : 'cloudy';
  if (month === 5 || month === 10) return coast ? 'drizzle' : dry ? 'cloudy' : 'storm';
  if (month >= 11 || month <= 2) return north || hills ? (id === 1 ? 'snow' : 'fog') : 'clear';
  return dry ? 'clear' : hills ? 'cloudsea' : 'clear';
}

const CLOUD_VS = /* glsl */ `
attribute vec3 aBase; attribute vec2 aSize; attribute float aSeed;
varying vec2 vUv; varying float vA, vSeed; varying vec3 vCol;
uniform float uWind, uNight, uDark, uCamDist; uniform vec3 uSunCol, uAmbient, uCam; uniform vec2 uCityPts[16];
${FIELD}
void main(){
  vec3 b = aBase;
  b.x = uBox.x + mod(b.x - uBox.x + uTime * uWind * (0.6 + aSeed * 0.5), uBox.z - uBox.x);
  vec4 f = fieldAt(b);
  float cov = f.r * (0.55 + aSeed * 0.9);
  vA = smoothstep(0.18, 0.75, cov);
  float dc = distance(b, uCam);
  vA *= smoothstep(14.0, 70.0, dc) * mix(0.12, 1.0, smoothstep(220.0, 1000.0, uCamDist));
  // clouds part over the cities so the map stays readable
  float dm = 1e5;
  for (int i = 0; i < 16; i++) dm = min(dm, length(b.xz - uCityPts[i]));
  vA *= mix(0.08, 1.0, smoothstep(30.0, 95.0, dm));
  vSeed = aSeed;
  vUv = position.xy + 0.5;
  // billboard
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float s = aSize.x * (0.7 + cov * 0.6);
  vec3 p = b + right * position.x * s + up * position.y * s * 0.62;
  float storm = clamp(f.g * 1.1, 0.0, 1.0);
  vec3 lit = mix(vec3(1.0), vec3(0.42, 0.45, 0.5), storm);
  vCol = lit * (uSunCol * 0.55 * (1.0 - uNight) + uAmbient * 1.4 + 0.08);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const CLOUD_FS = /* glsl */ `
varying vec2 vUv; varying float vA, vSeed; varying vec3 vCol;
uniform float uFlash;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  if (vA < 0.01) discard;
  vec2 p = vUv - 0.5;
  float n = n2(vUv * 4.0 + vSeed * 17.0) * 0.6 + n2(vUv * 9.0 - vSeed * 5.0) * 0.4;
  float d = length(p * vec2(1.0, 1.25)) * 2.0 - n * 0.45;
  float a = smoothstep(0.75, 0.15, d) * vA * 0.82;
  if (a < 0.01) discard;
  vec3 c = vCol * (0.82 + 0.3 * (0.5 - p.y)) + uFlash * vec3(0.8, 0.85, 1.0);
  gl_FragColor = vec4(c, a);
}`;

const FALL_VS = /* glsl */ `
attribute vec3 aSeed; attribute vec2 aCorner;
uniform vec3 uCenter; uniform float uSize, uSnow, uSpeed, uThick;
varying float vA; varying vec2 vC;
${FIELD}
void main(){
  float H = 60.0;
  vec3 p = uCenter + (aSeed - 0.5) * vec3(uSize, 0.0, uSize);
  float fall = uTime * uSpeed * (0.8 + aSeed.y * 0.4);
  p.y = H - mod(aSeed.y * H + fall, H);
  if (uSnow > 0.5) { p.x += sin(uTime * 0.8 + aSeed.x * 40.0) * 0.6; p.z += cos(uTime * 0.7 + aSeed.z * 40.0) * 0.6; }
  vec4 f = fieldAt(p);
  float amt = uSnow > 0.5 ? field2At(p).r : f.g;
  vA = smoothstep(aSeed.x * 0.9, aSeed.x * 0.9 + 0.1, amt);
  vC = aCorner;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  float w = uThick, len = uSnow > 0.5 ? uThick : uThick * 9.0;
  vec3 q = p + right * aCorner.x * w + vec3(0.0, aCorner.y * len, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
}`;
const FALL_FS = /* glsl */ `
varying float vA; varying vec2 vC; uniform float uSnow, uNight;
void main(){
  if (vA < 0.01) discard;
  float a = uSnow > 0.5 ? smoothstep(0.5, 0.1, length(vC)) : (1.0 - abs(vC.x) * 2.0) * 0.5;
  vec3 c = uSnow > 0.5 ? vec3(1.0) : vec3(0.75, 0.82, 0.92);
  gl_FragColor = vec4(c * (1.0 - uNight * 0.55), a * vA * (uSnow > 0.5 ? 0.9 : 0.3));
}`;

export class Weather {
  constructor(scene, geo, cities, quality) {
    this.geo = geo;
    this.cities = cities;
    this.cur = new Float32Array(FW * FH * NC);
    this.tgt = new Float32Array(FW * FH * NC);
    this.cover = new Float32Array(FW * FH);
    this.wet = new Float32Array(FW * FH);
    this.data = new Uint8Array(FW * FH * 4);
    this.tex = new THREE.DataTexture(this.data, FW, FH, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    U.tField.value = this.tex;
    this.data2 = new Uint8Array(FW * FH * 4);
    this.tex2 = new THREE.DataTexture(this.data2, FW, FH, THREE.RGBAFormat);
    this.tex2.magFilter = this.tex2.minFilter = THREE.LinearFilter;
    this.tex2.needsUpdate = true;
    U.tField2.value = this.tex2;
    this.mode = 'city';
    this.national = 'clear';
    this.regionW = {};
    this.cityW = {};
    for (const c of geo.cities) this.cityW[c.id] = c.weather || 'clear';
    for (const r of geo.regions) this.regionW[r.id] = 'clear';
    this.snowFront = { on: false, z: -1200 };
    this.wind = 3;
    this.flash = 0;
    this.bolts = [];
    // which state/region each cell belongs to (sea cells take the nearest shore)
    this.cellRegion = new Uint8Array(FW * FH);
    this.cellPos = [];
    for (let j = 0; j < FH; j++)
      for (let i = 0; i < FW; i++) {
        const x = geo.x0 + ((i + 0.5) / FW) * (geo.x1 - geo.x0), z = geo.z0 + ((j + 0.5) / FH) * (geo.z1 - geo.z0);
        this.cellPos.push([x, z]);
        this.cellRegion[j * FW + i] = geo.regionAt(x, z);
      }
    for (let pass = 0; pass < 40; pass++) {
      let changed = false;
      const src = this.cellRegion.slice();
      for (let j = 0; j < FH; j++)
        for (let i = 0; i < FW; i++) {
          const k = j * FW + i;
          if (src[k]) continue;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= FW || jj >= FH) continue;
            if (src[jj * FW + ii]) {
              this.cellRegion[k] = src[jj * FW + ii];
              changed = true;
              break;
            }
          }
        }
      if (!changed) break;
    }
    this.buildClouds(scene, quality);
    this.buildFall(scene, quality);
    this.buildFog(scene);
    this.buildBow(scene);
    this.buildBolt(scene);
    this.retarget();
  }
  buildClouds(scene, quality) {
    const n = quality === 'low' ? 700 : 1500;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const base = [], size = [], seed = [];
    const geo = this.geo;
    for (let i = 0; i < n; i++) {
      const x = geo.x0 + Math.random() * (geo.x1 - geo.x0), z = geo.z0 + Math.random() * (geo.z1 - geo.z0);
      base.push(x, 46 + Math.random() * 26, z);
      const s = 26 + Math.random() * 40;
      size.push(s, s);
      seed.push(Math.random());
    }
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(new Float32Array(base), 3));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 2));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 1));
    g.instanceCount = n;
    const pts = Array.from({ length: 16 }, (_, i) => (this.cities[i] ? new THREE.Vector2(this.cities[i].pos.x, this.cities[i].pos.z) : new THREE.Vector2(1e5, 1e5)));
    this.cloudU = { uWind: { value: 2 }, uDark: { value: 0 }, uCityPts: { value: pts } };
    const m = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false,
      uniforms: { ...U, ...this.cloudU },
    });
    this.clouds = new THREE.Mesh(g, m);
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 8;
    scene.add(this.clouds);
  }
  buildFall(scene, quality) {
    const make = (n, snow) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
      g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const s = new Float32Array(n * 3);
      for (let i = 0; i < s.length; i++) s[i] = Math.random();
      g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 3));
      g.instanceCount = n;
      const u = { uCenter: { value: new THREE.Vector3() }, uSize: { value: 200 }, uSnow: { value: snow ? 1 : 0 }, uSpeed: { value: snow ? 5 : 38 }, uThick: { value: 0.3 } };
      const m = new THREE.ShaderMaterial({ vertexShader: FALL_VS, fragmentShader: FALL_FS, transparent: true, depthWrite: false, uniforms: { ...U, ...u } });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      mesh.userData.u = u;
      scene.add(mesh);
      return mesh;
    };
    const k = quality === 'low' ? 0.4 : quality === 'mid' ? 0.7 : 1;
    this.rainMesh = make(Math.round(26000 * k), false);
    this.snowMesh = make(Math.round(22000 * k), true);
  }
  buildFog(scene) {
    // valley fog and seas of cloud: stacked translucent sheets that the hills poke through
    const geo = this.geo;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...U, uLayer: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform float uNight, uCamDist; uniform vec3 uSunCol, uAmbient; uniform float uLayer;
        uniform sampler2D tMaskF; uniform vec2 uCityPts[16];
        ${FIELD}
        void main(){ vec4 f = fieldAt(vW); float n = fbm(vW.xz * 0.03 + uTime * 0.01 + uLayer * 3.1);
          float a = smoothstep(0.25, 0.75, f.a * (0.5 + n)) * 0.5 * mix(0.35, 1.0, smoothstep(150.0, 700.0, uCamDist));
          // seen from afar, fog lifts off the cities so their names and models stay readable
          float dm = 1e5;
          for (int i = 0; i < 16; i++) dm = min(dm, length(vW.xz - uCityPts[i]));
          a *= mix(1.0, mix(0.1, 1.0, smoothstep(25.0, 80.0, dm)), smoothstep(300.0, 900.0, uCamDist));
          if (a < 0.01) discard;
          vec3 c = (uSunCol * 0.6 * (1.0 - uNight) + uAmbient * 1.5 + 0.1);
          gl_FragColor = vec4(c, a); }`,
    });
    this.fog = [];
    for (let i = 0; i < 4; i++) {
      const mm = m.clone();
      mm.uniforms = { ...U, uLayer: { value: i }, uCityPts: { value: Array.from({ length: 16 }, (_, k) => (this.cities[k] ? new THREE.Vector2(this.cities[k].pos.x, this.cities[k].pos.z) : new THREE.Vector2(1e5, 1e5))) } };
      const p = new THREE.Mesh(new THREE.PlaneGeometry(geo.x1 - geo.x0, geo.z1 - geo.z0).rotateX(-Math.PI / 2), mm);
      p.position.set((geo.x0 + geo.x1) / 2, 2.5 + i * 3.2, (geo.z0 + geo.z1) / 2);
      p.renderOrder = 7;
      scene.add(p);
      this.fog.push(p);
    }
  }
  buildBow(scene) {
    const g = new THREE.TorusGeometry(70, 6, 8, 96, Math.PI);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; uniform float uA;
        vec3 spec(float x){ return clamp(vec3(abs(x * 6. - 3.) - 1., 2. - abs(x * 6. - 2.), 2. - abs(x * 6. - 4.)), 0., 1.); }
        void main(){ float r = (length(vP.xy) - 64.0) / 12.0; if (r < 0.0 || r > 1.0) discard;
          float edge = smoothstep(0.0, 0.15, r) * smoothstep(1.0, 0.85, r);
          float foot = smoothstep(0.0, 25.0, vP.y);
          gl_FragColor = vec4(spec(1.0 - r) * edge * foot * uA * 0.55, 1.0); }`,
    });
    this.bow = new THREE.Mesh(g, m);
    this.bow.visible = false;
    this.bow.renderOrder = 6;
    scene.add(this.bow);
  }
  buildBolt(scene) {
    this.bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#e8eeff' }));
    this.bolt.visible = false;
    this.bolt.renderOrder = 10;
    scene.add(this.bolt);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'fantasy') this.nationalSnow(true);
    this.retarget();
  }
  set(type, scope = null) {
    if (this.mode === 'national' || this.mode === 'season' || this.mode === 'fantasy') {
      this.mode = 'national';
      this.national = type;
    } else if (this.mode === 'region') {
      if (scope) this.regionW[scope] = type;
      else for (const k in this.regionW) this.regionW[k] = type;
    } else {
      if (scope) this.cityW[scope] = type;
      else {
        this.mode = 'national';
        this.national = type;
      }
    }
    this.retarget();
  }
  nationalSnow(on) {
    this.snowFront.on = on;
    if (on) this.snowFront.z = this.geo.z0 - 100;
    this.retarget();
  }
  restore() {
    this.nationalSnow(false);
    this.mode = 'city';
    for (const c of this.geo.cities) this.cityW[c.id] = c.weather || 'clear';
    this.national = 'clear';
    this.retarget();
  }
  retarget() {
    const t = this.tgt, month = new Date().getMonth() + 1;
    for (let k = 0; k < FW * FH; k++) {
      let vec;
      if (this.mode === 'national') vec = V[this.national];
      else if (this.mode === 'region') vec = V[this.regionW[this.cellRegion[k]] || 'clear'];
      else if (this.mode === 'season') vec = V[seasonOf(month, this.cellRegion[k])];
      else if (this.mode === 'fantasy') vec = this.cellRegion[k] % 3 === 0 ? V.cloudsea : V.snow;
      else {
        // per city: each city's weather spreads around it and fades into clear sky
        const [x, z] = this.cellPos[k];
        const acc = new Array(NC).fill(0);
        let wsum = 0;
        for (const c of this.cities) {
          const d = Math.hypot(c.pos.x - x, c.pos.z - z);
          const w = Math.exp(-(d * d) / (2 * 75 * 75));
          const cv = V[this.cityW[c.id]];
          for (let n = 0; n < NC; n++) acc[n] += cv[n] * w;
          wsum += w;
        }
        const clear = V.clear, k0 = Math.max(0, 1 - wsum);
        vec = acc.map((a, n) => (a + clear[n] * k0) / Math.max(1, wsum + k0));
      }
      for (let n = 0; n < NC; n++) t[k * NC + n] = vec[n];
    }
    // soften region edges: a few box blur passes
    if (this.mode === 'region' || this.mode === 'season' || this.mode === 'fantasy') {
      const tmp = new Float32Array(t.length);
      for (let pass = 0; pass < 3; pass++) {
        for (let j = 0; j < FH; j++)
          for (let i = 0; i < FW; i++)
            for (let n = 0; n < NC; n++) {
              let s = 0, c = 0;
              for (let dj = -1; dj <= 1; dj++)
                for (let di = -1; di <= 1; di++) {
                  const ii = i + di, jj = j + dj;
                  if (ii < 0 || jj < 0 || ii >= FW || jj >= FH) continue;
                  s += t[(jj * FW + ii) * NC + n];
                  c++;
                }
              tmp[(j * FW + i) * NC + n] = s / c;
            }
        t.set(tmp);
      }
    }
  }
  /** the weather at a world point: { type, v } */
  at(x, z) {
    const i = Math.max(0, Math.min(FW - 1, Math.floor(((x - this.geo.x0) / (this.geo.x1 - this.geo.x0)) * FW)));
    const j = Math.max(0, Math.min(FH - 1, Math.floor(((z - this.geo.z0) / (this.geo.z1 - this.geo.z0)) * FH)));
    const k = (j * FW + i) * NC, c = this.cur;
    const v = Array.from(c.slice(k, k + NC));
    let type = 'clear';
    if (v[2] > 0.7 || this.cover[j * FW + i] > 0.6 && v[2] > 0.3) type = v[2] > 0.85 ? 'blizzard' : 'snow';
    else if (v[4] > 0.4) type = 'storm';
    else if (v[1] > 0.6) type = 'rain';
    else if (v[1] > 0.15) type = 'drizzle';
    else if (v[5] > 0.4) type = 'rainbow';
    else if (v[6] > 0.4) type = 'cloudsea';
    else if (v[3] > 0.45) type = 'fog';
    else if (v[0] > 0.45) type = 'cloudy';
    return { type, v, cover: this.cover[j * FW + i] };
  }
  update(dt, t, camera, target, dist, night) {
    const c = this.cur, g = this.tgt, geo = this.geo;
    const ease = Math.min(1, dt * 0.35);
    // the national snow front sweeps from the north (−z) southwards
    if (this.snowFront.on) this.snowFront.z = Math.min(geo.z1 + 200, this.snowFront.z + dt * 55);
    U.uSnowFront.value = this.snowFront.z;
    U.uSnowAll.value += ((this.snowFront.on ? 1 : 0) - U.uSnowAll.value) * Math.min(1, dt * (this.snowFront.on ? 0.6 : 0.25));
    let flashCand = null;
    for (let k = 0; k < FW * FH; k++) {
      for (let n = 0; n < NC; n++) c[k * NC + n] += (g[k * NC + n] - c[k * NC + n]) * ease;
      let fall = c[k * NC + 2];
      if (this.snowFront.on) {
        const z = this.cellPos[k][1];
        const near = Math.max(0, 1 - Math.abs(z - this.snowFront.z) / 260);
        fall = Math.max(fall, z < this.snowFront.z ? 0.35 + near * 0.5 : 0);
      }
      this.cover[k] = Math.max(0, Math.min(1, this.cover[k] + (fall > 0.05 ? fall * dt * 0.07 : -dt * 0.012)));
      const rain = c[k * NC + 1];
      this.wet[k] = Math.max(0, Math.min(1, this.wet[k] + (rain > 0.1 ? rain * dt * 0.2 : -dt * 0.015)));
      const d = this.data, o = k * 4;
      d[o] = Math.min(255, (c[k * NC] + (this.snowFront.on ? 0.3 : 0)) * 255);
      d[o + 1] = Math.min(255, rain * 255);
      this.data2[o] = Math.min(255, fall * 255);
      this.data2[o + 1] = this.wet[k] * 255;
      d[o + 2] = this.cover[k] * 255;
      d[o + 3] = Math.max(c[k * NC + 3], c[k * NC + 6]) * 255;
      this.fallBuf = this.fallBuf || new Float32Array(FW * FH);
      this.fallBuf[k] = fall;
      if (c[k * NC + 4] > 0.5 && Math.random() < dt * 0.006) flashCand = k;
    }
    this.tex.needsUpdate = true;
    this.tex2.needsUpdate = true;
    // particles follow the camera; the box grows with the view so density stays even on screen
    const size = THREE.MathUtils.clamp(dist * 0.55, 40, 520);
    for (const m of [this.rainMesh, this.snowMesh]) {
      const u = m.userData.u;
      u.uCenter.value.set(target.x, 0, target.z);
      u.uSize.value = size;
      u.uThick.value = THREE.MathUtils.clamp(dist * (m === this.snowMesh ? 0.0011 : 0.0005), 0.03, 0.8);
    }
    const here = this.at(target.x, target.z);
    const anySnow = this.snowFront.on || this.fallBuf.some((f) => f > 0.05);
    this.snowMesh.visible = anySnow;
    this.snowMesh.material.uniforms.uSnow.value = 1;
    this.rainMesh.visible = true;
    this.cloudU.uWind.value = this.wind;
    // lightning
    this.flash = Math.max(0, this.flash - dt * 4);
    if (flashCand !== null) {
      const [x, z] = this.cellPos[flashCand];
      this.strike(x + (Math.random() - 0.5) * 12, z + (Math.random() - 0.5) * 12);
    }
    U.uFlash.value = this.flash > 0.5 ? this.flash : this.flash * 0.3;
    this.bolt.visible = this.flash > 0.55;
    // rainbow: the strongest rainbow cell near the view, by day, set facing the camera
    let best = -1, bv = 0.35;
    for (let k = 0; k < FW * FH; k++) {
      const b = c[k * NC + 5];
      if (b < bv) continue;
      const [x, z] = this.cellPos[k];
      if (Math.hypot(x - target.x, z - target.z) > Math.max(300, dist)) continue;
      bv = b;
      best = k;
    }
    const bm = this.bow;
    const want = best >= 0 && night < 0.5 ? bv : 0;
    bm.material.uniforms.uA.value += (want - bm.material.uniforms.uA.value) * Math.min(1, dt);
    bm.visible = bm.material.uniforms.uA.value > 0.01;
    if (best >= 0) {
      const [x, z] = this.cellPos[best];
      bm.position.set(x, 0, z);
      bm.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    }
    U.uWet.value = 0;
    return here;
  }
  strike(x, z) {
    this.flash = 1;
    const pts = [];
    let px = x, pz = z;
    const top = 55, ground = this.geo.surfaceAt(x, z);
    for (let i = 0; i <= 14; i++) {
      const y = top - ((top - ground) * i) / 14;
      pts.push(new THREE.Vector3(px, y, pz));
      px += (Math.random() - 0.5) * 3;
      pz += (Math.random() - 0.5) * 3;
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    this.onStrike?.(x, z);
  }
}
