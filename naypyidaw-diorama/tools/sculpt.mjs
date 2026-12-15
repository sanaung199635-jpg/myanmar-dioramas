// The seated marble Buddha, sculpted as a signed distance field and then turned into voxels.
//   node tools/sculpt.mjs    writes models/buddha, buddha-low and mucalinda (.bin.gz), the last one
//                            in meditation, for the statue under the naga's hood
// 1 unit = 1 foot: the figure is 63 units tall, sits on y = 0 and faces +z. Its right hand
// (at -x) touches the earth, its left hand rests open in the lap. The body uses voxels of a
// quarter unit, the head and both hands voxels half that size.
import { writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const { sqrt, abs, min, max, sin, cos, atan2, acos, floor, round, PI, hypot, exp } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------------------------------------------------------------- shapes
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz;
  const k1 = sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
/** limb between two points with a radius at either end */
function limb(x, y, z, a, b, ra, rb) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz));
  const dx = px - ux * h, dy = py - uy * h, dz = pz - uz * h;
  return sqrt(dx * dx + dy * dy + dz * dz) - mix(ra, rb, h);
}
/** a smooth curve through three points, swept with a varying radius */
function bow(x, y, z, a, b, c, r0, r1, r2, n = 8) {
  let d = 1e9, pa = a, ra = r0;
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const q = [0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]);
    const rq = u * u * r0 + 2 * u * t * r1 + t * t * r2;
    d = min(d, limb(x, y, z, pa, q, ra, rq));
    pa = q;
    ra = rq;
  }
  return d;
}
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y) {
  const i = floor(x), j = floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// ---------------------------------------------------------------- head
// Everything on the face is laid on one egg, so features follow its curve: front(x, y) is the
// z of the bare face surface.
const FACE = { y: 48.4 };
function faceMass(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y, z, 0, 50.6, -0.5, 6.35, 6.9, 6.9); // skull
  d = smin(d, ell(x, y, z, 0, 46.6, 0.9, 5.25, 5.4, 5.35), 2.6); // jaw and cheeks
  d = smin(d, ell(ax, y, z, 2.75, 46.1, 2.9, 2.6, 2.5, 2.7), 1.8); // full cheeks
  d = smin(d, ell(x, y, z, 0, 42.75, 3.7, 2.0, 1.45, 1.75), 1.9); // chin
  return d;
}
const frontCache = new Map();
function front(x, y) {
  const key = round(x * 64) * 100003 + round(y * 64);
  let z = frontCache.get(key);
  if (z !== undefined) return z;
  let a = 0, b = 9;
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (faceMass(x, y, m) < 0) a = m;
    else b = m;
  }
  frontCache.set(key, a);
  return a;
}
const on = (x, y, lift = 0) => [x, y, front(x, y) + lift];
// control points sit on the face surface
const BROW = [on(0.62, 49.85, 0.1), on(2.5, 52.1, 0.15), on(5.0, 49.9, 0)];
// lines engraved on the face, as plane curves: the closed lid, the fold above it, the mouth
const curve = (a, b, c, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
});
const LID = curve([1.0, 48.2], [2.7, 47.05], [4.45, 48.45]);
const CREASE = curve([1.15, 48.95], [2.7, 50.55], [4.35, 49.15]);
const MOUTH = curve([0, 44.42], [1.15, 44.3], [1.95, 44.86]);
function toCurve(x, y, c) {
  let d = 1e9;
  for (let i = 0; i + 1 < c.length; i++) {
    const [a, b] = c[i], ux = c[i + 1][0] - a, uy = c[i + 1][1] - b;
    const h = clamp(((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy));
    d = min(d, hypot(x - a - ux * h, y - b - uy * h));
  }
  return d;
}

/** hair: rows of little snail curls laid over a dome */
function curls(x, y, z, cx, cy, cz, R, size) {
  // direction on the dome
  const px = (x - cx) / R[0], py = (y - cy) / R[1], pz = (z - cz) / R[2];
  const l = hypot(px, py, pz) + 1e-9;
  const th = acos(clamp(py / l, -1, 1)), ph = atan2(px, pz);
  const dth = (size * 0.9) / ((R[0] + R[1]) / 2);
  const row = round(th / dth);
  let d = 1e9;
  for (let r = max(0, row - 1); r <= row + 1; r++) {
    const t = r * dth, n = max(1, round((2 * PI * sin(t)) / (dth * 1.08)));
    const i = round((ph / (2 * PI)) * n - (r & 1) * 0.5) + (r & 1) * 0.5;
    const p = (i / n) * 2 * PI, s = sin(t);
    const qx = cx + R[0] * s * sin(p), qy = cy + R[1] * cos(t), qz = cz + R[2] * s * cos(p);
    const dist = hypot(x - qx, y - qy, z - qz);
    // a tiny spiral groove runs over every curl
    const e = dist - size * 0.56;
    d = min(d, e);
  }
  return d;
}
const SKULL = [6.62, 7.1, 7.2], KNOT = [3.75, 3.7, 3.8];
/** positive above the hairline */
function hairline(x, y, z) {
  const ax = abs(x);
  // across the brow, down in front of the ears, then round the back of the neck
  const f = 52.95 - 0.045 * ax * ax - 0.0032 * ax ** 4 * step(3.4, 6.4, ax);
  const b = 44.6 + 1.2 * step(0, -5, z);
  return y - mix(b, f, step(-1.6, 1.6, z));
}
function head(x, y, z, out) {
  if (abs(x) > 9.5) return abs(x) - 8;
  const ax = abs(x);
  let d = faceMass(x, y, z);
  let line = 0;
  if (z > 1.5 && y > 41.5 && y < 53) {
    const fz = z - front(clamp(ax, 0, 5.6), y);
    if (fz > -2.2 && fz < 3) {
      // eye sockets, shallow and soft
      d = smax(d, -ell(ax, y, z, 2.75, 49.55, front(2.7, 49.4) + 1.35, 2.3, 1.05, 1.6), 1.3);
      // the lowered lids
      d = smin(d, ell(ax, y, z, 2.72, 48.5, front(2.7, 48.5) - 1.0, 2.0, 1.35, 1.36), 0.55);
      // brows: one clean raised arch each, running into the nose
      d = smin(d, bow(ax, y, z, BROW[0], BROW[1], BROW[2], 0.3, 0.3, 0.1), 0.42);
      // nose: straight, high bridged, gently rounded at the tip
      d = smin(d, limb(x, y, z, [0, 50.2, front(0, 50.2) - 0.35], [0, 46.75, front(0, 46.7) + 0.98], 0.6, 0.78), 0.75);
      d = smin(d, ell(x, y, z, 0, 46.45, front(0, 46.4) + 0.82, 0.8, 0.66, 0.8), 0.4);
      d = smin(d, ell(ax, y, z, 0.92, 46.22, front(0.9, 46.2) + 0.22, 0.56, 0.5, 0.72), 0.32);
      d = smax(d, -ell(ax, y, z, 0.48, 45.74, front(0.4, 45.8) + 0.62, 0.26, 0.24, 0.36), 0.16);
      // lips: full, with the faintest upward turn at the corners
      d = smin(d, ell(ax, y, z, 0.6, 44.86, front(0.6, 44.9) + 0.0, 1.16, 0.6, 0.6), 0.32);
      d = smin(d, ell(x, y, z, 0, 44.0, front(0, 44) + 0.02, 1.4, 0.58, 0.64), 0.32);
      d = smax(d, -ell(x, y, z, 0, 45.62, front(0, 45.6) + 0.14, 0.26, 0.42, 0.24), 0.22);
      d = smax(d, -ell(x, y, z, 0, 43.28, front(0, 43.3) + 0.34, 1.3, 0.3, 0.42), 0.4);
      // engraved lines: an even groove, whatever the surface does underneath
      const lid = toCurve(ax, y, LID), mouth = toCurve(ax, y, MOUTH), crease = toCurve(ax, y, CREASE);
      d += 0.2 * exp(-((lid / 0.17) ** 2)) + 0.15 * exp(-((mouth / 0.14) ** 2)) + 0.07 * exp(-((crease / 0.16) ** 2));
      if (lid < 0.085 || mouth < 0.045) line = 2;
      else if (lid < 0.16 || mouth < 0.11) line = 1;
    }
  }
  // ears with long lobes
  if (ax > 4.6 && y < 53 && y > 39.5) {
    let e = ell(ax, y, z, 6.55, 48.5, -0.75, 0.72, 2.5, 1.55);
    e = smax(e, -ell(ax, y, z, 7.2, 48.7, -0.45, 0.62, 1.65, 0.85), 0.25);
    e = smin(e, ell(ax, y, z, 6.75, 48.0, 0.35, 0.42, 0.75, 0.4), 0.3);
    const lobe = bow(ax, y, z, [6.4, 46.6, -0.5], [6.55, 44.6, -0.2], [6.3, 42.3, 0.1], 0.8, 0.66, 0.76);
    e = smin(e, smax(lobe, -limb(ax, y, z, [7.0, 45.2, -0.1], [7.0, 43.1, 0.1], 0.26, 0.3), 0.2), 0.5);
    d = smin(d, e, 0.3);
  }
  // neck with its three lines
  let nk = limb(x, y, z, [0, 43.5, -0.9], [0, 34, -1.5], 4.0, 5.1);
  if (z > -1 && y < 43) for (const [yy, dip] of [[41.5, 0.22], [40.15, 0.26], [38.75, 0.2]]) nk += dip * exp(-((y - yy - ax * ax * 0.035) ** 2) / 0.045);
  d = smin(d, nk, 1.1);
  out.m = line ? 2 + line : 0;
  // hair
  const hl = hairline(x, y, z);
  if (y > 43) {
    let h = min(ell(x, y, z, 0, 50.6, -0.6, SKULL[0] - 0.12, SKULL[1] - 0.12, SKULL[2] - 0.12), 99);
    h = min(h, curls(x, y, z, 0, 50.6, -0.6, SKULL, 0.62));
    h = smax(h, -(hl - 0.62), 0.2);
    // the smooth band that edges the hair
    const band = max(ell(x, y, z, 0, 50.6, -0.6, SKULL[0] + 0.16, SKULL[1] + 0.16, SKULL[2] + 0.16), abs(hl - 0.2) - 0.46);
    let k = ell(x, y, z, 0, 57.0, -0.9, KNOT[0] - 0.1, KNOT[1] - 0.1, KNOT[2] - 0.1);
    k = min(k, curls(x, y, z, 0, 57.0, -0.9, KNOT, 0.6));
    // a lotus bud crowns the knot
    const r = hypot(x, z + 0.9), py = y - 60.35;
    const bud = max(r - (py < 0 ? 1.15 : 1.22 * sqrt(clamp(1 - (py / 2.65) ** 1.6)) * (1 - 0.09 * abs(sin(atan2(x, z + 0.9) * 4)))), py - 2.65, -py - 0.7);
    h = min(h, k, bud * 0.8);
    if (band < h) (h = smin(band, d, 0.35)), (out.h = 2);
    else out.h = 1;
    if (h < d) (d = h), (out.m = out.h);
  }
  return d;
}

// ---------------------------------------------------------------- hands
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const norm = (a) => {
  const l = hypot(...a);
  return a.map((v) => v / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** build a hand: wrist, direction of the palm, direction across it towards the thumb, and how
 *  each finger bends (towards the palm side) joint by joint */
function makeHand({ wrist, dir, thumb, bend, len, palm, thumbTo }) {
  const u = norm(dir), n = norm(cross(u, norm(thumb))), w = cross(n, u); // n: back of the hand or palm
  const K = add(wrist, u, palm);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const s = 1.86 - i * 1.22; // index first
    const base = add(add(K, w, s), u, [-0.1, 0.2, 0.06, -0.42][i]);
    const L = len * [0.96, 1.04, 1.0, 0.86][i], r = [0.6, 0.63, 0.6, 0.53][i];
    const pts = [base];
    let dirn = u, p = base;
    for (let j = 0; j < 3; j++) {
      const a = bend[j], c = cos(a), q = sin(a);
      dirn = norm([0, 1, 2].map((k) => dirn[k] * c + n[k] * q));
      p = add(p, dirn, L * [0.42, 0.32, 0.26][j]);
      pts.push(p);
    }
    fingers.push({ pts, r });
  }
  return { wrist, u, w, n, K, fingers, thumb: thumbTo.map((t) => add(add(add(wrist, u, t[0]), w, t[1]), n, t[2])), palm };
}
function handSD(h, x, y, z) {
  const dx = x - h.K[0], dy = y - h.K[1], dz = z - h.K[2];
  const far = sqrt(dx * dx + dy * dy + dz * dz) - 11;
  if (far > 1) return far;
  // palm: a rounded slab that narrows to the wrist
  let d = 1e9;
  for (let i = 0; i < 4; i++) {
    const s = 1.86 - i * 1.22, a = add(h.wrist, h.w, s * 0.62);
    d = smin(d, limb(x, y, z, a, h.fingers[i].pts[0], 0.98, 0.76), 0.75);
  }
  for (const f of h.fingers) {
    const p = f.pts;
    let e = limb(x, y, z, p[0], p[1], f.r * 1.04, f.r);
    e = smin(e, limb(x, y, z, p[1], p[2], f.r, f.r * 0.92), 0.12);
    e = smin(e, limb(x, y, z, p[2], p[3], f.r * 0.92, f.r * 0.74), 0.12);
    d = smin(d, e, 0.16);
  }
  const t = h.thumb;
  let e = limb(x, y, z, t[0], t[1], 1.0, 0.78);
  e = smin(e, limb(x, y, z, t[1], t[2], 0.78, 0.7), 0.2);
  e = smin(e, limb(x, y, z, t[2], t[3], 0.7, 0.5), 0.2);
  return smin(d, e, 0.5);
}
// the right hand reaches over the shin; its fingertips point at the earth
const RW = [-16.4, 12.9, 8.9];
const EARTH = makeHand({ wrist: RW, dir: [0.07, -0.2, 0.98], thumb: [1, 0.02, 0], palm: 4.2, len: 7.6, bend: [-0.72, -0.5, -0.1], thumbTo: [[0.8, 1.5, 0.0], [2.8, 2.75, -0.2], [4.6, 3.4, -0.6], [6.2, 3.5, -1.7]] });
// in meditation, as under the naga's hood, the right hand rests on the left instead
const MW = [-8.6, 13.9, 10.4];
const REST = makeHand({ wrist: MW, dir: [1, -0.1, 0.16], thumb: [0.1, 0.3, 1], palm: 4.3, len: 6.8, bend: [-0.02, -0.08, -0.1], thumbTo: [[0.9, 1.4, 0.1], [2.7, 2.55, 0.35], [4.5, 2.75, 0.6], [6.2, 2.3, 0.75]] });
let still = false;
// the left hand lies open in the lap, fingers towards the figure's right
const LW = [8.8, 11.9, 9.2];
const LH = makeHand({ wrist: LW, dir: [-1, -0.13, 0.2], thumb: [0.1, 0.24, 1], palm: 4.3, len: 6.8, bend: [0.02, 0.1, 0.12], thumbTo: [[0.9, 1.4, -0.1], [2.7, 2.55, -0.35], [4.5, 2.75, -0.6], [6.2, 2.3, -0.75]] });

// ---------------------------------------------------------------- body and robe
const SH = [13.1, 34.3, -1.2], RE = [-18.3, 21.6, 0.4], ELB = [-18.2, 20.6, -0.8], LE = [18.4, 21.4, -0.6];
function torso(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y, z, 0, 30.0, -0.9, 11.6, 9.4, 6.7);
  d = smin(d, ell(ax, y, z, 4.9, 30.6, 2.3, 5.2, 4.3, 3.9), 2.6); // breast
  d = smin(d, ell(x, y, z, 0, 18.5, -0.5, 9.7, 9.0, 6.7), 4.2);
  d = smin(d, ell(x, y, z, 0, 7, -2, 13.5, 7.6, 9.2), 4);
  d = smin(d, limb(ax, y, z, [1.5, 38.8, -1.5], [10.6, 35.0, -1.6], 3.7, 3.4), 3);
  return d;
}
function legs(x, y, z) {
  const a = limb(x, y, z, [-7, 5.9, -1], [-23, 5.2, 8.4], 6.2, 5.0);
  const b = limb(x, y, z, [-23, 5.2, 8.4], [4.5, 6.6, 14.2], 5.0, 3.5);
  const c = limb(x, y, z, [7, 5.9, -1], [23, 5.2, 8.4], 6.2, 5.0);
  const e = limb(x, y, z, [23, 5.0, 8.4], [-5, 3.0, 13.0], 4.9, 3.0);
  const lap = ell(x, y, z, 1, 6.2, 6.5, 14, 3.9, 8);
  return smin(smin(smin(a, b, 1.6), smin(c, e, 1.6), 1.4), lap, 1.6);
}
const ridge = (p) => {
  const t = p / (2 * PI) - floor(p / (2 * PI));
  return t < 0.68 ? step(0, 0.68, t) : 1 - step(0.68, 1, t); // soft climb, crisp fall
};
/** 0 on the edge of the robe across the chest, growing into the cloth */
function neckline(x, y, z) {
  const bx = x - 5.4, by = y - 38.9;
  return (12.4 * bx - 16.4 * by) / 20.56 + 1.5 * exp(-((x + 2) ** 2) / 60) - 0.4;
}
function robe(x, y, z, out) {
  const t = torso(x, y, z);
  const l = legs(x, y, z);
  if (min(t, l) > 12) return min(t, l) - 4;
  // left arm, wrapped to the wrist, with cloth falling from it to the thigh
  let arm = smin(limb(x, y, z, SH, LE, 4.1, 3.5), ell(x, y, z, SH[0] + 0.4, SH[1] - 0.2, SH[2], 4.2, 4.4, 4.2), 1.6);
  arm = smin(arm, limb(x, y, z, LE, [LW[0] + 1.6, LW[1] + 0.1, LW[2] - 0.5], 3.5, 2.35), 1.4);
  const fall = smin(limb(x, y, z, [19.0, 20.5, -1.6], [20.4, 8.5, -0.5], 3.1, 3.6), limb(x, y, z, [13.5, 16.0, 4.6], [14.5, 9.5, 5.6], 2.1, 2.9), 3.2);
  arm = smin(arm, fall, 2.2);
  const tl = smin(t, l, 3.2);
  const s = neckline(x, y, z);
  let body = smax(tl, 0.3 - s, 0.35);
  // ---- folds
  const onLegs = step(1.5, -1.5, l - t), up = clamp((y - 9) / 8);
  const wob = (noise(x * 0.09 + 7, y * 0.09) - 0.5) * 2.4;
  const ang = atan2(y - 42.5, x - 16.5);
  const chest = ridge(ang * 37 + wob) * step(1.4, 3.4, s) * mix(1, 0.35, step(3.5, 5.5, x));
  const shin = ridge((y * 0.95 - z * 0.62 + abs(x) * 0.13) * 2.75 + wob * 1.2);
  const knee = step(27, 21, hypot(x * 0.98, (z - 4) * 0.7));
  let fold = mix(chest * 0.95, shin * 0.6 * mix(0.45, 1, knee), onLegs * (1 - up * 0.6));
  body -= 0.34 + fold * step(0.2, 2.2, s);
  // the double hem along the edge
  body -= 0.3 * step(1.5, 1.2, abs(s - 0.95)) * step(0, 0.5, s) * (1 - onLegs) - 0.16 * exp(-((s - 1.95) ** 2) / 0.05);
  const sleeve = ridge((z * 0.82 + y * 0.34 - x * 0.22) * 2.5 + wob * 1.4) * 0.55;
  arm -= 0.2 + sleeve * step(0, 2.5, hypot(x - LW[0] - 1.2, y - LW[1], z - LW[2]) - 2.2);
  // cuff
  let d = smin(body, arm, 1.1);
  // the folded outer robe laid over the left shoulder, hanging to the lap in front and behind
  if (x > 2 && x < 14 && y > 13.5) {
    const cx = 8.7 + (y - 26) * 0.055, w = abs(x - cx) - 3.1;
    const pleat = ridge((x - cx) * 3.4) * 0.34;
    const hem = 15.2 + 0.7 * abs(((((x - cx) / 1.85) % 1) + 1) % 1 - 0.5);
    const strap = max(smin(tl, limb(x, y, z, SH, LE, 4.2, 3.6), 1.6) - 1.5 - pleat, w, hem - y);
    if (strap < d) (d = smin(d, strap, 0.2)), (out.s = 1);
    else d = smin(d, strap, 0.2);
  }
  // a small fan of pleats spreads on the seat in front of the ankles
  if (y < 4.2 && z > 11) {
    const r = hypot(x / 1.35, z - 12.2), a = atan2(x / 1.35, z - 12.2);
    const rim = 8.4 + 0.45 * cos(a * 22);
    const fan = max(r - rim, y - (0.55 + (8.9 - r) * 0.42 + (0.5 + 0.5 * cos(a * 22)) * 0.6), -y) * 0.8;
    d = smin(d, fan, 0.35);
  }
  return d;
}
function skin(x, y, z) {
  let d = torso(x, y, z);
  // collar bones and the line of the breast on the bare side
  d = smin(d, bow(x, y, z, [-1.6, 36.4, 4.2], [-6, 37.0, 4.0], [-11.5, 36.3, 0.4], 0.45, 0.5, 0.4), 1.5);
  const A = [-SH[0], SH[1], SH[2]];
  d = smin(d, ell(x, y, z, A[0] - 0.5, A[1] - 0.3, A[2], 4.3, 4.5, 4.3), 2.2);
  const el = still ? ELB : RE;
  let arm = limb(x, y, z, A, el, 4.0, 2.95);
  arm = smin(arm, limb(x, y, z, el, still ? MW : RW, 3.05, 1.72), 0.9);
  arm = smin(arm, handSD(still ? REST : EARTH, x, y, z), 0.8);
  d = smin(d, arm, 1.1);
  return d;
}
/** the right foot rests sole upward on the left thigh */
const toes = [0, 1, 2, 3, 4].map((i) => ({ a: [12.1 - i * 0.12, 10.5 - i * 0.28, 11.9 + i * 0.98], b: [15.6 - i * 0.42 - (i === 0 ? 0.1 : 0), 10.35 - i * 0.42, 11.6 + i * 1.04], r: i === 0 ? 0.72 : 0.56 - i * 0.02 }));
function foot(x, y, z) {
  if (x < 0 || y > 15 || z < 7) return 3;
  let d = ell(x, y, z, 5.1, 9.3, 14.5, 2.5, 1.9, 2.0); // heel
  d = smin(d, limb(x, y, z, [5.5, 9.2, 14.5], [11.4, 9.9, 13.4], 1.75, 1.55), 1.0);
  d = smin(d, ell(x, y, z, 11.4, 9.75, 13.7, 2.1, 1.35, 2.75), 0.9);
  for (const t of toes) d = smin(d, limb(x, y, z, t.a, t.b, t.r, t.r * 0.84), 0.14);
  return d;
}

/** distance to the whole figure; out.m names the surface */
// 0 skin, 1 curls, 2 band, 3 crease, 4 engraved line, 5 cloth, 6 outer robe, 7 hand and foot
export function figure(x, y, z, out) {
  out.m = 0;
  out.s = 0;
  let d = y > 31 ? head(x, y, z, out) : 99;
  if (y < 46) {
    const s = skin(x, y, z);
    if (d < 90) {
      const j = smin(d, s, 1.4);
      if (s < d) out.m = 0;
      d = j;
    } else if (s < d) (d = s), (out.m = 0);
    const r = robe(x, y, z, out);
    if (r < d) (d = r), (out.m = out.s ? 6 : 5);
    const h = min(handSD(LH, x, y, z), foot(x, y, z));
    if (h < d) (d = h), (out.m = 7);
  }
  return max(d, -y);
}

// ---------------------------------------------------------------- voxels
const FINE = [[-9, 37, -10, 9, 64, 10], [-21, 1, 8, -8, 16, 21], [-9, 9, 4, 18, 16, 19]]; // head, right hand, left hand and foot
const BOX = [-31, 0, -15, 31, 64, 24];
const inFine = (x, y, z) => FINE.some((b) => x > b[0] && y > b[1] && z > b[2] && x < b[3] && y < b[4] && z < b[5]);
const O = {};

function grid(b, s) {
  const nx = round((b[3] - b[0]) / s) + 2, ny = round((b[4] - b[1]) / s) + 2, nz = round((b[5] - b[2]) / s) + 2;
  const g = new Uint8Array(nx * ny * nz);
  const X = (i) => b[0] + (i - 0.5) * s, Y = (j) => b[1] + (j - 0.5) * s, Z = (k) => b[2] + (k - 0.5) * s;
  const B = 8, R = B * s * 0.87 + 1.4;
  for (let j0 = 0; j0 < ny; j0 += B) for (let k0 = 0; k0 < nz; k0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const d = figure(X(i0 + 3.5), Y(j0 + 3.5), Z(k0 + 3.5), O);
    if (d > R) continue;
    for (let j = j0; j < min(ny, j0 + B); j++) for (let k = k0; k < min(nz, k0 + B); k++) for (let i = i0; i < min(nx, i0 + B); i++) {
      if (d < -R || figure(X(i), Y(j), Z(k), O) < 0) g[i + nx * (k + nz * j)] = 1;
    }
  }
  return { b, s, nx, ny, nz, g, X, Y, Z, at: (x, y, z) => {
    const i = floor((x - b[0]) / s) + 1, j = floor((y - b[1]) / s) + 1, k = floor((z - b[2]) / s) + 1;
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : g[i + nx * (k + nz * j)];
  } };
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function build(body, fine, rest = false) {
  still = rest;
  const C = grid(BOX, body), F = FINE.map((b) => grid(b, fine));
  const solid = (x, y, z) => {
    for (const f of F) if (x > f.b[0] && y > f.b[1] && z > f.b[2] && x < f.b[3] && y < f.b[4] && z < f.b[5]) return f.at(x, y, z);
    return C.at(x, y, z);
  };
  const q = { pos: [], dir: [], size: [], nor: [], ao: [], mat: [] };
  const U = 16; // positions are stored in sixteenths
  const emit = (G, big) => {
    const { s } = G;
    for (let j = 1; j < G.ny - 1; j++) for (let k = 1; k < G.nz - 1; k++) for (let i = 1; i < G.nx - 1; i++) {
      if (!G.g[i + G.nx * (k + G.nz * j)]) continue;
      const x = G.X(i), y = G.Y(j), z = G.Z(k);
      if (big) { if (inFine(x, y, z)) continue; }
      else if (F.indexOf(G) !== F.findIndex((f) => x > f.b[0] && y > f.b[1] && z > f.b[2] && x < f.b[3] && y < f.b[4] && z < f.b[5])) continue;
      for (let f = 0; f < 6; f++) {
        const [dx, dy, dz] = DIRS[f];
        if (f === 3 && y < s) continue; // nobody sees the seat
        const nx = x + dx * s, ny = y + dy * s, nz = z + dz * s;
        if (big && inFine(nx, ny, nz)) {
          // next to finer voxels the face stays unless all of them are solid
          let all = 1;
          for (const a of [-0.25, 0.25]) for (const b of [-0.25, 0.25]) all &= solid(x + dx * s * 0.55 + (dx ? 0 : a * s), y + dy * s * 0.55 + (dy ? 0 : dx ? a * s : b * s), z + dz * s * 0.55 + (dz ? 0 : b * s));
          if (all) continue;
        } else if (big ? C.at(nx, ny, nz) : solid(nx, ny, nz)) continue;
        // shade with the sculpture's own normal, keeping a little of the facet
        const cx = x + dx * s * 0.5, cy = y + dy * s * 0.5, cz = z + dz * s * 0.5, e = big ? 0.2 : 0.09;
        figure(cx, cy, cz, O);
        const m = O.m;
        const a = figure(cx + e, cy - e, cz - e, O), b = figure(cx - e, cy - e, cz + e, O), c = figure(cx - e, cy + e, cz - e, O), d = figure(cx + e, cy + e, cz + e, O);
        let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
        const gl = hypot(gx, gy, gz) || 1;
        gx /= gl, gy /= gl, gz /= gl;
        if (gx * dx + gy * dy + gz * dz < -0.2) (gx = dx), (gy = dy), (gz = dz);
        let occ = 0, w = 1;
        for (const h of [0.28, 0.7, 1.5, 3.0]) {
          occ += w * max(0, h - figure(cx + gx * h, cy + gy * h, cz + gz * h, O)) / h;
          w *= 0.72;
        }
        const ao = clamp(1 - occ * 0.36);
        const N = norm([gx * 0.8 + dx * 0.2, gy * 0.8 + dy * 0.2, gz * 0.8 + dz * 0.2]);
        q.pos.push(round((x - s / 2) * U), round((y - s / 2) * U), round((z - s / 2) * U));
        q.dir.push(f);
        q.size.push(round(s * U));
        q.nor.push(round(N[0] * 127), round(N[1] * 127), round(N[2] * 127));
        q.ao.push(round(ao * 255));
        q.mat.push(m);
      }
    }
  };
  emit(C, true);
  for (const f of F) emit(f, false);
  return q;
}
/** header: count (u32), then one block per channel, so that it packs well */
export function pack(q) {
  const n = q.dir.length, b = Buffer.alloc(4 + n * 13);
  b.writeUInt32LE(n, 0);
  let o = 4;
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++, o += 2) b.writeInt16LE(q.pos[i * 3 + c], o);
  for (let i = 0; i < n; i++) b[o++] = q.dir[i];
  for (let i = 0; i < n; i++) b[o++] = q.size[i];
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) b.writeInt8(q.nor[i * 3 + c], o++);
  for (let i = 0; i < n; i++) b[o++] = q.ao[i];
  for (let i = 0; i < n; i++) b[o++] = q.mat[i];
  return gzipSync(b, { level: 9 });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../models/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  const jobs = process.argv[2] === 'low' ? [['buddha-low', 0.5, 0.25]] : [['buddha', 0.25, 0.125], ['buddha-low', 0.5, 0.25], ['mucalinda', 0.5, 0.5, true]];
  for (const [name, a, b, rest] of jobs) {
    const t = Date.now(), q = build(a, b, rest), z = pack(q);
    writeFileSync(`${dir}${name}.bin.gz`, z);
    console.log(name, q.dir.length, 'faces', (z.length / 1e6).toFixed(2), 'MB', Date.now() - t, 'ms');
  }
}
