// The pagodas of the ridge. Kyaikthanlan: a marble platform, a tall gilded stupa on stepped
// terraces ringed with small stupas, red-roofed pavilions with tiered pyatthat spires, chinthe
// at the top and foot of the covered stairway (zaungdan), a bronze bell, Buddhist flags,
// incense burners and a sunset deck facing the river. Below it the teak Seindon Mibaya
// monastery. On a lower spur, U Zina Pagoda; out in the river, the white stupa of Gaungse Kyun.
import * as THREE from 'three';
import { Builder, std, chamferBox, box, cyl, lathe, T, rng, clamp } from './core.js';
import { PAGODA, STAIR, UZINA, ISLAND, stairY, terrainY, occupyRot, occupy } from './layout.js';
import { kitMaterials, hipRoof, gableRoof, windowAt, Place } from './kit.js';
import { flagTexture, flagMaterial } from './bridge.js';

const L = (pts, seg = 32) => lathe(pts, seg);
/** a stupa of height ~ 8.6 * s: bell, rings, lotus, banana bud and hti */
function stupa(B, x, y, z, s, col = '#e6b84c', seg = 24) {
  const at = (yy, k = 1) => T(x, y + yy * s, z, 0, 0, 0, s * k, s, s * k);
  B.add('gold', L([[1.5, 0], [1.5, 0.35], [1.3, 0.45], [1.3, 0.8], [1.15, 0.9], [1.15, 1.2]], 8), at(0), col);
  B.add('gold', L([[1.1, 0], [1.2, 0.3], [1.25, 1.0], [1.15, 1.7], [0.9, 2.3], [0.6, 2.6], [0.45, 2.7]], seg), at(1.2), col);
  B.add('gold', L([[0.5, 0], [0.56, 0.2], [0.42, 0.4], [0.47, 0.55], [0.34, 0.75], [0.38, 0.9], [0.28, 1.05]], seg), at(3.9), col);
  B.add('gold', L([[0.32, 0], [0.34, 0.6], [0.26, 1.5], [0.16, 2.3], [0.06, 2.9], [0.02, 3.2]], seg), at(4.95), col);
  B.add('gold', L([[0.2, 0], [0.12, 0.5], [0.04, 1.0]], 8), at(7.9), '#f0c65c');
  B.add('gem', new THREE.OctahedronGeometry(0.07, 0), at(8.95), '#f4f0e6');
  return 9 * s;
}
/** a seated chinthe: haunches, chest, maned head, open mouth, curled tail */
function chinthe(B, x, y, z, yaw, s = 1) {
  const P = (dx, dy, dz) => {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    return [x + (dx * c + dz * sn) * s, y + dy * s, z + (-dx * sn + dz * c) * s];
  };
  const W = '#f4f0e6', Gd = '#d9a744', R = '#b8322a';
  const add = (b, g, [px, py, pz], col, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => B.add(b, g, T(px, py, pz, yaw + ry, rx, rz, sx * s, sy * s, sz * s), col);
  add('marble', chamferBox(3.0, 1.1, 4.6, 0.15), P(0, 0, 0), '#e9e4d8');
  add('gold', box(3.1, 0.2, 4.7), P(0, 1.1, 0), Gd);
  add('lion', new THREE.SphereGeometry(1, 16, 12), P(0, 2.1, -1.1), W, 0, 0, 0, 1.35, 1.0, 1.4);
  add('lion', cyl(0.85, 1.15, 2.6, 14), P(0, 1.9, 0.5), W, 0, -0.35);
  for (const k of [-1, 1]) {
    add('lion', cyl(0.3, 0.36, 2.0, 10), P(k * 0.7, 1.25, 1.4), W);
    add('lion', new THREE.SphereGeometry(0.42, 10, 8), P(k * 0.7, 1.35, 1.6), W, 0, 0, 0, 1, 0.6, 1.3);
  }
  // mane: a ruff of gilded curls, then the head
  add('gold', new THREE.SphereGeometry(1.2, 18, 12), P(0, 4.4, 1.0), Gd, 0, 0, 0, 1.15, 1.25, 0.8);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    add('gold', new THREE.SphereGeometry(0.32, 8, 6), P(Math.cos(a) * 1.25, 4.4 + Math.sin(a) * 1.4, 0.9), Gd);
  }
  add('lion', new THREE.SphereGeometry(0.95, 18, 12), P(0, 4.5, 1.55), W, 0, 0, 0, 1.0, 1.0, 1.0);
  add('lion', chamferBox(1.1, 0.7, 0.9, 0.2), P(0, 3.9, 2.25), W);
  add('mouth', box(0.85, 0.22, 0.4), P(0, 4.05, 2.55), R);
  for (const k of [-1, 1]) {
    add('eye', new THREE.SphereGeometry(0.16, 8, 6), P(k * 0.42, 4.85, 2.35), '#2a1a12');
    add('gold', new THREE.SphereGeometry(0.2, 8, 6), P(k * 0.75, 5.35, 1.7), Gd); // ears
  }
  add('gold', new THREE.TorusGeometry(0.5, 0.14, 8, 14, Math.PI * 1.5), P(0, 2.8, -2.2), Gd, 0, 0, Math.PI / 2);
}
/** a pavilion (tazaung): red columns, a marble floor and a tiered spire */
function tazaung(B, x, y, z, yaw, w = 7, tiers = 5) {
  const P = new Place(B, T(x, y, z, yaw));
  P.add('marble', chamferBox(w + 1, 0.5, w + 1, 0.12), 0, 0, 0, '#ece7dc');
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    P.add('red', chamferBox(0.45, 4.2, 0.45, 0.08), (a * w) / 2 - a * 0.3, 0.5, (b * w) / 2 - b * 0.3, '#a8261e');
    P.add('gold', box(0.6, 0.3, 0.6), (a * w) / 2 - a * 0.3, 0.5, (b * w) / 2 - b * 0.3, '#d9a744');
  }
  P.add('red', chamferBox(w + 0.3, 0.6, w + 0.3, 0.1), 0, 4.7, 0, '#8e1f19');
  P.add('gold', box(w + 0.5, 0.18, w + 0.5), 0, 5.3, 0, '#d9a744');
  let yy = 5.45, s = w + 1.6;
  for (let t = 0; t < tiers; t++) {
    P.add('tile', hipRoof(s, s, 1.3 - t * 0.08), 0, yy, 0, t % 2 ? '#b8322a' : '#9c2a22');
    // gilded eave trim and little flame finials at the corners
    P.add('gold', box(s + 0.1, 0.1, 0.12), 0, yy, s / 2, '#e2b24a');
    P.add('gold', box(s + 0.1, 0.1, 0.12), 0, yy, -s / 2, '#e2b24a');
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.add('gold', new THREE.ConeGeometry(0.12, 0.7, 6), (a * s) / 2, yy + 0.35, (b * s) / 2, '#e9bf55');
    yy += 1.1 - t * 0.06;
    // a small box drum between tiers
    P.add('red', box(s * 0.45, 0.45, s * 0.45), 0, yy - 0.35, 0, '#8e1f19');
    s *= 0.74;
  }
  P.add('gold', cyl(0.03, 0.35, 2.6, 10), 0, yy - 0.2, 0, '#e9bf55');
  P.add('gem', new THREE.OctahedronGeometry(0.15, 0), 0, yy + 2.5, 0, '#f4f0e6');
  occupyRot(x, z, w, w, yaw);
}

export function buildPagoda(scene) {
  const B = new Builder();
  const r = rng(58);
  const X = PAGODA.x, Z = PAGODA.z, Y = PAGODA.h;
  const lights = [];
  const smoke = [];
  // ---- the marble platform, with an edge balustrade (open at the stair and the road)
  const PW = 50;
  B.add('marble', chamferBox(PW, 1.6, PW, 0.3), T(X, Y - 1.4, Z), '#efebe3');
  // inlaid paving ring around the stupa
  B.add('paving', L([[16.5, 0], [24, 0], [24, 0.03], [16.5, 0.03]], 64), T(X, Y + 0.2, Z), '#b97b5a');
  for (const [dx, dz, len, rot] of [[0, -PW / 2, PW, 0], [0, PW / 2, PW, 0], [-PW / 2, 0, PW, Math.PI / 2], [PW / 2, 0, PW, Math.PI / 2]]) {
    const n = Math.floor(len / 1.1);
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n);
      const px = X + dx + (rot ? 0 : t), pz = Z + dz + (rot ? t : 0);
      if (Math.abs(px - STAIR.x) < 5 && dz > 0) continue; // the stair arrives on the south side
      if (dx < 0 && Math.abs(pz - (Z - 11)) < 5) continue; // the west gate from the road
      if (dz > 0 && Math.abs(px - (X + 16)) < 7) continue; // the sunset deck
      B.add('marble', cyl(0.12, 0.12, 0.8, 8), T(px, Y + 0.2, pz), '#f4f1ea');
    }
    B.add('marble', chamferBox(rot ? 0.4 : len, 0.18, rot ? len : 0.4, 0.06), T(X + dx, Y + 1.0, Z + dz), '#f4f1ea');
  }
  occupy(X - PW / 2, Z - PW / 2, X + PW / 2, Z - PW / 2 + 0.6);
  // ---- the main stupa on stepped terraces
  const tiers = [[31, 1.7], [26, 1.7], [21.5, 1.7]];
  let y = Y + 0.2;
  tiers.forEach(([w, h], i) => {
    B.add('marble', chamferBox(w, h, w, 0.2), T(X, y, Z), i === 0 ? '#f2eee6' : '#e8c46a');
    B.add('gold', box(w + 0.15, 0.2, w + 0.15), T(X, y + h - 0.2, Z), '#d9a744');
    // small stupas on the terrace corners and sides
    const off = w / 2 - 1.4;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      if (i === 2 && (a === 0 || b === 0)) continue;
      stupa(B, X + a * off, y + h, Z + b * off, i === 0 ? 0.42 : 0.5);
    }
    y += h;
  });
  // octagonal plinth rings
  B.add('gold', L([[8.6, 0], [8.6, 0.9], [7.8, 1.1], [7.8, 1.9], [7.0, 2.1], [7.0, 2.9]], 8), T(X, y, Z), '#e2b24a');
  y += 2.9;
  // the bell, shoulders and bands
  B.add('gold', L([[6.8, 0], [7.0, 0.5], [7.0, 1.1], [6.5, 1.4], [6.7, 2.0], [6.9, 3.4], [6.7, 5.0], [6.1, 6.6], [5.1, 8.0], [4.1, 9.0], [3.3, 9.6]], 64), T(X, y, Z), '#e9bb50');
  // decorative garland band on the bell
  B.add('gold', new THREE.TorusGeometry(6.95, 0.16, 6, 64).rotateX(Math.PI / 2), T(X, y + 2.6, Z), '#f2ca62');
  B.add('gold', new THREE.TorusGeometry(6.4, 0.14, 6, 64).rotateX(Math.PI / 2), T(X, y + 6.0, Z), '#f2ca62');
  y += 9.6;
  B.add('gold', L([[3.5, 0], [3.7, 0.45], [3.5, 0.9], [2.9, 1.3]], 48), T(X, y, Z), '#e6b84c');
  y += 1.3;
  for (let i = 0; i < 5; i++) {
    const rr = 2.9 - i * 0.14;
    B.add('gold', L([[rr, 0], [rr + 0.12, 0.18], [rr - 0.05, 0.36]], 48), T(X, y, Z), '#edc35a');
    y += 0.36;
  }
  // lotus petals, two rings, then the banana bud
  const petal = new THREE.SphereGeometry(0.75, 10, 8);
  for (const [n, rr, dy, tilt] of [[16, 2.5, 0.2, -0.5], [16, 2.15, 0.85, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (tilt > 0 ? Math.PI / n : 0);
      B.add('gold', petal, T(X + Math.cos(a) * rr, y + dy, Z + Math.sin(a) * rr, -a + Math.PI / 2, tilt, 0, 0.75, 1.15, 0.38), '#f0c65c');
    }
  }
  y += 1.4;
  // Kyaikthanlan's spire is tall and slender
  B.add('gold', L([[2.2, 0], [2.3, 1.3], [2.1, 3.2], [1.6, 5.4], [1.0, 7.3], [0.5, 8.6], [0.2, 9.4]], 48), T(X, y, Z), '#f2c85e');
  y += 9.2;
  // the hti: tiers of gilded rings with hanging bells, the vane and the diamond orb
  B.add('gold', L([[0.9, 0], [0.95, 0.4], [0.7, 0.55], [0.75, 0.95], [0.5, 1.1], [0.55, 1.5], [0.32, 1.7], [0.34, 2.1], [0.14, 2.45], [0.08, 3.1]], 20), T(X, y, Z), '#f6d06a');
  for (const [rr, dy] of [[0.95, 0.1], [0.75, 0.6], [0.55, 1.15]]) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      B.add('gold', cyl(0.04, 0.09, 0.18, 6), T(X + Math.cos(a) * rr, y + dy - 0.15, Z + Math.sin(a) * rr), '#f6d06a');
    }
  }
  B.add('gold', box(0.05, 0.45, 0.9), T(X, y + 3.2, Z + 0.3), '#f6d06a');
  B.add('gem', new THREE.OctahedronGeometry(0.32, 1), T(X, y + 4.0, Z), '#ffffff');
  const top = y + 4.3;
  // ring of small stupas around the base on the platform
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const px = X + Math.cos(a) * 19, pz = Z + Math.sin(a) * 19;
    if (Math.abs(a - Math.PI / 2) < 0.2 || Math.abs(a - Math.PI) < 0.2 || Math.abs(a) < 0.15) continue; // paths in
    stupa(B, px, Y + 0.2, pz, 0.36);
  }
  occupyRot(X, Z, 31, 31, 0);
  // ---- pavilions at the four quarters and along the edge
  tazaung(B, X, Y + 0.2, Z + 21.5, 0, 6.5, 6);
  tazaung(B, X - 21.5, Y + 0.2, Z, Math.PI / 2, 6.5, 6);
  tazaung(B, X + 21.5, Y + 0.2, Z - 12, -Math.PI / 2, 5.5, 5);
  tazaung(B, X, Y + 0.2, Z - 21.5, Math.PI, 6.5, 6);
  for (const [dx, dz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) tazaung(B, X + dx, Y + 0.2, Z + dz, 0, 3.6, 3);
  // ---- chinthe at the top of the stair
  const sz = Z + PW / 2 + 1.5;
  for (const k of [-1, 1]) chinthe(B, STAIR.x + k * 6.2, terrainY(STAIR.x + k * 6.2, sz) + 0.1, sz, 0, 0.85);
  // a second, smaller pair at the foot of the stair
  for (const k of [-1, 1]) chinthe(B, STAIR.x + k * 6, 0.25, STAIR.z0 + 3, 0, 0.75);
  // ---- the great bell in its own frame
  {
    const bx = X + 15, bz = Z + 15;
    for (const k of [-1, 1]) B.add('red', chamferBox(0.4, 4.5, 0.4, 0.08), T(bx + k * 1.8, Y + 0.2, bz), '#8e1f19');
    B.add('red', chamferBox(4.4, 0.4, 0.5, 0.08), T(bx, Y + 4.5, bz), '#8e1f19');
    B.add('bronze', L([[1.25, 0], [1.2, 0.2], [0.95, 0.8], [0.85, 1.8], [0.6, 2.2], [0.1, 2.3]], 24), T(bx, Y + 1.7, bz), '#7a5a2e');
    B.add('tile', hipRoof(5.2, 2.2, 1.0), T(bx, Y + 4.9, bz), '#9c2a22');
  }
  // ---- incense burners in front of the stupa
  for (const [dx, dz] of [[0, 17], [-17, 0], [0, -17], [17, -4]]) {
    const ix = X + dx, iz = Z + dz;
    B.add('bronze', L([[0.0, 0], [0.5, 0], [0.55, 0.1], [0.4, 0.6], [0.9, 0.9], [1.0, 1.2], [0.9, 1.25]], 20), T(ix, Y + 0.2, iz), '#6b5432');
    for (let i = 0; i < 9; i++) B.add('red', cyl(0.025, 0.025, 0.8, 4), T(ix + r.range(-0.5, 0.5), Y + 1.25, iz + r.range(-0.5, 0.5), 0, r.range(-0.2, 0.2), r.range(-0.2, 0.2)), '#8a3a20');
    smoke.push({ x: ix, y: Y + 2.0, z: iz, k: 'incense' });
    lights.push({ x: ix, z: iz, r: 3, c: '#ff9a4a', k: 'lamp', i: 0.4 });
  }
  // ---- the sunset deck on the river side, west over the town and the Thanlwin
  {
    const dx = X + 16, dz = Z + PW / 2 + 4;
    B.add('wood', box(12, 0.35, 8), T(dx, Y - 0.1, dz), '#8a6a4a');
    for (const [a, b] of [[-5.6, -3.6], [5.6, -3.6], [-5.6, 3.6], [5.6, 3.6]]) {
      const gy = terrainY(dx + a, dz + b);
      B.add('wood', cyl(0.2, 0.25, Y - gy, 8), T(dx + a, gy, dz + b), '#5a4430');
    }
    for (const [a, b, w, d] of [[0, 4, 12, 0.12], [-6, 0, 0.12, 8], [6, 0, 0.12, 8]]) B.add('wood', box(w, 1.0, d), T(dx + a, Y + 0.25, dz + b), '#6a4a30');
    // a coin telescope pointing at the river
    B.add('metal', cyl(0.08, 0.1, 1.1, 8), T(dx, Y + 0.25, dz + 2.5), '#3a3d40');
    B.add('metal', cyl(0.12, 0.16, 0.7, 10), T(dx, Y + 1.4, dz + 2.5, 0, 1.3, 0), '#3a3d40');
  }
  // ---- Buddhist flags on tall poles, and lamp posts
  const flagSpots = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3, rr = 23.5;
    const fx = X + Math.cos(a) * rr, fz = Z + Math.sin(a) * rr;
    B.add('metal', cyl(0.07, 0.1, 9, 8), T(fx, Y + 0.2, fz), '#d0d2d3');
    B.add('gold', new THREE.SphereGeometry(0.16, 8, 6), T(fx, Y + 9.25, fz), '#e9bf55');
    flagSpots.push([fx, Y + 8.9, fz]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, rr = 15.5;
    const lx = X + Math.cos(a) * rr, lz = Z + Math.sin(a) * rr;
    B.add('marble', cyl(0.14, 0.18, 2.4, 8), T(lx, Y + 0.2, lz), '#ece7dc');
    B.add('bulb', new THREE.SphereGeometry(0.3, 12, 8), T(lx, Y + 2.8, lz), '#fff0cc', { glow: -2 });
    lights.push({ x: lx, z: lz, r: 6, c: '#ffd59a', k: 'lamp', i: 0.8 });
  }
  lights.push({ x: X, z: Z, r: 30, c: '#ffcf7a', k: 'gold', i: 1.2 });
  // ---- Seindon Mibaya monastery: a teak hall on posts with layered roofs, beside the stair
  const monastery = { x: -78, z: -150 };
  {
    const { x: mx, z: mz } = monastery;
    const ys = [[-9, -6], [9, -6], [-9, 6], [9, 6]].map(([a, b]) => terrainY(mx + a, mz + b));
    const top = Math.max(...ys) + 1.5;
    const P = new Place(B, T(mx, 0, mz, 0.25));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const a = -8 + i * 3.2, b = -5.4 + j * 3.6;
      P.add('wood', cyl(0.22, 0.26, top - Math.min(...ys) + 1.5, 8), a, Math.min(...ys) - 1.5, b, '#4a3524');
    }
    P.add('wood', box(19, 0.4, 13), 0, top, 0, '#7a5232');
    P.add('wood', chamferBox(16, 3.4, 10, 0.08), 0, top + 0.4, 0, '#8a6040');
    for (let k = 0; k < 5; k++) windowAt(P, r, -6.4 + k * 3.2, top + 1.3, 5, 1.4, 1.6, { frame: '#3e2a18', louvre: true, louvreCol: '#6a4a2e' });
    for (let t = 0; t < 3; t++) P.add('tin', gableRoof(18 - t * 4, 13 - t * 3, 3 - t * 0.5), 0, top + 3.8 + t * 1.9, 0, t % 2 ? '#8a8d92' : '#6f7378');
    P.add('gold', cyl(0.02, 0.3, 2.6, 8), 0, top + 3.8 + 3 * 1.9 + 0.6, 0, '#e2b24a');
    occupyRot(mx, mz, 19, 13, 0.25);
    // a white stupa beside it
    const sx = mx + 16, szz = mz + 4;
    const gy = terrainY(sx, szz);
    B.add('marble', chamferBox(6, 1.2, 6, 0.15), T(sx, gy - 0.4, szz), '#ece7dc');
    stupa(B, sx, gy + 0.8, szz, 0.9, '#f2efe8');
  }
  // ---- the covered stairway (zaungdan): red posts and stepped tin roofs over the pilgrim stair
  {
    const n = Math.floor((STAIR.z0 - STAIR.z1) / 4);
    const wx = STAIR.w / 2 + 1.1;
    for (let i = 0; i <= n; i++) {
      const z = STAIR.z0 - i * 4, y = stairY(z);
      for (const sx of [-1, 1]) {
        B.add('red', chamferBox(0.42, 4.4, 0.42, 0.06), T(STAIR.x + sx * wx, y - 0.2, z), '#9a2620');
        B.add('gold', box(0.55, 0.22, 0.55), T(STAIR.x + sx * wx, y + 4.0, z), '#d9a744');
      }
      if (i < n) {
        // each roof section is level and steps up with the stair
        const ym = Math.max(y, stairY(z - 4)) + 4.2;
        B.add('tin', gableRoof(STAIR.w + 3.6, 4.5, 1.5), T(STAIR.x, ym, z - 2, Math.PI / 2), i % 2 ? '#a3322a' : '#8f2a22');
        B.add('red', box(STAIR.w + 2.6, 0.3, 0.3), T(STAIR.x, ym - 0.2, z - 4), '#7e1e18');
      }
    }
    // a tiered pyatthat over the entrance at the foot
    for (let t = 0; t < 5; t++) B.add('tile', hipRoof(STAIR.w + 5 - t * 1.6, 6 - t * 1.0, 1.2), T(STAIR.x, 5.4 + t * 1.05, STAIR.z0 + 1), t % 2 ? '#b8322a' : '#9c2a22');
    B.add('gold', cyl(0.02, 0.3, 2.8, 10), T(STAIR.x, 10.6, STAIR.z0 + 1), '#e2b24a');
    for (const sx of [-1, 1]) B.add('red', chamferBox(0.6, 5.4, 0.6, 0.08), T(STAIR.x + sx * (STAIR.w / 2 + 1.8), 0.2, STAIR.z0 + 1), '#9a2620');
  }
  // ---- U Zina Pagoda on its spur: a gilded stupa on a white terrace, small stupas, two pavilions
  {
    const ux = UZINA.x, uz = UZINA.z, uy = UZINA.h;
    B.add('marble', chamferBox(30, 1.4, 30, 0.3), T(ux, uy - 1.2, uz), '#efebe3');
    B.add('marble', chamferBox(17, 1.5, 17, 0.2), T(ux, uy + 0.2, uz), '#f2eee6');
    B.add('gold', box(17.2, 0.2, 17.2), T(ux, uy + 1.5, uz), '#d9a744');
    stupa(B, ux, uy + 1.7, uz, 2.25, '#e6b84c', 32);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stupa(B, ux + a * 7, uy + 1.7, uz + b * 7, 0.5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(a - Math.PI / 2) < 0.3) continue;
      stupa(B, ux + Math.cos(a) * 12.5, uy + 0.2, uz + Math.sin(a) * 12.5, 0.3);
    }
    tazaung(B, ux - 11, uy + 0.2, uz + 11, 0, 3.6, 4);
    tazaung(B, ux + 11, uy + 0.2, uz + 11, 0, 3.6, 4);
    occupyRot(ux, uz, 30, 30, 0);
    lights.push({ x: ux, z: uz, r: 18, c: '#ffcf7a', k: 'gold', i: 0.9 });
  }
  // ---- Gaungse Kyun: a white stupa with a gold top, a pavilion, a little landing stage
  {
    const ix = ISLAND.x, iz = ISLAND.z, iy = ISLAND.h - 0.1;
    B.add('marble', chamferBox(12, 0.9, 12, 0.2), T(ix, iy, iz), '#ece7dc');
    B.add('marble', chamferBox(8, 1.0, 8, 0.15), T(ix, iy + 0.9, iz), '#f4f1ea');
    stupa(B, ix, iy + 1.9, iz, 1.15, '#f3f0e8', 24);
    B.add('gold', cyl(0.05, 0.5, 3.2, 12), T(ix, iy + 1.9 + 7.5, iz), '#e9bf55');
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stupa(B, ix + a * 4.8, iy + 0.9, iz + b * 4.8, 0.32, '#f3f0e8');
    tazaung(B, ix - 9, iy, iz - 4, Math.PI / 2, 3.4, 3);
    // the landing stage on the town side
    B.add('wood', box(3, 0.3, 9), T(ix - 4, 0.0, iz - ISLAND.r * 0.8 - 3), '#7a5a3a');
    for (const [a, b] of [[-1.3, -4], [1.3, -4], [-1.3, 0], [1.3, 0], [-1.3, 4], [1.3, 4]]) B.add('wood', cyl(0.14, 0.14, 4, 6), T(ix - 4 + a, -3.7, iz - ISLAND.r * 0.8 - 3 + b), '#4a3524');
    lights.push({ x: ix, z: iz, r: 10, c: '#ffd59a', k: 'gold', i: 0.7 });
  }
  const kit = kitMaterials();
  const mats = {
    gold: std({ roughness: 0.2, metalness: 1 }, { gold: true }),
    gem: std({ roughness: 0.05, metalness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.4 }, { snow: false }),
    marble: std({ roughness: 0.35 }, { bump: 'tile', bumpK: 0.35 }),
    paving: std({ roughness: 0.6 }, { bump: 'tile', bumpK: 0.6 }),
    lion: std({ roughness: 0.55 }, { bump: 'plaster', bumpK: 0.3 }),
    mouth: std({ roughness: 0.5 }, {}),
    eye: std({ roughness: 0.2 }, {}),
    red: std({ roughness: 0.55 }, { bump: 'wood', bumpK: 0.4 }),
    bronze: std({ roughness: 0.4, metalness: 0.9 }, {}),
    wood: kit.wood,
    tile: kit.tile,
    tin: kit.tin,
    metal: kit.metal,
    bulb: kit.bulb,
    glass: kit.glass,
    trim: kit.trim,
    wall: kit.wall,
    grille: kit.grille,
    shutter: kit.shutter,
  };
  const meshes = B.build(mats, scene);
  // flags
  const g = new THREE.PlaneGeometry(3, 2, 16, 6);
  g.translate(1.5, -1, 0);
  const flags = new THREE.InstancedMesh(g, flagMaterial(flagTexture('bud')), flagSpots.length);
  const M = new THREE.Matrix4();
  flagSpots.forEach(([x, yy, z], i) => {
    M.compose(new THREE.Vector3(x, yy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI + 0.3, 0)), new THREE.Vector3(0.8, 0.8, 1));
    flags.setMatrixAt(i, M);
  });
  flags.castShadow = true;
  scene.add(flags);
  // the walk round the stupa (clockwise) for pilgrims and monks
  const ring = [];
  for (let i = 0; i < 48; i++) {
    const a = -(i / 48) * Math.PI * 2;
    ring.push(new THREE.Vector3(X + Math.cos(a) * 17.8, Y + 0.2, Z + Math.sin(a) * 17.8));
  }
  return { meshes, flags, lights, smoke, top, ring, y: Y + 0.2, monastery, center: new THREE.Vector3(X, Y + 18, Z), deck: new THREE.Vector3(X + 16, Y + 1.8, Z + PW / 2 + 4), uzina: new THREE.Vector3(UZINA.x, UZINA.h + 12, UZINA.z), island: new THREE.Vector3(ISLAND.x, ISLAND.h + 6, ISLAND.z) };
}
