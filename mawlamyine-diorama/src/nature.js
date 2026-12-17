// Trees and the mountain landscape: broadleaf trees with lumpy natural crowns, banyans with
// aerial roots, hill pines, coconut palms with curved trunks and drooping fronds, bamboo
// clumps, banana plants, rubber trees in rows, shrubs, a hill stream with a waterfall
// and a pond. Everything is instanced and sways in the wind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, std, patch, rng, clamp, lerp, noise2, fbm2, cyl, T, smooth } from './core.js';
import { terrainY, onRoad, occAt, occupy, inBlock, BLOCKS, ROADS, KERB, RB, PAGODA, STAIR, riverZ, RIVER, THAI_Z, HALF, MARKET, BRIDGE, CHANNEL, UZINA, ISLAND } from './layout.js';
import { canvasTex } from './text.js';

const r = rng(404);
const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace);
/** sway weight grows with height: stored in aSway */
function withSway(g, k = 1, base = 0) {
  const P = g.attributes.position, a = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) a[i] = Math.max(0, P.getY(i) - base) * k;
  g.setAttribute('aSway', new THREE.BufferAttribute(a, 1));
  return g;
}
function colorize(g, c, jitter = 0, seed = 1) {
  const P = g.attributes.position, a = new Float32Array(P.count * 3), col = new THREE.Color(c);
  for (let i = 0; i < P.count; i++) {
    const k = 1 + (noise2(P.getX(i) * 0.9 + seed, P.getZ(i) * 0.9 + P.getY(i) * 0.7) - 0.5) * jitter;
    // a little darker underneath, lighter on top
    const up = clamp(0.82 + P.getY(i) * 0.03, 0.75, 1.1);
    a[i * 3] = col.r * k * up;
    a[i * 3 + 1] = col.g * k * up;
    a[i * 3 + 2] = col.b * k * up;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const strip = (g) => {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g.index ? g.toNonIndexed() : g;
};
/** a lumpy blob: an icosphere pushed in and out by noise, like a clump of foliage */
function blob(rad, seed, detail = 2, lump = 0.35) {
  const g = new THREE.IcosahedronGeometry(rad, detail);
  const P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const n = v.clone().normalize();
    const k = 1 + (fbm2(n.x * 2.2 + seed, n.y * 2.2 + n.z * 1.7 + seed * 0.3, 3) - 0.5) * lump * 2 + (noise2(n.x * 7 + seed, n.z * 7 + n.y * 3) - 0.5) * lump * 0.5;
    v.multiplyScalar(k);
    v.y *= 0.82;
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** broadleaf crown from several blobs around the branch ends */
function crown(seed, h = 6, w = 4.2, n = 7) {
  const rr = rng(seed), parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rr() * 0.8, d = i === 0 ? 0 : w * rr.range(0.35, 0.62);
    const s = (i === 0 ? 1.25 : rr.range(0.75, 1.05)) * w * 0.5;
    const b = blob(s, seed + i * 3.7, 2, 0.32);
    b.translate(Math.cos(a) * d, h + (i === 0 ? w * 0.25 : rr.range(-0.4, 0.5) * w * 0.4), Math.sin(a) * d);
    parts.push(strip(b));
  }
  return mergeGeometries(parts);
}
function trunk(seed, h, rad, branches = 3, lean = 0.1) {
  const rr = rng(seed), parts = [];
  const main = new THREE.CylinderGeometry(rad * 0.55, rad, h, 7, 3);
  main.translate(0, h / 2, 0);
  const P = main.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) / h;
    P.setX(i, P.getX(i) + Math.sin(y * 3 + seed) * lean * h * 0.15);
  }
  // root flare
  const flare = new THREE.CylinderGeometry(rad, rad * 1.7, rad * 1.2, 7);
  flare.translate(0, rad * 0.6, 0);
  parts.push(strip(main), strip(flare));
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + rr() * 1.2;
    const len = h * rr.range(0.35, 0.55);
    const b = new THREE.CylinderGeometry(rad * 0.22, rad * 0.4, len, 5);
    b.translate(0, len / 2, 0);
    b.rotateZ(rr.range(0.6, 1.0));
    b.rotateY(a);
    b.translate(0, h * rr.range(0.6, 0.85), 0);
    parts.push(strip(b));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
function pineCrown(seed, h) {
  const rr = rng(seed), parts = [];
  const layers = 6;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const rad = (1 - t) * 2.2 + 0.3;
    const c = new THREE.ConeGeometry(rad, h * 0.28, 9, 2);
    const P = c.attributes.position;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), z = P.getZ(k), y = P.getY(k);
      const n = 1 + (noise2(x * 1.7 + seed + i, z * 1.7) - 0.5) * 0.55;
      P.setXYZ(k, x * n, y + (noise2(x + i, z + seed) - 0.5) * 0.3, z * n);
    }
    c.computeVertexNormals();
    c.translate(rr.range(-0.1, 0.1), h * 0.3 + t * h * 0.62, rr.range(-0.1, 0.1));
    parts.push(strip(c));
  }
  return mergeGeometries(parts);
}
function frondTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 512, 128);
  // the rib, then pairs of narrow leaflets sweeping back
  c.strokeStyle = '#6b7a2e';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 64);
  c.lineTo(512, 64);
  c.stroke();
  for (let i = 8; i < 500; i += 9) {
    const t = i / 512, len = 54 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 6;
    for (const s of [-1, 1]) {
      c.strokeStyle = `hsl(${78 + Math.random() * 14}, ${42 + Math.random() * 10}%, ${26 + Math.random() * 10}%)`;
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(i, 64);
      c.quadraticCurveTo(i + 10, 64 + s * len * 0.6, i + 18, 64 + s * len);
      c.stroke();
    }
  }
  return canvasTex(cv);
}
function bananaTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#4f8a2a';
  c.beginPath();
  c.moveTo(0, 64);
  c.bezierCurveTo(60, 4, 200, 6, 256, 60);
  c.bezierCurveTo(200, 122, 60, 124, 0, 64);
  c.fill();
  c.strokeStyle = '#a9c46a';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 64);
  c.lineTo(250, 62);
  c.stroke();
  c.strokeStyle = 'rgba(40,70,20,0.5)';
  c.lineWidth = 1;
  for (let x = 10; x < 240; x += 7) {
    c.beginPath();
    c.moveTo(x, 64);
    c.lineTo(x + 14, 12 + Math.abs(x - 128) * 0.25);
    c.moveTo(x, 64);
    c.lineTo(x + 14, 116 - Math.abs(x - 128) * 0.25);
    c.stroke();
  }
  // torn edges
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) {
    const x = 30 + Math.random() * 200, s = Math.random() < 0.5 ? 1 : -1;
    c.fillRect(x, s > 0 ? 0 : 76, 2, 52);
  }
  return canvasTex(cv);
}
/** a frond: a bent strip from the crown outwards, drooping at the tip */
function frond(len, droop, a, tilt) {
  const g = new THREE.PlaneGeometry(len, len * 0.32, 10, 1);
  g.translate(len / 2, 0, 0);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), t = x / len;
    const yv = P.getY(i);
    // lay it flat, fold slightly along the rib (V shape), droop towards the tip
    P.setXYZ(i, x, Math.sin(tilt) * x * (1 - t * 0.5) - droop * t * t + Math.abs(yv) * 0.3, yv);
  }
  g.rotateY(a);
  g.computeVertexNormals();
  return g;
}
function palmTrunk(h, bend, seed) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector3(Math.sin(t * 1.4) * bend * h * 0.18, t * h, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 16, 0.24, 8);
  // rings: modulate radius
  const P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const t = v.y / h, c = curve.getPoint(clamp(t, 0, 1));
    const k = (1.25 - t * 0.45) * (1 + Math.sin(v.y * 9) * 0.06);
    v.sub(c).multiplyScalar(k).add(c);
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return { g, top: curve.getPoint(1) };
}

export function buildNature(scene, { avoid = [] } = {}) {
  const groups = [];
  const mats = {
    leaf: std({ roughness: 0.85 }, { sway: 0.035, bump: 'ground', bumpK: 2.2 }),
    bark: std({ roughness: 0.95 }, { bump: 'wood', bumpK: 1.5, sway: 0.012 }),
    frond: patch(new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, vertexColors: true }), { sway: 0.06 }),
    banana: patch(new THREE.MeshStandardMaterial({ map: bananaTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, vertexColors: true }), { sway: 0.08 }),
    bamboo: std({ roughness: 0.6 }, { sway: 0.03 }),
    tea: std({ roughness: 0.9 }, { bump: 'ground', bumpK: 2.5, sway: 0.02 }),
  };
  /** one instanced mesh per variant geometry */
  const sets = {};
  function kind(name, mat, geo, castShadow = true) {
    sets[name] = { mat, geo, list: [], castShadow };
  }
  // ---- geometry variants
  const leafCols = ['#3f6a2a', '#4d7a30', '#365e26', '#5a8236', '#44702c', '#2f5422'];
  for (let v = 0; v < 4; v++) {
    const h = 5 + v * 0.7, w = 4.4 + (v % 2) * 1.2;
    kind('tree' + v + 'c', mats.leaf, withSway(colorize(crown(100 + v * 17, h, w, 6 + v), '#ffffff', 0.5, v), 0.25, 2));
    kind('tree' + v + 't', mats.bark, withSway(colorize(trunk(30 + v, h + 0.5, 0.35 + v * 0.04, 3 + (v % 2)), '#5a4634', 0.3, v), 0.05));
  }
  // banyan: a wide crown, thick trunk and hanging roots
  {
    const c = crown(901, 8.5, 11, 10);
    kind('banyanC', mats.leaf, withSway(colorize(c, '#ffffff', 0.5, 9), 0.15, 4));
    const parts = [strip(trunk(902, 9, 1.4, 6, 0.05))];
    const rr = rng(903);
    for (let i = 0; i < 26; i++) {
      const a = rr() * Math.PI * 2, d = rr.range(2, 9), hh = rr.range(5, 9);
      const root = new THREE.CylinderGeometry(0.05, 0.09, hh, 4);
      root.translate(Math.cos(a) * d, hh / 2, Math.sin(a) * d);
      parts.push(strip(root));
    }
    const g = mergeGeometries(parts);
    g.computeVertexNormals();
    kind('banyanT', mats.bark, withSway(colorize(g, '#6a5a48', 0.3), 0.02));
  }
  for (let v = 0; v < 2; v++) {
    kind('pine' + v + 'c', mats.leaf, withSway(colorize(pineCrown(500 + v, 11 + v * 2), '#ffffff', 0.4, v + 3), 0.12, 3));
    const t = new THREE.CylinderGeometry(0.12, 0.3, 11 + v * 2, 6);
    t.translate(0, (11 + v * 2) / 2, 0);
    kind('pine' + v + 't', mats.bark, withSway(colorize(t, '#4a3a2c', 0.2), 0.02));
  }
  // coconut palms
  for (let v = 0; v < 3; v++) {
    const h = 9 + v * 1.6, bend = [0.6, -0.4, 1.0][v];
    const { g, top } = palmTrunk(h, bend, v);
    kind('palm' + v + 't', mats.bark, withSway(colorize(g, '#7a6a58', 0.35, v), 0.04));
    const fr = [];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + v, tilt = i % 3 === 0 ? 0.75 : i % 3 === 1 ? 0.35 : 0.05;
      const f = frond(4.0 + (i % 2) * 0.7, 1.6 + (i % 3) * 0.5, a, tilt);
      f.translate(top.x, top.y, top.z);
      fr.push(strip(f));
    }
    // coconuts
    for (let i = 0; i < 5; i++) {
      const s = new THREE.SphereGeometry(0.22, 8, 6);
      s.translate(top.x + Math.cos(i * 1.3) * 0.35, top.y - 0.3, top.z + Math.sin(i * 1.3) * 0.35);
      fr.push(strip(s));
    }
    const fg = mergeGeometries(fr);
    const col = new Float32Array(fg.attributes.position.count * 3);
    const nf = fg.attributes.position.count - 5 * new THREE.SphereGeometry(0.22, 8, 6).toNonIndexed().attributes.position.count;
    for (let i = 0; i < fg.attributes.position.count; i++) {
      const c = i < nf ? [1, 1, 1] : [0.35, 0.42, 0.16];
      col.set(c, i * 3);
    }
    fg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // uv: the frond texture runs along the strip
    kind('palm' + v + 'f', mats.frond, withSway(fg, 0.2, h - 1));
  }
  // bamboo clump: culms leaning out, leafy tufts
  {
    const rr = rng(77), parts = [], leaves = [];
    for (let i = 0; i < 16; i++) {
      const a = rr() * Math.PI * 2, d = rr.range(0, 1.2), h = rr.range(8, 12), lean = rr.range(0.05, 0.22);
      const c = new THREE.CylinderGeometry(0.07, 0.1, h, 5, 6);
      c.translate(0, h / 2, 0);
      const P = c.attributes.position;
      for (let k = 0; k < P.count; k++) {
        const t = P.getY(k) / h;
        P.setX(k, P.getX(k) + Math.sin(t * 1.4) * lean * h);
      }
      c.rotateY(a);
      c.translate(Math.cos(a) * d, 0, Math.sin(a) * d);
      parts.push(strip(c));
      for (let j = 0; j < 3; j++) {
        const t = 0.6 + j * 0.15;
        const b = blob(rr.range(0.8, 1.3), i * 3 + j, 1, 0.45);
        b.scale(1.3, 0.55, 1.3);
        const ox = Math.sin(t * 1.4) * lean * h;
        b.translate(Math.cos(a) * (d + ox), t * h, Math.sin(a) * (d + ox));
        leaves.push(strip(b));
      }
    }
    kind('bambooT', mats.bamboo, withSway(colorize(mergeGeometries(parts), '#8a9a4a', 0.3), 0.06));
    kind('bambooL', mats.leaf, withSway(colorize(mergeGeometries(leaves), '#ffffff', 0.4, 5), 0.12, 3));
  }
  // banana plant
  {
    const parts = [];
    const st = new THREE.CylinderGeometry(0.18, 0.28, 2.6, 7);
    st.translate(0, 1.3, 0);
    const lv = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const f = frond(2.8, 0.9 + (i % 2) * 0.5, a, 0.9);
      f.scale(1, 1, 1.6);
      f.translate(0, 2.5, 0);
      lv.push(strip(f));
    }
    kind('bananaT', mats.bamboo, withSway(colorize(st, '#7a8a48', 0.3), 0.05));
    const g = mergeGeometries(lv);
    colorize(g, '#ffffff', 0.25);
    kind('bananaL', mats.banana, withSway(g, 0.25, 1.5));
  }
  // tea bush and shrub
  {
    const b = blob(0.75, 12, 1, 0.25);
    b.scale(1.5, 0.75, 1.0);
    b.translate(0, 0.45, 0);
    kind('tea', mats.tea, withSway(colorize(b, '#ffffff', 0.3, 2), 0.2), false);
    const s = blob(0.9, 22, 2, 0.35);
    s.translate(0, 0.6, 0);
    kind('shrub', mats.leaf, withSway(colorize(s, '#ffffff', 0.4, 4), 0.15), true);
  }

  // ---- placement: keep the stream bed clear first
  {
    const c = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    for (const p of c.getSpacedPoints(300)) occupy(p.x - 3, p.z - 3, p.x + 3, p.z + 3, 2);
  }
  const add = (name, x, y, z, s = 1, ry = r() * 6.28, col = null) => sets[name].list.push([x, y, z, s, ry, col]);
  const tree = (x, z, s = 1, y) => {
    const v = r.int(0, 3), yy = y ?? terrainY(x, z);
    const col = new THREE.Color(r.pick(leafCols));
    add('tree' + v + 'c', x, yy, z, s, undefined, col);
    add('tree' + v + 't', x, yy, z, s, sets['tree' + v + 'c'].list.at(-1)[4]);
    occupy(x - 0.5 * s, z - 0.5 * s, x + 0.5 * s, z + 0.5 * s, 3);
  };
  const pine = (x, z, s = 1) => {
    const v = r.int(0, 1), y = terrainY(x, z), ry = r() * 6.28;
    add('pine' + v + 'c', x, y, z, s, ry, new THREE.Color(r.pick(['#2f4a26', '#355428', '#3a5a2c'])));
    add('pine' + v + 't', x, y, z, s, ry);
  };
  const palm = (x, z, s = 1, y) => {
    const v = r.int(0, 2), yy = y ?? terrainY(x, z), ry = r() * 6.28;
    add('palm' + v + 't', x, yy, z, s, ry);
    add('palm' + v + 'f', x, yy, z, s, ry, hsl(0.2 + r() * 0.05, 0.35, 0.78 + r() * 0.14));
    occupy(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 3);
  };
  const bamboo = (x, z, s = 1) => {
    const y = terrainY(x, z), ry = r() * 6.28;
    add('bambooT', x, y, z, s, ry);
    add('bambooL', x, y, z, s, ry, new THREE.Color(r.pick(['#6d8a36', '#7a9a3e', '#5f7d30'])));
    occupy(x - 1.2, z - 1.2, x + 1.2, z + 1.2, 3);
  };
  const banana = (x, z, s = 1) => {
    const y = terrainY(x, z), ry = r() * 6.28;
    add('bananaT', x, y, z, s, ry);
    add('bananaL', x, y, z, s, ry);
  };
  const avoidPt = (x, z, pad = 4) => avoid.some((a) => Math.hypot(x - a.x, z - a.z) < (a.r || 0) + pad);
  const free = (x, z, pad = 3) => !occAt(x, z) && !occAt(x + pad, z) && !occAt(x - pad, z) && !occAt(x, z + pad) && !occAt(x, z - pad) && !onRoad(x, z, pad) && !avoidPt(x, z);
  const inStair = (x, z) => Math.abs(x - STAIR.x) < STAIR.w / 2 + 3 && z < STAIR.z0 + 3 && z > STAIR.z1 - 3;
  const onPagoda = (x, z) => Math.hypot(x - PAGODA.x, z - PAGODA.z) < PAGODA.r + 8;
  // hill forest: broadleaf low, pines high; clearings where the noise is low
  for (let i = 0; i < 2600; i++) {
    const x = r.range(-HALF + 3, HALF - 3), z = r.range(-HALF + 3, -108);
    const y = terrainY(x, z);
    if (inStair(x, z) || onPagoda(x, z) || !free(x, z, 2.5)) continue;
    const dens = fbm2(x * 0.02 + 9, z * 0.02, 3);
    if (dens < 0.42 + (z > -125 ? 0.15 : 0)) continue;
    // keep the tea gardens open
    if (x > 95 && x < 250 && z > -185 && z < -112) continue;
    if (Math.hypot(x - UZINA.x, z - UZINA.z) < UZINA.r + 6) continue;
    if (y > 62 && r.chance(0.75)) pine(x, z, r.range(0.8, 1.25));
    else tree(x, z, r.range(0.75, 1.3), y);
  }
  // rubber plantations on the southern foothills (Mon State's rubber): straight rows of slim trees
  let teaN = 0;
  for (let x = 100; x < 248; x += 6.5)
    for (let z = -182; z < -116; z += 5.5) {
      const xx = x + ((Math.round(z / 5.5) & 1) * 3.2), zz = z + r.range(-0.4, 0.4);
      if (Math.hypot(xx - UZINA.x, zz - UZINA.z) < UZINA.r + 18 || !free(xx, zz, 1.5)) continue;
      tree(xx, zz, r.range(0.5, 0.6));
      teaN++;
    }
  // bamboo groves and bananas by the hill houses and the west village
  for (let i = 0; i < 60; i++) {
    const west = i < 30;
    const x = west ? r.range(-296, -262) : r.range(-250, 250), z = west ? r.range(-96, 150) : r.range(-140, -108);
    if (!free(x, z, 2)) continue;
    r.chance(0.5) ? bamboo(x, z, r.range(0.8, 1.15)) : banana(x, z, r.range(0.9, 1.3));
  }
  // banyans: by the pagoda, the monastery, the river and the market
  for (const [x, z, s] of [[PAGODA.x + 34, PAGODA.z - 18, 1], [-110, -128, 1.1], [-244, 146, 0.95], [226, 150, 0.9], [-286, 30, 1], [282, -110, 1.05]]) {
    const y = terrainY(x, z);
    add('banyanC', x, y, z, s, r() * 6, new THREE.Color('#3e6428'));
    add('banyanT', x, y, z, s);
    occupy(x - 1.6 * s, z - 1.6 * s, x + 1.6 * s, z + 1.6 * s, 3);
  }
  // a few coconut palms on Gaungse Kyun, round its stupa
  for (const [dx, dz, s] of [[-11, 6, 1.0], [10, 7, 0.9], [-6, -9, 1.1], [12, -5, 0.95], [3, 11, 0.85]]) palm(ISLAND.x + dx, ISLAND.z + dz, s, terrainY(ISLAND.x + dx, ISLAND.z + dz));
  // street trees along the avenues, palms along the riverside and at the roundabout
  for (const rd of ROADS) {
    if (rd.kind !== 'avenue' || rd.id === 'TL') continue;
    const [[ax, az], [bx, bz]] = rd.pts;
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    for (let t = 18; t < len - 10; t += 12) {
      for (const s of [-1, 1]) {
        const x = ax + ux * t + uz * s * (rd.w / 2 + 2.2), z = az + uz * t - ux * s * (rd.w / 2 + 2.2);
        if (Math.hypot(x - RB.x, z - RB.z) < RB.outer + 10 || occAt(x, z) || onRoad(x, z, 0.6)) continue;
        rd.id === 'C' ? palm(x, z, r.range(0.85, 1.05), KERB) : tree(x, z, r.range(0.55, 0.7), KERB);
      }
    }
  }
  for (let x = -244; x < 244; x += r.range(14, 22)) {
    const z = riverZ(x) - RIVER.bank + r.range(-1, 2);
    if (Math.abs(x) < 20 || Math.abs(x - BRIDGE.x) < 26 || (x > MARKET.x0 - 4 && x < MARKET.x1 + 4) || !free(x, z, 1.5)) continue;
    palm(x, z, r.range(0.9, 1.2));
  }
  for (let x = -250; x < 250; x += r.range(16, 26)) {
    const z = riverZ(x) + RIVER.bank + r.range(1, 4);
    if (Math.abs(x - BRIDGE.x) < 26 || Math.abs(x - CHANNEL.x) < CHANNEL.bank + 2 || !free(x, z, 1.5)) continue;
    r.chance(0.75) ? palm(x, z, r.range(0.9, 1.25)) : tree(x, z, r.range(0.7, 0.95));
  }
  // trees in the quiet backs of the city blocks and round the edges
  for (let i = 0; i < 260; i++) {
    const x = r.range(-296, 296), z = r.range(-100, 296);
    if (!free(x, z, 3.2) || Math.abs(z - riverZ(x)) < RIVER.bank + 1 || (Math.abs(x - CHANNEL.x) < CHANNEL.bank + 1 && z > riverZ(x))) continue;
    if (z > 134 && z < 156 && x > MARKET.x0 - 6 && x < MARKET.x1 + 6) continue;
    const blk = inBlock(x, z, 2);
    if (blk && blk.use === 'mall') continue;
    const y = terrainY(x, z) + (blk ? KERB : 0);
    if (r.chance(0.25)) palm(x, z, r.range(0.8, 1.1), y);
    else tree(x, z, r.range(0.6, 0.95), y);
    if (r.chance(0.3)) add('shrub', x + r.range(-3, 3), y, z + r.range(-3, 3), r.range(0.7, 1.3), undefined, new THREE.Color(r.pick(leafCols)));
  }
  // shrubs along the hill road edges
  for (let i = 0; i < 300; i++) {
    const x = r.range(-280, 280), z = r.range(-260, -104);
    if (!free(x, z, 1.5) || inStair(x, z) || onPagoda(x, z)) continue;
    if (fbm2(x * 0.05, z * 0.05) < 0.5) continue;
    add('shrub', x, terrainY(x, z), z, r.range(0.6, 1.4), undefined, new THREE.Color(r.pick(leafCols)));
  }

  // ---- build the instanced meshes
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0);
  const meshes = {};
  for (const [name, s] of Object.entries(sets)) {
    if (!s.list.length) continue;
    const m = new THREE.InstancedMesh(s.geo, s.mat, s.list.length);
    s.list.forEach(([x, y, z, k, ry, col], i) => {
      M.compose(Pp.set(x, y - 0.1, z), Q.setFromAxisAngle(Y, ry), S.set(k, k, k));
      m.setMatrixAt(i, M);
      m.setColorAt(i, col || new THREE.Color(1, 1, 1));
    });
    m.castShadow = s.castShadow;
    m.receiveShadow = true;
    m.name = 'nature-' + name;
    m.computeBoundingSphere();
    scene.add(m);
    meshes[name] = m;
  }
  const stream = buildStream(scene);
  let count = 0;
  for (const s of Object.values(sets)) count += s.list.length;
  return { meshes, stream, count, tea: teaN };
}

// ---------------------------------------------------------------- the hill stream, waterfall and pond
const STREAM = [[-196, -292], [-192, -262], [-180, -238], [-170, -214], [-166, -196], [-158, -176], [-148, -152], [-142, -132], [-138, -120]];
export function buildStream(scene) {
  const curve = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const N = 160;
  const pts = curve.getSpacedPoints(N);
  const pos = [], uv = [], slope = [], idx = [];
  let acc = 0;
  for (let i = 0; i <= N; i++) {
    const p = pts[i], q = pts[Math.min(N, i + 1)], o = pts[Math.max(0, i - 1)];
    const dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    const w = 1.2 + (i / N) * 1.4;
    if (i) acc += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const y0 = terrainY(p.x, p.z);
    const s = Math.abs(terrainY(q.x, q.z) - terrainY(o.x, o.z)) / (Math.hypot(q.x - o.x, q.z - o.z) || 1);
    for (const k of [-1, 1]) {
      const x = p.x + nx * w * k, z = p.z + nz * w * k;
      pos.push(x, Math.max(y0, terrainY(x, z)) + 0.12, z);
      uv.push(k * 0.5 + 0.5, acc * 0.12);
      slope.push(s);
    }
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSlope', new THREE.Float32BufferAttribute(slope, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, uNight: { value: 0 }, uSnow: G.uSnow },
    transparent: true,
    vertexShader: `attribute float aSlope; varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = aSlope; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uNight, uSnow; varying vec2 vUv; varying float vS;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float speed = 0.8 + vS * 4.0;
        vec2 p = vec2(vUv.x * 3.0, vUv.y * 6.0 - uTime * speed);
        float w = n(p * 2.0) * 0.6 + n(p * 5.0 + 3.0) * 0.4;
        float white = smoothstep(0.25, 1.1, vS) * 0.85 + smoothstep(0.62, 0.9, w) * 0.4;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        vec3 water = mix(vec3(0.28, 0.4, 0.38), vec3(0.45, 0.58, 0.58), w);
        vec3 col = mix(water, vec3(0.92, 0.95, 0.95), clamp(white, 0.0, 1.0));
        col *= 1.0 - uNight * 0.75;
        col = mix(col, vec3(0.88, 0.92, 0.96), uSnow * 0.5);
        gl_FragColor = vec4(col, (0.75 + white * 0.25) * edge);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2;
  mesh.name = 'stream';
  scene.add(mesh);
  // the pond at the foot of the hills, with stones round it
  const [px, pz] = STREAM.at(-1);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32).rotateX(-Math.PI / 2), mat.clone());
  pond.material.uniforms = { uTime: G.uTime, uNight: mat.uniforms.uNight, uSnow: G.uSnow };
  const pg = pond.geometry;
  pg.setAttribute('aSlope', new THREE.Float32BufferAttribute(new Float32Array(pg.attributes.position.count), 1));
  pond.position.set(px, terrainY(px, pz) + 0.15, pz);
  pond.renderOrder = 2;
  scene.add(pond);
  // where it is steepest, a waterfall: return the spot for mist and sound
  let best = 0, fall = pts[0];
  for (let i = 1; i < N; i++) {
    const s = Math.abs(terrainY(pts[i + 1].x, pts[i + 1].z) - terrainY(pts[i - 1].x, pts[i - 1].z));
    if (s > best) (best = s), (fall = pts[i]);
  }
  return { mesh, pond, fall: new THREE.Vector3(fall.x, terrainY(fall.x, fall.z), fall.z), mat };
}
