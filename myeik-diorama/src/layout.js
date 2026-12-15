// Where everything lies: the islands of the archipelago, the shelves and the deep floor of the
// Andaman Sea, sandbars that only show at low tide. Pure functions, no three.js, so the layout
// can also be drawn as a map by a script. One world unit is two voxels of the land.
import { fbm, noise2, smooth, clamp, mix } from './noise.js';

export const WORLD = 320, LO = -160, HI = 160;
export const SEA = 0; // mean sea level; the tide moves it by up to TIDE either way
export const TIDE = 2.2;
export const FLOOR = -62; // the bottom of the slab
export const DEEP = -50; // the open floor

// a: half length along the rotated x axis, b: across; peak: highest land; beach: how wide the
// sand is; drop: how fast the shore falls away under water (small = shelving beach)
export const ISLES = {
  main: { x: 0, z: 2, a: 58, b: 50, rot: 0.32, peak: 5, beach: 5, drop: 0.55, seed: 3 },
  forest: { x: -121, z: 6, a: 40, b: 76, rot: 0.08, peak: 46, beach: 3, drop: 0.7, seed: 11 },
  beach: { x: 8, z: -116, a: 72, b: 32, rot: -0.12, peak: 8, beach: 13, drop: 0.32, seed: 21 },
  light: { x: -122, z: -124, a: 28, b: 26, rot: 0.5, peak: 24, beach: 0, drop: 1.6, seed: 31 },
  islet: { x: 120, z: -118, a: 24, b: 19, rot: 0.7, peak: 5, beach: 7, drop: 0.36, seed: 41 },
  coral: { x: 118, z: -4, a: 20, b: 17, rot: 0.2, peak: 4.5, beach: 8, drop: 0.3, seed: 51 },
  pearl: { x: 50, z: 118, a: 27, b: 20, rot: -0.4, peak: 11, beach: 4, drop: 0.6, seed: 61 },
  rock1: { x: -54, z: -72, a: 9, b: 7, rot: 0.6, peak: 9, beach: 1, drop: 1.1, seed: 81 },
  rock2: { x: 66, z: -64, a: 11, b: 8, rot: -0.3, peak: 6, beach: 3, drop: 0.7, seed: 91 },
  mangrove: { x: -118, z: 118, a: 30, b: 24, rot: 0.3, peak: 4, beach: 2, drop: 0.45, seed: 71 },
};
// the hill behind the town, with its pagoda
export const HILL = { x: -32, z: -16, r: 30, h: 20 };
export const PAGODA = { x: -34, z: -18 };
export const LIGHTHOUSE = { x: -126, z: -128 };
// the fishing harbour opens to the south-east, towards the deep water
export const HARBOR = { x: 40, z: 40, r: 21 };
export const PEARL_BAY = { x: -4, z: 120, a: 34, b: 24 };
export const REEF = { x: 112, z: 6, r: 50 };
export const WRECK = { x: 80, z: 82, yaw: 0.6 };
export const CAVE = { x: 118, z: 60 };
export const TRENCH = [[52, 160], [92, 100], [160, 70]];
export const BARS = [[[72, -122], [106, -120]], [[-80, -118], [-96, -124]], [[44, 86], [52, 104]]]; // sandbars for low tide
export const FALLS = { x: -95, z: 18, top: 30 }; // where the stream leaves the forest

function local(I, x, z) {
  const dx = x - I.x, dz = z - I.z, c = Math.cos(I.rot), s = Math.sin(I.rot);
  return [dx * c + dz * s, -dx * s + dz * c];
}
/** signed distance to an island's shore, ragged by noise; negative on land */
export function isleSD(I, x, z) {
  const [u, v] = local(I, x, z);
  const r = Math.hypot(u / I.a, v / I.b), m = Math.min(I.a, I.b);
  const n = (fbm(x / 22, z / 22, I.seed, 3) - 0.5) * 0.42 + (noise2(x / 7, z / 7, I.seed + 5) - 0.5) * 0.08;
  return (r - 1 + n) * m;
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(0, 1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function lineDist(x, z, pts) {
  let d = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
  return d;
}
/** the stream on the forest island: from the spring, over the falls, into the strait */
export const STREAM = [[-130, -18], [-120, -6], [-110, 8], [-101, 16], [-92, 20]];

/** land height of one island where it is land, else its underwater shelf */
function isleHeight(k, I, x, z) {
  const d = isleSD(I, x, z);
  if (d > 0) {
    // the shelf: shallow sand round a beach, steep rock under cliffs
    const shelf = -0.9 - d * I.drop - Math.max(0, d - 12) * I.drop * 0.6;
    return shelf + (fbm(x / 9, z / 9, I.seed + 9, 2) - 0.5) * 1.4;
  }
  const t = -d; // depth inland
  let h;
  if (k === 'main') {
    // a low terrace for the town, the hill behind it
    h = mix(0.6, 3.5, smooth(0, 7, t));
    const hl = Math.hypot(x - HILL.x, (z - HILL.z) * 1.15);
    h = Math.max(h, 3.5 + HILL.h * Math.pow(smooth(HILL.r, 0, hl), 1.3) * (0.85 + fbm(x / 12, z / 12, 7, 2) * 0.3));
    // a flat crown for the pagoda
    if (Math.hypot(x - PAGODA.x, z - PAGODA.z) < 7) h = Math.max(h, 22);
    // the harbour: a round bay bitten out of the south-east shore
    const hb = Math.hypot(x - HARBOR.x, z - HARBOR.z);
    if (hb < HARBOR.r + 5) h = Math.min(h, mix(-4.5, h, smooth(HARBOR.r - 4, HARBOR.r + 4, hb)));
  } else if (k === 'forest') {
    const ridge = smooth(0, 34, t) ** 0.8;
    h = 1 + ridge * (I.peak - 1) * (0.7 + fbm(x / 16, z / 16, 13, 3) * 0.55);
    h = Math.min(h, I.peak + 4);
    // the stream cuts a valley and drops over the falls into the sea
    const s = lineDist(x, z, STREAM);
    if (s < 7) h = Math.min(h, mix(h, 2 + Math.max(0, (FALLS.x - x) * -0.0) + h * 0.55, smooth(7, 2, s)));
  } else if (k === 'light') {
    h = Math.min(I.peak, 4 + smooth(0, 5, t) * 16 + smooth(5, 20, t) * 6);
  } else {
    // low sandy islands with a green middle
    const sand = I.beach;
    h = mix(0.4, 2.2, smooth(0, sand, t)) + smooth(sand, sand + 18, t) * (I.peak - 2.2) * (0.8 + fbm(x / 10, z / 10, I.seed, 2) * 0.4);
  }
  return h;
}

/** height of the land or the sea floor at x, z (world units, before snapping) */
export function rawHeight(x, z) {
  // the open floor: long dunes of sand, a trench running out to the deep
  let h = DEEP + 6 + (fbm(x / 40, z / 40, 1, 3) - 0.5) * 10 + (noise2(x / 9, z / 13, 2) - 0.5) * 2;
  const tr = lineDist(x, z, TRENCH);
  h -= smooth(26, 4, tr) * 8;
  // the inner seas are shallower
  const inner = smooth(120, 60, Math.hypot((x + 20) * 0.9, z + 20));
  h = mix(h, -22 + (fbm(x / 20, z / 20, 4, 2) - 0.5) * 6, inner * 0.65);
  for (const k in ISLES) h = Math.max(h, isleHeight(k, ISLES[k], x, z));
  const hb = Math.hypot(x - HARBOR.x, z - HARBOR.z);
  if (hb < HARBOR.r) h = Math.min(h, mix(-5, h, smooth(HARBOR.r - 6, HARBOR.r, hb)));
  // the pearl bay: calm, sheltered and of even depth
  const pb = Math.hypot((x - PEARL_BAY.x) / PEARL_BAY.a, (z - PEARL_BAY.z) / PEARL_BAY.b);
  if (pb < 1.25 && h < 0) h = mix(h, -13 + noise2(x / 6, z / 6, 8) * 1.5, smooth(1.25, 0.8, pb));
  // the reef: a shallow plateau round the coral island, a lagoon inside its rim
  const rr = Math.hypot(x - REEF.x, (z - REEF.z) * 1.08);
  if (rr < REEF.r && h < -1) {
    const plate = -7 + (fbm(x / 8, z / 8, 52, 3) - 0.5) * 5 - smooth(24, 34, rr) * smooth(44, 34, rr) * -2.5 + smooth(20, 26, rr) * smooth(32, 26, rr) * -3;
    h = mix(h, Math.max(h, plate), smooth(REEF.r, REEF.r - 10, rr));
  }
  // sandbars that rise out of the water at low tide
  for (const [a, b] of BARS) {
    const d = segDist(x, z, a, b);
    if (d < 9) h = Math.max(h, -1.2 - d * d * 0.05 + (noise2(x / 5, z / 5, 3) - 0.5) * 0.6);
  }
  // keep the slab's rim in deep water so the cut through the sea stays clear
  const rim = Math.min(x - LO, HI - x, z - LO, HI - z);
  if (rim < 14 && h > -6) h = mix(-8, h, smooth(4, 14, rim));
  return h;
}
/** snapped to the half-unit voxel grid */
export const height = (x, z) => Math.round(rawHeight(x, z) * 2) / 2;

/** which island a point belongs to, or null */
export function isleAt(x, z, margin = 0) {
  for (const k in ISLES) if (isleSD(ISLES[k], x, z) < margin) return k;
  return null;
}

// surface kinds, for painting
export const K = { DEEP: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4, TOWN: 5, ROAD: 6, MUD: 7, REEF: 8, WEED: 9, CLIFF: 10, LAGOON: 11, SHELL: 12, STREAM: 13 };
/** what the surface is made of at x, z, given its height h */
export function kind(x, z, h) {
  if (h < -1.6) {
    const rr = Math.hypot(x - REEF.x, (z - REEF.z) * 1.08);
    if (rr < REEF.r - 4 && h > -14) return rr > 22 && rr < 30 && h < -8 ? K.LAGOON : K.REEF;
    const pb = Math.hypot((x - PEARL_BAY.x) / PEARL_BAY.a, (z - PEARL_BAY.z) / PEARL_BAY.b);
    if (h > -18 && fbm(x / 14, z / 14, 66, 2) > 0.66) return K.WEED; // meadows of seagrass
    if (pb < 1 && noise2(x / 3, z / 3, 9) > 0.72) return K.SHELL;
    return K.DEEP;
  }
  const k = isleAt(x, z, 0.5);
  if (!k || h < 1.1) return k === 'mangrove' ? K.MUD : K.SAND;
  const I = ISLES[k], t = -isleSD(I, x, z);
  if (k === 'forest') {
    if (lineDist(x, z, STREAM) < 2.4) return K.STREAM;
    if (t < I.beach + 1) return K.SAND;
    return h > 30 && noise2(x / 5, z / 5, 3) > 0.62 ? K.ROCK : K.FOREST;
  }
  if (k === 'light') return t < 3 ? K.CLIFF : h > 18 ? K.GRASS : K.ROCK;
  if (k === 'mangrove') return t < 6 ? K.MUD : K.FOREST;
  if (k === 'main') {
    if (t < 4) return K.SAND;
    if (h > 9) return Math.hypot(x - PAGODA.x, z - PAGODA.z) < 8 ? K.TOWN : K.FOREST;
    return K.TOWN;
  }
  if (t < I.beach) return K.SAND;
  return K.GRASS;
}
