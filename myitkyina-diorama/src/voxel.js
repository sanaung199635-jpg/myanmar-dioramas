// Voxel toolkit: palette, editable voxel grid, greedy mesher with baked ambient
// occlusion, and the shared PBR voxel material (grain, snow, wetness, light pools).
import * as THREE from 'three';

// ---------------------------------------------------------------- palette
// m: metalness 0..1 · e: emissive strength 0..1 · g: emissive group · s: how much snow may settle
export const GLOW = { NONE: 0, LAMP: 1, WINDOW: 2, TEMPLE: 3, FEST: 4, FLAME: 5, RIVER: 6 };
export const PAL = [null];
const palKeys = new Map();
export function pal(hex, o = {}) {
  const key = hex + JSON.stringify(o);
  if (palKeys.has(key)) return palKeys.get(key);
  const n = parseInt(hex.slice(1), 16);
  PAL.push({ r: n >> 16, g: (n >> 8) & 255, b: n & 255, m: o.m || 0, e: o.e || 0, eg: o.g || 0, s: o.s === undefined ? 1 : o.s });
  if (PAL.length > 4096) throw new Error('voxel palette is full');
  palKeys.set(key, PAL.length - 1);
  return PAL.length - 1;
}

// ---------------------------------------------------------------- deterministic noise
export { rng, hash2, noise2, fbm } from './noise.js';
// ---------------------------------------------------------------- editable grid
// Bounds are min-inclusive / max-exclusive. Shapes centred on 0 span [-h, h-1], so
// quarter-turn symmetry (this.rot) is exact.
export class Vox {
  constructor(x0, y0, z0, x1, y1, z1) {
    Object.assign(this, { x0, y0, z0, x1, y1, z1 });
    this.nx = x1 - x0 + 2; // one cell of padding on every side
    this.ny = y1 - y0 + 2;
    this.nz = z1 - z0 + 2;
    this.data = new Uint16Array(this.nx * this.ny * this.nz);
    this.rot = 0;
  }
  idx(x, y, z) {
    return x - this.x0 + 1 + this.nx * (z - this.z0 + 1 + this.nz * (y - this.y0 + 1));
  }
  set(x, y, z, c) {
    if (this.rot) {
      const a = x, b = z;
      if (this.rot === 1) (x = -b - 1), (z = a);
      else if (this.rot === 2) (x = -a - 1), (z = -b - 1);
      else (x = b), (z = -a - 1);
    }
    if (x < this.x0 || y < this.y0 || z < this.z0 || x >= this.x1 || y >= this.y1 || z >= this.z1) return;
    this.data[this.idx(x, y, z)] = c;
  }
  get(x, y, z) {
    if (x < this.x0 || y < this.y0 || z < this.z0 || x >= this.x1 || y >= this.y1 || z >= this.z1) return 0;
    return this.data[this.idx(x, y, z)];
  }
  /** all corners inclusive */
  box(x0, y0, z0, x1, y1, z1, c) {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, c);
  }
  /** centred square slab, half-size h */
  sq(h, y0, y1, c, cx = 0, cz = 0) {
    this.box(cx - h, y0, cz - h, cx + h - 1, y1, cz + h - 1, c);
  }
  /** square outline; fn(i, y) may return a colour (or 0 to skip) by position along the edge */
  edge(h, y0, y1, c, cx = 0, cz = 0) {
    const f = typeof c === 'function' ? c : () => c;
    for (let y = y0; y <= y1; y++)
      for (let i = -h; i < h; i++) {
        const k = f(i, y);
        if (!k) continue;
        this.set(cx + i, y, cz + h - 1, k);
        this.set(cx + i, y, cz - h, k);
        this.set(cx + h - 1, y, cz + i, k);
        this.set(cx - h, y, cz + i, k);
      }
  }
  disc(r, y0, y1, c, cx = 0, cz = 0) {
    const R = Math.ceil(r);
    const r2 = r * r;
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++)
        if ((x + 0.5) ** 2 + (z + 0.5) ** 2 <= r2) for (let y = y0; y <= y1; y++) this.set(cx + x, y, cz + z, typeof c === 'function' ? c(x, y, z) : c);
  }
  ell(cx, cy, cz, rx, ry, rz, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry, d = (z + 0.5 - cz) / rz;
          if (a * a + b * b + d * d <= 1) this.set(x, y, z, typeof c === 'function' ? c(x, y, z, a, b, d) : c);
        }
  }
  /** run fn for the four quarter turns */
  four(fn) {
    for (let r = 0; r < 4; r++) {
      this.rot = r;
      fn(r);
    }
    this.rot = 0;
  }
}

/** half-resolution copy for distant levels of detail (majority vote per 2x2x2 block) */
export function halve(v) {
  const f = Math.floor, c = Math.ceil;
  const o = new Vox(f(v.x0 / 2), f(v.y0 / 2), f(v.z0 / 2), c(v.x1 / 2), c(v.y1 / 2), c(v.z1 / 2));
  for (let y = o.y0; y < o.y1; y++)
    for (let z = o.z0; z < o.z1; z++)
      for (let x = o.x0; x < o.x1; x++) {
        let n = 0, best = 0, bn = 0;
        const seen = [];
        for (let i = 0; i < 8; i++) {
          const k = v.get(x * 2 + (i & 1), y * 2 + ((i >> 1) & 1), z * 2 + (i >> 2));
          if (!k) continue;
          n++;
          seen[k] = (seen[k] || 0) + 1;
          if (seen[k] > bn) (bn = seen[k]), (best = k);
        }
        if (n >= 3) o.set(x, y, z, best);
      }
  return o;
}

// ---------------------------------------------------------------- greedy mesher
/** Vox -> BufferGeometry. s = world size of one voxel. */
export function meshVox(v, s = 1, { bottom = true } = {}) {
  const D = v.data;
  const dims = [v.nx, v.ny, v.nz];
  const st = [1, v.nx * v.nz, v.nx];
  const org = [v.x0, v.y0, v.z0];
  const top = new Int16Array(v.nx * v.nz).fill(-1);
  for (let i = 0; i < top.length; i++)
    for (let y = v.ny - 1; y >= 0; y--)
      if (D[i + y * st[1]]) {
        top[i] = y;
        break;
      }
  const pos = [], nor = [], col = [], dat = [], ind = [];
  let nv = 0;
  const p3 = [0, 0, 0];
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, w = (d + 2) % 3;
    const du = dims[u], dw = dims[w];
    const su = st[u], sw = st[w], sd = st[d];
    const mask = new Int32Array(du * dw);
    for (let i = 0; i < dims[d] - 1; i++) {
      let any = false;
      for (let b = 0; b < dw; b++) {
        let p = i * sd + b * sw;
        for (let a = 0; a < du; a++, p += su) {
          const A = D[p], B = D[p + sd];
          let key = 0;
          if (!A !== !B) {
            const neg = !A;
            if (!(neg && d === 1 && !bottom)) {
              const q = neg ? p : p + sd; // empty cell in front of the face
              const s0 = D[q - su] ? 1 : 0, s1 = D[q + su] ? 1 : 0, t0 = D[q - sw] ? 1 : 0, t1 = D[q + sw] ? 1 : 0;
              const a00 = s0 && t0 ? 0 : 3 - s0 - t0 - (D[q - su - sw] ? 1 : 0);
              const a10 = s1 && t0 ? 0 : 3 - s1 - t0 - (D[q + su - sw] ? 1 : 0);
              const a01 = s0 && t1 ? 0 : 3 - s0 - t1 - (D[q - su + sw] ? 1 : 0);
              const a11 = s1 && t1 ? 0 : 3 - s1 - t1 - (D[q + su + sw] ? 1 : 0);
              let flag = 0;
              const cell = neg ? p + sd : p;
              const cy = (cell / st[1]) | 0;
              if (cy === top[cell - cy * st[1]]) flag = d === 1 ? (neg ? 0 : 1) : 2;
              key = (neg ? B : A) | (a00 << 12) | (a10 << 14) | (a11 << 16) | (a01 << 18) | (flag << 20) | (1 << 22) | (neg ? 1 << 23 : 0);
              any = true;
            }
          }
          mask[a + b * du] = key;
        }
      }
      if (!any) continue;
      for (let b = 0; b < dw; b++)
        for (let a = 0; a < du; ) {
          const k = mask[a + b * du];
          if (!k) {
            a++;
            continue;
          }
          const a00 = (k >> 12) & 3, a10 = (k >> 14) & 3, a11 = (k >> 16) & 3, a01 = (k >> 18) & 3;
          let W = 1, H = 1;
          if (a00 === a10 && a01 === a11) while (a + W < du && mask[a + W + b * du] === k) W++;
          if (a00 === a01 && a10 === a11)
            grow: while (b + H < dw) {
              for (let m = 0; m < W; m++) if (mask[a + m + (b + H) * du] !== k) break grow;
              H++;
            }
          for (let n = 0; n < H; n++) for (let m = 0; m < W; m++) mask[a + m + (b + n) * du] = 0;
          const neg = (k >> 23) & 1;
          const flag = (k >> 20) & 3;
          const P = PAL[k & 4095];
          const aos = [a00, a10, a11, a01];
          for (let c = 0; c < 4; c++) {
            p3[d] = (i + org[d]) * s;
            p3[u] = (a - 1 + org[u] + (c === 1 || c === 2 ? W : 0)) * s;
            p3[w] = (b - 1 + org[w] + (c >= 2 ? H : 0)) * s;
            pos.push(p3[0], p3[1], p3[2]);
            nor.push(d === 0 ? (neg ? -127 : 127) : 0, d === 1 ? (neg ? -127 : 127) : 0, d === 2 ? (neg ? -127 : 127) : 0);
            col.push(P.r, P.g, P.b, aos[c] * 85);
            dat.push(P.m * 255, P.e * 255, P.eg * 32, flag ? P.s * (flag === 1 ? 255 : 160) : 0);
          }
          const diag = a00 + a11 >= a10 + a01 ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
          for (let c = 0; c < 6; c++) ind.push(nv + diag[neg ? 5 - c : c]);
          nv += 4;
          a += W;
        }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 3, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col), 4, true));
  g.setAttribute('aData', new THREE.BufferAttribute(new Uint8Array(dat), 4, true));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(ind, 1) : new THREE.Uint16BufferAttribute(ind, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** a plain unit box carrying the voxel attributes, for instanced box actors */
export function unitBox(snow = 1) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const n = g.attributes.position.count;
  const c = new Uint8Array(n * 4).fill(255);
  const d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) d[i * 4 + 3] = snow * 255;
  g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true));
  g.setAttribute('aData', new THREE.BufferAttribute(d, 4, true));
  g.deleteAttribute('uv');
  return g;
}

// ---------------------------------------------------------------- shared material
export const LIGHT_RANGE = 380; // world width covered by the top-down light map
export const WORLD = 320; // slab width, also the span of the ground-height texture
export const LO = -160; // the slab runs from LO to LO + WORLD on both axes
export const WAVE = 320; // world width covered by the ripple simulation
export const WC = [0, 0]; // and where that square is centred
export const GOFF = 64; // ground heights are stored as (y + GOFF) in the height textures
export const G = {
  uTime: { value: 0 },
  uSnow: { value: 0 },
  uSnowZ: { value: new THREE.Vector3() }, // how much lies on the mountains, in the forest, in the town
  uThick: { value: 0.5 }, // how deep the snow lies, 0..1
  uWet: { value: 0 },
  uE: { value: new Float32Array(8) },
  uLight: { value: null }, // rgb: warm light pools, a: soft balloon shadows
  uGround: { value: null }, // ground height / 256
  uRoof: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, // highest built surface, seen from above
  uIcy: { value: 0 }, // icicles and crystals grow with this
  uSkyC: { value: new THREE.Color() }, // what a puddle mirrors
  uWave: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, // water surface: height, previous height
  uLampPow: { value: 0 },
  uFlood: { value: 0 },
  uWind: { value: new THREE.Vector2(1, 0.3) },
  uGrain: { value: 1 },
  uCloudy: { value: 0 }, // drifting cloud shadows
  uFlash: { value: 0 }, // lightning
  uReach: { value: 999 }, // how far from the entrance the lamps have been lit tonight
  uOil: { value: 0 }, // the thousand oil lamps, 0..1
  uSunD: { value: new THREE.Vector3(0, 1, 0) }, // key light, for the glow inside thin marble
  uSunC: { value: new THREE.Color() },
  // the sea
  uSea: { value: 0 }, // height of the surface (the tide moves it)
  uAbs: { value: new THREE.Vector3(0.1, 0.04, 0.03) }, // how fast red, green and blue are swallowed
  uShallow: { value: new THREE.Color('#4fd69a') }, // light scattered back by the clear shallows of the Mali Kha
  uDeepC: { value: new THREE.Color('#0b6a46') }, // ... by its deep water
  uShallow2: { value: new THREE.Color('#58b6e2') }, // the same for the bluer N'Mai Kha
  uDeep2: { value: new THREE.Color('#093c74') },
  uMud: { value: 0 }, // silt of the rainy season, 0..1
  uFlowT: { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1) }, // rg: current, b: which river, a: white water
  uWaterL: { value: 1 }, // how much daylight reaches the water
  uCaus: { value: 1 }, // caustics: sunshine and clear water
  uBed: { value: null }, // floor of the sea (and the land), (y + GOFF) / 255
  uGlow: { value: 0 }, // the blue tears: living light in the water at night
  uUnder: { value: 0 }, // the eye is under water
};
/** the light dancing on the floor of shallow water */
export const CAUSTIC = /* glsl */ `
float caustic(vec2 p, float t){
  vec2 q = (floor(p * 2.0) + 0.5) * 0.5 * 0.3;
  float a = sin(q.x * 1.7 + sin(q.y * 1.3 + t * 0.9) * 1.6 + t * 0.7);
  float b = sin(q.y * 1.9 + sin(q.x * 1.1 - t * 0.8) * 1.7 - t * 0.6);
  float c = sin((q.x + q.y) * 1.3 + sin(q.x * 0.7 + t) * 1.2 + t * 0.5);
  float d = sin((q.x - q.y) * 2.3 + sin(q.y * 1.7 - t * 1.1) * 1.4 - t * 0.9);
  return pow(1.0 - abs((a + b + c + d) * 0.25), 7.0) * 1.6 + pow(1.0 - abs((a - c) * 0.5), 9.0) * 0.5;
}`;
/** colour of what is seen through water: the part of the sight line inside the sea absorbs and scatters */
export const SEAFOG = /* glsl */ `
vec3 seaFog(vec3 c, vec3 p){
  vec3 ro = cameraPosition, dv = p - ro;
  float len = length(dv);
  vec3 rd = dv / max(len, 1e-4);
  vec3 inv = 1.0 / vec3(abs(rd.x) < 1e-5 ? 1e-5 : rd.x, abs(rd.y) < 1e-5 ? 1e-5 : rd.y, abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
  vec3 a = (vec3(-160.0, -90.0, -160.0) - ro) * inv, b = (vec3(160.0, uSea, 160.0) - ro) * inv;
  vec3 mn = min(a, b), mx = max(a, b);
  float t0 = max(0.0, max(mn.x, max(mn.y, mn.z))), t1 = min(len, min(mx.x, min(mx.y, mx.z)));
  float L = max(0.0, t1 - t0);
  if (L <= 0.0) return c;
  float dep = clamp(uSea - p.y, 0.0, 70.0);
  vec3 tr = exp(-L * uAbs * (1.0 + uUnder * 2.4 + uMud * 5.0));
  float mm = texture2D(uFlowT, (clamp(p.xz, vec2(-159.5), vec2(159.5)) + 160.0) / 320.0).b;
  vec3 s1 = mix(mix(uShallow, uShallow2, mm), vec3(0.66, 0.45, 0.2), uMud * 0.88), d1 = mix(mix(uDeepC, uDeep2, mm), vec3(0.36, 0.22, 0.09), uMud * 0.88);
  vec3 sc = mix(s1, d1, smoothstep(1.0, 20.0, dep * 0.6 + L * 0.25 + uUnder * 6.0)) * uWaterL;
  vec3 col = (c * mix(vec3(1.0), vec3(0.62, 0.9, 1.0), uUnder)) * tr + sc * (1.0 - tr);
  // shafts of sunlight hanging in the water round a diver
  if (uUnder > 0.01) {
    float sh = 0.0;
    for (int i = 0; i < 7; i++) {
      float t = t0 + (t1 - t0) * (float(i) + 0.5) / 7.0;
      vec3 q = ro + rd * t;
      float d = max(uSea - q.y, 0.0);
      vec2 sp = q.xz + uSunD.xz / max(uSunD.y, 0.25) * d;
      sh += caustic(sp * 0.3, uTime * 0.5) * exp(-d / 22.0) * exp(-t / 45.0);
    }
    col += uSunC * sh * (t1 - t0) / 7.0 * 0.004 * uUnder * uCaus;
  }
  return col;
}`;

const VERT_HEAD = /* glsl */ `
attribute vec4 aCol;
attribute vec4 aData;
uniform float uTime;
uniform float uSnow, uThick, uFlex, uIcy, uOil, uReach, uAge;
uniform vec2 uWind;
#ifdef BOB
uniform sampler2D uWave;
#endif
/** lamps are lit in order: along the avenue first, then over the fields, the throne and the lake */
float lit(vec2 p) { return 1.0; }
#ifdef LOTUS
attribute vec4 aPet; // angle, pivot radius, pivot height, how far this petal moves
attribute float iOpen;
#endif
varying vec4 vCol;
varying vec4 vDat;
varying vec3 vLoc;
varying vec3 vLocN;
varying vec3 vWPos;
varying vec3 vWN;
`;
const VERT_BODY = /* glsl */ `
#include <begin_vertex>
vLoc = position;
vLocN = normal;
vCol = aCol;
vDat = aData;
{
  mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = modelMatrix * instanceMatrix;
  #endif
  #ifdef SWAY
    vec3 ip = mm[3].xyz;
    float k = position.y * position.y * 0.0011 * uFlex;
    float ph = uTime * 1.3 + ip.x * 0.09 + ip.z * 0.07;
    transformed.xz += (uWind * (0.5 + 0.5 * sin(ph)) + vec2(sin(ph * 1.7), cos(ph * 1.3)) * 0.25) * k;
  #endif
  #ifdef FLAG
    float fx = position.x;
    transformed.z += sin(uTime * 5.0 - fx * 1.5 + mm[3].x * 0.7 + mm[3].z) * 0.16 * fx;
    transformed.y += sin(uTime * 3.1 - fx * 1.1 + mm[3].z * 0.4) * 0.05 * fx;
  #endif
  #ifdef LOTUS
  {
    // petals are modelled 60% open and turn about their own base
    float t = (0.6 - iOpen) * 1.5 * aPet.w, c = cos(t), s = sin(t);
    vec2 d = vec2(cos(aPet.x), sin(aPet.x));
    float r = dot(transformed.xz, d) - aPet.y, y = transformed.y - aPet.z;
    transformed.xz += d * (r * c - y * s - r);
    transformed.y += r * s + y * c - y;
  }
  #endif
  #ifdef WEED
  {
    // sea grass and soft coral lean with the swell
    vec3 ip = mm[3].xyz;
    float k = position.y * position.y * 0.05 * uFlex, ph = uTime * 0.9 + ip.x * 0.21 + ip.z * 0.17;
    transformed.xz += vec2(sin(ph), cos(ph * 0.8 + 1.3)) * k * 0.5 + vec2(0.4, 0.2) * k * sin(uTime * 0.37 + ip.x * 0.05);
  }
  #endif
  #ifdef FISH
    transformed.x += sin(uTime * 7.0 * uFlex + mm[3].x * 2.0 + mm[3].z - position.z * 1.5) * 0.13 * uAge * (0.8 - position.z);
  #endif
  #ifdef FLUKE
    // dolphins and whale sharks: the tail beats up and down (or side to side for a shark)
    float tl = max(0.0, -position.z - 0.1), fk = sin(uTime * 4.0 * uFlex + mm[3].x * 0.7 + mm[3].z * 0.3) * tl * tl * 0.22 * abs(uAge);
    if (uAge > 0.0) transformed.y += fk; else transformed.x += fk;
  #endif
  #ifdef FLAP
    // the manta's wings and the turtle's flippers
    float fw = sin(uTime * 1.6 * uFlex + mm[3].x * 0.5 - abs(position.x) * 0.6) * pow(abs(position.x), 1.4) * 0.22 * uAge;
    transformed.y += fw;
  #endif
  #ifdef PULSE
    // jellyfish: the bell breathes, the tentacles trail
    float pp = uTime * 2.2 + mm[3].x * 1.3 + mm[3].z * 0.7, sq = 1.0 + 0.16 * sin(pp);
    transformed.xz *= position.y > 0.0 ? sq : 1.0 + 0.1 * sin(pp - position.y * 2.0);
    transformed.y *= position.y > 0.0 ? 1.0 - 0.12 * sin(pp) : 1.0;
    transformed.x += position.y < 0.0 ? sin(pp * 0.7 + position.y * 3.0) * 0.08 * position.y : 0.0;
  #endif
  #ifdef MOUND
    transformed.y *= smoothstep(0.3, 1.0, uSnow) * (0.4 + uThick * 2.2);
    transformed.xz *= smoothstep(0.25, 0.8, uSnow);
  #endif
  #ifdef OIL
  {
    vec2 op = mm[3].xz;
    float on = lit(op) * smoothstep(0.0, 0.3, uOil - fract(sin(dot(floor(op * 3.0), vec2(12.9, 78.2))) * 43758.5) * 0.7);
    transformed *= on;
    // the flame leans and trembles
    float up = max(position.y - 0.36, 0.0) * 2.2, ph = uTime * 7.0 + op.x * 3.1 + op.y * 1.7;
    transformed.xz += (vec2(sin(ph), cos(ph * 1.3)) * 0.09 + uWind * 0.06) * up;
    transformed.y *= 1.0 + sin(ph * 1.9) * 0.05;
  }
  #endif
  #ifdef ICE
    transformed *= vec3(smoothstep(0.1, 0.7, uIcy), uIcy, smoothstep(0.1, 0.7, uIcy));
  #endif
  #ifdef BOB
  {
    vec2 bp = mm[3].xz;
    float lift = texture2D(uWave, (bp - vec2(${WC.map((v) => v.toFixed(1))})) / ${WAVE.toFixed(1)} + 0.5).r * 1.4 + sin(uTime * 0.9 + bp.x * 0.35) * 0.09 + sin(uTime * 1.3 + bp.y * 0.3) * 0.07;
    transformed.y += lift + dot(transformed.xz, vec2(sin(uTime * 0.8 + bp.x), cos(uTime * 0.7 + bp.y))) * 0.022;
  }
  #endif
  vWPos = (mm * vec4(transformed, 1.0)).xyz;
  vWN = normalize(mat3(mm) * normal);
}
`;
const FRAG_HEAD = /* glsl */ `
uniform float uTime, uSnow, uWet, uLampPow, uFlood, uVox, uGrain, uAge, uCloudy, uFlash, uReach;
uniform vec3 uSnowZ;
uniform vec2 uWind;
uniform vec3 uSunD, uSunC;
float lit(vec2 p) { return 1.0; }
uniform float uE[8];
uniform sampler2D uLight;
uniform sampler2D uGround, uRoof;
uniform vec3 uSkyC;
uniform float uSea, uWaterL, uCaus, uGlow, uUnder;
uniform vec3 uAbs, uShallow, uDeepC, uShallow2, uDeep2;
uniform float uMud;
uniform sampler2D uFlowT;
varying vec4 vCol;
varying vec4 vDat;
varying vec3 vLoc;
varying vec3 vLocN;
varying vec3 vWPos;
varying vec3 vWN;
${CAUSTIC}
${SEAFOG}
float vxH(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vxN(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(vxH(vec3(i, 1.0)), vxH(vec3(i + vec2(1.0, 0.0), 1.0)), f.x),
             mix(vxH(vec3(i + vec2(0.0, 1.0), 1.0)), vxH(vec3(i + 1.0, 1.0)), f.x), f.y);
}
float vxN3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(vxH(i), vxH(i + vec3(1, 0, 0)), f.x), mix(vxH(i + vec3(0, 1, 0)), vxH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(vxH(i + vec3(0, 0, 1)), vxH(i + vec3(1, 0, 1)), f.x), mix(vxH(i + vec3(0, 1, 1)), vxH(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float gMetal, gRough, gSnow;
vec3 gEmis;
`;
const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
{
  vec3 base = vCol.rgb * vCol.rgb * (vCol.rgb * 0.305306 + 0.682171) + vCol.rgb * 0.012523;
  #ifdef USE_COLOR
    base *= vColor.rgb; // per-instance tint
  #endif
  vec3 lp = vLoc / uVox;
  vec3 cell = floor(lp - vLocN * 0.5 + 0.001);
  float px = max(length(fwidth(lp)), 1e-4);
  float grain = vxH(cell + 7.0);
  float fine = clamp(1.4 - px * 0.75, 0.25, 1.0);
  #ifdef MARBLE
    float stone = 1.0 - step(0.2, vDat.x);
    base *= 1.0 + (grain - 0.5) * 0.04 * fine;
    // carved from one block: warm and cool clouds in the stone, hair-thin grey veins running through
    vec3 mp = vWPos;
    float w1 = vxN3(mp * 0.13), w2 = vxN3(mp * 0.41 + 7.0);
    float vn = abs(vxN3(mp * vec3(0.085, 0.12, 0.085) + w1 * 1.7 + w2 * 0.5) - 0.5);
    float vein = smoothstep(0.045, 0.004, vn) * smoothstep(0.3, 0.75, vxN3(mp * 0.06 + 3.0)) * stone;
    base *= mix(0.94, 0.85, stone);
    base *= mix(vec3(1.0), mix(vec3(1.02, 1.0, 0.955), vec3(0.955, 0.985, 1.02), w1), stone);
    base *= 1.0 - vein * vec3(0.15, 0.13, 0.11);
  #else
    base *= 1.0 + (grain - 0.5) * 0.17 * uGrain * fine;
  #endif
  // hairline bevel between voxels, only once they are large enough on screen
  vec3 f = abs(fract(lp) - 0.5) * (1.0 - step(0.5, abs(vLocN)));
  float line = smoothstep(0.5 - px * 0.9, 0.5, max(f.x, max(f.y, f.z)));
  #ifndef SMOOTH
  base *= 1.0 - line * 0.13 * uGrain * clamp(1.0 - px * 3.2, 0.0, 1.0);
  #endif

  #ifdef BRICK
  {
    // courses of brick / ashlar, tinted block by block, then streaked by a thousand monsoons
    float matte = (1.0 - step(0.2, vDat.x)) * (1.0 - step(0.02, vDat.y));
    vec2 uvB = abs(vLocN.y) > 0.5 ? lp.xz : vec2(abs(vLocN.x) > 0.5 ? lp.z : lp.x, lp.y);
    float row = floor(uvB.y);
    vec2 bq = vec2(floor((uvB.x + mod(row, 2.0) * 1.5) / 3.0), row);
    float bt = vxH(vec3(bq, 3.0 + floor(dot(vLocN, vec3(5.0, 9.0, 13.0)))));
    float joint = max(step(fract((uvB.x + mod(row, 2.0) * 1.5) / 3.0), 0.09), step(fract(uvB.y), 0.16));
    base *= 1.0 + (bt - 0.5) * 0.34 * matte * fine * uAge;
    base *= 1.0 - joint * 0.2 * matte * uAge * clamp(1.0 - px * 2.2, 0.0, 1.0);
    float stain = vxN(vec2(vWPos.x + vWPos.z, vWPos.y * 0.7) * 0.22 + 9.0) * 0.6 + vxN(vec2((vWPos.x - vWPos.z) * 0.9, vWPos.y * 0.13)) * 0.4;
    base *= mix(vec3(1.0), vec3(0.66, 0.6, 0.52), smoothstep(0.5, 0.86, stain) * matte * uAge * 0.8);
    base *= mix(vec3(1.0), vec3(1.1, 1.04, 0.92), smoothstep(0.5, 0.15, stain) * matte * uAge * 0.6);
    // moss creeps up from the damp foot of the wall
    float damp = smoothstep(9.0, 0.0, mod(vWPos.y, 400.0) - 57.0) * 0.75 + 0.1;
    float moss = step(0.62 - damp * 0.3, vxN(floor(vWPos.xz * 2.0 + vWPos.y) * 0.13 + 31.0) * 0.6 + vxH(cell + 3.0) * 0.34) * matte * uAge;
    base = mix(base, vec3(0.1, 0.14, 0.045) * (0.7 + grain * 0.6), moss * damp * 0.7);
  }
  #endif

  gMetal = vDat.x;
  gRough = mix(0.86, 0.33 + grain * 0.12, gMetal);
  #ifdef MARBLE
    gRough = mix(0.46 + w2 * 0.14, gRough, gMetal);
  #endif
  #ifdef PAVED
    gRough = mix(0.8, 0.5, step(0.62, vCol.b)); // dressed marble has a low sheen, grass none
  #endif

  // snow settles voxel by voxel: patchy at first, then everywhere the sky can see
  float up = step(0.5, vWN.y);
  // nothing settles under a roof: compare with the highest built surface above this point
  vec2 ruv = (vWPos.xz + 160.0) / 320.0;
  float shel = smoothstep(1.2, 2.6, texture2D(uRoof, ruv).r - vWPos.y);
  float n = vxN(vWPos.xz * 0.085) * 0.55 + grain * 0.4;
  // three zones: the high range, the forest and fields, the town
  float zm = smoothstep(22.0, 32.0, vWPos.y);
  float zc = (1.0 - zm) * smoothstep(1.15, 0.85, length((vWPos.xz - vec2(108.0, 82.0)) / vec2(56.0, 70.0)));
  float amt = dot(vec3(zm, zc, 1.0 - zm - zc), uSnowZ.xzy) * 1.12;
  float cov = up * step(0.02, vDat.w) * smoothstep(n - 0.06, n + 0.1, amt);
  float side = (1.0 - up) * step(0.02, vDat.w) * step(abs(vWN.y), 0.5) * smoothstep(grain * 0.5 + 0.42, grain * 0.5 + 0.6, amt) * 0.72;
  gSnow = max(cov, side) * min(1.0, vDat.w * 1.6) * step(0.004, uSnow);
  gSnow *= mix(1.0, 0.34, gMetal) * (1.0 - shel) * step(uSea + 0.35, vWPos.y);
  vec3 snowCol = mix(vec3(0.80, 0.88, 0.98), vec3(0.94, 0.97, 1.0), grain);
  base = mix(base, snowCol, gSnow);
  gMetal *= 1.0 - gSnow;
  gRough = mix(gRough, 0.62, gSnow);

  // rain darkens and polishes
  float wet = max(uWet * (1.0 - gSnow) * (1.0 - shel * 0.9), smoothstep(1.2, 0.0, vWPos.y - uSea) * 0.8);
  base *= 1.0 - wet * 0.34 * (1.0 - gMetal);
  gRough = mix(gRough, mix(0.5, 0.16 + grain * 0.14, up), wet * 0.85);

  float ao = vCol.a;
  base *= mix(0.42, 1.0, ao);

  float cs = smoothstep(0.42, 0.72, vxN((vWPos.xz - uWind * uTime * 1.6) * 0.017) * 0.7 + vxN((vWPos.xz - uWind * uTime * 1.9) * 0.045) * 0.3);
  base *= 1.0 - cs * uCloudy * 0.42;

  vec2 luv = vWPos.xz / ${LIGHT_RANGE.toFixed(1)} + 0.5;
  vec4 lm = texture2D(uLight, luv);
  base *= 1.0 - min(lm.a, 0.5);
  float gy = texture2D(uGround, (vWPos.xz + 160.0) / 320.0).r * 255.0 - ${GOFF.toFixed(1)};
  float near = (1.0 - smoothstep(3.0, 15.0, vWPos.y - gy)) * smoothstep(-6.0, -1.0, vWPos.y - gy);
  float on = lit(vWPos.xz);
  gEmis = base * lm.rgb * near * uLampPow * on * (0.75 + 0.35 * up) * (1.0 + gSnow * 0.35);

  int eg = int(vDat.z * 255.0 / 32.0 + 0.5);
  float ev = vDat.y * uE[eg];
  if (eg == 1 || eg == 3 || eg == 5) ev *= on;
  gEmis += base * ev * (1.0 - gSnow * 0.7) * mix(0.6, 1.0, ao);
  gEmis += base * uFlash * (0.5 + 0.5 * up);
  #ifdef MARBLE
    // light enters the stone and comes back a little further on, warmed
    float nl = dot(normalize(vWN), uSunD);
    gEmis += base * uSunC * vec3(1.0, 0.62, 0.4) * smoothstep(-0.55, 0.1, nl) * smoothstep(0.75, 0.05, nl) * 0.055 * stone * (1.0 - gSnow);
  #endif
  #ifdef FLOOD
    float fy = max(vWPos.y - gy, 0.0);
    // lamps round the throne light the statue from below; the moon does the rest
    float wash = exp(-fy / 18.0) * 1.15 + exp(-pow((fy - 64.0) / 28.0, 2.0)) * 0.62;
    float face = 0.45 + 0.55 * clamp(dot(normalize(vWN), normalize(vec3(0.15, -0.45, 1.0))), 0.0, 1.0);
    gEmis += base * vec3(1.0, 0.78, 0.5) * uFlood * on * wash * face * mix(0.9, 1.4, vDat.x) * ao;
  #endif
  #ifdef PUDDLE
    // rain gathers in the hollows of the paving and mirrors the sky
    float pud = smoothstep(0.56, 0.62, vxN(floor(vWPos.xz * 2.0) * 0.06 + 5.0) * 0.75 + vxN(floor(vWPos.xz * 2.0) * 0.21) * 0.25) * up * wet * step(0.5, vDat.w);
    float rip = vxN(vWPos.xz * 1.3 + uTime * 1.7) * 0.4 + 0.8;
    gRough = mix(gRough, 0.06, pud);
    gEmis += uSkyC * pud * 0.32 * rip;
    base *= 1.0 - pud * 0.45;
  #endif
  #ifdef ICE
    gEmis += vec3(0.25, 0.4, 0.5) * base * 0.35;
    gRough = 0.08;
  #endif
  float wd = uSea - vWPos.y;
  if (wd > 0.0 && max(abs(vWPos.x), abs(vWPos.z)) < 159.97) {
    vec3 ab = exp(-wd * uAbs * 0.55);
    base *= ab;
    float cz = caustic(vWPos.xz + vWPos.y * 0.3, uTime * 1.1) * exp(-wd / 16.0) * (0.25 + 0.75 * max(vWN.y, 0.0));
    gEmis += base * uSunC * cz * 0.075 * uCaus;
    gEmis += base * uShallow * uGlow * 0.25 * exp(-wd / 6.0);
  }
  diffuseColor.rgb = diffuse * base;
}
`;

/** MeshStandardMaterial taught to read voxel attributes. flags: SWAY, FLAG, FLOOD, BRICK, MOUND, BOB, LOTUS, FISH */
export function voxMat(vox, flags = [], params = {}) {
  const { age, flex, ...std } = params;
  const m = new THREE.MeshStandardMaterial({ envMapIntensity: 1, ...std });
  const own = { uVox: { value: vox }, uAge: { value: age ?? 1 }, uFlex: { value: flex ?? 1 } };
  m.userData.u = own;
  m.defines = { ...(m.defines || {}) };
  for (const f of flags) m.defines[f] = 1;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G, own);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    sh.fragmentShader =
      FRAG_HEAD +
      sh.fragmentShader
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEmis * diffuse;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.rgb = seaFog(gl_FragColor.rgb, vWPos);');
  };
  m.customProgramCacheKey = () => 'vox|' + flags.join(',');
  return m;
}

/** shadows that sway together with the leaves that cast them: dappled light on the forest floor */
export function swayDepth(flex = 1) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const own = { uFlex: { value: flex }, uTime: G.uTime, uWind: G.uWind };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = 'uniform float uTime, uFlex; uniform vec2 uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = (modelMatrix * instanceMatrix)[3].xyz;
        float ph = uTime * 1.3 + ip.x * 0.09 + ip.z * 0.07;
        transformed.xz += (uWind * (0.5 + 0.5 * sin(ph)) + vec2(sin(ph * 1.7), cos(ph * 1.3)) * 0.25) * position.y * position.y * 0.0011 * uFlex;
      #endif`);
  };
  m.customProgramCacheKey = () => 'swaydepth';
  return m;
}
