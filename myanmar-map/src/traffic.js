// Moving traffic on the map: cars on the real road network (routes found by shortest path
// over Natural Earth roads), trains on the real railways with station stops, planes on
// artistic air routes between airports, and boats on the rivers and the sea.
// A simulation only — not live traffic.
import * as THREE from 'three';
import { project } from './geo.js';
import { U } from './shared.js';

// ------------------------------------------------------------------ graph search over polylines
function buildGraph(lines) {
  const key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`; // nodes within ~2 km merge
  const nodes = new Map();
  const node = (p) => {
    const k = key(p);
    if (!nodes.has(k)) nodes.set(k, { p, edges: [] });
    return nodes.get(k);
  };
  for (const ln of lines)
    for (let i = 0; i < ln.length - 1; i++) {
      const a = node(ln[i]), b = node(ln[i + 1]);
      if (a === b) continue;
      const d = Math.hypot((a.p[0] - b.p[0]) * 0.95, a.p[1] - b.p[1]);
      a.edges.push([b, d]);
      b.edges.push([a, d]);
    }
  return [...nodes.values()];
}
function nearest(nodes, lonlat) {
  let best = null, bd = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.p[0] - lonlat[0], n.p[1] - lonlat[1]);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return [best, bd];
}
function shortest(nodes, a, b) {
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set();
  const open = [a];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i;
    const u = open.splice(bi, 1)[0];
    if (u === b) break;
    if (done.has(u)) continue;
    done.add(u);
    for (const [v, w] of u.edges) {
      const nd = dist.get(u) + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        open.push(v);
      }
    }
  }
  if (!prev.has(b)) return null;
  const path = [b.p];
  let u = b;
  while (prev.has(u)) {
    u = prev.get(u);
    path.push(u.p);
  }
  return path.reverse();
}

/** a path in world space with cumulative lengths, for sampling by distance */
class Path {
  constructor(pts) {
    this.pts = pts;
    this.len = [0];
    for (let i = 1; i < pts.length; i++) this.len.push(this.len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.total = this.len[this.len.length - 1];
  }
  at(d, out, dir) {
    d = Math.max(0, Math.min(this.total, d));
    let lo = 0, hi = this.len.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.len[m] <= d) lo = m;
      else hi = m;
    }
    const a = this.pts[lo], b = this.pts[hi];
    const f = (d - this.len[lo]) / Math.max(1e-6, this.len[hi] - this.len[lo]);
    out.copy(a).lerp(b, f);
    if (dir) dir.subVectors(b, a).normalize();
    return out;
  }
}

const ROADS = [
  ['yangon', 'naypyidaw'], ['naypyidaw', 'mandalay'], ['mandalay', 'bagan'], ['mandalay', 'lashio'], ['lashio', 'muse'],
  ['mandalay', 'myitkyina'], ['naypyidaw', 'taunggyi'], ['yangon', 'mawlamyine'], ['mawlamyine', 'myawaddy'], ['mawlamyine', 'myeik'], ['taunggyi', 'tachileik'],
];
const RAILS = [['yangon', 'mandalay'], ['mandalay', 'myitkyina'], ['mandalay', 'lashio'], ['yangon', 'mawlamyine']];
const AIRPORTS = {
  yangon: [96.133, 16.907], mandalay: [95.978, 21.702], naypyidaw: [96.2, 19.623], heho: [96.792, 20.747], bagan: [94.93, 21.179],
  myitkyina: [97.352, 25.383], lashio: [97.752, 22.977], tachileik: [99.936, 20.484], myeik: [98.621, 12.44], sittwe: [92.872, 20.133], dawei: [98.204, 14.104], kawthaung: [98.538, 10.049],
};
const FLIGHTS = [['yangon', 'mandalay'], ['yangon', 'heho'], ['yangon', 'bagan'], ['mandalay', 'myitkyina'], ['yangon', 'myeik'], ['yangon', 'sittwe'], ['mandalay', 'tachileik'], ['yangon', 'dawei'], ['naypyidaw', 'yangon'], ['myeik', 'kawthaung'], ['mandalay', 'lashio']];
// sea lanes (lon, lat)
const SEA = [
  [[96.25, 16.6], [96.3, 16.2], [96.6, 15.6], [97.3, 15.0], [97.6, 14.2], [97.9, 13.2], [98.2, 12.3], [98.4, 11.2], [98.5, 10.2]],
  [[96.25, 16.6], [95.8, 15.8], [94.9, 15.6], [94.1, 16.0], [93.9, 17.6], [93.6, 18.8], [92.8, 19.8]],
  [[98.3, 12.6], [98.1, 12.2], [98.2, 11.7], [98.45, 12.0], [98.3, 12.6]],
  [[97.55, 16.4], [97.3, 16.0], [96.9, 15.9], [96.6, 16.3], [96.25, 16.6]],
];

const carGeo = new THREE.BoxGeometry(1.1, 0.45, 0.55).translate(0, 0.25, 0);
const lightGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function buildTraffic(scene, geo, cities) {
  const group = new THREE.Group();
  scene.add(group);
  const city = (id) => cities.find((c) => c.id === id);
  const info = { roads: [], rails: [], failed: [] };

  // ---------------- roads
  const rnodes = buildGraph(geo.roads.map((r) => r.pts));
  const roadPaths = [];
  for (const [a, b] of ROADS) {
    const ca = city(a), cb = city(b);
    const [na, da] = nearest(rnodes, [ca.lon, ca.lat]), [nb, db] = nearest(rnodes, [cb.lon, cb.lat]);
    const path = da < 0.35 && db < 0.35 ? shortest(rnodes, na, nb) : null;
    if (!path) {
      info.failed.push(`${a}-${b}`);
      continue;
    }
    const pts = geo.resample(geo.line([[ca.lon, ca.lat], ...path, [cb.lon, cb.lat]], 0), 2, 0.45);
    roadPaths.push(new Path(pts));
    info.roads.push([a, b, path.length]);
  }
  const nCars = roadPaths.length * 14;
  const cars = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 }), nCars);
  const carCols = ['#d64032', '#f2f2ee', '#2f6fb3', '#e3b23c', '#3a3f46', '#2f8f63'];
  const carState = [];
  for (let i = 0; i < nCars; i++) {
    cars.setColorAt(i, new THREE.Color(carCols[i % carCols.length]));
    const path = roadPaths[i % roadPaths.length];
    carState.push({ path, d: Math.random() * path.total, v: 7 + Math.random() * 5, dir: i % 2 ? 1 : -1, truck: Math.random() < 0.3 });
  }
  cars.castShadow = true;
  group.add(cars);
  // head and tail lights: additive glows that show at night
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight },
    vertexShader: 'varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; varying vec3 vC; uniform float uNight; void main(){ float d = length(vU - 0.5); float a = exp(-d * d * 30.0) * uNight; gl_FragColor = vec4(vC * a * 3.0, a); }',
  });
  const glows = new THREE.InstancedMesh(lightGeo, glowMat, nCars * 2);
  for (let i = 0; i < nCars; i++) {
    glows.setColorAt(i * 2, new THREE.Color('#fff0c8'));
    glows.setColorAt(i * 2 + 1, new THREE.Color('#ff3020'));
  }
  glows.frustumCulled = false;
  glows.renderOrder = 4;
  group.add(glows);

  // ---------------- trains
  const tnodes = buildGraph(geo.rails);
  const trains = [];
  const wagonGeo = new THREE.BoxGeometry(1.5, 0.55, 0.55).translate(0, 0.3, 0);
  const locoMat = new THREE.MeshStandardMaterial({ color: '#2f5f8a', roughness: 0.5 });
  const wagonMat = new THREE.MeshStandardMaterial({ color: '#b7442f', roughness: 0.6, emissive: '#ffcf80', emissiveIntensity: 0 });
  for (const [a, b] of RAILS) {
    const ca = city(a), cb = city(b);
    const [na, da] = nearest(tnodes, [ca.lon, ca.lat]), [nb, db] = nearest(tnodes, [cb.lon, cb.lat]);
    const path = da < 0.4 && db < 0.4 ? shortest(tnodes, na, nb) : null;
    if (!path) {
      info.failed.push(`rail ${a}-${b}`);
      continue;
    }
    const p = new Path(geo.resample(geo.line(path, 0), 1.5, 0.45));
    // stations: the cities along the line
    const stations = [];
    for (const c of cities) {
      let best = Infinity, bd = 0;
      for (let d = 0; d < p.total; d += 3) {
        const q = p.at(d, new THREE.Vector3());
        const dd = Math.hypot(q.x - c.pos.x, q.z - c.pos.z);
        if (dd < best) {
          best = dd;
          bd = d;
        }
      }
      if (best < 14) stations.push(bd);
    }
    const n = 7;
    const mesh = new THREE.InstancedMesh(wagonGeo, wagonMat, n);
    const loco = new THREE.Mesh(wagonGeo, locoMat);
    mesh.castShadow = loco.castShadow = true;
    group.add(mesh, loco);
    trains.push({ path: p, d: Math.random() * p.total, dir: trains.length % 2 ? -1 : 1, v: 0, stations, mesh, loco, n, wait: 0, name: `${a}-${b}` });
    info.rails.push([a, b]);
  }

  // ---------------- planes on great-circle-ish arcs
  const planes = [];
  const planeGeo = (() => {
    const body = new THREE.CapsuleGeometry(0.22, 1.6, 4, 8).rotateZ(Math.PI / 2);
    const wing = new THREE.BoxGeometry(0.5, 0.05, 2.2);
    const tail = new THREE.BoxGeometry(0.3, 0.45, 0.05).translate(-0.9, 0.25, 0);
    const stab = new THREE.BoxGeometry(0.25, 0.04, 0.8).translate(-0.9, 0.05, 0);
    const parts = [body, wing, tail, stab].map((g) => g.toNonIndexed());
    for (const g of parts) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const pos = [], nor = [];
    for (const g of parts) {
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  })();
  const planeMat = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.35, metalness: 0.2 });
  const arcs = new THREE.Group();
  const arcMat = new THREE.LineDashedMaterial({ color: '#d6b778', dashSize: 6, gapSize: 5, transparent: true, opacity: 0.2 });
  for (const [a, b] of FLIGHTS) {
    const A = project(...AIRPORTS[a]), B = project(...AIRPORTS[b]);
    A.y = geo.surfaceAt(A.x, A.z) + 0.6;
    B.y = geo.surfaceAt(B.x, B.z) + 0.6;
    const len = A.distanceTo(B);
    const cruise = 70 + Math.min(40, len * 0.04);
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const f = i / 80;
      const p = A.clone().lerp(B, f);
      // climb, cruise, descend
      const up = Math.min(1, f / 0.18, (1 - f) / 0.22);
      p.y = THREE.MathUtils.lerp(A.y, B.y, f) + cruise * Math.sin((Math.min(1, up) * Math.PI) / 2);
      pts.push(p);
    }
    const path = new Path(pts);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), arcMat);
    line.computeLineDistances();
    arcs.add(line);
    const mesh = new THREE.Mesh(planeGeo, planeMat);
    mesh.scale.setScalar(1.6);
    mesh.userData.plane = { from: a, to: b };
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff4040' }));
    nav.position.set(0, 0.3, 0);
    mesh.add(nav);
    group.add(mesh);
    planes.push({ path, mesh, nav, d: Math.random() * path.total, v: 38 + Math.random() * 10, dir: planes.length % 2 ? -1 : 1 });
  }
  group.add(arcs);

  // ---------------- boats: on the Ayeyarwady and the sea lanes
  const boats = [];
  const boatGeo = new THREE.BoxGeometry(1.6, 0.35, 0.5).translate(0, 0.18, 0);
  const boatMat = new THREE.MeshStandardMaterial({ color: '#f0ebe0', roughness: 0.6 });
  const shipMat = new THREE.MeshStandardMaterial({ color: '#3c4f63', roughness: 0.5 });
  const lanes = [];
  const irr = geo.rivers.filter((r) => r.id === 'irrawaddy').sort((a, b) => b.pts.length - a.pts.length)[0];
  if (irr) lanes.push({ path: new Path(geo.resample(geo.line(irr.pts, 0), 2, 0)), river: true, n: 10 });
  for (const s of SEA) lanes.push({ path: new Path(geo.resample(s.map(([lon, lat]) => project(lon, lat)), 3, 0).map((p) => p.setY(0.05))), river: false, n: 5 });
  for (const lane of lanes) {
    for (let i = 0; i < lane.n; i++) {
      const big = !lane.river && i % 2 === 0;
      const m = new THREE.Mesh(boatGeo, big ? shipMat : boatMat);
      m.scale.setScalar(big ? 2.2 : 1);
      m.castShadow = true;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }));
      lamp.position.y = 0.6;
      m.add(lamp);
      group.add(m);
      boats.push({ lane, mesh: m, lamp, d: Math.random() * lane.path.total, v: lane.river ? 2.5 : 4, dir: i % 2 ? 1 : -1 });
    }
  }

  const o = new THREE.Object3D(), p = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
  const show = { roads: true, rails: true, planes: true, ships: true };
  return {
    group, info, planes, arcs, show,
    update(dt, night, camDist) {
      const scale = THREE.MathUtils.clamp(camDist / 900, 0.35, 1.6); // vehicles stay readable from far away
      cars.visible = glows.visible = show.roads;
      if (show.roads) {
        for (let i = 0; i < nCars; i++) {
          const s = carState[i];
          s.d += s.v * s.dir * dt;
          if (s.d > s.path.total) s.d -= s.path.total;
          if (s.d < 0) s.d += s.path.total;
          s.path.at(s.d, p, dir);
          if (s.dir < 0) dir.negate();
          side.set(-dir.z, 0, dir.x).multiplyScalar(0.45);
          p.add(side);
          o.position.copy(p);
          o.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
          o.scale.set(s.truck ? 1.5 * scale : scale, scale, scale);
          o.updateMatrix();
          cars.setMatrixAt(i, o.matrix);
          // headlight glow ahead, tail light behind
          o.position.copy(p).addScaledVector(dir, 1.2 * scale);
          o.position.y += 0.08;
          o.rotation.set(0, 0, 0);
          o.scale.setScalar(2.2 * scale);
          o.updateMatrix();
          glows.setMatrixAt(i * 2, o.matrix);
          o.position.copy(p).addScaledVector(dir, -0.8 * scale);
          o.position.y += 0.08;
          o.scale.setScalar(1.1 * scale);
          o.updateMatrix();
          glows.setMatrixAt(i * 2 + 1, o.matrix);
        }
        cars.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
      }
      wagonMat.emissiveIntensity = night * 0.8;
      for (const tr of trains) {
        tr.mesh.visible = tr.loco.visible = show.rails;
        if (!show.rails) continue;
        // slow into stations, wait, pull away
        if (tr.wait > 0) tr.wait -= dt;
        else {
          let nearSt = Infinity;
          for (const s of tr.stations) nearSt = Math.min(nearSt, (s - tr.d) * tr.dir >= 0 ? (s - tr.d) * tr.dir : Infinity);
          const target = nearSt < 25 ? Math.max(1.2, nearSt * 0.5) : 11;
          tr.v += (target - tr.v) * Math.min(1, dt * 0.8);
          tr.d += tr.v * tr.dir * dt;
          if (nearSt < 0.8) {
            tr.wait = 3.5;
            tr.d += tr.dir * 1.2;
          }
          if (tr.d > tr.path.total || tr.d < 0) {
            tr.dir *= -1;
            tr.d = Math.max(0, Math.min(tr.path.total, tr.d));
          }
        }
        for (let k = 0; k <= tr.n; k++) {
          tr.path.at(tr.d - tr.dir * k * 1.75 * scale, p, dir);
          o.position.copy(p);
          o.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
          o.scale.setScalar(scale);
          o.updateMatrix();
          if (k === 0) tr.loco.matrix.copy(o.matrix), (tr.loco.matrixAutoUpdate = false);
          else tr.mesh.setMatrixAt(k - 1, o.matrix);
        }
        tr.mesh.instanceMatrix.needsUpdate = true;
      }
      arcs.visible = show.planes;
      for (const pl of planes) {
        pl.mesh.visible = show.planes;
        pl.d += pl.v * dt;
        if (pl.d > pl.path.total) {
          pl.d = 0;
          pl.dir *= -1;
          pl.path.pts.reverse();
          pl.path = new Path(pl.path.pts);
        }
        pl.path.at(pl.d, pl.mesh.position, dir);
        pl.mesh.rotation.set(0, Math.atan2(-dir.z, dir.x), Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)));
        pl.mesh.scale.setScalar(1.6 * scale);
        pl.nav.visible = Math.sin(performance.now() / 160) > 0.6;
      }
      for (const b of boats) {
        b.mesh.visible = show.ships;
        b.d += b.v * b.dir * dt;
        const T = b.lane.path.total;
        if (b.d > T) b.d -= T;
        if (b.d < 0) b.d += T;
        b.lane.path.at(b.d, b.mesh.position, dir);
        if (b.dir < 0) dir.negate();
        if (b.lane.river) b.mesh.position.y += 0.05;
        b.mesh.rotation.y = Math.atan2(-dir.z, dir.x);
        b.mesh.position.y += Math.sin(performance.now() / 600 + b.d) * 0.04;
        b.lamp.visible = night > 0.3;
      }
    },
  };
}
