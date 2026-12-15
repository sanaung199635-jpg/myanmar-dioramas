// The pearl farm in the bay south of the town: bamboo rafts riding on floats, long lines of buoys,
// baskets of oysters hanging on ropes into the clear water, the farm's hut on a big raft, divers at
// work. Down on the sand lie the great oysters that can be opened: each one holds a pearl of its own
// colour and size, which goes into a collection kept in the browser.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, rng, GLOW, G } from './voxel.js';
import { terrainY, solidBox, block, SEA } from './terrain.js';
import { PEARL_BAY } from './layout.js';

const C = {
  bam: pal('#c8a45a'), bamD: pal('#9a7a3a'), bamL: pal('#e0c47a'), plank: pal('#b08a58'), rope: pal('#d8c8a0'),
  fO: pal('#f06a2c'), fW: pal('#f4f2ec'), fB: pal('#3f87c8'), fY: pal('#f2c42c'), drum: pal('#2f6fb0'),
  net: pal('#4a7a6a'), netD: pal('#2f5a4a'), wall: pal('#e8dcc0'), wallB: pal('#6fa8c8'), roof: pal('#3f6fa5'), roofL: pal('#5a8ac0'),
  shell: pal('#8a8478'), shellL: pal('#b8b0a0'), shellD: pal('#5a5448'), nacre: pal('#f2ecf4', { m: 0.3 }), nacreP: pal('#e8d8f0', { m: 0.3 }),
  lamp: pal('#ffe0a0', { e: 1, g: GLOW.LAMP }), skin: pal('#9a6a44'), suit: pal('#1f2f3a'), mask: pal('#3ad0e0'), tank: pal('#f2c42c'), fin: pal('#2a2a2a'),
  flag: pal('#d83a2e'), sign: pal('#f4efe0'), pearl: pal('#fbf6ee', { m: 0.4 }),
};
// ---------------------------------------------------------------- pieces (1/4 unit voxels)
function raft(seed, w = 9, d = 9) {
  const v = new Vox(-w * 2 - 2, -8, -d * 2 - 2, w * 2 + 2, 12, d * 2 + 2), r = rng(seed);
  // a grid of bamboo poles on a row of floats; ropes hang from the cross poles
  for (let x = -w * 2; x <= w * 2; x += 4) v.box(x, 1, -d * 2, x, 1, d * 2, x % 8 ? C.bam : C.bamD);
  for (let z = -d * 2; z <= d * 2; z += 6) v.box(-w * 2, 2, z, w * 2, 2, z, C.bamL);
  for (const z of [-d * 2, d * 2]) for (let x = -w * 2; x <= w * 2; x += 6) v.ell(x, -1, z, 1.6, 1.6, 1.6, [C.fO, C.fW, C.fB][(x / 6 + 9) % 3 | 0]);
  for (let x = -w * 2 + 2; x < w * 2; x += 8) for (let z = -d * 2 + 3; z < d * 2; z += 6) if (r() < 0.8) v.box(x, -6, z, x, 1, z, C.rope);
  // a walkway of planks down the middle, a basket or two, a drum
  v.box(-1, 3, -d * 2, 1, 3, d * 2, C.plank);
  if (seed % 2) v.box(w * 2 - 5, 3, -3, w * 2 - 2, 5, 0, C.drum);
  for (let k = 0; k < 3; k++) if (r() < 0.6) v.box(-6 + k * 5, 3, d * 2 - 4, -4 + k * 5, 4, d * 2 - 2, C.net);
  return meshVox(v, 0.25, { bottom: true });
}
/** a basket of oysters, hung on its rope under the raft */
function basket() {
  const v = new Vox(-4, -6, -4, 4, 2, 4);
  for (let y = -5; y <= 0; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    const edge = Math.abs(x) === 3 || Math.abs(z) === 3 || y === -5;
    if (edge && (x + y + z) % 2 === 0) v.set(x, y, z, C.net);
    else if (edge) v.set(x, y, z, C.netD);
    else if (y < -2) v.set(x, y, z, (x * 3 + z) % 2 ? C.shell : C.shellL);
  }
  v.box(0, 1, 0, 0, 2, 0, C.rope);
  return meshVox(v, 0.25, { bottom: true });
}
function buoy() {
  const v = new Vox(-2, -2, -2, 2, 2, 2);
  v.ell(0, 0, 0, 1.8, 1.8, 1.8, (x, y) => (y > 0 ? C.fO : C.fW));
  return meshVox(v, 0.25, { bottom: true });
}
function hut() {
  const v = new Vox(-30, -8, -26, 30, 40, 26);
  // the platform on drums, a hut with a deep blue roof, a sign, a porch with a lamp, a little crane
  for (let x = -28; x <= 28; x += 4) for (let z = -24; z <= 24; z += 8) v.ell(x, -2, z, 1.8, 1.8, 1.8, (x / 4) % 2 ? C.drum : C.fO);
  v.box(-28, 0, -24, 28, 1, 24, C.plank);
  for (let x = -28; x <= 28; x += 2) v.set(x, 1, -24, C.bamD), v.set(x, 1, 24, C.bamD);
  v.box(-16, 2, -14, 14, 18, 12, C.wall);
  v.box(-16, 2, -14, 14, 3, 12, C.wallB);
  for (const x of [-10, -2, 6]) v.box(x, 8, 12, x + 4, 13, 12, C.wallB);
  v.box(-4, 2, 12, 1, 14, 12, C.bamD);
  for (let k = 0; k < 10; k++) v.box(-19 + k, 19 + k, -17 + k, 17 - k, 19 + k, 15 - k, k % 2 ? C.roof : C.roofL);
  v.box(-14, 30, -2, 12, 31, -1, C.roofL);
  v.box(-14, 2, 16, -14, 16, 16, C.bamD), v.box(12, 2, 16, 12, 16, 16, C.bamD), v.box(-16, 17, 13, 14, 17, 20, C.bam);
  v.set(-1, 15, 13, C.lamp), v.set(-15, 16, 17, C.lamp), v.set(13, 16, 17, C.lamp);
  v.box(-8, 20, 14, 6, 24, 14, C.sign);
  for (const [x, y] of [[-6, 22], [-3, 21], [0, 22], [3, 21]]) v.ell(x, y, 15, 0.8, 0.8, 0.8, C.pearl);
  // the crane at the corner, a rope running down
  v.box(22, 2, 18, 23, 22, 19, C.bamD);
  for (let k = 0; k < 10; k++) v.set(22 + Math.round(k * 0.4), 22 + Math.round(k * 0.2), 18 + k, C.bamD);
  v.box(26, 4, 28, 26, 24, 28, C.rope);
  // baskets and floats stacked on the deck, a flag
  for (let k = 0; k < 6; k++) v.box(-26 + (k % 3) * 4, 2 + (k >> 1 & 1) * 3, -22, -23 + (k % 3) * 4, 4 + (k >> 1 & 1) * 3, -19, C.net);
  for (let k = 0; k < 5; k++) v.ell(20 + (k % 2) * 3, 3 + (k >> 1) * 2, -20 + k * 2, 1.5, 1.5, 1.5, k % 2 ? C.fO : C.fW);
  v.box(-26, 2, 20, -26, 34, 20, C.bamD);
  for (let y = 28; y < 34; y++) for (let x = -25; x < -17; x++) v.set(x, y, 20, y > 30 ? C.flag : C.sign);
  return meshVox(v, 0.25, { bottom: true });
}
/** the great oyster, in two halves that hinge at the back */
function shellHalf(top) {
  const v = new Vox(-12, -5, -14, 12, 5, 2);
  for (let z = -13; z <= 0; z++) for (let x = -11; x <= 11; x++) {
    const rr = (x / 11.5) ** 2 + ((z + 6.5) / 7.2) ** 2;
    if (rr > 1) continue;
    const h = Math.round((1 - rr) * 3.2);
    const ridge = (Math.round(Math.atan2(x, z + 13) * 7) + 99) % 2 ? C.shell : C.shellL;
    for (let y = 0; y <= h; y++) v.set(x, top ? y : -y, z, y === h ? (rr > 0.8 ? C.shellD : ridge) : y === 0 ? (rr < 0.7 ? (x + z) % 3 ? C.nacre : C.nacreP : C.shellL) : C.shell);
  }
  return meshVox(v, 1 / 10, { bottom: true });
}
function diver() {
  const v = new Vox(-6, -4, -18, 6, 4, 10);
  v.box(-2, -2, -6, 1, 1, 4, C.suit), v.box(-2, -1, 5, 1, 2, 8, C.skin), v.box(-2, 0, 6, 1, 2, 8, C.mask);
  v.box(-2, 2, -4, 1, 4, 3, C.tank);
  for (const s of [-1, 1]) v.box(s > 0 ? 1 : -2, -2, -13, s > 0 ? 1 : -2, 0, -7, C.suit), v.box(s > 0 ? 0 : -3, -2, -17, s > 0 ? 2 : -1, -2, -14, C.fin);
  for (const s of [-1, 1]) v.box(s * 3, -1, 2, s * 3, 0, 9, C.suit);
  return meshVox(v, 1 / 8, { bottom: true });
}
// ---------------------------------------------------------------- the pearls
export const KINDS = [
  { id: 'white', zh: '白珍珠', en: 'White pearl', my: 'ပုလဲဖြူ', c: '#f8f4ec', w: 34, sheen: '#ffffff' },
  { id: 'gold', zh: '金珍珠', en: 'Golden pearl', my: 'ရွှေရောင်ပုလဲ', c: '#e8bf60', w: 14, sheen: '#fff0b0' },
  { id: 'silver', zh: '银珍珠', en: 'Silver pearl', my: 'ငွေရောင်ပုလဲ', c: '#d0d6de', w: 18, sheen: '#ffffff' },
  { id: 'pink', zh: '粉珍珠', en: 'Pink pearl', my: 'ပန်းရောင်ပုလဲ', c: '#f2c6cc', w: 14, sheen: '#fff0f4' },
  { id: 'champagne', zh: '香槟珍珠', en: 'Champagne pearl', my: 'ရွှေဖျော့ပုလဲ', c: '#ead2aa', w: 12, sheen: '#fff4dc' },
  { id: 'black', zh: '黑珍珠', en: 'Black pearl', my: 'ပုလဲနက်', c: '#3a3c4a', w: 8, sheen: '#a8b8e8' },
];
const LUSTRE = [['极光', 'Excellent', 'အလွန်တောက်ပ'], ['明亮', 'Very good', 'တောက်ပ'], ['柔和', 'Good', 'နူးညံ့']];
export function rollPearl(r = Math.random) {
  let t = r() * KINDS.reduce((s, k) => s + k.w, 0), k = KINDS[0];
  for (const q of KINDS) if ((t -= q.w) < 0) {
    k = q;
    break;
  }
  const mm = +(7 + r() * r() * 9).toFixed(1), lu = r() < 0.25 ? 0 : r() < 0.6 ? 1 : 2;
  return { kind: k.id, mm, lustre: lu, date: new Date().toISOString().slice(0, 10), round: r() < 0.7 };
}
export const pearlKind = (id) => KINDS.find((k) => k.id === id) || KINDS[0];
export const lustreName = (i, lang) => LUSTRE[i][lang];
const KEY = 'myeik.pearls';
export const Collection = {
  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
      return [];
    }
  },
  add(p) {
    const a = this.load();
    a.push(p);
    try {
      localStorage.setItem(KEY, JSON.stringify(a.slice(-200)));
    } catch {}
    return a;
  },
};

// ---------------------------------------------------------------- the farm
export function buildPearl(scene) {
  const r = rng(808), B = PEARL_BAY;
  const mat = voxMat(0.25), fine = voxMat(1 / 10), dm = voxMat(1 / 8);
  const rafts = [], floaters = [];
  // rafts in two rows across the bay, a little crooked
  const rg = raft(1), rg2 = raft(2, 7, 11), bg = basket(), byg = buoy();
  const spots = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) spots.push([B.x - 30 + i * 11 + (r() - 0.5) * 2, B.z - 10 + j * 18 + (r() - 0.5) * 3, (r() - 0.5) * 0.2, (i + j) % 2]);
  const baskets = [];
  for (const [x, z, rot, k] of spots) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(k ? rg2 : rg, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    g.position.set(x, SEA, z);
    g.rotation.y = rot;
    g.name = 'pearl raft';
    scene.add(g);
    floaters.push({ g, x, z, rot, w: 4.6, k: 1 });
    // baskets hang in rows down from it, two or three deep
    for (let a = -3; a <= 3; a += 2) for (let b = -3; b <= 3; b += 2) if (r() < 0.75) {
      const depth = 2 + r() * 3.5;
      baskets.push({ raft: floaters.at(-1), dx: a, dz: b, depth });
    }
  }
  const bm = new THREE.InstancedMesh(bg, mat, baskets.length);
  bm.name = 'oyster baskets';
  bm.receiveShadow = true;
  scene.add(bm);
  // ropes from each basket up to the raft
  const ropeG = new THREE.BoxGeometry(0.06, 1, 0.06).translate(0, 0.5, 0);
  const ropeM = new THREE.MeshStandardMaterial({ color: '#d8c8a0', roughness: 1 });
  const rm = new THREE.InstancedMesh(ropeG, ropeM, baskets.length);
  rm.name = 'basket ropes';
  scene.add(rm);
  // long lines of buoys between the rafts and out to the hut
  const lines = [];
  for (let k = 0; k < 5; k++) {
    const z = B.z - 20 + k * 9.5, x0 = B.x - 40, x1 = B.x + 14;
    for (let x = x0; x <= x1; x += 2.6) if (r() < 0.92) lines.push({ x: x + (r() - 0.5) * 0.4, z: z + Math.sin(x * 0.2) * 0.6 });
  }
  const lm = new THREE.InstancedMesh(byg, mat, lines.length);
  lm.name = 'buoy lines';
  lm.castShadow = true;
  scene.add(lm);
  // the hut on its big raft at the east side of the bay, near the island
  const hx = B.x + 22, hz = B.z - 2;
  const hg = new THREE.Group(), hm = new THREE.Mesh(hut(), mat);
  hm.castShadow = hm.receiveShadow = true;
  hg.add(hm);
  hg.position.set(hx, SEA, hz);
  hg.rotation.y = -Math.PI / 2;
  hg.name = 'pearl hut';
  scene.add(hg);
  floaters.push({ g: hg, x: hx, z: hz, rot: -Math.PI / 2, w: 7, k: 0.5 });
  solidBox(hx - 8, hz - 8, hx + 8, hz + 8);
  for (const f of floaters) if (f !== floaters.at(-1)) solidBox(f.x - 5, f.z - 5, f.x + 5, f.z + 5);
  // the great oysters on the sand under the rafts: these can be opened
  const top = shellHalf(true), bot = shellHalf(false), oysters = [];
  const pg = new THREE.SphereGeometry(0.32, 18, 12);
  for (let i = 0; i < 18; i++) {
    let x, z, y;
    for (let t = 0; t < 40; t++) {
      x = B.x - 34 + r() * 50;
      z = B.z - 16 + r() * 32;
      y = terrainY(x, z);
      if (y < -4 && y > -18) break;
    }
    const g = new THREE.Group(), lo = new THREE.Mesh(bot, fine), lid = new THREE.Group(), hi = new THREE.Mesh(top, fine);
    lo.castShadow = hi.castShadow = true;
    lid.position.set(0, 0, 0);
    lid.add(hi);
    const pm = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ color: '#fbf6ee', roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 1, sheenColor: new THREE.Color('#ffffff'), iridescence: 0.6 }));
    pm.position.set(0, 0.22, -0.65);
    pm.visible = false;
    g.add(lo, lid, pm);
    g.position.set(x, y + 0.5, z);
    g.rotation.y = r() * 6.28;
    g.scale.setScalar(1.6);
    g.name = 'great oyster';
    g.userData.oyster = oysters.length;
    scene.add(g);
    oysters.push({ g, lid, pearl: pm, open: 0, want: 0, x, y: y + 0.5, z, has: true, regrow: 0 });
  }
  // divers working round the baskets
  const dg = diver(), divers = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(dg, dm);
    m.castShadow = true;
    m.name = 'pearl diver';
    scene.add(m);
    divers.push({ m, ph: i * 2.1, cx: B.x - 20 + i * 14, cz: B.z + (i - 1) * 8 });
  }
  const tmp = new THREE.Object3D();
  return {
    oysters, divers, floaters, hut: { x: hx, z: hz },
    count: { rafts: spots.length, baskets: baskets.length, buoys: lines.length, oysters: oysters.length },
    /** open or close one great oyster; returns the pearl it holds, if any */
    open(i, on = true) {
      const o = oysters[i];
      o.want = on ? 1 : 0;
      return o.has && on ? o : null;
    },
    update(dt, time, sea) {
      const t = G.uTime.value, seaY = G.uSea.value;
      for (const f of floaters) {
        const h = sea.heightAt(f.x, f.z, t), hx2 = sea.heightAt(f.x + f.w, f.z, t), hz2 = sea.heightAt(f.x, f.z + f.w, t);
        f.y = h;
        f.g.position.y = h + 0.05;
        f.g.rotation.set(Math.atan2(hz2 - h, f.w) * f.k, f.rot, -Math.atan2(hx2 - h, f.w) * f.k, 'YXZ');
      }
      baskets.forEach((b, i) => {
        const f = b.raft, c = Math.cos(f.rot), s = Math.sin(f.rot);
        const x = f.x + b.dx * c + b.dz * s + Math.sin(time * 0.7 + i) * 0.12, z = f.z - b.dx * s + b.dz * c + Math.cos(time * 0.6 + i) * 0.12;
        const y = f.y - b.depth, floor = terrainY(x, z) + 0.3, yy = Math.max(y, floor);
        tmp.position.set(x, yy, z), tmp.rotation.set(0, i, 0), tmp.scale.setScalar(1), tmp.updateMatrix();
        bm.setMatrixAt(i, tmp.matrix);
        tmp.position.set(x, yy + 0.4, z), tmp.rotation.set(0, 0, 0), tmp.scale.set(1, Math.max(0.1, f.y - yy - 0.4), 1), tmp.updateMatrix();
        rm.setMatrixAt(i, tmp.matrix);
      });
      bm.instanceMatrix.needsUpdate = rm.instanceMatrix.needsUpdate = true;
      lines.forEach((p, i) => {
        tmp.position.set(p.x, sea.heightAt(p.x, p.z, t) + 0.15, p.z), tmp.rotation.set(0, i, 0), tmp.scale.setScalar(1), tmp.updateMatrix();
        lm.setMatrixAt(i, tmp.matrix);
      });
      lm.instanceMatrix.needsUpdate = true;
      for (const o of oysters) {
        o.open += (o.want - o.open) * Math.min(1, dt * 2.2);
        o.lid.rotation.x = -o.open * 1.05;
        o.pearl.visible = o.has && o.open > 0.15;
        o.pearl.scale.setScalar((0.6 + o.open * 0.4 + Math.sin(time * 3) * 0.02 * o.open) * (o.size || 1));
        if (!o.has && (o.regrow -= dt) < 0) (o.has = true), (o.want = 0);
      }
      for (const d of divers) {
        const a = time * 0.18 + d.ph, x = d.cx + Math.sin(a) * 9, z = d.cz + Math.sin(a * 2) * 4;
        const y = Math.max(terrainY(x, z) + 1.2, seaY - 3 - Math.sin(a * 0.7) * 2.5);
        d.m.position.set(x, y, z);
        const dx = Math.cos(a) * 9, dz = Math.cos(a * 2) * 8;
        d.m.rotation.set(0.2, Math.atan2(dx, dz), Math.sin(time * 2 + d.ph) * 0.1, 'YXZ');
      }
    },
    /** take the pearl from an open oyster */
    take(i) {
      const o = oysters[i];
      if (!o.has || o.open < 0.5) return null;
      o.has = false;
      o.regrow = 40;
      o.want = 0;
      return o;
    },
  };
}
