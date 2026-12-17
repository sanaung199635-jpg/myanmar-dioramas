// Where everything is in Myawaddy. The slab is 600 x 600, y is up, and it is turned so the
// Moei river and Thailand are in front: +z is EAST, -z is WEST, +x is NORTH, -x is SOUTH.
// West (-z): the pagoda hill and the Dawna range. Centre: the city monument roundabout and the
// commercial streets. South (-x): the market and the night market. North (+x): hotels, and the
// crocodile pagoda by the river. East (+z): the Moei, the Friendship Bridge and Thailand.
import * as THREE from 'three';
import { clamp, smooth, fbm2, noise2, lerp } from './core.js';

export const HALF = 300;
export const RB = { x: 0, z: -10, island: 19, ring: 25.5, outer: 32 }; // the roundabout
export const PAGODA = { x: -10, z: -205, h: 58, r: 27 };
export const BRIDGE = { x: 0, z0: 140, z1: 214, deck: 4.2, w: 13 };
export const MARKET = { z: 60, x0: -240, x1: -136, w: 13 }; // the night market street (on foot)
export const THAI_Z = 248;
export const RIVER = { bank: 24, bed: -6.5, levels: { dry: -3.7, normal: -2.1, rainy: -0.7 } };

// ---------------------------------------------------------------- the river
const RP = [[-330, 182], [-250, 172], [-180, 168], [-110, 182], [-40, 178], [20, 173], [90, 168], [160, 184], [230, 178], [330, 184]];
const riverCurve = new THREE.SplineCurve(RP.map(([x, z]) => new THREE.Vector2(x, z)));
const RIVER_TABLE = (() => {
  const t = new Float32Array(661);
  const pts = riverCurve.getSpacedPoints(2000);
  for (let i = 0; i <= 660; i++) {
    const x = i - 330;
    let best = pts[0];
    for (const p of pts) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    t[i] = best.y;
  }
  return t;
})();
/** z of the river's middle line at x */
export function riverZ(x) {
  const f = clamp(x + 330, 0, 659.999), i = Math.floor(f), k = f - i;
  return RIVER_TABLE[i] * (1 - k) + RIVER_TABLE[i + 1] * k;
}
export const riverPoints = (n = 120) => riverCurve.getSpacedPoints(n).map((p) => new THREE.Vector3(p.x, 0, p.y));

// ---------------------------------------------------------------- roads
// kind: avenue | street | lane | bridge | hill ; side: 'R' keeps right (Myanmar), 'L' keeps left (Thailand)
export const ROADS = [
  { id: 'A', pts: [[-262, -10], [262, -10]], w: 14, kind: 'avenue', side: 'R', name: ['亚洲公路', 'Asian Highway', 'အာရှ လမ်းမကြီး', 'ทางหลวงเอเชีย'] },
  { id: 'B', pts: [[0, -10], [0, -100]], w: 12, kind: 'avenue', side: 'R', name: ['佛塔路', 'Pagoda Road', 'စေတီလမ်း', 'ถนนเจดีย์'] },
  { id: 'C', pts: [[0, -10], [0, 140]], w: 14, kind: 'avenue', side: 'R', name: ['友谊桥路', 'Friendship Bridge Road', 'ချစ်ကြည်ရေးတံတား လမ်း', 'ถนนสะพานมิตรภาพ'] },
  { id: 'N', pts: [[-250, -100], [250, -100]], w: 10, kind: 'street', side: 'R', name: ['西街', 'West Street', 'အနောက်လမ်း', 'ถนนตะวันตก'] },
  { id: 'R', pts: [[-250, 128], [250, 128]], w: 10, kind: 'street', side: 'R', name: ['莫艾河滨路', 'Moei Riverside Road', 'သောင်ရင်း မြစ်ကမ်းလမ်း', 'ถนนริมเมย'] },
  { id: 'W', pts: [[-250, -100], [-250, 128]], w: 10, kind: 'street', side: 'R', name: ['南市街', 'Market Street', 'ဈေးလမ်း', 'ถนนตลาด'] },
  { id: 'E', pts: [[250, -100], [250, 128]], w: 10, kind: 'street', side: 'R', name: ['北城街', 'North Street', 'မြောက်လမ်း', 'ถนนเหนือ'] },
  { id: 'MW', pts: [[-125, -100], [-125, 128]], w: 9, kind: 'street', side: 'R', name: ['茶馆街', 'Teahouse Street', 'လက်ဖက်ရည်ဆိုင်လမ်း', 'ถนนร้านน้ำชา'] },
  { id: 'ME', pts: [[125, -100], [125, 128]], w: 9, kind: 'street', side: 'R', name: ['酒店街', 'Hotel Street', 'ဟိုတယ်လမ်း', 'ถนนโรงแรม'] },
  { id: 'BR', pts: [[0, 140], [0, 214]], w: 13, kind: 'bridge', side: 'R', name: ['泰缅友谊桥', 'Friendship Bridge', 'ချစ်ကြည်ရေးတံတား', 'สะพานมิตรภาพ'] },
  { id: 'TL', pts: [[0, 214], [0, THAI_Z]], w: 12, kind: 'avenue', side: 'L', name: ['湄索口岸路', 'Mae Sot Border Road', 'မဲဆောက် နယ်စပ်လမ်း', 'ทางหลวงเอเชีย'] },
  { id: 'T', pts: [[-262, THAI_Z], [262, THAI_Z]], w: 11, kind: 'street', side: 'L', name: ['边贸街', 'Rim Moei Street', 'နယ်စပ်ကုန်သွယ်ရေးလမ်း', 'ถนนริมเมย'] },
];
export const GRID_X = [-250, -125, 0, 125, 250];
export const GRID_Z = [-100, -10, 128];
const roadW = (id) => ROADS.find((r) => r.id === id).w;
/** the city blocks between roads: [x0, z0, x1, z1] of the raised kerb area, and a use */
export const BLOCKS = [];
{
  const xs = [['W', -250], ['MW', -125], ['B', 0], ['ME', 125], ['E', 250]];
  const zs = [['N', -100], ['A', -10], ['R', 128]];
  const use = [['market', 'centreW', 'centreE', 'hotels'], ['nightmarket', 'shopsW', 'shopsE', 'mall']];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 4; i++) {
      const wx0 = i === 2 ? roadW('B') : roadW(xs[i][0]), wx1 = roadW(xs[i + 1][0]);
      const lx0 = j === 1 && i === 2 ? roadW('C') : wx0, lx1 = j === 1 && i === 1 ? roadW('C') : wx1;
      BLOCKS.push({
        x0: xs[i][1] + lx0 / 2, x1: xs[i + 1][1] - lx1 / 2, z0: zs[j][1] + roadW(zs[j][0]) / 2, z1: zs[j + 1][1] - roadW(zs[j + 1][0]) / 2,
        use: use[j][i], corner: (i === 1 || i === 2) ? { x: RB.x, z: RB.z, r: RB.outer + 3 } : null,
      });
    }
}
// the hill road: from the north street up to the pagoda car park, in switchbacks
export const HILL_ROAD = [[0, -100], [6, -118], [34, -132], [58, -148], [52, -166], [18, -170], [-30, -164], [-62, -172], [-74, -192], [-62, -214], [-36, -216]];
export const STAIR = { x: PAGODA.x, z0: -112, z1: PAGODA.z + PAGODA.r - 1, w: 7 };

// ---------------------------------------------------------------- ground height
const pRiver = (d) => {
  if (d >= RIVER.bank) return 0;
  if (d <= 11) return RIVER.bed;
  const t = (d - 11) / (RIVER.bank - 11);
  return lerp(RIVER.bed, 0, t * t * (3 - 2 * t));
};
function hills(x, z) {
  let h = 0;
  const north = smooth(-104, -150, z);
  // rolling foothills everywhere north of the city
  h = Math.max(h, north * (8 + 22 * fbm2(x * 0.012 + 3, z * 0.012, 4)));
  // the back ridge: highest at the corners, lower behind the pagoda so it stands against the sky
  const back = smooth(-200, -300, z);
  const dip = 1 - 0.38 * Math.exp(-((x - PAGODA.x) ** 2) / (2 * 70 * 70));
  h = Math.max(h, back * (92 + 58 * fbm2(x * 0.008, 7.1, 3) + 28 * smooth(150, 300, Math.abs(x))) * dip);
  // the pagoda hill, flat on top
  const r = Math.hypot(x - PAGODA.x, (z - PAGODA.z) * 1.05);
  const t = smooth(112, PAGODA.r, r);
  const ph = PAGODA.h * Math.pow(t, 1.15) + (1 - t) * t * 14 * (fbm2(x * 0.03, z * 0.03, 3) - 0.4);
  h = r < PAGODA.r ? PAGODA.h : Math.max(h, ph);
  // gentle green edges east and west
  const side = smooth(254, 298, Math.abs(x)) * smooth(140, 90, z);
  h = Math.max(h, side * (4 + 12 * fbm2(x * 0.02, z * 0.02, 3)));
  return h;
}
let roadCut = null; // set once the hill road is known: [x, z, y] samples
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}
/** ground height (no water) */
export function terrainY(x, z) {
  let h = hills(x, z);
  // the city is flat
  if (z > -104 && z < 150 && Math.abs(x) < 258) h *= smooth(-104, -96, z) < 1 ? 1 - smooth(-104, -96, z) : 0;
  // the stair is cut into the hill as an even slope
  {
    const dx = Math.abs(x - STAIR.x);
    if (dx < STAIR.w / 2 + 6 && z < STAIR.z0 + 4 && z > STAIR.z1 - 2) {
      const sy = stairY(z);
      h = lerp(sy, h, smooth(STAIR.w / 2 + 1, STAIR.w / 2 + 6, dx));
    }
  }
  if (roadCut) {
    let best = 1e9, by = 0;
    for (let i = 0; i < roadCut.length - 1; i++) {
      const a = roadCut[i], b = roadCut[i + 1];
      const [d, t] = segDist(x, z, a[0], a[1], b[0], b[1]);
      if (d < best) (best = d), (by = lerp(a[2], b[2], t));
    }
    if (best < 13) h = lerp(by - 0.05, h, smooth(4.5, 13, best));
  }
  // the river cuts through everything
  const d = Math.abs(z - riverZ(x));
  if (d < RIVER.bank) h = Math.min(h, pRiver(d) + (d < 14 ? (noise2(x * 0.3, z * 0.3) - 0.5) * 0.8 : 0));
  return h;
}
export function stairY(z) {
  const t = clamp((STAIR.z0 - z) / (STAIR.z0 - STAIR.z1), 0, 1);
  return t * PAGODA.h;
}
// grade the hill road: heights follow the hill but never climb more than ~9%
{
  const pts = [];
  for (let i = 0; i < HILL_ROAD.length - 1; i++) {
    const [ax, az] = HILL_ROAD[i], [bx, bz] = HILL_ROAD[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
    for (let k = 0; k < n; k++) pts.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
  }
  pts.push(HILL_ROAD[HILL_ROAD.length - 1]);
  // smooth the corners a little
  for (let pass = 0; pass < 3; pass++)
    for (let i = 1; i < pts.length - 1; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
  const end = PAGODA.h;
  let len = 0;
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
  roadCut = pts.map(([x, z], i) => [x, z, end * Math.pow(L[i] / len, 1.05)]);
}
export const hillRoad = () => roadCut.map(([x, z, y]) => new THREE.Vector3(x, y + 0.05, z));

// ---------------------------------------------------------------- occupancy: what is solid at ground level
// a 1-unit grid over the slab: 0 free, 1 building or wall, 2 water, 3 tree trunk
export const OCC = new Uint8Array(600 * 600);
export function occupy(x0, z0, x1, z1, v = 1) {
  const a = Math.max(0, Math.floor(Math.min(x0, x1) + HALF)), b = Math.min(599, Math.ceil(Math.max(x0, x1) + HALF));
  const c = Math.max(0, Math.floor(Math.min(z0, z1) + HALF)), d = Math.min(599, Math.ceil(Math.max(z0, z1) + HALF));
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (!OCC[j * 600 + i] || v === 1) OCC[j * 600 + i] = v;
}
/** occupy a rotated rectangle */
export function occupyRot(cx, cz, w, d, yaw, v = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw), r = Math.hypot(w, d) / 2;
  for (let z = Math.floor(cz - r); z <= cz + r; z++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      const u = dx * c - dz * s, v2 = dx * s + dz * c;
      if (Math.abs(u) <= w / 2 && Math.abs(v2) <= d / 2) {
        const i = x + HALF, j = z + HALF;
        if (i >= 0 && j >= 0 && i < 600 && j < 600) OCC[j * 600 + i] = v;
      }
    }
}
export const occAt = (x, z) => {
  const i = Math.floor(x + HALF), j = Math.floor(z + HALF);
  return i < 0 || j < 0 || i >= 600 || j >= 600 ? 1 : OCC[j * 600 + i];
};
/** is this a road surface (for placing trees and walls away from traffic) */
export function onRoad(x, z, pad = 0) {
  for (const r of ROADS) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [d] = segDist(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]);
      if (d < r.w / 2 + pad) return true;
    }
  }
  if (Math.hypot(x - RB.x, z - RB.z) < RB.outer + pad && Math.hypot(x - RB.x, z - RB.z) > RB.island - pad) return true;
  if (roadCut) for (let i = 0; i < roadCut.length - 1; i++) if (segDist(x, z, roadCut[i][0], roadCut[i][1], roadCut[i + 1][0], roadCut[i + 1][1])[0] < 4.5 + pad) return true;
  return false;
}
export const inBlock = (x, z, pad = 0) => BLOCKS.find((b) => x > b.x0 + pad && x < b.x1 - pad && z > b.z0 + pad && z < b.z1 - pad && !(b.corner && Math.hypot(x - b.corner.x, z - b.corner.z) < b.corner.r + pad));
export const KERB = 0.24; // height of the raised pavements and building plots
