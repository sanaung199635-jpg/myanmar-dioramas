// Shared pieces: seeded random numbers and noise, the uniforms every material listens to,
// one shader patch that gives standard PBR materials snow, rain wetness, lamp light, lit
// windows, surface detail and wind, and a builder that merges thousands of small parts into
// a handful of meshes (one per material) so the whole city draws in a few calls.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export const deg = Math.PI / 180;
export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** small, fast seeded random numbers */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
}
const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** value noise in [0, 1] */
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f + i * 17.3, y * f - i * 9.1);
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}

// ---------------------------------------------------------------- the world box (600 x 600)
export const BOX = { x: -300, z: -300, size: 600 };

/** uniforms shared by every patched material */
export const G = {
  uTime: { value: 0 },
  uSnow: { value: 0 }, // snow cover 0..1
  uSnowDepth: { value: 0.6 },
  uWet: { value: 0 }, // rain wetness 0..1
  uPuddle: { value: 0 },
  uWin: { value: 0 }, // share of windows lit
  uSign: { value: 0 }, // sign and neon brightness
  uGold: { value: 0 }, // floodlights on gilded surfaces
  uLamp: { value: 0 }, // street lamp brightness
  uWind: { value: new THREE.Vector2(0.3, 0.1) },
  uRefl: { value: new THREE.Vector2(0, 1) }, // ground direction towards the camera, for wet streaks
  uOccBox: { value: new THREE.Vector4(BOX.x, BOX.z, BOX.size, BOX.size) },
  tOcc: { value: null }, // height of the highest surface seen from the sky
  tTrail: { value: null }, // footprints and tyre tracks in snow
  tPool: { value: null }, // lamp light pooled on the ground
  uMirror: { value: new THREE.Vector2(0, 0) }, // (on, water level) while the reflection is drawn
};

const GLSL_NOISE = /* glsl */ `
float tkH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tkN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tkH(i), tkH(i + vec2(1, 0)), f.x), mix(tkH(i + vec2(0, 1)), tkH(i + vec2(1, 1)), f.x), f.y); }
float tkF(vec2 p){ return tkN(p) * 0.5 + tkN(p * 2.03 + 7.1) * 0.27 + tkN(p * 4.07 - 3.3) * 0.15 + tkN(p * 8.1 + 1.7) * 0.08; }
float tkN3(vec3 p){ return tkN(p.xz + p.y * 0.71) * 0.6 + tkN(p.xy * 1.3 + p.z * 0.37) * 0.4; }
vec3 tkBump(vec3 surf, vec3 n, vec2 dH, float face){
  vec3 sx = dFdx(surf), sy = dFdy(surf);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
  return normalize(abs(det) * n - grad);
}`;

/**
 * Patch a MeshStandardMaterial (or Physical).
 * o: { snow, wet, road, wall, glow, pool, sway, bump: 'plaster'|'asphalt'|'ground'|'tile'|'metal'|'stone'|'wood', bumpK, uv2 }
 */
export function patch(mat, o = {}) {
  const defs = [];
  if (o.snow !== false) defs.push('TK_SNOW');
  if (o.wet !== false) defs.push('TK_WET');
  if (o.road) defs.push('TK_ROAD');
  if (o.wall) defs.push('TK_WALL');
  if (o.glow) defs.push('TK_GLOW');
  if (o.pool !== false) defs.push('TK_POOL');
  if (o.sway) defs.push('TK_SWAY');
  if (o.bump) defs.push('TK_BUMP', `TK_B_${o.bump.toUpperCase()}`);
  if (o.gold) defs.push('TK_GOLDLIGHT');
  if (o.paint) defs.push('TK_PAINT');
  const key = defs.join(',') + (o.sway || '') + (o.bumpK || '');
  mat.customProgramCacheKey = () => key;
  mat.userData.tk = o;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G, { uSwayK: { value: o.sway || 0 }, uBumpK: { value: o.bumpK ?? 1 } });
    const head = defs.map((d) => `#define ${d}`).join('\n') + '\n';
    sh.vertexShader = head + sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uSwayK; uniform vec2 uWind, uMirror;
        varying vec3 vWP; varying vec3 vWN;
        #ifdef TK_GLOW
          attribute float aGlow; varying float vGlow;
        #endif
        #ifdef TK_PAINT
          attribute float aPaint; varying float vPaint;
        #endif
        #ifdef TK_SWAY
          attribute float aSway;
        #endif`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        {
          vec3 tn = objectNormal;
          #ifdef USE_INSTANCING
            tn = mat3(instanceMatrix) * tn;
          #endif
          vWN = normalize(mat3(modelMatrix) * tn);
        }
        #ifdef TK_GLOW
          vGlow = aGlow;
        #endif
        #ifdef TK_PAINT
          vPaint = aPaint;
        #endif`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
          worldPosition.y = mix(worldPosition.y, 2.0 * uMirror.y - worldPosition.y, uMirror.x);
        #endif`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        #if defined(TK_PAINT) && defined(USE_INSTANCING_COLOR)
          vColor.rgb = mix(color.rgb, vColor.rgb, aPaint); // only the painted body takes the instance colour
        #endif`)
      .replace('#include <project_vertex>', `
        vec4 tkW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tkW = instanceMatrix * tkW;
        #endif
        tkW = modelMatrix * tkW;
        #ifdef TK_SWAY
        {
          vec3 o = modelMatrix[3].xyz;
          #ifdef USE_INSTANCING
            o += instanceMatrix[3].xyz;
          #endif
          float ph = o.x * 0.37 + o.z * 0.23;
          float hh = aSway * uSwayK;
          vec2 w = uWind * (0.75 + 0.25 * sin(uTime * 1.3 + ph)) + 0.18 * length(uWind) * vec2(sin(uTime * 2.7 + ph * 1.7), cos(uTime * 2.3 + ph));
          tkW.xz += w * hh;
          tkW.y -= dot(w, w) * hh * 0.15;
        }
        #endif
        vWP = tkW.xyz;
        if (uMirror.x > 0.5) { vWP.y = 2.0 * uMirror.y - vWP.y; vWN.y = -vWN.y; } // shade the mirrored scene as the real one
        vec4 mvPosition = viewMatrix * tkW;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = head + sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${GLSL_NOISE}
        uniform float uTime, uSnow, uSnowDepth, uWet, uPuddle, uWin, uSign, uGold, uLamp, uBumpK;
        uniform vec2 uRefl; uniform vec4 uOccBox;
        uniform sampler2D tOcc, tTrail, tPool;
        varying vec3 vWP; varying vec3 vWN;
        #ifdef TK_GLOW
          varying float vGlow;
        #endif
        #ifdef TK_PAINT
          varying float vPaint;
        #endif
        float tkHeight(vec3 p, vec3 n){
          float h = 0.0;
          #if defined(TK_B_PLASTER)
            h = tkF(p.xz * 2.1 + p.y * 1.7) * 0.6 + tkN(vec2(p.x + p.z, p.y) * 9.0) * 0.25;
          #elif defined(TK_B_ASPHALT)
            h = tkN(p.xz * 6.0) * 0.5 + tkN(p.xz * 17.0) * 0.5;
          #elif defined(TK_B_GROUND)
            h = tkF(p.xz * 0.9) * 0.7 + tkN(p.xz * 7.0) * 0.3;
          #elif defined(TK_B_TILE)
            h = smoothstep(0.0, 0.35, fract(p.y * 3.2)) - 0.5 + 0.25 * sin((p.x + p.z) * 9.0);
          #elif defined(TK_B_METAL)
            h = sin((p.x + p.z) * 9.0) * 0.5;
          #elif defined(TK_B_STONE)
            h = tkF(p.xz * 1.6 + p.y * 1.1) + step(0.93, fract(p.y * 1.4)) * -0.6;
          #elif defined(TK_B_WOOD)
            h = tkN(vec2((p.x + p.z) * 0.6, p.y * 14.0)) * 0.5 + tkN(vec2((p.x + p.z) * 3.0, p.y * 30.0)) * 0.3;
          #endif
          return h;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef TK_PAINT
          // vehicles: their own colour only on the painted body
        #endif
        float tkSnow = 0.0, tkWet = 0.0, tkPud = 0.0, tkOpen = 1.0;
        vec2 tkOu = (vWP.xz - uOccBox.xy) / uOccBox.zw;
        vec3 tkN0 = normalize(vWN);
        #if defined(TK_SNOW) || defined(TK_WET)
          float tkTop = texture2D(tOcc, tkOu).r;
          tkOpen = smoothstep(1.4, 0.35, tkTop - vWP.y);
        #endif
        #ifdef TK_WALL
        {
          // weathering: grime near the ground, rain streaks under ledges, patchy repaint
          float st = tkN(vec2((vWP.x + vWP.z) * 2.3, vWP.y * 0.22));
          float grime = (1.0 - smoothstep(0.0, 2.6, vWP.y)) * 0.32 + smoothstep(0.55, 0.95, st) * 0.12;
          diffuseColor.rgb *= 1.0 - grime;
          diffuseColor.rgb *= 0.92 + 0.16 * tkF(vec2(vWP.x + vWP.z, vWP.y) * 0.35);
        }
        #endif
        #ifdef TK_SNOW
        {
          float up = smoothstep(0.32 - uSnowDepth * 0.3, 0.8, tkN0.y);
          float nz = tkF(vWP.xz * 0.45);
          float trail = texture2D(tTrail, tkOu).r;
          tkSnow = clamp((uSnow * 1.35 - (1.0 - up) * 1.7 - nz * 0.45 + 0.1) * 3.2, 0.0, 1.0) * tkOpen * (1.0 - trail * 0.9) * smoothstep(0.0, 0.12, uSnow);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.98) * (0.94 + 0.06 * nz), tkSnow);
        }
        #endif
        #ifdef TK_WET
        {
          tkWet = uWet * tkOpen * (0.35 + 0.65 * smoothstep(0.2, 0.8, tkN0.y)) * (1.0 - tkSnow);
          diffuseColor.rgb *= 1.0 - tkWet * 0.42;
          #ifdef TK_ROAD
            float pz = tkF(vWP.xz * 0.11) + tkN(vWP.xz * 0.6) * 0.12;
            tkPud = smoothstep(0.66, 0.7, pz + uPuddle * 0.22) * tkWet * step(0.85, tkN0.y);
            diffuseColor.rgb *= 1.0 - tkPud * 0.5;
          #endif
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.62, tkSnow);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.32, tkWet);
        roughnessFactor = mix(roughnessFactor, 0.03, tkPud);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - tkSnow;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef TK_BUMP
        {
          float k = uBumpK * 0.05 * (1.0 - tkSnow * 0.8) * (1.0 - tkPud);
          float h = tkHeight(vWP, tkN0) * k;
          normal = tkBump(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection);
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef TK_GLOW
        if (vGlow > 0.0) {
          // windows: a share of them light up after dark, in warm and cool whites
          float r = fract(vGlow * 7.13);
          float on = step(vGlow, uWin);
          vec3 wc = r < 0.62 ? vec3(1.0, 0.68, 0.36) : r < 0.86 ? vec3(0.95, 0.9, 0.82) : vec3(0.62, 0.78, 1.0);
          totalEmissiveRadiance += wc * on * (1.6 + 1.6 * fract(vGlow * 31.7));
        } else if (vGlow < -1.5) {
          totalEmissiveRadiance += diffuseColor.rgb * uLamp * 5.0; // lamp heads and bulbs
        } else if (vGlow < -0.5) {
          totalEmissiveRadiance += diffuseColor.rgb * uSign * 2.2; // light boxes and neon
        }
        #endif
        #ifdef TK_GOLDLIGHT
          totalEmissiveRadiance += diffuseColor.rgb * uGold * (0.55 + 0.45 * smoothstep(0.0, 0.6, tkN0.y + 0.5));
        #endif
        #ifdef TK_POOL
        {
          // pooled lamp light: lights the ground and the bottom of walls, and streaks on wet tarmac
          vec3 pl = texture2D(tPool, tkOu).rgb;
          float fall = exp(-max(vWP.y - 0.2, 0.0) * 0.16);
          totalEmissiveRadiance += pl * diffuseColor.rgb * fall * 1.4;
          #ifdef TK_ROAD
            vec3 rf = vec3(0.0);
            for (int i = 1; i <= 5; i++) rf += texture2D(tPool, tkOu + uRefl * float(i) * 0.0045).rgb * (1.0 - float(i) * 0.15);
            totalEmissiveRadiance += rf * (tkWet * 0.08 + tkPud * 0.55);
          #endif
        }
        #endif`);
  };
  return mat;
}

// ---------------------------------------------------------------- geometry
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
/** a transform from position, Y-X-Z rotation and scale */
export function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'YXZ');
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
}

/** box with chamfered edges, flat shaded, base on y = 0 (cached by size) */
const chamferCache = new Map();
export function chamferBox(w, h, d, c = 0.12) {
  c = Math.min(c, w * 0.3, h * 0.3, d * 0.3);
  const key = [w, h, d, c].map((v) => Math.round(v * 40)).join(',');
  let g = chamferCache.get(key);
  if (g) return g;
  const X = w / 2, Y = h / 2, Z = d / 2, pts = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1])
        pts.push(
          new THREE.Vector3(sx * X, sy * (Y - c), sz * (Z - c)),
          new THREE.Vector3(sx * (X - c), sy * Y, sz * (Z - c)),
          new THREE.Vector3(sx * (X - c), sy * (Y - c), sz * Z),
        );
  g = new ConvexGeometry(pts);
  g.translate(0, Y, 0);
  chamferCache.set(key, g);
  return g;
}
/** plain box, base on y = 0 */
export function box(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  return g;
}
export function cyl(rt, rb, h, seg = 12, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  g.translate(0, h / 2, 0);
  return g;
}
/** lathe from [radius, height] pairs */
export function lathe(pts, seg = 24) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg);
}

/**
 * Collects parts per bucket and merges them. Every part keeps its own colour (vertex colour),
 * an optional glow code (see the shader patch) and uvs.
 */
export class Builder {
  constructor() {
    this.b = {};
  }
  bucket(name) {
    return (this.b[name] ||= { pos: [], nor: [], col: [], glow: [], uv: [], paint: [], sway: [], n: 0 });
  }
  /** geo: BufferGeometry (left untouched), m: Matrix4, color: Color|hex, extra: { glow, paint, sway, uv } */
  add(name, geo, m, color, extra = {}) {
    const B = this.bucket(name);
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const glow = extra.glow || 0, paint = extra.paint || 0;
    const jit = extra.jitter || 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const sy = extra.sway ? Math.max(0, v.y) : 0;
      v.applyMatrix4(m);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      B.pos.push(v.x, v.y, v.z);
      B.nor.push(n.x, n.y, n.z);
      const k = jit ? 1 + (hash2(i * 7 + B.n, B.n) - 0.5) * jit : 1;
      B.col.push(c.r * k, c.g * k, c.b * k);
      B.glow.push(typeof glow === 'function' ? glow(i) : glow);
      B.paint.push(paint);
      B.sway.push(sy * (extra.sway || 0));
      if (extra.uv) B.uv.push(...extra.uv(i, U, v));
      else if (U) B.uv.push(U.getX(i), U.getY(i));
      else B.uv.push(0, 0);
    }
    B.n += P.count;
    if (g !== geo) g.dispose();
  }
  has(name) {
    return !!this.b[name]?.n;
  }
  /** one Mesh per bucket; mats: { name: material } */
  build(mats, parent, { shadow = true } = {}) {
    const out = {};
    for (const [name, B] of Object.entries(this.b)) {
      if (!B.n || !mats[name]) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      if (B.glow.some((x) => x)) g.setAttribute('aGlow', new THREE.Float32BufferAttribute(B.glow, 1));
      else if (mats[name].userData.tk?.glow) g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(B.n), 1));
      if (mats[name].userData.tk?.paint) g.setAttribute('aPaint', new THREE.Float32BufferAttribute(B.paint, 1));
      if (mats[name].userData.tk?.sway) g.setAttribute('aSway', new THREE.Float32BufferAttribute(B.sway, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[name]);
      mesh.name = name;
      mesh.castShadow = shadow && !mats[name].transparent;
      mesh.receiveShadow = true;
      parent?.add(mesh);
      out[name] = mesh;
    }
    this.b = {};
    return out;
  }
}

/** merge plain geometries (same attributes) into one, with an optional matrix each */
export function mergeGeos(list) {
  const parts = list.map(([g, m]) => {
    const c = (g.index ? g.toNonIndexed() : g.clone());
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv', 'color', 'aSway', 'aGlow', 'aPaint'].includes(k)) c.deleteAttribute(k);
    if (m) c.applyMatrix4(m);
    return c;
  });
  const names = Object.keys(parts[0].attributes).filter((k) => parts.every((p) => p.attributes[k]));
  const g = new THREE.BufferGeometry();
  for (const k of names) {
    const size = parts[0].attributes[k].itemSize;
    const arr = new Float32Array(parts.reduce((s, p) => s + p.attributes[k].count * size, 0));
    let o = 0;
    for (const p of parts) {
      arr.set(p.attributes[k].array, o);
      o += p.attributes[k].array.length;
    }
    g.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  parts.forEach((p) => p.dispose());
  return g;
}
/** give every vertex of a geometry one colour */
export function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (a[i * 3] = c.r), (a[i * 3 + 1] = c.g), (a[i * 3 + 2] = c.b);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
/** standard materials used across the city */
export function std(o = {}, p = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...o }), p);
}
