// 320 x 320 voxel plain of Bagan: sandy fields, red earth, cracked flats, dirt roads,
// the Irrawaddy with its beaches, a far hill, and the cut-away strata in a gilt frame.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, noise2, hash2, G } from './voxel.js';

// ---------------------------------------------------------------- layout (1 unit = 1 terrain voxel; +x east, +z south)
export const N = 320;
export const HALF = 160;
export const ANANDA = { x: 0, z: 0, hw: 55, wall: 64, h: 12 };
export const LM = {
  dhamma: { x: 118, z: 32, r: 31, h: 12 },
  sula: { x: 114, z: -52, r: 22, h: 13 },
  that: { x: -114, z: 44, r: 25, h: 12 },
  sanda: { x: -38, z: 116, r: 24, h: 12 },
  zigon: { x: 40, z: -118, r: 27, h: 11 },
};
export const FIELD = { x: 116, z: -118, r: 25, h: 12 };
export const HILL = { x: -142, z: -140, h: 27 };
export const WATER = 5.6;
/** where the river pours off the western edge of the slab; z range filled in by buildWater */
export const FALL = { x: -160, z0: 0, z1: 0 };
export const HOUSES = [
  // x, z, quarter turns, variant
  [56, 106, 0, 0], [104, 106, 0, 1], [128, 107, 0, 0], [149, 106, 0, 2],
  [50, 138, 2, 1], [74, 139, 2, 2], [98, 138, 2, 0], [122, 139, 2, 1], [146, 139, 2, 0],
];
const LOOP = 77, LC = 22; // square ring road with rounded corners
export const ringRoad = (R, c = LC) => {
  const p = [];
  for (let q = 0; q < 4; q++)
    for (let i = 0; i <= 6; i++) {
      const a = (q + i / 6) * (Math.PI / 2);
      const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      p.push([sx * (R - c) + Math.cos(a) * c, sz * (R - c) + Math.sin(a) * c]);
    }
  return p;
};
const loopPts = ringRoad(LOOP);
export const ROADS = [
  { w: 5, pts: [...loopPts, loopPts[0]] },
  { w: 3, pts: [[70, 70], [79, 92], [82, 122]] },
  { w: 3.4, pts: [[12, 124], [40, 122], [82, 122], [120, 123], [162, 122]] },
  { w: 2.4, pts: [[0, 64], [0, 80], [4, 104], [12, 124]] },
  { w: 2.2, pts: [[4, 104], [-12, 113]] },
  { w: 2.4, pts: [[-64, 0], [-80, 0]] },
  { w: 2.4, pts: [[64, 0], [80, 0]] },
  { w: 2.4, pts: [[0, -64], [0, -80]] },
  { w: 2.4, pts: [[-78, 30], [-88, 42]] },
  { w: 2.4, pts: [[80, 24], [87, 30]] },
  { w: 2.4, pts: [[79, -44], [92, -52]] },
  { w: 2.6, pts: [[70, -70], [88, -90], [100, -104]] },
  { w: 2.4, pts: [[26, -79], [34, -92]] },
  { w: 2.2, pts: [[-70, -70], [-80, -78], [-84, -82]] },
  { w: 2.8, pts: [[-72, 68], [-98, 92], [-128, 100], [-162, 104]] },
];
export const RIVER = [[-182, 62], [-152, 2], [-129, -50], [-96, -95], [-44, -125], [-4, -151], [14, -182]];
const RW = 17;

const FLATS = [
  ...Object.values(LM).map((l) => ({ x: l.x, z: l.z, a: l.r + 2, b: l.r + 15, h: l.h })),
  { x: FIELD.x, z: FIELD.z, a: FIELD.r, b: FIELD.r + 14, h: FIELD.h },
];
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function segDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function roadDist(x, z) {
  let best = 99;
  for (const r of ROADS) for (let i = 0; i + 1 < r.pts.length; i++) best = Math.min(best, segDist(x, z, r.pts[i], r.pts[i + 1]) - r.w);
  return best;
}
/** signed distance to the waterline (negative = river) */
export function riverDist(x, z) {
  let d = 999;
  for (let i = 0; i + 1 < RIVER.length; i++) d = Math.min(d, segDist(x, z, RIVER[i], RIVER[i + 1]));
  return d - RW - (fbm(x / 26, z / 26, 71, 2) - 0.5) * 11;
}

function rawHeight(x, z) {
  let h = 12 + (fbm(x / 58, z / 58, 3) - 0.5) * 9 + (fbm(x / 19, z / 19, 9, 3) - 0.5) * 3;
  const c = Math.hypot(x - HILL.x, z - HILL.z);
  if (c < 60) h += (HILL.h - 12) * Math.pow(0.5 + 0.5 * Math.cos((Math.PI * c) / 60), 1.1) * (0.85 + 0.3 * fbm(x / 13, z / 13, 21));
  // compound and monuments stand on level ground
  const sq = Math.max(Math.abs(x), Math.abs(z));
  if (sq < 96) h = ANANDA.h + (h - ANANDA.h) * smooth(70, 96, sq);
  for (const f of FLATS) {
    const q = Math.hypot(x - f.x, z - f.z);
    if (q < f.b) h = f.h + (h - f.h) * smooth(f.a, f.b, q);
  }
  if (c < 9) h = HILL.h;
  const d = riverDist(x, z);
  if (d < 0) h = WATER - 1.1 - Math.min(2.6, -d * 0.3);
  else if (d < 20) h = WATER + 0.7 + (h - WATER - 0.7) * smooth(1, 20, d);
  return h;
}

export const H = new Int16Array(N * N);
export const occ = new Uint8Array(N * N); // 1: keep plants out, 2: road
export const solid = new Uint8Array(N * N); // 1: walls for the walking camera
const at = (x, z) => Math.min(N - 1, Math.max(0, Math.floor(x + HALF))) + N * Math.min(N - 1, Math.max(0, Math.floor(z + HALF)));
export const isOcc = (x, z) => occ[at(x, z)];
export const isSolid = (x, z) => Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2 || solid[at(x, z)];
export function block(x, z, r, v = 1) {
  for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.5) occ[at(x + i, z + j)] = v;
}
export function solidBox(x0, z0, x1, z1, v = 1) {
  for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) solid[at(x + 0.5, z + 0.5)] = v;
}
export const terrainY = (x, z) => H[at(x, z)];
export const groundY = terrainY;

/** crack network: distance between the two nearest jittered feature points */
function crack(x, z) {
  const cx = Math.floor(x / 7), cz = Math.floor(z / 7);
  let a = 99, b = 99;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const px = (cx + i + hash2(cx + i, cz + j, 61)) * 7, pz = (cz + j + hash2(cx + i, cz + j, 62)) * 7;
      const d = Math.hypot(x - px, z - pz);
      if (d < a) (b = a), (a = d);
      else if (d < b) b = d;
    }
  return b - a;
}

export function buildTerrain(scene) {
  const f = new Float32Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) f[i + k * N] = rawHeight(i - HALF + 0.5, k - HALF + 0.5);
  for (const [hx, hz] of HOUSES) {
    const h = Math.round(f[at(hx, hz)]);
    for (let j = -13; j <= 13; j++)
      for (let i = -13; i <= 13; i++) {
        const x = hx + i, z = hz + j;
        if (x < -HALF || z < -HALF || x >= HALF || z >= HALF) continue;
        const n = at(x, z);
        f[n] = h + (f[n] - h) * smooth(9, 13, Math.max(Math.abs(i), Math.abs(j)));
      }
    block(hx, hz, 10);
  }
  for (let n = 0; n < f.length; n++) H[n] = Math.round(f[n]);

  const rd = new Float32Array(N * N), vd = new Float32Array(N * N);
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = k - HALF + 0.5, n = i + k * N;
      rd[n] = roadDist(x, z);
      vd[n] = riverDist(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) < ANANDA.wall + 3) occ[n] = 1;
      for (const l of Object.values(LM)) if (Math.hypot(x - l.x, z - l.z) < l.r + 3) occ[n] = 1;
      if (Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.r + 1) occ[n] = 1;
      if (Math.hypot(x - HILL.x, z - HILL.z) < 9) occ[n] = 1;
      if (rd[n] < 0.8) occ[n] = 2;
      if (vd[n] < 2.5) (occ[n] = 1), vd[n] < 0 && (solid[n] = 1);
    }

  // ---- colours
  const P = (...a) => a.map((c) => pal(c));
  const sand = P('#d6ab66', '#cfa25c', '#ddb672', '#c99a55');
  const red = P('#b9774a', '#ad6b41', '#c38456');
  const dust = P('#e2c48c', '#dabb80', '#e8cd9a'); // roads
  const rut = P('#c9a468', '#c29b5f');
  const grass = P('#a9a552', '#98984a', '#b8ae5c');
  const green = P('#7f9444', '#728a3e');
  const beach = P('#ecd6a4', '#e3ca93');
  const wetS = P('#a88a58');
  const bed = P('#5e6a4a');
  const crk = pal('#8d5f36');
  const rock = P('#9c8b74', '#8b7b66', '#b09f86');
  const pave = P('#e2d3b4', '#d3c19d', '#eadfc6');
  const trim = pal('#a5613f');
  const s1 = P('#c9a368', '#bd965c', '#d2ae74'); // surface sand
  const s2 = P('#955640', '#884c38', '#a26049'); // red clay
  const s3 = P('#97826a', '#87745e', '#a5917a', '#776654'); // sandstone
  const s4 = P('#4b4048', '#40363f', '#584b52'); // dark base
  const pot = pal('#d98a5a'), gem = pal('#e8c25a', { m: 0.7 });
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

  const Y0 = -28;
  const v = new Vox(-HALF, Y0, -HALF, HALF, 44, HALF);
  const step = v.nx * v.nz;
  const yardW = ANANDA.wall - 1;
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const n = i + k * N, h = H[n], x = i - HALF, z = k - HALF;
      const r = hash2(i, k, 5);
      const r2 = hash2(i >> 1, k >> 1, 6); // paired cells merge into larger quads
      const patch = fbm(x / 24, z / 24, 41, 3), moist = fbm(x / 33, z / 33, 141, 3);
      const sq = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
      const fd = Math.hypot(x - FIELD.x, z - FIELD.z);
      const slope = Math.max(Math.abs(h - H[Math.max(0, i - 1) + k * N]), Math.abs(h - H[i + Math.max(0, k - 1) * N]));
      let lm = 99;
      for (const l of Object.values(LM)) lm = Math.min(lm, Math.max(Math.abs(x + 0.5 - l.x), Math.abs(z + 0.5 - l.z)) - l.r + 4);
      let c;
      if (vd[n] < 0) c = bed[0];
      else if (vd[n] < 1.3) c = wetS[0];
      else if (vd[n] < 7.5 + patch * 5) c = beach[r2 < 0.5 ? 0 : 1];
      else if (sq < yardW) {
        // temple courtyard: swept sand with paved processional axes
        const ax = Math.min(Math.abs(x + 0.5), Math.abs(z + 0.5));
        if (ax < 7) c = ax > 6 ? trim : pave[((x >> 2) + (z >> 2)) & 1 ? 0 : 1];
        else if (sq > yardW - 4) c = pave[2];
        else c = patch > 0.56 ? pick(grass, r2) : pick(sand, r2 * 0.7);
      } else if (lm < 0) c = lm > -1 ? trim : lm > -5 ? pave[((x >> 1) + (z >> 1)) & 1 ? 0 : 1] : pick(sand, r2);
      else if (fd < FIELD.r) c = Math.abs(fd - FIELD.r + 2) < 0.7 ? beach[0] : patch < 0.5 ? pick(grass, r2) : pick(sand, r2);
      else if (rd[n] < 0) c = rd[n] < -1 && Math.abs(Math.abs(rd[n] + 2.4) - 0.9) < 0.45 ? pick(rut, r) : pick(dust, r2);
      else if (rd[n] < 1 && r < 0.5) c = pick(dust, r);
      else if (slope >= 3) c = pick(rock, r);
      else if (patch < 0.4 && moist < 0.52) {
        c = crack(x, z) < 0.75 ? crk : pick(red, r2);
      } else if (moist > 0.56) c = r < 0.3 ? pick(green, r2) : pick(grass, r2);
      else if (moist > 0.47 && r < 0.42) c = pick(grass, r2);
      else c = pick(sand, r2);

      const border = i === 0 || k === 0 || i === N - 1 || k === N - 1;
      const wob = border ? (fbm((i + k * 1.7) / 24, 4.2, 55, 3) - 0.5) * 7 : 0;
      let o = v.idx(x, Y0, z);
      for (let y = Y0; y < h; y++, o += step) {
        const dep = h - 1 - y;
        let m;
        if (dep === 0) m = c;
        else if (!border) m = dep < 3 ? s1[0] : s2[0];
        else {
          const q = hash2((i + k) >> 1, y, 8), st = noise2((i + k) / 3, y / 2.2, 91), a = y - wob;
          if (dep < 4) m = pick(s1, q);
          else if (a > -3) m = st > 0.9 ? pot : st > 0.84 ? s3[2] : pick(s2, (a / 3 + 40 + q * 0.4) % 1);
          else if (a > -15) m = s3[Math.abs(Math.floor(a / 2 + q * 0.6)) % 4];
          else m = st > 0.94 ? gem : st > 0.84 ? s3[3] : pick(s4, q);
        }
        v.data[o] = m;
      }
    }
  const mesh = new THREE.Mesh(meshVox(v, 1), voxMat(1));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // ---- gilt frame around the foot of the slab
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.9, roughness: 0.32 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#6d4724', metalness: 0.75, roughness: 0.45 });
  const frame = new THREE.Group();
  frame.name = 'frame';
  const bar = (y, h, out, m) => {
    const L = N + out * 2;
    for (let s = 0; s < 4; s++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(L, h, out + 1.5), m);
      const a = (s * Math.PI) / 2, d = HALF + out / 2 - 0.75;
      b.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
      b.rotation.y = a;
      b.castShadow = b.receiveShadow = true;
      frame.add(b);
    }
  };
  bar(-30.5, 5, 3, bronze);
  bar(-27.4, 1.2, 4, gold);
  bar(-33.4, 1.2, 4, gold);
  const studs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 1.8, 0.8), gold, 4 * 40);
  const d = new THREE.Object3D();
  for (let s = 0, n = 0; s < 4; s++)
    for (let i = 0; i < 40; i++) {
      const a = (s * Math.PI) / 2, t = (i - 19.5) * 8;
      d.position.set(Math.sin(a) * 163.2 + Math.cos(a) * t, -30.5, Math.cos(a) * 163.2 - Math.sin(a) * t);
      d.rotation.set(0, a, Math.PI / 4);
      d.updateMatrix();
      studs.setMatrixAt(n++, d.matrix);
    }
  frame.add(studs);
  const under = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), bronze);
  under.position.y = -33;
  frame.add(under);
  scene.add(frame);

  // ---- ground-height texture (light pools, particles, volumetric mist)
  const g = new Uint8Array(N * N);
  for (let n = 0; n < g.length; n++) g[n] = Math.max(vd[n] < 0 ? Math.round(WATER) : 0, H[n]);
  const t = new THREE.DataTexture(g, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  G.uGround.value = t;

  const water = buildWater(vd);
  scene.add(water.mesh, water.fall);
  return { mesh, water };
}

// ---------------------------------------------------------------- the Irrawaddy
function buildWater(vd) {
  const pos = [], flow = [], idx = [];
  const quad = (a, b, c, d, depth) => {
    const n = pos.length / 3;
    for (const p of [a, b, c, d]) pos.push(...p), flow.push(depth);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const wet = (i, k) => i >= 0 && k >= 0 && i < N && k < N && vd[i + k * N] < 0.6;
  for (let k = 0; k < N; k++) {
    let s = -1;
    for (let i = 0; i <= N; i++) {
      const w = wet(i, k);
      if (w && s < 0) s = i;
      if (!w && s >= 0) {
        quad([s - HALF, WATER, k - HALF + 1], [i - HALF, WATER, k - HALF + 1], [i - HALF, WATER, k - HALF], [s - HALF, WATER, k - HALF], 0);
        s = -1;
      }
    }
  }
  // cut face where the river leaves the slab (the other end is closed by the spring's bluff)
  for (let i = 0; i < N; i++) {
    const a = i - HALF, h = (k) => H[k];
    if (wet(0, i)) quad([-HALF, h(i * N), a], [-HALF, h(i * N), a + 1], [-HALF, WATER, a + 1], [-HALF, WATER, a], 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(flow, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const u = { uSky: { value: new THREE.Color() }, uGlint: { value: new THREE.Color() } };
  const mat = new THREE.MeshStandardMaterial({ color: '#4d7f86', roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.93 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow, uWet: G.uWet, uWind: G.uWind }, u);
    sh.vertexShader = 'attribute float aSide; varying vec3 vWPos; varying float vSide;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSide = aSide; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vWPos; varying float vSide; uniform float uTime, uSnow, uWet; uniform vec2 uWind; uniform vec3 uSky, uGlint;
       float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
       float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
      ` +
      sh.fragmentShader
        .replace('#include <color_fragment>', /* glsl */ `
          vec2 cp = floor(vWPos.xz * 2.0) / 2.0;
          // the current runs south-west along the bank, towards the falls
          vec2 along = normalize(vec2(-0.62, 0.78)), across = vec2(-along.y, along.x);
          vec2 q = vec2(dot(cp, along) - uTime * 1.5, dot(cp, across));
          float w1 = wn(q * vec2(0.09, 0.34)), w2 = wn(q * vec2(0.22, 0.8) + 7.0 - uTime * 0.12);
          float wave = w1 * 0.6 + w2 * 0.4;
          float crest = smoothstep(0.6, 0.78, wave);
          float tw = step(0.86, wh(cp + floor(uTime * 2.2 + wh(cp) * 7.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uSky, 0.5 + 0.18 * wave);
          diffuseColor.rgb *= 0.82 + wave * 0.34;
          vec3 gl = uGlint * (crest * 0.5 + crest * tw * 1.6 + smoothstep(0.5, 0.75, w1) * 0.16);
          // it quickens and breaks into foam before the edge
          float lip = 1.0 - smoothstep(-160.0, -143.0, cp.x);
          float rush = wn(vec2(cp.x * 0.2 + uTime * 1.9, cp.y * 0.75)) * 0.6 + wn(vec2(cp.x * 0.42 + uTime * 4.0, cp.y * 1.6)) * 0.4;
          float froth = floor(smoothstep(0.72 - lip * 0.34, 0.95 - lip * 0.3, rush) * lip * 4.0 + 0.5) / 4.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.96, 0.98), froth * 0.85);
          // churned white below the spring, calming as it spreads
          vec2 so = cp - vec2(1.2, -160.0);
          float ss = dot(so, vec2(-0.25, 0.968)), se = dot(so, vec2(0.968, 0.25));
          float churn = (1.0 - smoothstep(15.0, 46.0, ss)) * (1.0 - smoothstep(11.0, 20.0, abs(se) - ss * 0.12));
          float boil = wn(vec2(se * 0.5, ss * 0.2 - uTime * 1.5)) * 0.55 + wn(vec2(se * 1.2, ss * 0.5 - uTime * 3.0) + 4.0) * 0.45;
          froth = max(froth, floor(smoothstep(0.8 - churn * 0.55, 0.98 - churn * 0.4, boil) * churn * 4.0 + 0.5) / 4.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.96, 0.98), froth * 0.7);
          // rain rings
          vec2 rc = floor(vWPos.xz / 3.0); float rt = fract(uTime * 1.3 + wh(rc)); vec2 ro = (rc + 0.5 + (vec2(wh(rc + 3.0), wh(rc + 5.0)) - 0.5) * 0.6) * 3.0;
          gl += vec3(0.25, 0.3, 0.34) * uWet * (1.0 - rt) * smoothstep(0.28, 0.0, abs(length(vWPos.xz - ro) - rt * 1.4));
          float ice = smoothstep(0.55, 0.95, uSnow) * smoothstep(0.35, 0.6, wn(cp * 0.2)) * 0.75;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.82, 0.9), ice);
          if (vSide > 0.5) { gl = vec3(0.0); diffuseColor.rgb = mix(vec3(0.12, 0.3, 0.33), vec3(0.3, 0.55, 0.56), smoothstep(1.0, 5.6, vWPos.y)); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gl * (1.0 - ice);');
  };
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.name = 'river';
  return { mesh: m, u, fall: buildFall(wet, u) };
}

/** the river leaves the slab: a stepped voxel curtain that arcs clear of the gilt frame and breaks up into mist */
function buildFall(wet, u) {
  const COLS = [];
  for (let k = 0; k < N; k++) if (wet(0, k)) COLS.push(k);
  FALL.z0 = COLS[0] - HALF;
  FALL.z1 = COLS[COLS.length - 1] + 1 - HALF;
  const DEPTH = 84, pos = [], idx = [];
  const quad = (...p) => {
    const n = pos.length / 3;
    for (const q of p) pos.push(...q);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  // how far out the water has travelled after falling d voxels, per column, in half-voxel steps
  const out = (k, d) => {
    if (!wet(0, k)) return -1;
    const strand = fbm(k / 5, 3.7, 63, 2) * 2.6 + hash2(k, 9, 64) * 0.9 - 1.2;
    return Math.round((1.2 + Math.sqrt(d) * 1.05 + strand * Math.min(1, 0.25 + d / 14)) * 2) / 2;
  };
  for (const k of COLS) {
    const z0 = k - HALF, z1 = z0 + 1;
    for (let d = 0; d < DEPTH; d++) {
      const y1 = WATER - d, y0 = y1 - 1, o = out(k, d), x = FALL.x - o, up = d ? FALL.x - out(k, d - 1) : FALL.x;
      quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]); // outer face
      if (x < up) quad([x, y1, z0], [x, y1, z1], [up, y1, z1], [up, y1, z0]); // step or lip
      for (const [n, z, s] of [[k - 1, z0, 0], [k + 1, z1, 1]]) {
        const nx = Math.min(FALL.x - out(n, d), x + 2.5);
        if (nx <= x) continue;
        const a = [x, y0, z], b = [nx, y0, z], c = [nx, y1, z], e = [x, y1, z];
        s ? quad(a, b, c, e) : quad(b, a, e, c);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#4d7f86', roughness: 0.3, metalness: 0.05, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow }, u);
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vWPos; uniform float uTime, uSnow; uniform vec3 uSky, uGlint;
       float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
       float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
      ` +
      sh.fragmentShader
        .replace('#include <color_fragment>', /* glsl */ `
          vec2 cp = floor(vWPos.zy * 2.0 + 0.01) / 2.0;
          // time since the lip, so the streaks stretch as the water speeds up
          float drop = max(${WATER.toFixed(1)} - cp.y, 0.0), T = sqrt(drop + 0.6) * 1.5;
          float s1 = wn(vec2(cp.x * 0.42, T - uTime * 2.1)), s2 = wn(vec2(cp.x * 1.3 + 9.0, (T - uTime * 2.1) * 2.3));
          float streak = s1 * 0.55 + s2 * 0.45;
          // strands tear apart and dissolve on the way down
          float gone = smoothstep(26.0, ${DEPTH.toFixed(1)}, drop);
          if (wn(vec2(cp.x * 0.8 + 31.0, (T - uTime * 2.1) * 1.7)) * 0.7 + wh(cp + floor(uTime * 9.0)) * 0.3 < gone * 1.05) discard;
          // ragged sides: the outer strands come and go
          float side = min(cp.x - ${FALL.z0.toFixed(1)}, ${FALL.z1.toFixed(1)} - cp.x);
          if (side < wn(vec2(cp.x * 0.2, (T - uTime * 2.1) * 0.9)) * 6.0 * smoothstep(1.0, 30.0, drop)) discard;
          float foam = smoothstep(0.47, 0.74, streak + drop * 0.0028);
          foam = max(foam, 1.0 - smoothstep(0.0, 2.5, drop + s2 * 2.0));
          foam = floor(foam * 4.0 + 0.5) / 4.0;
          vec3 cool = mix(uSky, vec3(0.42, 0.72, 0.86) * max(uSky.g, 0.04) * 1.5, 0.65);
          vec3 deep = mix(diffuseColor.rgb, cool, 0.6) * (0.72 + s1 * 0.3);
          diffuseColor.rgb = mix(deep, vec3(0.82, 0.93, 1.0), 0.1 + foam * 0.74 + gone * 0.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.9, 0.97), uSnow * 0.35);
          // sky light carried by the spray keeps the shaded face as blue as the river
          vec3 gl = cool * (0.12 + foam * 0.16) + uGlint * foam * (0.05 + 0.5 * step(0.95, wh(cp + floor(uTime * 5.0))));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gl;');
  };
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.name = 'waterfall';
  return m;
}
