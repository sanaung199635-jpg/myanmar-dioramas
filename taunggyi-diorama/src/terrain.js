// 256 x 256 voxel highland: temple hill, stair corridor, limestone crag, village
// flats, pond, red-earth roads and the cut-away strata of the floating slab.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, noise2, hash2, G } from './voxel.js';

// ---------------------------------------------------------------- layout (world units, 1 = one terrain voxel)
export const N = 256;
export const HALF = 128;
export const TEMPLE = { x: 0, z: -24, hill: 44, floor: 48, hw: 50 };
export const STAIR = { z0: 26, z1: 100, y0: 48, y1: 12, hw: 8 };
export const PLAZA = { x: 0, z: 108, h: 12 };
export const FIELD = { x: 98, z: 28, r: 21, h: 15 };
export const POND = { x: -97, z: 88, rx: 18, rz: 14, h: 9 };
export const SHRINE = { x: -98, z: -98, h: 47 }; // small pagoda on the crag above town
export const HOUSES = [
  // x, z, quarter turns, variant
  [45, 78, 0, 0], [68, 70, 0, 1], [90, 68, 0, 2], [116, 72, 3, 0],
  [46, 112, 2, 1], [70, 106, 2, 2], [93, 106, 2, 0], [116, 104, 3, 1],
  [-38, 92, 0, 2], [-60, 94, 0, 0], [-44, 119, 2, 0], [-68, 118, 2, 1],
];
export const ROADS = [
  { w: 2.6, pts: [[14, 108], [34, 97], [56, 91], [80, 88], [100, 86], [104, 70], [101, 48]] },
  { w: 2.2, pts: [[-14, 108], [-34, 106], [-56, 107], [-76, 108], [-92, 110]] },
  { w: 2.0, pts: [[100, 86], [110, 88], [124, 88]] },
  { w: 1.6, pts: [[-56, 107], [-74, 84], [-82, 66], [-84, 40], [-78, 10], [-84, -30], [-92, -62], [-92, -84]] },
];

const FLATS = [
  { x: FIELD.x, z: FIELD.z, a: FIELD.r, b: FIELD.r + 14, h: FIELD.h },
  { x: PLAZA.x, z: PLAZA.z, a: 19, b: 34, h: PLAZA.h },
  { x: SHRINE.x, z: SHRINE.z, a: 7, b: 13, h: SHRINE.h },
];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// three flights of 24 half-steps with two landings
const FLIGHT = (STAIR.z1 - STAIR.z0 - 15) / 3;
export function stairY(z) {
  let t = STAIR.z1 - z;
  if (t <= 0) return STAIR.y1;
  let y = STAIR.y1;
  for (let i = 0; i < 3; i++) {
    if (t < FLIGHT) return y + Math.ceil((t / FLIGHT) * 24) * 0.5;
    y += 12;
    t -= FLIGHT;
    if (t < 7.5) return y;
    t -= 7.5;
  }
  return STAIR.y0;
}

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

function rawHeight(x, z) {
  const dx = Math.max(0, Math.abs(x - TEMPLE.x) - 46);
  const dz = Math.max(0, Math.abs(z - TEMPLE.z) - 46);
  const d = Math.hypot(dx, dz);
  const low = 11 + (fbm(x / 46, z / 46, 3) - 0.5) * 11;
  let h;
  if (d < 5) h = TEMPLE.hill;
  else {
    const t = Math.min(1, (d - 5) / 72);
    const f = 0.5 + 0.5 * Math.cos(Math.PI * Math.pow(t, 0.85));
    h = low + (TEMPLE.hill - low) * f + (fbm(x / 21, z / 21, 9) - 0.5) * 22 * Math.sin(Math.PI * t) * (0.4 + 0.6 * t);
  }
  // Taunggyi = "big mountain": a limestone crag rises behind the town
  const c = Math.hypot(x - SHRINE.x, (z - SHRINE.z) * 0.9);
  if (c < 52) h += (SHRINE.h - 12) * Math.pow(0.5 + 0.5 * Math.cos((Math.PI * c) / 52), 0.85) * (0.82 + 0.36 * fbm(x / 13, z / 13, 21));
  const c2 = Math.hypot(x - 104, z + 104);
  if (c2 < 58) h += 26 * Math.pow(0.5 + 0.5 * Math.cos((Math.PI * c2) / 58), 1.2) * (0.8 + 0.4 * fbm(x / 15, z / 15, 33));
  for (const f of FLATS) {
    const q = Math.hypot(x - f.x, z - f.z);
    if (q < f.b) h = f.h + (h - f.h) * smooth(f.a, f.b, q);
  }
  // keep the ground hugging the underside of the stairway
  if (z > STAIR.z0 - 4 && z < STAIR.z1 + 6) {
    const k = smooth(34, 10.5, Math.abs(x));
    h += (stairY(z) - 1.5 - h) * k;
  }
  const p = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
  if (p < 1) h = POND.h - 1;
  else if (p < 2) h = POND.h + 1 + (h - POND.h - 1) * smooth(1, 2, p);
  return h;
}

export const H = new Int16Array(N * N);
export const occ = new Uint8Array(N * N); // 1: keep trees out, 2: road / paving
const at = (x, z) => Math.min(N - 1, Math.max(0, Math.floor(x + HALF))) + N * Math.min(N - 1, Math.max(0, Math.floor(z + HALF)));
export const isOcc = (x, z) => occ[at(x, z)];
export function block(x, z, r, v = 1) {
  for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.5) occ[at(x + i, z + j)] = v;
}
export const terrainY = (x, z) => H[at(x, z)];
/** walking surface including the temple platform and the stairway */
export function groundY(x, z) {
  if (Math.abs(x - TEMPLE.x) <= TEMPLE.hw && Math.abs(z - TEMPLE.z) <= TEMPLE.hw) return TEMPLE.floor;
  if (Math.abs(x) <= STAIR.hw + 1.5 && z > STAIR.z0 && z < STAIR.z1) return stairY(z);
  return H[at(x, z)];
}

export function buildTerrain(scene) {
  // ---- heights
  const f = new Float32Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) f[i + k * N] = rawHeight(i - HALF + 0.5, k - HALF + 0.5);
  for (const [hx, hz] of HOUSES) {
    const h = Math.round(f[at(hx, hz)]);
    for (let j = -13; j <= 13; j++)
      for (let i = -13; i <= 13; i++) {
        const x = hx + i, z = hz + j;
        if (x < -HALF || z < -HALF || x >= HALF || z >= HALF) continue;
        const q = Math.max(Math.abs(i), Math.abs(j));
        const n = at(x, z);
        f[n] = h + (f[n] - h) * smooth(9, 13, q);
      }
    block(hx, hz, 10);
  }
  for (let n = 0; n < f.length; n++) H[n] = Math.round(f[n]);

  // ---- reserved ground
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = k - HALF + 0.5, n = i + k * N;
      if (Math.abs(x) < 54 && Math.abs(z - TEMPLE.z) < 54) occ[n] = 1;
      if (Math.abs(x) < 14 && z > 20 && z < 122) occ[n] = 1;
      if (Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.r + 1) occ[n] = 1;
      if (Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) < 1.12) occ[n] = 1;
      if (Math.hypot(x - SHRINE.x, z - SHRINE.z) < 8) occ[n] = 1;
      if (roadDist(x, z) < 0) occ[n] = 2;
    }

  // ---- colours
  const grass = ['#6f9a3f', '#648f3a', '#7ba647', '#5a8535'].map((c) => pal(c));
  const forest = ['#4d7433', '#456b30'].map((c) => pal(c));
  const dry = ['#9aa650', '#a8a957'].map((c) => pal(c));
  const rock = ['#8f8c85', '#a09c93', '#7d7a75', '#b1aca1'].map((c) => pal(c));
  const road = ['#b98255', '#c18d60', '#ad774b'].map((c) => pal(c));
  const pave = ['#d8cfbd', '#cbc0ab', '#e3dccd'].map((c) => pal(c));
  const trim = pal('#b5553c');
  const sand = pal('#c9b48a');
  const mud = pal('#5d5238');
  const dirt = ['#7c5636', '#6f4c30', '#875f3c'].map((c) => pal(c));
  const laterite = ['#a3603f', '#975638', '#b06c48'].map((c) => pal(c)); // Shan plateau red earth
  const clay = ['#c08c5c', '#b58153'].map((c) => pal(c));
  const lime = ['#a39c8f', '#958e82', '#b0a99b'].map((c) => pal(c));
  const deep = ['#5f5c62', '#54525a', '#6b676c'].map((c) => pal(c));
  const jade = pal('#4fd19a', { e: 0.35, g: 5 });
  const ruby = pal('#e0435f', { e: 0.35, g: 5 });

  const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
  const Y0 = -42;
  const v = new Vox(-HALF, Y0, -HALF, HALF, 84, HALF);
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const n = i + k * N;
      const h = H[n];
      const x = i - HALF, z = k - HALF;
      const r = hash2(i, k, 5);
      const slope = Math.max(
        Math.abs(h - H[Math.max(0, i - 1) + k * N]), Math.abs(h - H[Math.min(N - 1, i + 1) + k * N]),
        Math.abs(h - H[i + Math.max(0, k - 1) * N]), Math.abs(h - H[i + Math.min(N - 1, k + 1) * N]),
      );
      const patch = fbm(x / 17, z / 17, 41, 3);
      const crag = Math.hypot(x - SHRINE.x, z - SHRINE.z) < 50 && h > 19;
      let c;
      const pd = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
      const fd = Math.hypot(x - FIELD.x, z - FIELD.z);
      const onPlaza = Math.abs(x + 0.5) < 17 && z >= 98 && z < 118;
      if (pd < 1) c = mud;
      else if (pd < 1.12) c = sand;
      else if (onPlaza) {
        const e = Math.min(16.5 - Math.abs(x + 0.5), z - 98, 117 - z);
        c = e < 1 ? trim : pave[((x >> 1) + (z >> 1)) & 1 ? 0 : r < 0.3 ? 2 : 1];
      } else if (fd < FIELD.r) c = Math.abs(fd - 16) < 0.6 || Math.abs(fd - 8) < 0.5 ? pave[2] : patch < 0.5 ? dry[r < 0.5 ? 0 : 1] : grass[r < 0.5 ? 2 : 0];
      else if (occ[n] === 2) c = pick(road, r);
      else if ((crag && (slope >= 2 || patch > 0.5)) || slope >= 4) c = pick(rock, r);
      else if (patch > 0.6) c = pick(forest, r);
      else if (patch < 0.36) c = r < 0.6 ? grass[2] : dry[0];
      else c = pick(grass, r * 0.75 + patch * 0.25);

      const border = i === 0 || k === 0 || i === N - 1 || k === N - 1;
      const inset = Math.min(i, k, N - 1 - i, N - 1 - k);
      const under = Math.round(-19 - Math.min(inset, 46) * 0.28 - noise2(i / 7, k / 7, 77) * 5 - (hash2(i >> 1, k >> 1, 78) > 0.9 ? 3 : 0));
      let o = v.idx(x, under, z);
      const step = v.nx * v.nz;
      const wob = border ? fbm((i + k * 1.7) / 19, 4.2, 55, 3) * 7 : 3;
      for (let y = under; y < h; y++, o += step) {
        const dep = h - 1 - y;
        let m;
        if (dep === 0) m = c;
        else if (crag && slope >= 2) m = rock[(y >> 1) & 3];
        else if (!border) m = dep < 4 ? dirt[0] : y > 2 ? laterite[0] : y > -9 ? lime[0] : deep[0];
        else {
          const q = hash2(i + k * 3, y, 8);
          const stone = noise2((i + k) / 2.6, y / 2.1, 91);
          const a = y - wob * 0.8;
          if (dep === 1 && q < 0.45) m = grass[3];
          else if (dep < 4) m = pick(dirt, q);
          else if (a > 3) m = stone > 0.86 ? pick(lime, q) : pick(laterite, q);
          else if (a > 0.5) m = pick(clay, q);
          else if (a > -9) m = stone > 0.84 ? pick(deep, q) : lime[Math.abs(Math.floor(a / 2 + q * 0.7)) % 3];
          else m = stone > 0.93 ? (q < 0.5 ? jade : ruby) : stone > 0.8 ? pick(lime, q) : pick(deep, q);
        }
        v.data[o] = m;
      }
    }
  const mesh = new THREE.Mesh(meshVox(v, 1), voxMat(1));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // ---- walking-height texture (drives light-pool falloff and rain splashes)
  const g = new Uint8Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) g[i + k * N] = Math.round(groundY(i - HALF + 0.5, k - HALF + 0.5));
  const t = new THREE.DataTexture(g, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  G.uGround.value = t;

  scene.add(buildWater());
  return { mesh };
}

function buildWater() {
  const geo = new THREE.PlaneGeometry(POND.rx * 2.1, POND.rz * 2.1, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#2f6f78', roughness: 0.12, metalness: 0.25 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow, uWet: G.uWet });
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vWPos; uniform float uTime, uSnow, uWet;
       float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
      ` +
      sh.fragmentShader
        .replace('#include <color_fragment>', `
          vec2 cp = floor(vWPos.xz);
          float wv = sin(cp.x * 0.7 + uTime * 0.9) + sin(cp.y * 0.9 - uTime * 0.7) + sin((cp.x + cp.y) * 0.5 + uTime * 0.5);
          float spark = step(0.985 - uWet * 0.05, wh(cp + floor(uTime * 1.5 + wh(cp) * 9.0)));
          float ice = smoothstep(wh(cp) * 0.5 + 0.2, wh(cp) * 0.5 + 0.45, uSnow);
          diffuseColor.rgb *= 1.0 + wv * 0.07;
          diffuseColor.rgb = mix(diffuseColor.rgb + spark * 0.35, vec3(0.62, 0.78, 0.86) + wh(cp) * 0.12, ice);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.35, uSnow);');
  };
  const m = new THREE.Mesh(geo, mat);
  m.position.set(POND.x, POND.h + 0.35, POND.z);
  m.receiveShadow = true;
  return m;
}
