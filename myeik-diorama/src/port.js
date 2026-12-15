// Myeik: the fishing port round its cove. The plan (roads, plots, piers, stilt houses along the
// shore) is worked out from the layout alone, before the ground is built, so the ground can paint
// its streets; the build turns the plan into instanced voxel meshes.
import * as THREE from 'three';
import { Vox, meshVox, voxMat, halve, rng, hash2, pal } from './voxel.js';
import { height, isleSD, ISLES, HARBOR, PAGODA, HILL, LIGHTHOUSE, SEA, TIDE } from './layout.js';
import { block, solidBox, floorBox } from './terrain.js';
import { C, WALLS, ROOFS, house, hall, store, rack, yard, shop, restaurant, shelter, pagoda, lookout, lighthouse, beacon, PROPS } from './kit.js';

const B = HARBOR, deg = Math.PI / 180;
const at = (a, r) => [B.x + Math.cos(a * deg) * r, B.z + Math.sin(a * deg) * r];
export const DECK = SEA + TIDE + 1.1; // piers and stilt floors stay dry at the highest tide
const landH = (x, z) => height(x, z);
function flatEnough(x, z, hw, hd, rot, min = 1.4) {
  const c = Math.cos(rot), s = Math.sin(rot);
  let lo = 99, hi = -99;
  for (const [a, b] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0], [0, hd], [0, -hd], [hw, 0], [-hw, 0]]) {
    const h = landH(x + a * c + b * s, z - a * s + b * c);
    lo = Math.min(lo, h), hi = Math.max(hi, h);
  }
  return lo > min && hi - lo < 1.6 ? hi : null;
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export const lineDist = (x, z, pts) => {
  let d = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
  return d;
};

// ---------------------------------------------------------------- the plan
function planTown() {
  const P = { roads: [], plots: [], stilts: [], piers: [], boardwalk: [], props: [], racks: [], lights: [], spots: {}, paths: {}, palmsNo: [], moor: [] };
  // the strand round the cove, and the streets off it
  const strand = [];
  for (let a = 162; a <= 312; a += 6) strand.push(at(a, 27.5));
  const market = at(222, 36), north = [14, -4];
  // find the north shore above the jetty street
  let zc = -4;
  while (landH(14, zc - 1) > 0.4) zc--;
  const jetty = { x: 14, z0: zc + 3, z1: zc - 13 };
  // and the resort island's landing stage across the strait
  let zr = zc - 14;
  while (landH(14, zr) < 0.4 && zr > -120) zr--;
  P.rjetty = { x: 14, z0: zr - 3, z1: zr + 9 };
  const east = [at(300, 27.5), [50, 0], [44, -12], [30, -22]];
  const main = [market, [6, 8], [-8, -2], [-16, -10]];
  const stairs = [[-16, -10], [-22, -14], [-27, -16]];
  P.roads.push({ pts: strand, w: 3.4 }, { pts: main, w: 2.8 }, { pts: [[6, 8], north, [14, zc + 3]], w: 2.6 }, { pts: east, w: 2.8 }, { pts: stairs, w: 2, stair: true });
  P.strand = strand;
  P.jetty = jetty;

  // the big buildings, each { kind, x, z, rot, hw, hd }
  const big = [];
  const put = (kind, x, z, rot, hw, hd, o = {}) => {
    const y = flatEnough(x, z, hw, hd, rot, 0.8) ?? Math.max(landH(x, z), 1.5);
    big.push({ kind, x, z, rot, hw, hd, y, ...o });
  };
  put('hall', market[0], market[1], -(222 + 90) * deg, 10.5, 5);
  const shopAt = (a, kind, r = 34.5) => {
    const [x, z] = at(a, r);
    put(kind, x, z, Math.atan2(B.x - x, B.z - z), 3.6, 3.2);
  };
  shopAt(196, 'fruit'), shopAt(250, 'tea'), shopAt(262, 'baskets'), shopAt(180, 'tea', 34), shopAt(276, 'fruit', 34);
  put('store', 48, -8, Math.PI, 7, 4.5, { ice: true });
  put('store', 30, -12, Math.PI, 7, 4.5);
  const yd = at(165, 28);
  put('yard', yd[0], yd[1], Math.atan2(B.x - yd[0], B.z - yd[1]), 6.5, 3);
  put('pagoda', PAGODA.x, PAGODA.z, 0, 7.5, 7.5);
  put('lookout', 58, -26, 0.4, 2.5, 2.5);
  P.big = big;

  // the restaurant on its deck, the shelter at the end of the jetty
  const rs = at(318, 21);
  P.restaurant = { x: rs[0], z: rs[1], rot: Math.atan2(B.x - rs[0], B.z - rs[1]) };
  P.shelter = { x: jetty.x, z: jetty.z1 + 2.5, rot: Math.PI };
  // the breakwater and its light
  P.mole = [at(150, 26), at(140, 25), [B.x - 2, B.z + 23], [B.x + 8, B.z + 22.5]];
  P.beacon = P.mole[P.mole.length - 1];

  // piers into the cove: each a line of planks with mooring posts
  for (const a of [196, 236, 274]) P.piers.push({ a: at(a, 25.5), b: at(a, 8), w: 2.4 });
  P.piers.push({ a: [jetty.x, jetty.z0], b: [jetty.x, jetty.z1], w: 3 });
  P.piers.push({ a: [P.rjetty.x, P.rjetty.z0], b: [P.rjetty.x, P.rjetty.z1], w: 2.6 });

  // stilt houses round the cove, between the piers, and along the shore beyond it
  const taken = [];
  const free = (x, z, r) => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > r + q);
  const roadFree = (x, z, r) => P.roads.every((q) => lineDist(x, z, q.pts) > r + q.w / 2) && P.piers.every((q) => segDist(x, z, q.a, q.b) > r + 1);
  for (const b of big) taken.push([b.x, b.z, Math.max(b.hw, b.hd) + 1.5]);
  taken.push([P.restaurant.x, P.restaurant.z, 8], [P.shelter.x, P.shelter.z, 4]);
  for (let a = 168; a <= 322; a += 13) {
    const [x, z] = at(a, 19.2);
    if (!roadFree(x, z, 3.5) || !free(x, z, 4.4)) continue;
    P.stilts.push({ x, z, rot: Math.atan2(B.x - x, B.z - z), seed: a });
    taken.push([x, z, 4.4]);
  }
  // round the island's own shore: walk outwards from the middle until the water is a little deep
  const I = ISLES.main;
  for (let a = 0; a < 360; a += 4.6) {
    const t = a * deg, dx = Math.cos(t), dz = Math.sin(t);
    // the town side only: east, north and the south shore west of the cove
    const ok = (a > 230 && a < 330) || (a > 70 && a < 112) || (a >= 330 || a < 12);
    if (!ok) continue;
    let r = 10;
    while (r < 90 && landH(I.x + dx * r, I.z + dz * r) > -1.2) r += 0.5;
    const x = I.x + dx * (r + 1.5), z = I.z + dz * (r + 1.5);
    if (Math.hypot(x - B.x, z - B.z) < 27) continue;
    if (landH(x, z) < -6 || !free(x, z, 4.6) || !roadFree(x, z, 3.5)) continue;
    P.stilts.push({ x, z, rot: Math.atan2(dx, dz), seed: 500 + a });
    taken.push([x, z, 4.6]);
  }
  // a boardwalk on piles along the cove in front of the stilt houses
  for (let a = 164; a <= 318; a += 3) P.boardwalk.push(at(a, 23.4));

  // houses on the land: a loose grid, turned to the nearest street
  const r = rng(77);
  const cand = [];
  for (let gz = -48; gz <= 60; gz += 4.5) for (let gx = -60; gx <= 68; gx += 4.5) cand.push([gx + (r() - 0.5) * 2, gz + (r() - 0.5) * 2, r()]);
  cand.sort((a, b) => a[2] - b[2]);
  for (const [x, z] of cand) {
    P.dbg ||= { hill: 0, road: 0, free: 0, flat: 0 };
    if (Math.hypot(x - HILL.x, z - HILL.z) < HILL.r * 0.62) { P.dbg.hill++; continue; }
    if (!roadFree(x, z, 3.7)) { P.dbg.road++; continue; }
    if (!free(x, z, 4.3)) { P.dbg.free++; continue; }
    // face the nearest road
    let best = 1e9, face = 0;
    for (const q of P.roads) for (let i = 0; i + 1 < q.pts.length; i++) {
      const a = q.pts[i], b = q.pts[i + 1], ex = b[0] - a[0], ez = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(px - x, pz - z);
      if (d < best) (best = d), (face = Math.atan2(px - x, pz - z));
    }
    const rot = best < 22 ? Math.round(face / (Math.PI / 2)) * (Math.PI / 2) : Math.round(r() * 4) * (Math.PI / 2);
    const y = flatEnough(x, z, 4.2, 3.4, rot, 1.4);
    if (y === null) { P.dbg.flat++; continue; }
    P.plots.push({ x, z, y, rot, seed: Math.floor(r() * 1e6) });
    taken.push([x, z, 4.3]);
  }

  // net racks on the beaches either side of the cove, props by the stalls and the piers
  for (const [x, z, rot] of [[at(166, 25)[0] - 4, at(166, 25)[1] + 6, 0.6], [6, 50, 0.2], [-4, 47, 0.35], [62, 8, 1.4]]) if (landH(x, z) > 0.2) P.racks.push({ x, z, rot });
  for (const q of P.piers.slice(0, 3)) for (let k = 0; k < 3; k++) {
    const t = 0.25 + k * 0.25, x = q.a[0] + (q.b[0] - q.a[0]) * t, z = q.a[1] + (q.b[1] - q.a[1]) * t;
    P.props.push({ kind: ['crates', 'baskets', 'floats', 'buckets', 'nets', 'coil'][(k + Math.round(x)) % 6], x: x + 0.7, z: z + 0.4, y: DECK, rot: k });
  }
  const stall = (x, z, n, kinds) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = 2 + r() * 5, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (landH(px, pz) > 0.8 && roadFree(px, pz, 0.6) && free(px, pz, 0.6)) P.props.push({ kind: kinds[i % kinds.length], x: px, z: pz, y: landH(px, pz), rot: r() * 6 });
    }
  };
  // the street market under umbrellas, between the hall and the cove
  const sm = at(205, 30.5);
  for (let i = 0; i < 6; i++) {
    const [x, z] = at(198 + i * 4.6, 30.8);
    P.props.push({ kind: 'umbrella', x, z, y: landH(x, z), rot: i });
  }
  stall(sm[0], sm[1], 10, ['baskets', 'buckets', 'ice', 'crates']);
  stall(48, -15, 12, ['crates', 'ice', 'crates', 'cart']);
  stall(30, -18, 8, ['crates', 'baskets', 'coil']);
  stall(market[0], market[1], 10, ['baskets', 'crates', 'buckets', 'cart']);
  // motorbikes in a row by the hall, light trucks at the stores
  const [mx, mz] = at(240, 41);
  for (let i = 0; i < 9; i++) P.props.push({ kind: 'bike', x: mx + i * 1.3 * Math.cos(-0.7), z: mz + i * 1.3 * Math.sin(-0.7), y: landH(mx, mz), rot: 0.85 + (i % 2) * 0.08 });
  for (const [x, z, rot] of [[42, -16, 0], [36, -17, 0.1], [market[0] - 9, market[1] - 3, 2.4], [56, -2, 1.3]]) P.props.push({ kind: 'truck', x, z, y: Math.max(landH(x, z), 1), rot });
  // barbecues on the strand by night
  for (const a of [286, 296, 306]) {
    const [x, z] = at(a, 25.8);
    P.props.push({ kind: 'bbq', x, z, y: Math.max(landH(x, z), 1), rot: (a - 90) * deg });
    P.lights.push([x, z, 9, 1, 1, 0.55, 0.25]);
  }
  // street lamps along the strand
  P.lamps = [];
  for (let a = 168; a <= 306; a += 14) {
    const [x, z] = at(a, 25.4);
    P.lamps.push({ x, z, y: Math.max(landH(x, z), 0.8) });
    P.lights.push([x, z, 10, 0.8, 1, 0.72, 0.4]);
  }

  // where people go: the strand, the main street, the piers, the jetty
  P.paths.strand = strand;
  P.paths.main = main;
  P.paths.east = east;
  P.paths.jetty = [[14, 6], [14, jetty.z1 + 4]];
  P.spots.market = market;
  P.spots.cove = [B.x, B.z];
  return P;
}
export const PLAN = planTown();

/** colour of streets and squares for the ground painter, or 0 */
const RD = [pal('#a39a8c'), pal('#9a9184'), pal('#aca396')], PAVE = [pal('#cfc6b4'), pal('#c6bdaa')], STEP = pal('#d9d2c2');
export function paintTown(x, z, h) {
  if (h < 1) return 0;
  for (const q of PLAN.roads) {
    const d = lineDist(x, z, q.pts);
    if (d < q.w / 2) return q.stair ? STEP : RD[(hash2(Math.floor(x * 2), Math.floor(z * 2), 3) * 3) | 0];
  }
  for (const b of PLAN.big) if (b.kind === 'hall' && Math.hypot(x - b.x, z - b.z) < 15) return PAVE[(hash2(Math.floor(x * 2), Math.floor(z * 2), 5) * 2) | 0];
  return 0;
}

// ---------------------------------------------------------------- the build
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1);
function inst(scene, geo, mat, list, name) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.rot || 0);
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, o.s || o.sx ? new THREE.Vector3(o.sx || o.s || 1, o.s || 1, o.s || 1) : S1));
  });
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}
export function buildPort(scene) {
  const P = PLAN, q = voxMat(0.25), e = voxMat(0.125), out = { lights: [...P.lights], beacons: [], lod: [], meshes: [] };
  const mesh = (v, s = 0.25) => meshVox(v, s, { bottom: false });
  const one = (geo, x, y, z, rot, name) => {
    const m = new THREE.Mesh(geo, q);
    m.position.set(x, y, z);
    m.rotation.y = rot;
    m.castShadow = m.receiveShadow = true;
    m.name = name;
    scene.add(m);
    out.meshes.push(m);
    return m;
  };
  // ---- keep plants off the streets and out of the buildings, walkers on the decks, boats off the piles
  for (const r of P.roads) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [a, b] = [r.pts[i], r.pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d <= L; d += 0.8) block(a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L, r.w / 2 + 0.4, 2);
  }
  for (const p of P.plots) block(p.x, p.z, 4.8, 2), solidBox(p.x - 3.5, p.z - 3.5, p.x + 3.5, p.z + 3.5);
  for (const p of P.stilts) block(p.x, p.z, 4.6, 2), solidBox(p.x - 4, p.z - 4, p.x + 4, p.z + 4);
  for (const b of P.big) block(b.x, b.z, Math.max(b.hw, b.hd) + 1, 2), solidBox(b.x - b.hw, b.z - b.hw, b.x + b.hw, b.z + b.hw);
  for (const p of P.props) block(p.x, p.z, 1.2, 2);
  for (const r of P.racks) block(r.x, r.z, 5, 2);
  block(P.restaurant.x, P.restaurant.z, 8, 2), solidBox(P.restaurant.x - 7, P.restaurant.z - 7, P.restaurant.x + 7, P.restaurant.z + 7);
  for (const m of P.mole) block(m[0], m[1], 3, 2);
  // ---- houses on land: eight designs, each instanced where it fits
  const designs = [];
  for (let i = 0; i < 8; i++) designs.push(mesh(house(1000 + i, { wall: WALLS[i], roof: ROOFS[(i * 3) % 4], w: 30 + (i % 3) * 2, d: 24, porch: i % 4 !== 3 })));
  const groups = designs.map(() => []);
  for (const p of P.plots) groups[p.seed % 8].push({ x: p.x, y: p.y + 0.75, z: p.z, rot: p.rot });
  designs.forEach((g, i) => inst(scene, g, q, groups[i], 'house'));
  // ---- stilt houses
  const tall = [];
  for (let i = 0; i < 6; i++) tall.push(mesh(house(2000 + i, { wall: WALLS[(i * 5 + 2) % 8], roof: ROOFS[i % 4], w: 28, d: 22, stilt: true, deep: 48 })));
  const sg = tall.map(() => []);
  P.stilts.forEach((p, i) => sg[i % 6].push({ x: p.x, y: DECK, z: p.z, rot: p.rot }));
  tall.forEach((g, i) => inst(scene, g, q, sg[i], 'stilt house'));
  // ---- the big buildings
  for (const b of P.big) {
    let v, y = b.y + 0.75;
    if (b.kind === 'hall') v = hall(7);
    else if (b.kind === 'store') v = store(b.ice ? 11 : 12, { ice: b.ice, wall: b.ice ? C.white : C.sky });
    else if (b.kind === 'yard') v = yard(5), (y = Math.max(b.y, 1.5) + 0.75);
    else if (b.kind === 'pagoda') v = pagoda(), (y = 22);
    else if (b.kind === 'lookout') v = lookout(3), (y = b.y);
    else v = shop(b.x * 13 + b.z, b.kind);
    const m = one(mesh(v), b.x, y, b.z, b.rot, b.kind);
    b.mesh = m;
    b.top = y;
  }
  const rs = P.restaurant;
  out.restaurant = one(mesh(restaurant(9)), rs.x, DECK, rs.z, rs.rot, 'restaurant');
  out.shelter = one(mesh(shelter(4)), P.shelter.x, DECK, P.shelter.z, P.shelter.rot, 'shelter');
  for (let k = 0; k < 6; k++) out.lights.push([rs.x + Math.cos(k) * 5, rs.z + Math.sin(k) * 5, 9, 0.9, 1, 0.55, 0.3]);
  // ---- the lighthouse on its island, the beacon on the mole
  const L = LIGHTHOUSE, lh = landH(L.x, L.z);
  out.lighthouse = one(mesh(lighthouse()), L.x, lh, L.z, 0.8, 'lighthouse');
  out.lightTop = new THREE.Vector3(L.x, lh + 19.6, L.z);
  const [bx, bz] = P.beacon;
  out.beacon = one(mesh(beacon()), bx, DECK - 0.4, bz, 0, 'beacon');
  out.beacons.push(new THREE.Vector3(bx, DECK + 7, bz));
  // ---- the mole: a ridge of boulders, instanced
  const rock = (() => {
    const v = new Vox(-6, -20, -6, 6, 4, 6), r = rng(3);
    v.ell(0, -6, 0, 5.5, 10, 5.5, (x, y, z) => (y > -3 ? (r() < 0.5 ? C.stone : C.stoneD) : r() < 0.3 ? C.moss : C.stoneD));
    return mesh(v);
  })();
  const rocks = [];
  for (let i = 0; i + 1 < P.mole.length; i++) {
    const [a, b] = [P.mole[i], P.mole[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6);
    for (let k = 0; k < n; k++) {
      const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      for (const s of [-1, 0, 1]) rocks.push({ x: x + s * 1.3, y: SEA + TIDE + 0.4 - Math.abs(s) * 0.8 + hash2(k, s + 3, 4) * 0.6, z: z + s * 0.6, rot: k * 1.7 + s, s: 0.9 + hash2(k, s, 8) * 0.35 });
    }
  }
  inst(scene, rock, q, rocks, 'mole');
  // ---- planks: piers, boardwalk, the jetty; posts under them
  const plankG = mesh((() => {
    const v = new Vox(-2, -1, -2, 2, 1, 2);
    v.box(-2, 0, -2, 1, 0, 0, C.plank);
    v.box(-2, 0, 1, 1, 0, 1, C.plankD);
    return v;
  })());
  const postG = mesh((() => {
    const v = new Vox(-1, -48, -1, 1, 6, 1), r = rng(5);
    for (let y = -48; y < 6; y++) v.box(-1, y, -1, 0, y, 0, y > -4 ? C.pile : y > -12 ? (r() < 0.4 ? C.shellW : C.moss) : C.pileD);
    return v;
  })());
  const planks = [], posts = [];
  const lay = (a, b, w, step = 2) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), rot = Math.atan2(dx, dz);
    for (let d = 0, n = 0; d < L; d += 1, n++) {
      const x = a[0] + (dx * d) / L, z = a[1] + (dz * d) / L;
      planks.push({ x, y: DECK - 0.03 * hash2(n, Math.round(a[0]), 2), z, rot, sx: w * (0.94 + 0.08 * hash2(n, 3, 5)) });
      if (n % (step * 2) === 0) for (const s of [-1, 1]) posts.push({ x: x - (dz / L) * s * (w / 2 - 0.2), y: DECK - 0.1, z: z + (dx / L) * s * (w / 2 - 0.2), rot: 0 });
    }
  };
  for (const p of P.piers) lay(p.a, p.b, p.w);
  for (let i = 0; i + 1 < P.boardwalk.length; i++) lay(P.boardwalk[i], P.boardwalk[i + 1], 2.2, 3);
  // little walkways from each stilt house to the shore
  for (const s of P.stilts) {
    const dx = Math.sin(s.rot), dz = Math.cos(s.rot);
    let r = 3;
    while (r < 16 && landH(s.x - dx * r, s.z - dz * r) < DECK - 1) r += 1;
    lay([s.x - dx * 2.5, s.z - dz * 2.5], [s.x - dx * (r + 0.8), s.z - dz * (r + 0.8)], 1.6, 3);
  }
  inst(scene, plankG, q, planks, 'pier');
  for (const p of planks) {
    const h = (p.sx || 1) / 2 + 0.3;
    floorBox(p.x - h, p.z - h, p.x + h, p.z + h, DECK);
    solidBox(p.x - h, p.z - h, p.x + h, p.z + h, 1);
    block(p.x, p.z, h, 2);
  }
  for (const s of P.stilts) floorBox(s.x - 3.6, s.z - 3.6, s.x + 3.6, s.z + 3.6, DECK);
  floorBox(P.restaurant.x - 6.5, P.restaurant.z - 6.5, P.restaurant.x + 6.5, P.restaurant.z + 6.5, DECK);
  inst(scene, postG, q, posts, 'pier');
  out.planks = planks;
  // ---- the rest: racks, props, lamps
  const rk = mesh(rack(2));
  inst(scene, rk, q, P.racks.map((r) => ({ x: r.x, y: Math.max(landH(r.x, r.z), 0.6), z: r.z, rot: r.rot })), 'net rack');
  const kinds = {};
  for (const p of P.props) (kinds[p.kind] ||= []).push(p);
  for (const k in kinds) inst(scene, PROPS[k](), e, kinds[k].map((p) => ({ x: p.x, y: p.y, z: p.z, rot: p.rot })), k);
  const lampG = (() => {
    const v = new Vox(-3, 0, -3, 3, 60, 3);
    v.box(0, 0, 0, 0, 52, 0, C.dark), v.box(0, 52, 0, 4, 52, 0, C.dark), v.box(3, 49, -1, 5, 51, 1, C.lamp);
    return meshVox(v, 0.125, { bottom: false });
  })();
  inst(scene, lampG, e, P.lamps.map((l, i) => ({ x: l.x, y: l.y, z: l.z, rot: i })), 'street lamp');
  return out;
}
