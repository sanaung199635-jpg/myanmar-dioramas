// Boats on the Thanlwin: the Bilu Island ferry shuttling between its two jetties, longtail
// boats and a rice barge going up and down the river (threading between the bridge piers and
// round Gaungse Kyun), and small boats moored by the riverside steps, all riding the water
// level and bobbing. The ferry and the moving boats leave ripples behind them.
import * as THREE from 'three';
import { G, Builder, std, box, cyl, T, rng, clamp, lerp, smooth } from './core.js';
import { riverZ, RIVER, JETTY, ISLAND, BRIDGE, HALF } from './layout.js';
import { PIERS } from './bridge.js';

/** a hull: a box tapered to a pointed, raised bow and a narrower stern; length along +z */
function hull(L, W, H, bow = 0.6) {
  const g = new THREE.BoxGeometry(W, H, L, 4, 2, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + H / 2;
    const z = p.getZ(i), t = z / (L / 2); // -1 stern .. 1 bow
    const taper = t > 0 ? 1 - Math.pow(t, 1.6) * 0.92 : 1 - Math.pow(-t, 3) * 0.35;
    const keel = y < H * 0.5 ? 0.55 + 0.45 * (y / (H * 0.5)) : 1; // narrower at the bottom
    x *= taper * keel;
    y += Math.max(0, t) ** 2.2 * H * bow; // the bow sweeps up
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildBoats(scene, water) {
  const r = rng(808);
  const mats = {
    wood: std({ roughness: 0.75 }, { bump: 'wood', bumpK: 1.0, wet: true }),
    paint: std({ roughness: 0.5 }, { wet: true }),
    cloth: std({ roughness: 0.9, side: THREE.DoubleSide }, {}),
    bulb: std({ roughness: 0.4 }, { glow: true }),
  };
  const group = new THREE.Group();
  group.name = 'boats';
  scene.add(group);
  const make = (fill) => {
    const B = new Builder();
    fill(B);
    const g = new THREE.Group();
    B.build(mats, g);
    group.add(g);
    return g;
  };

  // ---- the ferry: a two-deck wooden boat with a blue roof, benches and lanterns
  const ferry = make((B) => {
    B.add('paint', hull(17, 5.2, 1.5, 0.5), T(0, -0.7, 0), '#2a5a8a');
    B.add('paint', box(5.0, 0.18, 15.5), T(0, 0.75, -0.4), '#e8e2d2'); // the gunwale band
    B.add('wood', box(4.6, 0.12, 15), T(0, 0.8, -0.5), '#8a6a48'); // the deck
    for (const [x, z] of [[-2.1, -7], [2.1, -7], [-2.1, -2.5], [2.1, -2.5], [-2.1, 2], [2.1, 2], [-2.1, 5.5], [2.1, 5.5]]) B.add('paint', cyl(0.08, 0.08, 2.4, 6), T(x, 0.9, z), '#f2eee4');
    B.add('wood', box(4.8, 0.14, 13.5), T(0, 3.3, -0.8), '#7a5a3a'); // upper deck
    for (const s of [-1, 1]) B.add('paint', box(0.06, 0.8, 13.5), T(s * 2.4, 3.44, -0.8), '#f2eee4');
    for (const [x, z] of [[-2.1, -6.5], [2.1, -6.5], [-2.1, 0], [2.1, 0], [-2.1, 4.8], [2.1, 4.8]]) B.add('paint', cyl(0.07, 0.07, 2.1, 6), T(x, 3.44, z), '#f2eee4');
    B.add('paint', box(5.2, 0.16, 14), T(0, 5.55, -0.8), '#2f6aa8'); // roof
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.add('wood', box(0.8, 0.4, 2.2), T(s * 1.2, 0.92, -6 + i * 3.4), '#5a3a22'); // benches
    B.add('paint', box(1.8, 1.8, 2.0), T(0, 3.44, 5.2), '#e8e2d2'); // wheelhouse
    B.add('paint', box(1.6, 0.7, 0.05), T(0, 4.3, 6.22), '#33475a');
    for (const z of [-7, 0, 6]) B.add('bulb', new THREE.SphereGeometry(0.16, 8, 6), T(0, 5.3, z), '#ffe0a0', { glow: -2 });
    B.add('paint', box(0.06, 1.0, 0.7), T(0, 5.7, -7.4), '#d8262a'); // a small flag
  });
  const ferryPath = { a: new THREE.Vector3(JETTY.x - 4, 0, JETTY.z1 + 4.5), b: new THREE.Vector3(JETTY.far.x + 4, 0, JETTY.far.z0 - 4.5) };
  const F = { t: 0, phase: 0 }; // phases: 0 at town, 1 crossing, 2 at island, 3 back
  const DUR = [16, 30, 14, 30];

  // ---- longtail boats and a barge: lanes chosen to pass between the bridge piers
  const lanePier = (z) => {
    // the nearest gap between piers at the bridge line
    let best = z, bd = 1e9;
    for (let i = 0; i < PIERS.length - 1; i++) {
      const m = (PIERS[i] + PIERS[i + 1]) / 2;
      if (Math.abs(m - z) < bd) (bd = Math.abs(m - z)), (best = m);
    }
    return best;
  };
  const movers = [];
  const longtail = (col) =>
    make((B) => {
      B.add('paint', hull(8.5, 1.7, 0.8, 1.1), T(0, -0.35, 0), col);
      B.add('wood', box(1.4, 0.08, 6.5), T(0, 0.38, -0.3), '#7a5a3a');
      B.add('paint', box(1.8, 0.1, 0.12), T(0, 0.45, 3.6), '#f2c230');
      // a canopy over the middle and the long-tail engine at the stern
      for (const [x, z] of [[-0.7, -1.2], [0.7, -1.2], [-0.7, 1.2], [0.7, 1.2]]) B.add('wood', cyl(0.04, 0.04, 1.3, 5), T(x, 0.4, z), '#4a3524');
      B.add('cloth', box(1.9, 0.06, 3), T(0, 1.7, 0), r.pick(['#2f6aa8', '#c8402a', '#3a8a5a', '#e0a428']));
      B.add('paint', box(0.5, 0.45, 0.7), T(0, 0.5, -4.1), '#3a3d40');
      B.add('paint', cyl(0.04, 0.04, 3.2, 5), T(0, 0.65, -4.5, 0, Math.PI / 2 + 0.25), '#6a6d70');
      B.add('bulb', new THREE.SphereGeometry(0.09, 6, 5), T(0, 1.85, 1.3), '#ffd27a', { glow: -2 });
    });
  const barge = () =>
    make((B) => {
      B.add('paint', hull(20, 5.5, 1.6, 0.35), T(0, -0.85, 0), '#4a3a2e');
      B.add('paint', box(5.4, 0.2, 18), T(0, 0.75, -0.6), '#b8402a');
      // a load of rice sacks under a tarpaulin and a cabin at the stern
      B.add('cloth', box(4.4, 1.4, 11), T(0, 0.85, 1.2), '#5a7a8a');
      for (let i = 0; i < 10; i++) B.add('cloth', box(0.9, 0.5, 0.7), T(r.range(-1.8, 1.8), 2.25, r.range(-3.5, 6)), '#e8dcc0');
      B.add('wood', box(4.0, 2.2, 3.4), T(0, 0.85, -6.8), '#7a5a3a');
      B.add('paint', box(4.4, 0.15, 3.8), T(0, 3.05, -6.8), '#2a5a8a');
      B.add('bulb', new THREE.SphereGeometry(0.15, 8, 6), T(0, 3.4, -6.8), '#ffe0a0', { glow: -2 });
    });
  const cols = ['#c8402a', '#2a7a9a', '#3a8a5a', '#e8e2d2', '#d8a030', '#8a3a7a'];
  // only the two middle gaps: the outer ones would run into the jetties' piers
  const laneZs = [196, 218, 196, 218].map(lanePier);
  for (let i = 0; i < 5; i++) {
    const big = i === 4;
    movers.push({
      g: big ? barge() : longtail(cols[i % cols.length]),
      x: r.range(-HALF, HALF),
      lane: laneZs[i % laneZs.length] - riverZ(BRIDGE.x),
      dir: i % 2 ? 1 : -1,
      v: big ? 2.6 : r.range(6, 9),
      ph: r() * 6,
      big,
      k: 0,
    });
  }
  // the island pushes the lanes aside
  const laneAt = (m, x) => {
    let z = riverZ(x) + m.lane;
    const d = z - ISLAND.z, near = Math.exp(-(((x - ISLAND.x) / 34) ** 2));
    if (Math.abs(d) < ISLAND.r + 12) z += Math.sign(d || 1) * (ISLAND.r + 12 - Math.abs(d)) * near;
    return z;
  };

  // ---- moored boats by the steps and along the Bilu bank
  const moored = [];
  for (const [x, side] of [[-236, -1], [32, -1], [96, -1], [176, -1], [238, -1], [-120, 1], [-20, 1], [120, 1], [200, 1]]) {
    for (let k = 0; k < (side < 0 ? 2 : 1); k++) {
      const g = longtail(r.pick(cols));
      const gx = x + (k ? 5 : -3) + r.range(-1, 1);
      // where the water starts at normal level, a little out from the bank
      const zEdge = riverZ(gx) + side * (RIVER.bank - 11);
      moored.push({ g, x: gx, z: zEdge, yaw: (side < 0 ? Math.PI / 2 : -Math.PI / 2) + r.range(-0.25, 0.25), ph: r() * 6 });
    }
  }

  const tmp = new THREE.Vector3();
  let rip = 0;
  function update(dt) {
    const t = G.uTime.value, L = water.level;
    // the ferry: wait, cross, wait, cross back, easing in and out
    F.t += dt;
    if (F.t > DUR[F.phase]) (F.t = 0), (F.phase = (F.phase + 1) % 4);
    let k = F.phase === 0 ? 0 : F.phase === 2 ? 1 : F.phase === 1 ? smooth(0, DUR[1], F.t) : 1 - smooth(0, DUR[3], F.t);
    tmp.lerpVectors(ferryPath.a, ferryPath.b, k);
    // a slight curve downstream mid-crossing
    tmp.x += Math.sin(k * Math.PI) * 10;
    ferry.position.set(tmp.x, L + Math.sin(t * 1.3) * 0.05, tmp.z);
    const heading = Math.atan2(ferryPath.b.x - ferryPath.a.x, ferryPath.b.z - ferryPath.a.z) + Math.cos(k * Math.PI) * 0.12;
    ferry.rotation.set(Math.sin(t * 1.1) * 0.012, F.phase === 3 || F.phase === 0 ? heading + Math.PI : heading, Math.sin(t * 0.9) * 0.02);
    rip += dt;
    const moving = F.phase === 1 || F.phase === 3;
    if (rip > 1.1 && moving) {
      rip = 0;
      water.ripple(ferry.position.x, ferry.position.z, 0.35);
    }
    for (const m of movers) {
      m.x += m.dir * m.v * dt;
      if (m.x > HALF + 12) m.x = -HALF - 12;
      if (m.x < -HALF - 12) m.x = HALF + 12;
      const z = laneAt(m, m.x), z2 = laneAt(m, m.x + m.dir * 2);
      m.g.position.set(m.x, L + Math.sin(t * 2 + m.ph) * (m.big ? 0.04 : 0.07), z);
      m.g.rotation.set(m.big ? 0 : -0.04, Math.atan2(m.dir * 2, z2 - z), Math.sin(t * 1.7 + m.ph) * 0.03);
      m.g.visible = Math.abs(m.x) < HALF - 6;
      if ((m.k += dt) > (m.big ? 2 : 0.9) && m.g.visible && moving === false) {
        m.k = 0;
        water.ripple(m.x - m.dir * 3, z, m.big ? 0.3 : 0.22);
      }
    }
    for (const m of moored) {
      const dry = L < -3.6; // at low water the boats sit on the mud
      m.g.position.set(m.x, dry ? Math.max(L, -3.7) : L + Math.sin(t * 1.4 + m.ph) * 0.05, m.z);
      m.g.rotation.set(Math.sin(t * 1.2 + m.ph) * 0.02, m.yaw + Math.sin(t * 0.3 + m.ph) * 0.05, Math.sin(t * 1.1 + m.ph) * 0.03);
    }
  }
  return { group, ferry, update };
}
