// Building parts. Every function adds parts to a Builder in a building's local frame:
// x across the front, y up from the plot, z out of the front face (the front is at z = d/2).
import * as THREE from 'three';
import { Builder, std, patch, chamferBox, box, cyl, T, rng, clamp } from './core.js';
import { canvasTex } from './text.js';

// ---------------------------------------------------------------- materials
let MATS = null;
function barsTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 64, 7); // top rail
  c.fillRect(0, 58, 64, 6); // bottom rail
  c.fillRect(28, 0, 8, 64); // bar
  const t = canvasTex(cv, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function grilleTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 64, 64);
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.strokeRect(2, 2, 60, 60);
  c.beginPath();
  c.moveTo(32, 0);
  c.lineTo(32, 64);
  c.moveTo(0, 32);
  c.lineTo(64, 32);
  c.stroke();
  c.beginPath();
  c.arc(32, 32, 14, 0, Math.PI * 2);
  c.stroke();
  const t = canvasTex(cv, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function kitMaterials(signTex) {
  if (MATS) return MATS;
  const bars = barsTexture(), grille = grilleTexture();
  MATS = {
    wall: std({ roughness: 0.88 }, { wall: true, bump: 'plaster', bumpK: 0.9 }),
    trim: std({ roughness: 0.62 }, { bump: 'plaster', bumpK: 0.3 }),
    concrete: std({ roughness: 0.92 }, { bump: 'plaster', bumpK: 1.2, wall: true }),
    glass: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.6 }), { glow: true, snow: false }),
    metal: std({ roughness: 0.42, metalness: 0.75 }, {}),
    paintMetal: std({ roughness: 0.5, metalness: 0.3 }, {}),
    shutter: std({ roughness: 0.4, metalness: 0.7 }, { bump: 'tile', bumpK: 0.5 }),
    tin: std({ roughness: 0.48, metalness: 0.55 }, { bump: 'metal', bumpK: 1.4 }),
    tile: std({ roughness: 0.72 }, { bump: 'tile', bumpK: 2.0 }),
    cloth: std({ roughness: 0.92, side: THREE.DoubleSide }, {}),
    wood: std({ roughness: 0.72 }, { bump: 'wood', bumpK: 1.2 }),
    plastic: std({ roughness: 0.45 }, {}),
    bulb: std({ roughness: 0.3 }, { glow: true, snow: false }),
    sign: patch(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide }), { glow: true, snow: false }),
    rail: std({ roughness: 0.5, metalness: 0.6, alphaMap: bars, alphaTest: 0.5, side: THREE.DoubleSide }, { snow: false }),
    grille: std({ roughness: 0.5, metalness: 0.6, alphaMap: grille, alphaTest: 0.5, side: THREE.DoubleSide }, { snow: false }),
    leaf: std({ roughness: 0.8 }, { sway: 0.03 }),
    gold: std({ roughness: 0.24, metalness: 1 }, { gold: true }),
    wire: std({ roughness: 0.7 }, { snow: false, wet: false }),
  };
  // alpha-mapped planes need the vertex colour too
  return MATS;
}

// ---------------------------------------------------------------- palettes
export const WALLS = ['#e9dcc0', '#d9c39a', '#c98f62', '#e8b9a0', '#b9cfc0', '#9fc2c7', '#eae6dc', '#d5d0c4', '#c7b48f', '#e0c56e', '#c46e52', '#8fb1a3', '#f0e2c8', '#d7a86e', '#b4b9c2', '#e6cfd6', '#a7c49a', '#f2efe6'];
export const AWNINGS = [['#c23b2f', '#f2ede2'], ['#2d6fa8', '#f2ede2'], ['#2f8a5a', '#efe8d4'], ['#d99a2b', '#7a3b1a'], ['#7a2e5c', '#e8d6e0'], ['#3c4a8c', '#e7c25a'], ['#d4502a', '#d4502a'], ['#2a7f88', '#2a7f88'], ['#8b8f96', '#8b8f96']];
export const ROOFS = ['#9a3b2a', '#2e5f8a', '#3f6e4a', '#7a5c48', '#8e9196', '#a65a3a', '#5b6170', '#b8492e'];

// ---------------------------------------------------------------- geometry helpers
/** a gable roof: ridge along x, slopes down to the front and back */
export function gableRoof(w, d, h) {
  const x = w / 2, z = d / 2;
  const P = [
    // front slope
    -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,
    // back slope
    x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,
    // gable ends
    x, 0, z, x, 0, -z, x, h, 0, -x, 0, -z, -x, 0, z, -x, h, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}
/** a hip roof */
export function hipRoof(w, d, h) {
  const x = w / 2, z = d / 2, r = Math.max(0, x - z);
  const P = [
    -x, 0, z, x, 0, z, r, h, 0, -x, 0, z, r, h, 0, -r, h, 0,
    x, 0, -z, -x, 0, -z, -r, h, 0, x, 0, -z, -r, h, 0, r, h, 0,
    x, 0, z, x, 0, -z, r, h, 0,
    -x, 0, -z, -x, 0, z, -r, h, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}
const plane = (w, h) => new THREE.PlaneGeometry(w, h);
/** uv scaled for repeating textures (bars, grilles) */
const rep = (w, h, s = 0.5, both = false) => (i, U) => [U.getX(i) * (w / s), both ? U.getY(i) * (h / s) : U.getY(i)];

/**
 * A local placer: everything added through it is transformed by the building's matrix.
 */
export class Place {
  constructor(B, m) {
    this.B = B;
    this.m = m;
  }
  add(bucket, geo, x, y, z, color, { ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, ...extra } = {}) {
    this.B.add(bucket, geo, this.m.clone().multiply(T(x, y, z, ry, rx, rz, sx, sy, sz)), color, extra);
  }
}

// ---------------------------------------------------------------- facade parts
/** a framed window with glass (lit at night), sill and sometimes a grille, louvres or an AC unit */
export function windowAt(P, r, x, y, z, w, h, o = {}) {
  const frame = o.frame || '#f1efe8';
  const deep = 0.14;
  // reveal: a dark recess behind the glass so the window reads as a hole
  P.add('trim', box(w + 0.1, h + 0.1, 0.06), x, y - 0.05, z - 0.02, '#3b3a38');
  P.add('glass', plane(w - 0.12, h - 0.12), x, y + h / 2, z + 0.03, o.tint || '#5c6e7a', { glow: o.glow ?? r.range(0.04, 1) });
  // frame and mullion
  P.add('trim', box(w, 0.1, deep), x, y + h - 0.1, z, frame);
  P.add('trim', box(w, 0.1, deep), x, y, z, frame);
  P.add('trim', box(0.1, h, deep), x - w / 2 + 0.05, y, z, frame);
  P.add('trim', box(0.1, h, deep), x + w / 2 - 0.05, y, z, frame);
  if (w > 1.2) P.add('trim', box(0.07, h, deep * 0.8), x, y, z, frame);
  // sill
  P.add('trim', box(w + 0.3, 0.12, 0.3), x, y - 0.12, z + 0.1, o.sill || '#dcd6c8');
  if (o.grille) P.add('grille', plane(w - 0.05, h - 0.05), x, y + h / 2, z + 0.1, '#2b2b2b', { uv: rep(w, h, 0.6, true) });
  if (o.louvre) {
    // two wooden shutters swung open against the wall
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) P.add('wood', box(w / 2 - 0.05, 0.16, 0.05), x + s * (w * 0.75 + 0.02), y + 0.08 + k * (h / 5), z + 0.04, o.louvreCol || '#5f7d5a', { rx: -0.35 });
  }
  if (o.ac) acUnit(P, x + (w / 2 + 0.6) * (o.acSide || 1), y + 0.1, z + 0.32);
}
export function acUnit(P, x, y, z) {
  P.add('trim', chamferBox(0.95, 0.65, 0.42, 0.05), x, y, z, '#e7e6e1');
  P.add('metal', cyl(0.24, 0.24, 0.02, 14), x - 0.12, y + 0.32, z + 0.21, '#55585c', { rx: Math.PI / 2 });
  P.add('metal', box(0.9, 0.04, 0.3), x, y - 0.05, z - 0.05, '#6c6e70'); // bracket
}
/** a balcony slab with a railing, plants and maybe washing */
export function balcony(P, r, x, y, z, w, o = {}) {
  const deep = o.deep || 1.1;
  P.add('trim', chamferBox(w, 0.18, deep, 0.05), x, y, z + deep / 2, o.slab || '#e6e2da');
  const rc = o.rail || '#3a3d40';
  P.add('rail', plane(w, 1.0), x, y + 0.68, z + deep - 0.03, rc, { uv: rep(w, 1.0, 0.18) });
  P.add('rail', plane(deep, 1.0), x - w / 2 + 0.02, y + 0.68, z + deep / 2, rc, { ry: Math.PI / 2, uv: rep(deep, 1.0, 0.18) });
  P.add('rail', plane(deep, 1.0), x + w / 2 - 0.02, y + 0.68, z + deep / 2, rc, { ry: Math.PI / 2, uv: rep(deep, 1.0, 0.18) });
  P.add('metal', box(w, 0.06, 0.08), x, y + 1.15, z + deep - 0.03, rc);
  // potted plants
  const n = r.int(0, 3);
  for (let i = 0; i < n; i++) {
    const px = x + r.range(-w / 2 + 0.4, w / 2 - 0.4);
    P.add('plastic', cyl(0.2, 0.15, 0.3, 8), px, y + 0.18, z + deep - 0.3, r.pick(['#b4552e', '#3f6c8a', '#d9d4c8']));
    P.add('leaf', new THREE.IcosahedronGeometry(0.34, 1), px, y + 0.62, z + deep - 0.3, r.pick(['#3f7a2e', '#5a8f34', '#2f6a3a']), { sy: r.range(0.8, 1.4), sway: 1 });
  }
  if (o.wash && r.chance(0.45)) {
    // a washing line with a few clothes
    for (let i = 0; i < 4; i++) P.add('cloth', plane(0.42, 0.6), x - w / 3 + i * (w / 5), y + 1.45, z + deep - 0.4, r.pick(['#d84a4a', '#f1e9d8', '#3d7ec2', '#e1b434', '#6a3c8a']));
  }
}
/** a roll-up shutter half open over a lit shop interior */
export function shopFront(P, r, x, y, z, w, h, o = {}) {
  // interior: a dark room with some goods
  P.add('trim', box(w - 0.3, h - 0.25, 0.08), x, y, z - 1.6, '#2b2723');
  P.add('glass', plane(w - 0.4, h - 0.4), x, y + (h - 0.3) / 2, z - 1.5, '#e9d9b8', { glow: o.lit ?? r.range(0.02, 0.5) });
  const goods = r.int(3, 7);
  for (let i = 0; i < goods; i++) {
    const gw = r.range(0.4, 1.1), gh = r.range(0.4, 1.6);
    P.add('plastic', box(gw, gh, 0.5), x - w / 2 + 0.5 + ((w - 1) * (i + 0.5)) / goods, y, z - 1.1, r.pick(o.goods || ['#c9473a', '#e8c15a', '#4a7fb0', '#f0ece2', '#5c9a4c', '#9a5fa8', '#e07a3c']));
  }
  // side walls of the opening
  P.add('wall', box(0.3, h, 1.8), x - w / 2 + 0.15, y, z - 0.9, o.wall);
  P.add('wall', box(0.3, h, 1.8), x + w / 2 - 0.15, y, z - 0.9, o.wall);
  P.add('wall', box(w, 0.3, 1.8), x, y + h - 0.3, z - 0.9, o.wall);
  // floor
  P.add('trim', box(w - 0.3, 0.06, 1.8), x, y, z - 0.9, '#b9b3a6');
  if (o.shutter !== false) {
    const open = o.open ?? r.range(0.75, 1);
    const sh = h * (1 - open) + 0.4;
    P.add('shutter', box(w - 0.4, sh, 0.06), x, y + h - 0.3 - sh, z - 0.05, o.shutterCol || '#9aa1a6');
    P.add('shutter', cyl(0.22, 0.22, w - 0.3, 10), x - (w - 0.3) / 2, y + h - 0.32, z - 0.12, '#8a9096', { rz: -Math.PI / 2 });
  }
}
/** a sloped awning with stripes, or a flat concrete canopy */
export function awning(P, r, x, y, z, w, o = {}) {
  const [c1, c2] = o.cols || r.pick(AWNINGS);
  const depth = o.depth || r.range(1.4, 2.2);
  const drop = 0.7;
  const n = Math.max(1, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) {
    const g = plane(w / n + 0.01, Math.hypot(depth, drop));
    P.add('cloth', g, x - w / 2 + (w / n) * (i + 0.5), y - drop / 2, z + depth / 2, i % 2 ? c2 : c1, { rx: -Math.PI / 2 + Math.atan2(drop, depth) });
  }
  // valance
  P.add('cloth', plane(w, 0.35), x, y - drop - 0.17, z + depth, c1);
  // frame arms
  for (const s of [-1, 1]) P.add('metal', box(0.05, 0.05, depth), x + s * (w / 2 - 0.05), y - drop / 2, z + depth / 2, '#4a4d50', { rx: Math.atan2(drop, depth) });
}
export function canopy(P, x, y, z, w, depth, col = '#d9d4ca') {
  P.add('trim', chamferBox(w, 0.22, depth, 0.06), x, y, z + depth / 2, col);
}
/** a sign board: a frame and an atlas face that glows at night when it is a light box */
export function signBoard(P, x, y, z, w, h, rect, o = {}) {
  P.add('paintMetal', chamferBox(w + 0.16, h + 0.16, 0.2, 0.04), x, y - 0.08, z + 0.02, o.frame || '#2b2b2d');
  P.add('sign', plane(w, h), x, y + h / 2, z + 0.13, '#ffffff', { glow: o.lit === false ? 0 : -1, uv: (i, U) => [rect[0] + U.getX(i) * (rect[2] - rect[0]), rect[1] + U.getY(i) * (rect[3] - rect[1])] });
}
/** a vertical blade sign sticking out from the wall */
export function bladeSign(P, x, y, z, w, h, rect) {
  P.add('paintMetal', chamferBox(0.18, h + 0.14, w + 0.14, 0.04), x, y - 0.07, z + w / 2 + 0.25, '#2b2b2d');
  const uvf = (i, U) => [rect[0] + U.getY(i) * (rect[2] - rect[0]), rect[1] + (1 - U.getX(i)) * (rect[3] - rect[1])];
  for (const s of [-1, 1]) P.add('sign', plane(w, h), x + s * 0.1, y + h / 2, z + w / 2 + 0.25, '#ffffff', { ry: (s * Math.PI) / 2, glow: -1, uv: uvf });
}
/** water tank on legs, a solar water heater, an aerial */
export function roofKit(P, r, x, y, z, w, d) {
  if (r.chance(0.7)) {
    const tx = x + r.range(-w / 4, w / 4), tz = z + r.range(-d / 4, d / 4);
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) P.add('metal', box(0.08, 1.0, 0.08), tx + a, y, tz + b, '#5a5d60');
    P.add('plastic', cyl(0.7, 0.7, 1.4, 16), tx, y + 1.0, tz, r.pick(['#2f5fa0', '#1f2a36', '#e9e6de', '#3e7f9e']));
    P.add('plastic', cyl(0.3, 0.7, 0.25, 16), tx, y + 2.4, tz, '#d9d6cf');
  }
  if (r.chance(0.35)) {
    const sx = x + r.range(-w / 4, w / 4), sz = z + r.range(-d / 4, d / 4);
    P.add('glass', box(1.6, 0.06, 1.1), sx, y + 0.5, sz, '#1b2a44', { rx: -0.6, glow: 0 });
    P.add('metal', cyl(0.18, 0.18, 1.6, 10), sx - 0.8, y + 1.0, sz - 0.45, '#cfd2d4', { rz: -Math.PI / 2 });
  }
  if (r.chance(0.3)) P.add('metal', cyl(0.03, 0.03, 2.4, 4), x + r.range(-w / 3, w / 3), y, z + r.range(-d / 3, d / 3), '#3a3a3a');
}
/** rainwater down-pipe */
export function downpipe(P, x, y0, y1, z, col = '#6d6f72') {
  P.add('paintMetal', cyl(0.07, 0.07, y1 - y0, 6), x, y0, z, col);
}
