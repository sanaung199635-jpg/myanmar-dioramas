// Where everything lies. Seen from the default view the back corner of the slab is the high
// north: a range of snow peaks. The Mali Kha comes down from the upper left, the N'Mai Kha from
// the upper right through a rocky gorge; they meet at Myitsone in the middle and leave as the
// Ayeyarwady through the front-left edge. The Manau ground and the Kachin village lie on the
// left, the jade market on the right, the town, the station and the bridge in front.
// Pure functions, no three.js. One world unit is two voxels of the land.
import { fbm, noise2, smooth, clamp, mix } from './noise.js';

export const WORLD = 320, LO = -160, HI = 160;
export const SEA = 0; // mean level of the rivers; the seasons move it by up to TIDE either way
export const TIDE = 2.6;
export const FLOOR = -40; // the bottom of the slab
export const DEEP = -18;

// ---------------------------------------------------------------- the rivers
// control points: x, z, half width, depth. Smoothed into a dense line below.
const RAW = {
  mali: [[-176, -18, 17, 11], [-140, -26, 18, 11], [-106, -32, 19, 12], [-76, -22, 19, 13], [-48, -8, 19, 13], [-18, 0, 20, 14]],
  nmai: [[-16, -176, 12, 10], [-22, -140, 12, 10], [-32, -106, 13, 11], [-22, -76, 13, 12], [-8, -48, 14, 13], [0, -18, 16, 14]],
  aye: [[-6, -6, 26, 15], [12, 16, 27, 16], [30, 46, 28, 17], [42, 82, 29, 17], [50, 122, 29, 17], [54, 176, 29, 17]],
};
function catmull(pts, per = 8) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts.at(-1).slice());
  return out;
}
export const RIVERS = {};
for (const k in RAW) {
  const p = catmull(RAW[k]);
  let s = 0;
  RIVERS[k] = p.map((q, i) => ((s += i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), { x: q[0], z: q[1], w: q[2], d: q[3], s }));
}
// how fast each river runs (world units per second at its middle) and its colour index
export const FLOW = { mali: 2.2, nmai: 3.4, aye: 1.7 };
export const CONFLUENCE = { x: -4, z: -4 };

/** nearest point of a river: distance to its middle line, half width, depth, the direction
 *  it runs and how far along it is */
export function onRiver(R, x, z) {
  let best = 1e9, bi = 0, bt = 0;
  for (let i = 0; i + 1 < R.length; i++) {
    const a = R[i], b = R[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = clamp(0, 1, ((x - a.x) * dx + (z - a.z) * dz) / l2), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) (best = d), (bi = i), (bt = t);
  }
  const a = R[bi], b = R[bi + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
  // which side of the middle line: positive to the right of the flow
  const side = Math.sign((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) || 1;
  return { d: best, side, w: mix(a.w, b.w, bt), dep: mix(a.d, b.d, bt), dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, s: mix(a.s, b.s, bt), i: bi };
}
// Distances to the rivers, streams and railway on a grid of one unit, read back with bilinear
// filtering: exact enough for distance fields and far faster than walking every line.
const FN = WORLD + 1, FIELD = {};
function fieldOf(key, fn) {
  if (FIELD[key]) return FIELD[key];
  const n = fn(0, 0).length, a = new Float32Array(FN * FN * n);
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) a.set(fn(i + LO, j + LO), (i + j * FN) * n);
  return (FIELD[key] = { a, n });
}
function sample(F, x, z, out) {
  const fx = clamp(0, FN - 1.001, x - LO), fz = clamp(0, FN - 1.001, z - LO), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = F.n, a = F.a;
  const o = (i + j * FN) * n, o1 = o + n, o2 = o + FN * n, o3 = o2 + n;
  for (let k = 0; k < n; k++) out[k] = (a[o + k] * (1 - u) + a[o1 + k] * u) * (1 - v) + (a[o2 + k] * (1 - u) + a[o3 + k] * u) * v;
  return out;
}
const tmp = new Float32Array(8);
const riverField = (k) => fieldOf(k, (x, z) => {
  const r = onRiver(RIVERS[k], x, z);
  return [r.d, r.w, r.dep, r.dx, r.dz, r.s, r.d * r.side];
});
/** nearest point of one river, from the grid */
export function riverAt(k, x, z) {
  const t = sample(riverField(k), x, z, tmp);
  return { k, d: t[0], w: t[1], dep: t[2], dx: t[3], dz: t[4], s: t[5], e: t[0] - t[1], lat: t[6] };
}
/** the river nearest to x, z, with its name */
export function nearestRiver(x, z) {
  let best = null;
  for (const k in RIVERS) {
    const r = riverAt(k, x, z);
    if (!best || r.e < best.e) best = r;
  }
  return best;
}
const lineField = (key, lines) => fieldOf(key, (x, z) => [Math.min(...lines.map((l) => lineDist(x, z, l)))]);
export const streamDist = (x, z) => sample(lineField('streams', STREAMS), x, z, tmp)[0];
// the railway: distance to the line and how far along it, and the level of its bed
const railField = () => fieldOf('rail', (x, z) => {
  let best = 1e9, bs = 0, s0 = 0;
  for (let i = 0; i + 1 < RAIL.length; i++) {
    const a = RAIL[i], b = RAIL[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const t = clamp(0, 1, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best) (best = d), (bs = s0 + t * l);
    s0 += l;
  }
  return [best, bs];
});
export const railDist = (x, z) => sample(railField(), x, z, tmp)[0];
export const railS = (x, z) => sample(railField(), x, z, tmp)[1];
let PROFILE = null;
/** points along the line, one unit apart, with the level of the bed: the ground smoothed into
 *  an easy grade; inside the hill before the tunnel mouth it keeps the level of the mouth */
export function railProfile() {
  if (PROFILE) return PROFILE;
  const pts = [];
  let s = 0;
  for (let i = 0; i + 1 < RAIL.length; i++) {
    const [a, b] = [RAIL[i], RAIL[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d < L; d += 1) pts.push({ x: a[0] + ((b[0] - a[0]) * d) / L, z: a[1] + ((b[1] - a[1]) * d) / L, s: s + d });
    s += L;
  }
  pts.push({ x: RAIL.at(-1)[0], z: RAIL.at(-1)[1], s });
  const raw = pts.map((p) => Math.max(landHeight(p.x, p.z, true), SEA + TIDE + 1.4));
  let lvl = raw.map((_, i) => {
    let t = 0, n = 0;
    for (let k = -22; k <= 22; k++) (t += raw[Math.min(raw.length - 1, Math.max(0, i + k))]), n++;
    return Math.min(22, t / n);
  });
  const mouth = pts.findIndex((p) => p.z > PORTAL_Z);
  lvl = lvl.map((y, i) => (i < mouth ? lvl[mouth] : y));
  PROFILE = { pts, lvl, mouth };
  return PROFILE;
}
export function railLevel(s) {
  const P = railProfile(), i = clamp(0, P.lvl.length - 1.001, s), k = Math.floor(i);
  return mix(P.lvl[k], P.lvl[Math.min(P.lvl.length - 1, k + 1)], i - k);
}

// ---------------------------------------------------------------- places
// the Manau ground on the left bank of the Mali Kha, the village behind it towards the left
export const MANAU = { x: -62, z: 46, r: 26 };
export const VILLAGE = { x: -118, z: 66, r: 40 };
export const FIELDS = { x: -104, z: 128, a: 46, b: 26 };
// the jade market on a terrace on the right, between the N'Mai Kha and the forest hills
export const JADE = { x: 52, z: -44, a: 30, b: 22 };
// the town on the east bank of the Ayeyarwady, in front
export const TOWN = { x: 108, z: 82, a: 50, b: 62 };
export const STATION = { x: 116, z: 28 };
export const BRIDGE = { x0: 18, z0: 86, x1: 82, z1: 76 }; // across the Ayeyarwady
export const PEAK = { x: -118, z: -122 }; // the main snow peak
export const PEBBLES = { x: -26, z: -26, r: 26 }; // the great shingle bank at the confluence
export const LOOKOUT = { x: -70, z: -96 }; // a wooden platform high on the range
// streams that leave the mountains over a fall into the rivers: [x, z] from spring to mouth
export const STREAMS = [
  [[-122, -88], [-112, -76], [-102, -62], [-96, -54]],
  [[-82, -138], [-70, -126], [-58, -116], [-48, -110]],
  [[118, -128], [104, -106], [88, -86], [74, -70], [56, -76], [40, -86], [28, -94]],
];
export const FALLS = [
  { x: -99, z: -58, top: 16, s: 0 },
  { x: -52, z: -112, top: 18, s: 1 },
];
// the railway: out of a tunnel in the forest hills, over a viaduct, past the jade market and into
// the station, then on through the town and into a tunnel again
export const RAIL = [[92, -164], [96, -130], [104, -96], [108, -64], [112, -30], [116, 4], [117, 28], [118, 48]];
export const PORTAL_Z = -138; // the line comes out of the hill here

function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(0, 1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export function lineDist(x, z, pts) {
  let d = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
  return d;
}
const ell = (P, x, z) => Math.hypot((x - P.x) / (P.a || P.r), (z - P.z) / (P.b || P.r));

/** height of the land before the rivers cut through it */
function landHeight(x, z, noRail = false) {
  // the valley floor: low terraces of grass and paddy
  let h = 3.2 + (fbm(x / 46, z / 46, 1, 3) - 0.5) * 3 + (noise2(x / 13, z / 13, 2) - 0.5) * 0.8;
  // the range: highest in the back corner, a ridged crest along the two back edges
  const back = -(x + z), edge = Math.min(x - LO, z - LO);
  const m = smooth(-10, 210, back) ** 1.35 * 1.1 + smooth(46, 6, edge) * 0.35 * smooth(-120, 30, back);
  const ridge = 1 - Math.abs(fbm(x / 34, z / 34, 5, 4) * 2 - 1);
  const rough = fbm(x / 11, z / 11, 6, 3);
  h += m * (22 + ridge * 22 + rough * 7);
  const pk = Math.hypot(x - PEAK.x, z - PEAK.z);
  h += smooth(58, 0, pk) ** 1.5 * 30;
  // the summit itself: a pyramid of four faces and sharp ridges, like the high Kachin peaks
  const ux = (x - PEAK.x) * 0.92 + (z - PEAK.z) * 0.39, uz = -(x - PEAK.x) * 0.39 + (z - PEAK.z) * 0.92;
  h += smooth(34, 0, Math.abs(ux) + Math.abs(uz) * 1.15) ** 1.15 * 26;
  h += smooth(40, 0, Math.hypot(x + 60, z + 140)) ** 1.5 * 12 + smooth(38, 0, Math.hypot(x + 148, z + 52)) ** 1.5 * 10;
  h = h > 60 ? 60 + (h - 60) * 0.7 : h;
  // forest hills on the right and in the left corner
  const right = smooth(110, 20, Math.hypot((x - 120) * 0.8, z + 110));
  h += right * (12 + fbm(x / 18, z / 18, 9, 3) * 22);
  const left = smooth(70, 10, Math.hypot(x + 150, (z - 150) * 0.9));
  h += left * (8 + fbm(x / 16, z / 16, 10, 3) * 14);
  // flat ground for the Manau, the village, the fields, the jade terrace and the town
  const flat = (P, k, y) => (h = mix(h, y, smooth(k, 0.75, ell(P, x, z))));
  flat(MANAU, 1.25, 4);
  flat({ x: VILLAGE.x, z: VILLAGE.z, r: VILLAGE.r }, 1.3, 5.5 + (fbm(x / 20, z / 20, 4, 2) - 0.5) * 2);
  // the fields step up the slope behind them as terraces
  {
    const w = smooth(1.25, 0.8, ell(FIELDS, x, z));
    if (w > 0) {
      const up = Math.max(0, h - 3.4) * 0.55, step = 1.5;
      h = mix(h, 3.4 + Math.floor(up / step + fbm(x / 30, z / 30, 21, 2) * 0.3) * step, w);
    }
  }
  flat(JADE, 1.35, 6.5);
  flat(TOWN, 1.15, 3.6);
  flat({ x: STATION.x, z: STATION.z, r: 18 }, 1.3, 3.8);
  // the streams cut their own valleys
  const sd = streamDist(x, z);
  if (sd < 14) h = mix(h, Math.min(h, 2 + h * 0.62), smooth(14, 2, sd));
  // the railway runs on an even bed, through cuttings and over fills; the stream valley it
  // crosses on a trestle, and the hill it enters through a tunnel, are left as they are
  if (!noRail) {
    const rd = railDist(x, z);
    if (rd < 8) {
      const w = smooth(8, 3.2, rd) * smooth(PORTAL_Z - 4, PORTAL_Z + 4, z) * smooth(4, 11, sd);
      if (w > 0) h = mix(h, railLevel(railS(x, z)) - 0.4, w);
    }
  }
  return h;
}

/** height of the land, the shingle or the river bed at x, z (world units, before snapping) */
export function rawHeight(x, z) {
  let h = landHeight(x, z);
  const r = nearestRiver(x, z);
  // the higher the land, the wider the valley the river has cut into it
  const valley = (r.k === 'nmai' ? 5 : r.k === 'mali' ? 16 : 12) + Math.max(0, h - 12) * (r.k === 'nmai' ? 0.4 : 0.35);
  if (r.e < valley) {
    // banks: the land falls to a strip of shingle just above the water
    const bank = 1.1 + (noise2(x / 6, z / 6, 3) - 0.5) * 0.8;
    h = mix(bank, h, smooth(0, valley, r.e) ** (r.k === 'nmai' ? 0.45 : 1));
  }
  // the bed: deepest in the middle, a shelf of shingle along each side; where two rivers
  // overlap the deeper of the two wins, so no shelf juts out into the other's channel
  let bed = 99;
  for (const k in RIVERS) {
    const q = k === r.k ? r : riverAt(k, x, z);
    if (q.d > q.w) continue;
    const t = clamp(0, 1, q.d / q.w);
    bed = Math.min(bed, mix(-q.dep * (1 - t * t) ** 0.8, -0.8, smooth(0.62, 1.0, t)));
  }
  if (bed < 99) h = Math.min(h, bed + (fbm(x / 7, z / 7, 7, 2) - 0.5) * 2.2);
  // the great shingle bank at Myitsone: bars that dry out when the water is low
  const pb = Math.hypot(x - PEBBLES.x, z - PEBBLES.z);
  if (pb < PEBBLES.r && h > 0.4) h = mix(h, 0.5 + smooth(PEBBLES.r * 0.2, PEBBLES.r, pb) * 1.6 + (fbm(x / 8, z / 8, 15, 2) - 0.5) * 1.4, smooth(PEBBLES.r, PEBBLES.r * 0.55, pb));
  if (pb < PEBBLES.r) {
    const bar = -1.6 + smooth(PEBBLES.r, 6, pb) * 2.6 + (fbm(x / 9, z / 9, 12, 2) - 0.5) * 2.4;
    if (bed > -2.6) h = Math.max(h, mix(h, bar, smooth(PEBBLES.r, PEBBLES.r - 10, pb)));
  }
  // where the rivers meet: one pool, a little deeper, with an eddy
  const cf = Math.hypot(x - CONFLUENCE.x, z - CONFLUENCE.z);
  if (cf < 20) h = Math.min(h, mix(-16 + (fbm(x / 6, z / 6, 14, 2) - 0.5) * 3, h, smooth(6, 20, cf)));
  return h;
}
/** snapped to the half-unit voxel grid */
export const height = (x, z) => Math.round(rawHeight(x, z) * 2) / 2;

// surface kinds, for painting
export const K = { BED: 0, SHINGLE: 1, GRASS: 2, FOREST: 3, ROCK: 4, TOWN: 5, ROAD: 6, MUD: 7, SNOW: 8, PADDY: 9, CLIFF: 10, PLAZA: 11, SAND: 12, STREAM: 13, PINE: 14, MEADOW: 15 };
/** what the surface is made of at x, z, given its height h */
export function kind(x, z, h, steep = 0) {
  const r = nearestRiver(x, z);
  if (r.e < 0 && h < 0.6) {
    if (h < -6) return K.BED;
    return K.SHINGLE;
  }
  if (h < 2.4 && Math.hypot(x - PEBBLES.x, z - PEBBLES.z) < PEBBLES.r) return K.SHINGLE;
  if (h < 1.9 && r.e < 6) return r.k === 'aye' && noise2(x / 9, z / 9, 4) > 0.6 ? K.SAND : K.SHINGLE;
  if (streamDist(x, z) < 2.2) return K.STREAM;
  if (h > 58 + noise2(x / 9, z / 9, 8) * 9) return K.SNOW;
  if (h > 44 + noise2(x / 7, z / 7, 9) * 8) return steep > 1.4 ? K.CLIFF : K.ROCK;
  if (steep > 1.7) return K.CLIFF;
  if (ell(MANAU, x, z) < 1) return K.PLAZA;
  if (ell(TOWN, x, z) < 1 || Math.hypot(x - STATION.x, z - STATION.z) < 16) return K.TOWN;
  if (ell(JADE, x, z) < 1) return K.TOWN;
  if (ell(FIELDS, x, z) < 1) return K.PADDY;
  if (h > 30) return K.PINE;
  if (ell({ x: VILLAGE.x, z: VILLAGE.z, r: VILLAGE.r }, x, z) < 1) return K.MEADOW;
  return fbm(x / 20, z / 20, 13, 2) > 0.62 && h < 12 ? K.GRASS : K.FOREST;
}
