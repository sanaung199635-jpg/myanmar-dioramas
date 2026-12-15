// The boats of the archipelago: trawlers and long-tails of the fishing fleet, sampans, a sailing
// yacht, the island tour boat, the ferry to the resort, speedboats, the pearl farm's work boat and
// a coaster with cargo. They find their way through the water on a grid (never over the land),
// ride the swell, leave wakes, light their lamps at night and keep the fishermen's day: out at
// dawn, nets down, home at noon to unload at the market.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, GLOW } from './voxel.js';
import { G } from './voxel.js';
import { LO, HI, N, H, terrainY, isSolid, SEA, TIDE } from './terrain.js';
import { PLAN, DECK } from './port.js';
import { ISLES, HARBOR, PEARL_BAY, REEF } from './layout.js';

const B = {
  hullB: pal('#2f6fb0'), hullR: pal('#c8402e'), hullG: pal('#2f8a5a'), hullY: pal('#e8b830'), hullW: pal('#f4f0e8'), hullK: pal('#2a2a30'), hullT: pal('#2a9a9a'),
  wood: pal('#9a6a42'), woodD: pal('#6a4628'), woodL: pal('#c09060'), deck: pal('#b89068'), bottom: pal('#8a3a2a'), stripe: pal('#f8f4ea'),
  cabin: pal('#f2eee4'), cabinB: pal('#4f8fc8'), glass: pal('#3a5a6a'), roof: pal('#d84a3a'), roofB: pal('#3f6fa5'), canvas: pal('#e8e0c8'), sail: pal('#fbfaf6'),
  engine: pal('#5a5a5a', { m: 0.5 }), metal: pal('#a0a4a8', { m: 0.6 }), net: pal('#2f6f6a'), float: pal('#f06a2c'), crate: pal('#3f87b8'), crateR: pal('#c4473a'),
  lamp: pal('#ffe6a0', { e: 1, g: GLOW.LAMP }), red: pal('#ff4a3a', { e: 1, g: GLOW.LAMP }), green: pal('#4aff8a', { e: 1, g: GLOW.LAMP }),
  skin: pal('#b5784c'), shirt: pal('#e8e4da'), shirtB: pal('#3f6fb0'), longyi: pal('#6a3a5a'), hat: pal('#d8b56c'), life: pal('#ff7a2a'),
  flagR: pal('#d83a2e'), flagY: pal('#f2c42c'), flagG: pal('#3a9a4a'), flagW: pal('#fbfaf6'), tire: pal('#222222'),
};
/** a hull along z: pointed, raised bow at +z, transom at -z; waterline at y = 0 */
function hull(v, L, W, top, side, below, { bow = 4, sheer = 3, flat = false } = {}) {
  for (let z = -L; z <= L; z++) {
    const t = (z + L) / (2 * L), nose = t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.6 : 1, tail = t < 0.08 ? 0.85 + t * 1.8 : 1;
    const w = Math.max(1, Math.round(W * nose * tail)), rise = Math.round(Math.max(0, t - 0.7) * bow * 3.3);
    for (let y = -4; y <= top + rise; y++) {
      const k = y < 0 ? (1 - (y + 4) / 4) : 0, ww = flat ? w : Math.round(w * (1 - k * 0.55));
      for (let x = -ww; x < ww; x++) {
        const edge = x === -ww || x === ww - 1 || z === -L || (t > 0.7 && Math.abs(x) >= ww - 2);
        if (y === top + rise || edge || y === -4) v.set(x, y, z, y < -1 ? below : y === top + rise ? side === B.hullW ? B.stripe : B.stripe : y === top + rise - 1 ? B.stripe : side);
      }
    }
    // the deck inside
    for (let x = -w + 1; x < w - 1; x++) v.set(x, Math.min(top - 2, 1), z, B.deck);
  }
}
const person = (v, x, y, z, shirt = B.shirt, hat = true) => {
  v.box(x, y, z, x + 1, y + 2, z + 1, B.longyi);
  v.box(x, y + 3, z, x + 1, y + 5, z + 1, shirt);
  v.box(x, y + 6, z, x + 1, y + 7, z + 1, B.skin);
  if (hat) v.box(x - 1, y + 8, z - 1, x + 2, y + 8, z + 2, B.hat), v.box(x, y + 9, z, x + 1, y + 9, z + 1, B.hat);
};
// ---------------------------------------------------------------- the nine kinds
const TYPES = {
  trawler: { L: 7, W: 2.2, speed: 4.5, make: (seed, col) => {
    const v = new Vox(-12, -6, -32, 12, 36, 34), c = [B.hullB, B.hullR, B.hullG, B.hullT][seed % 4];
    hull(v, 28, 9, 6, c, B.bottom, { bow: 5 });
    // wheelhouse aft, a mast with a boom forward, nets heaped on deck, outrigger poles
    v.box(-6, 2, -22, 5, 12, -12, B.cabin), v.box(-5, 8, -12, 4, 10, -12, B.glass), v.box(-7, 13, -23, 6, 13, -11, B.roof);
    v.set(-6, 11, -12, B.lamp), v.box(0, 14, -18, 0, 20, -18, B.metal), v.set(0, 21, -18, B.lamp);
    v.box(0, 2, 4, 0, 30, 4, B.woodD), v.box(0, 18, 4, 0, 18, 24, B.woodD), v.set(0, 31, 4, B.lamp);
    for (const s of [-1, 1]) for (let k = 0; k < 14; k++) v.set(s * (8 + k), 10 + k, 2, B.wood);
    v.ell(0, 3, 14, 6, 2.5, 6, (x, y, z) => ((x + y + z) % 3 ? B.net : B.float));
    person(v, -2, 2, -6, B.shirtB), person(v, 3, 2, 8), person(v, -4, 2, 20, B.shirt, false);
    v.set(-10, 6, 0, B.red), v.set(9, 6, 0, B.green);
    for (let k = 0; k < 5; k++) v.box(-8 + k * 3, 3, -28, -7 + k * 3, 4, -27, k % 2 ? B.crate : B.crateR);
    return v;
  } },
  longtail: { L: 6, W: 1.2, speed: 6.5, make: (seed) => {
    const v = new Vox(-8, -6, -30, 8, 18, 30), c = [B.hullB, B.hullY, B.hullR, B.hullG][seed % 4];
    hull(v, 24, 5, 3, c, B.bottom, { bow: 9 });
    // the long-tail: an engine on a swivel, the shaft trailing out behind
    v.box(-2, 3, -24, 1, 7, -21, B.engine);
    for (let k = 0; k < 10; k++) v.box(0, 3 - Math.round(k * 0.4), -25 - k, 0, 3 - Math.round(k * 0.4), -25 - k, B.metal);
    v.box(-3, 5, -8, 2, 5, 6, B.canvas);
    for (const z of [-8, 6]) v.box(-3, 2, z, -3, 5, z, B.woodD), v.box(2, 2, z, 2, 5, z, B.woodD);
    person(v, -1, 1, -19, B.shirtB);
    if (seed % 2) person(v, -1, 1, 0, B.shirt, false), person(v, 0, 1, 10);
    // garlands on the bow post
    for (let y = 8; y < 14; y++) v.set(0, y, 23, y % 2 ? B.flagR : B.flagY);
    v.set(0, 8, -22, B.lamp);
    return v;
  } },
  sampan: { L: 3, W: 1, speed: 1.6, make: (seed) => {
    const v = new Vox(-6, -6, -16, 6, 14, 16);
    hull(v, 12, 4, 2, B.wood, B.woodD, { bow: 4 });
    person(v, -1, 1, -4, seed % 2 ? B.shirtB : B.shirt);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) v.set(s * (3 + k), 3 - (k >> 1), -3 - (k >> 2), B.woodL);
    v.box(-2, 2, 4, 1, 3, 8, B.crate);
    return v;
  } },
  sail: { L: 5, W: 1.8, speed: 3.6, make: () => {
    const v = new Vox(-10, -10, -24, 10, 60, 24);
    hull(v, 20, 7, 4, B.hullW, B.hullB, { bow: 3 });
    v.box(-3, 2, -14, 2, 7, -4, B.cabin), v.box(-3, 5, -4, 2, 6, -4, B.glass);
    v.box(0, 3, 0, 0, 56, 0, B.metal);
    for (let y = 8; y < 54; y++) {
      const w = Math.round((1 - (y - 8) / 46) * 16);
      for (let z = -w; z < 0; z++) v.set(0, y, z - 1, B.sail);
      const j = Math.round((1 - (y - 8) / 46) * 13);
      for (let z = 1; z <= j; z++) if (y < 50) v.set(0, y, z + 1, B.sail);
    }
    for (let k = 0; k < 4; k++) v.set(0, 57 + k, -1 - k, B.flagR);
    v.set(0, 57, 0, B.lamp);
    person(v, -1, 2, -18, B.shirtB, false);
    return v;
  } },
  tour: { L: 7, W: 2.4, speed: 3.8, make: (seed) => {
    const v = new Vox(-12, -6, -32, 12, 30, 32);
    hull(v, 26, 10, 5, B.hullW, B.hullT, { bow: 4 });
    // a canopy over benches full of visitors
    for (let x = -8; x <= 7; x += 15) for (let z = -18; z <= 14; z += 8) v.box(x, 2, z, x, 13, z, B.metal);
    for (let x = -9; x <= 8; x++) for (let z = -20; z <= 16; z++) v.set(x, 14, z, (z >> 2) % 2 ? B.roofB : B.canvas);
    const shirts = [B.shirtB, B.flagR, B.flagY, B.shirt, B.life, B.flagG];
    for (let z = -16; z < 14; z += 5) for (const x of [-7, -3, 2, 5]) person(v, x, 2, z, shirts[(x + z + 99) % 6], (x + z) % 3 === 0);
    for (let z = -20; z < 16; z += 3) v.set(-9, 13, z, B.lamp), v.set(8, 13, z, B.lamp);
    v.box(-2, 2, -26, 1, 9, -22, B.cabinB);
    return v;
  } },
  ferry: { L: 10, W: 3.4, speed: 3.2, make: () => {
    const v = new Vox(-16, -6, -44, 16, 40, 44);
    hull(v, 40, 14, 7, B.hullW, B.hullB, { bow: 3, flat: true });
    // two decks with rows of windows, a bridge, a funnel
    v.box(-11, 2, -30, 10, 14, 24, B.cabin);
    for (let z = -28; z < 22; z += 3) for (const x of [-11, 10]) v.box(x, 8, z, x, 11, z + 1, B.glass);
    v.box(-12, 15, -31, 11, 15, 25, B.roofB);
    v.box(-8, 16, -20, 7, 24, 12, B.cabin), v.box(-8, 20, 12, 7, 22, 12, B.glass), v.box(-9, 25, -21, 8, 25, 13, B.roofB);
    v.box(-2, 26, -12, 1, 32, -8, B.hullY), v.box(-2, 33, -12, 1, 33, -8, B.hullK);
    for (let z = -28; z < 22; z += 4) v.set(-12, 14, z, B.lamp), v.set(11, 14, z, B.lamp);
    for (let x = -10; x < 10; x += 4) person(v, x, 16, -26, [B.shirtB, B.flagR, B.shirt, B.flagY, B.life][(x + 20) % 5], false);
    v.set(-13, 8, 30, B.red), v.set(12, 8, 30, B.green), v.set(0, 34, -10, B.lamp);
    for (const s of [-1, 1]) for (let z = -36; z < 34; z += 10) v.box(s * 14 - (s > 0 ? 1 : 0), 3, z, s * 14 - (s > 0 ? 1 : 0), 4, z + 2, B.tire);
    return v;
  } },
  speed: { L: 4, W: 1.4, speed: 9, make: (seed) => {
    const v = new Vox(-8, -6, -18, 8, 14, 20);
    hull(v, 15, 6, 3, seed % 2 ? B.hullW : B.hullY, B.hullK, { bow: 3 });
    v.box(-4, 4, -2, 3, 6, 4, B.glass), v.box(-4, 7, 3, 3, 7, 5, B.glass);
    v.box(-3, 2, -14, 2, 6, -12, B.engine);
    person(v, -1, 2, -6, B.life, false), seed % 2 && person(v, 1, 2, -10, B.shirtB, false);
    v.set(0, 8, -9, B.lamp);
    return v;
  } },
  pearl: { L: 4.5, W: 2, speed: 2.4, make: () => {
    const v = new Vox(-10, -6, -20, 10, 20, 20);
    hull(v, 17, 8, 3, B.hullG, B.bottom, { bow: 2, flat: true });
    // a flat working deck, baskets of shells, a winch and a little awning
    v.box(-6, 2, -4, 5, 2, 10, B.deck);
    for (let k = 0; k < 6; k++) v.box(-5 + (k % 3) * 4, 3, -2 + (k >> 1) * 4, -3 + (k % 3) * 4, 4, (k >> 1) * 4, k % 2 ? B.woodL : B.wood);
    v.box(-6, 2, -14, 5, 11, -8, B.canvas), v.box(-7, 12, -15, 6, 12, -7, B.roof);
    v.box(4, 3, 12, 5, 8, 13, B.metal), v.box(0, 8, 12, 4, 8, 12, B.metal);
    person(v, -2, 2, 4, B.shirtB), person(v, 2, 2, -11, B.shirt);
    v.set(-6, 10, -8, B.lamp);
    return v;
  } },
  cargo: { L: 9, W: 3, speed: 2.4, make: () => {
    const v = new Vox(-14, -6, -40, 14, 34, 40);
    hull(v, 36, 12, 8, B.hullK, B.bottom, { bow: 4, flat: true });
    // stacked crates and sacks, a bridge aft, a derrick
    for (let z = -12; z < 26; z += 6) for (let x = -9; x < 9; x += 6) {
      const h = 3 + ((x * 7 + z * 3 + 99) % 3) * 3;
      v.box(x, 2, z, x + 4, 2 + h, z + 4, [B.crate, B.crateR, B.hullY, B.woodL][(x + z + 99) % 4]);
    }
    v.box(-8, 2, -34, 7, 16, -22, B.cabin), v.box(-7, 12, -22, 6, 14, -22, B.glass), v.box(-9, 17, -35, 8, 17, -21, B.hullR);
    v.box(0, 18, -28, 0, 26, -28, B.metal), v.set(0, 27, -28, B.lamp);
    v.box(0, 2, 30, 0, 22, 30, B.woodD), for0(v);
    v.set(-12, 9, 0, B.red), v.set(11, 9, 0, B.green);
    person(v, -2, 2, -18, B.shirtB);
    return v;
  } },
};
function for0(v) {
  for (let k = 0; k < 16; k++) v.set(0, 22 - (k >> 1), 30 - k, B.metal);
}
const FLAG = (() => {
  const v = new Vox(0, 0, -1, 9, 7, 1);
  v.box(0, 0, 0, 8, 2, 0, B.flagY), v.box(0, 3, 0, 8, 4, 0, B.flagG), v.box(0, 5, 0, 8, 6, 0, B.flagR);
  v.set(4, 3, 0, B.flagW);
  return meshVox(v, 0.18, { bottom: false });
})();

// ---------------------------------------------------------------- navigation
const CELL = 2, NC = N / CELL;
export class Nav {
  constructor() {
    // a cell is open water if it is deep enough at the lowest tide and free of piles
    this.open = new Uint8Array(NC * NC);
    for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
      let ok = 1;
      for (let b = 0; b < CELL && ok; b++) for (let a = 0; a < CELL && ok; a++) {
        const x = LO + i * CELL + a + 0.5, z = LO + j * CELL + b + 0.5;
        if (H[(i * CELL + a) + (j * CELL + b) * N] > SEA - TIDE - 1.1 || isSolid(x, z)) ok = 0;
      }
      if (i < 2 || j < 2 || i >= NC - 2 || j >= NC - 2) ok = 0;
      this.open[i + j * NC] = ok;
    }
    // keep away from the shore where we can: cost grows near land
    this.cost = new Float32Array(NC * NC).fill(1);
    for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
      let near = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!this.isOpen(i + a, j + b)) near++;
      this.cost[i + j * NC] = 1 + near * 0.35;
    }
  }
  isOpen(i, j) {
    return i >= 0 && j >= 0 && i < NC && j < NC && this.open[i + j * NC] === 1;
  }
  cellOf(x, z) {
    return [Math.floor((x - LO) / CELL), Math.floor((z - LO) / CELL)];
  }
  /** the nearest open cell to a point */
  snap(x, z) {
    const [i0, j0] = this.cellOf(x, z);
    for (let r = 0; r < 20; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) === r && this.isOpen(i, j)) return [i, j];
    return [i0, j0];
  }
  center(i, j) {
    return [LO + (i + 0.5) * CELL, LO + (j + 0.5) * CELL];
  }
  /** can a boat go straight from a to b */
  clear(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 0.8);
    for (let k = 0; k <= n; k++) {
      const [i, j] = this.cellOf(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
      if (!this.isOpen(i, j)) return false;
    }
    return true;
  }
  /** A* from one point to another through open water; the path is pulled straight where it can be */
  path(from, to) {
    const s = this.snap(from[0], from[1]), t = this.snap(to[0], to[1]);
    const S = s[0] + s[1] * NC, T = t[0] + t[1] * NC;
    const g = new Float32Array(NC * NC).fill(1e9), came = new Int32Array(NC * NC).fill(-1), done = new Uint8Array(NC * NC);
    const heap = [[0, S]];
    g[S] = 0;
    const hx = (n) => Math.hypot((n % NC) - t[0], ((n / NC) | 0) - t[1]);
    while (heap.length) {
      // a small binary heap
      let top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      const n = top[1];
      if (done[n]) continue;
      done[n] = 1;
      if (n === T) break;
      const i = n % NC, j = (n / NC) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        if (!this.isOpen(i + a, j + b) || (a && b && (!this.isOpen(i + a, j) || !this.isOpen(i, j + b)))) continue;
        const m = i + a + (j + b) * NC, c = g[n] + (a && b ? 1.414 : 1) * this.cost[m];
        if (c < g[m]) {
          g[m] = c;
          came[m] = n;
          heap.push([c + hx(m), m]);
          let k = heap.length - 1;
          while (k > 0) {
            const p = (k - 1) >> 1;
            if (heap[p][0] <= heap[k][0]) break;
            [heap[p], heap[k]] = [heap[k], heap[p]];
            k = p;
          }
        }
      }
    }
    if (came[T] < 0 && S !== T) return [to];
    const cells = [];
    for (let n = T; n >= 0 && n !== S; n = came[n]) cells.push(this.center(n % NC, (n / NC) | 0));
    cells.reverse();
    const pts = [from, ...cells, to];
    // string pulling
    const out = [pts[0]];
    let k = 0;
    while (k < pts.length - 1) {
      let m = pts.length - 1;
      while (m > k + 1 && !this.clear(pts[k], pts[m])) m--;
      out.push(pts[m]);
      k = m;
    }
    return out;
  }
}

// ---------------------------------------------------------------- the fleet
export class Fleet {
  constructor(scene, sea, { dense = 1 } = {}) {
    this.sea = sea;
    this.nav = new Nav();
    this.r = rng(77);
    this.boats = [];
    const mat = voxMat(0.25, ['FLAG'].slice(0, 0)), fm = voxMat(0.18, ['FLAG']);
    const geos = {};
    const make = (type, seed) => {
      const k = type + (seed % 4);
      return (geos[k] ||= meshVox(TYPES[type].make(seed), 0.25, { bottom: true }));
    };
    const add = (type, seed, home, o = {}) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(make(type, seed), mat);
      m.castShadow = m.receiveShadow = true;
      m.name = 'boat';
      g.add(m);
      const T = TYPES[type];
      const f = new THREE.Mesh(FLAG, fm);
      f.position.set(0, type === 'ferry' ? 9 : type === 'cargo' ? 5.5 : 2.4, -T.L + 0.4);
      f.castShadow = true;
      g.add(f);
      g.name = type;
      scene.add(g);
      const b = { type, g, mesh: m, T, x: home[0], z: home[1], yaw: home[2] || 0, speed: 0, want: 0, path: null, state: 'moored', home: [...home], seed, y: SEA, wake: 0, lights: 0, ...o };
      g.userData.boat = b;
      this.boats.push(b);
      return b;
    };
    // moorings: along the three cove piers, off the stilt houses, at the jetties
    const moor = [];
    for (const p of PLAN.piers.slice(0, 3)) {
      const dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      for (const t of [0.45, 0.85]) for (const s of [-1, 1]) {
        const x = p.a[0] + dx * t - uz * s * 3.4, z = p.a[1] + dz * t + ux * s * 3.4;
        moor.push([x, z, Math.atan2(ux, uz)]);
      }
    }
    for (const st of PLAN.stilts) {
      const x = st.x + Math.sin(st.rot) * 6.5 + Math.cos(st.rot) * 2, z = st.z + Math.cos(st.rot) * 6.5 - Math.sin(st.rot) * 2;
      if (this.nav.isOpen(...this.nav.cellOf(x, z))) moor.push([x, z, st.rot + Math.PI / 2]);
    }
    const J = PLAN.jetty, RJ = PLAN.rjetty;
    this.ferryA = [J.x + 5.5, J.z1 + 4, Math.PI];
    this.ferryB = [RJ.x + 5.5, RJ.z1 - 4, 0];
    // the fleet
    const r = this.r;
    let m = 0;
    const next = () => moor[m++ % moor.length];
    for (let i = 0; i < 6; i++) add('trawler', i, next(), { fisher: true });
    for (let i = 0; i < 7; i++) add('longtail', i, next(), { fisher: i < 4 });
    for (let i = 0; i < 4; i++) add('sampan', i, next(), { fisher: i < 2, near: true });
    add('ferry', 0, this.ferryA, { ferry: true });
    add('tour', 0, [J.x - 6, J.z1 + 2, Math.PI], { tour: true });
    add('tour', 1, [HARBOR.x + 4, HARBOR.z + 14, 0.6], { tour: true, phase: 0.5 });
    add('sail', 0, [96, 134, 0.2], { roam: true }), add('sail', 1, [-60, -80, 1.2], { roam: true });
    add('speed', 0, [RJ.x - 5, RJ.z1 - 2, 0], { speedy: true }), add('speed', 1, [HARBOR.x + 12, HARBOR.z + 6, 1], { speedy: true });
    add('pearl', 0, [PEARL_BAY.x + 4, PEARL_BAY.z - 6, 1.2], { pearl: true });
    add('cargo', 0, [HARBOR.x + 22, HARBOR.z + 26, 2.4], { cargo: true });
    for (const b of this.boats) {
      if (!b.fisher && !this.nav.isOpen(...this.nav.cellOf(b.x, b.z))) [b.x, b.z] = this.nav.center(...this.nav.snap(b.x, b.z));
      b.home = [b.x, b.z, b.yaw];
    }
    // places to fish: open water off the reef and in the south
    this.grounds = [[120, 110], [80, 140], [-40, 100], [-70, -60], [130, -70], [-100, 80], [40, -70]];
    // the island tour: round the main island
    this.loop = [[HARBOR.x + 30, HARBOR.z + 10], [74, -40], [20, -66], [-60, -56], [-78, 20], [-50, 76], [10, 80]];
    this.tmp = new THREE.Vector3();
    this.player = null;
  }
  /** send a boat on its way along a path through the water */
  go(b, to, then, speed = 1) {
    b.path = this.nav.path([b.x, b.z], to);
    if (b.path.length < 2) b.path.unshift([b.x, b.z]);
    b.pi = 1;
    b.then = then;
    b.want = b.T.speed * speed;
    b.state = 'going';
  }
  /** the fishermen's day and everybody else's errands */
  plan(b, hour) {
    const r = this.r;
    if (b === this.player) return;
    if (b.fisher) {
      // out at dawn (staggered), fishing until late morning, home to the market by noon
      const out = 5.4 + (b.seed % 5) * 0.18 + (b.type === 'sampan' ? 0.6 : 0);
      if (b.state === 'moored' && hour > out && hour < 9.5 && b.day !== Math.floor(this.days)) {
        b.day = Math.floor(this.days);
        const gr = b.near ? [HARBOR.x + 30 + r() * 20, HARBOR.z + 20 + r() * 20] : this.grounds[(b.seed + Math.floor(r() * 3)) % this.grounds.length];
        this.go(b, [gr[0] + (r() - 0.5) * 16, gr[1] + (r() - 0.5) * 16], () => ((b.state = 'fishing'), (b.until = 10.6 + r() * 1.2)));
      } else if (b.state === 'fishing' && (hour > b.until || hour < 5)) {
        this.go(b, b.home, () => ((b.state = 'moored'), (b.yaw = b.home[2]), (b.unload = 2)));
      } else if (b.storm && b.state !== 'moored' && b.state !== 'going-home') {
        b.state = 'going-home';
        this.go(b, b.home, () => ((b.state = 'moored'), (b.yaw = b.home[2])), 1.4);
        b.state = 'going-home';
      }
      return;
    }
    if (b.state !== 'moored' && b.state !== 'wait') return;
    if (b.storm) return;
    if ((b.rest = (b.rest || 0) - 1) > 0) return;
    if (b.ferry) {
      const atA = Math.hypot(b.x - this.ferryA[0], b.z - this.ferryA[1]) < 6;
      if (hour > 6 && hour < 20.5) this.go(b, atA ? this.ferryB : this.ferryA, () => ((b.state = 'wait'), (b.rest = 900), (b.yaw = atA ? 0 : Math.PI)));
    } else if (b.tour && hour > 7 && hour < 18.5) {
      const L = this.loop, k = Math.floor(r() * L.length), route = [...L.slice(k), ...L.slice(0, k)];
      b.route = route;
      b.ri = 0;
      const step = () => {
        b.ri++;
        if (b.ri < b.route.length) this.go(b, b.route[b.ri], step);
        else this.go(b, b.home, () => ((b.state = 'wait'), (b.rest = 1500)));
      };
      this.go(b, route[0], step);
    } else if (b.roam || b.speedy || b.cargo || b.pearl) {
      const R = b.pearl ? 20 : b.speedy ? 70 : 90;
      const c = b.pearl ? [PEARL_BAY.x, PEARL_BAY.z] : [b.home[0], b.home[1]];
      for (let t = 0; t < 20; t++) {
        const x = c[0] + (r() - 0.5) * 2 * R, z = c[1] + (r() - 0.5) * 2 * R;
        if (this.nav.isOpen(...this.nav.cellOf(x, z))) {
          this.go(b, [x, z], () => ((b.state = 'wait'), (b.rest = b.speedy ? 60 : 600)));
          break;
        }
      }
    }
  }
  /** bring every boat home now (storm) or let them go again */
  recall(on) {
    for (const b of this.boats) {
      b.storm = on;
      if (on && b.state !== 'moored' && b !== this.player) this.go(b, b.home, () => ((b.state = 'moored'), (b.yaw = b.home[2])), 1.3);
    }
  }
  /** take the helm of a boat: steer it with keys, a stick or a scripted course */
  take(b) {
    if (this.player) this.player.state = 'wait';
    this.player = b;
    if (b) (b.state = 'player'), (b.path = null), (b.want = 0);
  }
  update(dt, hour, st) {
    this.days = (this.days ?? 0) + 0;
    if (this.lastHour !== undefined && hour < this.lastHour - 12) this.days++;
    this.lastHour = hour;
    this.tick = (this.tick || 0) + dt;
    const replan = this.tick > 0.5;
    if (replan) this.tick = 0;
    const seaY = G.uSea.value, sea = this.sea;
    // boats under way push apart from each other, so a fleet leaving harbour doesn't pile into one hull
    const bs = this.boats;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      if (a.state === 'moored' && b.state === 'moored') continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, R = (a.T.L + b.T.L) * 0.55 + a.T.W + b.T.W;
      if (d > R) continue;
      const push = Math.min(1.5, (R - d) * dt * 1.5), ux = dx / d, uz = dz / d;
      const mv = (o, k) => {
        if (o.state === 'moored' || o === this.player) return;
        const nx = o.x + ux * push * k, nz = o.z + uz * push * k;
        if (this.nav.isOpen(...this.nav.cellOf(nx, nz))) (o.x = nx), (o.z = nz);
      };
      mv(a, -1), mv(b, 1);
    }
    for (const b of this.boats) {
      if (replan) this.plan(b, hour);
      // ---- steering
      if (b.state === 'player') {
        const c = st.helm || { f: 0, t: 0, stop: false };
        b.want = c.stop ? 0 : c.f > 0 ? b.T.speed * 1.5 * c.f : c.f < 0 ? -2.5 : b.want * 0.995;
        b.turn = (b.turn || 0) + ((-c.t * (0.9 + Math.min(1, Math.abs(b.speed) / 4))) - (b.turn || 0)) * Math.min(1, dt * 4);
        b.yaw += b.turn * dt * Math.sign(b.speed || 1) * Math.min(1, Math.abs(b.speed) / 1.5 + 0.25);
      } else if (b.path) {
        const p = b.path[b.pi], dx = p[0] - b.x, dz = p[1] - b.z, d = Math.hypot(dx, dz);
        if (d < (b.pi === b.path.length - 1 ? 1.5 : 4)) {
          b.pi++;
          if (b.pi >= b.path.length) {
            b.path = null;
            b.want = 0;
            const t = b.then;
            b.then = null;
            t?.();
          }
        } else {
          const want = Math.atan2(dx, dz), dd = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
          b.yaw += Math.max(-1, Math.min(1, dd * 2)) * dt * (0.5 + 2.4 / b.T.L);
          // slow down for the last stretch and for sharp turns
          b.want = b.T.speed * (st.storm && !b.storm ? 1.3 : 1) * Math.min(1, (d + (b.pi < b.path.length - 1 ? 12 : 0)) / 10) * (Math.abs(dd) > 1 ? 0.4 : 1);
        }
      }
      // keep apart: slow down behind another boat
      if (b.speed > 0.5) for (const o of this.boats) {
        if (o === b) continue;
        const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), ahead = (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / (d || 1);
        if (o.speed > 0.5 && d < b.T.L + o.T.L + 2 && ahead > 0.7 && Math.cos(o.yaw - b.yaw) > 0.3) b.want = Math.min(b.want, Math.max(0.8, o.speed * 0.8));
      }
      b.speed += (b.want - b.speed) * Math.min(1, dt * (b.want < b.speed ? 1.2 : 0.6));
      if (b.state === 'fishing') b.speed *= 0.97;
      // ---- move, unless the bow would run on to land or into a pier
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), nx = b.x + fx * b.speed * dt, nz = b.z + fz * b.speed * dt;
      const bow = (x, z) => {
        const s = Math.sign(b.speed || 1), L = b.T.L * 0.9;
        for (const k of [L, L * 0.4]) {
          const X = x + fx * k * s, Z = z + fz * k * s;
          if (X < LO + 2 || X > HI - 2 || Z < LO + 2 || Z > HI - 2) return false;
          if (terrainY(X, Z) > seaY - 0.7) return false;
          if (b === this.player && isSolid(X, Z) && terrainY(X, Z) < seaY) return false;
        }
        return true;
      };
      if (b.speed !== 0 && (b.state !== 'player' || bow(nx, nz))) (b.x = nx), (b.z = nz);
      else if (b.state === 'player' && b.speed !== 0) (b.speed *= -0.25), (b.bump = 1), sea.drop(b.x + fx * b.T.L, b.z + fz * b.T.L, 1.6, 0.8);
      // ---- ride the swell: height and tilt from four points of the hull
      const t = G.uTime.value, L = b.T.L * 0.8, W = b.T.W;
      const hb = sea.heightAt(b.x + fx * L, b.z + fz * L, t), hs = sea.heightAt(b.x - fx * L, b.z - fz * L, t);
      const hl = sea.heightAt(b.x - fz * W, b.z + fx * W, t), hr = sea.heightAt(b.x + fz * W, b.z - fx * W, t);
      const y = (hb + hs + hl + hr) / 4;
      b.y += (y - b.y) * Math.min(1, dt * 5);
      const pitch = Math.atan2(hs - hb, 2 * L) - b.speed * 0.006, roll = Math.atan2(hl - hr, 2 * W) * 0.8 + (b.turn || 0) * b.speed * -0.012;
      b.pitch = (b.pitch || 0) + (pitch - (b.pitch || 0)) * Math.min(1, dt * 4);
      b.roll = (b.roll || 0) + (roll - (b.roll || 0)) * Math.min(1, dt * 4);
      // a moored boat may sit on the sand at low tide
      const floor = terrainY(b.x, b.z) + 0.9;
      b.g.position.set(b.x, Math.max(b.y, floor) - 0.15 + Math.min(0, b.speed) * 0, b.z);
      b.g.rotation.set(b.pitch, b.yaw, b.roll, 'YXZ');
      // ---- the wake: rings dropped behind, more of them the faster it goes
      b.wake -= dt;
      const sp = Math.abs(b.speed);
      if (sp > 0.6 && b.wake < 0) {
        b.wake = 0.1;
        sea.drop(b.x - fx * b.T.L * 0.9, b.z - fz * b.T.L * 0.9, 0.9 + b.T.W * 0.4, Math.min(0.5, sp * 0.06));
        if (sp > 3) for (const s of [-1, 1]) sea.drop(b.x + fx * b.T.L * 0.7 + fz * s * b.T.W, b.z + fz * b.T.L * 0.7 - fx * s * b.T.W, 0.7, Math.min(0.35, sp * 0.03));
      }
      b.x = Math.max(LO + 3, Math.min(HI - 3, b.x));
      b.z = Math.max(LO + 3, Math.min(HI - 3, b.z));
      if (b.unload > 0) b.unload -= dt / 60;
    }
  }
  /** lamps on the water for the light map */
  lamps(lm, night) {
    if (night < 0.2) return;
    for (const b of this.boats) lm.add(b.x, b.z, b.T.L * 1.4, 0.4 * night, 0.32 * night, 0.18 * night, 0);
  }
}
