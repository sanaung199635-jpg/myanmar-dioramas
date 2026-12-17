// The Hintha roundabout: a stone base in three tiers, a black granite triangular plinth with
// the city's name on its three faces (gold 3D letters for the English words, a gilded plaque
// for the Burmese), an octagonal column with gold bands and a lotus capital, and on top the
// pair of golden hintha (hamsa) birds of Mon legend, the smaller standing on the other's back.
// Red-and-white kerbs, a lawn, flower beds, palms and lights. (An artistic monument.)
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Builder, std, patch, chamferBox, box, cyl, lathe, T, rng, deg, paint } from './core.js';
import { RB } from './layout.js';
import { fitText, canvasTex, FONT } from './text.js';

const FONT_URL = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/fonts/helvetiker_bold.typeface.json';
// profiles written from the top down: lathe wants them bottom-up for outward faces
const latheDown = (pts, seg) => lathe(pts.slice().reverse(), seg);
export const MONUMENT = { x: RB.x, z: RB.z, h: 27 };

function flameShape() {
  // a kanote flame: a teardrop with a curling tip
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.9, 0.4, 1.1, 1.6, 0.35, 2.4);
  s.bezierCurveTo(0.6, 2.9, 0.4, 3.3, 0.0, 3.6);
  s.bezierCurveTo(0.15, 3.0, -0.2, 2.7, -0.5, 2.3);
  s.bezierCurveTo(-1.0, 1.5, -0.8, 0.4, 0, 0);
  return s;
}
function plaqueTexture(text, sub) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#1d1a17');
  g.addColorStop(1, '#0d0c0b');
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 384);
  // engraved gold, with a dark bevel underneath for depth
  fitText(c, text, 40, 40, 944, 210, { weight: 700, color: '#e9c46a', shadow: 'rgba(0,0,0,0.8)' });
  if (sub) fitText(c, sub, 60, 262, 904, 80, { weight: 600, color: '#d6b25c', font: FONT.serif });
  c.strokeStyle = '#c9a24e';
  c.lineWidth = 6;
  c.strokeRect(16, 16, 992, 352);
  return canvasTex(cv);
}

export async function buildLandmark(scene) {
  const B = new Builder();
  const r = rng(9);
  const X = RB.x, Z = RB.z;
  const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => T(X + x, y, Z + z, ry, rx, rz, s, s, s);
  // ---- the island: kerb, lawn and beds
  const nk = 72;
  for (let i = 0; i < nk; i++) {
    const a = (i / nk) * Math.PI * 2, a1 = ((i + 1) / nk) * Math.PI * 2;
    const len = 2 * RB.island * Math.sin(Math.PI / nk);
    B.add('kerb', chamferBox(len + 0.04, 0.42, 0.55, 0.08), at(Math.cos((a + a1) / 2) * (RB.island - 0.25), 0.05, Math.sin((a + a1) / 2) * (RB.island - 0.25), -(a + a1) / 2 + Math.PI / 2), i % 2 ? '#c0322a' : '#f2efe8');
  }
  B.add('lawn', latheDown([[0, 0.62], [6, 0.6], [12, 0.52], [RB.island - 0.5, 0.42], [RB.island - 0.45, 0.0]], 64), at(0, 0, 0), '#5d7d3c');
  // three flower beds between the arms of the triangle, and a ring of flowers
  const flowers = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 3 + Math.PI / 2;
    const cx = Math.cos(a) * 13, cz = Math.sin(a) * 13;
    B.add('soil', latheDown([[0, 0.7], [3.4, 0.68], [3.6, 0.5]], 24), at(cx, 0, cz, 0, 0, 0), '#5a3a26');
    for (let i = 0; i < 90; i++) {
      const rr = Math.sqrt(r()) * 3.2, aa = r() * Math.PI * 2;
      const ring = Math.floor(rr / 1.1);
      flowers.push([cx + Math.cos(aa) * rr, cz + Math.sin(aa) * rr, ['#e8433a', '#f4c430', '#f08cb0', '#f4f0e6'][(ring + k) % 4]]);
    }
  }
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2, rr = 9.6 + (i % 2) * 0.5;
    flowers.push([Math.cos(a) * rr, Math.sin(a) * rr, i % 3 ? '#e8433a' : '#f4c430']);
  }
  const fg = new THREE.IcosahedronGeometry(0.2, 0);
  for (const [x, z, c] of flowers) {
    B.add('flower', fg, at(x, 0.72, z, r() * 6, 0, 0, 0.8 + r() * 0.6), c);
    B.add('leaf', fg, at(x + 0.12, 0.58, z - 0.1, 0, 0, 0, 0.9), '#3c6e2a');
  }
  // ---- the stone base in three tiers
  const tiers = [[10.5, 0.9, '#cfc6b6'], [8.6, 0.9, '#d9d1c2'], [6.9, 0.9, '#e4ddd0']];
  let y = 0.6;
  for (const [rad, h, c] of tiers) {
    B.add('granite', latheDown([[0, h], [rad - 0.25, h], [rad, h - 0.25], [rad, 0], [0, 0]], 72), at(0, y, 0), c);
    // a step lip
    B.add('granite', latheDown([[rad + 0.05, 0.12], [rad + 0.25, 0.05], [rad + 0.25, 0], [rad, 0]], 72), at(0, y + h - 0.12, 0), '#bdb3a2');
    y += h;
  }
  // ---- the triangular plinth: black granite with gold edges
  const side = 12.4, ph = 3.4;
  const tri = new THREE.Shape();
  const corners = [0, 1, 2].map((k) => {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    return [Math.cos(a) * (side / Math.sqrt(3)), Math.sin(a) * (side / Math.sqrt(3))];
  });
  corners.forEach(([x, z], i) => (i ? tri.lineTo(x, -z) : tri.moveTo(x, -z)));
  tri.closePath();
  const triGeo = (h, bevel) => {
    const g = new THREE.ExtrudeGeometry(tri, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  B.add('granite', triGeo(ph, 0.12), at(0, y, 0), '#17171a');
  B.add('gold', triGeo(0.25, 0.06), at(0, y + ph, 0, 0, 0, 0, 1.03), '#e0b24a');
  B.add('gold', triGeo(0.25, 0.06), at(0, y - 0.05, 0, 0, 0, 0, 1.04), '#d6a640');
  const plinthTop = y + ph + 0.3;
  // the three faces: the face midpoints point away from the centre
  const faces = [0, 1, 2].map((k) => {
    const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 3];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const yaw = Math.atan2(mx, mz);
    return { mx, mz, yaw };
  });
  // ---- the octagonal column with gold bands and a lotus capital
  const colH = 11;
  B.add('granite', cyl(1.25, 1.5, colH, 8), at(0, plinthTop, 0), '#efe9dc');
  for (const k of [0.02, 0.35, 0.7, 0.98]) B.add('gold', cyl(1.42 - k * 0.2, 1.42 - k * 0.2, 0.28, 8), at(0, plinthTop + k * colH - 0.1, 0), '#e0b24a');
  B.add('gold', lathe([[0.4, 0], [1.6, 0.3], [2.4, 1.1], [2.5, 1.5], [1.8, 1.7], [1.2, 1.9]], 32), at(0, plinthTop + colH, 0), '#e6b84c');
  const petal = new THREE.SphereGeometry(0.7, 10, 8);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    B.add('gold', petal, at(Math.cos(a) * 2.05, plinthTop + colH + 1.3, Math.sin(a) * 2.05, -a, 0, 0.55, 1), '#efc65a');
  }
  // flame ornaments round the foot of the column
  const fl = new THREE.ExtrudeGeometry(flameShape(), { depth: 0.18, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 10 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    B.add('gold', fl, at(Math.cos(a) * 1.55, plinthTop + 0.1, Math.sin(a) * 1.55, Math.atan2(Math.cos(a), Math.sin(a)), 0, 0, 0.62), '#efc65a');
  }
  // ---- the two hintha: a body, a long curved neck, a crested head, wings and a tail of flames
  const hintha = (y, s, yaw, lift = 0) => {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const P = (dx, dy, dz) => [dx * c + dz * sn, y + dy, -dx * sn + dz * c];
    const put = (g, [px, py, pz], ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, col = '#e9bb50') => B.add('gold', g, T(X + px, py, Z + pz, yaw + ry, rx, rz, sx * s, sy * s, sz * s), col);
    put(new THREE.SphereGeometry(1, 24, 16), P(0, 1.0 * s, 0), 0, 0, 0, 1.05, 0.8, 1.7);
    // the neck curves up and forward, then the head bows
    const pts = [[0, 1.4, 1.1], [0, 2.4, 1.7], [0, 3.6, 1.6], [0, 4.4, 1.9]].map(([a, b2, d]) => new THREE.Vector3(...P(a * s, b2 * s, d * s)).add(new THREE.Vector3(X, 0, Z)));
    B.add('gold', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.32 * s, 10), new THREE.Matrix4(), '#e9bb50');
    put(new THREE.SphereGeometry(0.55, 16, 12), P(0, 4.55 * s, 2.15 * s), 0, 0, 0, 0.9, 0.9, 1.15);
    put(new THREE.ConeGeometry(0.2, 0.9, 10), P(0, 4.45 * s, 2.85 * s), 0, Math.PI / 2 + 0.25, 0, 1, 1, 1, '#f2c862');
    put(fl, P(0, 4.85 * s, 1.8 * s), Math.PI / 2, 0, -0.5, 0.4, 0.4, 0.4); // crest
    for (const k of [-1, 1]) put(new THREE.SphereGeometry(0.09, 8, 6), P(k * 0.33 * s, 4.7 * s, 2.45 * s), 0, 0, 0, 1, 1, 1, '#2a1a12');
    // wings: three flame feathers each side, swept back and lifted
    for (const k of [-1, 1]) for (let j = 0; j < 3; j++) put(fl, P(k * 0.95 * s, (1.2 + j * 0.15) * s, (0.4 - j * 0.6) * s), k > 0 ? Math.PI / 2 : -Math.PI / 2, -1.2 - j * 0.15 - lift, 0, 0.75 - j * 0.12, 0.75 - j * 0.12, 0.75);
    // tail: flames curling up behind
    for (let j = 0; j < 5; j++) put(fl, P((j - 2) * 0.35 * s, 0.9 * s, -1.6 * s), Math.PI + (j - 2) * 0.12, 0.5 + Math.abs(j - 2) * 0.08, 0, 0.95, 1.15, 0.9);
    // feet on the perch
    for (const k of [-1, 1]) put(cyl(0.12, 0.12, 0.8, 6), P(k * 0.45 * s, 0, 0.2 * s), 0, 0, 0, 1, 1, 1, '#d9a840');
  };
  const perch = plinthTop + colH + 1.7;
  hintha(perch, 1.15, 0.6);
  hintha(perch + 1.9 * 1.15, 0.78, 0.6, 0.25);
  const top = perch + 1.9 * 1.15 + 5.2 * 0.78;
  // ---- garden lights, lamp posts and the welcome sign
  const lights = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13, rr = RB.island - 2.2;
    B.add('metal', cyl(0.12, 0.14, 0.9, 8), at(Math.cos(a) * rr, 0.5, Math.sin(a) * rr), '#2b2b2b');
    B.add('bulb', cyl(0.16, 0.16, 0.2, 8), at(Math.cos(a) * rr, 1.4, Math.sin(a) * rr), '#ffe2a8', { glow: -2 });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, rr = 15;
    const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr;
    B.add('metal', cyl(0.14, 0.24, 6.5, 10), at(lx, 0.6, lz), '#2d2a26');
    B.add('gold', box(2.4, 0.12, 0.12), at(lx, 6.8, lz, -a), '#c9a04a');
    for (const s of [-1, 1]) {
      const ox = Math.cos(-a + Math.PI / 2) * 0, oz = 0;
      B.add('bulb', new THREE.SphereGeometry(0.42, 14, 10), at(lx + Math.cos(a + Math.PI / 2) * s * 1.1 + ox, 6.6, lz + Math.sin(a + Math.PI / 2) * s * 1.1 + oz), '#fff0cc', { glow: -2 });
    }
    lights.push({ x: X + lx, z: Z + lz, r: 9, c: '#ffd59a', k: 'lamp', i: 1 });
  }
  lights.push({ x: X, z: Z, r: 16, c: '#ffcf7a', k: 'gold', i: 0.9 });
  const mats = {
    kerb: std({ roughness: 0.6 }, { bump: 'stone', bumpK: 0.5 }),
    lawn: std({ roughness: 0.95 }, { bump: 'ground', bumpK: 2.5 }),
    soil: std({ roughness: 1 }, { bump: 'ground', bumpK: 2 }),
    flower: std({ roughness: 0.7 }, { sway: 0.4 }),
    leaf: std({ roughness: 0.8 }, { sway: 0.3 }),
    granite: std({ roughness: 0.32, metalness: 0.05 }, { bump: 'stone', bumpK: 0.25 }),
    gold: std({ roughness: 0.22, metalness: 1 }, { gold: true }),
    gem: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.5 }), { snow: false }),
    metal: std({ roughness: 0.4, metalness: 0.7 }, {}),
    bulb: std({ roughness: 0.3 }, { glow: true, snow: false }),
  };
  const meshes = B.build(mats, scene);
  // ---- lettering
  const textMat = mats.gold;
  const group = new THREE.Group();
  group.name = 'landmark-letters';
  scene.add(group);
  let font = null;
  try {
    font = await Promise.race([new FontLoader().loadAsync(FONT_URL), new Promise((_, no) => setTimeout(() => no(new Error('font timeout')), 8000))]);
  } catch (e) {
    console.warn('3D font unavailable, using plaques', e);
  }
  const letters = (str, size, face, dy) => {
    const g = new TextGeometry(str, { font, size, depth: 0.16, curveSegments: 5, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1 });
    g.computeBoundingBox();
    const w = g.boundingBox.max.x - g.boundingBox.min.x;
    g.translate(-w / 2 - g.boundingBox.min.x, 0, 0);
    paint(g, '#f0c65c');
    const m = new THREE.Mesh(g, textMat);
    const { mx, mz, yaw } = faces[face];
    m.position.set(X + mx * 1.006 + Math.sin(yaw) * 0.08, dy, Z + mz * 1.006 + Math.cos(yaw) * 0.08);
    m.rotation.y = yaw;
    m.castShadow = true;
    group.add(m);
    return w;
  };
  const plinthY = plinthTop - ph - 0.3;
  const plaque = (tex, face, w, h, dy) => {
    const { mx, mz, yaw } = faces[face];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.6 }), { snow: false, glow: false }));
    m.position.set(X + mx + Math.sin(yaw) * 0.14, dy, Z + mz + Math.cos(yaw) * 0.14);
    m.rotation.y = yaw;
    group.add(m);
  };
  if (font) {
    letters('CAPITAL OF', 0.82, 0, plinthY + 1.85);
    letters('MON STATE', 0.82, 0, plinthY + 0.55);
    letters('MAWLAMYINE', 1.3, 1, plinthY + 0.95);
  } else {
    plaque(plaqueTexture('CAPITAL OF MON STATE'), 0, 10.6, 2.8, plinthY + 1.7);
    plaque(plaqueTexture('MAWLAMYINE'), 1, 10.6, 2.8, plinthY + 1.7);
  }
  plaque(plaqueTexture('မော်လမြိုင်မြို့', 'MAWLAMYINE · MON STATE'), 2, 10.4, 3.0, plinthY + 1.7);
  // the roadside welcome sign at the north entry, facing traffic coming down from the pagoda
  {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const c = cv.getContext('2d');
    c.fillStyle = '#0f5a3a';
    c.fillRect(0, 0, 1024, 512);
    c.strokeStyle = '#f2f0e8';
    c.lineWidth = 14;
    c.strokeRect(20, 20, 984, 472);
    fitText(c, 'မော်လမြိုင်မြို့မှ ကြိုဆိုပါသည်', 60, 50, 904, 150, { color: '#fff', weight: 700 });
    fitText(c, 'WELCOME TO MAWLAMYINE', 60, 210, 904, 110, { color: '#fff', weight: 800 });
    fitText(c, '欢迎来到毛淡棉 · 孟邦首府', 60, 340, 904, 100, { color: '#ffe9a8', weight: 700 });
    const tex = canvasTex(cv);
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.1 }), { snow: false }));
    board.position.set(0, 4.6, 0.06);
    const back = new THREE.Mesh(chamferBox(7.2, 3.7, 0.12, 0.04), mats.metal);
    back.geometry = back.geometry.clone();
    back.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(back.geometry.attributes.position.count * 3).fill(0.4), 3));
    back.position.set(0, 2.75, -0.02);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(cyl(0.12, 0.12, 4.6, 8), mats.metal);
      post.geometry = post.geometry.clone();
      post.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(post.geometry.attributes.position.count * 3).fill(0.5), 3));
      post.position.set(s * 3, 0, -0.1);
      post.castShadow = true;
      g.add(post);
    }
    g.add(board, back);
    g.position.set(X + 9.5, 0.24, Z - RB.outer - 6);
    g.rotation.y = Math.PI * 0.95;
    board.castShadow = back.castShadow = true;
    g.name = 'welcome-sign';
    scene.add(g);
  }
  // palms for the nature module to plant: six round the island
  const palms = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return { x: X + Math.cos(a) * 16.2, z: Z + Math.sin(a) * 16.2, y: 0.5, s: 1.05 };
  });
  return { meshes, group, lights, palms, top: top + 6.5, faces };
}
