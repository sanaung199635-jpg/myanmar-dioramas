// The Muse border bridge over the Shweli (the crossing to Ruili, compressed into one bridge): a concrete deck swept along a gentle hump, piers with
// cutwaters standing in the river, raised walkways with balustrades, double lamps, flags of
// both countries, a Burmese gate with tiered pyatthat roofs at the Muse end and a Chinese
// gate with yellow glazed double eaves at the Ruili end, and the border line painted at
// mid-river. Both countries keep right, so the lanes run straight across.
import * as THREE from 'three';
import { G, Builder, std, patch, chamferBox, box, cyl, T, rng, clamp, smooth, lerp } from './core.js';
import { BRIDGE, riverZ, terrainY, KERB } from './layout.js';
import { fitText, canvasTex, FONT } from './text.js';
import { kitMaterials, hipRoof, gableRoof } from './kit.js';

const RW = BRIDGE.w / 2; // road half width
const WALK = 2.6; // walkway width
const OUT = RW + WALK; // outer edge of the walkway
export const BORDER_Z = riverZ(0); // the border runs down the middle of the river
export const CROSS_Z = [1e9, 1e9 + 1]; // both countries keep right: no lane swap
export function bridgeY(z) {
  if (z <= BRIDGE.z0 || z >= BRIDGE.z1) return 0;
  const up = smooth(BRIDGE.z0, BRIDGE.z0 + 16, z), down = 1 - smooth(BRIDGE.z1 - 16, BRIDGE.z1, z);
  const mid = (BRIDGE.z0 + BRIDGE.z1) / 2, crown = 0.6 * (1 - ((z - mid) / ((BRIDGE.z1 - BRIDGE.z0) / 2)) ** 2);
  return (BRIDGE.deck + crown) * Math.min(up, down);
}
/** is the point on the bridge deck (road or walkway)? */
export const onBridge = (x, z, pad = 0) => z > BRIDGE.z0 - 0.5 && z < BRIDGE.z1 + 0.5 && Math.abs(x - BRIDGE.x) < OUT - pad;
export const PIERS = [];
for (let z = BRIDGE.z0 + 12; z < BRIDGE.z1 - 8; z += 14) PIERS.push(z);

/** sweep a closed (x, y) section along z, lifting it by yOf(z); smooth along z, sharp at corners */
function sweepZ(sec, z0, z1, n, yOf, x0 = 0) {
  const pos = [], nor = [], uv = [], idx = [];
  const zs = Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n));
  const m = sec.length;
  let base = 0;
  for (let e = 0; e < m; e++) {
    const [ax, ay] = sec[e], [bx, by] = sec[(e + 1) % m];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-4) continue;
    for (let i = 0; i <= n; i++) {
      const z = zs[i], y = yOf(z);
      pos.push(x0 + ax, ay + y, z, x0 + bx, by + y, z);
      uv.push(z * 0.25, 0, z * 0.25, len * 0.25);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      // section is counter-clockwise in (x, y) looking down -z: faces point outwards
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    base += (n + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // end caps
  const tri = THREE.ShapeUtils.triangulateShape(sec.map(([x, y]) => new THREE.Vector2(x, y)), []);
  const caps = [];
  for (const [z, flip] of [[z0, true], [z1, false]]) {
    const y = yOf(z), cp = [], ci = [];
    for (const [x, yy] of sec) cp.push(x0 + x, yy + y, z);
    for (const [a, b, c] of tri) flip ? ci.push(a, c, b) : ci.push(a, b, c);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((cp.length / 3) * 2).fill(0), 2));
    cg.setIndex(ci);
    cg.computeVertexNormals();
    caps.push(cg);
  }
  return [g, ...caps];
}

export function flagTexture(kind) {
  const cv = document.createElement('canvas');
  cv.width = 384;
  cv.height = 256;
  const c = cv.getContext('2d');
  if (kind === 'mm') {
    ['#fecb00', '#34b233', '#ea2839'].forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(0, (i * 256) / 3, 384, 256 / 3 + 1);
    });
    // the white star, centred, touching the outer stripes
    c.fillStyle = '#ffffff';
    c.beginPath();
    const R = 118, r = R * 0.382, cx = 192, cy = 138;
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R;
      c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  } else if (kind === 'bud') {
    // the Buddhist flag: five vertical bands, then the five colours again as horizontal stripes
    const C = ['#2a5db0', '#f7c22b', '#d6332a', '#f4f1ea', '#f08a24'];
    C.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect((i * 320) / 5, 0, 320 / 5 + 1, 256);
    });
    C.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(320, (i * 256) / 5, 64, 256 / 5 + 1);
    });
  } else {
    // China: five yellow stars on red, the small ones turned towards the big one
    c.fillStyle = '#de2910';
    c.fillRect(0, 0, 384, 256);
    const star = (cx, cy, R, rot) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.382 : R;
        c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    };
    c.fillStyle = '#ffde00';
    const u = 384 / 30;
    star(5 * u, 5 * u, 3 * u, 0);
    for (const [sx, sy] of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(sx * u, sy * u, u, Math.atan2(5 - sy, 5 - sx) + Math.PI / 2);
  }
  return canvasTex(cv);
}
/** a cloth material that ripples along its length; phase from the instance position */
export function flagMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.uniforms.uWind = G.uWind;
    sh.vertexShader = 'uniform float uTime; uniform vec2 uWind;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float ph = 0.0;
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
        #endif
        float k = position.x / 3.0, w = 0.35 + length(uWind) * 1.2;
        float t = uTime * (3.5 + w * 2.0) + ph;
        transformed.z += (sin(position.x * 1.9 - t) * 0.16 + sin(position.x * 3.1 - t * 1.3 + position.y) * 0.05) * k * w;
        transformed.y -= k * k * 0.25 * (1.0 - min(w, 1.0));
      }`,
    ).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      {
        float ph = 0.0;
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
        #endif
        float w = 0.35 + length(uWind) * 1.2, t = uTime * (3.5 + w * 2.0) + ph;
        objectNormal = normalize(vec3(-cos(position.x * 1.9 - t) * 0.3 * w * position.x / 3.0, 0.0, 1.0));
      }`);
  };
  return patch(m, { snow: false, wet: false, glow: false });
}

function signTexture(lines, bg, fg, border) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, bg[0]);
  g.addColorStop(1, bg[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 384);
  c.strokeStyle = border;
  c.lineWidth = 12;
  c.strokeRect(14, 14, 996, 356);
  c.lineWidth = 3;
  c.strokeRect(30, 30, 964, 324);
  const hs = [128, 104, 92];
  let y = 40;
  lines.forEach((t, i) => {
    fitText(c, t, 60, y, 904, hs[i], { weight: 800, color: fg, shadow: 'rgba(0,0,0,0.35)' });
    y += hs[i] + 8;
  });
  return canvasTex(cv);
}

export function buildBridge(scene) {
  const B = new Builder();
  const r = rng(31);
  const lights = [];
  const I = new THREE.Matrix4();
  const N = 96;
  // ---- the deck girder, the road, walkways and parapets, all swept along the hump
  const deck = [[-OUT + 1.2, -1.7], [OUT - 1.2, -1.7], [OUT + 0.2, -0.45], [OUT + 0.2, 0.3], [RW, 0.3], [RW, 0], [-RW, 0], [-RW, 0.3], [-OUT - 0.2, 0.3], [-OUT - 0.2, -0.45]];
  for (const g of sweepZ(deck, BRIDGE.z0, BRIDGE.z1, N, bridgeY)) B.add('concrete', g, I, '#c9c3b6');
  for (const g of sweepZ([[-RW, 0], [RW, 0], [RW, 0.03], [-RW, 0.03]], BRIDGE.z0, BRIDGE.z1, N, bridgeY)) B.add('road', g, I, '#3b3c3e');
  for (const s of [-1, 1]) {
    const x0 = s * (RW + WALK / 2);
    for (const g of sweepZ([[-WALK / 2 + 0.05, 0.3], [WALK / 2 - 0.05, 0.3], [WALK / 2 - 0.05, 0.34], [-WALK / 2 + 0.05, 0.34]], BRIDGE.z0, BRIDGE.z1, N, bridgeY, x0)) B.add('paving', g, I, '#b48c78');
    // the kerb edge, painted
    for (const g of sweepZ([[-0.12, 0.0], [0.12, 0.0], [0.12, 0.34], [-0.12, 0.34]], BRIDGE.z0, BRIDGE.z1, N, bridgeY, s * (RW + 0.12))) B.add('paint', g, I, '#e9e4d8');
    // the parapet: a plinth, balusters and a moulded top rail
    const xo = s * (OUT - 0.05);
    for (const g of sweepZ([[-0.22, 0.3], [0.22, 0.3], [0.22, 0.62], [-0.22, 0.62]], BRIDGE.z0, BRIDGE.z1, N, bridgeY, xo)) B.add('concrete', g, I, '#e2ddd2');
    for (const g of sweepZ([[-0.26, 1.12], [0.26, 1.12], [0.2, 1.3], [-0.2, 1.3]], BRIDGE.z0, BRIDGE.z1, N, bridgeY, xo)) B.add('concrete', g, I, '#ece8de');
    const bal = new THREE.LatheGeometry([[0.0, 0], [0.11, 0], [0.11, 0.05], [0.07, 0.12], [0.13, 0.3], [0.07, 0.45], [0.08, 0.5], [0.0, 0.5]].map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), 8);
    for (let z = BRIDGE.z0 + 0.5; z < BRIDGE.z1 - 0.3; z += 0.62) B.add('concrete', bal, T(xo, bridgeY(z) + 0.62, z), '#ece8de');
    // markings: edge lines
    for (const g of sweepZ([[-0.08, 0.031], [0.08, 0.031], [0.08, 0.04], [-0.08, 0.04]], BRIDGE.z0 + 1, BRIDGE.z1 - 1, N, bridgeY, s * (RW - 0.45))) B.add('paint', g, I, '#eeeeea');
  }
  // centre line: double yellow on the Myanmar half, white dashes then the crossover on the Thai bank
  for (const dx of [-0.17, 0.17]) for (const g of sweepZ([[-0.07, 0.031], [0.07, 0.031], [0.07, 0.04], [-0.07, 0.04]], BRIDGE.z0 + 1, BRIDGE.z1 - 1, 80, bridgeY, dx)) B.add('paint', g, I, '#f2c230');
  // the crossover: two curved arrows painted on each side and diagonal hatching
  for (let z = CROSS_Z[0]; z < CROSS_Z[0]; z += 0.9) { // (no crossover on this bridge)
    const t = (z - CROSS_Z[0]) / (CROSS_Z[1] - CROSS_Z[0]);
    for (const s of [-1, 1]) B.add('paint', box(0.35, 0.012, 0.45), T(s * lerp(-RW * 0.5, RW * 0.5, t), bridgeY(z) + 0.032, z, s * -0.55), '#f2c230');
  }
  // the border line at mid-river
  const bz = BORDER_Z, by = bridgeY(bz);
  B.add('paint', box(BRIDGE.w, 0.012, 0.35), T(0, by + 0.032, bz), '#f4f4f0');
  for (const s of [-1, 1]) {
    B.add('paint', box(WALK - 0.1, 0.01, 0.3), T(s * (RW + WALK / 2), by + 0.345, bz), '#f4f4f0');
    // the border marker: a small stone pillar on the parapet
    B.add('stone', chamferBox(0.9, 1.6, 0.9, 0.08), T(s * (OUT - 0.05), by + 1.3, bz), '#d8d2c4');
    B.add('gold', box(0.6, 0.08, 0.92), T(s * (OUT - 0.05), by + 2.2, bz), '#d4a640');
  }
  // ---- piers with cutwaters, and the abutments
  for (const z of PIERS) {
    const top = bridgeY(z) - 1.7;
    for (const x of [-4.5, 4.5]) {
      const yb = terrainY(x, z) - 0.5;
      B.add('concrete', chamferBox(2.2, top - yb, 2.4, 0.25), T(x, yb, z), '#b9b2a4');
      // cutwaters pointing upstream (west) and downstream
      for (const s of [-1, 1]) B.add('concrete', cyl(1.2, 1.2, Math.min(top - yb, 6), 3).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0, 0), T(x + s * 1.1, yb, z, Math.PI / 2), '#aaa395');
    }
    // the pier cap
    B.add('concrete', chamferBox(14, 1.0, 2.8, 0.2), T(0, top - 0.9, z), '#c4bdb0');
    // a waterline stain
    for (const x of [-4.5, 4.5]) B.add('stone', box(2.3, 0.7, 2.5), T(x, -2.6, z), '#6f6a5e');
  }
  for (const z of [BRIDGE.z0 + 3, BRIDGE.z1 - 3]) B.add('concrete', chamferBox(OUT * 2 + 1, Math.max(0.5, bridgeY(z) - 1.4), 5, 0.2), T(0, -0.3, z), '#b5ae9f');
  // ---- lamps: a slim post on each parapet, two lanterns, a little flag below
  const flagSpots = { mm: [], th: [] };
  for (let z = BRIDGE.z0 + 8; z < BRIDGE.z1 - 4; z += 11) {
    for (const s of [-1, 1]) {
      const x = s * (OUT - 0.05), y = bridgeY(z) + 1.3;
      B.add('paintMetal', cyl(0.09, 0.13, 6.2, 8), T(x, y, z), '#2f3a36');
      B.add('paintMetal', box(0.08, 0.08, 1.6), T(x, y + 6.0, z, Math.PI / 2), '#2f3a36');
      for (const k of [-1, 1]) {
        B.add('paintMetal', cyl(0.16, 0.22, 0.12, 8), T(x + k * 0.75, y + 6.0, z), '#2f3a36');
        B.add('bulb', new THREE.SphereGeometry(0.26, 12, 8), T(x + k * 0.75, y + 5.72, z), '#fff1d0', { glow: -2 });
      }
      lights.push({ x: x - s * 1.6, z, r: 8, c: '#ffd8a0', k: 'lamp', i: 0.9 });
      (z < bz ? flagSpots.mm : flagSpots.th).push([x, y + 3.6, z, s]);
    }
  }
  // ---- the two gates
  const kit = kitMaterials();
  const gate = (z, kind) => {
    const y0 = Math.max(0, bridgeY(z));
    const px = OUT + 1.2;
    const white = '#f3efe6';
    for (const s of [-1, 1]) {
      B.add('concrete', chamferBox(2.0, 10.5, 2.0, 0.15), T(s * px, y0, z), white);
      B.add('gold', box(2.15, 0.3, 2.15), T(s * px, y0 + 1.2, z), '#d6a640');
      B.add('gold', box(2.15, 0.3, 2.15), T(s * px, y0 + 9.6, z), '#d6a640');
      B.add('concrete', chamferBox(2.6, 0.8, 2.6, 0.15), T(s * px, y0, z), '#d9d3c6');
    }
    B.add('concrete', chamferBox(px * 2 + 2.4, 1.0, 1.6, 0.15), T(0, y0 + 10.5, z), white);
    B.add('gold', box(px * 2 + 2.5, 0.22, 1.7), T(0, y0 + 11.45, z), '#d6a640');
    if (kind === 'mm') {
      // tiered pyatthat roofs: on each pillar and three tiers over the centre
      for (const s of [-1, 1]) {
        for (let t = 0; t < 4; t++) B.add('tile', hipRoof(3.2 - t * 0.6, 3.2 - t * 0.6, 0.9), T(s * px, y0 + 10.5 + 1.0 + t * 0.85, z), t % 2 ? '#b8322a' : '#9c2a22');
        B.add('gold', cyl(0.02, 0.22, 2.0, 8), T(s * px, y0 + 15.0, z), '#e4b54a');
      }
      for (let t = 0; t < 5; t++) B.add('tile', hipRoof(9 - t * 1.6, 3.6 - t * 0.45, 1.1), T(0, y0 + 11.6 + t * 1.05, z), t % 2 ? '#b8322a' : '#9c2a22');
      B.add('gold', cyl(0.02, 0.32, 3.0, 10), T(0, y0 + 17.0, z), '#e4b54a');
      B.add('gold', new THREE.SphereGeometry(0.28, 10, 8), T(0, y0 + 16.9, z), '#e4b54a');
    } else {
      // a Chinese gate: double eaves of yellow glazed tile with upswept corners, red beams
      B.add('concrete', box(px * 2 + 1.6, 0.9, 1.4), T(0, y0 + 9.4, z), '#b3261e');
      for (let t = 0; t < 2; t++) {
        const w = px * 2 + 4.2 - t * 4.6, d = 4.2 - t * 1.0;
        B.add('tile', hipRoof(w, d, 1.5 - t * 0.2), T(0, y0 + 11.6 + t * 2.0, z), '#d9a63a');
        for (const s of [-1, 1]) for (const q of [-1, 1]) B.add('gold', box(0.25, 0.9, 0.25), T((s * w) / 2, y0 + 11.7 + t * 2.0, z + (q * d) / 2, 0, 0, s * -0.7), '#e4b54a');
        if (!t) B.add('concrete', box(w - 3.4, 1.4, 1.2), T(0, y0 + 12.4, z), '#b3261e');
      }
      for (const s of [-1, 1]) B.add('tile', hipRoof(3.0, 3.0, 1.0), T(s * px, y0 + 10.5, z), '#d9a63a');
      B.add('gold', new THREE.SphereGeometry(0.45, 12, 10), T(0, y0 + 15.4, z), '#e4b54a');
    }
    return y0;
  };
  const lathePts = (p) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-4), b)), 12);
  const zMM = BRIDGE.z0 + 2.5, zTH = BRIDGE.z1 - 2.5;
  const yMM = gate(zMM, 'mm'), yTH = gate(zTH, 'th');
  // ---- flagpoles at both ends
  const poles = [];
  for (const [z, kind] of [[BRIDGE.z0 - 2, 'mm'], [BRIDGE.z1 + 3, 'th']]) {
    for (const s of [-1, 1]) {
      const x = s * (OUT + 4.5);
      B.add('metal', cyl(0.1, 0.16, 13, 10), T(x, 0, z), '#d5d7d8');
      B.add('gold', new THREE.SphereGeometry(0.22, 10, 8), T(x, 13.1, z), '#e4b54a');
      B.add('concrete', chamferBox(1.6, 0.6, 1.6, 0.1), T(x, 0, z), '#d9d3c6');
      poles.push([x, 12.6, z, kind, 2.2]);
    }
  }
  const mats = {
    concrete: std({ roughness: 0.82 }, { bump: 'plaster', bumpK: 0.7, wall: true }),
    road: std({ roughness: 0.9 }, { bump: 'asphalt', bumpK: 0.8, road: true }),
    paving: std({ roughness: 0.8 }, { bump: 'tile', bumpK: 0.7, road: true }),
    paint: std({ roughness: 0.6 }, { road: true }),
    stone: std({ roughness: 0.7 }, { bump: 'stone', bumpK: 0.8 }),
    gold: std({ roughness: 0.25, metalness: 1 }, { gold: true }),
    paintMetal: kit.paintMetal,
    metal: kit.metal,
    bulb: kit.bulb,
    tile: kit.tile,
  };
  const meshes = B.build(mats, scene);
  // ---- flags: instanced cloth, one mesh per country
  const flags = {};
  for (const kind of ['mm', 'th']) {
    const spots = [...flagSpots[kind].map(([x, y, z, s]) => [x, y, z, s, 1.1]), ...poles.filter((p) => p[3] === kind).map(([x, y, z]) => [x, y, z, 1, 2.6])];
    const g = new THREE.PlaneGeometry(3, 2, 16, 6);
    g.translate(1.5, -1, 0);
    const mesh = new THREE.InstancedMesh(g, flagMaterial(flagTexture(kind)), spots.length);
    const M = new THREE.Matrix4();
    spots.forEach(([x, y, z, s, k], i) => {
      // small flags hang outwards from the lamp posts; big ones fly downwind
      M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k > 2 ? Math.PI : s > 0 ? 0 : Math.PI, 0)), new THREE.Vector3(k / 2.2 * 0.9, k / 2.2 * 0.9, 1));
      mesh.setMatrixAt(i, M);
    });
    mesh.castShadow = true;
    mesh.name = 'flags-' + kind;
    scene.add(mesh);
    flags[kind] = mesh;
  }
  // ---- the gate signs (both faces) and a bilingual bridge plaque
  const signs = [];
  const mkSign = (tex, x, y, z, w, h, yaw) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0 }), { snow: false }));
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    scene.add(m);
    signs.push(m);
    return m;
  };
  const mmTex = signTexture(['MYANMAR', 'မူဆယ်', 'MUSE'], ['#7a1712', '#4e0d0a'], '#f7d98a', '#e4b54a');
  const thTex = signTexture(['中国', '瑞丽口岸', 'CHINA · RUILI'], ['#b01c1c', '#7a1010'], '#ffe08a', '#e4b54a');
  for (const s of [1, -1]) {
    mkSign(mmTex, 0, yMM + 8.0, zMM + s * 1.02, 13, 4.9, s > 0 ? 0 : Math.PI);
    mkSign(thTex, 0, yTH + 8.0, zTH + s * 1.02, 13, 4.9, s > 0 ? 0 : Math.PI);
  }
  // the board hanging below each gate's beam
  B.add('concrete', box(13.4, 5.2, 1.9), T(0, yMM + 5.5, zMM), '#5a1410');
  B.add('concrete', box(13.4, 5.2, 1.9), T(0, yTH + 5.5, zTH), '#6a0f0f');
  const extra = B.build(mats, scene);
  {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#2a2622';
    c.fillRect(0, 0, 1024, 256);
    fitText(c, 'MUSE – RUILI BORDER BRIDGE', 40, 24, 944, 80, { weight: 800, color: '#e8c770' });
    fitText(c, 'မူဆယ်–ရွှေလီ နယ်စပ်တံတား', 40, 110, 944, 64, { weight: 700, color: '#e8c770' });
    fitText(c, '木姐–瑞丽 边境大桥 · 瑞丽江', 40, 180, 944, 56, { weight: 700, color: '#e8c770' });
    const tex = canvasTex(cv);
    for (const [z, yaw] of [[BRIDGE.z0 + 6, Math.PI / 2], [BRIDGE.z1 - 6, Math.PI / 2]]) {
      const y = bridgeY(z) + 0.3;
      const m = mkSign(tex, OUT + 0.24, y + 0.15, z, 3.6, 0.9, yaw);
      m.rotation.y = Math.PI / 2;
    }
  }
  lights.push({ x: 0, z: zMM, r: 10, c: '#ffcf7a', k: 'sign', i: 0.6 }, { x: 0, z: zTH, r: 10, c: '#ffcf9a', k: 'sign', i: 0.6 });
  return {
    meshes: { ...meshes, ...extra },
    flags,
    signs,
    lights,
    gates: { mm: { x: 0, y: yMM, z: zMM }, th: { x: 0, y: yTH, z: zTH } },
    update() {
      for (const s of signs) s.material.emissiveIntensity = G.uSign.value * 0.55;
    },
  };
}
