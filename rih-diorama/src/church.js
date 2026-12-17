// The town church of Rihkhawdar (Chin State is mostly Christian): a cream nave with buttresses,
// tall pointed windows and a red tin roof, a square bell tower at the front with louvred belfry
// openings, a spire and a cross that is lit at night, a rose window over the doors, a church hall,
// a lawn inside a low white wall with a gate, pines, and lamp posts.
import * as THREE from 'three';
import { Builder, std, chamferBox, box, cyl, T, rng } from './core.js';
import { BLOCKS, KERB, occupyRot } from './layout.js';
import { kitMaterials, gableRoof } from './kit.js';

const B0 = BLOCKS.find((q) => q.use === 'mall');
export const CHURCH = { x: (B0.x0 + B0.x1) / 2, z: B0.z0 + 44, len: 46, w: 20 };

export function buildChurch(scene) {
  const B = new Builder();
  const r = rng(316);
  const { x: X, z: Z, len: L, w: Wn } = CHURCH;
  const Y = KERB;
  const lights = [];
  const at = (x, y, z, ry = 0, rx = 0, rz = 0) => T(X + x, Y + y, Z + z, ry, rx, rz);
  const cream = '#efe6d2', trim = '#d8ccb0', red = '#a8302a';
  // ---- the compound: lawn, paths, a low white wall with a gate on the north side (-z)
  const CW = B0.x1 - B0.x0 - 8, CD = 80;
  B.add('lawn', box(CW, 0.06, CD), at(0, 0, 0), '#6f8a4a');
  B.add('pave', box(5, 0.08, CD / 2 - L / 2 + 2), at(0, 0.01, -CD / 2 + (CD / 2 - L / 2 + 2) / 2), '#cfc6b4');
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    B.add('wall', chamferBox(0.5, 1.3, len, 0.05), at((x0 + x1) / 2, 0, (z0 + z1) / 2, yaw), '#f4f1ea');
    for (let t = 0; t <= len; t += 5) B.add('wall', chamferBox(0.8, 1.7, 0.8, 0.06), at(x0 + ((x1 - x0) * t) / len, 0, z0 + ((z1 - z0) * t) / len), '#f4f1ea');
  };
  const gw = 7;
  wall(-CW / 2, -CD / 2, -gw / 2, -CD / 2);
  wall(gw / 2, -CD / 2, CW / 2, -CD / 2);
  wall(-CW / 2, CD / 2, CW / 2, CD / 2);
  wall(-CW / 2, -CD / 2, -CW / 2, CD / 2);
  wall(CW / 2, -CD / 2, CW / 2, CD / 2);
  for (const s of [-1, 1]) {
    B.add('wall', chamferBox(1.2, 3.2, 1.2, 0.08), at((s * gw) / 2 + s * 0.6, 0, -CD / 2), '#f4f1ea');
    B.add('white', box(0.2, 1.0, 0.2), at((s * gw) / 2 + s * 0.6, 3.6, -CD / 2), '#f6f4ee');
  }
  B.add('metal', box(gw, 0.12, 0.12), at(0, 2.6, -CD / 2), '#2f3236');
  // ---- the nave
  const z0 = -L / 2 + 6; // the nave starts behind the tower
  const nl = L - 6;
  const nz = z0 + nl / 2;
  const H = 10;
  B.add('wall', chamferBox(Wn + 1, 1.0, nl + 1, 0.1), at(0, 0, nz), trim);
  B.add('wall', chamferBox(Wn, H, nl, 0.12), at(0, 1.0, nz), cream);
  // buttresses and pointed windows along both sides
  const bays = 7;
  for (let i = 0; i <= bays; i++) {
    const z = z0 + (i / bays) * nl;
    for (const s of [-1, 1]) {
      B.add('wall', chamferBox(1.0, H - 1, 1.3, 0.08), at(s * (Wn / 2 + 0.4), 1.0, z), trim);
      if (i < bays) {
        const wz = z + nl / bays / 2;
        B.add('glass', box(0.12, 4.6, 1.7), at(s * (Wn / 2 + 0.02), 3.2, wz), '#5a7aa8');
        B.add('glass', new THREE.ConeGeometry(0.85, 1.4, 4, 1).rotateY(Math.PI / 4).scale(0.15, 1, 1.4), at(s * (Wn / 2 + 0.02), 8.5, wz), '#5a7aa8');
        B.add('wall', box(0.2, 0.18, 2.1), at(s * (Wn / 2 + 0.06), 3.1, wz), trim);
      }
    }
  }
  // the roof: steep red tin
  B.add('tin', gableRoof(Wn + 2.4, nl + 2, 7.5), at(0, H + 1.0, nz), red);
  // the apse at the back
  B.add('wall', cyl(Wn / 2 - 2, Wn / 2 - 2, H - 1, 24, 1, false, Math.PI / 2, Math.PI), at(0, 1.0, z0 + nl), cream);
  B.add('tin', new THREE.ConeGeometry(Wn / 2 - 1.2, 4.5, 24, 1, false, Math.PI / 2, Math.PI), at(0, H + 2.2, z0 + nl), red);
  // ---- the bell tower at the front
  const tz = -L / 2 + 3;
  const TH = 22;
  B.add('wall', chamferBox(8, TH, 8, 0.12), at(0, 0, tz), cream);
  for (const yy of [6, 13]) B.add('wall', chamferBox(8.4, 0.5, 8.4, 0.05), at(0, yy, tz), trim);
  // doors and the rose window on the front face
  B.add('door', box(3.2, 4.6, 0.2), at(0, 1.0, tz - 4.02), '#6a3a22');
  B.add('door', new THREE.CylinderGeometry(1.6, 1.6, 0.2, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), at(0, 5.6, tz - 4.02), '#6a3a22');
  B.add('glass', new THREE.CylinderGeometry(1.5, 1.5, 0.12, 24).rotateX(Math.PI / 2), at(0, 9.6, tz - 4.04), '#a84a3a');
  B.add('wall', new THREE.TorusGeometry(1.55, 0.14, 6, 24), at(0, 9.6, tz - 4.08), trim);
  for (let k = 0; k < 6; k++) B.add('wall', box(0.1, 2.9, 0.06), at(0, 9.6, tz - 4.1, 0, 0, (k / 6) * Math.PI), trim);
  // the belfry: louvred openings on all four sides, a bell inside
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    B.add('dark', box(2.8, 3.8, 0.3), T(X + Math.sin(a) * 4.0, Y + 15.5, Z + tz + Math.cos(a) * 4.0, a), '#2a2522');
    for (let k = 0; k < 5; k++) B.add('wood', box(2.6, 0.12, 0.35), T(X + Math.sin(a) * 4.12, Y + 15.9 + k * 0.7, Z + tz + Math.cos(a) * 4.12, a, 0.5), '#6a4a2e');
  }
  B.add('bronze', cyl(0.4, 1.1, 1.6, 16), at(0, 16.0, tz), '#a07a3a');
  // the spire and the cross
  B.add('wall', chamferBox(8.6, 0.6, 8.6, 0.05), at(0, TH, tz), trim);
  B.add('tin', new THREE.ConeGeometry(5.4, 13, 4).rotateY(Math.PI / 4), at(0, TH + 0.6 + 6.5, tz), red);
  for (const s of [-1, 1]) for (const q of [-1, 1]) B.add('tin', new THREE.ConeGeometry(0.6, 3, 4).rotateY(Math.PI / 4), at(s * 3.6, TH + 0.6 + 1.5, tz + q * 3.6), red);
  B.add('cross', box(0.4, 4.2, 0.4), at(0, TH + 13.2, tz), '#fff6dc', { glow: -2 });
  B.add('cross', box(2.4, 0.4, 0.4), at(0, TH + 16.0, tz), '#fff6dc', { glow: -2 });
  lights.push({ x: X, z: Z + tz, r: 26, c: '#fff0d0', k: 'sign', i: 1.1 });
  // ---- the church hall beside it
  {
    const hx = CW / 2 - 12, hz = 8;
    B.add('wall', chamferBox(14, 4.6, 22, 0.1), at(hx, 0, hz), '#e8dcc4');
    B.add('tin', gableRoof(15.4, 23.4, 3), at(hx, 4.6, hz), '#6f7378');
    for (let k = 0; k < 5; k++) B.add('glass', box(0.1, 1.6, 2), at(hx - 7.03, 1.6, hz - 8 + k * 4), '#4a6a8a');
    occupyRot(X + hx, Z + hz, 14, 22, 0);
  }
  // ---- pines and lamps in the churchyard
  for (let i = 0; i < 10; i++) {
    const px = r.pick([-1, 1]) * r.range(Wn / 2 + 5, CW / 2 - 3), pz = r.range(-CD / 2 + 6, CD / 2 - 6);
    if (px > CW / 2 - 21 && pz > -6 && pz < 22) continue;
    const h = r.range(6, 10);
    B.add('bark', cyl(0.15, 0.25, h * 0.5, 6), at(px, 0, pz), '#4a3a2c');
    for (let k = 0; k < 4; k++) B.add('pine', new THREE.ConeGeometry(h * 0.28 * (1 - k * 0.2), h * 0.4, 9), at(px, h * 0.3 + k * h * 0.15 + h * 0.2, pz), r.pick(['#2f4a26', '#355428']));
  }
  for (const [lx, lz] of [[-4, -CD / 2 + 6], [4, -CD / 2 + 6], [-4, -L / 2 - 6], [4, -L / 2 - 6]]) {
    B.add('metal', cyl(0.07, 0.1, 3.2, 8), at(lx, 0, lz), '#2f3236');
    B.add('bulb', new THREE.SphereGeometry(0.28, 12, 8), at(lx, 3.4, lz), '#fff0cc', { glow: -2 });
    lights.push({ x: X + lx, z: Z + lz, r: 8, c: '#ffd9a0', k: 'lamp', i: 0.8 });
  }
  const kit = kitMaterials();
  const mats = {
    lawn: std({ roughness: 0.95 }, { bump: 'ground', bumpK: 1.5 }),
    pave: std({ roughness: 0.8 }, { bump: 'tile', bumpK: 0.6, road: true }),
    wall: std({ roughness: 0.75 }, { bump: 'plaster', bumpK: 0.6, wall: true }),
    white: std({ roughness: 0.4 }, {}),
    glass: kit.glass,
    tin: kit.tin,
    door: kit.wood,
    wood: kit.wood,
    dark: std({ roughness: 0.85 }, {}),
    bronze: std({ roughness: 0.35, metalness: 0.9 }, {}),
    metal: kit.metal,
    bulb: kit.bulb,
    cross: std({ roughness: 0.3, emissive: '#fff2d0', emissiveIntensity: 0.6 }, { glow: true, snow: false }),
    bark: std({ roughness: 0.9 }, {}),
    pine: std({ roughness: 0.85 }, { sway: 0.08 }),
  };
  const group = new THREE.Group();
  group.name = 'church';
  scene.add(group);
  const meshes = B.build(mats, group);
  // solid: the walls (gate open), the nave, the tower
  occupyRot(X - CW / 4 - gw / 4, Z - CD / 2, CW / 2 - gw / 2, 1, 0);
  occupyRot(X + CW / 4 + gw / 4, Z - CD / 2, CW / 2 - gw / 2, 1, 0);
  occupyRot(X, Z + CD / 2, CW, 1, 0);
  for (const s of [-1, 1]) occupyRot(X + (s * CW) / 2, Z, 1, CD, 0);
  occupyRot(X, Z + nz, Wn + 2, nl + 2, 0);
  occupyRot(X, Z + z0 + nl + 3, Wn - 3, 8, 0);
  occupyRot(X, Z + tz, 9, 9, 0);
  return { meshes, group, lights };
}
