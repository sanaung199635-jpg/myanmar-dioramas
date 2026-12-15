// The builder's kit of Myitkyina and the Kachin hills: stilt houses and long houses of timber and
// bamboo under deep thatch, granaries, the painted Manau posts, the low painted town of the plain
// with its church, pagoda and clock tower, the station, the jade stalls. Every shape draws into a
// Vox grid at a quarter unit per voxel unless said otherwise.
import { pal, Vox, GLOW, rng, hash2 } from './voxel.js';

export const C = {
  // timber, bamboo, thatch
  teak: pal('#8a5c3a'), teakD: pal('#6a4128'), teakL: pal('#a5744b'), plank: pal('#b08a62'), plankD: pal('#8f6c4a'), post: pal('#5e4330'), postD: pal('#47321f'),
  bamboo: pal('#d6bf86'), bambooD: pal('#bfa46a'), bambooG: pal('#a9b86a'), weave: pal('#cdb27a'), weaveD: pal('#b39660'),
  thatch: pal('#b08d4e'), thatchD: pal('#957440'), thatchL: pal('#c7a464'), thatchG: pal('#8e8650'),
  skull: pal('#efe7d6', { s: 0.3 }), horn: pal('#3a332c'),
  // Kachin colours
  kred: pal('#b82532'), kredD: pal('#8f1c27'), kblack: pal('#202326'), kivory: pal('#f5ebd8'), kgold: pal('#d5a54b', { m: 0.5 }), kblue: pal('#315d89'), kgreen: pal('#32704c'), kyellow: pal('#e3b23c'),
  silver: pal('#d6d9dc', { m: 0.8 }),
  // town walls and roofs
  wPink: pal('#eeb8b0'), wMint: pal('#b4dcc4'), wLemon: pal('#f1d98e'), wSky: pal('#b2d2e8'), wWhite: pal('#f3eee2'), wPeach: pal('#f0c49c'), wLilac: pal('#cdbfe0'), wSage: pal('#c4cfa0'),
  rRed: pal('#b5483a'), rRedD: pal('#933a2f'), rBlue: pal('#3f6a9a'), rBlueD: pal('#33577f'), rGreen: pal('#4b7d55'), rGreenD: pal('#3c6645'), tin: pal('#a8acae', { m: 0.35 }), tinD: pal('#8b9093', { m: 0.35 }), rust: pal('#9a5a34'),
  trim: pal('#f8f4ea'), dark: pal('#3a3029'), glass: pal('#5c7480'), stone: pal('#b8b2a6'), stoneD: pal('#99938a'), conc: pal('#c9c4b8'), concD: pal('#aaa59a'),
  win: pal('#ffd48a', { e: 0.9, g: GLOW.WINDOW }), lamp: pal('#ffe1a0', { e: 1, g: GLOW.LAMP }), lantR: pal('#ff6a4a', { e: 0.9, g: GLOW.FEST }), lantY: pal('#ffd060', { e: 0.9, g: GLOW.FEST }),
  lantG: pal('#7ff0a0', { e: 0.9, g: GLOW.FEST }), lantB: pal('#7ab8ff', { e: 0.9, g: GLOW.FEST }), fire: pal('#ff8a3a', { e: 1, g: GLOW.FLAME, s: 0 }),
  // gold and stupa
  gold: pal('#e2b85a', { m: 0.65 }), goldL: pal('#f6d684', { m: 0.65 }), goldD: pal('#c0913c', { m: 0.6 }), stupa: pal('#f6f2e8'),
  // jade and stones
  jade1: pal('#2f9e5a', { m: 0.1 }), jade2: pal('#58c27e', { m: 0.1 }), jade3: pal('#9fe0a8', { m: 0.1 }), jadeV: pal('#b9a2d8', { m: 0.1 }), jadeW: pal('#e8efe6', { m: 0.1 }),
  rough: pal('#8d877c'), roughD: pal('#6f6a61'), roughY: pal('#b59a66'), roughB: pal('#4a4642'),
  // goods
  tarpR: pal('#cf4a3e'), tarpB: pal('#3c7fc0'), tarpG: pal('#4aa070'), tarpY: pal('#e8c040'), tarpW: pal('#efe8da'),
  basket: pal('#c49a5c'), basketD: pal('#a57c44'), banana: pal('#f2d040'), mango: pal('#f0a02e'), melon: pal('#5c9a3c'), orange: pal('#f08a2e'), pomelo: pal('#c8d860'), chili: pal('#d0402e'),
  cloth1: pal('#b82532'), cloth2: pal('#315d89'), cloth3: pal('#32704c'), cloth4: pal('#e3b23c'), cloth5: pal('#202326'),
  wheel: pal('#2a2626'), chrome: pal('#c9ccd0', { m: 0.7 }), steel: pal('#7a8a96', { m: 0.6 }), steelD: pal('#5c6a74', { m: 0.6 }), rail: pal('#8a8a88', { m: 0.7 }), sleeper: pal('#5a4a3a'),
  white: pal('#f4efe4'), cross: pal('#f8f4ea', { e: 0.5, g: GLOW.TEMPLE }), clockF: pal('#fff6dc', { e: 0.6, g: GLOW.TEMPLE }),
  smoke: pal('#6a6460'), soil: pal('#7d5a3a'), hay: pal('#d8bd6a'), wood: pal('#7a5a3a'), woodD: pal('#5a3f28'),
};
const WALLS = [C.wPink, C.wMint, C.wLemon, C.wSky, C.wWhite, C.wPeach, C.wLilac, C.wSage];
const ROOFS = [[C.rRed, C.rRedD], [C.rBlue, C.rBlueD], [C.rGreen, C.rGreenD], [C.tin, C.tinD]];
export { WALLS, ROOFS };

/** a steep roof of thatch along x, its eaves hanging low; layered so the straw shows in bands */
export function thatchRoof(v, x0, x1, z0, z1, y, rise = 1, over = 3, hip = false) {
  const half = (z1 - z0 + 1) / 2 + over, mid = (z0 + z1) / 2;
  for (let z = Math.floor(mid - half); z <= Math.ceil(mid + half); z++) {
    const d = Math.abs(z + 0.5 - mid - 0.5), yy = y + Math.round((half - d) * rise);
    const hx = hip ? Math.round((half - d) * 0.7) : 0;
    for (let x = x0 - over - (hip ? 0 : 1) + (hip ? Math.max(0, Math.round(over + 1 - (half - d) * 0.7)) : 0); x <= x1 + over + (hip ? 0 : 1) - (hip ? Math.max(0, Math.round(over + 1 - (half - d) * 0.7)) : 0); x++) {
      const band = (yy + (x >> 2)) % 3, k = hash2(x, z, 31) < 0.08 ? C.thatchG : band === 0 ? C.thatchD : band === 1 ? C.thatch : C.thatchL;
      v.set(x, yy, z, k);
      v.set(x, yy - 1, z, C.thatchD);
    }
    void hx;
  }
  // a ridge capping of split bamboo
  for (let x = x0 - over; x <= x1 + over; x++) v.set(x, y + Math.round(half * rise) + 1, Math.round(mid), x % 2 ? C.bambooD : C.bamboo);
}
/** woven bamboo walls with a plank frame; windows glow at night */
function bambooWalls(v, x0, x1, z0, z1, y0, y1, r, doorZ = z1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
    const along = x === x0 || x === x1 ? z - z0 : x - x0, len = x === x0 || x === x1 ? z1 - z0 : x1 - x0;
    let k = (along + y) % 2 ? C.weave : C.weaveD;
    if (along === 0 || along === len || y === y0 || y === y1) k = C.post;
    const wy = y >= y0 + 3 && y <= y0 + 5, slots = len > 20 ? [Math.round(len * 0.25), Math.round(len * 0.75)] : [Math.round(len / 2)];
    for (const s of slots) if (wy && Math.abs(along - s) <= 1) k = C.win;
    v.set(x, y, z, k);
  }
  const dx = Math.round((x0 + x1) / 2);
  v.box(dx - 1, y0 + 1, doorZ, dx + 1, y0 + 7, doorZ, C.teakD);
  void r;
}

/** a Kachin house on posts: a raised floor, a veranda and a ladder, deep thatch; floor at y = 0 */
export function kachinHouse(seed, { w = 36, d = 24, lift = 7 } = {}) {
  const r = rng(seed), hw = w >> 1, hd = d >> 1;
  const v = new Vox(-hw - 6, -lift - 1, -hd - 12, hw + 6, 36, hd + 7);
  // posts down to the ground, a floor of planks
  for (let x = -hw; x < hw; x += 6) for (const z of [-hd, 0, hd - 2]) v.box(Math.min(x, hw - 2), -lift, z, Math.min(x, hw - 2) + 1, 0, z + 1, C.post);
  v.box(-hw, 0, -hd, hw - 1, 0, hd - 1, C.plank);
  const H = 11;
  bambooWalls(v, -hw, hw - 1, -hd, hd - 1, 1, H, r, hd - 1);
  thatchRoof(v, -hw, hw - 1, -hd, hd - 1, H + 1, 1.05, 4);
  // the veranda in front, open, with a rail and a ladder down
  v.box(-hw, 0, hd, hw - 1, 0, hd + 6, C.plankD);
  for (let x = -hw; x < hw; x += 2) v.box(x, 1, hd + 6, x, 3, hd + 6, C.bamboo);
  v.box(-hw, 4, hd + 6, hw - 1, 4, hd + 6, C.bambooD);
  const lx = -hw + 4 + (seed % 3) * 4;
  for (let y = -lift; y < 0; y += 2) v.box(lx, y, hd + 7 + Math.round((-y) / 2.2), lx + 2, y, hd + 7 + Math.round((-y) / 2.2), C.bambooD);
  // the space under the floor: firewood, a loom, baskets
  v.box(-hw + 2, -lift, -hd + 2, -hw + 9, -lift + 2, -hd + 4, C.wood);
  v.box(hw - 8, -lift, -hd + 3, hw - 6, -lift + 2, -hd + 5, C.basket);
  if (r() < 0.6) v.box(-2, -lift, -2, 3, -lift + 3, 1, C.teakD), v.box(-2, -lift + 3, -1, 3, -lift + 3, 0, [C.cloth1, C.cloth2, C.cloth3][seed % 3]);
  // a buffalo skull with its horns over the door: a sign of a household that has given feasts
  v.box(-1, H - 2, hd + 1, 1, H, hd + 1, C.skull);
  v.box(-4, H, hd + 1, -2, H, hd + 1, C.horn), v.box(2, H, hd + 1, 4, H, hd + 1, C.horn), v.set(-4, H + 1, hd + 1, C.horn), v.set(4, H + 1, hd + 1, C.horn);
  // a lantern on the veranda
  v.set(hw - 3, H - 1, hd + 5, C.lamp);
  return v;
}
/** a long house: the great house of a village, its roof drawn out into a porch at the front */
export function longhouse(seed, { w = 96, d = 30, lift = 6 } = {}) {
  const r = rng(seed), hw = w >> 1, hd = d >> 1;
  const v = new Vox(-hw - 18, -lift - 1, -hd - 6, hw + 6, 46, hd + 6);
  for (let x = -hw; x < hw; x += 8) for (const z of [-hd, -hd + 10, hd - 12, hd - 2]) v.box(x, -lift, z, x + 1, 0, z + 1, C.post);
  v.box(-hw, 0, -hd, hw - 1, 0, hd - 1, C.plank);
  const H = 12;
  bambooWalls(v, -hw, hw - 1, -hd, hd - 1, 1, H, r, hd - 1);
  // the roof runs on past the front wall, over an open porch, to a high gable
  for (let x = -hw - 16; x <= hw + 3; x++) {
    const front = x < -hw ? (-hw - x) / 16 : 0, half = hd + 5, rise = 1.1 + front * 0.5;
    for (let z = -half; z <= half; z++) {
      const dd = Math.abs(z + 0.5), yy = H + 1 + Math.round((half - dd) * rise) + Math.round(front * 6);
      if (x < -hw && dd > half - front * 8) continue;
      const band = (yy + (x >> 2)) % 3;
      v.set(x, yy, z, band === 0 ? C.thatchD : band === 1 ? C.thatch : C.thatchL);
      v.set(x, yy - 1, z, C.thatchD);
    }
  }
  // the porch floor, its posts and the great front posts carved and painted
  v.box(-hw - 14, 0, -hd + 2, -hw - 1, 0, hd - 3, C.plankD);
  for (const z of [-hd + 2, hd - 4]) {
    v.box(-hw - 14, -lift, z, -hw - 13, H + 16, z + 1, C.post);
    for (let y = 2; y < H + 14; y += 4) v.box(-hw - 14, y, z, -hw - 13, y + 1, z + 1, [C.kred, C.kblack, C.kivory][(y >> 2) % 3]);
  }
  // a row of buffalo skulls along the porch wall
  for (let z = -hd + 4; z < hd - 4; z += 5) v.box(-hw - 1, H - 3, z, -hw - 1, H - 1, z + 1, C.skull), v.set(-hw - 1, H, z - 1, C.horn), v.set(-hw - 1, H, z + 2, C.horn);
  // a hearth glows inside the door
  v.box(-hw + 4, 1, -2, -hw + 6, 1, 1, C.fire);
  for (let z = -hd + 3; z < hd - 3; z += 8) v.set(-hw - 6, H + 4, z, C.lamp);
  return v;
}
/** a little granary on tall posts, with rat guards */
export function granary(seed) {
  const v = new Vox(-8, -1, -8, 8, 26, 8);
  for (const [x, z] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) v.box(x, 0, z, x, 6, z, C.post), v.box(x - 1, 5, z - 1, x + 1, 5, z + 1, C.plankD);
  v.box(-5, 7, -5, 4, 7, 4, C.plank);
  bambooWalls(v, -5, 4, -5, 4, 8, 14, rng(seed), 4);
  thatchRoof(v, -5, 4, -5, 4, 15, 1.2, 2);
  return v;
}

// ---------------------------------------------------------------- the Manau posts
/** one painted section of a post face: u across the board, t up the section, w and h its size */
function motif(kind, u, t, w, h, a, b, c) {
  const cu = u - (w - 1) / 2, ct = t - (h - 1) / 2;
  switch (kind) {
    case 'spiral': {
      // a coiled line, wound out from the middle of the panel
      const rr = Math.hypot(cu, ct), ang = Math.atan2(ct, cu);
      const turn = (rr - (ang / (Math.PI * 2)) * 3.2 + 32) % 3.2;
      return rr < w / 2 && turn < 1.4 ? a : rr < w / 2 + 0.4 ? b : c;
    }
    case 'diamond': {
      // a lattice of diamonds, each with a dot at its heart
      const p = 6, du = Math.abs(((u + 0.5) % p) - p / 2), dt = Math.abs(((t + 0.5) % p) - p / 2), m = du + dt;
      return m < 1 ? c : m < 2.2 ? b : m > 2.8 && m < 3.6 ? a : b;
    }
    case 'tri': {
      // rows of triangles, points up, alternating colours
      const p = 6, x = (u + 0.5) % p, row = Math.floor(t / 4), y = t % 4;
      return Math.abs(x - p / 2) < (4 - y) * 0.75 ? (row % 2 ? a : c) : b;
    }
    case 'zig': {
      const y = (t + Math.abs(((u + 0.5) % 6) - 3)) % 6;
      return y < 1.5 ? a : y < 3 ? c : b;
    }
    case 'eye': {
      // concentric lozenges, the motif of the hornbill's eye on many posts
      const m = Math.abs(cu) / (w / 2) + Math.abs(ct) / (h / 2);
      return m < 0.25 ? c : m < 0.5 ? a : m < 0.72 ? b : m < 0.9 ? a : b;
    }
    default: {
      // plain bands
      return t % 4 < 2 ? a : b;
    }
  }
}
const SECTIONS = [
  ['spiral', 'kred', 'kivory', 'kblack'], ['diamond', 'kblack', 'kred', 'kivory'], ['tri', 'kivory', 'kblack', 'kred'],
  ['eye', 'kyellow', 'kblack', 'kred'], ['zig', 'kblue', 'kivory', 'kgreen'], ['spiral', 'kgreen', 'kivory', 'kred'],
  ['diamond', 'kred', 'kblack', 'kyellow'], ['tri', 'kblue', 'kivory', 'kred'],
];
/** one tall flat post, painted on both faces, its top cut to a point with a notch */
function boardPost(v, cx, h, w, seed, crest = true) {
  const th = 2, sec = 14;
  for (let y = 0; y < h; y++) {
    const sIdx = Math.floor(y / sec), t = y % sec, S = SECTIONS[(sIdx + seed) % SECTIONS.length];
    for (let u = 0; u < w; u++) for (let z = 0; z < th; z++) {
      let k;
      if (t === 0 || t === sec - 1) k = C.kblack; // a black rule between panels
      else if (u === 0 || u === w - 1) k = C.kivory; // an ivory edge
      else k = C[motif(S[0], u - 1, t - 1, w - 2, sec - 2, S[1], S[2], S[3]) ? motif(S[0], u - 1, t - 1, w - 2, sec - 2, S[1], S[2], S[3]) : 'kred'];
      v.set(cx - (w >> 1) + u, y, z - 1, k);
    }
  }
  // the top: a spear point with a notch, gold along its edges
  for (let k = 0; k < (w >> 1) + 2; k++) for (let u = k; u < w - k; u++) for (let z = 0; z < th; z++) v.set(cx - (w >> 1) + u, h + k, z - 1, u === k || u === w - k - 1 ? C.kgold : (k + u) % 2 ? C.kred : C.kblack);
  if (crest) {
    // a pair of crossed blades above the point
    const top = h + (w >> 1) + 2;
    for (let k = 0; k < 9; k++) v.set(cx - 4 + k, top + k, 0, C.silver), v.set(cx + 4 - k, top + k, 0, C.silver);
    v.box(cx - 5, top - 1, 0, cx - 3, top - 1, 0, C.kgold), v.box(cx + 3, top - 1, 0, cx + 5, top - 1, 0, C.kgold);
  }
}
/** a crossbar between posts: a long painted board of the same panels, lying on its side */
function crossBar(v, x0, x1, y, seed) {
  const hgt = 8, th = 2;
  for (let x = x0; x <= x1; x++) {
    const sec = 12, sIdx = Math.floor((x - x0) / sec), t = (x - x0) % sec, S = SECTIONS[(sIdx + seed + 3) % SECTIONS.length];
    for (let yy = 0; yy < hgt; yy++) for (let z = 0; z < th; z++) {
      let k;
      if (t === 0) k = C.kblack;
      else if (yy === 0 || yy === hgt - 1) k = C.kgold;
      else k = C[motif(S[0], yy - 1, t - 1, hgt - 2, sec - 1, S[1], S[2], S[3]) || 'kred'];
      v.set(x, y + yy, z + 2, k);
    }
  }
}
/** the central Manau posts: four tall painted boards in a row, joined by two crossbars, crowned
 *  with crossed blades. Modelled after the pattern of posts raised at the Manau ground: spirals,
 *  diamond lattices, rows of triangles and lozenges in red, black, ivory, yellow, blue and green. */
export function manauPosts() {
  const W = 12, xs = [-27, -9, 9, 27], hs = [92, 108, 108, 92];
  const v = new Vox(-36, -4, -6, 36, 134, 8);
  // a low plinth of earth faced with stone
  v.box(-34, -4, -5, 33, -1, 6, C.stone);
  xs.forEach((x, i) => boardPost(v, x, hs[i], W, i * 3 + 1));
  crossBar(v, -33, 32, 58, 1);
  crossBar(v, -33, 32, 78, 5);
  // a sun and a moon disc on the upper bar, in gold and ivory
  v.ell(-9 + 0.5, 82, 4, 3.2, 3.2, 0.6, C.kgold);
  v.ell(9.5, 82, 4, 3.2, 3.2, 0.6, C.kivory);
  return v;
}
/** a single pair of flanking posts of a different height */
export function sidePosts(seed, h = 64) {
  const v = new Vox(-14, -3, -4, 14, h + 22, 6);
  v.box(-13, -3, -3, 12, -1, 4, C.stone);
  boardPost(v, -6, h, 10, seed, false);
  boardPost(v, 6, h - 8, 10, seed + 2, false);
  crossBar(v, -11, 10, Math.round(h * 0.55), seed);
  return v;
}

// ---------------------------------------------------------------- around the Manau ground
/** a covered stage for the drums and gongs, with a painted gable */
export function stage(seed) {
  const v = new Vox(-24, -2, -14, 24, 40, 14), r = rng(seed);
  v.box(-22, -2, -12, 21, 3, 11, C.plankD);
  for (let x = -22; x < 22; x += 2) v.set(x, 3, 11, C.kred);
  for (const [x, z] of [[-22, -12], [20, -12], [-22, 10], [20, 10]]) v.box(x, 4, z, x + 1, 22, z + 1, C.kred);
  thatchRoof(v, -21, 20, -11, 10, 23, 0.85, 3);
  // the great drum on its frame and a row of gongs
  v.box(-6, 4, -4, 5, 4, 3, C.teakD);
  v.ell(0, 10, -1, 5, 5.5, 3, (x, y, z, a, b, d) => (Math.abs(d) > 0.7 ? C.kivory : C.kred));
  for (let x = -18; x <= 18; x += 7) if (Math.abs(x) > 8) v.box(x, 4, -8, x, 12, -8, C.teakD), v.ell(x, 9, -7, 2.4, 2.4, 0.6, C.kgold);
  void r;
  return v;
}
/** a raised wooden stand where people sit to watch the dancing */
export function stand(len = 64) {
  const v = new Vox(-(len >> 1) - 2, -2, -10, (len >> 1) + 2, 32, 10);
  for (let s = 0; s < 4; s++) v.box(-(len >> 1), 0, -8 + s * 4, (len >> 1) - 1, 2 + s * 4, -5 + s * 4, s % 2 ? C.plank : C.plankD);
  for (let x = -(len >> 1); x < len >> 1; x += 8) v.box(x, 0, 8, x + 1, 24, 9, C.teakD), v.box(x, 0, -9, x + 1, 18, -8, C.teakD);
  for (let x = -(len >> 1) - 2; x <= (len >> 1) + 1; x++) for (let z = -10; z <= 10; z++) v.set(x, 19 + Math.round((z + 10) * 0.3), z, (x >> 2) % 2 ? C.kred : C.kivory);
  return v;
}
/** a museum of Kachin culture: a long hall with a tall front gable in the hill style */
export function museum() {
  const v = new Vox(-40, -3, -22, 40, 70, 22), r = rng(4);
  v.box(-38, -3, -20, 37, 0, 19, C.stone);
  v.box(-34, 1, -16, 33, 18, 15, C.kivory);
  for (let x = -34; x < 34; x += 6) v.box(x, 1, 15, x + 1, 18, 15, C.teak), v.box(x, 1, -16, x + 1, 18, -16, C.teak);
  for (let x = -30; x < 30; x += 12) v.box(x, 6, 16, x + 4, 12, 16, C.win);
  // a band of painted panels under the eaves
  for (let x = -34; x < 34; x++) for (let y = 15; y < 18; y++) v.set(x, y, 16, C[motif('diamond', x + 34, y - 15, 68, 3, 'kred', 'kblack', 'kivory') || 'kred']);
  // the roof rises to a high gable at each end, crossed at the peak like horns
  for (let x = -38; x <= 37; x++) {
    const e = Math.max(0, Math.abs(x + 0.5) - 26) / 12;
    for (let z = -22; z <= 21; z++) {
      const d = Math.abs(z + 0.5), y = 19 + Math.round((22 - d) * (1.05 + e * 0.6));
      v.set(x, y, z, (y + (x >> 2)) % 3 === 0 ? C.rRedD : C.rRed);
    }
  }
  for (const s of [-1, 1]) for (let k = 0; k < 10; k++) v.set(s * 38, 66 + k, s * (k - 5) * 0.6 | 0, C.kblack), v.set(s * 38, 66 + k, -(s * (k - 5) * 0.6) | 0, C.kblack);
  v.box(-6, 1, 16, 5, 12, 18, C.teakD);
  void r;
  return v;
}
/** a stall under a striped awning: cloth, bags, gongs or food */
export function stall(seed, kind = 'cloth') {
  const v = new Vox(-10, -1, -8, 10, 22, 8), r = rng(seed);
  for (const [x, z] of [[-9, -7], [8, -7], [-9, 6], [8, 6]]) v.box(x, 0, z, x, 14, z, C.teakD);
  const cols = [[C.kred, C.kivory], [C.tarpB, C.tarpW], [C.tarpG, C.tarpW], [C.kblack, C.kred]][seed % 4];
  for (let x = -10; x <= 9; x++) for (let z = -8; z <= 7; z++) v.set(x, 15 + Math.round((7 - z) * 0.18), z, (x >> 1) % 2 ? cols[0] : cols[1]);
  v.box(-8, 1, -4, 7, 5, 4, C.plank);
  for (let x = -7; x <= 6; x++) for (let z = -3; z <= 3; z++) {
    if (r() < 0.25) continue;
    const k = kind === 'cloth' ? [C.cloth1, C.cloth2, C.cloth3, C.cloth4, C.cloth5][((x >> 1) + seed) % 5] : kind === 'fruit' ? [C.banana, C.mango, C.melon, C.orange, C.pomelo, C.chili][((x + z) & 7) % 6] : kind === 'craft' ? [C.basket, C.basketD, C.kgold, C.silver, C.bamboo][((x + z * 2) & 7) % 5] : [C.jade1, C.jade2, C.jade3, C.jadeW][(x + z + 8) % 4];
    v.set(x, 6, z, k);
    if (kind === 'cloth' && r() < 0.5) v.set(x, 7, z, k);
  }
  // hanging bags or cloths along the back
  if (kind === 'cloth' || kind === 'craft') for (let x = -8; x <= 7; x += 3) v.box(x, 8, -7, x + 1, 13, -7, [C.cloth1, C.cloth5, C.cloth2, C.cloth3][(x + 8 + seed) % 4]);
  v.set(0, 14, 0, C.lamp);
  return v;
}
/** a small open pavilion for resting, with benches */
export function kiosk(seed) {
  const v = new Vox(-10, -1, -10, 10, 26, 10);
  v.box(-8, 0, -8, 7, 0, 7, C.plankD);
  for (const [x, z] of [[-8, -8], [7, -8], [-8, 7], [7, 7]]) v.box(x, 1, z, x, 12, z, C.kred);
  v.box(-7, 3, -7, 6, 3, -6, C.plank), v.box(-7, 3, 6, 6, 3, 7, C.plank);
  thatchRoof(v, -8, 7, -8, 7, 13, 1, 2, true);
  void seed;
  return v;
}
/** a flagpole with a long Kachin banner */
export function flag(seed) {
  const v = new Vox(-1, 0, -1, 9, 60, 1);
  v.box(0, 0, 0, 0, 56, 0, C.bamboo);
  const cols = [C.kred, C.kgreen, C.kyellow, C.kblue, C.kivory][seed % 5];
  for (let y = 36; y < 54; y++) for (let x = 1; x < 8; x++) v.set(x, y, 0, y % 6 < 2 ? C.kblack : cols);
  return v;
}

// ---------------------------------------------------------------- the town
/** walls of a house in the town: painted, with shutters and a door; windows glow at night */
function townWalls(v, x0, x1, z0, z1, y0, y1, wall) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
    const along = x === x0 || x === x1 ? z - z0 : x - x0, len = x === x0 || x === x1 ? z1 - z0 : x1 - x0;
    let k = y === y0 || y === y1 || along === 0 || along === len ? C.trim : wall;
    const wy = (y - y0) % 9 >= 3 && (y - y0) % 9 <= 6, slots = len > 18 ? [Math.round(len * 0.22), Math.round(len * 0.5), Math.round(len * 0.78)] : [Math.round(len / 2)];
    for (const s of slots) if (wy && Math.abs(along - s) <= 1) k = (y - y0) % 9 === 3 ? C.trim : C.win;
    v.set(x, y, z, k);
  }
}
/** a gable of tin or tile along x */
function townRoof(v, x0, x1, z0, z1, y, [a, b], rise = 0.6) {
  const half = (z1 - z0 + 1) / 2, mid = (z0 + z1) / 2;
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const d = Math.abs(z - mid), yy = y + Math.round((half - d) * rise);
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      v.set(x, yy, z, x % 2 ? a : b);
      if (d > 0.5 && Math.round((half - d - 1) * rise) !== Math.round((half - d) * rise)) v.set(x, yy - 1, z, b);
    }
  }
  for (let z = z0; z <= z1; z++) {
    const top = y + Math.round((half - Math.abs(z - mid)) * rise) - 1;
    for (let yy = y; yy <= top; yy++) for (const x of [x0, x1]) v.set(x, yy, z, C.trim);
  }
}
/** a low painted house of the town, one or two storeys, a shop front on the street */
export function townHouse(seed, { w = 30, d = 24, floors = 1, shop = false } = {}) {
  const hw = w >> 1, hd = d >> 1, H = floors * 9 + 1;
  const v = new Vox(-hw - 2, -2, -hd - 5, hw + 2, H + 14, hd + 2), wall = WALLS[seed % WALLS.length];
  v.box(-hw, -2, -hd, hw - 1, 0, hd - 1, C.conc);
  townWalls(v, -hw, hw - 1, -hd, hd - 1, 1, H, wall);
  townRoof(v, -hw, hw - 1, -hd, hd - 1, H + 1, ROOFS[(seed * 3) % 4], 0.5);
  if (floors > 1) v.box(-hw, 9, -hd - 3, hw - 1, 9, -hd - 1, C.concD), (() => {
    for (let x = -hw; x < hw; x += 2) v.box(x, 10, -hd - 3, x, 12, -hd - 3, C.trim);
  })();
  if (shop) {
    // an open front, an awning, goods on a table
    v.box(-hw + 2, 1, -hd, hw - 3, 7, -hd, C.dark);
    for (let x = -hw; x < hw; x++) v.set(x, 8, -hd - 3, (x >> 1) % 2 ? C.tarpR : C.tarpW), v.set(x, 8, -hd - 2, (x >> 1) % 2 ? C.tarpR : C.tarpW);
    v.box(-hw + 3, 1, -hd - 2, hw - 4, 3, -hd - 1, C.plank);
    for (let x = -hw + 3; x < hw - 3; x++) v.set(x, 4, -hd - 2, [C.banana, C.mango, C.orange, C.melon, C.basket][(x + seed + 9) % 5]);
    v.set(0, 7, -hd - 2, C.lamp);
  } else v.box(-1, 1, -hd, 1, 7, -hd, C.teakD);
  return v;
}
/** a church: white walls, a red roof, a square tower with a spire and a cross that glows at night */
export function church() {
  const v = new Vox(-18, -2, -36, 18, 110, 30);
  v.box(-16, -2, -26, 15, 0, 28, C.conc);
  for (let y = 1; y <= 22; y++) for (let x = -14; x <= 13; x++) for (let z = -24; z <= 26; z++) {
    if (x !== -14 && x !== 13 && z !== -24 && z !== 26) continue;
    const along = x === -14 || x === 13 ? z + 24 : x + 14, arch = y > 6 && y < 17 && along % 8 >= 3 && along % 8 <= 5 && !(z === -24 && Math.abs(x) < 3);
    v.set(x, y, z, arch ? (y > 14 ? C.trim : C.glass) : C.white);
    if (arch && y > 8 && y < 13) v.set(x, y, z, C.win);
  }
  townRoof(v, -14, 13, -24, 26, 23, [C.rRed, C.rRedD], 0.75);
  // swap the roof to run along z
  // (the gable above is along x: rebuild as a long roof along z)
  for (let z = -25; z <= 27; z++) for (let x = -15; x <= 14; x++) for (let y = 23; y < 40; y++) v.set(x, y, z, 0);
  for (let x = -15; x <= 14; x++) {
    const d = Math.abs(x + 0.5), yy = 23 + Math.round((15 - d) * 0.8);
    for (let z = -25; z <= 27; z++) v.set(x, yy, z, z % 2 ? C.rRed : C.rRedD), v.set(x, yy - 1, z, C.rRedD);
  }
  for (const z of [-24, 26]) for (let x = -14; x <= 13; x++) for (let y = 23; y <= 23 + Math.round((15 - Math.abs(x + 0.5)) * 0.8) - 1; y++) v.set(x, y, z, C.white);
  // the tower at the front, the spire, the cross
  v.box(-6, 1, -34, 5, 54, -23, C.white);
  for (let y = 4; y < 54; y += 12) v.box(-2, y + 2, -35, 1, y + 7, -35, y > 36 ? C.dark : C.glass);
  v.box(-2, 1, -35, 1, 8, -35, C.teakD);
  for (let k = 0; k < 30; k++) {
    const r = Math.max(0, 6 - k * 0.21);
    v.box(Math.round(-r), 55 + k, Math.round(-28.5 - r), Math.round(r - 1), 55 + k, Math.round(-28.5 + r - 1), k % 6 === 5 ? C.trim : C.rRed);
  }
  v.box(-1, 85, -29, 0, 100, -28, C.cross), v.box(-5, 94, -29, 4, 95, -28, C.cross);
  return v;
}
/** a Burmese pagoda: a white base, a gilded bell and a spire with an umbrella */
export function pagoda(scale = 1) {
  const R = Math.round(16 * scale);
  const v = new Vox(-R - 2, 0, -R - 2, R + 2, Math.round(110 * scale), R + 2);
  let y = 0;
  for (let t = 0; t < 4; t++) {
    const h = Math.round(R - t * 2.6 * scale);
    v.sq(h, y, y + 3, t % 2 ? C.stupa : C.trim);
    y += 4;
  }
  // the bell, gilded
  const bell = Math.round(10 * scale), bh = Math.round(22 * scale);
  for (let k = 0; k < bh; k++) {
    const t = k / bh, r = bell * (1 - t * t * 0.55) * (t < 0.15 ? 0.92 + t : 1);
    v.disc(r, y + k, y + k, k % 5 === 0 ? C.goldD : C.gold);
  }
  y += bh;
  // rings, the lotus, the banana bud, the umbrella
  for (let k = 0; k < Math.round(14 * scale); k++) v.disc(Math.max(1, (6 - k * 0.35) * scale), y + k, y + k, k % 3 === 0 ? C.goldL : C.gold);
  y += Math.round(14 * scale);
  for (let k = 0; k < Math.round(18 * scale); k++) v.disc(Math.max(0.7, (3 - k * 0.15) * scale), y + k, y + k, C.gold);
  y += Math.round(18 * scale);
  v.disc(4 * scale, y, y, C.goldL);
  v.box(0, y + 1, 0, 0, y + 8, 0, C.goldL);
  return v;
}
/** the clock tower of the town square */
export function clockTower() {
  const v = new Vox(-8, -2, -8, 8, 96, 8);
  v.box(-7, -2, -7, 6, 0, 6, C.stone);
  v.box(-5, 1, -5, 4, 66, 4, C.wWhite);
  for (let y = 6; y < 60; y += 10) v.box(-5, y, -5, 4, y, 4, C.trim);
  v.box(-6, 66, -6, 5, 68, 5, C.rRedD);
  v.box(-5, 69, -5, 4, 80, 4, C.wLemon);
  // four clock faces
  for (const [ax, az] of [[0, -6], [0, 5], [-6, 0], [5, 0]]) {
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b <= 10) v.set(ax === 0 ? a : ax, 74 + b, az === 0 ? a : az, a === 0 && b >= 0 && b < 3 ? C.dark : b === 0 && a > 0 && a < 3 ? C.dark : C.clockF);
  }
  for (let k = 0; k < 12; k++) v.sq(Math.max(1, 6 - k * 0.5), 81 + k, 81 + k, C.rRed);
  v.box(0, 93, 0, 0, 95, 0, C.gold);
  return v;
}
/** the station: a long low building with an awning over the platform and a name board */
export function station() {
  const v = new Vox(-60, -2, -24, 60, 40, 16);
  v.box(-58, -2, -6, 57, 2, 14, C.conc); // the platform
  v.box(-40, 3, 4, 39, 16, 13, C.wLemon);
  for (let x = -40; x < 40; x += 8) v.box(x + 3, 6, 3, x + 5, 12, 3, C.win), v.box(x, 3, 3, x, 16, 3, C.trim);
  townRoof(v, -40, 39, 4, 13, 17, [C.rRed, C.rRedD], 0.55);
  // the awning over the platform on iron posts
  for (let x = -56; x <= 55; x++) for (let z = -6; z <= 3; z++) v.set(x, 18 - Math.round((3 - z) * 0.2), z, x % 2 ? C.rGreen : C.rGreenD);
  for (let x = -54; x < 56; x += 12) v.box(x, 3, -5, x, 17, -5, C.steelD);
  // a name board without words: a white board in a black frame
  v.box(-10, 19, -4, 9, 25, -4, C.kblack), v.box(-9, 20, -4, 8, 24, -4, C.white);
  // benches and lamps along the platform
  for (let x = -50; x < 50; x += 16) v.box(x, 3, -1, x + 5, 4, 0, C.teak), v.set(x + 8, 16, -5, C.lamp);
  return v;
}
/** a tea shop: open front, low stools, a kettle on the fire */
export function teaShop(seed) {
  const v = new Vox(-18, -2, -16, 18, 30, 14), r = rng(seed);
  v.box(-16, -2, -12, 15, 0, 12, C.conc);
  townWalls(v, -16, 15, -2, 12, 1, 11, WALLS[(seed + 3) % 8]);
  townRoof(v, -16, 15, -2, 12, 12, ROOFS[seed % 4], 0.5);
  for (let x = -16; x <= 15; x++) for (let z = -12; z <= -3; z++) v.set(x, 11, z, (x >> 1) % 2 ? C.tarpB : C.tarpW);
  for (const x of [-16, 15]) v.box(x, 1, -12, x, 10, -12, C.teakD);
  for (let x = -12; x < 12; x += 6) {
    v.box(x, 1, -8, x + 3, 3, -6, C.plank);
    for (const dx of [-1, 4]) v.box(x + dx, 1, -7, x + dx, 1, -7, r() < 0.5 ? C.tarpR : C.tarpB);
  }
  v.box(10, 1, 0, 12, 3, 2, C.dark), v.set(11, 4, 1, C.fire), v.set(11, 5, 1, C.chrome);
  v.set(0, 10, -6, C.lamp);
  return v;
}
/** a jade dealer's booth: a timber counter of rough stones, a glass case of carved pieces */
export function jadeStall(seed) {
  const v = new Vox(-12, -1, -10, 12, 24, 10), r = rng(seed);
  for (const [x, z] of [[-11, -9], [10, -9], [-11, 8], [10, 8]]) v.box(x, 0, z, x, 15, z, C.teakD);
  for (let x = -12; x <= 11; x++) for (let z = -10; z <= 9; z++) v.set(x, 16 + Math.round((9 - z) * 0.15), z, (x >> 1) % 2 ? C.kgreen : C.tarpW);
  // the counter: boulders cut open to show a green window
  v.box(-10, 1, -6, 9, 4, -2, C.plank);
  for (let x = -9; x <= 7; x += 4) {
    const k = [C.rough, C.roughD, C.roughY, C.roughB][(x + seed + 9) & 3];
    v.ell(x + 1, 6.5, -4, 1.8, 1.6, 1.6, k);
    if (r() < 0.6) v.box(x + 1, 6, -6, x + 2, 7, -6, [C.jade1, C.jade2, C.jade3][(x + 9) % 3]);
  }
  // the glass case: carved bangles and pendants on a dark shelf
  v.box(-10, 1, 2, 9, 6, 6, C.teak);
  v.box(-10, 7, 2, 9, 7, 6, C.kblack);
  for (let x = -9; x <= 8; x += 2) v.set(x, 8, 3 + ((x + 9) % 3), [C.jade1, C.jade2, C.jade3, C.jadeV, C.jadeW][(x + 9 + seed) % 5]);
  for (const z of [2, 6]) v.box(-10, 8, z, 9, 10, z, C.glass);
  v.set(0, 14, 0, C.lamp);
  return v;
}
/** the jade museum: a pavilion with a gilded roof and green stone panels */
export function jadeHall() {
  const v = new Vox(-30, -3, -22, 30, 64, 22);
  v.box(-28, -3, -20, 27, 0, 19, C.stone);
  v.box(-28, 1, -20, 27, 2, 19, C.kivory);
  v.box(-22, 3, -14, 21, 20, 13, C.kivory);
  for (let x = -22; x < 22; x += 6) v.box(x, 3, 13, x + 1, 20, 13, C.kgreen), v.box(x + 2, 7, 14, x + 4, 15, 14, C.jade2);
  for (let k = 0; k < 4; k++) {
    const h = 26 - k * 6, y = 21 + k * 6;
    for (let x = -h; x < h; x++) for (let z = -h + 6; z < h - 6; z++) {
      const e = Math.min(x + h, h - 1 - x, z + h - 6, h - 7 - z);
      if (e < 4) v.set(x, y + (e < 1 ? 0 : e < 3 ? 1 : 2), z, e < 1 ? C.goldD : C.gold);
    }
  }
  v.box(0, 44, 0, 0, 56, 0, C.goldL);
  v.box(-4, 3, 14, 3, 12, 14, C.teakD);
  return v;
}
/** a cutter's bench: a slab on trestles, a grinding wheel, a lamp */
export function workshop(seed) {
  const v = new Vox(-12, -1, -9, 12, 22, 9);
  for (const [x, z] of [[-11, -8], [10, -8], [-11, 7], [10, 7]]) v.box(x, 0, z, x, 13, z, C.teakD);
  for (let x = -12; x <= 11; x++) for (let z = -9; z <= 8; z++) v.set(x, 14, z, (x >> 1) % 2 ? C.tin : C.tinD);
  v.box(-9, 1, -4, 2, 4, 3, C.plank);
  v.ell(6, 5, 0, 0.6, 3.2, 3.2, C.steel), v.box(6, 1, 0, 6, 2, 0, C.dark);
  v.ell(-5, 5.5, 0, 2.2, 1.4, 1.8, C.rough), v.box(-5, 6, -2, -4, 6, -2, C.jade2);
  v.set(-1, 13, 0, C.lamp);
  void seed;
  return v;
}
/** a fruit market: a big shed of tin over tables heaped with fruit */
export function market() {
  const v = new Vox(-30, -2, -18, 30, 30, 18), r = rng(12);
  v.box(-28, -2, -16, 27, 0, 15, C.conc);
  for (let x = -28; x < 28; x += 8) for (const z of [-16, 14]) v.box(x, 1, z, x + 1, 15, z + 1, C.teak);
  townRoof(v, -28, 27, -16, 15, 16, [C.tin, C.tinD], 0.45);
  for (let x = -24; x < 22; x += 9) for (const z of [-11, 4]) {
    v.box(x, 1, z, x + 6, 3, z + 5, C.plank);
    for (let i = x; i <= x + 6; i++) for (let k = z; k <= z + 5; k++) if (r() < 0.75) v.set(i, 4, k, [C.banana, C.mango, C.melon, C.orange, C.pomelo, C.chili][(Math.floor(i / 3) + x) % 6]);
    v.set(x + 3, 14, z + 2, C.lamp);
  }
  return v;
}
/** a stall of the night market by the river: a table, a stove, a string of lights */
export function nightStall(seed) {
  const v = new Vox(-8, -1, -6, 8, 18, 6), r = rng(seed);
  for (const [x, z] of [[-7, -5], [6, -5], [-7, 4], [6, 4]]) v.box(x, 0, z, x, 11, z, C.steelD);
  for (let x = -8; x <= 7; x++) for (let z = -6; z <= 5; z++) v.set(x, 12, z, [C.tarpR, C.tarpB, C.tarpY, C.tarpG][seed % 4]);
  v.box(-6, 1, -3, 5, 4, 2, C.plank);
  for (let x = -5; x <= 4; x++) if (r() < 0.7) v.set(x, 5, -2 + (x & 1), [C.orange, C.chili, C.banana, C.white][(x + seed + 6) % 4]);
  v.box(3, 5, 0, 4, 6, 1, C.dark), v.set(3, 7, 0, C.fire);
  for (let x = -8; x <= 7; x += 2) v.set(x, 11, -6, [C.lantR, C.lantY, C.lantG, C.lantB][((x + 8) >> 1) % 4]);
  return v;
}
/** a bench and a lamp for the riverside park */
export function parkLamp() {
  const v = new Vox(-3, 0, -3, 3, 60, 3);
  v.box(0, 0, 0, 0, 50, 0, C.dark);
  v.box(-1, 50, -1, 1, 53, 1, C.lamp);
  v.box(-1, 54, -1, 1, 54, 1, C.dark);
  return v;
}
/** a stretch of railway: sleepers and two rails, one unit long, along z */
export function track() {
  const v = new Vox(-6, -1, -2, 6, 3, 2);
  v.box(-5, 0, -1, 4, 0, 0, C.sleeper);
  v.box(-5, -1, -2, 4, -1, 1, C.stoneD);
  for (const x of [-3, 2]) v.box(x, 1, -2, x, 1, 1, C.rail);
  return v;
}
