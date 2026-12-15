// The slab: islands, beaches and the floor of the sea in half-unit voxels, cut square at the
// edges so the layers of sand and rock show on every side, with a frame of pearl and gold
// beneath. Also the height and flag maps that everything else asks about the ground.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, GOFF, hash2, noise2, fbm } from './voxel.js';
import { height as layoutHeight, kind, K, LO, HI, WORLD, SEA, TIDE, FLOOR, ISLES, isleAt } from './layout.js';

export { LO, HI, SEA, TIDE, FLOOR };
export const N = WORLD;
export const MID = 0;

export const H = new Float32Array(N * N); // ground or sea floor, per unit cell
export const D = new Float32Array(N * N); // what feet touch: ground, decks, floors
export const KIND = new Uint8Array(N * N);
export const occ = new Uint8Array(N * N); // 1: keep plants out, 2: path or building
export const solid = new Uint8Array(N * N); // 1: walls, piers, hulls: no boat or walker passes
const at = (x, z) => Math.min(N - 1, Math.max(0, Math.floor(x - LO))) + N * Math.min(N - 1, Math.max(0, Math.floor(z - LO)));
const inside = (x, z) => x >= LO && z >= LO && x < HI && z < HI;
export const terrainY = (x, z) => (inside(x, z) ? H[at(x, z)] : FLOOR);
export const groundY = (x, z) => (inside(x, z) ? D[at(x, z)] : FLOOR);
export const kindAt = (x, z) => KIND[at(x, z)];
export const isOcc = (x, z) => (inside(x, z) ? occ[at(x, z)] : 1);
export const isSolid = (x, z) => !inside(x, z) || solid[at(x, z)] === 1;
/** dry land at the present tide */
export const isLand = (x, z, sea = G.uSea.value) => !inside(x, z) || H[at(x, z)] > sea - 0.3;
export const slopeAt = (x, z, r = 2) => Math.max(Math.abs(terrainY(x + r, z) - terrainY(x - r, z)), Math.abs(terrainY(x, z + r) - terrainY(x, z - r))) / (2 * r);
export function block(x, z, r, v = 1) {
  for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.5 && inside(x + i, z + j)) occ[at(x + i, z + j)] = v;
}
export function blockBox(x0, z0, x1, z1, v = 1) {
  for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, z)) occ[at(x + 0.5, z + 0.5)] = Math.max(occ[at(x + 0.5, z + 0.5)], v);
}
export function solidBox(x0, z0, x1, z1, v = 1) {
  for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, z)) solid[at(x + 0.5, z + 0.5)] = v;
}
/** raise the walking surface for decks and piers; fn(x, z) -> y */
export function floorBox(x0, z0, x1, z1, fn) {
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) if (inside(x + 0.5, z + 0.5)) D[at(x + 0.5, z + 0.5)] = typeof fn === 'function' ? fn(x + 0.5, z + 0.5) : fn;
}
export { isleAt, kind, K };

// ---------------------------------------------------------------- colours
const P = (...a) => a.map((c) => pal(c));
export const T = {
  sand: P('#f6e4b8', '#f2ddb0', '#f8e9c4', '#efd9a8'), wet: P('#d9c492', '#d1ba86', '#dfcb9c'),
  bed: P('#ece0c2', '#e5d8b8', '#f1e7cc', '#ddd0ae'), bedD: P('#d6caa9', '#cdbf9d', '#dcd1b4'), ripple: pal('#f6eed8'),
  weed: P('#93a87e', '#869d72', '#9db386'), reef: P('#c9b3a3', '#bba293', '#d6c0ae', '#b39486'), coralline: P('#e09a94', '#d98a8c', '#e8b0a0'),
  lagoon: P('#f6f0da', '#efe6cb'), shell: P('#fff8f0', '#f4c7c3', '#fbe7d4'),
  grass: P('#73a74c', '#67994a', '#80b359', '#5c8c40'), forest: P('#4c7e36', '#406f30', '#57893c', '#375f2a'),
  rock: P('#8f8a7f', '#7c776c', '#a29d91', '#6e6a61'), cliff: P('#a09281', '#8a7d6c', '#b3a48f'),
  town: P('#bba07c', '#b0946f', '#c4aa86'), road: P('#a59a8a', '#9a8f80', '#b0a696'), pave: P('#cfc7b6', '#c5bdab', '#d8d1c1'),
  mud: P('#6f5a3e', '#655137', '#7a6446'), stream: P('#7fc4c0', '#6fb8b6'),
  soil: P('#8f6a45', '#7f5d3c'), sub: P('#e6d3a6', '#dcc596'),
  st1: P('#e9d9b0', '#e2cfa2'), st2: P('#d4b07a', '#c9a46e'), st3: P('#a8714a', '#9b6642'), st4: P('#77716a', '#6a645e'), st5: P('#4f4a46', '#45413e'),
  fossil: pal('#fbf5e6'), pearl: pal('#f4eee6', { m: 0.3 }),
};
const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

/** colour of the surface voxel of a column */
function paint(x, z, h, k, i, j) {
  const q = hash2(i >> 1, j >> 1, 5), q1 = hash2(i, j, 6);
  switch (k) {
    case K.SAND: return h < SEA + 0.9 ? pick(T.wet, q) : pick(T.sand, q * 0.7 + q1 * 0.3);
    case K.DEEP: {
      // long ripples in the sand of the floor
      const r = Math.sin(x * 0.9 + z * 0.35 + noise2(x / 6, z / 6, 3) * 3);
      if (r > 0.82) return T.ripple;
      return h < -30 ? pick(T.bedD, q) : pick(T.bed, q);
    }
    case K.WEED: return pick(T.weed, q);
    case K.REEF: return noise2(x / 2.5, z / 2.5, 7) > 0.62 ? pick(T.coralline, q1) : pick(T.reef, q);
    case K.LAGOON: return pick(T.lagoon, q);
    case K.SHELL: return q1 > 0.86 ? pick(T.shell, hash2(i, j, 9)) : pick(T.bed, q);
    case K.GRASS: return pick(T.grass, q * 0.6 + fbm(x / 9, z / 9, 4, 2) * 0.4);
    case K.FOREST: return pick(T.forest, q * 0.5 + fbm(x / 7, z / 7, 5, 2) * 0.5);
    case K.ROCK: return pick(T.rock, q);
    case K.CLIFF: return pick(T.cliff, q);
    case K.TOWN: return pick(T.town, q);
    case K.ROAD: return pick(T.road, q);
    case K.MUD: return pick(T.mud, q);
    case K.STREAM: return pick(T.stream, q);
    default: return pick(T.sand, q);
  }
}
/** what lies under the surface voxel, by depth below it */
function under(k, dep, y, i, j, edge) {
  if (edge) {
    // the cut side of the slab: bands of sand, ochre, red earth and dark rock
    const g = hash2((i + j) >> 1, y >> 1, 8), w = noise2((i + j) / 9, y / 3, 91), t = y / 2 + (fbm((i + j) / 30, 1, 55, 2) - 0.5) * 6;
    if (dep < 2) return k === K.GRASS || k === K.FOREST ? pick(T.soil, g) : 0;
    if (w > 0.93) return T.fossil;
    if (t > -14) return pick(t > -4 ? T.sub : T.st1, g);
    if (t > -26) return pick(T.st2, g);
    if (t > -38) return pick(T.st3, g);
    if (t > -50) return pick(T.st4, g);
    return pick(T.st5, g);
  }
  if (k === K.GRASS || k === K.FOREST) return dep < 4 ? T.soil[0] : T.rock[1];
  if (k === K.ROCK || k === K.CLIFF) return T.rock[(dep + y) & 3];
  if (k === K.REEF) return T.reef[dep & 3];
  return dep < 5 ? T.sub[dep & 1] : T.st2[0];
}

export function buildTerrain(scene, { paintAt } = {}) {
  // ---- per unit cell: heights and kinds for the queries
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N, h = layoutHeight(x, z);
    H[n] = D[n] = h;
    KIND[n] = kind(x, z, h);
    if (h < SEA + TIDE) occ[n] = 1;
    if (h < SEA - TIDE - 0.4) solid[n] = 2; // water: boats may pass, walkers not
  }

  // ---- the crust in half units, one mesh per tile so far tiles can be culled
  const M = N * 2, hh = new Int16Array(M * M), kk = new Uint8Array(M * M), cc = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = (i + 0.5) / 2 + LO, z = (j + 0.5) / 2 + LO, h = layoutHeight(x, z);
    hh[i + j * M] = Math.round(h * 2);
    const k = kind(x, z, h);
    kk[i + j * M] = k;
    cc[i + j * M] = (paintAt && paintAt(x, z, h, k)) || paint(x, z, h, k, i, j);
  }
  const col = (i, j) => hh[Math.min(M - 1, Math.max(0, i)) + Math.min(M - 1, Math.max(0, j)) * M];
  const mat = voxMat(0.5, ['PUDDLE']);
  const TS = 64, group = new THREE.Group();
  group.name = 'terrain';
  for (let tj = 0; tj < M; tj += TS) for (let ti = 0; ti < M; ti += TS) {
    let lo = 1e9, hi = -1e9;
    const edgeTile = ti === 0 || tj === 0 || ti + TS >= M || tj + TS >= M;
    for (let j = tj - 1; j <= tj + TS; j++) for (let i = ti - 1; i <= ti + TS; i++) {
      const h = col(i, j);
      hi = Math.max(hi, h);
      lo = Math.min(lo, h - 6);
    }
    if (edgeTile) lo = FLOOR * 2;
    const x0 = ti + LO * 2, z0 = tj + LO * 2;
    const v = new Vox(x0, lo, z0, x0 + TS, hi + 1, z0 + TS), step = v.nx * v.nz;
    // fill the tile and the ring of padding round it, so no faces appear at the seams
    for (let j = tj - 1; j <= tj + TS; j++) for (let i = ti - 1; i <= ti + TS; i++) {
      if (i < 0 || j < 0 || i >= M || j >= M) continue;
      const h = col(i, j), n = i + j * M, k = kk[n];
      const edge = i === 0 || j === 0 || i === M - 1 || j === M - 1;
      // deep enough that no gap opens on a steep slope
      const base = edge ? FLOOR * 2 : Math.max(lo, Math.min(h - 3, col(i - 1, j), col(i + 1, j), col(i, j - 1), col(i, j + 1)) - 1);
      let o = v.idx(i + LO * 2, base, j + LO * 2);
      for (let y = base; y < h; y++, o += step) {
        const dep = h - 1 - y;
        v.data[o] = dep === 0 ? cc[n] : under(k, dep, y, i, j, edge) || cc[n];
      }
    }
    const geo = meshVox(v, 0.5, { bottom: false });
    if (!geo.index || !geo.index.count) continue;
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    m.name = 'terrain';
    group.add(m);
  }
  scene.add(group);

  // ---- a frame beneath the slab: pearl white, a line of gold, a band of deep blue
  const W2 = N / 2, frame = new THREE.Group();
  frame.name = 'frame';
  const pearl = new THREE.MeshStandardMaterial({ color: '#f3efe6', metalness: 0.1, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9b867', metalness: 0.9, roughness: 0.28 });
  const blue = new THREE.MeshStandardMaterial({ color: '#163a5c', metalness: 0.2, roughness: 0.45 });
  const bar = (y, h, out, m) => {
    for (let s = 0; s < 4; s++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(N + out * 2, h, out + 1.5), m), a = (s * Math.PI) / 2, d = W2 + out / 2 - 0.75;
      p.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
      p.rotation.y = a;
      p.castShadow = p.receiveShadow = true;
      frame.add(p);
    }
  };
  bar(FLOOR - 3, 6, 3, pearl);
  bar(FLOOR - 0.4, 1, 4.2, gold);
  bar(FLOOR - 6.4, 1, 4.2, gold);
  bar(FLOOR - 4.2, 1.6, 3.6, blue);
  // a row of small pearls along the blue band
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshStandardMaterial({ color: '#fbf7ef', metalness: 0.35, roughness: 0.18 }), 4 * 80), d = new THREE.Object3D();
  for (let s = 0, m = 0; s < 4; s++) for (let i = 0; i < 80; i++) {
    const a = (s * Math.PI) / 2, t = (i - 39.5) * 4;
    d.position.set(Math.sin(a) * (W2 + 4.35) + Math.cos(a) * t, FLOOR - 4.2, Math.cos(a) * (W2 + 4.35) - Math.sin(a) * t);
    d.updateMatrix();
    beads.setMatrixAt(m++, d.matrix);
  }
  frame.add(beads);
  const underside = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), pearl);
  underside.position.y = FLOOR - 6;
  frame.add(underside);
  scene.add(frame);
  return group;
}

/** height textures: the ground (sea surface where it is lower) and the floor of the sea */
export function bakeGround() {
  const g = new Uint8Array(N * N), b = new Uint8Array(N * N);
  for (let n = 0; n < N * N; n++) {
    g[n] = Math.max(0, Math.min(255, Math.round(Math.max(SEA, D[n]) + GOFF)));
    b[n] = Math.max(0, Math.min(255, Math.round((H[n] + GOFF) * 2) / 2 * 1));
  }
  const tex = (a) => {
    const t = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    t.unpackAlignment = 1;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  G.uGround.value = tex(g);
  G.uBed.value = tex(b);
}

/** look straight down once and remember the highest roof over every point of the slab */
export function bakeRoofs(renderer, scene, names) {
  const S = 1024, W2 = N / 2, rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.OrthographicCamera(-W2, W2, W2, -W2, 1, 400);
  cam.position.set(0, 300, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vY; void main(){ mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      vec4 w = mm * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.y *= -1.0; }`,
    fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }',
  });
  const hidden = [];
  scene.traverse((o) => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.visible) return;
    if (!names.includes(o.name)) (o.visible = false), hidden.push(o);
  });
  const old = scene.overrideMaterial;
  scene.overrideMaterial = m;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0, 1);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = old;
  for (const o of hidden) o.visible = true;
  m.dispose();
  G.uRoof.value = rt.texture;
}
