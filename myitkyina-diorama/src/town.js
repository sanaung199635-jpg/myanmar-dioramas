// Everything built: the Manau ground with its painted posts, the Kachin village of long houses
// and stilt houses among its paddies, the town on the east bank of the Ayeyarwady with its church,
// pagoda, clock tower, market, tea shops, station and the steel bridge, the jade market on its
// terrace, the railway, a rope bridge over the N'Mai gorge and a lookout on the range.
// The plan is worked out from the layout alone, before the ground is built, so the ground can
// paint its streets; the build turns it into instanced voxel meshes.
import * as THREE from 'three';
import { Vox, meshVox, voxMat, rng, hash2, pal } from './voxel.js';
import { height, nearestRiver, riverAt, MANAU, VILLAGE, FIELDS, JADE, TOWN, STATION, PEAK, LOOKOUT, LO, HI, RAIL, railDist, railProfile, lineDist, SEA, TIDE, CONFLUENCE, PEBBLES } from './layout.js';
import { block, solidBox, floorBox, terrainY } from './terrain.js';
import * as K from './kit.js';

const C = K.C;
const ell = (P, x, z) => Math.hypot((x - P.x) / (P.a || P.r), (z - P.z) / (P.b || P.r));
const landH = (x, z) => height(x, z);
const dry = (x, z) => landH(x, z) > SEA + TIDE + 0.6 && nearestRiver(x, z).e > 3;
function flatEnough(x, z, hw, hd, rot, tol = 1.8) {
  const c = Math.cos(rot), s = Math.sin(rot);
  let lo = 99, hi = -99;
  for (const [a, b] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0], [0, hd], [0, -hd], [hw, 0], [-hw, 0]]) {
    const X = x + a * c + b * s, Z = z - a * s + b * c;
    if (!dry(X, Z)) return null;
    const h = landH(X, Z);
    lo = Math.min(lo, h), hi = Math.max(hi, h);
  }
  return hi - lo < tol ? hi : null;
}

// ---------------------------------------------------------------- the plan
function plan() {
  const r = rng(2024);
  const P = { roads: [], big: [], houses: [], village: [], longs: [], granaries: [], stalls: [], lamps: [], flags: [], lights: [], spots: {}, kiosks: [], jade: [], works: [], night: [] };
  const taken = [];
  const free = (x, z, rad) => taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > t[2] + rad);
  const take = (x, z, rad) => taken.push([x, z, rad]);
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

  // ---- the Manau ground: the dancing ring, the posts at its heart facing the river
  const M = MANAU, my = landH(M.x, M.z);
  P.manau = { x: M.x, z: M.z, y: my, rot: Math.PI / 4, ring: 19 };
  take(M.x, M.z, 21);
  // two pairs of flanking posts on the axis across the main posts
  for (const s of [-1, 1]) P.big.push({ kind: 'side', x: M.x + Math.cos(Math.PI / 4) * 14 * s, z: M.z - Math.sin(Math.PI / 4) * 14 * s, rot: Math.PI / 4, h: s > 0 ? 64 : 56, seed: s > 0 ? 2 : 5 });
  // the stand behind, the stage to one side, the museum further back, kiosks and stalls round
  const back = (d, off = 0) => [M.x - Math.cos(Math.PI / 4) * d - Math.sin(Math.PI / 4) * off, M.z - Math.sin(Math.PI / 4) * d + Math.cos(Math.PI / 4) * off];
  const st = back(27);
  P.big.push({ kind: 'stand', x: st[0], z: st[1], rot: Math.PI / 4 + Math.PI, hw: 9, hd: 3 });
  const sg = back(4, 28);
  P.big.push({ kind: 'stage', x: sg[0], z: sg[1], rot: face(sg[0], sg[1], M.x, M.z), hw: 6, hd: 4 });
  const mu = back(44, -10);
  P.big.push({ kind: 'museum', x: mu[0], z: mu[1], rot: Math.PI / 4 + Math.PI, hw: 10, hd: 6 });
  for (const t of [st, sg, mu]) take(t[0], t[1], 11);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, x = M.x + Math.cos(a) * 22.5, z = M.z + Math.sin(a) * 22.5;
    P.flags.push({ x, z, y: landH(x, z), rot: a, seed: i });
  }
  const kinds = ['cloth', 'craft', 'cloth', 'craft', 'fruit', 'cloth', 'craft'];
  for (let i = 0, k = 0; i < 7; i++) {
    const a = 0.9 + i * 0.36, x = M.x + Math.cos(a) * 31, z = M.z + Math.sin(a) * 31;
    if (!dry(x, z) || !free(x, z, 3)) continue;
    P.stalls.push({ x, z, y: landH(x, z), rot: face(x, z, M.x, M.z), kind: kinds[k++ % kinds.length], seed: i });
    take(x, z, 3);
  }
  for (const a of [3.5, 4.4, 5.6]) {
    const x = M.x + Math.cos(a) * 34, z = M.z + Math.sin(a) * 34;
    if (dry(x, z) && free(x, z, 3)) P.kiosks.push({ x, z, y: landH(x, z), rot: a }), take(x, z, 3);
  }
  P.spots.manau = [M.x, M.z];

  // ---- the village: long houses and houses on posts among the trees, granaries, the paddies
  const V = VILLAGE;
  for (let t = 0; t < 6000 && P.longs.length < 4; t++) {
    const a = r() * Math.PI * 2, d = r() * V.r * 0.9, x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d, rot = Math.round(r() * 4) * (Math.PI / 2) + 0.3;
    if (!free(x, z, 12.5)) continue;
    const y = flatEnough(x, z, 13, 5, rot, 2.8);
    if (y === null) continue;
    P.longs.push({ x, z, y, rot, seed: t }), take(x, z, 12.5);
  }
  for (let t = 0; t < 12000 && P.village.length < 28; t++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * V.r * (t < 6000 ? 1.3 : 1.6), x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d, rot = face(x, z, V.x, V.z) + (r() - 0.5) * 0.6;
    if (!free(x, z, 4.6) || x < LO + 8 || z > HI - 8) continue;
    const y = flatEnough(x, z, 4.6, 3.4, rot, t < 6000 ? 2.2 : 2.9);
    if (y === null) continue;
    P.village.push({ x, z, y, rot, seed: t }), take(x, z, 4.6);
  }
  for (let t = 0; t < 3000 && P.granaries.length < 8; t++) {
    const a = r() * Math.PI * 2, d = r() * V.r, x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
    if (!free(x, z, 3) || !dry(x, z)) continue;
    P.granaries.push({ x, z, y: landH(x, z), rot: r() * 6, seed: t }), take(x, z, 3);
  }
  // village paths: from each house towards the middle, and one down to the Manau ground
  P.roads.push({ pts: [[V.x, V.z], [(V.x + M.x) / 2, (V.z + M.z) / 2 + 6], [M.x, M.z]], w: 3, dirt: true });
  P.roads.push({ pts: [[V.x, V.z], [V.x + 6, V.z + 30], [FIELDS.x, FIELDS.z - 10]], w: 2.4, dirt: true });

  // ---- the town on the east bank: a grid of streets, the square with the clock tower
  const T = TOWN;
  const streets = [];
  for (let z = T.z - 50; z <= T.z + 54; z += 18) streets.push({ pts: [[T.x - 40, z], [T.x + 48, z]], w: 3.2 });
  for (let x = T.x - 30; x <= T.x + 44; x += 22) streets.push({ pts: [[x, T.z - 56], [x, T.z + 58]], w: 3.2 });
  // keep only the parts of each street on dry land
  for (const s of streets) {
    const [a, b] = s.pts, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    let run = [];
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, ok = dry(x, z) && ell(T, x, z) < 1.08 && railDist(x, z) > 4;
      if (ok) run.push([x, z]);
      if ((!ok || i === n) && run.length > 3) P.roads.push({ pts: [run[0], run.at(-1)], w: s.w }), (run = []);
      else if (!ok) run = [];
    }
  }
  const sq = [T.x - 8, T.z + 4];
  P.spots.square = sq;
  P.big.push({ kind: 'clock', x: sq[0], z: sq[1], rot: 0, hw: 2, hd: 2 });
  take(sq[0], sq[1], 9);
  const placeBig = (kind, x0, z0, hw, hd, o = {}) => {
    for (let t = 0; t < 400; t++) {
      const x = x0 + (t ? (r() - 0.5) * (16 + t * 0.1) : 0), z = z0 + (t ? (r() - 0.5) * (16 + t * 0.1) : 0), rot = o.rot ?? 0;
      const rad = Math.max(hw, hd) + 1.5;
      if (!free(x, z, rad)) continue;
      if (P.roads.some((q) => lineDist(x, z, q.pts) < Math.max(hw, hd) * 0.7 + 1.6)) continue;
      const y = flatEnough(x, z, hw, hd, rot, 2.2);
      if (y === null) continue;
      const b = { kind, x, z, y, rot, hw, hd, ...o };
      P.big.push(b), take(x, z, rad);
      return b;
    }
    return null;
  };
  placeBig('church', T.x + 20, T.z - 26, 5, 8, { rot: Math.PI / 2 });
  placeBig('pagoda', T.x + 30, T.z + 34, 5, 5);
  placeBig('market', T.x - 14, T.z - 22, 8, 5.5);
  placeBig('tea', T.x - 24, T.z + 20, 5, 4, { seed: 1 });
  placeBig('tea', T.x + 12, T.z + 14, 5, 4, { seed: 2, rot: Math.PI });
  placeBig('restaurant', T.x - 22, T.z + 44, 5, 4, { seed: 3 });
  // the station by the track, facing it
  const sy = landH(STATION.x, STATION.z);
  P.station = { x: STATION.x + 5.4, z: STATION.z, y: sy, rot: Math.PI / 2 };
  take(STATION.x + 7, STATION.z, 16);
  // houses along the streets, shops on the corners
  for (const q of P.roads) {
    if (q.dirt) continue;
    const [a, b] = q.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    for (let d = 4.5; d < L - 4; d += 7.6) for (const s of [-1, 1]) {
      const x = a[0] + dx * d - dz * s * 6.2, z = a[1] + dz * d + dx * s * 6.2, rot = Math.atan2(dz * s, -dx * s);
      if (!free(x, z, 3.7) || ell(T, x, z) > 1.08 || railDist(x, z) < 7) continue;
      if (P.roads.some((o) => lineDist(x, z, o.pts) < 3.2)) continue;
      const y = flatEnough(x, z, 3.8, 3, rot, 2);
      if (y === null) continue;
      P.houses.push({ x, z, y, rot: rot + Math.PI, seed: Math.floor(r() * 1e4), floors: r() < 0.3 ? 2 : 1, shop: r() < 0.25 });
      take(x, z, 3.7);
    }
  }

  // ---- the bridge over the Ayeyarwady, from the town to the west bank
  const aye = (z) => {
    let lo = null, hi = null;
    for (let x = -40; x < 120; x += 0.5) {
      const w = riverAt('aye', x, z);
      if (w.e < 0) {
        if (lo === null) lo = x;
        hi = x;
      }
    }
    return [lo, hi];
  };
  const bz = 84, [b0, b1] = aye(bz);
  P.bridge = { a: [b0 - 9, bz + 1], b: [b1 + 9, bz - 1], y: SEA + TIDE + 4.4 };
  P.roads.push({ pts: [[b1 + 9, bz - 1], [T.x - 40, bz - 4]], w: 3.4 });
  P.roads.push({ pts: [[b0 - 9, bz + 1], [b0 - 30, bz + 10], [M.x + 20, M.z + 24]], w: 3, dirt: true });
  take((b0 + b1) / 2, bz, 4);
  // the quay, the park and the night market along the east bank, south of the bridge
  const bank = (z) => aye(z)[1] + 4.5;
  P.quay = [];
  for (let z = bz + 10; z < 150; z += 3) P.quay.push([bank(z), z]);
  P.roads.push({ pts: P.quay.map(([x, z]) => [x + 2.5, z]), w: 3, walk: true });
  for (let i = 4; i < P.quay.length - 2; i += 3) {
    const [x, z] = P.quay[i];
    P.lamps.push({ x: x + 0.5, z, y: landH(x + 0.5, z) });
    if (i % 2 === 0 && free(x + 7, z, 2.4)) P.night.push({ x: x + 7, z, y: landH(x + 7, z), rot: -Math.PI / 2, seed: i }), take(x + 7, z, 2.4);
  }
  P.spots.night = P.quay[Math.floor(P.quay.length / 2)];
  // a landing stage on each side for the boats
  P.jetties = [{ a: [bank(118) - 3, 118], b: [bank(118) - 12, 118] }, { a: [aye(52)[0] - 3, 52], b: [aye(52)[0] + 6, 52] }];

  // ---- the jade market on its terrace
  const J = JADE;
  P.big.push({ kind: 'jadehall', x: J.x - 10, z: J.z - 6, y: landH(J.x - 10, J.z - 6), rot: Math.PI / 4, hw: 8, hd: 6 });
  take(J.x - 10, J.z - 6, 10);
  for (let t = 0; t < 2000 && P.jade.length < 10; t++) {
    const x = J.x + (r() - 0.5) * J.a * 1.7, z = J.z + (r() - 0.5) * J.b * 1.7;
    if (ell(J, x, z) > 0.9 || !free(x, z, 3.6) || !dry(x, z)) continue;
    P.jade.push({ x, z, y: landH(x, z), rot: Math.round(r() * 4) * (Math.PI / 2) + Math.PI / 4, seed: t }), take(x, z, 3.6);
  }
  for (let t = 0; t < 1000 && P.works.length < 3; t++) {
    const x = J.x + (r() - 0.5) * J.a * 1.9, z = J.z + (r() - 0.5) * J.b * 1.9;
    if (ell(J, x, z) > 1 || !free(x, z, 3.4) || !dry(x, z)) continue;
    P.works.push({ x, z, y: landH(x, z), rot: r() * 6, seed: t }), take(x, z, 3.4);
  }
  P.spots.jade = [J.x, J.z];
  // a path from the jade market down to the bridge road and the town
  P.roads.push({ pts: [[J.x + 10, J.z + 10], [J.x + 30, J.z + 30], [STATION.x - 6, STATION.z - 8]], w: 3 });

  // ---- the railway: its points and the level of its bed come from the layout
  const RP = railProfile();
  P.rail = RP.pts.map((p) => [p.x, p.z]);
  P.railY = RP.lvl.slice();
  P.railMouth = RP.mouth;
  P.spots.station = [STATION.x, STATION.z];

  // ---- a rope bridge over the N'Mai gorge, and the lookout on the range
  const nz = -126;
  let n0 = null, n1 = null;
  for (let x = -80; x < 20; x += 0.5) if (riverAt('nmai', x, nz).e < 0) (n0 ??= x), (n1 = x);
  P.rope = { a: [n0 - 6, nz], b: [n1 + 6, nz] };
  P.lookout = { x: LOOKOUT.x, z: LOOKOUT.z, y: landH(LOOKOUT.x, LOOKOUT.z) };
  P.peak = { x: PEAK.x, z: PEAK.z, y: landH(PEAK.x, PEAK.z) };
  // the shingle bank at the confluence, where people stand to watch the rivers meet
  P.spots.confluence = [CONFLUENCE.x, CONFLUENCE.z];
  P.spots.pebbles = [PEBBLES.x, PEBBLES.z];
  return P;
}
export const PLAN = plan();

/** colour of streets, squares and the dancing ground for the ground painter, or 0 */
const RD = [pal('#a39a8c'), pal('#9a9184'), pal('#aca396')], DIRT = [pal('#a8865c'), pal('#9c7b52'), pal('#b39268')], WALK = [pal('#cfc6b4'), pal('#c6bdaa')];
const RING = [pal('#c8a476'), pal('#bf9a6a')], RED = pal('#b5483a'), IVORY = pal('#efe4cc'), BLACK = pal('#3a3330');
export function paintTown(x, z, h) {
  if (h < SEA + 0.5) return 0;
  const M = PLAN.manau, dm = Math.hypot(x - M.x, z - M.z);
  if (dm < M.ring + 2) {
    // the dancing ground: a ring of packed earth, a border in red, black and ivory
    if (dm > M.ring && dm < M.ring + 1.2) return (Math.floor(Math.atan2(z - M.z, x - M.x) * 12) & 1) ? RED : BLACK;
    if (dm > M.ring - 0.8 && dm <= M.ring) return IVORY;
    return RING[(hash2(Math.floor(x * 2), Math.floor(z * 2), 3) * 2) | 0];
  }
  for (const q of PLAN.roads) {
    const d = lineDist(x, z, q.pts);
    if (d < q.w / 2) return (q.dirt ? DIRT : q.walk ? WALK : RD)[(hash2(Math.floor(x * 2), Math.floor(z * 2), 3) * (q.walk ? 2 : 3)) | 0];
  }
  const s = PLAN.spots.square;
  if (Math.hypot(x - s[0], z - s[1]) < 8) return WALK[(hash2(Math.floor(x * 2), Math.floor(z * 2), 5) * 2) | 0];
  if (railDist(x, z) < 2.6) return pal('#8f887c');
  return 0;
}

// ---------------------------------------------------------------- the build
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1);
function inst(scene, geo, mat, list, name) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.rot || 0);
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, o.s || o.sx ? new THREE.Vector3(o.sx || o.s || 1, o.sy || o.s || 1, o.s || 1) : S1));
  });
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}
export function buildTown(scene) {
  const P = PLAN, q = voxMat(0.25), e = voxMat(0.125), flagM = voxMat(0.125, ['FLAG']), out = { lights: [...P.lights], fest: [], night: [], lod: [], meshes: [], chimneys: [], windows: [] };
  const mesh = (v, s = 0.25) => meshVox(v, s, { bottom: false });
  const one = (geo, x, y, z, rot, name, mat = q) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rot;
    m.castShadow = m.receiveShadow = true;
    m.name = name;
    scene.add(m);
    out.meshes.push(m);
    return m;
  };
  // ---- keep plants off the streets and out of the buildings
  for (const r of P.roads) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [a, b] = [r.pts[i], r.pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d <= L; d += 0.8) block(a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L, r.w / 2 + 0.4, 2);
  }
  const keep = (x, z, rad) => (block(x, z, rad + 0.8, 2), solidBox(x - rad * 0.8, z - rad * 0.8, x + rad * 0.8, z + rad * 0.8));
  block(P.manau.x, P.manau.z, P.manau.ring + 2.5, 2);
  for (const [x, z] of P.rail) block(x, z, 2.6, 2);

  // ---- the Manau posts and everything round the ground
  const M = P.manau;
  out.manau = one(mesh(K.manauPosts()), M.x, M.y + 0.75, M.z, M.rot, 'manau posts');
  out.manauTop = new THREE.Vector3(M.x, M.y + 30, M.z);
  solidBox(M.x - 8, M.z - 8, M.x + 8, M.z + 8);
  for (const b of P.big) {
    let v, y = (b.y ?? landH(b.x, b.z)) + 0.6;
    if (b.kind === 'side') v = K.sidePosts(b.seed, b.h);
    else if (b.kind === 'stand') v = K.stand(64);
    else if (b.kind === 'stage') v = K.stage(3);
    else if (b.kind === 'museum') v = K.museum();
    else if (b.kind === 'clock') v = K.clockTower();
    else if (b.kind === 'church') v = K.church();
    else if (b.kind === 'pagoda') v = K.pagoda(1.05);
    else if (b.kind === 'market') v = K.market();
    else if (b.kind === 'tea') v = K.teaShop(b.seed);
    else if (b.kind === 'restaurant') v = K.teaShop(b.seed + 5);
    else if (b.kind === 'jadehall') v = K.jadeHall();
    else continue;
    b.mesh = one(mesh(v), b.x, y, b.z, b.rot, b.kind);
    b.top = y;
    keep(b.x, b.z, Math.max(b.hw || 3, b.hd || 3));
  }
  inst(scene, mesh(K.flag(0)), flagM, P.flags.map((f) => ({ ...f, y: f.y + 0.6 })), 'flags');
  for (const k of ['cloth', 'craft', 'fruit']) {
    const l = P.stalls.filter((s) => s.kind === k);
    if (l.length) inst(scene, mesh(K.stall(l[0].seed, k)), q, l.map((s) => ({ ...s, y: s.y + 0.6 })), 'craft stall');
  }
  for (const s of P.stalls) keep(s.x, s.z, 2.6), out.lights.push([s.x, s.z, 5, 0.9, 1, 0.66, 0.32]);
  inst(scene, mesh(K.kiosk(1)), q, P.kiosks.map((s) => ({ ...s, y: s.y + 0.6 })), 'kiosk');
  for (const s of P.kiosks) keep(s.x, s.z, 2.6);
  // lanterns strung round the ground: the colours of the festival at night
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    out.fest.push([M.x + Math.cos(a) * 20, M.z + Math.sin(a) * 20, 5, [1, 0.3, 1, 0.4][i % 4], [0.35, 0.8, 0.95, 0.6][i % 4], [0.3, 0.35, 0.4, 1][i % 4]]);
  }

  // ---- the village
  const designs = [];
  for (let i = 0; i < 6; i++) designs.push(mesh(K.kachinHouse(300 + i, { w: 32 + (i % 3) * 4, d: 22 + (i % 2) * 4, lift: 6 + (i % 3) })));
  const groups = designs.map(() => []);
  for (const h of P.village) {
    groups[h.seed % 6].push({ x: h.x, y: h.y + 1.6, z: h.z, rot: h.rot });
    keep(h.x, h.z, 4.6);
    out.chimneys.push([h.x + Math.sin(h.rot) * 1.5, h.y + 7, h.z + Math.cos(h.rot) * 1.5]);
    out.lights.push([h.x + Math.sin(h.rot) * 5, h.z + Math.cos(h.rot) * 5, 5, 1, 1, 0.7, 0.35]);
  }
  designs.forEach((g, i) => inst(scene, g, q, groups[i], 'kachin house'));
  const lh = mesh(K.longhouse(9));
  inst(scene, lh, q, P.longs.map((l) => ({ x: l.x, y: l.y + 1.5, z: l.z, rot: l.rot })), 'long house');
  for (const l of P.longs) {
    keep(l.x, l.z, 12);
    out.chimneys.push([l.x, l.y + 9, l.z]);
    out.lights.push([l.x - Math.sin(l.rot + Math.PI / 2) * 14, l.z - Math.cos(l.rot + Math.PI / 2) * 14, 7, 1, 1, 0.65, 0.3]);
  }
  inst(scene, mesh(K.granary(3)), q, P.granaries.map((g) => ({ ...g, y: g.y + 0.5 })), 'granary');
  for (const g of P.granaries) keep(g.x, g.z, 2.2);

  // ---- the town
  const tds = [];
  for (let i = 0; i < 8; i++) tds.push(mesh(K.townHouse(400 + i, { w: 26 + (i % 3) * 3, d: 22, floors: i % 3 === 0 ? 2 : 1, shop: i % 4 === 1 })));
  const tg = tds.map(() => []);
  for (const h of P.houses) {
    tg[h.seed % 8].push({ x: h.x, y: h.y + 0.7, z: h.z, rot: h.rot });
    keep(h.x, h.z, 3.6);
    out.windows.push([h.x, h.z]);
  }
  tds.forEach((g, i) => inst(scene, g, q, tg[i], 'town house'));
  const S = P.station;
  out.station = one(mesh(K.station()), S.x, S.y + 0.6, S.z, S.rot, 'station');
  keep(S.x, S.z, 9);
  for (let k = -2; k <= 2; k++) out.lights.push([S.x - 2, S.z + k * 6, 6, 1, 1, 0.8, 0.5]);
  inst(scene, mesh(K.nightStall(1)), q, P.night.map((n) => ({ ...n, y: n.y + 0.5 })), 'night market');
  for (const n of P.night) keep(n.x, n.z, 2), out.night.push([n.x, n.z, 6, 1, 0.55, 0.3]);
  inst(scene, mesh(K.parkLamp(), 0.125), e, P.lamps.map((l) => ({ ...l, y: l.y + 0.5 })), 'street lamp');
  for (const l of P.lamps) out.lights.push([l.x, l.z, 6, 1, 1, 0.82, 0.52]);
  for (const r of P.roads) if (!r.dirt && !r.walk) {
    const [a, b] = r.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 4; d < L; d += 14) out.lights.push([a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L, 6, 1, 1, 0.78, 0.45]);
  }

  // ---- the jade market
  for (const l of [P.jade.filter((s, i) => i % 2 === 0), P.jade.filter((s, i) => i % 2)]) if (l.length) inst(scene, mesh(K.jadeStall(l[0].seed)), q, l.map((s) => ({ ...s, y: s.y + 0.6 })), 'jade stall');
  for (const s of P.jade) keep(s.x, s.z, 3), out.lights.push([s.x, s.z, 6, 1, 0.6, 1, 0.7]);
  inst(scene, mesh(K.workshop(1)), q, P.works.map((s) => ({ ...s, y: s.y + 0.6 })), 'jade workshop');
  for (const s of P.works) keep(s.x, s.z, 3);

  // ---- the railway: sleepers and rails on a ballast bed, trestles where the ground falls away
  const trackG = mesh(K.track()), rails = [], trestle = [];
  const trestleG = mesh((() => {
    const v = new Vox(-8, -100, -2, 8, 1, 2);
    for (const x of [-6, 5]) v.box(x, -100, -1, x + 1, 0, 0, C.steelD);
    for (let y = -100; y < 0; y += 8) for (let k = 0; k < 11; k++) v.set(-6 + k, y + k * 0.7, 0, C.steel);
    v.box(-7, -1, -2, 7, 0, 1, C.steel);
    return v;
  })());
  P.rail.forEach(([x, z], i) => {
    const n = P.rail[Math.min(P.rail.length - 1, i + 1)], p = P.rail[Math.max(0, i - 1)], rot = Math.atan2(n[0] - p[0], n[1] - p[1]), y = P.railY[i];
    rails.push({ x, y, z, rot });
    if (y - terrainY(x, z) > 1.5 && i % 3 === 0) trestle.push({ x, y: y - 0.2, z, rot: rot + Math.PI / 2 });
  });
  inst(scene, trackG, q, rails, 'railway');
  inst(scene, trestleG, q, trestle, 'viaduct');
  // a tunnel mouth where the line leaves the hills, and buffers at the end of the line
  const portal = (() => {
    const v = new Vox(-14, -2, -4, 14, 28, 4);
    v.box(-13, 0, -3, 12, 24, 3, C.stoneD);
    for (let y = 0; y < 20; y++) for (let x = -7; x < 7; x++) if (y < 12 || (x + 0.5) ** 2 + (y - 12) ** 2 < 49) v.box(x, y, -3, x, y, 3, 0);
    for (let x = -13; x < 13; x += 3) v.box(x, 24, -3, x + 1, 26, 3, C.stone);
    return v;
  })();
  const ti = P.railMouth, [tx, tz] = P.rail[ti], [ux, uz] = P.rail[ti + 2];
  out.portal = one(mesh(portal), tx, P.railY[ti] - 0.5, tz, Math.atan2(ux - tx, uz - tz), 'tunnel');
  out.railStart = ti;
  const end = P.rail.at(-1), end2 = P.rail.at(-3);
  one(mesh((() => {
    const v = new Vox(-6, 0, -2, 6, 8, 2);
    v.box(-5, 0, -1, 4, 6, 0, C.kred), v.box(-4, 3, -2, 3, 4, -2, C.kivory);
    return v;
  })()), end[0], P.railY.at(-1) + 0.2, end[1], Math.atan2(end[0] - end2[0], end[1] - end2[1]), 'buffer stop');

  // ---- the road bridge: a steel truss on piers, its deck high above the flood
  const B = P.bridge, bdx = B.b[0] - B.a[0], bdz = B.b[1] - B.a[1], BL = Math.hypot(bdx, bdz), brot = Math.atan2(bdx, bdz);
  const deckG = mesh((() => {
    const v = new Vox(-16, -2, -2, 16, 20, 2);
    v.box(-14, -1, -2, 13, 0, 1, C.conc);
    for (const x of [-15, 14]) {
      v.box(x, 1, -2, x, 1, 1, C.steelD);
      v.box(x, 16, -2, x, 17, 1, C.steel);
      v.box(x, 1, 0, x, 17, 0, C.steel);
    }
    for (let k = 0; k < 16; k++) for (const x of [-15, 14]) v.set(x, 1 + k, Math.round(-2 + (k / 16) * 4) - 0, C.steelD);
    for (let x = -14; x < 14; x += 4) v.box(x, 17, 0, x, 17, 0, C.steel);
    return v;
  })());
  const decks = [], piers = [];
  const pierG = mesh((() => {
    const v = new Vox(-6, -90, -6, 6, 1, 6);
    v.box(-4, -90, -3, 3, 0, 2, C.concD);
    v.box(-6, -2, -4, 5, 0, 3, C.conc);
    return v;
  })());
  for (let d = 0; d <= BL; d += 1) {
    const x = B.a[0] + (bdx * d) / BL, z = B.a[1] + (bdz * d) / BL;
    const ramp = Math.min(1, d / 8, (BL - d) / 8), y = landH(B.a[0], B.a[1]) * (1 - ramp) + B.y * ramp;
    decks.push({ x, y: Math.max(y, landH(x, z) + 0.3), z, rot: brot });
    if (d > 6 && d < BL - 6 && Math.round(d) % 14 === 0) piers.push({ x, y: B.y - 0.3, z, rot: brot });
    floorBox(x - 1, z - 1, x + 1, z + 1, Math.max(y, landH(x, z) + 0.3));
  }
  B.path = decks.map((d) => [d.x, d.y, d.z]);
  inst(scene, deckG, q, decks, 'bridge');
  inst(scene, pierG, q, piers, 'bridge');
  for (let i = 4; i < decks.length - 4; i += 8) for (const s of [-1, 1]) {
    const d = decks[i];
    out.lights.push([d.x + Math.cos(brot) * 3.6 * s, d.z - Math.sin(brot) * 3.6 * s, 6, 1, 1, 0.85, 0.55]);
  }

  // ---- landing stages for the boats
  const plankG = mesh((() => {
    const v = new Vox(-6, -40, -2, 6, 1, 2);
    v.box(-6, 0, -2, 5, 0, 1, C.plank);
    for (const x of [-6, 5]) v.box(x, -40, -1, x, -1, 0, C.post);
    return v;
  })());
  const planks = [];
  for (const j of P.jetties) {
    const L = Math.hypot(j.b[0] - j.a[0], j.b[1] - j.a[1]), rot = Math.atan2(j.b[0] - j.a[0], j.b[1] - j.a[1]) + Math.PI / 2;
    for (let d = 0; d <= L; d += 1) {
      const x = j.a[0] + ((j.b[0] - j.a[0]) * d) / L, z = j.a[1] + ((j.b[1] - j.a[1]) * d) / L;
      planks.push({ x, y: SEA + TIDE + 0.9, z, rot });
      floorBox(x - 1.4, z - 1.4, x + 1.4, z + 1.4, SEA + TIDE + 0.9);
      solidBox(x - 1.4, z - 1.4, x + 1.4, z + 1.4, 1);
    }
  }
  inst(scene, plankG, q, planks, 'jetty');

  // ---- the rope bridge over the gorge, the lookout on the range
  const R = P.rope, rdx = R.b[0] - R.a[0], RL = Math.abs(rdx), y0 = landH(R.a[0], R.a[1]), y1 = landH(R.b[0], R.b[1]), slats = [];
  const slatG = mesh((() => {
    const v = new Vox(-1, -1, -6, 1, 12, 6);
    v.box(0, 0, -4, 0, 0, 3, C.plankD);
    for (const z of [-5, 4]) v.box(0, 1, z, 0, 5, z, C.bambooD), v.set(0, 6, z, C.thatchD);
    return v;
  })());
  for (let d = 0; d <= RL; d += 0.5) {
    const t = d / RL, sag = Math.sin(t * Math.PI) * RL * 0.09;
    slats.push({ x: R.a[0] + rdx * t, y: y0 + (y1 - y0) * t - sag, z: R.a[1], rot: 0 });
  }
  R.path = slats.map((s) => [s.x, s.y + 0.2, s.z]);
  inst(scene, slatG, q, slats, 'rope bridge');
  for (const [x, z] of [R.a, R.b]) one(mesh((() => {
    const v = new Vox(-2, 0, -6, 2, 20, 6);
    for (const zz of [-5, 4]) v.box(-1, 0, zz, 0, 16, zz + 1, C.post);
    v.box(-1, 14, -5, 0, 15, 5, C.post);
    return v;
  })()), x, landH(x, z) - 0.2, z, 0, 'rope bridge');
  const L = P.lookout;
  out.lookout = one(mesh((() => {
    const v = new Vox(-14, -2, -14, 14, 40, 14);
    for (const [x, z] of [[-10, -10], [9, -10], [-10, 9], [9, 9]]) v.box(x, -2, z, x + 1, 22, z + 1, C.post);
    v.box(-12, 14, -12, 11, 14, 11, C.plank);
    for (let x = -12; x < 12; x += 2) v.box(x, 15, -12, x, 18, -12, C.bamboo), v.box(x, 15, 11, x, 18, 11, C.bamboo);
    for (let z = -12; z < 12; z += 2) v.box(-12, 15, z, -12, 18, z, C.bamboo), v.box(11, 15, z, 11, 18, z, C.bamboo);
    K.thatchRoof(v, -11, 10, -11, 10, 23, 0.9, 2, true);
    for (let y = -2; y < 14; y += 2) v.box(-14 + ((y + 2) >> 1), y, 12, -12 + ((y + 2) >> 1), y, 13, C.plankD);
    return v;
  })()), L.x, L.y, L.z, Math.PI / 4, 'lookout');
  out.lookTop = new THREE.Vector3(L.x, L.y + 4.3, L.z);
  // keep the tall trees out of the view from the lookout down to the confluence
  {
    const dx = CONFLUENCE.x - L.x, dz = CONFLUENCE.z - L.z, dl = Math.hypot(dx, dz);
    for (let d = 3; d < 34; d += 2.5) block(L.x + (dx / dl) * d, L.z + (dz / dl) * d, 2.5 + d * 0.32, 1);
  }
  return out;
}
