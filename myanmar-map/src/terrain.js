// The land: a height mesh cut to the slab outline, its layered rock walls, the sea,
// rivers and lakes carved into it, and the lines drawn on it (borders, roads, railways).
import * as THREE from 'three';
import { U, FIELD } from './shared.js';
import { project, VEX, SEA } from './geo.js';

const BASE = -34; // bottom of the slab

// ------------------------------------------------------------------ ribbons along polylines
/** pts: world points already on the ground. Returns a flat strip geometry with uv.x = distance along. */
export function ribbon(pts, width, { taper = 0, yOf = null } = {}) {
  const n = pts.length;
  const pos = new Float32Array(n * 6), uv = new Float32Array(n * 4);
  let dist = 0;
  const side = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    dir.subVectors(b, a).setY(0).normalize();
    side.set(-dir.z, 0, dir.x);
    if (i > 0) dist += pts[i].distanceTo(pts[i - 1]);
    let w = width * 0.5;
    if (taper) w *= Math.min(1, 0.35 + (i / n) * 0.65 * (1 + taper));
    const y = yOf ? yOf(i) : pts[i].y;
    pos.set([pts[i].x + side.x * w, y, pts[i].z + side.z * w, pts[i].x - side.x * w, y, pts[i].z - side.z * w], i * 6);
    uv.set([dist, 0, dist, 1], i * 4);
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function merge(geoms) {
  let nv = 0, ni = 0;
  for (const g of geoms) {
    nv += g.attributes.position.count;
    ni += g.index.count;
  }
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of geoms) {
    pos.set(g.attributes.position.array, ov * 3);
    uv.set(g.attributes.uv.array, ov * 2);
    const a = g.index.array;
    for (let k = 0; k < a.length; k++) idx[oi + k] = a[k] + ov;
    ov += g.attributes.position.count;
    oi += a.length;
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ carving rivers and lakes
function carveRivers(geo) {
  const g = geo.grid, cx = (geo.x1 - geo.x0) / g.hw, cz = (geo.z1 - geo.z0) / g.hh;
  const rivers = [];
  for (const r of geo.rivers) {
    let pts = geo.line(r.pts, 0);
    if (pts.length < 2) continue;
    pts = geo.resample(pts, 1.1, 0);
    // flow from the higher end to the lower
    const raw = pts.map((p) => Math.max(geo.heightAt(p.x, p.z), 0));
    const avg = (k) => raw.slice(Math.max(0, k - 6), k + 7).reduce((a, b) => a + b, 0) / Math.min(raw.length, 13);
    if (avg(0) < avg(raw.length - 1)) {
      pts.reverse();
      raw.reverse();
    }
    const width = [0, 0.9, 1.5, 2.4][r.w];
    const ys = [];
    let y = Infinity;
    for (let i = 0; i < pts.length; i++) {
      // the water sits a little below the lowest ground across the channel, never rising downstream
      let lo = raw[i];
      for (let k = -4; k <= 4; k++) lo = Math.min(lo, raw[Math.max(0, Math.min(raw.length - 1, i + k))]);
      y = Math.min(y, lo + 0.05);
      ys.push(Math.max(y, 0.02));
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], rad = width * 0.5 + 1.6;
      const i0 = Math.floor((p.x - rad - geo.x0) / cx), i1 = Math.ceil((p.x + rad - geo.x0) / cx);
      const j0 = Math.floor((p.z - rad - geo.z0) / cz), j1 = Math.ceil((p.z + rad - geo.z0) / cz);
      for (let j = Math.max(0, j0); j <= Math.min(g.hh - 1, j1); j++)
        for (let ii = Math.max(0, i0); ii <= Math.min(g.hw - 1, i1); ii++) {
          const vx = geo.x0 + (ii + 0.5) * cx, vz = geo.z0 + (j + 0.5) * cz;
          const d = Math.hypot(vx - p.x, vz - p.z);
          if (d > rad) continue;
          const k = j * g.hw + ii, base = geo.vertexY(ii, j) - geo.carve[k];
          const want = ys[i] - 0.35 + (d / rad) ** 2 * (base - ys[i] + 0.35);
          if (want < base) geo.carve[k] = Math.min(geo.carve[k], want - base);
        }
    }
    rivers.push({ id: r.id, w: width, pts: pts.map((p, i) => p.setY(ys[i])) });
  }
  return rivers;
}

function carveLakes(geo) {
  const g = geo.grid, cx = (geo.x1 - geo.x0) / g.hw, cz = (geo.z1 - geo.z0) / g.hh;
  const lakes = [];
  for (const lk of geo.lakes) {
    for (const ring of lk.rings) {
      const pts = ring.map(([lon, lat]) => project(lon, lat));
      const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
      // Rih Lake is under a kilometre across: it is drawn four times larger, around its own centre
      const grow = lk.id === 'rih' ? 4 : 1;
      if (grow !== 1) pts.forEach((p) => p.sub(c).multiplyScalar(grow).add(c));
      let level = Infinity;
      for (const p of pts) level = Math.min(level, geo.heightAt(p.x, p.z));
      level = Math.max(level, 0.05);
      const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.z)));
      const inside = (x, z) => {
        let o = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const a = pts[i], b = pts[j];
          if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) o = !o;
        }
        return o;
      };
      const box = new THREE.Box3().setFromPoints(pts).expandByScalar(2);
      for (let j = Math.max(0, Math.floor((box.min.z - geo.z0) / cz)); j <= Math.min(g.hh - 1, Math.ceil((box.max.z - geo.z0) / cz)); j++)
        for (let i = Math.max(0, Math.floor((box.min.x - geo.x0) / cx)); i <= Math.min(g.hw - 1, Math.ceil((box.max.x - geo.x0) / cx)); i++) {
          const vx = geo.x0 + (i + 0.5) * cx, vz = geo.z0 + (j + 0.5) * cz;
          if (!inside(vx, vz)) continue;
          const k = j * g.hw + i, base = geo.vertexY(i, j) - geo.carve[k];
          geo.carve[k] = Math.min(geo.carve[k], level - 0.5 - base);
        }
      lakes.push({ id: lk.id, level, shape, center: c, pts });
    }
  }
  return lakes;
}

// ------------------------------------------------------------------ terrain
function normalTexture(geo) {
  const g = geo.grid, w = g.hw, h = g.hh;
  const cx = (geo.x1 - geo.x0) / w, cz = (geo.z1 - geo.z0) / h;
  const data = new Uint8Array(w * h * 4);
  const Y = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) Y[j * w + i] = geo.vertexY(i, j);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const l = Y[j * w + Math.max(0, i - 1)], r = Y[j * w + Math.min(w - 1, i + 1)];
      const u = Y[Math.max(0, j - 1) * w + i], d = Y[Math.min(h - 1, j + 1) * w + i];
      let nx = -(r - l) / (2 * cx), nz = -(d - u) / (2 * cz), ny = 1;
      const s = 1 / Math.hypot(nx, ny, nz);
      const k = (j * w + i) * 4, y = Y[j * w + i];
      data[k] = (nx * s * 0.5 + 0.5) * 255;
      data[k + 1] = (ny * s * 0.5 + 0.5) * 255;
      data[k + 2] = (nz * s * 0.5 + 0.5) * 255;
      data[k + 3] = y < 0 ? Math.min(255, (-y / 13) * 255) : 0; // sea depth for the water shader
    }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const PALETTE = ['#000000', '#3f8f6e', '#c9a14a', '#b4664c', '#7f9a4a', '#5a8fb0', '#d0915c', '#6aa66a', '#d6b778', '#c77b6a', '#8aa27a', '#a98ac4', '#d6a15c', '#5fb3a0', '#4f9a8a', '#f0d27a'].map((c) => new THREE.Color(c));

function terrainMaterial(geo, tNorm, tMask, tAlbedo) {
  const m = new THREE.MeshStandardMaterial({ map: tAlbedo, roughness: 0.92, metalness: 0 });
  const uni = {
    tNorm: { value: tNorm }, tMask: { value: tMask }, uPal: { value: PALETTE }, uMaskSize: { value: new THREE.Vector2(geo.grid.aw, geo.grid.ah) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, { tField: U.tField, tField2: U.tField2, uBox: U.uBox, uSnowAll: U.uSnowAll, uSnowFront: U.uSnowFront, uTime: U.uTime, uWet: U.uWet, uAdmin: U.uAdmin, uHover: U.uHover, uSel: U.uSel, uNight: U.uNight, uSunDir: U.uSunDir, uFlash: U.uFlash, uCamDist: U.uCamDist });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D tNorm, tMask; uniform vec3 uPal[16]; uniform vec2 uMaskSize;
        uniform float uWet, uAdmin, uHover, uSel, uNight, uFlash, uCamDist; uniform vec3 uSunDir;
        ${FIELD}
        float rid(vec2 q){ return floor(texelFetch(tMask, ivec2(clamp(q, vec2(0.), uMaskSize - 1.)), 0).b * 255. + 0.5); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 tq = boxUv(vW);
        vec4 mk = texture2D(tMask, tq);
        if (mk.r < 0.5) discard;
        vec4 nt = texture2D(tNorm, tq);
        vec3 nW = normalize(nt.xyz * 2.0 - 1.0);
        vec4 fl = fieldAt(vW);
        // snow: weather field and the national front; settles on gentle slopes, thicker on high ground
        float up = nW.y;
        float sn = snowAt(vW);
        sn = clamp(sn * (0.75 + 0.5 * fbm(vW.xz * 0.35)) + max(vW.y - 6.0, 0.0) * 0.03 * sn, 0.0, 1.0) * smoothstep(0.45, 0.85, up);
        float land = step(0.0, vW.y);
        // wet ground after rain: darker and shinier
        float wet = clamp(max(uWet, field2At(vW).g) * land, 0.0, 1.0);
        diffuseColor.rgb *= 1.0 - wet * 0.32;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), sn * land);
        // admin view: soft colour per state/region, gold edge on the hovered one
        vec2 px = tq * uMaskSize;
        float id = rid(px);
        if (uAdmin > 0.001 && id > 0.5 && id < 254.5) {
          vec3 pc = uPal[int(id)];
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.5 + pc * 0.55, uAdmin * 0.55);
        }
        float hov = 0.0;
        if (uHover > 0.5 || uSel > 0.5) {
          float e = 0.0, eS = 0.0;
          for (int k = 0; k < 8; k++) {
            float a = float(k) * 0.785398;
            float o = rid(px + vec2(cos(a), sin(a)) * 2.2);
            e += step(0.5, abs(o - id)) * (step(abs(id - uHover), 0.1) + step(abs(o - uHover), 0.1));
            eS += step(0.5, abs(o - id)) * (step(abs(id - uSel), 0.1) + step(abs(o - uSel), 0.1));
          }
          hov = min(e, 1.0) * step(0.5, uHover) + min(eS, 1.0) * step(0.5, uSel) * 0.8;
          if (id > 0.5 && abs(id - uHover) < 0.1) diffuseColor.rgb *= 1.08;
        }
        // close up: fine detail breaks up the smooth colour of the country-scale data
        float near = 1.0 - smoothstep(120.0, 700.0, uCamDist);
        if (near > 0.01 && land > 0.5) {
          float d1 = fbm(vW.xz * 0.9), d2 = vnoise(vW.xz * 4.0);
          diffuseColor.rgb *= mix(1.0, 0.78 + 0.32 * d1 + 0.12 * (d2 - 0.5), near * (1.0 - sn));
          // field strips on the lowlands
          float lowland = smoothstep(2.5, 0.5, vW.y) * smoothstep(0.85, 0.97, up);
          float strip = step(0.5, fract(vW.x * 0.6 + floor(vW.z * 0.45) * 0.37 + d1));
          diffuseColor.rgb *= mix(1.0, 0.9 + 0.16 * strip, lowland * near * 0.8);
        }
        // cloud shadows drift over the land
        float cs = texture2D(tField, boxUv(vW + vec3(uSunDir.x, 0.0, uSunDir.z) * -60.0)).r;
        diffuseColor.rgb *= 1.0 - cs * 0.38 * (1.0 - uNight);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mat3(viewMatrix) * nW);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.35, wet * 0.8);
        roughnessFactor = mix(roughnessFactor, 0.6, sn);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.36) * hov * (1.6 + 0.6 * sin(uTime * 3.0)) * (0.6 + uNight);
        totalEmissiveRadiance += diffuseColor.rgb * uFlash * 0.8;`);
  };
  m.customProgramCacheKey = () => 'terrain';
  return m;
}

function terrainGeometry(geo, step) {
  const g = geo.grid;
  const nx = Math.floor((g.hw - 1) / step) + 1, nz = Math.floor((g.hh - 1) / step) + 1;
  const cx = (geo.x1 - geo.x0) / g.hw, cz = (geo.z1 - geo.z0) / g.hh;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const keep = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const gi = Math.min(g.hw - 1, i * step), gj = Math.min(g.hh - 1, j * step);
      const x = geo.x0 + (gi + 0.5) * cx, z = geo.z0 + (gj + 0.5) * cz;
      const k = j * nx + i;
      pos.set([x, geo.vertexY(gi, gj), z], k * 3);
      uv.set([(x - geo.x0) / (geo.x1 - geo.x0), 1 - (z - geo.z0) / (geo.z1 - geo.z0)], k * 2);
      keep[k] = geo.mask(x, z)[0] > 96 ? 1 : 0; // a little outside the edge too: the shader cuts it exactly
    }
  const idx = [];
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (!(keep[a] || keep[b] || keep[c] || keep[d])) continue;
      idx.push(a, c, b, b, c, d);
    }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

// ------------------------------------------------------------------ walls and base
const WALL_VS = /* glsl */ `
attribute float aTop, aFloor, aSea; varying float vTop, vFloor, vSea; varying vec3 vW, vN;
void main(){ vTop = aTop; vFloor = aFloor; vSea = aSea; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WALL_FS = /* glsl */ `
varying float vTop, vFloor, vSea; varying vec3 vW, vN;
uniform vec3 uSunDir, uSunCol, uAmbient; uniform float uNight, uTime;
float h1(float n){ return fract(sin(n) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  float along = vW.x * 0.71 + vW.z * 0.69;
  float wob = (n1(along * 0.08) - 0.5) * 2.2 + (n1(along * 0.6) - 0.5) * 0.5;
  vec3 c;
  if (vSea > 0.5 && vW.y > vFloor) {
    // the sea seen from the side: clear water darkening with depth
    float d = clamp((0.0 - vW.y) / 13.0, 0.0, 1.0);
    c = mix(vec3(0.16, 0.55, 0.6), vec3(0.02, 0.12, 0.22), pow(d, 0.6));
    c += vec3(0.6, 0.9, 1.0) * pow(max(0.0, 1.0 - abs(vW.y) * 3.0), 6.0) * 0.4;
    c *= 0.75 + 0.25 * n1(along * 0.4 + uTime * 0.3);
  } else {
    float top = vSea > 0.5 ? vFloor : vTop;
    float d = top - vW.y + wob;
    vec3 grass = vec3(0.16, 0.27, 0.11), soil = vec3(0.46, 0.33, 0.2), mud = vec3(0.23, 0.15, 0.1),
         rock = vec3(0.27, 0.27, 0.27), bed = vec3(0.09, 0.09, 0.1);
    if (vSea > 0.5) grass = vec3(0.6, 0.56, 0.42);
    c = d < 0.7 ? grass : d < 4.5 ? soil : d < 11.0 ? mud : d < 22.0 ? rock : bed;
    // thin strata lines and pebbles
    c *= 0.86 + 0.2 * n1(vW.y * 3.1 + n1(along * 0.2) * 3.0);
    c *= 0.9 + 0.12 * h1(floor(along * 4.0) + floor(vW.y * 4.0) * 17.0);
  }
  vec3 n = normalize(vN);
  float lam = max(dot(n, normalize(uSunDir)), 0.0);
  vec3 col = c * (uAmbient * 0.9 + uSunCol * lam * 0.5 + 0.05);
  // fade to the background at the very bottom
  col *= smoothstep(${BASE.toFixed(1)}, ${(BASE + 8).toFixed(1)}, vW.y) * 0.65 + 0.35;
  gl_FragColor = vec4(col, 1.0);
}`;

function buildWalls(geo) {
  const ring = geo.slab.map(([lon, lat]) => project(lon, lat));
  // ensure counter-clockwise seen from above (+y) so normals point outwards
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) area += ring[i].x * ring[i + 1].z - ring[i + 1].x * ring[i].z;
  if (area > 0) ring.reverse();
  const pts = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1], n = Math.max(1, Math.ceil(a.distanceTo(b) / 1.2));
    for (let k = 0; k < n; k++) pts.push(a.clone().lerp(b, k / n));
  }
  pts.push(pts[0].clone());
  const N = pts.length;
  const pos = new Float32Array(N * 6), nrm = new Float32Array(N * 6), top = new Float32Array(N * 2), flo = new Float32Array(N * 2), sea = new Float32Array(N * 2);
  const out = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const p = pts[i], a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    out.set(b.z - a.z, 0, -(b.x - a.x)).normalize();
    if (geo.onSlab(p.x + out.x * 1.5, p.z + out.z * 1.5) && !geo.onSlab(p.x - out.x * 1.5, p.z - out.z * 1.5)) out.negate();
    // sample just inside the edge
    const ix = p.x - out.x * 0.6, iz = p.z - out.z * 0.6;
    const ground = geo.heightAt(ix, iz);
    const isSea = ground < 0 ? 1 : 0;
    const t = isSea ? 0 : ground;
    pos.set([p.x, t, p.z, p.x, BASE, p.z], i * 6);
    nrm.set([out.x, 0, out.z, out.x, 0, out.z], i * 6);
    top.set([t, t], i * 2);
    flo.set([ground, ground], i * 2);
    sea.set([isSea, isSea], i * 2);
  }
  const idx = [];
  for (let i = 0; i < N - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aTop', new THREE.BufferAttribute(top, 1));
  g.setAttribute('aFloor', new THREE.BufferAttribute(flo, 1));
  g.setAttribute('aSea', new THREE.BufferAttribute(sea, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: WALL_VS, fragmentShader: WALL_FS, side: THREE.DoubleSide,
    uniforms: { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uAmbient: U.uAmbient, uNight: U.uNight, uTime: U.uTime },
  });
  const walls = new THREE.Mesh(g, mat);
  // the underside, and a soft shadow far below
  const shape = new THREE.Shape(ring.map((p) => new THREE.Vector2(p.x, -p.z)));
  const bottom = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), new THREE.MeshBasicMaterial({ color: '#0c1418', side: THREE.DoubleSide }));
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = BASE;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1500, 2600), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(60, BASE - 90, 40);
  shadow.renderOrder = -2;
  return { walls, bottom, shadow, ring };
}

// ------------------------------------------------------------------ sea
const SEA_VS = /* glsl */ `
varying vec3 vW; uniform float uTide;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.y += uTide; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SEA_FS = /* glsl */ `
varying vec3 vW;
uniform sampler2D tNorm, tMask; uniform vec3 uSunDir, uSunCol, uSkyCol, uHorizon, uCam; uniform float uNight, uFlash, uTide;
${FIELD}
void main(){
  vec2 tq = boxUv(vW);
  vec4 mk = texture2D(tMask, tq);
  if (mk.r < 0.5) discard;
  float coast = (mk.g * 255.0 - 128.0) / 24.0; // pixels from the coast, > 0 on land
  if (coast > 0.15 + uTide * 6.0) discard;
  float depth = texture2D(tNorm, tq).a; // 0 at the shore .. 1 deep
  vec4 fl = fieldAt(vW);
  // waves: two scrolling noise layers give the normal
  vec2 p = vW.xz * 0.9;
  float e = 0.08;
  float h0 = fbm(p + uTime * vec2(0.18, 0.11)) + 0.5 * fbm(p * 2.3 - uTime * vec2(0.12, 0.2));
  float hx = fbm(p + vec2(e, 0.) + uTime * vec2(0.18, 0.11)) + 0.5 * fbm((p + vec2(e, 0.)) * 2.3 - uTime * vec2(0.12, 0.2));
  float hz = fbm(p + vec2(0., e) + uTime * vec2(0.18, 0.11)) + 0.5 * fbm((p + vec2(0., e)) * 2.3 - uTime * vec2(0.12, 0.2));
  float rough = 0.55 + fl.g * 0.8;
  vec3 n = normalize(vec3(-(hx - h0) / e * 0.18 * rough, 1.0, -(hz - h0) / e * 0.18 * rough));
  // rain rings
  if (fl.g > 0.05) { vec2 c = fract(vW.xz * 1.7) - 0.5; float r = length(c); float t = fract(uTime * 1.3 + hash12(floor(vW.xz * 1.7)));
    n.xz += c / max(r, 0.01) * sin((r - t * 0.5) * 60.0) * exp(-r * 8.0) * (1.0 - t) * 0.35 * fl.g; n = normalize(n); }
  vec3 v = normalize(uCam - vW);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 shallow = vec3(0.18, 0.72, 0.68), mid = vec3(0.04, 0.38, 0.5), deep = vec3(0.015, 0.1, 0.2);
  vec3 water = mix(shallow, mid, smoothstep(0.0, 0.25, depth));
  water = mix(water, deep, smoothstep(0.25, 0.9, depth));
  vec3 sky = mix(uHorizon, uSkyCol, 0.5) * (1.0 - uNight * 0.85);
  float light = max(uSunDir.y, 0.0) * (1.0 - uNight) + 0.12;
  vec3 col = water * (0.35 + 0.75 * light) * (1.0 - fl.r * 0.35);
  col = mix(col, sky, fres * 0.7);
  vec3 h = normalize(normalize(uSunDir) + v);
  col += uSunCol * pow(max(dot(n, h), 0.0), 220.0) * 3.0 * (1.0 - fl.r * 0.8);
  // surf along the coast: bands that wash in and out with the tide
  float surf = smoothstep(-2.6, -0.2, coast) * (0.55 + 0.45 * sin(coast * 4.0 + uTime * 1.6 + fbm(vW.xz * 0.5) * 6.0));
  col = mix(col, vec3(0.95, 0.97, 0.98) * (0.4 + light), clamp(surf * 0.75, 0.0, 1.0));
  col += vec3(0.7, 0.75, 1.0) * uFlash * 0.5;
  float alpha = mix(0.55, 0.96, smoothstep(0.0, 0.35, depth));
  alpha = max(alpha, surf * 0.8);
  gl_FragColor = vec4(col, alpha);
}`;

const RIVER_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
uniform vec3 uSunDir, uSunCol, uSkyCol, uCam; uniform float uNight, uSpeed;
${FIELD}
void main(){
  float across = abs(vUv.y - 0.5) * 2.0;
  float flow = vUv.x * 0.6 - uTime * uSpeed;
  float n = fbm(vec2(flow, vUv.y * 3.0)) + 0.5 * fbm(vec2(flow * 2.7, vUv.y * 7.0 + 3.0));
  vec3 c = mix(vec3(0.2, 0.42, 0.45), vec3(0.36, 0.5, 0.42), n);
  vec4 fl = fieldAt(vW);
  float light = max(uSunDir.y, 0.0) * (1.0 - uNight) + 0.1;
  c *= 0.45 + 0.7 * light;
  vec3 v = normalize(uCam - vW);
  vec3 h = normalize(normalize(uSunDir) + v);
  c += uSunCol * pow(max(h.y, 0.0), 120.0) * (0.6 + n) * (1.0 - fl.r);
  c = mix(c, uSkyCol * (1.0 - uNight * 0.85), 0.18);
  float a = smoothstep(1.0, 0.7, across) * 0.92;
  gl_FragColor = vec4(c, a);
}`;
const LINE_VS = /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** level the land under each city so its tile sits flush, blending back into the hills around it */
function padCities(geo, pads) {
  const g = geo.grid, cx = (geo.x1 - geo.x0) / g.hw, cz = (geo.z1 - geo.z0) / g.hh;
  for (const p of pads) {
    const R = p.r, B = p.r + 9;
    const cells = [];
    for (let j = Math.max(0, Math.floor((p.z - B - geo.z0) / cz)); j <= Math.min(g.hh - 1, Math.ceil((p.z + B - geo.z0) / cz)); j++)
      for (let i = Math.max(0, Math.floor((p.x - B - geo.x0) / cx)); i <= Math.min(g.hw - 1, Math.ceil((p.x + B - geo.x0) / cx)); i++) {
        const vx = geo.x0 + (i + 0.5) * cx, vz = geo.z0 + (j + 0.5) * cz, d = Math.hypot(vx - p.x, vz - p.z);
        if (d < B && geo.isLand(vx, vz)) cells.push([i, j, d]);
      }
    const inner = cells.filter((c) => c[2] < R).map(([i, j]) => geo.vertexY(i, j)).sort((a, b) => a - b);
    if (!inner.length) continue;
    const top = Math.max(0.15, inner[Math.floor(inner.length * 0.5)]);
    p.top = top;
    for (const [i, j, d] of cells) {
      const k = j * g.hw + i, y = geo.vertexY(i, j);
      const t = d < R + 0.5 ? 1 : 1 - THREE.MathUtils.smoothstep(d, R + 0.5, B);
      let ny = y + (top - y) * t;
      if (geo.carve[k] < -0.01 && d >= R) ny = Math.min(ny, y); // keep river channels in the blend ring
      geo.carve[k] += ny - y;
    }
  }
}

export function buildLand(scene, geo, quality, pads = []) {
  U.uBox.value.set(geo.x0, geo.z0, geo.x1, geo.z1);
  const rivers = carveRivers(geo);
  const lakes = carveLakes(geo);
  padCities(geo, pads);
  const tNorm = normalTexture(geo);
  const tMask = new THREE.Texture(geo.maskBitmap);
  tMask.flipY = false;
  tMask.magFilter = tMask.minFilter = THREE.LinearFilter;
  tMask.generateMipmaps = false;
  tMask.needsUpdate = true;
  const tAlbedo = new THREE.Texture(geo.albedoBitmap);
  tAlbedo.flipY = false;
  tAlbedo.colorSpace = THREE.SRGBColorSpace;
  tAlbedo.anisotropy = 8;
  tAlbedo.needsUpdate = true;

  const group = new THREE.Group();
  scene.add(group);
  const terrain = new THREE.Mesh(terrainGeometry(geo, quality === 'low' ? 3 : 2), terrainMaterial(geo, tNorm, tMask, tAlbedo));
  terrain.receiveShadow = terrain.castShadow = true;
  terrain.name = 'terrain';
  group.add(terrain);

  const { walls, bottom, shadow, ring } = buildWalls(geo);
  group.add(walls, bottom, shadow);

  const seaGeo = new THREE.PlaneGeometry(geo.x1 - geo.x0, geo.z1 - geo.z0, 8, 16);
  seaGeo.rotateX(-Math.PI / 2);
  seaGeo.translate((geo.x0 + geo.x1) / 2, 0, (geo.z0 + geo.z1) / 2);
  const seaMat = new THREE.ShaderMaterial({
    vertexShader: SEA_VS, fragmentShader: SEA_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...U, tNorm: { value: tNorm }, tMask: { value: tMask } },
  });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.renderOrder = 1;
  sea.name = 'sea';
  group.add(sea);

  // rivers and lakes
  const riverMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VS, fragmentShader: RIVER_FS, transparent: true, depthWrite: false,
    uniforms: { ...U, uSpeed: { value: 0.35 } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const riverGeo = merge(rivers.map((r) => ribbon(r.pts, r.w, { taper: 1 })));
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.renderOrder = 2;
  group.add(riverMesh);
  const lakeMat = new THREE.MeshStandardMaterial({ color: '#2f7f8a', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const lakeMeshes = lakes.map((lk) => {
    const g = new THREE.ShapeGeometry(lk.shape, 4);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, lakeMat);
    m.position.y = lk.level + 0.06;
    m.renderOrder = 2;
    group.add(m);
    return m;
  });

  // lines drawn on the land
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const borderMat = flat('#f6e7b8', 0);
  const borders = new THREE.Mesh(merge(geo.borders.map((l) => ribbon(geo.resample(geo.line(l, 0), 1.5, 0.35), 0.45))), borderMat);
  borders.renderOrder = 3;
  const countryMat = flat('#d6b778', 0);
  const country = new THREE.Mesh(merge(geo.country.map((l) => ribbon(geo.resample(geo.line(l, 0), 1.5, 0.4), 0.7))), countryMat);
  country.renderOrder = 3;
  const roadMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    uniforms: { uNight: U.uNight, uOp: { value: 0.85 } },
    fragmentShader: `varying vec2 vUv; uniform float uNight, uOp; void main(){ float e = smoothstep(0.0, 0.25, min(vUv.y, 1.0 - vUv.y));
      vec3 c = mix(vec3(0.78, 0.7, 0.56), vec3(0.95, 0.72, 0.38) * 0.55, uNight); gl_FragColor = vec4(c, e * uOp * (0.75 - uNight * 0.25)); }`,
  });
  const majors = geo.roads.filter((r) => r.r <= 8);
  const roads = new THREE.Mesh(merge(majors.map((r) => ribbon(geo.resample(geo.line(r.pts, 0), 1.6, 0.3), r.t.includes('Major') ? 0.55 : 0.4))), roadMat);
  roads.renderOrder = 3;
  const railMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    uniforms: { uNight: U.uNight, uOp: { value: 0.9 } },
    fragmentShader: `varying vec2 vUv; uniform float uNight, uOp; void main(){ float tie = step(0.5, fract(vUv.x * 2.2));
      float rail = step(abs(abs(vUv.y - 0.5) - 0.28), 0.08);
      vec3 c = mix(vec3(0.36, 0.3, 0.26), vec3(0.22, 0.2, 0.2), rail);
      float a = max(rail, tie * 0.75) * uOp * (1.0 - uNight * 0.4);
      gl_FragColor = vec4(c, a); }`,
  });
  const rails = new THREE.Mesh(merge(geo.rails.map((l) => ribbon(geo.resample(geo.line(l, 0), 1.2, 0.32), 0.42))), railMat);
  rails.renderOrder = 3;
  group.add(borders, country, roads, rails);

  return {
    group, terrain, walls, sea, riverMesh, lakeMeshes, borders, country, roads, rails, rivers, lakes, ring,
    textures: { tNorm, tMask, tAlbedo },
    setAdmin(v) {
      borderMat.opacity = 0.85 * v;
      countryMat.opacity = 0.9 * v;
      borders.visible = country.visible = v > 0.01;
    },
  };
}
