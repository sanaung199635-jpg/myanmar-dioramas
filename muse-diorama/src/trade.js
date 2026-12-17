// The border trade yard (after Muse's 105th Mile trade zone, compressed): a fenced, paved yard
// with stacks of ribbed shipping containers, a long open warehouse shed, rows of parked lorries
// (some loaded with watermelons, some with sacks or containers), a weighbridge, a gatehouse with
// a lit three-language sign, and floodlight masts.
import * as THREE from 'three';
import { Builder, std, chamferBox, box, cyl, T, rng } from './core.js';
import { BLOCKS, KERB, occupyRot } from './layout.js';
import { canvasTex, fitText, FONT } from './text.js';

const B0 = BLOCKS.find((q) => q.use === 'mall');
export const YARD = { x: (B0.x0 + B0.x1) / 2, z: B0.z0 + 46, w: B0.x1 - B0.x0 - 8, d: 80 };

function signTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#123a6a';
  c.fillRect(0, 0, 1024, 256);
  c.strokeStyle = '#f2d27a';
  c.lineWidth = 8;
  c.strokeRect(10, 10, 1004, 236);
  fitText(c, '၁၀၅ မိုင် နယ်စပ်ကုန်သွယ်ရေးဇုန်', 40, 24, 944, 90, { color: '#fff', weight: 700 });
  fitText(c, '105 MILE BORDER TRADE ZONE · 木姐 105 码边贸区', 40, 132, 944, 92, { color: '#f6e2a6', weight: 700, font: FONT.zh });
  return canvasTex(cv);
}

export function buildTrade(scene) {
  const B = new Builder();
  const r = rng(105);
  const { x: X, z: Z, w: W, d: D } = YARD;
  const Y = KERB;
  const at = (x, y, z, ry = 0) => T(X + x, Y + y, Z + z, ry);
  // ---- the yard: concrete paving, painted lanes, a mesh fence on posts
  B.add('pave', box(W, 0.1, D), at(0, 0, 0), '#a9a59c');
  for (let i = -2; i <= 2; i++) B.add('paint', box(W - 8, 0.012, 0.25), at(0, 0.11, i * 14), '#f2d04a');
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    B.add('mesh', box(0.05, 2.4, len), at((x0 + x1) / 2, 0.1, (z0 + z1) / 2, yaw), '#8a9096');
    for (let t = 0; t <= len; t += 4) B.add('post', cyl(0.07, 0.07, 2.6, 6), at(x0 + ((x1 - x0) * t) / len, 0, z0 + ((z1 - z0) * t) / len), '#5a6068');
  };
  const gw = 14; // the gate opening in the middle of the avenue side
  fence(-W / 2, -D / 2, -gw / 2, -D / 2);
  fence(gw / 2, -D / 2, W / 2, -D / 2);
  fence(-W / 2, D / 2, W / 2, D / 2);
  fence(-W / 2, -D / 2, -W / 2, D / 2);
  fence(W / 2, -D / 2, W / 2, D / 2);
  // the gatehouse, a barrier and the sign gantry over the entrance
  B.add('wall', chamferBox(4, 3, 4, 0.1), at(gw / 2 + 3, 0, -D / 2 + 3), '#eef0f2');
  B.add('roof', box(5, 0.3, 5), at(gw / 2 + 3, 3, -D / 2 + 3), '#2f5f9a');
  B.add('glass', box(3.2, 1.2, 0.08), at(gw / 2 + 3, 1.4, -D / 2 + 0.98), '#3d5466');
  B.add('bar', box(gw - 1, 0.18, 0.18), at(0, 1.1, -D / 2), '#d8302a');
  for (let i = 0; i < 6; i++) B.add('paint', box(1.0, 0.19, 0.19), at(-gw / 2 + 1.5 + i * 2.2, 1.1, -D / 2), '#f4f2ec');
  for (const s of [-1, 1]) B.add('post', cyl(0.3, 0.3, 7.4, 10), at((s * (gw + 2)) / 2, 0, -D / 2 - 1), '#3a4a5a');
  B.add('wall', box(gw + 3, 2.6, 0.5), at(0, 7.0, -D / 2 - 1), '#123a6a');
  // ---- containers: stacks in rows, every one a little different
  const CC = ['#b8402a', '#2a5a8a', '#3a7a4a', '#c8902a', '#6a6d70', '#8a2a3a', '#e6e2d8', '#1f6a7a'];
  const container = (cx, cy, cz, yaw, col) => {
    B.add('box', chamferBox(2.45, 2.6, 12, 0.05), at(cx, cy, cz, yaw), col);
    // corrugation ribs on the long sides
    for (let k = -5.5; k <= 5.5; k += 0.55) for (const s of [-1, 1]) B.add('box', box(0.06, 2.3, 0.22), at(cx + Math.cos(yaw) * s * 1.24 + Math.sin(yaw) * k, cy + 0.15, cz - Math.sin(yaw) * s * 1.24 + Math.cos(yaw) * k, yaw), col);
    B.add('door', box(2.3, 2.4, 0.06), at(cx + Math.sin(yaw) * 6.02, cy + 0.1, cz + Math.cos(yaw) * 6.02, yaw), col);
  };
  const stackX = [W / 2 - 10, W / 2 - 14];
  for (let i = 0; i < 9; i++) {
    const cz = -D / 2 + 10 + i * 6.8;
    for (let j = 0; j < 2; j++) {
      const n = r.int(1, 4);
      for (let k = 0; k < n; k++) container(stackX[j] - (k % 2) * 0.1, k * 2.62, cz, Math.PI / 2, r.pick(CC));
    }
  }
  // ---- the warehouse shed: steel frame, open sides, a long pitched roof, crates underneath
  {
    const sx = -W / 2 + 24, sz = 8, sw = 36, sd = 50, sh = 7;
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) B.add('steel', box(0.4, sh, 0.4), at(sx + (s * sw) / 2, 0, sz - sd / 2 + (i * sd) / 6), '#4a6a8a');
    const roof = new THREE.CylinderGeometry(1, 1, sd + 2, 3, 1, false, 0, Math.PI * 2);
    roof.rotateX(Math.PI / 2);
    roof.rotateZ(Math.PI);
    roof.scale(sw / 2 + 1.5, 2.2, 1);
    B.add('roof', roof, at(sx, sh + 1.1, sz), '#2f5f9a');
    for (let i = 0; i < 30; i++) B.add('crate', chamferBox(r.range(1.4, 2.2), r.range(0.8, 1.6), r.range(1.2, 2), 0.06), at(sx + r.range(-sw / 2 + 2, sw / 2 - 2), 0, sz + r.range(-sd / 2 + 2, sd / 2 - 2), r() * 0.3), r.pick(['#b89466', '#9a7a52', '#c8b48a', '#7a9aa8']));
  }
  // ---- lorries parked in rows: cab, chassis, and a load
  const lorry = (lx, lz, yaw, load) => {
    const P = (x, y, z) => at(lx + Math.sin(yaw) * z + Math.cos(yaw) * x, y, lz + Math.cos(yaw) * z - Math.sin(yaw) * x, yaw);
    const cab = r.pick(['#d8302a', '#2a5a9a', '#e8e6e0', '#3a7a4a', '#e0a02a']);
    B.add('steel', box(2.3, 0.5, 10), P(0, 0.6, -0.5), '#2b2d30');
    B.add('cab', chamferBox(2.4, 2.4, 2.4, 0.18), P(0, 0.8, 4.6), cab);
    B.add('glass', box(2.2, 0.9, 0.06), P(0, 2.0, 5.81), '#3d5466');
    for (const [wx, wz] of [[-1.1, 4.4], [1.1, 4.4], [-1.1, -2.4], [1.1, -2.4], [-1.1, -4], [1.1, -4]]) B.add('tyre', cyl(0.55, 0.55, 0.4, 12), P(wx, 0.55, wz).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, -0.2, 0)), '#1f1f22');
    if (load === 'melon') {
      B.add('box', box(2.4, 1.0, 8), P(0, 1.1, -1.2), '#7a5a3a');
      for (let k = 0; k < 26; k++) B.add('melon', new THREE.SphereGeometry(0.42, 10, 8).scale(1, 0.85, 1.25), P(r.range(-0.9, 0.9), 2.2 + r.range(0, 0.6), r.range(-4.8, 2.4)), r.pick(['#2f6a2a', '#3a7a32', '#2a5a24']));
    } else if (load === 'sacks') {
      B.add('box', box(2.4, 1.0, 8), P(0, 1.1, -1.2), '#5a6a7a');
      for (let k = 0; k < 18; k++) B.add('crate', box(0.8, 0.5, 1.2), P(r.range(-0.8, 0.8), 2.1 + (k % 3) * 0.48, -4.6 + (k % 6) * 1.2), r.pick(['#e8dcc0', '#d8c8a0', '#c8b48a']));
      B.add('cloth', box(2.5, 0.06, 8.1), P(0, 3.6, -1.2), '#2a6a9a');
    } else {
      B.add('box', chamferBox(2.45, 2.6, 8, 0.05), P(0, 1.1, -1.2), r.pick(CC));
    }
  };
  const loads = ['melon', 'melon', 'sacks', 'box', 'melon', 'box', 'sacks', 'melon'];
  for (let i = 0; i < 8; i++) lorry(-W / 2 + 52 + (i % 4) * 5.2, -D / 2 + 14 + Math.floor(i / 4) * 30, 0, loads[i]);
  for (let i = 0; i < 6; i++) lorry(-W / 2 + 76 + (i % 3) * 5.2, D / 2 - 14, Math.PI, loads[(i + 3) % loads.length]);
  // the weighbridge on the way in
  B.add('steel', box(4, 0.25, 14), at(-6, 0.1, -D / 2 + 14), '#5a6068');
  for (const s of [-1, 1]) B.add('paint', box(0.2, 0.26, 14), at(-6 + s * 2.1, 0.1, -D / 2 + 14), '#f2d04a');
  // ---- floodlight masts
  const lights = [];
  for (const [mx, mz] of [[-W / 2 + 4, -D / 2 + 4], [W / 2 - 4, -D / 2 + 4], [-W / 2 + 4, D / 2 - 4], [W / 2 - 4, D / 2 - 4], [0, 0]]) {
    B.add('post', cyl(0.18, 0.3, 14, 8), at(mx, 0, mz), '#8a9096');
    B.add('steel', box(2.2, 0.6, 0.6), at(mx, 14, mz), '#3a4048');
    B.add('bulb', box(1.8, 0.3, 0.5), at(mx, 13.8, mz + 0.1), '#fff6dc', { glow: -2 });
    lights.push({ x: X + mx, z: Z + mz, r: 22, c: '#f4f0e0', k: 'lamp', i: 1.1 });
  }
  const mats = {
    pave: std({ roughness: 0.9 }, { bump: 'asphalt', bumpK: 0.6, road: true }),
    paint: std({ roughness: 0.6 }, { road: true }),
    mesh: std({ roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.45 }, {}),
    post: std({ roughness: 0.5, metalness: 0.5 }, {}),
    wall: std({ roughness: 0.7 }, { bump: 'plaster', bumpK: 0.4 }),
    roof: std({ roughness: 0.55, metalness: 0.3 }, { bump: 'metal', bumpK: 0.6 }),
    glass: std({ roughness: 0.15, metalness: 0.2 }, { snow: false }),
    bar: std({ roughness: 0.5 }, {}),
    box: std({ roughness: 0.65, metalness: 0.25 }, { bump: 'metal', bumpK: 0.4 }),
    door: std({ roughness: 0.7, metalness: 0.2 }, {}),
    steel: std({ roughness: 0.5, metalness: 0.6 }, {}),
    crate: std({ roughness: 0.85 }, { bump: 'wood', bumpK: 0.8 }),
    cab: std({ roughness: 0.35, metalness: 0.3 }, {}),
    tyre: std({ roughness: 0.9 }, {}),
    melon: std({ roughness: 0.5 }, { snow: false }),
    cloth: std({ roughness: 0.85 }, {}),
    bulb: std({ roughness: 0.3 }, { glow: true, snow: false }),
  };
  const group = new THREE.Group();
  group.name = 'trade-yard';
  scene.add(group);
  const meshes = B.build(mats, group);
  // the lit sign over the gate
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(gw + 2.6, 2.4), new THREE.MeshBasicMaterial({ map: signTex(), toneMapped: false }));
  sign.position.set(X, Y + 8.3, Z - D / 2 - 1.27);
  sign.rotation.y = Math.PI;
  group.add(sign);
  // solid: the fence (except the gate), the container stacks, the shed and the lorries
  occupyRot(X - W / 4 - gw / 4, Z - D / 2, W / 2 - gw / 2, 1, 0);
  occupyRot(X + W / 4 + gw / 4, Z - D / 2, W / 2 - gw / 2, 1, 0);
  occupyRot(X, Z + D / 2, W, 1, 0);
  for (const s of [-1, 1]) occupyRot(X + (s * W) / 2, Z, 1, D, 0);
  occupyRot(X + W / 2 - 12, Z, 8, D - 8, 0);
  occupyRot(X - W / 2 + 24, Z + 8, 37, 51, 0);
  return { meshes, group, lights };
}
