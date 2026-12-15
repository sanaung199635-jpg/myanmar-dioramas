// GPU-animated atmosphere. Every particle is a real 3D box: snowflakes, rain, splashes, drips from
// the leaves, fireflies along the streams and the paddy, butterflies, dragonflies, falling leaves,
// drifting pollen, the smoke from the kitchen fires of the village, the spray at the foot of the
// waterfalls and the mist over the rivers. Also the voxel clouds, the sea of cloud that fills the
// valleys below the snow range, the rainbow over the confluence, icicles, and footprints in the snow.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, rng } from './voxel.js';
import { instanced } from './build.js';
import { groundY, terrainY, slopeAt, kindAt, K, LO, HI, SEA } from './terrain.js';
import { STREAMS, FALLS, CONFLUENCE, RIVERS, FIELDS, PEAK } from './layout.js';
const MID = 0;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const COMMON = {
  uTime: G.uTime,
  uGround: G.uGround,
  uRoof: G.uRoof,
  uPx: { value: 0.3 }, // world units per screen pixel around the point of interest
  uTint: { value: new THREE.Color(1, 1, 1) }, // ambient colour so particles follow the light
  uFall: { value: 0 },
  uDrift: { value: new THREE.Vector2() },
  uWind: G.uWind,
};
const HEAD = /* glsl */ `
attribute vec4 aR;
uniform float uTime, uFall, uPx;
uniform vec2 uDrift, uWind;
uniform vec3 uTint;
uniform sampler2D uGround, uRoof;
varying vec4 vC;
float gnd(vec2 p){ vec2 q = (p + 160.0) / 320.0; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return -60.0; return textureLod(uGround, q, 0.0).r * 255.0 - 64.0; }
/** highest thing the sky can see at p: ground or roof */
float top(vec2 p){ float g = gnd(p); return g < -50.0 ? g : max(g, textureLod(uRoof, (p + 160.0) / 320.0, 0.0).r); }
float h1(float n){ return fract(sin(n) * 43758.5453); }
mat3 rotY(float a){ float s = sin(a), c = cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float s = sin(a), c = cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
`;
function typeOf(v) {
  const x = Array.isArray(v) ? v[0] : v;
  if (x === null || x?.isTexture) return 'sampler2D';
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
  mesh.layers.set(1); // not mirrored in the moat
  scene.add(mesh);
  return { mesh, u: uniforms, geo: g };
}

export const MAX_SNOW = 18000;
export const MAX_RAIN = 5200;
export const MAX_FLIES = 800;
const MAX_LEAF = 420;

export class Fx {
  constructor(scene, { trees, flowers, eaves = [], chimneys = [] }) {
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
      s = vec3(mix(0.34, 1.15, k * k)) * uSize * smoothstep(9.0, 34.0, distance(c, cameraPosition));
      if (k > 0.8) s *= vec3(1.0, 0.45, 1.0);
      if (y < top(c.xz)) s = vec3(0.0);
      R = rotY(uTime * (k - 0.5) * 3.0 + aR.x * 6.0) * rotX(uTime * (aR.w - 0.3) * 2.0 + aR.z * 6.0);
      vec3 lm = textureLod(uLight, c.xz / 380.0 + 0.5, 0.0).rgb * smoothstep(20.0, 3.0, y - gnd(c.xz)) * uLampPow;
      col = vec4(uTint * 1.15 + lm * 1.1, mix(0.5, 0.98, fract(aR.w * 31.0)) * smoothstep(190.0, 165.0, y) * smoothstep(-40.0, -15.0, y));`, { uniforms: { uLight: G.uLight, uLampPow: G.uLampPow, uSize: { value: 1 } }, seed: 5 });
    this.rain = boxes(scene, MAX_RAIN, /* glsl */ `
      float sp = mix(120.0, 165.0, aR.w);
      float y = 180.0 - mod(aR.y * 220.0 + uFall * sp, 220.0);
      vec2 w = uWind * 0.11;
      c = vec3(mod(aR.x * 400.0 + uDrift.x * 2.0 - y * w.x, 400.0) - 200.0, y, mod(aR.z * 400.0 + uDrift.y * 2.0 - y * w.y, 400.0) - 200.0);
      s = vec3(0.13, mix(3.5, 7.0, aR.w), 0.13);
      if (y < top(c.xz)) s = vec3(0.0);
      R = mat3(1.0, 0.0, 0.0, -w.x, 1.0, -w.y, 0.0, 0.0, 1.0);
      col = vec4(uTint * vec3(0.72, 0.85, 1.0), 0.42);`, { seed: 6 });
    this.splash = boxes(scene, 2200, /* glsl */ `
      float t = uTime * 2.4 + aR.w * 9.0, f = fract(t), n = floor(t);
      vec2 p = vec2(h1(aR.x * 91.0 + n), h1(aR.y * 57.0 + n * 1.7)) * 318.0 - 159.0;
      c = vec3(p.x, top(p) + 0.1 + f * (1.0 - f) * 2.6, p.y);
      s = vec3(0.28 + f * 0.9, 0.2 * (1.0 - f), 0.28 + f * 0.9);
      R = rotY(aR.z * 6.0);
      col = vec4(uTint * vec3(0.85, 0.95, 1.05), (1.0 - f) * 0.5);`, { seed: 7 });

    const V4 = THREE.Vector4;
    // fireflies: each has its own path, rhythm, brightness and height. They rise from the forest
    // floor, the grass and the banks, and a click sends the nearest ones flying.
    const r = rng(99), homes = [], low = trees.filter((t) => t.y < 24 && t.y > SEA + 1);
    // most of them over the streams and the paddy, the rest in the low forest
    const wet = this.shoreHomes(r);
    while (homes.length < 60) {
      const k = homes.length % 3;
      if (k < 2) homes.push(new THREE.Vector3().copy(wet[Math.floor(r() * wet.length)]).add(new THREE.Vector3(0, 1, 0)));
      else {
        const t = low[Math.floor(r() * low.length)] || { x: 0, y: 2, z: 0 };
        homes.push(new THREE.Vector3(t.x, t.y + 1.5, t.z));
      }
    }
    this.flies = boxes(scene, MAX_FLIES, /* glsl */ `
      vec3 o = uHome[int(aR.x * 59.99)];
      float t = uTime * (0.16 + aR.w * 0.26) + aR.y * 40.0, hi = fract(aR.z * 17.3);
      c = o + vec3(sin(t) * 6.5 + sin(t * 2.3 + aR.z * 8.0) * 2.4, 1.2 + (sin(t * 0.7 + aR.z * 9.0) * 0.5 + 0.5) * (2.0 + hi * hi * 13.0) * uRise, cos(t * 0.9 + aR.w * 5.0) * 6.5 + cos(t * 2.9) * 2.0);
      c.xz += (aR.yz - 0.5) * 9.0;
      vec3 d = c - uScat.xyz; float q = uTime - uScat.w;
      c += normalize(d + 0.01) * smoothstep(22.0, 3.0, length(d)) * (1.0 - exp(-q * 5.0)) * exp(-q * 0.3) * 13.0;
      c.y = max(c.y, gnd(c.xz) + 0.7);
      float b = pow(max(0.0, sin(uTime * (0.8 + aR.z * 1.5) + aR.w * 40.0)), 2.5) * (0.5 + hi * 0.8);
      s = vec3(max(0.24, uPx * 1.5)) * (0.75 + b * 0.5);
      col = vec4(mix(vec3(2.6, 1.75, 0.42), vec3(1.35, 2.7, 0.62), step(0.5, aR.y)) * (0.4 + b * 1.5), b * uOn);`, { uniforms: { uHome: { value: homes }, uOn: { value: 0 }, uRise: { value: 0.6 }, uScat: { value: new V4(0, -999, 0, -99) } }, seed: 9 });
    this.flies.mesh.layers.enable(0); // the sea mirrors them

    // mist over the water: soft wisps that drift down the rivers at dawn and after rain
    this.mist = boxes(scene, 1400, /* glsl */ `
      float T = uTime * (0.012 + aR.w * 0.01) + aR.y * 9.0, n = floor(T), f = fract(T);
      vec2 p = (vec2(h1(aR.x * 71.0 + n * 1.3), h1(aR.z * 37.0 + n * 2.1)) - 0.5) * 300.0;
      float bed = textureLod(uBed, (p + 160.0) / 320.0, 0.0).r * 255.0 - 64.0, dep = uSea - bed;
      p += uWind * f * 10.0;
      c = vec3(p.x, uSea + 0.6 + aR.w * 3.0 + f * 1.6, p.y);
      s = vec3(7.0 + aR.x * 8.0, 0.5 + aR.w * 0.8, 6.0 + aR.z * 7.0) * step(0.6, dep) * sin(f * 3.1416);
      R = rotY(aR.x * 6.28 + f);
      col = vec4(uTint * vec3(1.0, 1.02, 1.05) * 1.05, 0.05 * uOn * sin(f * 3.1416) * smoothstep(40.0, 120.0, distance(c, cameraPosition)));`, { uniforms: { uBed: G.uBed, uSea: G.uSea, uOn: { value: 0 } }, seed: 61, order: 6 });

    /** a per-instance point, for particles that belong to a place */
    const spots = (f, n, fn) => {
      const a = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) a.set(fn(i), i * 4);
      f.geo.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
      return f;
    };
    const AP = 'attribute vec4 aP;';
    // rain runs off the eaves in strings of drops
    if (!eaves.length) eaves = [[0, 0, 0.1, 0, -200]];
    const along = eaves.map((l) => Math.hypot(l[2] - l[0], l[3] - l[1])), sum = along.reduce((a, b) => a + b, 0);
    const onEave = (step) => {
      let d = r() * sum, i = 0;
      while (i < along.length - 1 && d > along[i]) d -= along[i++];
      const l = eaves[i], k = Math.min(1, (Math.floor(d / step) * step + step / 2) / along[i]);
      return [l[0] + (l[2] - l[0]) * k, l[4], l[1] + (l[3] - l[1]) * k, i];
    };
    this.drips = spots(boxes(scene, 1500, /* glsl */ `
      float t = fract(uTime * (0.85 + aR.w * 0.3) + aR.y * 7.0);
      c = aP.xyz - vec3(0.0, t * t * 24.0, 0.0);
      s = vec3(0.16, 0.5 + t * 0.9, 0.16);
      if (c.y < gnd(c.xz)) s = vec3(0.0);
      col = vec4(uTint * vec3(0.85, 0.96, 1.08), 0.72 * uOn);`, { uniforms: { uOn: { value: 0 } }, seed: 21, attr: AP }), 1500, () => onEave(1.1));
    // after the rain the trees go on dripping
    const crown = (t) => {
      const a = r() * 6.28, l = r() * 4.6 * t.s * 1.4;
      return [t.x + Math.cos(a) * l, t.y + (7 + r() * 5) * t.s * 1.3, t.z + Math.sin(a) * l, t.k === 'mango' ? 2 : t.k === 'flame' ? 1 : 0];
    };
    const any = () => trees[Math.floor(r() * trees.length)];
    this.leafDrops = spots(boxes(scene, 700, /* glsl */ `
      float T = uTime * (0.28 + aR.w * 0.2) + aR.y * 9.0, t = fract(T) * 3.0;
      c = aP.xyz + vec3(h1(floor(T) + aR.x * 60.0) - 0.5, 0.0, h1(floor(T) * 1.7 + aR.z * 40.0) - 0.5) * 3.0;
      c.y -= t * t * 22.0;
      s = vec3(0.17, 0.42, 0.17) * step(t, 1.6);
      if (c.y < gnd(c.xz)) s = vec3(0.0);
      col = vec4(uTint * vec3(0.9, 1.0, 1.1) * 1.2, 0.85 * uOn);`, { uniforms: { uOn: { value: 0 } }, seed: 41, attr: AP }), 700, () => crown(any()));
    // leaves and petals come down, more of them when the wind gets up
    const soft = trees.filter((t) => !/^(pine|fir|bamboo|banana)/.test(t.k) && t.y < 40);
    this.fallen = spots(boxes(scene, MAX_LEAF, /* glsl */ `
      float T = uTime * (0.045 + aR.w * 0.03) + aR.y * 9.0, t = fract(T);
      float g = gnd(aP.xz);
      c = aP.xyz + vec3(uWind.x, 0.0, uWind.y) * t * (6.0 + aR.x * 14.0) + vec3(sin(t * 21.0 + aR.x * 30.0), 0.0, cos(t * 17.0 + aR.z * 30.0)) * (0.5 + t * 0.9);
      g = gnd(c.xz);
      c.y = mix(aP.y, g, t) + sin(t * 30.0 + aR.z * 10.0) * 0.4 * (1.0 - t);
      c.y = max(c.y, g + 0.08);
      s = vec3(0.46, 0.06, 0.3) * (0.7 + aR.w * 0.7) * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.94, t);
      R = rotY(aR.x * 6.28 + t * 9.0) * rotX(sin(t * 23.0 + aR.z * 20.0) * 1.1 * (1.0 - t));
      vec3 w = aP.w < 0.5 ? mix(vec3(0.46, 0.52, 0.13), vec3(0.66, 0.4, 0.12), step(0.55, aR.y)) : aP.w < 1.5 ? vec3(0.95, 0.72, 0.16) : aP.w < 2.5 ? vec3(1.0, 0.93, 0.86) : vec3(0.72, 0.5, 0.86);
      col = vec4(w * uTint, 0.96);`, { seed: 42, attr: AP }), MAX_LEAF, () => crown(soft[Math.floor(r() * soft.length)]));
    // motes of pollen hang in the sun between the trees
    this.pollen = spots(boxes(scene, 420, /* glsl */ `
      float t = uTime * (0.1 + aR.w * 0.1) + aR.y * 30.0;
      c = aP.xyz + vec3(sin(t) * 3.0 + uWind.x * sin(t * 0.4) * 3.0, -2.0 + sin(t * 0.7 + aR.z * 9.0) * 3.4, cos(t * 0.8) * 3.0);
      s = vec3(0.1 + aR.w * 0.07);
      col = vec4(vec3(1.5, 1.32, 0.85) * uTint, uOn * (0.35 + 0.5 * pow(max(0.0, sin(t * 3.0 + aR.x * 20.0)), 2.0)));`, { uniforms: { uOn: { value: 0 } }, seed: 43, attr: AP }), 420, () => crown(any()));

    // ---------------------------------------------------------------- small wings
    const pickN = (list, n) => Array.from({ length: n }, () => {
      const f = list[Math.floor(r() * list.length)];
      return new THREE.Vector3(f.x, f.y, f.z);
    });
    // butterflies: a body and two wings that really beat
    this.butter = boxes(scene, 3 * 64, /* glsl */ `
      float id = floor(float(gl_InstanceID) / 3.0), part = mod(float(gl_InstanceID), 3.0);
      float a1 = h1(id * 1.7 + 0.3), a2 = h1(id * 2.9 + 4.1), a3 = h1(id * 5.3 + 1.7);
      vec3 o = uHome[int(a1 * 17.99)];
      float t = uTime * (0.35 + a2 * 0.3) + a3 * 40.0;
      vec3 b = o + vec3(sin(t) * 4.0 + sin(t * 2.7) * 1.3, 2.0 + sin(t * 1.9 + a1 * 9.0) * 0.9 + sin(uTime * 9.0 + id) * 0.16, cos(t * 0.8) * 4.0 + cos(t * 2.1) * 1.4);
      float yaw = atan(cos(t) * 4.0 + cos(t * 2.7) * 3.5, -sin(t * 0.8) * 3.2 - sin(t * 2.1) * 2.9);
      mat3 Y = rotY(-yaw);
      float q = part < 0.5 ? 0.0 : part < 1.5 ? 1.0 : -1.0, fl = sin(uTime * 19.0 + id * 3.0) * 1.05;
      float ca = cos(fl * q), sa = sin(fl * q);
      R = Y * mat3(ca, sa, 0., -sa, ca, 0., 0., 0., 1.);
      c = b + R * vec3(q * 0.32, 0.0, 0.0);
      s = q == 0.0 ? vec3(0.1, 0.1, 0.5) : vec3(0.56, 0.05, 0.6);
      vec3 w = a2 < 0.3 ? vec3(1.0, 0.72, 0.16) : a2 < 0.55 ? vec3(0.95, 0.4, 0.2) : a2 < 0.8 ? vec3(0.45, 0.65, 1.0) : vec3(1.0, 0.95, 0.85);
      col = vec4((q == 0.0 ? vec3(0.1) : w) * uTint, uOn);`, { uniforms: { uHome: { value: pickN(flowers, 18) }, uOn: { value: 0 } }, seed: 22 });
    // dragonflies dart and hover over the lotus
    this.dragon = boxes(scene, 4 * 34, /* glsl */ `
      float id = floor(float(gl_InstanceID) / 4.0), part = mod(float(gl_InstanceID), 4.0);
      float a1 = h1(id * 1.3 + 0.7), a2 = h1(id * 3.1 + 2.1);
      vec3 o = uHome[int(a1 * 17.99)];
      float T = uTime * 0.42 + a2 * 30.0, n = floor(T), f = smoothstep(0.0, 0.34, fract(T)); // dash, then hang still
      vec3 p0 = vec3(h1(n + id * 7.0), h1(n * 1.7 + id * 3.0), h1(n * 2.3 + id)), p1 = vec3(h1(n + 1.0 + id * 7.0), h1((n + 1.0) * 1.7 + id * 3.0), h1((n + 1.0) * 2.3 + id));
      vec3 b = o + mix(p0, p1, f) * vec3(9.0, 2.2, 9.0) + vec3(-4.5, 1.0 + sin(uTime * 3.0 + id) * 0.12, -4.5);
      vec2 dd = p1.xz - p0.xz; float yaw = atan(dd.x, dd.y);
      R = rotY(-yaw);
      if (part < 0.5) { c = b; s = vec3(0.11, 0.11, 1.15); col = vec4(mix(vec3(0.1, 0.6, 0.65), vec3(0.85, 0.2, 0.15), step(0.5, a2)) * uTint, uOn); }
      else if (part < 1.5) { c = b + R * vec3(0.0, 0.03, 0.56); s = vec3(0.24); col = vec4(vec3(0.1, 0.3, 0.3) * uTint, uOn); }
      else { c = b + R * vec3(0.0, 0.08 + sin(uTime * 60.0 + part) * 0.05, part < 2.5 ? 0.34 : 0.12); s = vec3(1.35, 0.03, 0.2); col = vec4(vec3(0.85, 0.95, 1.0) * uTint, 0.55 * uOn); }`, { uniforms: { uHome: { value: pickN(this.shoreHomes(r), 18) }, uOn: { value: 0 } }, seed: 23 });
    // dust behind the monk's broom: a ring buffer of puffs
    this.puffN = 40;
    this.puffs = boxes(scene, this.puffN * 3, /* glsl */ `
      float t = (uTime - aP.w) * 0.42;
      vec3 j = aR.xyz - 0.5;
      c = aP.xyz + j * vec3(1.6, 0.5, 1.6) + vec3(j.x, 0.0, j.z) * t * 5.0 + vec3(uWind.x, 0.0, uWind.y) * t * t * 4.0;
      c.y += t * (1.6 + aR.w * 2.6);
      s = vec3(0.22 + t * 1.5) * step(0.0, t) * step(t, 1.0) * uOn;
      R = rotY(aR.w * 6.0 + t) * rotX(aR.x * 6.0);
      col = vec4(uTint * vec3(0.98, 0.8, 0.56), 0.34 * (1.0 - t) * (1.0 - t));`, { uniforms: { uOn: { value: 1 } }, seed: 13, attr: 'attribute vec4 aP;' });
    this.puffA = new THREE.InstancedBufferAttribute(new Float32Array(this.puffN * 12).fill(-99), 4);
    // smoke from the kitchen fires: thickest at dawn and at dusk, bent by the wind
    const ch = chimneys.length ? chimneys : [[0, -200, 0]];
    this.smoke = spots(boxes(scene, 900, /* glsl */ `
      float t = fract(uTime * (0.06 + aR.w * 0.03) + aR.y);
      vec3 j = aR.xyz - 0.5;
      c = aP.xyz + vec3(uWind.x, 0.0, uWind.y) * t * t * 9.0 + j * vec3(0.4, 0.0, 0.4) + vec3(sin(t * 7.0 + aR.x * 9.0), 0.0, cos(t * 6.0 + aR.z * 9.0)) * t * 1.2;
      c.y += t * (9.0 + aR.w * 5.0);
      s = vec3(0.35 + t * 2.4) * step(0.001, uOn);
      R = rotY(aR.w * 6.0 + t * 2.0) * rotX(aR.x * 6.0);
      col = vec4(uTint * mix(vec3(0.78, 0.76, 0.74), vec3(0.95), t), 0.3 * uOn * (1.0 - t) * smoothstep(0.0, 0.08, t));`, { uniforms: { uOn: { value: 0 } }, seed: 14, attr: AP, order: 6 }), 900, (i) => [...ch[i % ch.length], 0]);
    // the waterfalls: spray rising and drifting at the foot, white water running down the face
    const fl = FALLS.map((f) => [f.x, terrainY(f.x, f.z), f.z, f.top]);
    this.spray = spots(boxes(scene, 700, /* glsl */ `
      float t = fract(uTime * (0.25 + aR.w * 0.3) + aR.y);
      vec3 j = aR.xyz - 0.5;
      c = aP.xyz + vec3(j.x * 4.0, 0.0, j.z * 4.0) * (0.4 + t) + vec3(uWind.x, 0.0, uWind.y) * t * 2.0;
      c.y += 0.3 + t * (2.0 + aR.w * 4.0);
      s = vec3(0.3 + t * 1.3);
      R = rotY(aR.w * 6.0 + t);
      col = vec4(uTint * vec3(0.95, 1.0, 1.05) * 1.1, 0.32 * (1.0 - t) * uOn);`, { uniforms: { uOn: { value: 1 } }, seed: 15, attr: AP, order: 6 }), 700, (i) => {
      const f = fl[i % fl.length], o = this.fallFoot(f);
      return [o[0], o[1], o[2], 0];
    });
    this.puffs.geo.setAttribute('aP', this.puffA);
    this.puffI = 0;

    this.buildFalls(fl);
    this.buildClouds();
    this.buildPrints();
    this.buildRainbow();
    this.buildIcicles(eaves);
  }

  shoreHomes(r) {
    // along the mountain streams and over the paddy terraces
    const l = [];
    for (let t = 0; l.length < 40 && t < 9000; t++) {
      const k = l.length % 2;
      let x, z;
      if (k) (x = FIELDS.x + (r() - 0.5) * FIELDS.a * 1.8), (z = FIELDS.z + (r() - 0.5) * FIELDS.b * 1.8);
      else {
        const S = STREAMS[Math.floor(r() * STREAMS.length)], i = Math.floor(r() * (S.length - 1)), u = r();
        x = S[i][0] + (S[i + 1][0] - S[i][0]) * u + (r() - 0.5) * 6;
        z = S[i][1] + (S[i + 1][1] - S[i][1]) * u + (r() - 0.5) * 6;
      }
      const y = terrainY(x, z);
      if (y > SEA && y < 28 && (k ? kindAt(x, z) === K.PADDY : kindAt(x, z) === K.STREAM || slopeAt(x, z) < 1.2)) l.push({ x, y: y + 0.4, z });
    }
    while (l.length < 40) l.push({ x: FIELDS.x, y: 4, z: FIELDS.z });
    return l;
  }
  /** where the water of a fall lands: the lowest ground a little way from its lip */
  fallFoot(f) {
    let best = [f[0], f[1], f[2]];
    for (let a = 0; a < 6.28; a += 0.4) for (const d of [3, 5, 7]) {
      const x = f[0] + Math.cos(a) * d, z = f[2] + Math.sin(a) * d, y = terrainY(x, z);
      if (y < best[1]) best = [x, y, z];
    }
    return best;
  }
  /** the fireflies around this point dart away */
  scatter(x, y, z) {
    this.flies.u.uScat.value.set(x, y, z, G.uTime.value);
  }

  // ---------------------------------------------------------------- the falls: a sheet of water that freezes
  buildFalls(fl) {
    this.fallU = { uTime: G.uTime, uIcy: G.uIcy, uTint: COMMON.uTint, uMud: G.uMud };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.fallU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform float uTime, uIcy, uMud; uniform vec3 uTint;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){
          vec2 c = vec2(floor(vU.x * 10.0), 0.0);
          float sp = 0.6 + h(c) * 0.5, y = fract(vU.y * 3.0 + uTime * sp * (1.0 - uIcy));
          float streak = step(0.45, fract(vU.y * 6.0 + uTime * sp * 1.6 * (1.0 - uIcy) + h(c) * 5.0));
          vec3 water = mix(vec3(0.75, 0.92, 1.0), vec3(1.0), streak * 0.6);
          water = mix(water, vec3(0.78, 0.66, 0.48), uMud * 0.6);
          // frozen: still, blue-white columns with long icicles at the lip
          vec3 ice = mix(vec3(0.72, 0.86, 0.96), vec3(0.95, 0.98, 1.0), h(c + 3.0));
          float edge = smoothstep(0.0, 0.12, vU.x) * smoothstep(1.0, 0.88, vU.x);
          float a = mix(0.62 + streak * 0.25, 0.9, uIcy) * edge * smoothstep(0.0, 0.05, vU.y);
          gl_FragColor = vec4(mix(water, ice, uIcy) * (uTint * 0.8 + 0.25), a * (0.2 + 0.8 * step(0.0, y)));
        }`,
    });
    this.falls = fl.map((f) => {
      const foot = this.fallFoot(f), drop = Math.max(2, f[1] - foot[1]);
      const g = new THREE.PlaneGeometry(2.4, drop + 0.6);
      const m = new THREE.Mesh(g, mat);
      m.position.set((f[0] + foot[0]) / 2, (f[1] + foot[1]) / 2 + 0.3, (f[2] + foot[2]) / 2);
      m.rotation.y = Math.atan2(foot[0] - f[0], foot[2] - f[2]) + Math.PI / 2;
      m.renderOrder = 4;
      m.name = 'waterfall';
      this.scene.add(m);
      return m;
    });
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
      m.layers.set(1);
      this.scene.add(m);
      this.clouds.push({ m, k: 0, ...o });
    };
    // need: cloudiness above which the cloud exists
    for (let i = 0; i < 9; i++) add({ x: -230 + i * 56 + r() * 20, z: MID + (r() - 0.5) * 300, y: 92 + r() * 30, sp: 1.6 + r() * 1.4, s: 0.85 + r() * 0.55, need: 0.12 + (i % 3) * 0.16 });
    for (let i = 0; i < 7; i++) add({ x: -230 + i * 70 + r() * 20, z: MID + (i % 2 ? 1 : -1) * (196 + r() * 40), y: -20 + r() * 46, sp: 1 + r(), s: 0.8 + r() * 0.5, need: i % 2 ? 0.1 : 0.3 });
    // the sea of cloud: flat banks that fill the gorges below the peaks and drift very slowly
    this.seaMat = voxMat(1.5, [], { transparent: true, opacity: 0.9 });
    this.sea = [];
    for (let t = 0; t < 6000 && this.sea.length < 15; t++) {
      // only in the valleys round the snow range, over ground that lies below the cloud; never over the
      // jade market, the railway or the town on the right
      const x = -152 + r() * 170, z = -152 + r() * 130, g = terrainY(x, z);
      if (g < 9 || g > 21 || Math.hypot(x - CONFLUENCE.x, z - CONFLUENCE.z) < 55) continue;
      if (x > -20 && z > -90) continue;
      if (this.sea.some((c) => Math.hypot(c.x - x, c.z - z) < 24)) continue;
      const m = new THREE.Mesh(geos[this.sea.length % 4], this.seaMat);
      m.renderOrder = 3;
      m.layers.set(1);
      m.rotation.y = r() * 6;
      this.scene.add(m);
      this.sea.push({ m, x, z, y: 23 + r() * 3, s: 0.8 + r() * 0.5, ph: r() * 9 });
    }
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
  footprint(x, z, yaw, size = 1, kind = 'foot', y = groundY(x, z)) {
    if (G.uSnow.value < 0.3) return;
    const i = this.pi;
    this.pi = (i + 1) % this.PN;
    this.pAge[i] = 0;
    this.pData[i] = { x, y: y + 0.04, z, r: yaw, s: size, rut: kind === 'rut' };
  }

  // ---------------------------------------------------------------- icicles under the eaves
  buildIcicles(eaves) {
    const r = rng(77), v = new Vox(-2, -9, -2, 2, 1, 2), a = pal('#d8f0fb'), b = pal('#b9def2');
    v.box(-2, -2, -2, 1, 0, 1, a), v.box(-1, -5, -1, 1, -3, 1, b), v.box(-1, -8, -1, 0, -6, 0, a);
    const list = [];
    for (const [x0, z0, x1, z1, y] of eaves) {
      const L = Math.hypot(x1 - x0, z1 - z0);
      for (let d = 0.4; d < L; d += 0.7 + r() * 1.2) list.push({ x: x0 + ((x1 - x0) * d) / L, y, z: z0 + ((z1 - z0) * d) / L, r: r() * 6, s: 0.5 + r() * 0.5, sy: 0.5 + r() * r() * 1.8 });
    }
    this.ice = instanced(this.scene, meshVox(v, 0.2), voxMat(0.2, ['ICE']), list, { cast: false, name: 'icicles' });
    this.ice.visible = false;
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
    m.layers.set(1);
    this.bow = m;
    this.scene.add(m);
  }

  /** 0 for a cloud that stands between the camera and what it looks at, easing back to 1 elsewhere */
  unblock(c, x, y, z, R, st, dt) {
    let clear = 1;
    if (st.eye && st.at) {
      const e = st.eye, t = st.at, dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z, L2 = dx * dx + dy * dy + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - e.x) * dx + (y - e.y) * dy + (z - e.z) * dz) / L2));
      const d = Math.hypot(e.x + dx * u - x, e.y + dy * u - y, e.z + dz * u - z);
      clear = Math.min(1, Math.max(0, (d - R) / R));
    }
    c.clear = (c.clear ?? 1) + (clear - (c.clear ?? 1)) * Math.min(1, dt * 3);
    return c.clear;
  }
  /** st: { snow, flake, rain, cloud, wind, tint, flies, swarm, wings, ice, drip, pollen, bow, camAz, px, mist, smoke, cloudSea, eye, at } */
  update(dt, st) {
    COMMON.uFall.value += dt;
    COMMON.uDrift.value.x += G.uWind.value.x * dt * 4.2;
    COMMON.uDrift.value.y += G.uWind.value.y * dt * 4.2;
    COMMON.uTint.value.copy(st.tint);
    COMMON.uPx.value = st.px;
    const set = (f, n) => {
      f.geo.instanceCount = Math.floor(n);
      f.mesh.visible = n >= 1;
    };
    set(this.snow, MAX_SNOW * st.snow * this.density);
    set(this.rain, MAX_RAIN * st.rain * this.density);
    set(this.splash, 2200 * st.rain * this.density);
    set(this.drips, 0);
    this.snow.u.uSize.value = st.flake;
    set(this.leafDrops, 700 * Math.min(1, st.drip * 1.3) * this.density);
    this.leafDrops.u.uOn.value = Math.min(1, st.drip * 2);
    set(this.fallen, MAX_LEAF * Math.min(1, 0.22 + st.wind * 0.5) * (1 - st.ice * 0.8) * this.density);
    set(this.pollen, st.pollen > 0.03 ? 420 * this.density : 0);
    this.pollen.u.uOn.value = st.pollen;
    this.ice.visible = G.uIcy.value > 0.04;
    const day = st.wings;
    for (const f of [this.butter, this.dragon]) (f.u.uOn.value = day), (f.mesh.visible = day > 0.02);
    this.flies.u.uOn.value = st.flies;
    set(this.mist, 1400 * Math.min(1, st.mist) * (0.4 + this.density * 0.6));
    this.mist.u.uOn.value = st.mist;
    set(this.smoke, 900 * st.smoke * this.density);
    this.smoke.u.uOn.value = st.smoke;
    this.spray.u.uOn.value = 1 - st.ice;
    set(this.spray, 700 * (1 - st.ice) * (0.4 + this.density * 0.6));
    for (const c of this.sea) {
      const s = c.s * st.cloudSea * this.unblock(c, c.x, c.y, c.z, 20 * c.s, st, dt);
      c.m.visible = s > 0.03;
      c.m.scale.set(s * 1.3, s * 0.5, s * 1.3);
      c.m.position.set(c.x + Math.sin(G.uTime.value * 0.02 + c.ph) * 6, c.y + Math.sin(G.uTime.value * 0.1 + c.ph) * 0.6, c.z);
    }
    set(this.flies, st.flies > 0.01 ? MAX_FLIES * (0.28 + st.swarm * 0.72) * (0.35 + this.density * 0.65) : 0);
    this.flies.u.uRise.value = 0.45 + st.swarm * 0.55;
    this.puffs.u.uOn.value = 1 - Math.min(1, G.uWet.value * 2);
    this.bowU.uA.value = st.bow;
    this.bow.visible = st.bow > 0.01;
    if (this.bow.visible) {
      // always stands on the far side, facing the viewer
      // over the confluence, beyond it from where we look, facing us
      const a = st.camAz;
      this.bow.position.set(CONFLUENCE.x - Math.sin(a) * 60, -10, CONFLUENCE.z - Math.cos(a) * 60);
      this.bow.rotation.y = a;
      this.bow.scale.setScalar(0.75);
    }
    const time = G.uTime.value;
    for (const c of this.clouds) {
      const want = st.cloud > c.need ? 1 : 0;
      c.k += (want - c.k) * Math.min(1, dt * 0.6);
      c.x += c.sp * dt * (0.3 + st.wind);
      if (c.x > 250) c.x = -250;
      const edge = Math.min(1, (250 - Math.abs(c.x)) / 45);
      const s = c.s * c.k * Math.max(0, edge);
      // a cloud between the camera and what it looks at melts away, so it never blocks the view
      const clear = this.unblock(c, c.x, c.y, c.z, 30 * c.s, st, dt);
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
