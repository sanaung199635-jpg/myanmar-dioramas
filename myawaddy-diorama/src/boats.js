// Boats on the Moei: small wooden boats that ferry people and goods straight across the river
// between the two banks (waiting at each bank, then crossing), and boats pulled up along both
// shores, all riding the water level and bobbing. Crossing boats leave ripples behind them.
import * as THREE from 'three';
import { G, Builder, std, box, cyl, T, rng, smooth } from './core.js';
import { riverZ, RIVER } from './layout.js';

/** a hull: a box tapered to a pointed, raised bow and a narrower stern; length along +z */
function hull(L, W, H, bow = 0.6) {
  const g = new THREE.BoxGeometry(W, H, L, 4, 2, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + H / 2;
    const z = p.getZ(i), t = z / (L / 2);
    const taper = t > 0 ? 1 - Math.pow(t, 1.6) * 0.92 : 1 - Math.pow(-t, 3) * 0.35;
    const keel = y < H * 0.5 ? 0.55 + 0.45 * (y / (H * 0.5)) : 1;
    x *= taper * keel;
    y += Math.max(0, t) ** 2.2 * H * bow;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildBoats(scene, water) {
  const r = rng(515);
  const mats = {
    wood: std({ roughness: 0.75 }, { bump: 'wood', bumpK: 1.0, wet: true }),
    paint: std({ roughness: 0.5 }, { wet: true }),
    cloth: std({ roughness: 0.9, side: THREE.DoubleSide }, {}),
    bulb: std({ roughness: 0.4 }, { glow: true }),
  };
  const group = new THREE.Group();
  group.name = 'boats';
  scene.add(group);
  const cols = ['#2a7a9a', '#c8402a', '#3a8a5a', '#e8e2d2', '#d8a030'];
  const boat = (col, load) => {
    const B = new Builder();
    B.add('paint', hull(7.5, 1.8, 0.8, 0.9), T(0, -0.35, 0), col);
    B.add('wood', box(1.5, 0.08, 5.8), T(0, 0.38, -0.2), '#7a5a3a');
    B.add('paint', box(1.9, 0.1, 0.12), T(0, 0.45, 3.2), '#f2c230');
    B.add('paint', box(0.45, 0.4, 0.6), T(0, 0.5, -3.6), '#3a3d40');
    B.add('paint', cyl(0.04, 0.04, 2.6, 5), T(0, 0.6, -3.9, 0, Math.PI / 2 + 0.25), '#6a6d70');
    if (load) {
      // sacks and a few bundles, or passengers under a sunshade
      for (let i = 0; i < 6; i++) B.add('cloth', box(0.6, 0.45, 0.8), T(r.range(-0.4, 0.4), 0.45, r.range(-2, 2)), r.pick(['#e8dcc0', '#c8b48a', '#5a7a8a']));
    } else {
      for (const [x, z] of [[-0.7, -1], [0.7, -1], [-0.7, 1.2], [0.7, 1.2]]) B.add('wood', cyl(0.04, 0.04, 1.3, 5), T(x, 0.4, z), '#4a3524');
      B.add('cloth', box(1.9, 0.06, 2.8), T(0, 1.7, 0.1), r.pick(['#2f6aa8', '#c8402a', '#e0a428']));
      for (let i = 0; i < 3; i++) B.add('cloth', box(0.45, 0.7, 0.4), T(i % 2 ? 0.35 : -0.35, 0.45, -0.8 + i * 0.9), r.pick(['#3a4a7a', '#7a2a3a', '#d8c8a8', '#2a6a5a']));
    }
    B.add('bulb', new THREE.SphereGeometry(0.09, 6, 5), T(0, 1.8, 1.2), '#ffd27a', { glow: -2 });
    const g = new THREE.Group();
    B.build(mats, g);
    group.add(g);
    return g;
  };
  // crossing boats: away from the bridge, each with its own timetable
  const reach = RIVER.bank - 10.5;
  const cross = [-182, -96, 84, 170].map((x, i) => ({ g: boat(cols[i], i % 2), x, t: r() * 20, phase: i % 4, dur: [10 + r() * 6, 13, 9 + r() * 6, 13], ph: r() * 6, k: 0 }));
  // boats pulled up along both banks
  const moored = [];
  for (const [x, side] of [[-230, -1], [-150, -1], [-60, -1], [110, -1], [210, -1], [-200, 1], [-120, 1], [60, 1], [140, 1], [236, 1]]) {
    const g = boat(r.pick(cols), r() < 0.4);
    moored.push({ g, x: x + r.range(-3, 3), z: riverZ(x) + side * (reach + 1.2), yaw: (side < 0 ? Math.PI / 2 : -Math.PI / 2) + r.range(-0.3, 0.3), ph: r() * 6 });
  }
  function update(dt) {
    const t = G.uTime.value, L = water.level;
    for (const c of cross) {
      c.t += dt;
      if (c.t > c.dur[c.phase]) (c.t = 0), (c.phase = (c.phase + 1) % 4);
      const k = c.phase === 0 ? 0 : c.phase === 2 ? 1 : c.phase === 1 ? smooth(0, c.dur[1], c.t) : 1 - smooth(0, c.dur[3], c.t);
      const z0 = riverZ(c.x) - reach, z1 = riverZ(c.x) + reach;
      const x = c.x + Math.sin(k * Math.PI) * 6; // carried a little downstream mid-river
      c.g.position.set(x, L + Math.sin(t * 2 + c.ph) * 0.06, z0 + (z1 - z0) * k);
      const going = c.phase === 3 || c.phase === 0 ? -1 : 1;
      c.g.rotation.set(-0.03, going > 0 ? 0.12 : Math.PI - 0.12, Math.sin(t * 1.7 + c.ph) * 0.03);
      if ((c.phase === 1 || c.phase === 3) && (c.k += dt) > 0.9) {
        c.k = 0;
        water.ripple(x, c.g.position.z - going * 3, 0.22);
      }
    }
    for (const m of moored) {
      const dry = L < -3.4;
      m.g.position.set(m.x, dry ? Math.max(L, -3.5) : L + Math.sin(t * 1.4 + m.ph) * 0.05, m.z);
      m.g.rotation.set(Math.sin(t * 1.2 + m.ph) * 0.02, m.yaw + Math.sin(t * 0.3 + m.ph) * 0.05, Math.sin(t * 1.1 + m.ph) * 0.03);
    }
  }
  return { group, update };
}
