// The ground: a smooth terrain with soil colours, the cut sides of the slab showing the soil
// layers, a walnut base with a brass plaque, the raised city blocks with their kerbs, and the
// tarmac roads with their markings.
import * as THREE from 'three';
import { Builder, std, chamferBox, box, T, rng, fbm2, noise2, smooth, clamp, lerp, deg } from './core.js';
import { HALF, terrainY, riverZ, RIVER, ROADS, BLOCKS, RB, KERB, hillRoad, PAGODA, STAIR, stairY, BRIDGE, THAI_Z, MARKET, CHANNEL } from './layout.js';
import { fitText, canvasTex, FONT } from './text.js';

const BASE = -34; // bottom of the soil
const C = (h) => new THREE.Color(h);

function groundColour(x, z, h, slope, out) {
  const n = fbm2(x * 0.05, z * 0.05, 3), n2 = noise2(x * 0.4, z * 0.4);
  const north = smooth(-100, -130, z);
  // packed earth in town, grass on the hills, red laterite where it is steep
  out.set('#8c7a5c').lerp(C('#7d8a4a'), 0.45 + n * 0.3);
  if (north > 0 || Math.abs(x) > 256 || z > 196) {
    const grass = C('#55703a').lerp(C('#71804a'), n).lerp(C('#41592e'), n2 * 0.45);
    out.lerp(grass, Math.max(north, smooth(256, 270, Math.abs(x)), smooth(240, 262, z) * 0.85));
  }
  // Bilu Island: paddy plots in several greens, divided by earth bunds
  if (x > CHANNEL.x + CHANNEL.bank && z > riverZ(x) + RIVER.bank + 1) {
    const cx = Math.floor(x / 16), cz = Math.floor(z / 9);
    const k = noise2(cx * 7.1, cz * 3.3);
    const plot = C('#6f9a3a').lerp(C('#b5b04a'), k * 0.8).lerp(C('#4f7a30'), smooth(0.6, 0.9, k));
    const bx = Math.abs((x / 16) - Math.round(x / 16)) * 16, bz = Math.abs((z / 9) - Math.round(z / 9)) * 9;
    const bund = Math.min(bx, bz) < 0.9;
    out.lerp(bund ? C('#7a6a4a') : plot, 0.85);
  }
  if (slope > 0.7) out.lerp(C('#6d6046').lerp(C('#6a6a58'), n2), smooth(0.7, 1.6, slope) * 0.55);
  // the river banks: sand, gravel, mud
  const d = Math.abs(z - riverZ(x));
  if (d < RIVER.bank + 3) {
    const bank = C('#a89676').lerp(C('#7c6e5a'), n2).lerp(C('#5d5448'), smooth(-1.5, -5, h));
    out.lerp(bank, smooth(RIVER.bank + 3, RIVER.bank - 4, d));
  }
  return out;
}

export function buildTerrain(scene) {
  const group = new THREE.Group();
  group.name = 'terrain';
  scene.add(group);
  // ---- the terrain surface
  const N = 300, S = 600 / N;
  const g = new THREE.PlaneGeometry(600, 600, N, N);
  g.rotateX(-Math.PI / 2);
  const P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  const H = new Float32Array((N + 1) * (N + 1));
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i);
    H[i] = terrainY(x, z);
    P.setY(i, H[i]);
  }
  for (let i = 0; i < P.count; i++) {
    const ix = i % (N + 1), iz = Math.floor(i / (N + 1));
    const hx = H[Math.min(N, ix + 1) + iz * (N + 1)] - H[Math.max(0, ix - 1) + iz * (N + 1)];
    const hz = H[ix + Math.min(N, iz + 1) * (N + 1)] - H[ix + Math.max(0, iz - 1) * (N + 1)];
    const slope = Math.hypot(hx, hz) / (2 * S);
    groundColour(P.getX(i), P.getZ(i), H[i], slope, c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, std({ roughness: 0.95 }, { bump: 'ground', bumpK: 1.4 }));
  ground.name = 'ground';
  ground.receiveShadow = true;
  ground.castShadow = true;
  group.add(ground);

  // ---- the cut sides of the slab: soil layers, laid in smooth wavy bands
  const side = [];
  const sideCol = [];
  const layer = (depth, x) => {
    const w = (noise2(x * 0.03, depth * 0.05) - 0.5) * 3;
    const d = depth + w;
    if (d < 1.6) return C('#4a3424');
    if (d < 7) return C('#8a4630').lerp(C('#9c5a3a'), noise2(x * 0.2, d));
    if (d < 15) return C('#b0814e').lerp(C('#a07448'), noise2(x * 0.15, d * 0.4));
    if (d < 22) return C('#7d6a56').lerp(C('#8e7b64'), noise2(x * 0.3, d));
    return C('#5d5a57').lerp(C('#6e6a64'), noise2(x * 0.25, d * 0.3));
  };
  const edges = [
    (t) => [-HALF + t * 600, HALF, 0, 1], // south face (+z)
    (t) => [HALF, HALF - t * 600, 1, 0], // east
    (t) => [HALF - t * 600, -HALF, 0, -1], // north
    (t) => [-HALF, -HALF + t * 600, -1, 0], // west
  ];
  for (const e of edges) {
    const cols = 300;
    for (let i = 0; i < cols; i++) {
      const [x0, z0] = e(i / cols), [x1, z1] = e((i + 1) / cols);
      const t0 = Math.max(terrainY(x0, z0), -8), t1 = Math.max(terrainY(x1, z1), -8);
      const rows = 26;
      for (let r = 0; r < rows; r++) {
        const fa = r / rows, fb = (r + 1) / rows;
        const ya0 = lerp(t0, BASE, fa), yb0 = lerp(t0, BASE, fb), ya1 = lerp(t1, BASE, fa), yb1 = lerp(t1, BASE, fb);
        side.push(x0, ya0, z0, x0, yb0, z0, x1, yb1, z1, x0, ya0, z0, x1, yb1, z1, x1, ya1, z1);
        const ca = layer(t0 - ya0, x0 + z0), cb = layer(t0 - yb0, x0 + z0), cc = layer(t1 - yb1, x1 + z1), cd = layer(t1 - ya1, x1 + z1);
        for (const q of [ca, cb, cc, ca, cc, cd]) sideCol.push(q.r, q.g, q.b);
      }
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(side, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sideCol, 3));
  sg.computeVertexNormals();
  // the faces were laid out clockwise for some edges: use both sides
  const sides = new THREE.Mesh(sg, std({ roughness: 0.97, side: THREE.DoubleSide }, { bump: 'stone', bumpK: 2.2, snow: false, wet: false, pool: false }));
  sides.name = 'soil';
  sides.receiveShadow = true;
  group.add(sides);

  // ---- the walnut base, a brass trim line and the plaque
  const B = new Builder();
  B.add('wood', chamferBox(612, 12, 612, 1.4), T(0, BASE - 12, 0), '#3b2417');
  B.add('wood', chamferBox(604, 2.2, 604, 0.4), T(0, BASE - 1.6, 0), '#2c1a10');
  B.add('brass', chamferBox(606, 0.7, 606, 0.2), T(0, BASE - 2.4, 0), '#c9a35c');
  B.add('brass', chamferBox(615, 0.8, 615, 0.25), T(0, BASE - 12.4, 0), '#b8914e');
  const mats = {
    wood: std({ roughness: 0.42, metalness: 0 }, { bump: 'wood', bumpK: 1.2, snow: false, wet: false, pool: false }),
    brass: std({ roughness: 0.28, metalness: 1 }, { snow: false, wet: false, pool: false }),
  };
  B.build(mats, group);
  // plaque on the south face, with real lettering
  {
    const cv = document.createElement('canvas');
    cv.width = 2048;
    cv.height = 384;
    const x = cv.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 384);
    gr.addColorStop(0, '#e7c983');
    gr.addColorStop(0.5, '#b8873f');
    gr.addColorStop(1, '#d9b46a');
    x.fillStyle = gr;
    x.fillRect(0, 0, 2048, 384);
    x.strokeStyle = '#6f4e1e';
    x.lineWidth = 10;
    x.strokeRect(18, 18, 2012, 348);
    x.lineWidth = 3;
    x.strokeRect(34, 34, 1980, 316);
    fitText(x, 'MINI MYANMAR — MAWLAMYINE', 80, 52, 1888, 120, { color: '#3d2a10', font: FONT.serif, weight: 700, shadow: 'rgba(255,240,200,0.5)' });
    fitText(x, 'မော်လမြိုင်မြို့ · 毛淡棉', 80, 178, 1888, 96, { color: '#4a3314', weight: 700, shadow: 'rgba(255,240,200,0.5)' });
    fitText(x, 'CAPITAL OF MON STATE · ON THE THANLWIN', 80, 282, 1888, 62, { color: '#5a3e18', font: FONT.serif, weight: 600 });
    const tex = canvasTex(cv);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(96, 18), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.85, roughness: 0.32 }));
    pm.position.set(0, BASE - 6, 306.05);
    pm.name = 'plaque';
    group.add(pm);
  }
  return { group, ground, BASE };
}

// ---------------------------------------------------------------- blocks, kerbs and roads
function blockShape(b, inset = 0) {
  const s = new THREE.Shape();
  const x0 = b.x0 + inset, x1 = b.x1 - inset, z0 = b.z0 + inset, z1 = b.z1 - inset, r = 3.2;
  // shape is drawn in x / -z (the shape plane is rotated onto the ground)
  const pts = [];
  const arcPts = (cx, cz, rr, a0, a1, n = 6) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
  };
  arcPts(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5);
  arcPts(x1 - r, z0 + r, r, -Math.PI / 2, 0);
  arcPts(x1 - r, z1 - r, r, 0, Math.PI / 2);
  arcPts(x0 + r, z1 - r, r, Math.PI / 2, Math.PI);
  let poly = pts;
  if (b.corner) {
    // the corner nearest the roundabout is replaced by an arc round it
    const { x: cx, z: cz } = b.corner, R = b.corner.r - inset;
    const ex = Math.abs(x0 - cx) < Math.abs(x1 - cx) ? x0 : x1, ez = Math.abs(z0 - cz) < Math.abs(z1 - cz) ? z0 : z1;
    const sx = ex === x0 ? 1 : -1, sz = ez === z0 ? 1 : -1; // directions into the block
    const zOnX = cz + sz * Math.sqrt(Math.max(0, R * R - (ex - cx) ** 2)); // where the circle meets the x edge
    const xOnZ = cx + sx * Math.sqrt(Math.max(0, R * R - (ez - cz) ** 2));
    const a0 = Math.atan2(zOnX - cz, ex - cx), a1 = Math.atan2(ez - cz, xOnZ - cx);
    let d = a1 - a0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const arc = [];
    for (let k = 0; k <= 16; k++) arc.push([cx + Math.cos(a0 + (d * k) / 16) * R, cz + Math.sin(a0 + (d * k) / 16) * R]);
    const ox = ex === x0 ? x1 : x0, oz = ez === z0 ? z1 : z0;
    // rectangle corners in order, starting after the cut corner: (ox, ez) -> (ox, oz) -> (ex, oz), then the arc
    poly = [[xOnZ, ez], [ox, ez], [ox, oz], [ex, oz], [ex, zOnX]];
    // keep the order the arc expects (from the x edge to the z edge)
    poly = [...poly, ...arc.slice(1, -1).reverse()];
    // make it counter-clockwise in (x, -z)
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      area += ax * -bz - bx * -az;
    }
    if (area < 0) poly.reverse();
  }
  poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  return { shape: s, poly };
}
const flatShape = (shape, h) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  return g;
};

export function buildStreets(scene) {
  const B = new Builder();
  const r = rng(77);
  // the raised blocks: paving, with a kerb stone edge
  for (const b of BLOCKS) {
    const { shape } = blockShape(b);
    B.add('paving', flatShape(shape, KERB), T(0, 0, 0), '#8e8a82');
    // kerb: a slightly higher ring 0.35 wide
    const outer = blockShape(b).shape, inner = blockShape(b, 0.38).shape;
    outer.holes.push(new THREE.Path(inner.getPoints(4).reverse()));
    B.add('kerb', flatShape(outer, KERB + 0.06), T(0, 0, 0), b.corner ? '#d8d2c6' : '#c9c3b6');
  }
  // the night-market street is paved with warm stones (it sits inside a block, slightly above)
  // the riverside promenade where the night market sets up: a raised strip of warm stone
  B.add('paving', box(MARKET.x1 - MARKET.x0 + 10, KERB + 0.04, 152 - 135.6), T((MARKET.x0 + MARKET.x1) / 2, 0, (152 + 135.6) / 2), '#9a8a74');
  B.add('kerb', box(MARKET.x1 - MARKET.x0 + 10.4, KERB + 0.1, 0.4), T((MARKET.x0 + MARKET.x1) / 2, 0, 152), '#c9c3b6');
  // the jetty forecourt
  B.add('paving', box(30, KERB + 0.04, 152 - 135.6), T(0, 0, (152 + 135.6) / 2), '#a49a88');

  // tarmac: each road slightly above the last so crossings never flicker
  const roadY = {};
  ROADS.forEach((rd, i) => (roadY[rd.id] = 0.03 + i * 0.006));
  for (const rd of ROADS) {
    if (rd.kind === 'bridge') continue;
    const [[ax, az], [bx, bz]] = rd.pts;
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    B.add('road', box(rd.w, 0.02, len + (rd.id === 'A' || rd.id === 'T' ? 0 : rd.w * 0)), T((ax + bx) / 2, roadY[rd.id] - 0.02, (az + bz) / 2, yaw), '#38393b');
  }
  // the roundabout carriageway
  {
    const ring = new THREE.RingGeometry(RB.island, RB.outer, 96, 1);
    ring.rotateX(-Math.PI / 2);
    B.add('road', ring, T(RB.x, 0.1, RB.z), '#353638');
  }
  // the hill road follows the ground, with a low stone wall on the downhill side
  const hp = hillRoad();
  {
    const curve = new THREE.CatmullRomCurve3(hp);
    const n = 260, W = 8;
    const pos = [], nor = [];
    const L = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n);
      const sx = -t.z, sz = t.x, k = 1 / Math.hypot(sx, sz);
      L.push([p, sx * k, sz * k]);
    }
    for (let i = 0; i < n; i++) {
      const [p0, nx0, nz0] = L[i], [p1, nx1, nz1] = L[i + 1];
      const a = [p0.x + nx0 * W / 2, p0.y + 0.08, p0.z + nz0 * W / 2], b2 = [p0.x - nx0 * W / 2, p0.y + 0.08, p0.z - nz0 * W / 2];
      const c2 = [p1.x - nx1 * W / 2, p1.y + 0.08, p1.z - nz1 * W / 2], d = [p1.x + nx1 * W / 2, p1.y + 0.08, p1.z + nz1 * W / 2];
      pos.push(...a, ...b2, ...c2, ...a, ...c2, ...d);
      // walls on both sides where the ground drops away
      for (const sgn of [1, -1]) {
        const q0 = [p0.x + nx0 * (W / 2 + 0.5) * sgn, p0.z + nz0 * (W / 2 + 0.5) * sgn], q1 = [p1.x + nx1 * (W / 2 + 0.5) * sgn, p1.z + nz1 * (W / 2 + 0.5) * sgn];
        const drop = p0.y - terrainY(q0[0] + nx0 * 3 * sgn, q0[1] + nz0 * 3 * sgn);
        if (drop > 1.2 && i % 2 === 0) {
          const len = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) * 2;
          B.add('stone', chamferBox(0.7, 1.0, len, 0.12), T(q0[0], p0.y - 0.1, q0[1], Math.atan2(q1[0] - q0[0], q1[1] - q0[1])), '#a39887');
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    // make sure the road faces up
    const nn = g.attributes.normal;
    if (nn.getY(0) < 0) {
      for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
    }
    B.add('road', g, new THREE.Matrix4(), '#3a3b3d');
  }
  // the pilgrim stair: stone steps up the south face of the hill, with naga balustrades
  {
    const n = 92, z0 = STAIR.z0, z1 = STAIR.z1;
    for (let i = 0; i < n; i++) {
      const za = lerp(z0, z1, i / n), zb = lerp(z0, z1, (i + 1) / n);
      const ya = stairY(za), yb = stairY(zb);
      B.add('stone', box(STAIR.w, yb - ya + 0.4, Math.abs(zb - za) + 0.05), T(STAIR.x, ya - 0.4, (za + zb) / 2 - (za - zb) / 2 * 0), i % 8 === 0 ? '#c9c0b0' : '#d6cfc2');
    }
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const z = lerp(z0 - 2, z1, i / 40);
        pts.push(new THREE.Vector3(STAIR.x + sx * (STAIR.w / 2 + 0.35), stairY(z) + 1.0, z));
      }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.42, 8);
      B.add('stone', tg, new THREE.Matrix4(), '#e7dfcf');
      // the serpent heads at the foot
      const hd = new THREE.SphereGeometry(0.9, 12, 8);
      B.add('gold', hd, T(STAIR.x + sx * (STAIR.w / 2 + 0.35), 1.6, z0 - 2.2, 0, 0, 0, 1, 1.4, 1.6), '#d8a640');
    }
  }
  // markings: dashed centre lines, edge lines and zebra crossings, kept off the crossings
  const crossings = (rd) => {
    const out = [];
    const axisX = rd.pts[0][1] === rd.pts[1][1]; // runs along x
    for (const o of ROADS) {
      if (o === rd) continue;
      const oAxisX = o.pts[0][1] === o.pts[1][1];
      if (oAxisX === axisX) continue;
      const c = axisX ? o.pts[0][0] : o.pts[0][1];
      const span = axisX ? [Math.min(o.pts[0][1], o.pts[1][1]), Math.max(o.pts[0][1], o.pts[1][1])] : [Math.min(o.pts[0][0], o.pts[1][0]), Math.max(o.pts[0][0], o.pts[1][0])];
      const me = axisX ? rd.pts[0][1] : rd.pts[0][0];
      if (me >= span[0] - 1 && me <= span[1] + 1) out.push([c, o.w / 2 + 1.5]);
    }
    if (rd.id === 'A' || rd.id === 'B' || rd.id === 'C') out.push([axisX ? RB.x : RB.z, RB.outer + 1]);
    return out;
  };
  for (const rd of ROADS) {
    if (rd.kind === 'bridge') continue;
    const [[ax, az], [bx, bz]] = rd.pts;
    const axisX = az === bz;
    const a0 = axisX ? Math.min(ax, bx) : Math.min(az, bz), a1 = axisX ? Math.max(ax, bx) : Math.max(az, bz);
    const fixed = axisX ? az : ax;
    const cs = crossings(rd);
    const y = roadY[rd.id] + 0.012;
    const free = (t, pad = 0) => cs.every(([c, w]) => Math.abs(t - c) > w + pad);
    const put = (t, off, len, wid, col) => {
      const x = axisX ? t : fixed + off, z = axisX ? fixed + off : t;
      B.add('paint', box(axisX ? len : wid, 0.01, axisX ? wid : len), T(x, y, z), col);
    };
    const yellow = rd.kind === 'avenue';
    // solid lines and dashes as runs between crossings
    const runs = [];
    let st = null;
    for (let t = a0 + 2; t <= a1 - 2; t += 0.5) {
      const ok = free(t) && t < a1 - 2.2;
      if (ok && st === null) st = t;
      if (!ok && st !== null) runs.push([st, t]), (st = null);
    }
    if (st !== null) runs.push([st, a1 - 2]);
    for (const [r0, r1] of runs) {
      const len = r1 - r0, mid = (r0 + r1) / 2;
      put(mid, rd.w / 2 - 0.55, len, 0.14, '#e4e2dc');
      put(mid, -rd.w / 2 + 0.55, len, 0.14, '#e4e2dc');
      if (yellow) {
        put(mid, -0.18, len, 0.14, '#d9b23a');
        put(mid, 0.18, len, 0.14, '#d9b23a');
      } else for (let t = r0 + 1; t < r1 - 3; t += 6) put(t + 1.5, 0, 3, 0.16, '#e9e7e0');
    }
    // zebra crossings just before each crossing
    for (const [c, w] of cs) {
      for (const sgn of [-1, 1]) {
        const t = c + sgn * (w + 1.6);
        if (t < a0 + 2 || t > a1 - 2) continue;
        for (let k = -rd.w / 2 + 1.2; k < rd.w / 2 - 1; k += 1.1) put(t, k + 0.3, 2.6, 0.55, '#f0eee8');
      }
    }
  }
  // the roundabout: dashed give-way lines at each entry and a white edge round the island
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    if (i % 2) continue;
    B.add('paint', box(0.16, 0.01, 0.9), T(RB.x + Math.cos(a) * (RB.island + 0.7), 0.112, RB.z + Math.sin(a) * (RB.island + 0.7), -a), '#e9e7e0');
  }
  const mats = {
    paving: std({ roughness: 0.86 }, { bump: 'stone', bumpK: 0.9, road: true }),
    kerb: std({ roughness: 0.8 }, { bump: 'stone', bumpK: 0.6 }),
    road: std({ roughness: 0.92 }, { bump: 'asphalt', bumpK: 0.8, road: true }),
    paint: std({ roughness: 0.6 }, { road: true }),
    stone: std({ roughness: 0.85 }, { bump: 'stone', bumpK: 1.1 }),
    gold: std({ roughness: 0.25, metalness: 1 }, { gold: true }),
  };
  const meshes = B.build(mats, scene);
  meshes.road && (meshes.road.castShadow = false);
  meshes.paint && (meshes.paint.castShadow = false);
  meshes.paving && (meshes.paving.castShadow = false);
  return { meshes, roadY };
}
