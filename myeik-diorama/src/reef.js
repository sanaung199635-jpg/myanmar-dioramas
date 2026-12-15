// The floor of the sea: coral gardens on the reef plateau and in every shallow, meadows of sea
// grass that lean with the swell, giant clams, sponges, sea urchins and starfish, boulders and a
// sea cave, oyster beds in the pearl bay, and a wooden trader lying broken on the sand.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, hash2, fbm, GLOW } from './voxel.js';
import { instanced } from './build.js';
import { LO, HI, SEA, terrainY, kindAt, K, isOcc } from './terrain.js';
import { REEF, WRECK, CAVE, PEARL_BAY } from './layout.js';

// corals fluoresce faintly on a glowing night: they sit in the FEST light group
const F = (hex) => pal(hex, { g: GLOW.FEST, e: 0.04, s: 0 });
export const R = {
  red: F('#e0503e'), redL: F('#f47a62'), pink: F('#f28cb0'), pinkL: F('#ffb6cc'), blue: F('#4f8fe0'), blueL: F('#7cb6ff'),
  purple: F('#9a6ad8'), purpleL: F('#c09cf0'), yellow: F('#f2c440'), yellowL: F('#ffe070'), orange: F('#f08a3a'), teal: F('#3fc0b0'),
  brain: F('#c8b070'), brainD: F('#a89050'), green: F('#7ac060'), cream: F('#f4e2c4'),
  grass: pal('#5f9a5a', { s: 0 }), grassL: pal('#7ab870', { s: 0 }), grassD: pal('#4a7f4a', { s: 0 }),
  rock: pal('#7d8a8a', { s: 0 }), rockD: pal('#5f6b6c', { s: 0 }), rockL: pal('#98a4a2', { s: 0 }), algae: pal('#6f8a4a', { s: 0 }),
  clam: pal('#c8c2b0', { s: 0 }), clamM: F('#3a68c8'), urchin: pal('#2a1f3a', { s: 0 }), sponge: F('#e8a040'),
  wood: pal('#5a4330', { s: 0 }), woodD: pal('#3f2f22', { s: 0 }), woodL: pal('#76583c', { s: 0 }), barn: pal('#d8d0bc', { s: 0 }),
  brass: pal('#b8954a', { m: 0.7, s: 0 }), coin: pal('#ffd24a', { m: 0.9, s: 0, e: 0.15, g: GLOW.FEST }), sail: pal('#c8bca0', { s: 0 }),
  oyster: pal('#8a8478', { s: 0 }), oysterL: pal('#a8a294', { s: 0 }),
};
const small = (w, h, s, fn) => {
  const v = new Vox(-w, 0, -w, w, h, w);
  fn(v, rng(w * 31 + h));
  return meshVox(v, s, { bottom: false });
};
// ---------------------------------------------------------------- corals, each about 2-4 units
/** branching staghorn: forks that reach up and out */
const branching = (a, b, seed) => small(14, 22, 0.14, (v) => {
  const r = rng(seed);
  const grow = (x, y, z, dx, dz, n) => {
    for (let i = 0; i < n; i++) {
      x += dx * 0.6, z += dz * 0.6, y += 1;
      v.box(Math.round(x), y, Math.round(z), Math.round(x) + 1, y, Math.round(z) + 1, i > n - 3 ? b : a);
      if (i === (n >> 1) && n > 5) grow(x, y, z, dx + (r() - 0.5) * 1.4, dz + (r() - 0.5) * 1.4, n - 4);
    }
  };
  for (let k = 0; k < 6; k++) grow(0, 0, 0, Math.cos(k * 1.05 + r()) * 0.9, Math.sin(k * 1.05 + r()) * 0.9, 12 + Math.round(r() * 6));
});
/** brain coral: a dome with meandering grooves */
const brain = () => small(12, 12, 0.14, (v) => v.ell(0, 0, 0, 11, 10, 11, (x, y, z) => (Math.sin(x * 0.9 + Math.sin(z * 0.6) * 2) > 0.35 ? R.brainD : R.brain)));
/** sea fan: a flat lace standing across the current */
const fan = (c, d) => small(14, 26, 0.14, (v) => {
  const r = rng(7);
  v.box(0, 0, 0, 0, 4, 0, d);
  for (let y = 4; y < 25; y++) {
    const w = Math.sin(((y - 4) / 21) * Math.PI) * 12;
    for (let x = -w; x <= w; x++) if ((x + y) % 2 === 0 || r() < 0.4) v.set(Math.round(x), y, Math.round(Math.sin(x * 0.2) * 1.2), (Math.abs(x) + y) % 5 ? c : d);
  }
});
/** table coral: a wide plate on a stalk */
const table = (c, d) => small(16, 10, 0.14, (v) => {
  v.box(-1, 0, -1, 1, 6, 1, d);
  v.disc(15, 7, 7, (x, y, z) => ((x * x + z * z) % 7 ? c : d));
  v.disc(12, 8, 8, c);
});
/** tube sponges and anemones: soft fingers that sway (WEED) */
const anemone = (c, d) => small(8, 10, 0.14, (v) => {
  v.disc(5, 0, 2, d);
  for (let a = 0; a < 24; a++) {
    const t = a * 0.26, rr = 1 + (a % 4);
    const x = Math.round(Math.cos(t) * rr), z = Math.round(Math.sin(t) * rr), h = 4 + (a % 5);
    v.box(x, 3, z, x, 3 + h, z, a % 3 ? c : d);
  }
});
const tubes = (c) => small(6, 16, 0.16, (v) => {
  for (const [x, z, h] of [[0, 0, 14], [3, 1, 10], [-2, 3, 8], [1, -3, 11]]) v.disc(1.8, 0, h, c, x, z), v.disc(1, h - 1, h, R.rockD, x, z);
});
const grass = () => small(5, 14, 0.18, (v) => {
  for (const [x, z, h] of [[0, 0, 13], [-2, 1, 10], [2, -1, 11], [1, 2, 8], [-1, -2, 12], [3, 1, 7], [-3, -1, 9], [0, 3, 6]]) v.box(x, 0, z, x, h, z, h > 10 ? R.grassL : h > 7 ? R.grass : R.grassD);
});
const clam = () => small(8, 6, 0.14, (v) => {
  v.ell(0, 0, 0, 7, 4, 4.6, (x, y, z) => (Math.abs(z) < 1 && y > 1 ? R.clamM : x % 2 ? R.clam : R.oysterL));
});
const urchin = () => small(5, 6, 0.12, (v) => {
  v.ell(0, 2, 0, 2.6, 2.4, 2.6, R.urchin);
  for (let a = 0; a < 14; a++) {
    const t = a * 0.9, p = (a % 3) * 0.5;
    v.set(Math.round(Math.cos(t) * 4.2 * Math.cos(p)), Math.round(2 + Math.sin(p) * 4), Math.round(Math.sin(t) * 4.2 * Math.cos(p)), R.urchin);
  }
});
const oysters = () => small(10, 4, 0.14, (v) => {
  const r = rng(4);
  for (let i = 0; i < 9; i++) v.ell(Math.round((r() - 0.5) * 14), 0, Math.round((r() - 0.5) * 14), 2.8, 1.4, 2, (x) => (x % 2 ? R.oyster : R.oysterL));
});
const stone = (seed) => {
  const v = new Vox(-7, -3, -7, 7, 9, 7), r = rng(seed);
  for (const [x, y, z, a, b, c] of [[0, 1, 0, 6, 4.4, 5], [2, 3, 1, 3.4, 3.6, 3.6], [-2, 1, -2, 4, 3, 3.4]]) v.ell(x, y, z, a, b, c, (X, Y, Z, p, q) => (q > 0.4 && r() < 0.45 ? R.algae : r() < 0.3 ? R.rockD : r() < 0.4 ? R.rockL : R.rock));
  return meshVox(v, 0.5);
};

/** the sea cave: a hump of rock with a dark mouth and a way through */
function cave() {
  const v = new Vox(-30, -4, -24, 30, 30, 24), r = rng(9);
  v.ell(0, 0, 0, 28, 26, 22, (x, y, z, a, b) => (b > 0.6 && r() < 0.5 ? R.algae : r() < 0.25 ? R.rockD : r() < 0.3 ? R.rockL : R.rock));
  // the tunnel
  for (let x = -30; x < 30; x++) for (let y = -3; y < 14; y++) for (let z = -8; z < 8; z++) {
    const q = ((y - 4) / 10) ** 2 + (z / (7 + Math.sin(x * 0.3) * 1.5)) ** 2;
    if (q < 1) v.set(x, y, z, 0);
  }
  // corals on the roof, an anemone at the door
  for (let i = 0; i < 40; i++) {
    const x = Math.round((r() - 0.5) * 40), z = Math.round((r() - 0.5) * 30);
    for (let y = 29; y > -3; y--) if (v.get(x, y, z)) {
      v.box(x, y + 1, z, x, y + 1 + Math.round(r() * 3), z, [R.pink, R.yellow, R.purple, R.teal][i % 4]);
      break;
    }
  }
  return v;
}
/** a small wooden trader on its side: broken ribs, a snapped mast, barnacles, a spill of coins */
function wreck() {
  const v = new Vox(-30, -6, -80, 30, 40, 80), r = rng(13);
  for (let z = -70; z < 70; z++) {
    const t = (z + 70) / 140, half = Math.round(4 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.9) * 22 * (t > 0.85 ? 1 - (t - 0.85) * 3 : 1));
    const broken = z > 10 && z < 34; // a hole torn in the side
    for (let y = 0; y < 30; y++) {
      const w = Math.round(half * Math.sqrt(Math.max(0, 1 - ((30 - y) / 34) ** 2)));
      for (const s of [-1, 1]) {
        if (broken && s > 0 && y > 4 && (z % 4 || y > 20)) continue;
        const ribs = z % 6 === 0;
        const k = y > 26 ? R.woodL : ribs ? R.woodD : r() < 0.08 ? R.barn : r() < 0.06 ? R.algae : (y + (z >> 2)) % 5 ? R.wood : R.woodD;
        v.set(s * w - (s > 0 ? 1 : 0), y, z, k);
      }
      if (y === 0 || (y === 22 && z % 2 === 0)) for (let x = -w; x < w; x++) if (!(broken && x > 4 && y > 0)) v.set(x, y, z, y ? R.woodL : R.woodD);
    }
  }
  // the stump of the mast and the fallen spar beside it, rags of sail
  v.box(-2, 0, -12, 1, 38, -9, R.woodD);
  for (let z = -10; z < 60; z++) v.box(20 + Math.round(z * 0.08), 1, z, 21 + Math.round(z * 0.08), 2, z, R.woodL);
  for (let z = 4; z < 40; z++) for (let y = 3; y < 3 + Math.round(Math.sin(((z - 4) / 36) * Math.PI) * 10); y++) if (r() < 0.6) v.set(22 + Math.round(z * 0.08) + (y >> 2), y, z, R.sail);
  // the stern cabin
  v.box(-14, 22, -66, 13, 32, -50, R.woodL), v.box(-12, 26, -67, 11, 29, -67, R.woodD);
  for (let x = -10; x < 10; x += 5) v.box(x, 27, -67, x + 2, 28, -67, R.rockD);
  // corals have moved in
  for (let i = 0; i < 70; i++) {
    const x = Math.round((r() - 0.5) * 44), z = Math.round((r() - 0.5) * 130);
    for (let y = 39; y > 0; y--) if (v.get(x, y, z)) {
      v.box(x, y + 1, z, x + (i % 2), y + 1 + Math.round(r() * 3), z, [R.pink, R.yellow, R.purple, R.teal, R.red, R.orange][i % 6]);
      break;
    }
  }
  // treasure in the hold
  for (let i = 0; i < 30; i++) v.set(8 + Math.round(r() * 10), 1 + Math.round(r() * 1.4), 14 + Math.round(r() * 14), R.coin);
  v.box(10, 1, 18, 15, 5, 23, R.woodD), v.box(10, 6, 18, 15, 6, 23, R.brass);
  return v;
}

export function buildReef(scene, dense = 1) {
  const r = rng(404), out = { lights: [], spots: {} };
  const lists = {};
  const add = (k, x, y, z, s, rot = r() * 6.28) => (lists[k] ||= []).push({ x, y, z, r: rot, s });
  const KINDS = [
    ['stag', () => branching(R.red, R.redL, 3)], ['stagP', () => branching(R.pink, R.pinkL, 5)], ['stagB', () => branching(R.blue, R.blueL, 8)], ['stagV', () => branching(R.purple, R.purpleL, 11)],
    ['brain', brain], ['fanP', () => fan(R.purple, R.purpleL)], ['fanR', () => fan(R.red, R.orange)], ['fanY', () => fan(R.yellow, R.orange)],
    ['tableY', () => table(R.yellow, R.yellowL)], ['tableT', () => table(R.teal, R.green)], ['anem', () => anemone(R.pinkL, R.cream)], ['anemG', () => anemone(R.green, R.teal)],
    ['tubes', () => tubes(R.sponge)], ['tubesP', () => tubes(R.purple)], ['grass', grass], ['clam', clam], ['urchin', urchin], ['oysters', oysters],
  ];
  const coral = ['stag', 'stagP', 'stagB', 'stagV', 'brain', 'fanP', 'fanR', 'fanY', 'tableY', 'tableT', 'anem', 'anemG', 'tubes', 'tubesP'];
  const seaY = SEA;
  // on the reef: dense; in other shallows: thin; nothing under a pier or a boat's path is checked here
  const N = 9000 * dense;
  for (let i = 0; i < N; i++) {
    const x = LO + 3 + r() * (HI - LO - 6), z = LO + 3 + r() * (HI - LO - 6), y = terrainY(x, z), k = kindAt(x, z), dep = seaY - y;
    if (dep < 2.6 || isOcc(x, z) === 2) continue;
    const reef = k === K.REEF, q = r();
    if (k === K.WEED) {
      if (q < 0.9) add('grass', x, y - 0.1, z, 0.8 + r() * 0.6);
      continue;
    }
    if (reef && dep < 16) {
      if (q < 0.82) add(coral[Math.floor(r() * coral.length)], x, y - 0.15, z, 0.7 + r() * 0.8);
      else if (q < 0.9) add('clam', x, y - 0.1, z, 0.7 + r() * 0.5);
      else add('urchin', x, y, z, 0.8 + r() * 0.4);
      continue;
    }
    if (k === K.SHELL || (Math.hypot((x - PEARL_BAY.x) / PEARL_BAY.a, (z - PEARL_BAY.z) / PEARL_BAY.b) < 1 && q < 0.3)) {
      add('oysters', x, y - 0.05, z, 0.9 + r() * 0.4);
      continue;
    }
    if (dep < 22 && q < 0.07) add(coral[Math.floor(r() * coral.length)], x, y - 0.15, z, 0.6 + r() * 0.6);
    else if (q < 0.1) add('urchin', x, y, z, 0.7);
    else if (q < 0.115) add('grass', x, y - 0.1, z, 0.7 + r() * 0.5);
  }
  // rocks on the floor, clustered
  const st = [[], []];
  for (let i = 0; i < 260 * dense; i++) {
    const x = LO + 4 + r() * (HI - LO - 8), z = LO + 4 + r() * (HI - LO - 8), y = terrainY(x, z);
    if (seaY - y < 3 || fbm(x / 30, z / 30, 9, 2) < 0.5) continue;
    st[i % 2].push({ x, y: y - 0.6, z, r: r() * 6.3, s: 0.5 + r() * 1.1 });
  }
  const mats = { soft: voxMat(0.14, ['WEED'], { flex: 1.2 }), hard: voxMat(0.14), grass: voxMat(0.18, ['WEED'], { flex: 1.6 }), small: voxMat(0.12) };
  const soft = new Set(['anem', 'anemG', 'grass', 'fanP', 'fanR', 'fanY']);
  for (const [k, fn] of KINDS) if (lists[k]?.length) instanced(scene, fn(), k === 'grass' ? mats.grass : soft.has(k) ? mats.soft : k === 'urchin' ? mats.small : mats.hard, lists[k], { name: k === 'grass' ? 'sea grass' : k === 'oysters' ? 'oyster bed' : 'coral', cast: false });
  st.forEach((l, k) => instanced(scene, stone(k + 5), voxMat(0.5), l, { name: 'sea rock', cast: false }));
  // the cave and the wreck
  const cy = terrainY(CAVE.x, CAVE.z);
  const cm = new THREE.Mesh(meshVox(cave(), 0.5, { bottom: false }), voxMat(0.5));
  cm.position.set(CAVE.x, cy - 1.5, CAVE.z);
  cm.rotation.y = 0.7;
  cm.name = 'sea cave';
  scene.add(cm);
  const wy = terrainY(WRECK.x, WRECK.z);
  const wm = new THREE.Mesh(meshVox(wreck(), 0.25, { bottom: false }), voxMat(0.25));
  wm.position.set(WRECK.x, wy - 1.4, WRECK.z);
  wm.rotation.set(0.05, WRECK.yaw, 0.34);
  wm.name = 'wreck';
  scene.add(wm);
  out.wreck = wm;
  out.cave = cm;
  out.count = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, l.length]));
  out.anemones = [...(lists.anem || []), ...(lists.anemG || [])];
  out.corals = coral.reduce((n, k) => n + (lists[k]?.length || 0), 0);
  return out;
}
