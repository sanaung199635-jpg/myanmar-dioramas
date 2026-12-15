// The carpenter's and boat-builder's kit of a Tanintharyi fishing town: timber on piles,
// tin roofs gone red and blue with rust and paint, pastel walls, nets, floats and baskets.
// Every shape draws into a Vox grid at a quarter unit per voxel unless said otherwise.
import * as THREE from 'three';
import { pal, Vox, meshVox, GLOW, rng, hash2 } from './voxel.js';

export const C = {
  teak: pal('#8a5c3a'), teakD: pal('#6a4128'), teakL: pal('#a5744b'), plank: pal('#b08a62'), plankD: pal('#8f6c4a'), grey: pal('#9a958c'), greyW: pal('#b9b4a8'),
  pile: pal('#6e5a46'), pileD: pal('#4f4033'), moss: pal('#58743a'), mossD: pal('#3f5a2c'), barn: pal('#e9e2d2'), shellW: pal('#f5efe2'),
  // tin roofs: painted red, painted blue, bare and rusted
  red: pal('#b8503c'), redD: pal('#9a3f2f'), redL: pal('#cc6650'), blue: pal('#3f6fa5'), blueD: pal('#335b88'), blueL: pal('#5585bb'),
  teal: pal('#3f8f8a'), tealD: pal('#317671'), tin: pal('#a9adb0', { m: 0.35 }), tinD: pal('#8d9296', { m: 0.35 }), rust: pal('#9a5a34'), rustL: pal('#b06c3c'),
  // walls
  mint: pal('#a8dcc8'), pink: pal('#f0b8b4'), lemon: pal('#f3dc8a'), sky: pal('#a9cfe8'), white: pal('#f4efe4'), lilac: pal('#c9b8dc'), peach: pal('#f2c39a'), green: pal('#8cc79a'),
  trim: pal('#f8f4ea'), dark: pal('#3a3029'), glass: pal('#5c7480'),
  win: pal('#ffd48a', { e: 0.9, g: GLOW.WINDOW }), lamp: pal('#ffe1a0', { e: 1, g: GLOW.LAMP }), neon: pal('#9ff0ff', { e: 1, g: GLOW.LAMP }),
  lantR: pal('#ff6a4a', { e: 0.9, g: GLOW.LAMP }), lantY: pal('#ffd060', { e: 0.9, g: GLOW.LAMP }),
  beam: pal('#fff4c8', { e: 1, g: GLOW.TEMPLE, s: 0 }),
  // the market
  ice: pal('#e4f6ff', { s: 0 }), iceD: pal('#b9e2f6', { s: 0 }), tarpB: pal('#3c7fc0'), tarpO: pal('#e07a2e'), tarpG: pal('#4aa070'), tarpR: pal('#cf4a3e'), tarpY: pal('#e8c040'),
  fish: pal('#c4ccd2', { m: 0.4 }), fishD: pal('#8f9aa4', { m: 0.4 }), fishR: pal('#d8584a'), prawn: pal('#f08a6a'), crab: pal('#d0502e'), squid: pal('#f2e2d2'),
  basket: pal('#c49a5c'), basketD: pal('#a57c44'), crate: pal('#3f87b8'), crateR: pal('#c4473a'), crateY: pal('#e4b93a'), float: pal('#f06a2c'), floatW: pal('#f4f0e6'), floatY: pal('#f2c636'),
  net: pal('#2f6f6a'), netB: pal('#355d8f'), netG: pal('#5a7a3a'), rope: pal('#c9a66a'), bucket: pal('#3f7fbf'), bucketR: pal('#d24a3c'),
  banana: pal('#f2d040'), mango: pal('#f0a02e'), melon: pal('#5c9a3c'), dragon: pal('#e0457a'), lime: pal('#9cc840'),
  // stone and gold
  stone: pal('#b8b2a6'), stoneD: pal('#99938a'), gold: pal('#e2b85a', { m: 0.6 }), goldL: pal('#f6d684', { m: 0.6 }), goldD: pal('#c0913c', { m: 0.55 }),
  stupa: pal('#f6f2e8'), stupaD: pal('#e4ddcc'), lhRed: pal('#c8402e'), lhWhite: pal('#f7f4ee'),
  wheel: pal('#2a2626'), cabB: pal('#3d78b2'), cabG: pal('#3f9a6a'), cabY: pal('#e9b833'), chrome: pal('#c9ccd0', { m: 0.7 }),
  smoke: pal('#6a6460'), coal: pal('#ff7a3a', { e: 1, g: GLOW.FLAME, s: 0 }),
};
export const WALLS = [C.mint, C.pink, C.lemon, C.sky, C.white, C.lilac, C.peach, C.green];
export const ROOFS = [[C.red, C.redD, C.redL], [C.blue, C.blueD, C.blueL], [C.teal, C.tealD, C.teal], [C.tin, C.tinD, C.rust]];

/** a gable of corrugated tin along x: ridge at the top, eaves overhanging by one voxel */
export function tinRoof(v, x0, x1, z0, z1, y, [a, b, c], r, rise = 0.6) {
  const half = (z1 - z0 + 1) / 2, mid = (z0 + z1) / 2;
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const d = Math.abs(z - mid), yy = y + Math.round((half - d) * rise);
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      const rusty = hash2(x >> 1, z >> 1, 77) < 0.16 + (c === C.rust ? 0.2 : 0);
      const k = rusty ? (r() < 0.5 ? C.rust : C.rustL) : x % 2 ? a : b;
      v.set(x, yy, z, k);
      if (d > 0.5 && Math.round((half - d - 1) * rise) !== Math.round((half - d) * rise)) v.set(x, yy - 1, z, k);
    }
  }
  // gable ends
  for (let z = z0; z <= z1; z++) {
    const top = y + Math.round((half - Math.abs(z - mid)) * rise) - 1;
    for (let yy = y; yy <= top; yy++) for (const x of [x0, x1]) v.set(x, yy, z, (z + yy) % 3 ? C.plank : C.plankD);
  }
}
/** walls of a timber house: planks, shutters, a door; windows glow at night */
function walls(v, x0, x1, z0, z1, y0, y1, wall, r, door = 'z1') {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
    const along = x === x0 || x === x1 ? z - z0 : x - x0, len = x === x0 || x === x1 ? z1 - z0 : x1 - x0;
    let k = y === y0 || y === y1 ? C.trim : (along + 1) % 2 && y % 3 === 0 ? wall : wall;
    if (along === 0 || along === len) k = C.trim;
    // windows: two per long side, one per end
    const wy = y >= y0 + 4 && y <= y0 + 7, slot = len > 14 ? [Math.round(len * 0.25), Math.round(len * 0.75)] : [Math.round(len / 2)];
    for (const s of slot) if (wy && Math.abs(along - s) <= 1) k = y === y0 + 4 || y === y0 + 7 ? C.trim : C.win;
    for (const s of slot) if (wy && Math.abs(along - s) === 2) k = r() < 0.9 ? C.teakL : k; // shutters
    v.set(x, y, z, k);
  }
  // the door
  const dz = door === 'z1' ? z1 : z0, dx = Math.round((x0 + x1) / 2) + 3;
  v.box(dx - 1, y0 + 1, dz, dx + 1, y0 + 7, dz, C.teakD);
  v.set(dx + 1, y0 + 4, dz, C.gold);
}

/** a wooden house: on piles over the water (stilt) or on a low plinth; floor at y = 0 */
export function house(seed, { wall = C.mint, roof = ROOFS[0], w = 32, d = 24, stilt = false, porch = true, deep = 44 } = {}) {
  const r = rng(seed), hw = w >> 1, hd = d >> 1;
  const v = new Vox(-hw - 3, stilt ? -deep : -3, -hd - 8, hw + 3, 30, hd + 4);
  const H = 15;
  // floor and piles
  v.box(-hw, -1, -hd, hw - 1, 0, hd - 1, C.plank);
  if (stilt) {
    for (let x = -hw; x < hw; x += 7) for (const z of [-hd, -1, hd - 2]) {
      const px = Math.min(x, hw - 2);
      for (let y = -deep; y < -1; y++) {
        // weed and barnacles at the water line, dark wood below
        const k = y > -6 ? C.pile : y > -14 ? (r() < 0.35 ? C.shellW : r() < 0.5 ? C.moss : C.mossD) : r() < 0.12 ? C.shellW : C.pileD;
        v.box(px, y, z, px + 1, y, z + 1, k);
      }
    }
    // cross bracing
    for (let x = -hw; x < hw - 6; x += 7) for (let k = 0; k < 7; k++) v.set(x + k, -2 - k, -hd, C.pileD);
  } else v.box(-hw, -3, -hd, hw - 1, -2, hd - 1, C.stone);
  walls(v, -hw, hw - 1, -hd, hd - 1, 1, H, wall, r);
  tinRoof(v, -hw, hw - 1, -hd, hd - 1, H + 1, roof, r, 0.55);
  // a porch or balcony on the door side
  if (porch) {
    v.box(-hw, -1, hd, hw - 1, 0, hd + 3, C.plankD);
    for (let x = -hw; x < hw; x += 2) v.box(x, 1, hd + 3, x, 3, hd + 3, C.teakL);
    v.box(-hw, 4, hd + 3, hw - 1, 4, hd + 3, C.teak);
    for (const x of [-hw, hw - 1]) v.box(x, 1, hd + 3, x, H, hd + 3, C.teak);
    for (let x = -hw - 1; x <= hw; x++) v.set(x, H + 1, hd + 3, x % 2 ? roof[0] : roof[1]), v.set(x, H, hd + 2, roof[1]);
    // a lantern by the door, laundry on a line
    v.set(hw - 3, H - 1, hd + 3, C.lamp);
    if (r() < 0.6) for (let x = -hw + 2; x < 0; x += 3) v.box(x, H - 5, hd + 2, x + 1, H - 3, hd + 2, [C.tarpR, C.white, C.tarpB, C.lemon][(x + seed) & 3]);
  }
  // a water jar and a pot plant
  v.box(-hw - 2, 1, -hd + 2, -hw - 1, 3, -hd + 3, C.rust);
  v.box(hw, 1, -hd + 1, hw + 1, 2, -hd + 2, C.teakD), v.box(hw, 3, -hd + 1, hw + 1, 4, -hd + 2, C.green);
  if (stilt) {
    // a ladder down to the boats
    for (let y = -10; y < 0; y += 2) v.box(hw - 5, y, hd + 3, hw - 3, y, hd + 3, C.teakL);
  }
  return v;
}

/** the long open hall of the fish market: posts, a wide red roof, stalls on ice inside */
export function hall(seed, w = 80, d = 36) {
  const r = rng(seed), hw = w >> 1, hd = d >> 1, H = 18;
  const v = new Vox(-hw - 3, -3, -hd - 3, hw + 3, 34, hd + 3);
  v.box(-hw, -3, -hd, hw - 1, -1, hd - 1, C.stone);
  v.box(-hw, 0, -hd, hw - 1, 0, hd - 1, C.greyW);
  for (let x = -hw; x < hw; x += 10) for (const z of [-hd, hd - 2]) v.box(x, 1, z, x + 1, H, z + 1, C.teak);
  for (const x of [-hw, hw - 2]) for (let z = -hd; z < hd; z += 9) v.box(x, 1, z, x + 1, H, z + 1, C.teak);
  tinRoof(v, -hw, hw - 1, -hd, hd - 1, H + 1, ROOFS[0], r, 0.5);
  // a clerestory along the ridge
  v.box(-hw + 6, H + 10, -3, hw - 7, H + 11, 2, C.redD);
  // rows of stalls: tables of ice with fish, prawns, crabs, squid; baskets below
  const goods = [C.fish, C.fishD, C.fishR, C.prawn, C.crab, C.squid];
  for (let x = -hw + 4; x < hw - 6; x += 9) for (const z of [-hd + 4, hd - 9]) {
    v.box(x, 1, z, x + 6, 4, z + 4, C.teakD);
    v.box(x, 5, z, x + 6, 5, z + 4, C.ice);
    for (let i = x; i <= x + 6; i++) for (let k = z; k <= z + 4; k++) if (r() < 0.7) v.set(i, 6, k, goods[(Math.floor(i / 3) + seed + x) % goods.length]);
    v.box(x + 1, 1, z + (z < 0 ? 5 : -2), x + 2, 2, z + (z < 0 ? 6 : -1), C.basket);
    v.box(x + 4, 1, z + (z < 0 ? 5 : -2), x + 5, 3, z + (z < 0 ? 6 : -1), r() < 0.5 ? C.bucket : C.crate);
    // a scale hanging over each stall, a bulb above it
    v.box(x + 3, 12, z + 2, x + 3, 15, z + 2, C.dark), v.box(x + 2, 11, z + 1, x + 4, 11, z + 3, C.chrome), v.set(x + 3, 17, z + 2, C.lamp);
  }
  // a sign over the door
  v.box(-8, H - 4, hd + 1, 7, H - 1, hd + 1, C.blue);
  for (let x = -6; x < 6; x += 2) v.set(x, H - 2, hd + 2, C.trim);
  return v;
}

/** a godown: tin barrel roof, sliding doors; with ice blocks stacked outside for the cold store */
export function store(seed, { w = 56, d = 36, wall = C.white, ice = false } = {}) {
  const r = rng(seed), hw = w >> 1, hd = d >> 1, H = 20;
  const v = new Vox(-hw - 2, -3, -hd - 8, hw + 2, 36, hd + 2);
  v.box(-hw, -3, -hd, hw - 1, 0, hd - 1, C.stone);
  for (let y = 1; y <= H; y++) for (let x = -hw; x < hw; x++) for (let z = -hd; z < hd; z++) {
    if (x !== -hw && x !== hw - 1 && z !== -hd && z !== hd - 1) continue;
    const band = ice && y > H - 5 && y < H - 1;
    v.set(x, y, z, band ? C.blue : (x + z) % 4 === 0 ? C.trim : wall);
  }
  for (let x = -hw - 1; x <= hw; x++) for (let z = -hd - 1; z <= hd; z++) {
    const t = Math.abs(z + 0.5) / (hd + 0.5), y = H + 1 + Math.round(Math.cos(t * 1.2) * 6);
    v.set(x, y, z, x % 2 ? C.tin : C.tinD);
    if (hash2(x >> 2, z >> 2, seed) < 0.2) v.set(x, y, z, C.rust);
  }
  // two big doors on the front, a loading dock
  for (const s of [-1, 1]) v.box(s * 12 - 6, 1, -hd - 1, s * 12 + 5, 14, -hd - 1, ice ? C.sky : C.teal);
  v.box(-hw, -3, -hd - 7, hw - 1, 0, -hd - 1, C.stoneD);
  v.set(0, 17, -hd - 1, C.lamp);
  if (ice) for (let i = 0; i < 9; i++) {
    const x = -hw + 2 + (i % 3) * 4, z = -hd - 6 + Math.floor(i / 3) * 0;
    for (let k = 0; k <= Math.floor(i / 3); k++) v.box(x, 1 + k * 3, z, x + 2, 3 + k * 3, z + 3, k % 2 ? C.iceD : C.ice);
  }
  return v;
}

/** rack of poles with nets hung out to dry */
export function rack(seed, w = 40) {
  const r = rng(seed), hw = w >> 1;
  const v = new Vox(-hw - 1, 0, -3, hw + 1, 16, 3);
  for (let x = -hw; x <= hw - 1; x += 10) v.box(x, 0, 0, x, 13, 0, C.teak);
  v.box(-hw, 13, 0, hw - 1, 13, 0, C.teakL);
  const col = [C.net, C.netB, C.netG][seed % 3];
  for (let x = -hw + 1; x < hw - 1; x++) for (let y = 3; y < 13; y++) {
    if ((x + y) % 2 && r() < 0.7) continue;
    const sag = Math.round(Math.sin(((x + hw) % 10) / 10 * Math.PI) * 1.5);
    v.set(x, y - sag + (y === 12 ? sag : 0), (x + y) % 3 ? 0 : 1, col);
  }
  // floats strung along the edge of the net
  for (let x = -hw + 2; x < hw - 1; x += 4) v.set(x, 4, 1, x % 8 ? C.float : C.floatW);
  return v;
}

/** the boatyard: a shed, a slipway into the water and a hull half planked on its frames */
export function yard(seed) {
  const r = rng(seed);
  const v = new Vox(-26, -16, -16, 26, 30, 30);
  // the shed
  for (let x = -24; x <= 24; x += 8) for (const z of [-14, 4]) v.box(x, 0, z, x + 1, 18, z + 1, C.teak);
  tinRoof(v, -24, 25, -14, 5, 19, ROOFS[3], r, 0.45);
  v.box(-24, -3, -14, 25, -1, 5, C.stone);
  v.box(-24, 0, -14, 25, 0, 5, C.plankD);
  // slipway: two rails running down into the water
  for (const x of [-7, 6]) for (let z = -10; z < 30; z++) v.box(x, Math.round(-z * 0.4) - 1, z, x + 1, Math.round(-z * 0.4), z, C.teakD);
  for (let z = -10; z < 30; z += 3) v.box(-8, Math.round(-z * 0.4) - 1, z, 8, Math.round(-z * 0.4) - 1, z, C.pileD);
  // the hull, ribs showing at the stern
  for (let z = -10; z < 12; z++) {
    const t = (z + 10) / 22, half = Math.round(4 + Math.sin(t * Math.PI) * 4), bow = Math.max(0, z - 6);
    for (let y = 1; y < 10; y++) {
      const wy = Math.round(half - (10 - y) * 0.35 - bow * 0.5);
      for (const s of [-1, 1]) v.set(s * wy - (s > 0 ? 1 : 0), y + 1, z, z < -3 && y % 2 && z % 3 ? 0 : y > 7 ? C.lhRed : z < -3 ? C.teakL : C.plank);
    }
    if (z % 3 === 0) v.box(-half, 1, z, half - 1, 1, z, C.teakD);
  }
  // stacks of timber and a sawhorse
  for (let i = 0; i < 4; i++) v.box(14, 1 + i, -12 + i, 23, 1 + i, -12 + i, i % 2 ? C.plank : C.teakL);
  v.box(-22, 1, -12, -20, 4, -12, C.teakD), v.box(-22, 4, -12, -16, 4, -12, C.plank);
  return v;
}

/** an open-fronted shop: tea shop with low tables, fruit stall, or a stand of baskets */
export function shop(seed, kind = 'tea') {
  const r = rng(seed);
  const v = new Vox(-14, -3, -12, 14, 26, 16);
  v.box(-12, -3, -10, 11, 0, 9, C.stone);
  // back and side walls, open front
  const wall = kind === 'tea' ? C.peach : kind === 'fruit' ? C.lemon : C.mint;
  v.box(-12, 1, -10, 11, 14, -10, wall), v.box(-12, 1, -10, -12, 14, 9, wall), v.box(11, 1, -10, 11, 14, 9, wall);
  for (let x = -11; x <= 10; x += 4) v.set(x, 9, -10, C.win);
  tinRoof(v, -12, 11, -10, 9, 15, ROOFS[kind === 'tea' ? 1 : kind === 'fruit' ? 2 : 0], r, 0.4);
  // an awning out over the street
  for (let x = -12; x <= 11; x++) for (let z = 10; z <= 15; z++) v.set(x, 13 - ((z - 10) >> 1), z, (x >> 1) % 2 ? C.tarpR : C.white);
  for (const x of [-12, 11]) v.box(x, 1, 15, x, 10, 15, C.teak);
  if (kind === 'tea') {
    // low tables and little stools on the pavement, the urn on the counter
    for (const [x, z] of [[-7, 4], [1, 4], [7, 12], [-5, 12]]) {
      v.box(x, 1, z, x + 3, 2, z + 2, C.teakL);
      for (const [a, b] of [[-2, 0], [5, 1], [1, -2], [2, 4]]) v.box(x + a, 1, z + b, x + a, 1, z + b, [C.tarpR, C.tarpB, C.tarpY][(a + b + 9) % 3]);
      v.set(x + 1, 3, z + 1, C.white);
    }
    v.box(-10, 1, -8, 9, 5, -6, C.teakD), v.box(-8, 6, -8, -6, 9, -7, C.chrome), v.set(-7, 10, -8, C.dark);
  } else if (kind === 'fruit') {
    const fr = [C.banana, C.mango, C.melon, C.dragon, C.lime];
    for (let x = -10; x <= 9; x += 5) {
      v.box(x, 1, 2, x + 3, 4, 6, C.teakD);
      const f = fr[((x + 10) / 5 + seed) % fr.length];
      for (let i = x; i <= x + 3; i++) for (let k = 2; k <= 6; k++) v.set(i, 5 + ((i + k) % 2), k, f);
    }
    for (let x = -10; x <= 9; x += 3) v.box(x, 10, 9, x + 1, 12, 9, C.banana);
  } else {
    for (let x = -10; x <= 9; x += 4) for (let y = 1; y < 8; y += 3) v.box(x, y, -8, x + 2, y + 2, -6, r() < 0.5 ? C.basket : C.basketD);
  }
  // a hanging sign
  v.box(-5, 16, 10, 4, 18, 10, kind === 'tea' ? C.tarpB : C.tarpG);
  v.set(-3, 17, 11, C.trim), v.set(0, 17, 11, C.trim), v.set(2, 17, 11, C.trim);
  return v;
}

/** the seafood restaurant on a deck over the water, strung with lanterns */
export function restaurant(seed) {
  const r = rng(seed);
  const v = new Vox(-30, -44, -20, 30, 34, 22);
  v.box(-28, -1, -18, 27, 0, 19, C.plank);
  for (let x = -28; x < 28; x += 7) for (let z = -18; z < 20; z += 9) for (let y = -44; y < -1; y++) v.box(x, y, z, x + 1, y, z + 1, y > -6 ? C.pile : y > -14 ? (r() < 0.4 ? C.shellW : C.moss) : C.pileD);
  // the kitchen at the back
  v.box(-28, 1, -18, -8, 16, -10, C.white);
  for (let x = -26; x < -9; x += 4) v.set(x, 9, -10, C.win);
  tinRoof(v, -28, -8, -18, -10, 17, ROOFS[1], r, 0.6);
  // a half roof over the tables, posts, railings
  for (let x = -6; x < 28; x++) for (let z = -18; z < 2; z++) v.set(x, 18 - ((z + 18) >> 3), z, x % 2 ? C.blue : C.blueD);
  for (let x = -6; x < 28; x += 8) v.box(x, 1, 1, x, 15, 1, C.teak);
  for (let x = -28; x < 28; x++) for (const z of [19]) v.box(x, 1, z, x, 3, z, x % 3 ? C.teakL : C.teak);
  for (let z = -18; z < 20; z++) v.box(27, 1, z, 27, 3, z, z % 3 ? C.teakL : C.teak);
  // tables with white cloths and plates of crab and prawn
  for (let x = -4; x < 24; x += 8) for (const z of [-12, -2, 8, 14]) {
    v.box(x, 1, z, x + 3, 3, z + 2, C.white);
    v.set(x + 1, 4, z + 1, r() < 0.5 ? C.crab : C.prawn);
    for (const a of [-2, 5]) v.box(x + a, 1, z, x + a, 2, z + 2, C.teakD);
  }
  // lanterns along the eaves and a string of lights to the water
  for (let x = -5; x < 28; x += 3) v.set(x, 14 - ((x * 7) % 2), 2, x % 6 ? C.lantR : C.lantY);
  for (let z = -16; z < 19; z += 3) v.set(27, 8, z, C.lantY);
  // a barbecue with coals
  v.box(-6, 1, 12, -2, 4, 15, C.dark), v.box(-5, 5, 13, -3, 5, 14, C.coal);
  return v;
}

/** the passenger jetty's shelter: benches, a ticket window, a timetable board */
export function shelter(seed) {
  const r = rng(seed);
  const v = new Vox(-14, -1, -10, 14, 24, 10);
  for (const x of [-12, 11]) for (const z of [-8, 7]) v.box(x, 0, z, x, 14, z, C.teak);
  tinRoof(v, -12, 11, -8, 7, 15, ROOFS[1], r, 0.6);
  for (const z of [-6, 5]) v.box(-10, 0, z, 9, 2, z, C.teakL);
  v.box(-12, 0, -8, -8, 12, -5, C.sky), v.set(-10, 8, -5, C.win);
  v.box(4, 5, 7, 10, 10, 7, C.white), v.box(5, 7, 8, 9, 7, 8, C.dark), v.box(5, 9, 8, 8, 9, 8, C.tarpR);
  v.set(0, 13, 0, C.lamp);
  return v;
}

/** the pagoda on the hill: terraces, a bell dome, a gilded spire with its umbrella */
export function pagoda() {
  const v = new Vox(-30, 0, -30, 30, 110, 30);
  // three square terraces with railings
  for (const [h, y0, y1] of [[28, 0, 4], [22, 5, 8], [17, 9, 12]]) {
    v.sq(h, y0, y1, C.stupa);
    v.edge(h, y1 + 1, y1 + 2, (i) => (i % 3 ? C.stupaD : C.gold));
  }
  // corner shrines
  for (const [x, z] of [[-24, -24], [23, -24], [-24, 23], [23, 23]]) v.box(x - 2, 5, z - 2, x + 2, 12, z + 2, C.stupa), v.box(x - 1, 13, z - 1, x + 1, 16, z + 1, C.gold);
  // the bell: rings of moulding, then the dome
  let y = 13;
  for (const r of [15, 13.5, 12]) v.disc(r, y, y + 1, C.stupaD), (y += 2);
  for (let k = 0; k < 20; k++, y++) v.disc(11.5 * Math.cos((k / 20) * 1.35) + 0.4, y, y, k > 15 ? C.gold : C.stupa);
  // the spire: banana bud, gilded rings, umbrella, vane, diamond orb
  for (let k = 0; k < 34; k++, y++) {
    const r = 4.8 * (1 - k / 34) + 0.8 + (k % 4 === 0 ? 0.6 : 0);
    v.disc(r, y, y, k % 4 === 0 ? C.goldL : C.gold);
  }
  v.disc(3.2, y, y + 1, C.goldL);
  y += 2;
  v.box(0, y, 0, 0, y + 6, 0, C.goldL);
  v.box(-1, y + 7, -1, 0, y + 8, 0, C.beam);
  return v;
}

/** a timber lookout over the harbour */
export function lookout(seed) {
  const r = rng(seed);
  const v = new Vox(-10, 0, -10, 10, 64, 10);
  for (const x of [-7, 6]) for (const z of [-7, 6]) for (let y = 0; y < 48; y++) v.set(x + Math.round((x < 0 ? 1 : -1) * y * 0.05), y, z + Math.round((z < 0 ? 1 : -1) * y * 0.05), C.teak);
  for (let y = 8; y < 44; y += 12) for (let i = -6; i < 6; i++) v.set(i, y + Math.round(i * 0.4), -6, C.teakD), v.set(i, y - Math.round(i * 0.4), 5, C.teakD);
  v.box(-8, 44, -8, 7, 45, 7, C.plank);
  v.edge(8, 46, 48, (i) => (i % 2 ? C.teakL : C.teak));
  tinRoof(v, -8, 7, -8, 7, 56, ROOFS[0], r, 0.6);
  for (const x of [-8, 7]) for (const z of [-8, 7]) v.box(x, 46, z, x, 55, z, C.teak);
  // a stair zigzag up one side
  for (let y = 0; y < 44; y++) v.set(8 + ((y >> 3) % 2), y, -6 + (y % 8), C.plankD);
  return v;
}

/** the lighthouse: red and white bands, a gallery, the lantern room and a red cap */
export function lighthouse() {
  const v = new Vox(-14, 0, -14, 14, 96, 14);
  v.sq(12, 0, 6, C.stone);
  v.box(-12, 0, 6, -2, 14, 13, C.white), v.box(-12, 15, 6, -2, 15, 13, C.red); // keeper's house
  for (let y = 7; y < 72; y++) {
    const r = 8.5 - (y - 7) * 0.045;
    v.disc(r, y, y, Math.floor((y - 7) / 10) % 2 ? C.lhRed : C.lhWhite);
  }
  for (const y of [22, 40, 58]) v.box(-1, y, -9, 0, y + 3, -9, C.glass);
  v.disc(8, 72, 73, C.dark);
  for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; v.set(Math.round(Math.cos(t) * 7.5), 74, Math.round(Math.sin(t) * 7.5), C.dark), v.set(Math.round(Math.cos(t) * 7.5), 75, Math.round(Math.sin(t) * 7.5), C.dark); }
  // the lantern: glass all round, the lamp burning inside
  for (let y = 74; y < 84; y++) v.disc(4.5, y, y, (x, Y, z) => (Math.abs(x) + Math.abs(z) < 3 ? C.beam : (x + z + Y) % 6 === 0 ? C.dark : C.glass));
  for (let k = 0; k < 7; k++) v.disc(5.2 - k * 0.75, 84 + k, 84 + k, C.lhRed);
  v.box(0, 91, 0, 0, 94, 0, C.dark);
  return v;
}

/** a small harbour light on the end of the breakwater */
export function beacon() {
  const v = new Vox(-5, 0, -5, 5, 34, 5);
  v.sq(4, 0, 3, C.stone);
  for (let y = 4; y < 26; y++) v.disc(2.6, y, y, Math.floor((y - 4) / 4) % 2 ? C.lhWhite : C.lhRed);
  v.disc(3, 26, 26, C.dark);
  v.disc(2, 27, 30, C.lantR);
  v.disc(2.5, 31, 31, C.lhRed);
  return v;
}

/** props, each a small mesh at 1/8 unit voxels */
const prop = (w, h, fn) => {
  const v = new Vox(-w, 0, -w, w, h, w);
  fn(v);
  return meshVox(v, 0.125, { bottom: false });
};
export const PROPS = {
  crates: () => prop(9, 18, (v) => { v.box(-8, 0, -6, -1, 6, 1, C.crate); v.box(0, 0, -6, 7, 6, 1, C.crateR); v.box(-5, 7, -5, 2, 13, 2, C.crateY); for (let x = -8; x < 8; x += 2) v.set(x, 3, 2, C.trim); }),
  baskets: () => prop(8, 10, (v) => { for (const [x, z, c] of [[-4, -3, C.basket], [3, -2, C.basketD], [-1, 4, C.basket]]) { v.disc(3.4, 0, 5, c, x, z); v.disc(2.6, 5, 5, C.fish, x, z); } }),
  floats: () => prop(8, 10, (v) => { for (const [x, y, z, c] of [[-3, 2, 0, C.float], [2, 2, -2, C.floatW], [0, 2, 3, C.floatY], [-1, 6, 0, C.float], [4, 2, 3, C.float]]) v.ell(x, y, z, 2.4, 2.4, 2.4, c); }),
  buckets: () => prop(6, 8, (v) => { v.disc(2.6, 0, 5, C.bucket, -2, 0); v.disc(2.6, 0, 5, C.bucketR, 3, 2); v.disc(2, 5, 5, C.ice, -2, 0); }),
  nets: () => prop(9, 6, (v) => v.ell(0, 0, 0, 8, 4, 6, (x, y, z) => ((x + y + z) % 3 ? C.net : C.float))),
  ice: () => prop(8, 12, (v) => { for (let k = 0; k < 3; k++) v.box(-6 + k, k * 4, -4, 5 - k, k * 4 + 3, 4, k % 2 ? C.iceD : C.ice); }),
  cart: () => prop(10, 12, (v) => { v.box(-8, 4, -4, 7, 5, 3, C.plank); for (const x of [-6, 5]) v.box(x, 0, -5, x + 1, 3, -5, C.wheel), v.box(x, 0, 4, x + 1, 3, 4, C.wheel); v.box(-12 + 2, 6, -1, -9, 6, 0, C.teakD); v.box(-6, 6, -3, 5, 8, 2, C.basket); }),
  coil: () => prop(5, 3, (v) => v.disc(4, 0, 1, (x, y, z) => (x * x + z * z > 4 ? C.rope : 0))),
  bike: () => prop(10, 12, (v) => { v.box(-8, 0, 0, -6, 4, 0, C.wheel); v.box(5, 0, 0, 7, 4, 0, C.wheel); v.box(-6, 4, 0, 5, 6, 0, C.cabB); v.box(-3, 7, 0, 1, 7, 0, C.dark); v.box(5, 6, 0, 5, 10, 0, C.chrome); v.box(4, 10, -2, 6, 10, 2, C.dark); }),
  truck: () => prop(20, 26, (v) => {
    // a light truck: blue cab, wooden tray with a canopy
    for (const x of [-12, 9]) for (const z of [-7, 6]) v.box(x, 0, z, x + 3, 3, z, C.wheel);
    v.box(-16, 3, -7, 17, 5, 6, C.dark);
    v.box(8, 6, -7, 17, 16, 6, C.cabB), v.box(15, 10, -6, 17, 15, 5, C.glass), v.box(16, 6, -6, 17, 8, 5, C.chrome);
    v.box(-16, 6, -7, 6, 9, 6, C.plank);
    for (const x of [-16, 6]) for (const z of [-7, 6]) v.box(x, 10, z, x, 18, z, C.teak);
    v.box(-16, 19, -7, 6, 19, 6, C.tarpG);
    v.box(-14, 10, -5, -8, 14, 4, C.crate), v.box(-6, 10, -5, 2, 12, 4, C.basket);
  }),
  bbq: () => prop(8, 18, (v) => { v.box(-6, 0, -3, 5, 6, 2, C.dark); v.box(-5, 7, -2, 4, 7, 1, C.coal); for (let x = -5; x < 5; x += 2) v.set(x, 8, 0, C.prawn); v.box(-7, 14, -4, 6, 14, 3, C.tarpO); for (const x of [-7, 6]) v.box(x, 0, 3, x, 13, 3, C.teak); }),
  umbrella: () => prop(14, 22, (v) => { v.box(0, 0, 0, 0, 16, 0, C.teak); for (let y = 0; y < 4; y++) v.disc(12 - y * 3, 15 + y, 15 + y, (x, Y, z) => ((Math.atan2(z, x) * 4 / Math.PI + 8) | 0) % 2 ? C.tarpR : C.white); v.box(-6, 0, -4, 5, 5, 3, C.teakD); v.box(-5, 6, -3, 4, 6, 2, C.fishR); }),
};
