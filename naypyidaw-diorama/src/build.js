// The carpenter's kit: the royal palette and the shapes every Burmese roof, column, railing
// and guardian lion is made from. All shapes draw into a Vox grid with mirror symmetry.
import * as THREE from 'three';
import { pal, Vox, meshVox, GLOW } from './voxel.js';

export const C = {
  // white marble and gilding: what is lacquer red elsewhere is carved ivory here
  deep: pal('#ece3d0'), red: pal('#f4eddf'), redL: pal('#fbf7ee'), redD: pal('#d6cab2'),
  gold: pal('#E7BE61', { m: 0.55 }), goldHi: pal('#ffdc84', { m: 0.55 }), goldLo: pal('#c99a45', { m: 0.55 }),
  bronze: pal('#b3853f', { m: 0.6 }), bronzeD: pal('#7d5a2a', { m: 0.55 }),
  teak: pal('#8a5c3a'), teakD: pal('#6a4128'), teakL: pal('#a5744b'),
  ivory: pal('#F5F3EC'), ivoryD: pal('#e6dfd0'), white: pal('#FAF9F5'), grey: pal('#D0D5D5'), greyD: pal('#b3b9b9'),
  roof: pal('#dfb75a', { m: 0.45 }), roofD: pal('#bf9140', { m: 0.45 }), roofL: pal('#eccb7a', { m: 0.45 }),
  jade: pal('#377F69'), jadeL: pal('#5c9c86'), jadeD: pal('#27604f'), dark: pal('#3c352d'), shade: pal('#c9c2b4'),
  glow: pal('#ffcf86', { e: 0.8, g: GLOW.TEMPLE }), glowLo: pal('#f0b066', { e: 0.45, g: GLOW.TEMPLE }),
  lamp: pal('#ffdf9c', { e: 1, g: GLOW.LAMP }), flame: pal('#ffb347', { e: 1, g: GLOW.FLAME, s: 0 }), flameHi: pal('#ffe7a8', { e: 1, g: GLOW.FLAME, s: 0 }),
  jewel: pal('#fff0bf', { e: 0.14, g: GLOW.FLAME, s: 0 }),
};

/** set the cell and its three mirror images around the cell corner (cx, cz) */
export function quad(v, cx, cz, x, y, z, c) {
  v.set(cx + x, y, cz + z, c);
  v.set(cx - 1 - x, y, cz + z, c);
  v.set(cx + x, y, cz - 1 - z, c);
  v.set(cx - 1 - x, y, cz - 1 - z, c);
}
export const pair = (v, cx, x, y, z, c) => {
  v.set(cx + x, y, z, c);
  v.set(cx - 1 - x, y, z, c);
};
export const rect = (v, cx, cz, hw, hd, y0, y1, c) => v.box(cx - hw, y0, cz - hd, cx + hw - 1, y1, cz + hd - 1, c);
/** rectangular outline; fn(i, y, side, half) -> colour, i counted from the middle of the side */
export function ring(v, cx, cz, hw, hd, y0, y1, fn) {
  const f = typeof fn === 'function' ? fn : () => fn;
  for (let y = y0; y <= y1; y++) {
    for (let i = -hw; i < hw; i++) {
      const k = f(i < 0 ? -1 - i : i, y - y0, 0, hw);
      if (k) v.set(cx + i, y, cz + hd - 1, k), v.set(cx + i, y, cz - hd, k);
    }
    for (let i = -hd + 1; i < hd - 1; i++) {
      const k = f(i < 0 ? -1 - i : i, y - y0, 1, hd);
      if (k) v.set(cx + hw - 1, y, cz + i, k), v.set(cx - hw, y, cz + i, k);
    }
  }
}

/** carved screen wall: teak dado, gilt pilasters, glowing lattice windows */
export function carved(v, cx, cz, hw, hd, y, h, per = 10) {
  rect(v, cx, cz, hw - 1, hd - 1, y, y + h - 1, C.deep);
  ring(v, cx, cz, hw, hd, y, y + h - 1, (i, j, s, half) => {
    const p = i % per, top = h - 1 - j;
    if (top === 0 || j === 0) return C.gold;
    if (p === 0 || i === half - 1) return j % 4 === 2 ? C.goldHi : C.goldLo;
    if (h < 6) return (p + j) % 2 ? C.red : C.gold; // a frieze
    if (j <= 3) return (p % 3 === 1) === (j === 2) ? C.bronze : C.teak;
    if (top === 1) return p % 2 ? C.gold : C.redD;
    const a = Math.abs(p - per / 2), win = per / 2 - 1.5;
    if (a > win) return C.red;
    if (a > win - 1 || top === 2 || j === 4) return C.gold;
    return (p + j) % 2 ? C.glow : C.bronzeD;
  });
}

/** one skirt of roof with its own gilt eave, lace, corner flames and gablets */
export function tier(v, cx, cz, y, hw, hd, { rise = 5, inset = 6, orn = 3, gab = true } = {}) {
  for (let j = 0; j < rise; j++) {
    const a = Math.round((j * inset) / rise), W = hw - a, L = hd - a;
    for (let z = 0; z < L; z++) for (let x = 0; x < W; x++) {
      const ex = W - 1 - x, ez = L - 1 - z, e = Math.min(ex, ez);
      let c;
      if (j === 0) c = e === 0 ? C.gold : e === 1 ? C.goldLo : C.redD;
      else if (Math.abs(ex - ez) < 1 && e < 3) c = C.gold; // hip ridges
      else c = (ex < ez ? z : x) % 3 === 0 ? C.roofD : j % 2 ? C.roof : C.roofL;
      quad(v, cx, cz, x, y + j, z, c);
    }
  }
  // gilt lace hanging from the eave
  for (let x = 1; x < hw; x += 2) quad(v, cx, cz, x, y - 1, hd - 1, C.gold), x % 4 === 1 && quad(v, cx, cz, x, y - 2, hd - 1, C.goldLo);
  for (let z = 1; z < hd; z += 2) quad(v, cx, cz, hw - 1, y - 1, z, C.gold), z % 4 === 1 && quad(v, cx, cz, hw - 1, y - 2, z, C.goldLo);
  // upturned corner flames
  for (let k = 0; k < orn + 1; k++) {
    const o = k >= orn - 1 ? 1 : 0;
    quad(v, cx, cz, hw - 1 + o, y + 1 + k, hd - 1 + o, k === orn ? C.goldHi : C.gold);
    if (k < orn - 1) quad(v, cx, cz, hw - 2, y + 1 + k, hd - 1, C.goldLo), quad(v, cx, cz, hw - 1, y + 1 + k, hd - 2, C.goldLo);
  }
  // small crests along the eave
  if (orn > 2) {
    for (let x = 5; x < hw - 3; x += 5) quad(v, cx, cz, x, y + 1, hd - 1, C.goldHi);
    for (let z = 5; z < hd - 3; z += 5) quad(v, cx, cz, hw - 1, y + 1, z, C.goldHi);
  }
  if (!gab) return;
  const g = Math.max(2, Math.min(9, Math.round(Math.min(hw, hd) * 0.3))), gh = Math.max(3, Math.round(g * 1.25));
  for (let j = 0; j <= gh; j++) {
    const w = Math.max(1, Math.round(g * Math.pow(1 - j / (gh + 1), 0.8)));
    for (let x = 0; x < w; x++) {
      const c = x === w - 1 || j === 0 ? C.goldHi : (x + j) % 3 === 0 ? C.gold : C.red;
      quad(v, cx, cz, x, y + 1 + j, hd - 1, c), quad(v, cx, cz, x, y + 1 + j, hd - 2, C.goldLo);
      quad(v, cx, cz, hw - 1, y + 1 + j, x, c), quad(v, cx, cz, hw - 2, y + 1 + j, x, C.goldLo);
    }
  }
  quad(v, cx, cz, 0, y + gh + 2, hd - 1, C.goldHi), quad(v, cx, cz, hw - 1, y + gh + 2, 0, C.goldHi);
}

/** gilded finial: lotus, rings, bud, umbrella, diamond */
export function finial(v, cx, cz, y, R, Ht) {
  const g = [C.gold, C.goldLo, C.goldHi];
  for (let j = 0; j < Ht; j++) {
    const t = j / Ht;
    let r, c = j % 3 === 2 ? g[1] : g[0];
    if (t < 0.08) r = 1.1;
    else if (t < 0.34) r = 0.95 - 0.5 * Math.pow((t - 0.08) / 0.26, 1.4);
    else if (t < 0.4) (r = 0.62), (c = g[2]);
    else if (t < 0.68) (r = 0.46 - 0.28 * ((t - 0.4) / 0.28) + (j % 2 ? 0.08 : 0)), (c = j % 2 ? g[2] : g[1]);
    else if (t < 0.8) r = 0.16 + 0.12 * Math.sin(((t - 0.68) / 0.12) * Math.PI);
    else if (t < 0.84) (r = 0.42), (c = g[2]);
    else if (t < 0.88) r = 0.1;
    else if (t < 0.91) (r = 0.27), (c = g[2]);
    else r = 0.05;
    v.disc(Math.max(0.72, r * R), y + j, y + j, c, cx, cz);
  }
  v.sq(1, y + Ht, y + Ht + (R > 4 ? 1 : 0), C.jewel, cx, cz);
  return y + Ht;
}

/** the pyatthat: n diminishing storeys, each with a carved band and its own roof */
export function pyatthat(v, cx, cz, y, w, n, { ratio = 0.82, band = 6, rise = 5, top = 22, R = 5 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, b = Math.max(3, Math.round(band * (1 - t * 0.42))), r = Math.max(3, Math.round(rise * (1 - t * 0.45)));
    const hw = Math.max(3, Math.round(w)), over = Math.max(2, Math.round(hw * 0.26) + 1);
    carved(v, cx, cz, hw, hw, y, b, hw > 12 ? 8 : 6);
    tier(v, cx, cz, y + b, hw + over, hw + over, { rise: r, inset: over + Math.round(w * (1 - ratio)), orn: i < n - 2 ? 3 : 2, gab: hw > 4 });
    y += b + r;
    w *= ratio;
  }
  const q = Math.max(2, Math.round(w * 0.8));
  v.sq(q, y, y + 1, C.red, cx, cz), v.sq(q + 1, y + 2, y + 2, C.goldHi, cx, cz);
  return finial(v, cx, cz, y + 3, Math.min(R, q + 1), top);
}

/** gabled roof along one axis; cut = stop after that many courses. Returns { y, w } at the top. */
export function gable(v, cx, cz, y, hw, hd, axis, { slope = 1.4, cut = 99, orn = true } = {}) {
  // a: across the roof, l: along the ridge
  const put = (a, yy, l, c) => (axis === 'z' ? quad(v, cx, cz, a, yy, l, c) : quad(v, cx, cz, l, yy, a, c));
  let j = 0, w = hw;
  for (; j < cut; j++) {
    w = Math.round(hw - j * slope);
    if (w < 1) break;
    for (let l = 0; l < hd; l++) for (let a = 0; a < w; a++) {
      const e = w - 1 - a, end = hd - 1 - l;
      let c;
      if (end <= 1 && e > 1) {
        // gable face: a carved gilt sunburst on lacquer
        const m = Math.abs(((a * 2 + j * 3) % 7) - 3);
        c = end === 1 ? C.deep : j === 0 || m === 0 ? C.gold : m === 2 ? C.red : C.deep;
      } else if (j === 0) c = e === 0 ? C.gold : C.goldLo;
      else c = l % 3 === 0 ? C.roofD : j % 2 ? C.roof : C.roofL;
      put(a, y + j, l, c);
    }
    // bargeboards with crockets
    for (let k = 0; k < 2; k++) put(Math.max(0, w - k), y + j, hd, k ? C.goldLo : C.gold), put(Math.max(0, w - k), y + j + 1, hd, C.gold);
    if (orn && j % 3 === 1) put(w, y + j + 2, hd, C.goldHi), put(w + 1, y + j + 2, hd, C.goldHi);
  }
  for (let l = 1; l < hd; l += 2) put(hw - 1, y - 1, l, C.gold);
  if (cut === 99) {
    for (let l = 0; l <= hd; l++) put(0, y + j, l, l % 2 ? C.gold : C.goldLo), orn && l % 4 === 0 && put(0, y + j + 1, l, C.goldHi);
    for (let k = 0; k < 7; k++) put(0, y + j + k, hd + (k > 4 ? 1 : 0), k === 6 ? C.goldHi : C.gold);
  }
  // swept eave ends
  for (let k = 0; k < 4; k++) put(hw - 1 + (k > 1 ? 1 : 0), y + 1 + k, hd, C.goldHi);
  return { y: y + j, w };
}

export function column(v, x, z, y0, y1) {
  v.box(x, y0, z, x + 1, y1, z + 1, C.deep);
  v.box(x - 1, y0, z - 1, x + 2, y0, z + 2, C.goldLo);
  v.box(x, y0 + 1, z, x + 1, y0 + 2, z + 1, C.gold);
  v.box(x, y1 - 3, z, x + 1, y1 - 3, z + 1, C.gold);
  v.box(x - 1, y1 - 1, z - 1, x + 2, y1, z + 2, C.gold);
}
/** columns along the outline of a hall */
export function colonnade(v, cx, cz, hw, hd, y0, y1, gap = 7) {
  const line = (h) => {
    const n = Math.max(1, Math.round((h * 2 - 2) / gap)), o = [];
    for (let i = 0; i <= n; i++) o.push(Math.round(-h + ((h * 2 - 2) * i) / n));
    return o;
  };
  for (const x of line(hw)) column(v, cx + x, cz - hd, y0, y1), column(v, cx + x, cz + hd - 2, y0, y1);
  for (const z of line(hd).slice(1, -1)) column(v, cx - hw, cz + z, y0, y1), column(v, cx + hw - 2, cz + z, y0, y1);
  // gilt fretwork between the capitals
  ring(v, cx, cz, hw, hd, y1 - 1, y1, (i, j) => (j ? C.gold : i % 2 ? C.goldLo : 0));
}
/** gold balustrade; open(side, i, sign) is true where stairs need a way through */
export function railing(v, cx, cz, hw, hd, y, open = () => false) {
  ring(v, cx, cz, hw, hd, y, y + 3, (i, j, s, half) => {
    if (i === half - 1 || i % 6 === 0) return j === 3 ? C.goldHi : C.gold;
    return j === 2 ? C.gold : j === 1 && i % 2 ? C.goldLo : 0;
  });
  for (let i = -hw; i < hw; i++) for (const z of [hd - 1, -hd]) if (open('z', i, z > 0 ? 1 : -1)) v.box(cx + i, y, cz + z, cx + i, y + 4, cz + z, 0);
  for (let i = -hd; i < hd; i++) for (const x of [hw - 1, -hw]) if (open('x', i, x > 0 ? 1 : -1)) v.box(cx + x, y, cz + i, cx + x, y + 4, cz + i, 0);
}
/** white stone steps running out from a platform edge at distance e on one side */
export function steps(v, cx, cz, side, sign, e, half, top) {
  for (let s = 0; s <= top; s++) {
    const y = top - 1 - s, d = sign > 0 ? e + s : -1 - e - s;
    for (let i = -half - 2; i < half + 2; i++) {
      const wing = i < -half || i >= half, h = wing ? Math.min(top, y + 3) : y;
      for (let q = 0; q <= h; q++) {
        const c = wing ? (q === h ? C.white : C.ivory) : s % 2 ? C.ivory : C.ivoryD;
        side === 'z' ? v.set(cx + i, q, cz + d, c) : v.set(cx + d, q, cz + i, c);
      }
    }
  }
}

/** chinthe, the seated guardian lion */
export function lionGeo() {
  const v = new Vox(-8, 0, -10, 8, 30, 12);
  v.box(-7, 0, -9, 6, 1, 9, C.greyD), v.box(-6, 2, -8, 5, 3, 8, C.ivory), v.box(-7, 4, -9, 6, 4, 9, C.gold);
  const w = C.white, s = C.ivoryD;
  v.ell(0, 9, -3, 5, 5, 5.5, (x, y) => (y % 3 ? w : s)); // haunches
  v.ell(0, 13, 1, 4.6, 7, 4, (x, y) => (y % 4 ? w : s));
  for (const q of [-4, 2]) v.box(q, 5, 3, q + 1, 13, 5, w), v.box(q, 5, 5, q + 1, 6, 7, w), v.box(q, 5, 8, q + 1, 5, 8, C.gold);
  for (const q of [-6, 4]) v.box(q, 5, -3, q + 1, 8, 3, w);
  // curly mane and head
  for (let j = 0; j < 4; j++) v.disc(5.6 - j * 0.5, 15 + j * 2, 15 + j * 2, C.gold, 0, 1), v.disc(5 - j * 0.5, 16 + j * 2, 16 + j * 2, C.goldLo, 0, 1);
  v.box(-4, 17, -1, 3, 23, 5, w), v.box(-3, 17, 6, 2, 20, 7, w), v.box(-3, 18, 8, 2, 18, 8, C.red);
  for (const q of [-3, 2]) v.set(q, 21, 6, C.dark), v.set(q, 19, 8, C.white), v.set(q, 22, 6, C.gold);
  v.box(-1, 20, 8, 0, 20, 8, C.goldLo);
  for (const q of [-5, 4]) v.box(q, 22, 0, q, 25, 1, C.gold);
  v.box(-2, 24, 0, 1, 25, 3, C.gold), v.box(-1, 26, 1, 0, 28, 2, C.goldHi);
  for (let k = 0; k < 9; k++) v.box(-1, 6 + k, -9, 0, 6 + k, -8, k > 5 ? C.gold : w);
  return meshVox(v, 0.26, { bottom: false });
}

/** place a list of { x, y, z, r, s, sy, c } as one instanced mesh */
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export function instanced(scene, geo, mat, list, { cast = true, receive = true, name = '', layer = 0 } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.r || 0);
    const s = o.s || 1;
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(s, o.sy || s, s)));
    if (o.c) m.setColorAt(i, o.c.isColor ? o.c : new THREE.Color(o.c));
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.name = name;
  m.layers.set(layer);
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}
/** keep detail only where the camera can see it: cells of instances with two geometries */
export function lodCells(scene, hi, lo, matHi, matLo, list, lod, name, size = 80) {
  const cells = new Map();
  for (const t of list) {
    const k = `${Math.floor(t.x / size)},${Math.floor(t.z / size)}`;
    cells.has(k) ? cells.get(k).push(t) : cells.set(k, [t]);
  }
  for (const l of cells.values()) {
    const a = instanced(scene, hi, matHi, l, { name }), b = instanced(scene, lo, matLo, l, { name });
    a.visible = false;
    lod.push({ hi: a, lo: b, c: a.boundingSphere.center.clone(), r: a.boundingSphere.radius });
  }
}
export function place(scene, geo, mat, x, y, z, name, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  scene.add(m);
  return m;
}
