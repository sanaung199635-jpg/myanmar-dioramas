// Traffic: routes built from the road grid (keeping right in Myanmar, left in Thailand, with
// the crossover on the Thai bank), roundabouts taken anticlockwise, and vehicles that look
// ahead in a cone and slow or stop for anything in it: other vehicles, people, the player.
// A vehicle stuck for a while edges through, so the town never locks up.
// Vehicle bodies are built from chamfered parts with glass, trim, lamps and a painted shell;
// one instanced mesh per type, one shared instanced mesh for all wheels.
import * as THREE from 'three';
import { G, Builder, std, chamferBox, box, cyl, T, rng, clamp, lerp, smooth } from './core.js';
import { RB, HILL_ROAD, hillRoad, terrainY, THAI_Z, BRIDGE } from './layout.js';
import { bridgeY, onBridge, CROSS_Z } from './bridge.js';

// ---------------------------------------------------------------- routes
const LANE = { avenue: 3.4, street: 2.4 };
/** right-hand except on the Thai side (with a smooth crossover on the bridge's south end) */
const sideSign = (x, z) => 1 - 2 * smooth(CROSS_Z[0], CROSS_Z[1], z);
export function groundY(x, z) {
  if (onBridge(x, z)) return bridgeY(z);
  return Math.max(0, terrainY(x, z));
}
/**
 * Build a lane path from waypoints. Waypoints are [x, z] or 'RB' (go round the roundabout),
 * or { hill: true } (follow the hill road up), or 'U' (turn back). Returns evenly spaced
 * points with y and heading.
 */
export function buildRoute(wps, { loop = true, lane = LANE.avenue } = {}) {
  // expand to a centreline polyline with roundabout arcs placed directly on the ring
  const C = []; // [x, z, offset?] offset false means already in lane (ring arcs)
  const list = wps.flatMap((w) => (w && w.hill ? HILL_ROAD.map((p) => [...p]) : w && w.hillDown ? HILL_ROAD.slice().reverse().map((p) => [...p]) : [w]));
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const w = list[i];
    if (w === 'RB') {
      const prev = list[(i - 1 + n) % n], next = list[(i + 1) % n];
      const ain = Math.atan2(-(prev[1] - RB.z), prev[0] - RB.x); // map angle (north up)
      const aout = Math.atan2(-(next[1] - RB.z), next[0] - RB.x);
      let a0 = ain + 0.32, a1 = aout - 0.32;
      while (a1 <= a0 + 0.2) a1 += Math.PI * 2;
      const R = RB.ring - 1;
      // approach point on the inbound lane
      for (let a = a0; a <= a1; a += 0.12) C.push([RB.x + Math.cos(a) * R, RB.z - Math.sin(a) * R, false]);
      C.push([RB.x + Math.cos(a1) * R, RB.z - Math.sin(a1) * R, false]);
      continue;
    }
    if (w === 'U') continue;
    C.push([w[0], w[1], true]);
  }
  // densify straight runs and round the corners of the centreline
  const dense = [];
  const m = C.length;
  for (let i = 0; i < (loop ? m : m - 1); i++) {
    const a = C[i], b = C[(i + 1) % m];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(len / 2));
    for (let j = 0; j < k; j++) dense.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), a[2] && b[2]]);
  }
  if (!loop) dense.push(C[m - 1]);
  // offset into the lane using the local heading
  const off = [];
  for (let i = 0; i < dense.length; i++) {
    const p = dense[i], q = dense[Math.min(dense.length - 1, i + 1)], o = dense[Math.max(0, i - 1)];
    let dx = q[0] - o[0], dz = q[1] - o[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const s = p[2] === false ? 0 : sideSign(p[0], p[1]) * lane;
    off.push(new THREE.Vector3(p[0] - dz * s, 0, p[1] + dx * s));
  }
  // smooth: corners become arcs
  const curve = new THREE.CatmullRomCurve3(off, loop, 'centripetal', 0.5);
  const len = curve.getLength();
  const N = Math.ceil(len / 0.8);
  const pts = curve.getSpacedPoints(N);
  if (loop) pts.pop();
  for (const p of pts) p.y = groundY(p.x, p.z);
  const yaw = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], o = pts[(i - 1 + pts.length) % pts.length];
    return Math.atan2(q.x - o.x, q.z - o.z);
  });
  const step = len / N;
  return { pts, yaw, step, len: pts.length * step, loop };
}
export function sampleRoute(rt, d, out) {
  const n = rt.pts.length;
  let f = d / rt.step;
  if (rt.loop) f = ((f % n) + n) % n;
  else f = clamp(f, 0, n - 1.001);
  const i = Math.floor(f), t = f - i, j = rt.loop ? (i + 1) % n : Math.min(n - 1, i + 1);
  const a = rt.pts[i], b = rt.pts[j];
  out.set(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
  let ya = rt.yaw[i], yb = rt.yaw[j];
  let dy = Math.atan2(Math.sin(yb - ya), Math.cos(yb - ya));
  return ya + dy * t;
}
const X = [-250, -125, 0, 125, 250], Zg = [-100, -10, 128];
export const ROUTES = {
  ring: [[-250, -100], [-125, -100], [0, -100], [125, -100], [250, -100], [250, -10], [250, 128], [125, 128], [0, 128], [-125, 128], [-250, 128], [-250, -10]],
  cross: [[-250, -10], [-125, -10], 'RB', [125, -10], [250, -10], [250, -100], [125, -100], [125, -10], [125, 128], [-125, 128], [-125, -10], [-125, -100], [-250, -100]],
  pagoda: [[0, -100], 'RB', [0, 128], [125, 128], [125, -10], [125, -100]],
  west: [[-125, -100], [-125, -10], [-125, 128], [-250, 128], [-250, -10], [-250, -100]],
  east: [[250, 128], [250, -10], 'RB', [-125, -10], [-125, 128], [0, 128], [125, 128]],
  bridge: [[125, 128], [0, 128], [0, 248], [-180, 248], [-180.5, 248.2], [0, 248], [0, 128], [-125, 128], [-125, -10], 'RB', [125, -10]],
  thai: [[-255, 248], [255, 248], [255.5, 248.2]],
  hill: [[125, -100], [0, -100], { hill: true }, { hillDown: true }, [0, -100], [-125, -100], [-125, -10], 'RB', [125, -10]],
};
const LANES_OF = { thai: LANE.street, ring: LANE.street, west: LANE.street, hill: 2.0 };

// ---------------------------------------------------------------- vehicle bodies
// forward is +z; the ground is y = 0; wheels are listed separately: [x, y(radius), z, r, width]
export const TYPES = {
  moto: { speed: 8, len: 1.9, w: 0.7, h: 1.2, wheels: [[0, 0.3, 0.68, 0.3, 0.1], [0, 0.3, -0.62, 0.3, 0.12]], seat: 0.72, riders: [[0, -0.15]], cols: ['#c8302a', '#1d1d1d', '#2a5a9a', '#e8e4da', '#3a7a4a', '#d8a83a'] },
  tuk: { speed: 6.5, len: 2.9, w: 1.4, h: 1.9, wheels: [[0, 0.28, 1.05, 0.28, 0.14], [-0.6, 0.28, -0.75, 0.28, 0.16], [0.6, 0.28, -0.75, 0.28, 0.16]], seat: 0.78, riders: [[0, 0.55]], cols: ['#2a7a5a', '#c8302a', '#2a5a9a', '#e0b04a'] },
  car: { speed: 9.5, len: 4.2, w: 1.8, h: 1.45, wheels: 4, cols: ['#e8e6e0', '#1d1f22', '#8a8e92', '#2a3e6a', '#8a1c1c', '#c9c2b2', '#3a4a3a', '#5a5e66'] },
  taxi: { speed: 9, len: 4.2, w: 1.8, h: 1.45, wheels: 4, cols: ['#3a8a4a', '#e0b02a', '#e8e6e0'] },
  pickup: { speed: 8.5, len: 4.9, w: 1.9, h: 1.8, wheels: 4, cols: ['#e8e6e0', '#3a3e44', '#7a1c1c', '#2a4a7a', '#6a6e72'] },
  van: { speed: 8, len: 4.8, w: 1.9, h: 2.1, wheels: 4, cols: ['#e8e6e0', '#d8d2c2', '#2a5a8a', '#c8a42a'] },
  truck: { speed: 6.5, len: 6.8, w: 2.3, h: 3.0, wheels: [[-1, 0.48, 2.2, 0.48, 0.3], [1, 0.48, 2.2, 0.48, 0.3], [-1, 0.48, -1.6, 0.48, 0.4], [1, 0.48, -1.6, 0.48, 0.4], [-1, 0.48, -2.6, 0.48, 0.4], [1, 0.48, -2.6, 0.48, 0.4]], cols: ['#2a5a9a', '#c8302a', '#e8e6e0', '#3a7a4a', '#e0a02a'] },
};
for (const t of Object.values(TYPES)) {
  if (t.wheels === 4) {
    const wx = t.w / 2 - 0.12, wz = t.len / 2 - 0.85, rr = t === TYPES.pickup || t === TYPES.van ? 0.38 : 0.34;
    t.wheels = [[-wx, rr, wz, rr, 0.24], [wx, rr, wz, rr, 0.24], [-wx, rr, -wz + 0.1, rr, 0.24], [wx, rr, -wz + 0.1, rr, 0.24]];
  }
}
/** build a body into Builder B with matrix m (x, y, z offset); all parts in bucket 'v' */
export function vehicleBody(B, type, m = new THREE.Matrix4(), o = {}) {
  const P = (geo, x, y, z, col, ex = {}, ry = 0, rx = 0, rz = 0) => B.add(o.bucket || 'v', geo, new THREE.Matrix4().multiplyMatrices(m, T(x, y, z, ry, rx, rz)), col, ex);
  const paint = { paint: 1 };
  const glass = '#1e2a33', trim = '#1c1c1e', chrome = '#b9bcbf', head = '#fff6dc', tail = '#e02a1a';
  const lamp = { glow: -2 };
  const t = TYPES[type];
  switch (type) {
    case 'moto': {
      P(chamferBox(0.32, 0.32, 1.0, 0.1), 0, 0.42, -0.05, '#ffffff', paint); // tank and body
      P(chamferBox(0.3, 0.12, 0.62, 0.05), 0, 0.72, -0.28, '#1c1c1e'); // seat
      P(chamferBox(0.26, 0.5, 0.18, 0.06), 0, 0.42, 0.55, '#ffffff', paint); // front cowl
      P(cyl(0.025, 0.025, 0.62, 5), 0, 0.95, 0.52, chrome, {}, 0, 0, Math.PI / 2); // handlebar
      P(cyl(0.025, 0.025, 0.55, 5), 0, 0.35, 0.62, chrome, {}, 0, -0.35, 0); // forks
      P(cyl(0.08, 0.08, 0.05, 10), 0, 0.82, 0.66, head, lamp, 0, Math.PI / 2, 0);
      P(box(0.14, 0.06, 0.04), 0, 0.62, -0.62, tail, lamp);
      P(cyl(0.04, 0.05, 0.5, 6), 0.16, 0.28, -0.4, chrome, {}, 0, Math.PI / 2 - 0.15, 0); // exhaust
      break;
    }
    case 'tuk': {
      // cab at the front, a covered bench behind, all on a little chassis
      P(chamferBox(1.3, 0.25, 2.5, 0.06), 0, 0.3, -0.15, '#2a2a2a');
      P(chamferBox(0.8, 0.55, 0.8, 0.12), 0, 0.5, 0.9, '#ffffff', paint); // nose
      P(chamferBox(0.9, 0.12, 0.5, 0.04), 0, 0.72, 0.42, '#1c1c1e'); // driver seat
      P(chamferBox(1.3, 0.45, 1.4, 0.08), 0, 0.55, -0.55, '#ffffff', paint); // tub
      P(chamferBox(1.2, 0.14, 1.2, 0.04), 0, 0.92, -0.55, '#6a3a2a'); // bench
      for (const sx of [-0.62, 0.62]) for (const sz of [0.75, -1.2]) P(cyl(0.025, 0.025, 1.0, 5), sx, 1.0, sz, chrome);
      P(chamferBox(1.45, 0.12, 2.25, 0.05), 0, 1.98, -0.2, '#ffffff', paint); // roof
      P(chamferBox(1.4, 0.1, 0.06, 0.02), 0, 1.86, 0.92, '#e0b04a'); // trim
      P(box(1.1, 0.55, 0.03), 0, 1.3, 0.92, glass, {}, 0, -0.2, 0); // windscreen
      P(cyl(0.025, 0.025, 0.7, 5), 0, 1.1, 0.75, chrome, {}, 0, 0, Math.PI / 2);
      P(cyl(0.09, 0.09, 0.05, 10), 0, 0.72, 1.32, head, lamp, 0, Math.PI / 2, 0);
      for (const sx of [-0.55, 0.55]) P(box(0.12, 0.08, 0.03), sx, 0.55, -1.27, tail, lamp);
      break;
    }
    case 'car':
    case 'taxi': {
      const L = t.len, W = t.w;
      P(chamferBox(W, 0.62, L, 0.16), 0, 0.3, 0, '#ffffff', paint);
      P(chamferBox(W - 0.2, 0.55, L * 0.5, 0.14), 0, 0.88, -0.2, '#ffffff', paint); // cabin
      P(box(W - 0.24, 0.42, 0.05), 0, 0.94, L * 0.05 + 0.08, glass, {}, 0, -0.55, 0);
      P(box(W - 0.24, 0.4, 0.05), 0, 0.94, -L * 0.27 - 0.08, glass, {}, 0, 0.55, 0);
      for (const s of [-1, 1]) P(box(0.04, 0.36, L * 0.44), s * ((W - 0.18) / 2), 0.95, -0.2, glass);
      P(box(W - 0.1, 0.14, 0.06), 0, 0.38, L / 2, trim); // bumper
      P(box(W - 0.1, 0.14, 0.06), 0, 0.38, -L / 2, trim);
      for (const s of [-1, 1]) {
        P(box(0.34, 0.12, 0.04), s * (W / 2 - 0.3), 0.66, L / 2 + 0.01, head, lamp);
        P(box(0.3, 0.12, 0.04), s * (W / 2 - 0.3), 0.66, -L / 2 - 0.01, tail, lamp);
        P(box(0.08, 0.06, 0.16), s * (W / 2 + 0.03), 0.95, L * 0.12, trim); // mirrors
      }
      if (type === 'taxi') {
        P(chamferBox(0.7, 0.2, 0.3, 0.05), 0, 1.43, -0.2, '#f4f0e0', { glow: -1 });
      }
      break;
    }
    case 'pickup': {
      const L = t.len, W = t.w;
      P(chamferBox(W, 0.7, L, 0.16), 0, 0.4, 0, '#ffffff', paint);
      P(chamferBox(W - 0.15, 0.62, 1.7, 0.14), 0, 1.08, 0.75, '#ffffff', paint);
      P(box(W - 0.25, 0.45, 0.05), 0, 1.12, 1.62, glass, {}, 0, -0.45, 0);
      for (const s of [-1, 1]) P(box(0.04, 0.38, 1.4), s * (W / 2 - 0.07), 1.14, 0.75, glass);
      // the covered bed of a songthaew: benches and a canopy on posts
      for (const s of [-1, 1]) {
        P(box(0.06, 0.45, 2.2), s * (W / 2 - 0.05), 1.1, -1.15, '#ffffff', paint);
        for (const z of [-0.1, -1.2, -2.2]) P(cyl(0.03, 0.03, 0.85, 5), s * (W / 2 - 0.05), 1.1, z, chrome);
        P(box(0.3, 0.3, 0.06), s * (W / 2 - 0.3), 0.75, L / 2, head, lamp);
        P(box(0.26, 0.2, 0.05), s * (W / 2 - 0.3), 0.72, -L / 2, tail, lamp);
      }
      P(chamferBox(W + 0.05, 0.1, 2.4, 0.04), 0, 1.95, -1.15, '#ffffff', paint);
      P(box(W - 0.1, 0.16, 0.08), 0, 0.42, L / 2, trim);
      break;
    }
    case 'van': {
      const L = t.len, W = t.w;
      P(chamferBox(W, 1.7, L, 0.22), 0, 0.3, 0, '#ffffff', paint);
      P(box(W - 0.2, 0.6, 0.05), 0, 1.3, L / 2 - 0.15, glass, {}, 0, -0.3, 0);
      for (const s of [-1, 1]) {
        P(box(0.04, 0.5, L - 1.0), s * (W / 2 + 0.005), 1.35, -0.3, glass);
        P(box(0.3, 0.14, 0.04), s * (W / 2 - 0.3), 0.7, L / 2 + 0.01, head, lamp);
        P(box(0.2, 0.3, 0.04), s * (W / 2 - 0.2), 0.8, -L / 2 - 0.01, tail, lamp);
      }
      P(box(W - 0.1, 0.16, 0.08), 0, 0.38, L / 2 + 0.02, trim);
      break;
    }
    case 'truck': {
      const L = t.len, W = t.w;
      P(chamferBox(W, 1.9, 1.9, 0.2), 0, 0.6, L / 2 - 0.95, '#ffffff', paint); // cab
      P(box(W - 0.25, 0.75, 0.05), 0, 1.5, L / 2 - 0.02, glass);
      P(chamferBox(W + 0.1, 2.5, L - 2.1, 0.1), 0, 0.85, -1.0, '#e8e4da'); // box
      P(box(W - 0.2, 0.2, L - 1.0), 0, 0.5, -0.3, '#2a2a2a'); // chassis
      for (const s of [-1, 1]) {
        P(box(0.32, 0.18, 0.04), s * (W / 2 - 0.3), 0.85, L / 2 + 0.01, head, lamp);
        P(box(0.2, 0.24, 0.04), s * (W / 2 - 0.2), 0.8, -L / 2 + 0.02, tail, lamp);
      }
      break;
    }
  }
}
function wheelGeometry() {
  const B = new Builder();
  const tyre = new THREE.CylinderGeometry(1, 1, 1, 16);
  tyre.rotateZ(Math.PI / 2);
  B.add('w', tyre, new THREE.Matrix4(), '#1a1a1a');
  const rim = new THREE.CylinderGeometry(0.62, 0.62, 1.04, 10);
  rim.rotateZ(Math.PI / 2);
  B.add('w', rim, new THREE.Matrix4(), '#b9bcbf');
  const g = new THREE.Group();
  const meshes = B.build({ w: new THREE.MeshStandardMaterial({ vertexColors: true }) }, g);
  return meshes.w.geometry;
}

// ---------------------------------------------------------------- the traffic system
export function buildTraffic(scene, { people = null, quality = 1 } = {}) {
  const r = rng(888);
  const routes = {};
  for (const [k, w] of Object.entries(ROUTES)) routes[k] = buildRoute(w, { lane: LANES_OF[k] || LANE.avenue });
  const mat = std({ roughness: 0.38, metalness: 0.25 }, { glow: true, paint: true, wet: true, snow: true });
  const types = Object.keys(TYPES);
  const meshes = {};
  const geos = {};
  for (const type of types) {
    const B = new Builder();
    vehicleBody(B, type);
    const tmp = B.build({ v: mat }, null);
    geos[type] = tmp.v.geometry;
  }
  // the fleet: share of each type
  const mix = [['moto', 0.32], ['tuk', 0.14], ['car', 0.18], ['taxi', 0.07], ['pickup', 0.13], ['van', 0.08], ['truck', 0.08]];
  const routeW = { ring: 1.2, cross: 1.4, pagoda: 0.8, west: 0.8, east: 0.9, bridge: 1.1, thai: 0.9, hill: 0.45 };
  const total = Math.round(78 * quality);
  const veh = [];
  const wsum = Object.values(routeW).reduce((a, b) => a + b, 0);
  for (const [rk, w] of Object.entries(routeW)) {
    const rt = routes[rk];
    const n = Math.max(2, Math.round((total * w) / wsum));
    for (let i = 0; i < n; i++) {
      let k = r(), type = 'car';
      for (const [t, p] of mix) if ((k -= p) <= 0) {
        type = t;
        break;
      }
      if (rk === 'hill' && type === 'truck') type = 'pickup';
      // Myawaddy: the bridge is the Asian Highway, a lorry route between the two countries
      if ((rk === 'bridge' || rk === 'thai') && i % 3 === 0) type = 'truck';
      veh.push({ type, route: rt, rk, d: (i / n) * rt.len + r() * 3, v: 0, vmax: TYPES[type].speed * r.range(0.85, 1.1), pos: new THREE.Vector3(), yaw: 0, wait: 0, ghost: 0, spin: 0, col: new THREE.Color(r.pick(TYPES[type].cols)).convertSRGBToLinear() });
    }
  }
  for (const type of types) {
    const list = veh.filter((v) => v.type === type);
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(geos[type], mat, list.length);
    list.forEach((v, i) => {
      v.mesh = m;
      v.idx = i;
      m.setColorAt(i, v.col);
    });
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.name = 'traffic-' + type;
    scene.add(m);
    meshes[type] = m;
  }
  const wheelGeo = wheelGeometry();
  const wheelCount = veh.reduce((s, v) => s + TYPES[v.type].wheels.length, 0);
  const wheels = new THREE.InstancedMesh(wheelGeo, std({ roughness: 0.6 }, { snow: false }), wheelCount + 8);
  wheels.castShadow = true;
  wheels.frustumCulled = false;
  scene.add(wheels);
  // riders for two-wheelers and tuk-tuks
  if (people) {
    for (const v of veh) {
      const t = TYPES[v.type];
      if (!t.riders) continue;
      for (const [rx, rz] of t.riders) {
        v.rider = people.addRider(() => ({ pos: v.riderPos || v.pos, yaw: v.yaw, seat: t.seat * 0.95 }));
      }
      if (v.type === 'moto' && r.chance(0.35)) {
        v.pillion = people.addRider(() => ({ pos: v.pillionPos || v.pos, yaw: v.yaw, seat: t.seat * 1.02 }), true);
      }
    }
  }
  // ---- per-frame
  const grid = new Map();
  const key = (x, z) => ((Math.floor(x / 12) * 4096 + Math.floor(z / 12)) | 0);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
  const ahead = new THREE.Vector3();
  const lights = []; // headlight pools, refreshed every frame
  let player = null;
  function blockers(v, look) {
    const hx = Math.sin(v.yaw), hz = Math.cos(v.yaw);
    let best = look + 1;
    const gx0 = Math.floor((v.pos.x - look) / 12), gx1 = Math.floor((v.pos.x + look) / 12), gz0 = Math.floor((v.pos.z - look) / 12), gz1 = Math.floor((v.pos.z + look) / 12);
    const test = (ox, oz, oy, ow) => {
      const dx = ox - v.pos.x, dz = oz - v.pos.z;
      if (Math.abs(oy - v.pos.y) > 2.5) return;
      const along = dx * hx + dz * hz;
      if (along <= 0.3 || along > look) return;
      const side = Math.abs(dx * hz - dz * hx);
      if (side > TYPES[v.type].w / 2 + ow + 0.3 + along * 0.08) return;
      best = Math.min(best, along);
    };
    for (let i = gx0; i <= gx1; i++)
      for (let j = gz0; j <= gz1; j++) {
        const l = grid.get((i * 4096 + j) | 0);
        if (!l) continue;
        for (const o of l) if (o !== v) {
          // ignore oncoming traffic: headings more than ~120 degrees apart
          if (Math.cos(o.yaw - v.yaw) < -0.5) continue;
          test(o.pos.x, o.pos.z, o.pos.y, TYPES[o.type].w / 2);
        }
      }
    if (player) test(player.pos.x, player.pos.z, player.pos.y, 0.8);
    if (people) for (const a of people.query(v.pos.x + hx * look * 0.5, v.pos.z + hz * look * 0.5, look * 0.6)) if (!a.ride) test(a.pos.x, a.pos.z, a.pos.y, 0.3);
    return best;
  }
  function update(dt, { night = 0, wet = 0, speed = 1 } = {}) {
    dt = Math.min(dt, 0.05);
    grid.clear();
    for (const v of veh) {
      const k = key(v.pos.x, v.pos.z);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(v);
    }
    lights.length = 0;
    let wi = 0;
    for (const v of veh) {
      const t = TYPES[v.type];
      if (v.hidden) {
        v.mesh.setMatrixAt(v.idx, M.makeScale(0, 0, 0));
        v.pos.set(0, -999, 0);
        continue;
      }
      const look = 3 + t.len * 0.5 + v.v * 0.9;
      const gap = blockers(v, look);
      const stopAt = t.len / 2 + 1.6;
      let target = v.vmax * (1 - wet * 0.25) * speed;
      // slow down for curves: compare heading a little ahead
      const yA = sampleRoute(v.route, v.d + 6, ahead);
      const bend = Math.abs(Math.atan2(Math.sin(yA - v.yaw), Math.cos(yA - v.yaw)));
      target *= clamp(1.15 - bend * 1.3, 0.35, 1);
      if (gap < look) target = Math.min(target, Math.max(0, (gap - stopAt) * 1.4));
      if (v.ghost > 0) {
        v.ghost -= dt;
        target = Math.max(target, 1.8);
      } else if (v.v < 0.2 && target < 0.3) {
        v.wait += dt;
        if (v.wait > 4 + (v.idx % 5) * 0.6) (v.ghost = 1.6), (v.wait = 0);
      } else v.wait = 0;
      const acc = target > v.v ? 2.6 : 7.5;
      v.v += clamp(target - v.v, -acc * dt, acc * dt);
      v.d += v.v * dt;
      if (!v.route.loop && v.d > v.route.len) v.d = 0;
      v.yaw = sampleRoute(v.route, v.d, v.pos);
      v.spin += (v.v * dt) / 0.32;
      const lean = v.type === 'moto' ? clamp(-bend * Math.sign(Math.sin(yA - v.yaw)) * v.v * 0.05, -0.35, 0.35) : 0;
      // body: pitch with the slope of the road
      const yB = sampleRoute(v.route, v.d + 1.2, ahead);
      const pitch = -Math.atan2(ahead.y - v.pos.y, 1.2);
      Q.setFromEuler(E.set(pitch, v.yaw, lean, 'YXZ'));
      M.compose(v.pos, Q, S);
      v.mesh.setMatrixAt(v.idx, M);
      for (const [wx, wy, wz, wr, ww] of t.wheels) {
        const m2 = new THREE.Matrix4().compose(V.set(wx, wy, wz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), v.spin * (0.32 / wr)), new THREE.Vector3(ww, wr, wr));
        wheels.setMatrixAt(wi++, new THREE.Matrix4().multiplyMatrices(M, m2));
      }
      if (t.riders) {
        v.riderPos ||= new THREE.Vector3();
        v.riderPos.set(t.riders[0][0], 0, t.riders[0][1]).applyQuaternion(Q).add(v.pos);
        if (v.pillion !== undefined) {
          v.pillionPos ||= new THREE.Vector3();
          v.pillionPos.set(0, 0, -0.55).applyQuaternion(Q).add(v.pos);
        }
      }
      if (night > 0.3) lights.push({ x: v.pos.x + Math.sin(v.yaw) * (t.len / 2 + 4), z: v.pos.z + Math.cos(v.yaw) * (t.len / 2 + 4), r: v.type === 'moto' ? 3 : 4.5, c: '#fff2d0', i: 0.8, k: 'head' });
    }
    for (let i = wi; i < wheels.count; i++) wheels.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    wheels.instanceMatrix.needsUpdate = true;
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  }
  /** vehicles near a point (for the player's collisions) */
  function query(x, z, rad) {
    const out = [];
    for (const v of veh) if (Math.hypot(v.pos.x - x, v.pos.z - z) < rad + TYPES[v.type].len / 2) out.push(v);
    return out;
  }
  return {
    veh,
    routes,
    meshes,
    wheels,
    lights,
    update,
    query,
    setPlayer(p) {
      player = p;
    },
    setDensity(k) {
      // hide a share of vehicles by parking them far below the slab
      veh.forEach((v, i) => (v.hidden = i / veh.length > k));
    },
  };
}
