// The slab: the snow range, forest, terraces, shingle banks and the beds of the rivers in
// half-unit voxels, cut square at the edges so the layers of earth and rock show on every
// side, on a frame of Kachin red, black and ivory with a line of gold. Also the height and flag
// maps that everything else asks about the ground.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, G, GOFF, hash2, noise2, fbm } from './voxel.js';
import { height as layoutHeight, kind, K, LO, HI, WORLD, SEA, TIDE, FLOOR } from './layout.js';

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
export { kind, K };

// ---------------------------------------------------------------- colours
const P = (...a) => a.map((c) => pal(c));
export const T = {
  // the shingle of Myitsone: white, grey, buff and dark stones, now and then a green one
  peb: P('#e9e6dc', '#d8d4c8', '#c4bfb2', '#efe8d6', '#b3ada0', '#ddd2b4', '#8d8a84'), pebG: P('#7fae8e', '#5f9a7a'), pebW: P('#b9b2a2', '#a59f91', '#c7c0b0'),
  bed: P('#8f8a7a', '#9c9684', '#7f7a6c', '#a8a290'), bedD: P('#6e6a5e', '#625f55', '#77736a'),
  sand: P('#e8d8b0', '#e0cea2', '#efe2c0'),
  grass: P('#7aae4e', '#6ca246', '#86b95a', '#62943f'), meadow: P('#8fbc5a', '#83b052', '#9ac668', '#79a64a'),
  forest: P('#3f7a34', '#356d2e', '#48863a', '#2e6129'), pine: P('#2f5e34', '#28532e', '#36693a', '#244a29'),
  paddy: P('#9cc75a', '#8fbd50', '#a8d066', '#b5c873'), dyke: P('#8a7350', '#7d6747'),
  rock: P('#8c8a86', '#7a7874', '#9d9b96', '#6c6a66'), cliff: P('#76726c', '#686560', '#85817a'),
  snow: P('#f4f8fc', '#eaf1f8', '#ffffff', '#dfe8f2'),
  town: P('#c2ab88', '#b79f7c', '#cbb593'), plaza: P('#c9a77a', '#bf9c6e', '#d2b286'), road: P('#a39a8c', '#978e80', '#aea698'),
  mud: P('#6f5a3e', '#655137'), stream: P('#8fd0c4', '#7fc6bc'),
  soil: P('#7d5a3a', '#6f5033'), sub: P('#a8845c', '#9c7a52'),
  st1: P('#b58d5e', '#aa8455'), st2: P('#9a6e48', '#8e6441'), st3: P('#7a5a44', '#6e503c'), st4: P('#6a6660', '#5e5a55'), st5: P('#45423f', '#3c3a37'),
  jadeVein: P('#4fa36b', '#3d8d5a'), fossil: pal('#efe6d0'),
};
const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

/** colour of the surface voxel of a column */
function paint(x, z, h, k, i, j) {
  const q = hash2(i >> 1, j >> 1, 5), q1 = hash2(i, j, 6);
  switch (k) {
    case K.SHINGLE: {
      // every stone a voxel or two: mostly pale, a few dark, the odd green one
      if (h < SEA - 0.2) return pick(T.pebW, q1);
      if (q1 > 0.985) return pick(T.pebG, q);
      return pick(T.peb, hash2(i, j, 11));
    }
    case K.BED: return h < -10 ? pick(T.bedD, q1) : pick(T.bed, q1);
    case K.SAND: return pick(T.sand, q);
    case K.GRASS: return pick(T.grass, q * 0.6 + fbm(x / 9, z / 9, 4, 2) * 0.4);
    case K.MEADOW: return pick(T.meadow, q * 0.6 + fbm(x / 9, z / 9, 4, 2) * 0.4);
    case K.FOREST: return pick(T.forest, q * 0.5 + fbm(x / 7, z / 7, 5, 2) * 0.5);
    case K.PINE: return pick(T.pine, q * 0.5 + fbm(x / 7, z / 7, 5, 2) * 0.5);
    case K.PADDY: {
      // terraces of paddy divided by low dykes
      const ex = ((x * 2) % 22 + 22) % 22, ez = ((z * 2 + Math.floor(x / 11) * 5) % 16 + 16) % 16;
      const plot = (((Math.floor(x / 11) * 7 + Math.floor((z * 2 + Math.floor(x / 11) * 5) / 16) * 3) % 4) + 4) % 4;
      return ex < 1 || ez < 1 ? pick(T.dyke, q) : pick(T.paddy, plot / 4 + q * 0.1);
    }
    case K.ROCK: return pick(T.rock, q);
    case K.CLIFF: return pick(T.cliff, q);
    case K.SNOW: return pick(T.snow, q1);
    case K.TOWN: return pick(T.town, q);
    case K.PLAZA: return pick(T.plaza, q);
    case K.ROAD: return pick(T.road, q);
    case K.MUD: return pick(T.mud, q);
    case K.STREAM: return pick(T.stream, q);
    default: return pick(T.grass, q);
  }
}
/** what lies under the surface voxel, by depth below it */
function under(k, dep, y, i, j, edge) {
  if (edge) {
    // the cut side of the slab: soil, river gravel, ochre and red earth, grey rock, dark schist
    // with a seam of green jade in it
    const g = hash2((i + j) >> 1, y >> 1, 8), w = noise2((i + j) / 9, y / 3, 91), t = y / 2 + (fbm((i + j) / 30, 1, 55, 2) - 0.5) * 6;
    if (dep < 2) return k === K.SHINGLE || k === K.BED ? 0 : pick(T.soil, g);
    if (t < -26 && t > -31 && noise2((i + j) / 14, y / 4, 33) > 0.58) return pick(T.jadeVein, g);
    if (w > 0.94) return T.fossil;
    if (t > 4) return pick(t > 30 ? T.st4 : T.sub, g);
    if (t > -8) return pick(T.st1, g);
    if (t > -18) return pick(T.st2, g);
    if (t > -28) return pick(T.st3, g);
    if (t > -34) return pick(T.st4, g);
    return pick(T.st5, g);
  }
  if (k === K.GRASS || k === K.FOREST || k === K.PINE || k === K.MEADOW || k === K.PADDY) return dep < 4 ? T.soil[0] : T.rock[1];
  if (k === K.ROCK || k === K.CLIFF || k === K.SNOW) return T.rock[(dep + y) & 3];
  if (k === K.SHINGLE || k === K.BED) return T.peb[(dep + y) % 7];
  return dep < 5 ? T.sub[dep & 1] : T.st2[0];
}

export function buildTerrain(scene, { paintAt } = {}) {
  // ---- per unit cell: heights and kinds for the queries
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N, h = layoutHeight(x, z);
    H[n] = D[n] = h;
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = i + LO + 0.5, z = k + LO + 0.5, n = i + k * N, h = H[n];
    KIND[n] = kind(x, z, h, slopeAt(x, z, 1));
    if (h < SEA + 0.4) occ[n] = 1;
    if (h < SEA - 0.6) solid[n] = 2; // water: boats may pass, walkers not
  }

  // ---- the crust in half units, one mesh per tile so far tiles can be culled
  const M = N * 2, hh = new Int16Array(M * M), kk = new Uint8Array(M * M), cc = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = (i + 0.5) / 2 + LO, z = (j + 0.5) / 2 + LO, h = layoutHeight(x, z);
    hh[i + j * M] = Math.round(h * 2);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = (i + 0.5) / 2 + LO, z = (j + 0.5) / 2 + LO, h = hh[i + j * M] / 2;
    const st = Math.max(Math.abs(hh[Math.min(M - 1, i + 2) + j * M] - hh[Math.max(0, i - 2) + j * M]), Math.abs(hh[i + Math.min(M - 1, j + 2) * M] - hh[i + Math.max(0, j - 2) * M])) / 4;
    const k = kind(x, z, h, st);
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

  // ---- a frame beneath the slab: ivory, a band of Kachin black with red and ivory diamonds,
  // lines of champagne gold
  const W2 = N / 2, frame = new THREE.Group();
  frame.name = 'frame';
  const ivory = new THREE.MeshStandardMaterial({ color: '#f2e7d2', metalness: 0.05, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d5b26a', metalness: 0.9, roughness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: '#202326', metalness: 0.15, roughness: 0.5 });
  const bar = (y, h, out, m) => {
    for (let s = 0; s < 4; s++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(N + out * 2, h, out + 1.5), m), a = (s * Math.PI) / 2, d = W2 + out / 2 - 0.75;
      p.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
      p.rotation.y = a;
      p.castShadow = p.receiveShadow = true;
      frame.add(p);
    }
  };
  bar(FLOOR - 3.2, 6.4, 3, ivory);
  bar(FLOOR - 0.4, 1, 4.2, gold);
  bar(FLOOR - 6.6, 1, 4.2, gold);
  bar(FLOOR - 3.5, 3.4, 3.6, black);
  // a running border of diamonds, red within ivory, as woven on a Kachin bag
  const per = 54, geo = new THREE.BoxGeometry(2.1, 2.1, 0.5), dm = new THREE.Object3D();
  const red = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#b82532', roughness: 0.45 }), 4 * per);
  const ring = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.1, 0.5), new THREE.MeshStandardMaterial({ color: '#f5ebd8', roughness: 0.45 }), 4 * per);
  for (let s = 0, m = 0; s < 4; s++) for (let i = 0; i < per; i++, m++) {
    const a = (s * Math.PI) / 2, t = (i - (per - 1) / 2) * (N / per), r = W2 + 4.38;
    dm.position.set(Math.sin(a) * r + Math.cos(a) * t, FLOOR - 3.5, Math.cos(a) * r - Math.sin(a) * t);
    dm.rotation.set(0, a, Math.PI / 4);
    dm.updateMatrix();
    red.setMatrixAt(m, dm.matrix);
    dm.position.x += Math.sin(a) * 0.12, dm.position.z += Math.cos(a) * 0.12;
    dm.updateMatrix();
    ring.setMatrixAt(m, dm.matrix);
  }
  frame.add(red, ring);
  const underside = new THREE.Mesh(new THREE.BoxGeometry(N, 2, N), ivory);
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
