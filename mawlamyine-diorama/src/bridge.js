// The Thanlwin Bridge at Mawlamyine: a long road-and-rail bridge over the river mouth to
// Mottama. A level deck on ramps, steel truss spans standing on paired piers in the water, a
// road with walkways and a railway track along its south side, lamps and Myanmar flags, and a
// Burmese gate with tiered pyatthat roofs at each end. Built at x = 0 and moved into place.
// (An artistic miniature: the number of spans, the colours and the gates are simplified.)
import * as THREE from 'three';
import { G, Builder, std, patch, chamferBox, box, cyl, T, rng, clamp, smooth, lerp } from './core.js';
import { BRIDGE, riverZ, terrainY, KERB } from './layout.js';
import { fitText, canvasTex, FONT } from './text.js';
import { kitMaterials, hipRoof } from './kit.js';

const RW = BRIDGE.w / 2; // road half width
const WALK = 2.2; // walkway width
const OUT = RW + WALK; // outer edge of the walkway
export const RAIL_OFF = OUT + 2.6; // the track's centre, from the road's centre (south side)
const XL = -(OUT + 0.7), XR = RAIL_OFF + 3.0; // the two truss planes
const TRUSS_H = 8.6;
export const RAIL_X = BRIDGE.x + RAIL_OFF; // in the world
export const CROSS_Z = [1e9, 1e9]; // traffic keeps right all the way (no crossover here)
const RAMP = 22;
export function bridgeY(z) {
  if (z <= BRIDGE.z0 || z >= BRIDGE.z1) return 0;
  const up = smooth(BRIDGE.z0, BRIDGE.z0 + RAMP, z), down = 1 - smooth(BRIDGE.z1 - RAMP, BRIDGE.z1, z);
  return BRIDGE.deck * Math.min(up, down);
}
/** is the point on the bridge deck (road or walkway)? */
export const onBridge = (x, z, pad = 0) => z > BRIDGE.z0 - 0.5 && z < BRIDGE.z1 + 0.5 && Math.abs(x - BRIDGE.x) < OUT - pad;
// spans: piers in the water, every 22 units between the ramps
export const PIERS = [];
for (let z = BRIDGE.z0 + RAMP + 4; z < BRIDGE.z1 - RAMP; z += 22) PIERS.push(z);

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
    // Mon State: red with a blue canton and a golden hintha
    c.fillStyle = '#c8202a';
    c.fillRect(0, 0, 384, 256);
    c.fillStyle = '#1f3f9a';
    c.fillRect(0, 0, 176, 128);
    c.fillStyle = '#f2c230';
    c.beginPath();
    c.ellipse(92, 72, 34, 20, -0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(116, 60);
    c.quadraticCurveTo(140, 30, 128, 18);
    c.lineWidth = 8;
    c.strokeStyle = '#f2c230';
    c.stroke();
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
  const N = 120;
  const Z0 = BRIDGE.z0, Z1 = BRIDGE.z1;
  // ---- the deck: one slab under road, walkways and track, then the surfaces
  const deck = [[XL - 0.3, -1.6], [XR + 0.3, -1.6], [XR + 0.5, -0.4], [XR + 0.5, 0.3], [OUT, 0.3], [OUT, 0.3], [RW, 0.3], [RW, 0], [-RW, 0], [-RW, 0.3], [XL - 0.5, 0.3], [XL - 0.5, -0.4]];
  for (const g of sweepZ(deck, Z0, Z1, N, bridgeY)) B.add('concrete', g, I, '#c3bdb0');
  for (const g of sweepZ([[-RW, 0], [RW, 0], [RW, 0.03], [-RW, 0.03]], Z0, Z1, N, bridgeY)) B.add('road', g, I, '#3b3c3e');
  for (const s of [-1, 1]) {
    const x0 = s * (RW + WALK / 2);
    for (const g of sweepZ([[-WALK / 2 + 0.05, 0.3], [WALK / 2 - 0.05, 0.3], [WALK / 2 - 0.05, 0.34], [-WALK / 2 + 0.05, 0.34]], Z0, Z1, N, bridgeY, x0)) B.add('paving', g, I, '#a99c8c');
    for (const g of sweepZ([[-0.12, 0.0], [0.12, 0.0], [0.12, 0.34], [-0.12, 0.34]], Z0, Z1, N, bridgeY, s * (RW + 0.12))) B.add('paint', g, I, '#e9e4d8');
    for (const g of sweepZ([[-0.08, 0.031], [0.08, 0.031], [0.08, 0.04], [-0.08, 0.04]], Z0 + 1, Z1 - 1, N, bridgeY, s * (RW - 0.45))) B.add('paint', g, I, '#eeeeea');
  }
  // a steel railing between the walkways and the trusses / the track
  for (const xo of [-(OUT - 0.05), OUT - 0.05]) {
    for (const g of sweepZ([[-0.08, 1.15], [0.08, 1.15], [0.08, 1.3], [-0.08, 1.3]], Z0, Z1, N, bridgeY, xo)) B.add('steel', g, I, '#b9c0c2');
    for (const g of sweepZ([[-0.06, 0.65], [0.06, 0.65], [0.06, 0.75], [-0.06, 0.75]], Z0, Z1, N, bridgeY, xo)) B.add('steel', g, I, '#b9c0c2');
    for (let z = Z0 + 0.8; z < Z1 - 0.5; z += 2.2) B.add('steel', box(0.1, 1.0, 0.1), T(xo, bridgeY(z) + 0.3, z), '#b9c0c2');
  }
  // centre line: double yellow all the way
  for (const dx of [-0.17, 0.17]) for (const g of sweepZ([[-0.07, 0.031], [0.07, 0.031], [0.07, 0.04], [-0.07, 0.04]], Z0 + 1, Z1 - 1, 100, bridgeY, dx)) B.add('paint', g, I, '#f2c230');
  // ---- the railway: ballast, sleepers and two rails, on the deck and on across both banks
  const railY = (z) => bridgeY(z) + 0.3;
  for (const g of sweepZ([[-1.9, 0], [1.9, 0], [1.6, 0.25], [-1.6, 0.25]], Z0, Z1, N, railY, RAIL_OFF)) B.add('ballast', g, I, '#7d776c');
  const sleeper = box(3.0, 0.16, 0.42);
  for (let z = Z0 + 0.4; z < Z1; z += 1.1) B.add('wood', sleeper, T(RAIL_OFF, railY(z) + 0.24, z), '#5a4634');
  for (const k of [-0.72, 0.72]) for (const g of sweepZ([[-0.07, 0.4], [0.07, 0.4], [0.07, 0.56], [-0.07, 0.56]], Z0, Z1, N, railY, RAIL_OFF + k)) B.add('steel', g, I, '#8c8f90');
  // ---- the steel trusses: one Warren truss per span on each side, portals and top bracing
  const spans = [Z0 + RAMP, ...PIERS, Z1 - RAMP];
  const member = (ax, ay, az, bx, by, bz, t = 0.36) => {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    const g = box(t, t, len);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(bx, by, bz), new THREE.Vector3(ax, ay, az), new THREE.Vector3(0, 1, 0));
    m.setPosition((ax + bx) / 2, (ay + by) / 2 - t / 2, (az + bz) / 2);
    B.add('truss', g, m, '#8f9a9c');
  };
  for (let i = 0; i < spans.length - 1; i++) {
    const za = spans[i] + 0.6, zb = spans[i + 1] - 0.6;
    const n = Math.max(3, Math.round((zb - za) / 4.4));
    const y0 = BRIDGE.deck + 0.3;
    for (const x of [XL, XR]) {
      member(x, y0, za, x, y0, zb, 0.5); // bottom chord
      member(x, y0 + TRUSS_H, za + (zb - za) / n, x, y0 + TRUSS_H, zb - (zb - za) / n, 0.55); // top chord
      member(x, y0, za, x, y0 + TRUSS_H, za + (zb - za) / n, 0.5); // end posts, sloping
      member(x, y0, zb, x, y0 + TRUSS_H, zb - (zb - za) / n, 0.5);
      for (let k = 1; k < n; k++) {
        const z = za + ((zb - za) * k) / n;
        member(x, y0, z, x, y0 + TRUSS_H, z, 0.26); // verticals
        if (k < n - 1) member(x, y0 + (k % 2 ? TRUSS_H : 0), z, x, y0 + (k % 2 ? 0 : TRUSS_H), z + (zb - za) / n, 0.3); // diagonals
      }
    }
    // top bracing across, and a portal beam at each end of the span
    for (let k = 1; k < n; k++) {
      const z = za + ((zb - za) * k) / n;
      member(XL, y0 + TRUSS_H, z, XR, y0 + TRUSS_H, z, 0.24);
      if (k < n - 1) member(XL, y0 + TRUSS_H, z, XR, y0 + TRUSS_H, z + (zb - za) / n, 0.16);
    }
  }
  // ---- piers: paired round columns with a cap and cutwaters, standing in the water
  for (const z of PIERS) {
    const top = BRIDGE.deck - 1.6;
    for (const x of [-4.2, 4.2, RAIL_OFF + 0.5]) {
      const yb = terrainY(BRIDGE.x + x, z) - 0.5;
      B.add('concrete', cyl(1.05, 1.2, top - yb, 16), T(x, yb, z), '#b9b2a4');
      B.add('stone', cyl(1.25, 1.25, 0.8, 16), T(x, -3.0, z), '#6f6a5e'); // a waterline stain
    }
    B.add('concrete', chamferBox(XR - XL + 1.5, 1.1, 2.6, 0.2), T((XL + XR) / 2, top - 1.0, z), '#c4bdb0');
    // a pile cap at the bed, shaped to part the current
    const yb = terrainY(BRIDGE.x, z);
    B.add('concrete', chamferBox(XR - XL + 3, 1.6, 4.2, 0.6), T((XL + XR) / 2, yb - 0.4, z), '#9c9588');
  }
  // the ramps rest on solid abutments with stone facing
  for (const [za, zb] of [[Z0, Z0 + RAMP], [Z1 - RAMP, Z1]]) {
    for (let z = za; z < zb; z += 2) {
      const h = bridgeY(z + 1) - 1.4;
      if (h > 0.2) B.add('stone', box(XR - XL + 1.2, h, 2.05), T((XL + XR) / 2, Math.min(0, terrainY(BRIDGE.x, z)) - 0.3, z + 1), '#a89f90');
    }
  }
  // ---- lamps along the walkways, little flags below them
  const flagSpots = { mm: [] };
  for (let z = Z0 + 8; z < Z1 - 4; z += 12) {
    for (const s of [-1, 1]) {
      const x = s * (OUT - 0.05), y = bridgeY(z) + 0.3;
      B.add('paintMetal', cyl(0.09, 0.13, 6.6, 8), T(x, y, z), '#3a4446');
      B.add('paintMetal', box(0.08, 0.08, 1.4), T(x, y + 6.5, z, Math.PI / 2), '#3a4446');
      B.add('bulb', new THREE.SphereGeometry(0.28, 12, 8), T(x - s * 0.7, y + 6.25, z), '#fff1d0', { glow: -2 });
      lights.push({ x: BRIDGE.x + x - s * 1.6, z, r: 8, c: '#ffd8a0', k: 'lamp', i: 0.9 });
      if ((Math.round((z - Z0) / 12) % 2) === 0) flagSpots.mm.push([x, y + 4.0, z, s]);
    }
  }
  // ---- the two gates: Burmese pyatthat roofs over road and track
  const kit = kitMaterials();
  const gate = (z) => {
    const y0 = Math.max(0, bridgeY(z));
    const xl = -(OUT + 1.2), xr = XR + 1.4, mid = (xl + xr) / 2, span = xr - xl;
    const white = '#f3efe6';
    for (const px of [xl, xr]) {
      B.add('concrete', chamferBox(2.0, 11, 2.0, 0.15), T(px, y0, z), white);
      B.add('gold', box(2.15, 0.3, 2.15), T(px, y0 + 1.2, z), '#d6a640');
      B.add('gold', box(2.15, 0.3, 2.15), T(px, y0 + 10.1, z), '#d6a640');
      B.add('concrete', chamferBox(2.6, 0.8, 2.6, 0.15), T(px, y0, z), '#d9d3c6');
      for (let t = 0; t < 4; t++) B.add('tile', hipRoof(3.2 - t * 0.6, 3.2 - t * 0.6, 0.9), T(px, y0 + 11 + 1.0 + t * 0.85, z), t % 2 ? '#b8322a' : '#9c2a22');
      B.add('gold', cyl(0.02, 0.22, 2.0, 8), T(px, y0 + 15.5, z), '#e4b54a');
    }
    B.add('concrete', chamferBox(span + 2.4, 1.0, 1.6, 0.15), T(mid, y0 + 11, z), white);
    B.add('gold', box(span + 2.5, 0.22, 1.7), T(mid, y0 + 11.95, z), '#d6a640');
    for (let t = 0; t < 5; t++) B.add('tile', hipRoof(12 - t * 2.1, 3.6 - t * 0.45, 1.1), T(mid, y0 + 12.1 + t * 1.05, z), t % 2 ? '#b8322a' : '#9c2a22');
    B.add('gold', cyl(0.02, 0.32, 3.0, 10), T(mid, y0 + 17.5, z), '#e4b54a');
    B.add('gold', new THREE.SphereGeometry(0.28, 10, 8), T(mid, y0 + 17.4, z), '#e4b54a');
    // the board hanging below the beam
    B.add('concrete', box(13.4, 5.2, 1.9), T(mid - 2.5, y0 + 6.0, z), '#5a1410');
    return { y: y0, mid };
  };
  const zA = Z0 + 2.5, zB = Z1 - 2.5;
  const gA = gate(zA), gB = gate(zB);
  // ---- flagpoles at both ends
  const poles = [];
  for (const z of [Z0 - 3, Z1 + 3]) {
    for (const x of [XL - 4, XR + 4]) {
      B.add('metal', cyl(0.1, 0.16, 13, 10), T(x, 0, z), '#d5d7d8');
      B.add('gold', new THREE.SphereGeometry(0.22, 10, 8), T(x, 13.1, z), '#e4b54a');
      B.add('concrete', chamferBox(1.6, 0.6, 1.6, 0.1), T(x, 0, z), '#d9d3c6');
      poles.push([x, 12.6, z, x < 0 ? 'mm' : 'mon']);
    }
  }
  const mats = {
    concrete: std({ roughness: 0.82 }, { bump: 'plaster', bumpK: 0.7, wall: true }),
    road: std({ roughness: 0.9 }, { bump: 'asphalt', bumpK: 0.8, road: true }),
    paving: std({ roughness: 0.8 }, { bump: 'tile', bumpK: 0.7, road: true }),
    paint: std({ roughness: 0.6 }, { road: true }),
    stone: std({ roughness: 0.7 }, { bump: 'stone', bumpK: 0.8 }),
    ballast: std({ roughness: 0.95 }, { bump: 'stone', bumpK: 2.0, road: true }),
    steel: std({ roughness: 0.4, metalness: 0.8 }, {}),
    truss: std({ roughness: 0.5, metalness: 0.6 }, { bump: 'plaster', bumpK: 0.2 }),
    gold: std({ roughness: 0.25, metalness: 1 }, { gold: true }),
    wood: kit.wood,
    paintMetal: kit.paintMetal,
    metal: kit.metal,
    bulb: kit.bulb,
    tile: kit.tile,
  };
  const all = [];
  const meshes = B.build(mats, scene);
  all.push(...Object.values(meshes));
  // ---- flags: instanced cloth, Myanmar on the lamps and the north poles, Mon State on the south poles
  const flags = {};
  for (const kind of ['mm', 'mon']) {
    const spots = [...(flagSpots[kind] || []).map(([x, y, z, s]) => [x, y, z, s, 1.1]), ...poles.filter((p) => p[3] === kind).map(([x, y, z]) => [x, y, z, 1, 2.6])];
    if (!spots.length) continue;
    const g = new THREE.PlaneGeometry(3, 2, 16, 6);
    g.translate(1.5, -1, 0);
    const mesh = new THREE.InstancedMesh(g, flagMaterial(flagTexture(kind)), spots.length);
    const M = new THREE.Matrix4();
    spots.forEach(([x, y, z, s, k], i) => {
      M.compose(new THREE.Vector3(BRIDGE.x + x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k > 2 ? Math.PI : s > 0 ? 0 : Math.PI, 0)), new THREE.Vector3(k / 2.2 * 0.9, k / 2.2 * 0.9, 1));
      mesh.setMatrixAt(i, M);
    });
    mesh.castShadow = true;
    mesh.name = 'flags-' + kind;
    scene.add(mesh);
    flags[kind] = mesh;
  }
  // ---- the gate signs (both faces) and the bridge plaque
  const signs = [];
  const mkSign = (tex, x, y, z, w, h, yaw) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0 }), { snow: false }));
    m.position.set(BRIDGE.x + x, y, z);
    m.rotation.y = yaw;
    scene.add(m);
    signs.push(m);
    return m;
  };
  const texA = signTexture(['သံလွင်တံတား', 'THANLWIN BRIDGE', 'MAWLAMYINE – MOTTAMA'], ['#7a1712', '#4e0d0a'], '#f7d98a', '#e4b54a');
  const texB = signTexture(['မော်လမြိုင်မြို့', 'MAWLAMYINE', '毛淡棉 · 萨尔温江大桥'], ['#7a1712', '#4e0d0a'], '#f7d98a', '#e4b54a');
  // seen from the town: the bridge's name; seen from Mottama: the city ahead
  mkSign(texA, gA.mid - 2.5, gA.y + 6.0, zA - 0.98, 13, 4.9, Math.PI);
  mkSign(texA, gA.mid - 2.5, gA.y + 6.0, zA + 0.98, 13, 4.9, 0);
  mkSign(texB, gB.mid - 2.5, gB.y + 6.0, zB + 0.98, 13, 4.9, 0);
  mkSign(texA, gB.mid - 2.5, gB.y + 6.0, zB - 0.98, 13, 4.9, Math.PI);
  {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#2a2622';
    c.fillRect(0, 0, 1024, 256);
    fitText(c, 'THANLWIN BRIDGE · ROAD AND RAIL', 40, 24, 944, 80, { weight: 800, color: '#e8c770' });
    fitText(c, 'သံလွင်တံတား (မော်လမြိုင်)', 40, 110, 944, 64, { weight: 700, color: '#e8c770' });
    fitText(c, '萨尔温江大桥 · 公路铁路两用', 40, 180, 944, 56, { weight: 700, color: '#e8c770' });
    const tex = canvasTex(cv);
    for (const z of [Z0 + 6, Z1 - 6]) {
      const m = mkSign(tex, -(OUT + 0.24), bridgeY(z) + 0.45, z, 3.6, 0.9, -Math.PI / 2);
      m.rotation.y = -Math.PI / 2;
    }
  }
  const extra = B.build(mats, scene);
  all.push(...Object.values(extra));
  // everything was built round x = 0: move it onto the bridge's line
  for (const m of all) m.position.x += BRIDGE.x;
  lights.push({ x: BRIDGE.x + gA.mid, z: zA, r: 10, c: '#ffcf7a', k: 'sign', i: 0.6 }, { x: BRIDGE.x + gB.mid, z: zB, r: 10, c: '#ffcf7a', k: 'sign', i: 0.6 });
  return {
    meshes: { ...meshes, ...extra },
    flags,
    signs,
    lights,
    gates: { mm: { x: BRIDGE.x, y: gA.y, z: zA }, th: { x: BRIDGE.x, y: gB.y, z: zB } },
    update() {
      for (const s of signs) s.material.emissiveIntensity = G.uSign.value * 0.55;
    },
  };
}
