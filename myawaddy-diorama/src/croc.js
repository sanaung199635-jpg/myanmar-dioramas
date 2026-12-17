// Myikyaungon, the crocodile pagoda: a walled compound by the river with a huge crocodile
// lying in it, jaws open, scutes along its back, a gilded terrace and bell stupa riding on its
// shoulders, a white stair up its flank, small stupas, lamps and a pyatthat gate on the street.
import * as THREE from 'three';
import { Builder, std, patch, chamferBox, box, cyl, lathe, T, rng } from './core.js';
import { BLOCKS, KERB, occupyRot } from './layout.js';

// the compound takes the south-east block, beside the riverside road
const B0 = BLOCKS.find((q) => q.use === 'mall');
export const CROC = { x: (B0.x0 + B0.x1) / 2, z: B0.z0 + 44, len: 88, top: 31 };

const egg = (rx, ry, rz) => new THREE.SphereGeometry(1, 28, 16).scale(rx, ry, rz);

export function buildCroc(scene) {
  const B = new Builder();
  const r = rng(41);
  const X = CROC.x, Z = CROC.z, Y = KERB;
  const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => T(X + x, Y + y, Z + z, ry, rx, rz, s, s, s);
  const skin = '#5d7448', skin2 = '#4a5f3a', belly = '#b9b48a';
  // ---- the compound: paving, a low white wall, a gate with a pyatthat roof
  const W = B0.x1 - B0.x0 - 8, D = 74;
  B.add('pave', box(W, 0.12, D), at(0, 0, 0), '#cfc6b4');
  for (const s of [-1, 1]) {
    B.add('wall', chamferBox(W, 1.6, 0.6, 0.08), at(0, 0, (s * D) / 2), '#f3eee3');
    B.add('wall', chamferBox(0.6, 1.6, D, 0.08), at((s * W) / 2, 0, 0), '#f3eee3');
    B.add('trim', box(W + 0.4, 0.18, 0.8), at(0, 1.6, (s * D) / 2), '#c99a3e');
    B.add('trim', box(0.8, 0.18, D + 0.4), at((s * W) / 2, 1.6, 0), '#c99a3e');
  }
  // the gate on the north wall, on the street
  {
    const gz = -D / 2;
    for (const s of [-1, 1]) B.add('wall', chamferBox(1.6, 5.2, 1.6, 0.1), at(s * 4.2, 0, gz), '#f6f1e6');
    B.add('wall', chamferBox(10, 1.2, 2.2, 0.1), at(0, 5.2, gz), '#f6f1e6');
    let gy = 6.4;
    for (let i = 0; i < 5; i++) {
      const w = 9.6 - i * 1.7, h = 1.1 - i * 0.08;
      const roof = new THREE.ConeGeometry(w * 0.72, h, 4, 1).rotateY(Math.PI / 4);
      B.add('lacquer', roof, at(0, gy + h / 2, gz), i % 2 ? '#8c2a22' : '#a8362a');
      B.add('gold', box(w * 0.42, 0.42, w * 0.42), at(0, gy + h - 0.05, gz), '#d8a843');
      gy += h + 0.32;
    }
    B.add('gold', lathe([[0.5, 0], [0.32, 0.8], [0.12, 2.2], [0.03, 3]], 12), at(0, gy, gz), '#efc65a');
  }
  // ---- the crocodile, head to the east, lying along the compound
  const bodyY = 2.2;
  B.add('skin', egg(22, 6.2, 9), at(0, bodyY, 0), skin);
  B.add('skin', egg(20, 2.4, 8.4), at(0, 0.9, 0), belly);
  // neck and head: a wide flat skull, an open jaw (the entrance), teeth, eyes and nostrils
  B.add('skin', egg(9, 4.6, 7.2), at(22, bodyY + 0.2, 0), skin);
  B.add('skin', egg(9.5, 1.6, 4.4), at(33, 3.3, 0, 0, 0, 0.16), skin); // upper jaw, lifted
  B.add('skin', egg(9.2, 1.1, 4.0), at(32.5, 0.9, 0, 0, 0, -0.04), skin2); // lower jaw
  B.add('mouth', egg(8, 0.8, 3.4), at(32, 1.9, 0), '#8c3b36');
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      const tx = 26 + i * 1.6, w = 3.9 - i * 0.3;
      B.add('tooth', new THREE.ConeGeometry(0.22, 0.8, 5), at(tx, 2.25 + i * 0.16, s * w, 0, Math.PI, 0), '#f4efe0');
      B.add('tooth', new THREE.ConeGeometry(0.2, 0.7, 5), at(tx, 1.7, s * (w - 0.2)), '#f4efe0');
    }
  for (const s of [-1, 1]) {
    B.add('skin', egg(1.7, 1.4, 1.7), at(24.5, bodyY + 4.2, s * 3.2), skin);
    B.add('eye', new THREE.SphereGeometry(0.75, 14, 10), at(25.4, bodyY + 4.7, s * 3.4), '#e8c23a', { glow: 0.15 });
    B.add('pupil', box(0.12, 1.0, 0.3), at(26.1, bodyY + 4.25, s * 3.6), '#111');
    B.add('skin', egg(0.7, 0.5, 0.7), at(41.2, 4.6, s * 1.1), skin2);
  }
  // legs with splayed toes
  for (const [lx, s] of [[13, 1], [13, -1], [-12, 1], [-12, -1]]) {
    B.add('skin', egg(3.2, 2.2, 3.4), at(lx, 1.6, s * 8.6), skin);
    B.add('skin', egg(2.6, 0.9, 2.8), at(lx + 1.2, 0.5, s * 11), skin2);
    for (let t = 0; t < 4; t++) B.add('skin', egg(1.4, 0.45, 0.45), at(lx + 3 + t * 0.2, 0.35, s * (9.8 + t * 1.0), (t - 1.5) * 0.25 * s), skin2);
  }
  // the tail: shrinking segments that curl to the south
  let tx = -21, tz = 0;
  for (let i = 0; i < 14; i++) {
    const k = i / 13, rad = 6.2 * (1 - k) + 0.6;
    tx -= 2.9 - k * 0.6;
    tz = Math.sin(k * 2.2) * 9 * k;
    B.add('skin', egg(2.6, rad * 0.75, rad), at(tx, rad * 0.55, tz, -Math.cos(k * 2.2) * k * 0.8), i % 2 ? skin : skin2);
    if (i < 12) for (const s of [-1, 1]) B.add('scute', new THREE.ConeGeometry(0.5, 1.1, 4), at(tx, rad * 1.25, tz + s * rad * 0.35), '#3f5232');
  }
  // scutes along the back, in two rows, and a pale band of scales on the flanks
  for (let x = -19; x <= 22; x += 2.2) {
    const k = 1 - (x / 23) ** 2;
    if (Math.abs(x + 1) < 9) continue; // under the terrace
    for (const s of [-1, 1]) B.add('scute', new THREE.ConeGeometry(0.75, 1.5, 4), at(x, bodyY + 6.2 * Math.sqrt(Math.max(0.05, k)) * 0.97, s * 2.6), '#3f5232');
  }
  for (let x = -18; x <= 18; x += 3)
    for (const s of [-1, 1]) B.add('scute', egg(1.2, 0.5, 0.4), at(x, bodyY + 1.4, s * 8.8 * Math.sqrt(Math.max(0.1, 1 - (x / 22) ** 2))), '#6d8656');
  // ---- the terrace and stupa riding on its shoulders
  const ty = bodyY + 6.0;
  B.add('white', chamferBox(17, 1.4, 13, 0.15), at(-1, ty - 0.4, 0), '#f6f2e8');
  B.add('gold', box(17.6, 0.3, 13.6), at(-1, ty + 1.0, 0), '#d6a640');
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    B.add('gold', cyl(0.12, 0.12, 1.1, 5), at(-1 + Math.cos(a) * 7.6, ty + 1.3, Math.sin(a) * 5.6), '#e0b24a');
  }
  const stupa = [[5.2, 0], [5.2, 1.2], [4.4, 1.3], [4.4, 2.4], [3.7, 2.5], [3.7, 3.4], [3.5, 3.6], [3.9, 5.6], [3.6, 8.0], [2.6, 10.0], [1.4, 11.2], [1.5, 11.8], [1.0, 12.2], [1.05, 13.4], [0.7, 13.6], [0.62, 15.6], [0.3, 17.4], [0.12, 19.2], [0.02, 20]];
  B.add('gold', lathe(stupa, 40), at(-1, ty + 1.3, 0), '#e9bc4f');
  B.add('gold', lathe([[0.9, 0], [1.0, 0.4], [0.6, 0.6], [0.65, 1.0], [0.4, 1.2], [0.1, 2.2]], 16), at(-1, ty + 21.2, 0), '#f3d070');
  B.add('gem', new THREE.OctahedronGeometry(0.3, 1), at(-1, ty + 23.6, 0), '#f6f2e8');
  for (const [sx, sz] of [[-7, -5], [5, -5], [-7, 5], [5, 5]]) B.add('gold', lathe([[1.2, 0], [1.1, 0.8], [1.0, 2.2], [0.5, 3.2], [0.08, 4.6]], 16), at(sx, ty + 1.3, sz), '#e2b24a');
  // the stair up the south flank, with red-and-white naga rails
  {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const sy = (i / n) * ty, sz = 16 - (i / n) * 9.2;
      B.add('white', box(4.6, 0.5, 0.9), at(-1, sy, sz), '#f4efe4');
      for (const s of [-1, 1]) B.add('rail', box(0.35, 1.2, 0.9), at(-1 + s * 2.5, sy + 0.3, sz), i % 2 ? '#c0322a' : '#f2efe8');
    }
  }
  // ---- small stupas and lamps round the compound
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const sx = -W / 2 + 7 + (i % 4) * ((W - 14) / 3), sz = i < 4 ? -D / 2 + 6 : D / 2 - 6;
    B.add('white', chamferBox(2.6, 1.2, 2.6, 0.1), at(sx, 0, sz), '#f4efe4');
    B.add('gold', lathe([[1.0, 0], [0.95, 0.6], [0.85, 1.7], [0.4, 2.6], [0.06, 3.6]], 14), at(sx, 1.2, sz), '#dfae47');
    lights.push({ x: X + sx, z: Z + sz, r: 6, c: '#ffd89a', k: 'lamp', i: 0.6 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = Math.cos(a) * 34, lz = Math.sin(a) * 22;
    B.add('metal', cyl(0.1, 0.14, 3.6, 8), at(lx, 0, lz), '#2b2b2b');
    B.add('bulb', new THREE.SphereGeometry(0.36, 12, 8), at(lx, 3.8, lz), '#fff0cc', { glow: -2 });
  }
  lights.push({ x: X - 1, z: Z, r: 22, c: '#ffcf7a', k: 'gold', i: 0.9 }, { x: X + 30, z: Z, r: 10, c: '#ffd89a', k: 'lamp', i: 0.5 });
  // a few frangipani trees
  for (let i = 0; i < 10; i++) {
    const fx = r.range(-W / 2 + 5, W / 2 - 5), fz = r() < 0.5 ? r.range(-D / 2 + 4, -18) : r.range(20, D / 2 - 4);
    if (Math.abs(fx + 1) < 6 && fz > 0) continue;
    B.add('bark', cyl(0.18, 0.3, 2.2, 6), at(fx, 0, fz), '#6b5640');
    B.add('leaf', new THREE.IcosahedronGeometry(1.6, 1), at(fx, 2.8, fz, r() * 6, 0, 0, 1), '#4f7a3a');
    for (let k = 0; k < 5; k++) B.add('flower', new THREE.IcosahedronGeometry(0.22, 0), at(fx + r.range(-1.2, 1.2), 3.3 + r.range(-0.5, 0.5), fz + r.range(-1.2, 1.2)), '#f6ead2');
  }
  const mats = {
    pave: std({ roughness: 0.85 }, { bump: 'stone', bumpK: 0.6 }),
    wall: std({ roughness: 0.75 }, { bump: 'plaster', bumpK: 0.4 }),
    trim: std({ roughness: 0.4, metalness: 0.6 }, {}),
    lacquer: std({ roughness: 0.45 }, {}),
    gold: std({ roughness: 0.22, metalness: 1 }, { gold: true }),
    gem: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.5 }), { snow: false }),
    skin: std({ roughness: 0.62 }, { bump: 'stone', bumpK: 1.6 }),
    scute: std({ roughness: 0.7 }, {}),
    mouth: std({ roughness: 0.8 }, { snow: false }),
    tooth: std({ roughness: 0.4 }, { snow: false }),
    eye: std({ roughness: 0.2 }, { glow: true, snow: false }),
    pupil: std({ roughness: 0.5 }, { snow: false }),
    white: std({ roughness: 0.6 }, { bump: 'plaster', bumpK: 0.3 }),
    rail: std({ roughness: 0.5 }, {}),
    metal: std({ roughness: 0.4, metalness: 0.7 }, {}),
    bulb: std({ roughness: 0.3 }, { glow: true, snow: false }),
    bark: std({ roughness: 0.9 }, {}),
    leaf: std({ roughness: 0.8 }, { sway: 0.3 }),
    flower: std({ roughness: 0.7 }, { sway: 0.3 }),
  };
  const group = new THREE.Group();
  group.name = 'croc';
  scene.add(group);
  const meshes = B.build(mats, group);
  // the walls are solid (a gap for the gate on the street side); so is the crocodile itself
  occupyRot(X - W / 4 - 2.5, Z - D / 2, W / 2 - 5, 1.2, 0);
  occupyRot(X + W / 4 + 2.5, Z - D / 2, W / 2 - 5, 1.2, 0);
  occupyRot(X, Z + D / 2, W, 1.2, 0);
  for (const s of [-1, 1]) occupyRot(X + (s * W) / 2, Z, 1.2, D, 0);
  occupyRot(X + 4, Z, 76, 20, 0);
  occupyRot(X - 40, Z + 6, 16, 14, 0);
  return { meshes, group, lights, W, D };
}
