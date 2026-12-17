// The town: shophouse rows along every street, the Zeigyi market hall, hotels, the plaza and
// its car park, a colonial church and a mosque, the riverside houses, the ferry jetty, Mottama
// and the Bilu Island village across the river, poles and sagging wires, and the street lamps. Every building is assembled from the kit with its own
// size, colours, windows, roof and signs, so no two are the same.
import * as THREE from 'three';
import { Builder, chamferBox, box, cyl, lathe, T, rng, clamp, lerp, deg, std } from './core.js';
import { kitMaterials, Place, windowAt, acUnit, balcony, shopFront, awning, canopy, signBoard, bladeSign, roofKit, downpipe, gableRoof, hipRoof, WALLS, AWNINGS, ROOFS } from './kit.js';
import { SignAtlas } from './text.js';
import { BLOCKS, KERB, MARKET, RB, ROADS, THAI_Z, BRIDGE, JETTY, riverZ, RIVER, terrainY, occupyRot, occAt, onRoad, inBlock } from './layout.js';

// shop types: [zh, en, my, th], sign colours, goods colours
export const SHOPS = {
  tea: { n: ['茶馆', 'Teahouse', 'လက်ဖက်ရည်ဆိုင်'], bg: '#7a1f1a', fg: '#ffe7b0' },
  restaurant: { n: ['缅甸餐厅', 'Myanmar Restaurant', 'မြန်မာထမင်းဆိုင်'], bg: '#1f5a3a', fg: '#fff2cf' },
  eat: { n: ['餐厅', 'Restaurant', 'စားသောက်ဆိုင်'], bg: '#9a2b22', fg: '#fff' },
  noodle: { n: ['孟族米线', 'Mon Noodles', 'မွန်မုန့်ဟင်းခါး'], bg: '#e0a428', fg: '#3a1608' },
  durian: { n: ['榴莲山竹', 'Durian & Mangosteen', 'ဒူးရင်း · မင်းကွတ်'], bg: '#5a7a1a', fg: '#fff6c8' },
  seafood: { n: ['海鲜餐厅', 'Seafood', 'ပင်လယ်စာ'], bg: '#1d5a7a', fg: '#fff' },
  fruit: { n: ['水果店', 'Fruit', 'အသီးဆိုင်'], bg: '#2f8a3a', fg: '#fffbe8' },
  coffee: { n: ['咖啡店', 'Coffee', 'ကော်ဖီဆိုင်'], bg: '#3b2418', fg: '#f2d7a6' },
  clothes: { n: ['服装店', 'Fashion', 'အထည်ဆိုင်'], bg: '#c23a6a', fg: '#fff' },
  phone: { n: ['手机店', 'Mobile Phones', 'ဖုန်းဆိုင်'], bg: '#1d4f9a', fg: '#fff' },
  electronics: { n: ['电子产品', 'Electronics', 'လျှပ်စစ်ပစ္စည်း'], bg: '#13324f', fg: '#9fe3ff' },
  grocery: { n: ['日用品商店', 'Mini Mart', 'ကုန်စုံဆိုင်'], bg: '#e7e2d4', fg: '#b3261e' },
  mart: { n: ['便利店 24 小时', 'Open 24 Hours', '၂၄ နာရီ စတိုး'], bg: '#0f7a52', fg: '#fff', late: true },
  pharmacy: { n: ['药店', 'Pharmacy', 'ဆေးဆိုင်'], bg: '#13805a', fg: '#fff', late: true },
  flowers: { n: ['鲜花店', 'Flowers', 'ပန်းဆိုင်'], bg: '#f2c6d4', fg: '#7a1f4a' },
  gold: { n: ['金银首饰', 'Gold & Jewellery', 'ရွှေဆိုင်'], bg: '#8a1414', fg: '#f6d37a' },
  crafts: { n: ['手工艺品', 'Handicrafts', 'လက်မှုပစ္စည်း'], bg: '#5a3a22', fg: '#f0d9b0' },
  repair: { n: ['摩托车维修', 'Motorbike Repair', 'ဆိုင်ကယ်ပြင်ဆိုင်'], bg: '#f0c419', fg: '#1d1d1d' },
  travel: { n: ['旅行用品', 'Travel Goods', 'ခရီးဆောင်ပစ္စည်း'], bg: '#2a5f7a', fg: '#fff' },
  exchange: { n: ['货币兑换', 'Money Exchange', 'ငွေလဲ'], bg: '#123a2a', fg: '#ffd76a' },
  hotel: { n: ['酒店', 'Hotel', 'ဟိုတယ်'], bg: '#1b2433', fg: '#f3d48a' },
};
const MM_SHOPS = ['tea', 'tea', 'restaurant', 'eat', 'noodle', 'fruit', 'durian', 'seafood', 'coffee', 'clothes', 'clothes', 'phone', 'phone', 'electronics', 'grocery', 'mart', 'pharmacy', 'flowers', 'gold', 'gold', 'crafts', 'repair', 'travel', 'exchange'];
const FONTS_BG = [
  // a few sign styles so not all signs look alike
  (s) => ({ bg: s.bg, border: s.fg }),
  (s) => ({ bg: s.bg, bg2: shade(s.bg, -0.35) }),
  (s) => ({ bg: '#f4efe4', border: s.bg, stripe: s.bg }),
  (s) => ({ bg: shade(s.bg, 0.15), stripe: s.fg }),
];
function shade(hex, k) {
  const c = new THREE.Color(hex);
  return '#' + (k > 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.multiplyScalar(1 + k)).getHexString();
}
/** the lines on a sign: a main script and a smaller second one */
function signLines(s, side, r, style) {
  const [zh, en, my, th] = s.n;
  const fg = style.bg === '#f4efe4' ? s.bg : s.fg;
  const pick = r();
  if (pick < 0.35) return [[my, fg, 700, 1.4], [en.toUpperCase(), fg, 600, 0.8]];
  if (pick < 0.6) return [[zh, fg, 700, 1.3], [my, fg, 600, 0.9]];
  if (pick < 0.8) return [[my, fg, 700, 1]];
  return [[en.toUpperCase(), fg, 800, 1.2], [zh + ' · ' + my, fg, 600, 0.9]];
}

export function buildCity(scene) {
  const atlas = new SignAtlas(8, 48);
  const B = new Builder();
  const r = rng(2024);
  const shops = []; // pickable buildings
  const lights = []; // lamps and lit signs for the light-pool map
  const doors = []; // where people go in and out of shops
  const fronts = []; // facade info for rain drips: { x, z, y, yaw, w }
  const awningsList = []; // for the rain: awnings that unroll

  // ---------------------------------------------------------------- one shophouse
  function shophouse(o) {
    const { x, z, yaw, w, d, side = 'MM' } = o;
    const base = o.y ?? KERB;
    const floors = o.floors ?? r.int(2, 5);
    const GF = 4.2, FH = 3.2, H = GF + (floors - 1) * FH;
    const m = T(x, base, z, yaw);
    const P = new Place(B, m);
    const wall = o.wall || r.pick(WALLS);
    const type = o.type || r.pick(MM_SHOPS);
    const S = SHOPS[type];
    const arcade = side === 'MM' && r.chance(0.3);
    // bodies: the ground floor is set back behind the shop front
    P.add('wall', chamferBox(w, GF, d - 1.9, 0.08), 0, 0, -0.95, wall);
    P.add('wall', chamferBox(w, H - GF + 0.02, d, 0.12), 0, GF - 0.02, 0, wall);
    // shop front
    shopFront(P, r, 0, 0, d / 2, w - 0.2, 3.5, { wall, lit: S.late ? 0.03 : r.range(0.05, 0.4), goods: o.goods });
    doors.push({ x: x + Math.sin(yaw) * (d / 2 - 1.2), z: z + Math.cos(yaw) * (d / 2 - 1.2), yaw, y: base, shop: shops.length });
    // the sign
    const style = r.pick(FONTS_BG)(S);
    const rect = atlas.add(signLines(S, side, r, style), style);
    signBoard(P, 0, 3.55, d / 2 + 0.05, w - 0.5, 0.62, rect);
    lights.push({ x: x + Math.sin(yaw) * (d / 2 + 1.5), z: z + Math.cos(yaw) * (d / 2 + 1.5), r: 5, c: style.bg, k: 'sign', i: 0.5 });
    // arcade columns, or an awning over the pavement
    if (arcade) {
      for (const sx of [-1, 1]) P.add('wall', chamferBox(0.5, GF, 0.5, 0.06), sx * (w / 2 - 0.25), 0, d / 2 - 0.25, wall);
    } else if (r.chance(0.75)) {
      awning(P, r, 0, 3.45, d / 2, w - 0.3);
      awningsList.push({ x, z, yaw, w, d, y: base + 3.45 });
    } else canopy(P, 0, 3.4, d / 2, w, 1.6);
    // floor bands
    for (let f = 1; f < floors; f++) P.add('trim', box(w + 0.12, 0.2, 0.22), 0, GF + (f - 1) * FH - 0.1, d / 2 - 0.02, shade(wall, 0.25));
    // upper floors
    const style2 = { grille: side === 'MM' && r.chance(0.45), louvre: r.chance(0.2), frame: r.pick(['#f1efe8', '#3b3f44', '#7a5232', '#d9d2c2', '#2c5a7a']), louvreCol: r.pick(['#5f7d5a', '#3e6a8a', '#8a5a3a']) };
    const k = Math.max(1, Math.floor((w - 0.6) / 2.1));
    const ww = Math.min(1.7, (w - 0.8) / k - 0.55);
    for (let f = 1; f < floors; f++) {
      const fy = GF + (f - 1) * FH;
      const hasBal = f < floors && r.chance(f === 1 ? 0.25 : 0.35);
      for (let i = 0; i < k; i++) {
        const wx = -w / 2 + ((i + 0.5) * w) / k;
        if (hasBal) windowAt(P, r, wx, fy + 0.15, d / 2, Math.min(ww, 1.3), 2.35, { ...style2, grille: false, louvre: false, glow: r.range(0.05, 1) });
        else windowAt(P, r, wx, fy + 0.95, d / 2, ww, 1.65, { ...style2, ac: r.chance(0.18), acSide: r.chance(0.5) ? 1 : -1 });
      }
      if (hasBal) balcony(P, r, 0, fy, d / 2, w - 0.4, { wash: side === 'MM', rail: style2.frame === '#f1efe8' ? '#3a3d40' : style2.frame });
    }
    // the back: a few small windows with grilles, an AC unit and a door
    {
      const Pb = new Place(B, T(x, base, z, yaw + Math.PI));
      if (r.chance(0.8)) Pb.add('wood', box(1.0, 2.1, 0.08), r.range(-w / 4, w / 4), 0, d / 2 - 0.9, '#4a3a2c');
      for (let f = 1; f < floors; f++) {
        const n = r.int(1, 2);
        for (let i = 0; i < n; i++) windowAt(Pb, r, n === 1 ? r.range(-w / 5, w / 5) : (i ? 1 : -1) * w * 0.22, GF + (f - 1) * FH + 1.1, d / 2, 1.05, 1.2, { grille: r.chance(0.6), frame: '#d9d2c2', ac: r.chance(0.2) });
      }
    }
    // roof: flat with parapet, or pitched tin
    const roofType = o.roof || (floors <= 2 && r.chance(0.5) ? 'pitched' : 'flat');
    if (roofType === 'flat') {
      P.add('wall', box(w, 0.9, 0.22), 0, H, d / 2 - 0.11, wall);
      P.add('wall', box(w, 0.9, 0.22), 0, H, -d / 2 + 0.11, wall);
      P.add('wall', box(0.22, 0.9, d), -w / 2 + 0.11, H, 0, wall);
      P.add('wall', box(0.22, 0.9, d), w / 2 - 0.11, H, 0, wall);
      P.add('trim', box(w + 0.16, 0.14, 0.34), 0, H + 0.9, d / 2 - 0.1, shade(wall, 0.3));
      P.add('concrete', box(w - 0.3, 0.05, d - 0.3), 0, H, 0, '#8d8880');
      roofKit(P, r, 0, H, 0, w, d);
    } else {
      const rh = r.range(1.6, 2.6);
      const gable = r.chance(0.5);
      const g = gable ? gableRoof(w + 0.6, d + 0.8, rh) : hipRoof(d + 0.8, w + 0.6, rh);
      P.add(r.chance(0.75) ? 'tin' : 'tile', g, 0, H, 0, r.pick(ROOFS), { ry: gable ? 0 : Math.PI / 2 });
    }
    downpipe(P, (r.chance(0.5) ? -1 : 1) * (w / 2 - 0.12), 0, H, d / 2 + 0.06);
    if (floors >= 3 && r.chance(0.25)) {
      const br = atlas.add(signLines(S, side, r, style).slice(0, 1), style);
      bladeSign(P, w / 2 - 0.4, GF + 0.4, d / 2, 1.1, 2.6, br);
    }
    occupyRot(x, z, w, d, yaw);
    fronts.push({ x, z, y: base, yaw, w, d, h: H });
    shops.push({ kind: 'shop', type, x, z, y: base, yaw, w, d, h: H + 1, floors, side, name: S.n });
    return H;
  }

  // ---------------------------------------------------------------- frontage rows
  /** lots along a line from (ax, az) to (bx, bz), fronts facing `face` (yaw) */
  function row(ax, az, bx, bz, yaw, o = {}) {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    let t = o.pad ?? 4;
    while (t < len - (o.pad ?? 4) - 4.5) {
      const w = Math.min(r.range(o.wmin ?? 5.2, o.wmax ?? 8.4), len - (o.pad ?? 4) - t);
      if (w < 4.5) break;
      const d = r.range(o.dmin ?? 15, o.dmax ?? 24);
      const cx = ax + ux * (t + w / 2) - Math.sin(yaw) * (d / 2), cz = az + uz * (t + w / 2) - Math.cos(yaw) * (d / 2);
      if (o.skip && o.skip(cx, cz)) {
        t += w + 0.05;
        continue;
      }
      shophouse({ x: cx, z: cz, yaw, w, d, floors: o.floors?.(), side: o.side, type: o.type?.(), y: o.y });
      t += w + r.range(0, 0.15);
    }
  }
  const SW = 3.2; // pavement width
  const nearRB = (x, z, pad = 8) => Math.hypot(x - RB.x, z - RB.z) < RB.outer + 3 + pad + 8;
  for (const b of BLOCKS) {
    const skipRB = (x, z) => nearRB(x, z);
    const fl = { centreW: () => r.int(3, 5), centreE: () => r.int(3, 5), shopsW: () => r.int(2, 5), shopsE: () => r.int(2, 5), market: () => r.int(2, 3), nightmarket: () => r.int(2, 3), hotels: () => r.int(3, 4), mall: () => r.int(2, 3) }[b.use];
    const skipCustoms = (x, z) => skipRB(x, z) || (Math.abs(x) < 34 && z > 95);
    // north side faces north (-z): yaw = PI
    if (b.use !== 'hotels') row(b.x1 - SW, b.z0 + SW, b.x0 + SW, b.z0 + SW, Math.PI, { floors: fl, skip: skipRB });
    // south side faces +z
    if (b.use !== 'mall') row(b.x0 + SW, b.z1 - SW, b.x1 - SW, b.z1 - SW, 0, { floors: fl, skip: skipCustoms });
    // west side faces -x
    if (b.use !== 'market' && b.use !== 'mall') row(b.x0 + SW, b.z0 + SW, b.x0 + SW, b.z1 - SW, -Math.PI / 2, { floors: fl, skip: skipRB, pad: 26 });
    // east side faces +x
    if (b.use !== 'hotels') row(b.x1 - SW, b.z1 - SW, b.x1 - SW, b.z0 + SW, Math.PI / 2, { floors: fl, skip: skipRB, pad: 26 });
  }

  // ---------------------------------------------------------------- special buildings
  const mats = kitMaterials(atlas.texture());
  const big = (lines, style) => atlas.add(lines, style);
  // the border market hall: steel frame, a long tin roof, stalls underneath
  {
    const b = BLOCKS.find((q) => q.use === 'market');
    const cx = (b.x0 + b.x1) / 2 - 6, cz = (b.z0 + b.z1) / 2, W = 62, D = 36, H = 7.5;
    const P = new Place(B, T(cx, KERB, cz));
    for (let i = 0; i <= 8; i++)
      for (const s of [-1, 1]) P.add('paintMetal', box(0.4, H, 0.4), -W / 2 + (i * W) / 8, 0, (s * D) / 2, '#3d6b5a');
    for (let i = 0; i <= 8; i++) P.add('paintMetal', box(0.3, 0.5, D), -W / 2 + (i * W) / 8, H - 0.5, 0, '#3d6b5a');
    const roof = gableRoof(W + 3, D + 4, 5.5);
    P.add('tin', roof, 0, H, 0, '#8a3b2c');
    // a raised clerestory ridge
    P.add('tin', gableRoof(W + 1, 8, 1.6), 0, H + 5.2, 0, '#9a4632');
    P.add('concrete', box(W, 0.12, D), 0, 0, 0, '#9d978c');
    // rows of stalls with goods and umbrellas
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        const sx = -W / 2 + 6 + i * 10, sz = -D / 2 + 6 + j * 8;
        P.add('wood', box(4.2, 0.9, 2.2), sx, 0, sz, '#8a6a48');
        for (let k = 0; k < 6; k++) P.add('plastic', new THREE.SphereGeometry(0.3, 8, 6), sx - 1.7 + (k % 3) * 1.6 + r.range(-0.3, 0.3), 1.05, sz - 0.5 + Math.floor(k / 3) * 0.9, r.pick(['#e0a32a', '#c63b2b', '#7bb33a', '#f2d45a', '#8a3fa8', '#e86a2a']), { sy: 0.7 });
      }
    const rect = big([['ဈေးကြီး', '#fff3c4', 700, 1.4], ['ZEIGYI MARKET · 毛淡棉大市场', '#fff3c4', 700, 0.9]], { bg: '#7a1f1a', border: '#f0c86a' });
    signBoard(P, 0, H + 0.2, D / 2 + 2.05, 22, 2.6, rect);
    occupyRot(cx, cz, W, D, 0);
    shops.push({ kind: 'market', x: cx, z: cz, y: KERB, yaw: 0, w: W, d: D, h: H + 7, name: ['大市场', 'Zeigyi Market', 'ဈေးကြီး', 'Zeigyi'] });
    // fruit stalls along the west street
    for (let z = b.z0 + 8; z < b.z1 - 8; z += 6.5) {
      const Q = new Place(B, T(b.x0 + 4.5, KERB, z, -Math.PI / 2));
      Q.add('wood', box(4.4, 0.85, 2.0), 0, 0, 0, '#7a5a3c');
      for (let k = 0; k < 10; k++) Q.add('plastic', new THREE.SphereGeometry(r.range(0.18, 0.32), 8, 6), r.range(-1.9, 1.9), 1.0, r.range(-0.7, 0.7), r.pick(['#f2c230', '#e05a2a', '#6aa83a', '#b5303a', '#f0e05a', '#7a3a8a']));
      const [c1, c2] = r.pick(AWNINGS);
      Q.add('cloth', new THREE.ConeGeometry(2.6, 0.9, 10, 1, true), 0, 2.9, 0, c1);
      Q.add('metal', cyl(0.05, 0.05, 2.5, 5), 0, 0, 0, '#555');
      occupyRot(b.x0 + 4.5, z, 4.4, 2, 0);
    }
  }
  // hotels: towers with balconies, glass bands and a lit name on top
  const HOTELS = [
    ['THANLWIN VIEW HOTEL', 'သံလွင်ရှုခင်း ဟိုတယ်', '江景酒店'], ['HINTHA HOTEL', 'ဟင်္သာ ဟိုတယ်', '神鹅酒店'], ['MON GARDEN HOTEL', 'မွန်ဥယျာဉ် ဟိုတယ်', '孟园酒店'],
    ['SUNSET RIVER HOTEL', 'နေဝင်မြစ် ဟိုတယ်', '落日河酒店'], ['TEAK HOUSE HOTEL', 'ကျွန်းအိမ် ဟိုတယ်', '柚木屋酒店'], ['GOLDEN HILL HOTEL', 'ရွှေတောင် ဟိုတယ်', '金山酒店'],
    ['MARTABAN BAY APARTMENTS', 'မုတ္တမပင်လယ်ကွေ့ တိုက်ခန်း', '莫塔马湾公寓'], ['PALM GROVE APARTMENTS', 'ထန်းတော တိုက်ခန်း', '棕榈园公寓'], ['SOUTH GARDEN HOTEL', 'တောင်ဥယျာဉ် ဟိုတယ်', '南园酒店'],
    ['RIVERSIDE TOWER', 'မြစ်ကမ်း မျှော်စင်', '河畔大厦'],
  ];
  function tower(x, z, yaw, w, d, floors, i, base = KERB) {
    const P = new Place(B, T(x, base, z, yaw));
    const FH = 3.1, GF = 5, H = GF + floors * FH;
    const wall = r.pick(['#ece6da', '#d9d4ca', '#e7dccb', '#c9ccd0', '#f1ede4', '#d7c9b0']);
    const glassC = r.pick(['#3d5466', '#2f4a5c', '#4a5f6e', '#36505e']);
    P.add('concrete', chamferBox(w, H, d, 0.25), 0, 0, 0, wall);
    // lobby: glass ground floor and a canopy
    P.add('glass', box(w - 1, GF - 0.6, 0.1), 0, 0.3, d / 2 + 0.02, '#c9b68a', { glow: 0.02 });
    P.add('trim', chamferBox(Math.min(10, w - 2), 0.4, 4.5, 0.1), 0, GF - 0.9, d / 2 + 2.25, '#2c2c2e');
    for (const s of [-1, 1]) P.add('metal', cyl(0.18, 0.18, GF - 0.9, 10), s * (Math.min(10, w - 2) / 2 - 0.5), 0, d / 2 + 4.1, '#c9c2b2');
    // floors: glass bands between balcony slabs on the front, windows on the sides
    for (let f = 0; f < floors; f++) {
      const fy = GF + f * FH;
      P.add('glass', box(w - 0.8, FH - 1.0, 0.06), 0, fy + 0.6, d / 2 + 0.02, glassC, { glow: r.range(0.02, 1) });
      P.add('trim', box(w + 0.3, 0.3, 1.2), 0, fy, d / 2 + 0.55, '#f2f0ea');
      P.add('rail', new THREE.PlaneGeometry(w + 0.2, 1.0), 0, fy + 0.8, d / 2 + 1.12, '#cfd3d6', { uv: (q, U) => [U.getX(q) * (w / 0.22), U.getY(q)] });
      for (const s of [-1, 1]) {
        const n = Math.max(1, Math.floor(d / 3.2));
        for (let k = 0; k < n; k++) {
          const P2 = new Place(B, T(x, base, z, yaw + (s * Math.PI) / 2));
          windowAt(P2, r, -d / 2 + ((k + 0.5) * d) / n, fy + 0.8, w / 2, 1.5, 1.6, { frame: '#d9d6cf', tint: glassC });
        }
      }
      if (r.chance(0.3)) acUnit(P, w / 2 - 1, fy + 0.3, d / 2 + 0.6);
    }
    // roof: plant room, tanks and the lit name
    P.add('concrete', chamferBox(w * 0.5, 3, d * 0.5, 0.1), 0, H, -d * 0.15, wall);
    roofKit(P, r, 0, H, 0, w, d);
    const [en, my, zh] = HOTELS[i % HOTELS.length];
    const rect = big([[en, '#f6d98e', 800, 1.1], [my + '  ' + zh, '#f6d98e', 600, 0.9]], { bg: '#121a26', border: '#c8a55a' });
    signBoard(P, 0, H + 0.4, d / 2 - 0.2, Math.min(w - 1, 12), 2.2, rect);
    lights.push({ x, z, r: 9, c: '#f6d98e', k: 'sign', i: 0.4 });
    occupyRot(x, z, w, d, yaw);
    shops.push({ kind: 'hotel', type: 'hotel', x, z, y: base, yaw, w, d, h: H + 3, floors, name: [zh, en, my, en] });
  }
  {
    const b = BLOCKS.find((q) => q.use === 'hotels');
    const spots = [[b.x0 + 14, b.z0 + 13, Math.PI, 18, 14, 9], [b.x0 + 42, b.z0 + 13, Math.PI, 16, 14, 7], [b.x0 + 72, b.z0 + 13, Math.PI, 20, 15, 12], [b.x1 - 12, b.z0 + 30, Math.PI / 2, 16, 16, 8], [b.x1 - 12, b.z1 - 16, Math.PI / 2, 18, 15, 10], [b.x0 + 30, b.z1 - 13, 0, 22, 14, 6], [b.x0 + 64, b.z1 - 13, 0, 16, 14, 13]];
    spots.forEach(([x, z, yaw, w, d, f], i) => tower(x, z, yaw, w, d, f, i));
    // east margin apartments
    [[278, -70, -Math.PI / 2, 26, 16, 6], [278, -20, -Math.PI / 2, 22, 16, 8], [278, 40, -Math.PI / 2, 26, 16, 5], [278, 92, -Math.PI / 2, 22, 15, 7]].forEach(([x, z, yaw, w, d, f], i) => tower(x, z, yaw, w, d, f, i + 6, Math.max(0, terrainY(x, z))));
  }
  // the mall and its car park
  {
    const b = BLOCKS.find((q) => q.use === 'mall');
    const W = b.x1 - b.x0 - 8, D = 42, cx = (b.x0 + b.x1) / 2, cz = b.z0 + 4 + D / 2;
    const P = new Place(B, T(cx, KERB, cz, Math.PI));
    const H = 16;
    P.add('concrete', chamferBox(W, H, D, 0.3), 0, 0, 0, '#e4e0d8');
    // glass atrium front
    P.add('glass', box(W * 0.55, H - 2, 0.2), 0, 1, D / 2 + 0.05, '#7fa0b4', { glow: 0.03 });
    for (let i = 0; i <= 10; i++) P.add('metal', box(0.2, H - 2, 0.3), -W * 0.275 + (i * W * 0.55) / 10, 1, D / 2 + 0.12, '#c9ccd0');
    for (let f = 1; f < 4; f++) P.add('metal', box(W * 0.55, 0.2, 0.3), 0, f * 4, D / 2 + 0.12, '#c9ccd0');
    for (const s of [-1, 1]) for (let f = 0; f < 3; f++) P.add('trim', box(W * 0.22, 1.6, 0.2), s * W * 0.36, 3 + f * 4.5, D / 2 + 0.06, '#c4b18a');
    P.add('trim', chamferBox(W * 0.6, 0.5, 6, 0.12), 0, 5, D / 2 + 3, '#2b2b2d');
    const rect = big([['MON PLAZA', '#fff', 800, 1.2], ['မွန် ပလာဇာ · 孟邦广场', '#ffe9b0', 600, 0.9]], { bg: '#8a1c1c', bg2: '#5a0f0f', border: '#e8c46a' });
    signBoard(P, 0, H + 0.3, D / 2 - 0.3, 26, 3.4, rect);
    roofKit(P, r, -W / 4, H, 0, W / 2, D);
    roofKit(P, r, W / 4, H, 0, W / 2, D);
    lights.push({ x: cx, z: cz + D / 2 + 4, r: 18, c: '#ffe2b0', k: 'sign', i: 0.6 }, { x: cx, z: cz - D / 2 - 4, r: 18, c: '#ffe2b0', k: 'sign', i: 0.6 });
    occupyRot(cx, cz, W, D, 0);
    shops.push({ kind: 'mall', x: cx, z: cz, y: KERB, yaw: Math.PI, w: W, d: D, h: H + 4, name: ['孟邦广场', 'Mon Plaza', 'မွန် ပလာဇာ', 'Mon Plaza'] });
    // the car park: tarmac, white bays, a few trees in planters
    const pz0 = cz + D / 2 + 6, pz1 = b.z1 - 3;
    const lot = { x0: b.x0 + 4, x1: b.x1 - 4, z0: pz0, z1: pz1 };
    B.add('road', box(lot.x1 - lot.x0, 0.03, lot.z1 - lot.z0), T((lot.x0 + lot.x1) / 2, KERB, (lot.z0 + lot.z1) / 2), '#3e3f41');
    const bays = [];
    for (let row2 = 0; row2 < 3; row2++) {
      const rz = lot.z0 + 6 + row2 * 14;
      if (rz > lot.z1 - 4) break;
      for (let x = lot.x0 + 4; x < lot.x1 - 3; x += 3.2) {
        B.add('paint', box(0.12, 0.01, 5), T(x, KERB + 0.035, rz), '#eeeeea');
        bays.push({ x: x + 1.6, z: rz, yaw: row2 % 2 ? Math.PI : 0 });
      }
    }
    shops.push({ kind: 'parking', x: (lot.x0 + lot.x1) / 2, z: (lot.z0 + lot.z1) / 2, y: KERB, yaw: 0, w: lot.x1 - lot.x0, d: lot.z1 - lot.z0, h: 2, bays, name: ['停车场', 'Car park', 'ကားပါကင်', 'Car park'] });
  }
  // ---------------------------------------------------------------- the ferry jetty at the end of Jetty Road
  const pier = (x, z0, z1, w, yaw = 0, far = false) => {
    // a timber walkway on piles from the bank out over the water, ending in a covered pontoon
    for (let z = z0; z < z1; z += 2.6) {
      B.add('wood', box(w, 0.28, 2.7), T(x, 0.55, z + 1.3), r.pick(['#7a5a3a', '#6e5034', '#856244']));
      for (const s of [-1, 1]) {
        const gy = terrainY(x + (s * (w - 0.4)) / 2, z + 1.3);
        if (gy < 0.4) B.add('wood', cyl(0.16, 0.18, 0.6 - gy, 6), T(x + (s * (w - 0.4)) / 2, gy, z + 1.3), '#4a3524');
        B.add('wood', box(0.12, 1.0, 2.7), T(x + (s * (w - 0.1)) / 2, 0.83, z + 1.3), '#5a3a22');
      }
    }
    const P = new Place(B, T(x, 0, far ? z0 : z1, yaw));
    P.add('concrete', chamferBox(w + 6, 1.1, 8, 0.2), 0, -0.5, 3, '#8f8a80'); // the pontoon
    for (const [a, b] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) P.add('paintMetal', cyl(0.1, 0.1, 3.2, 6), a * (w / 2 + 2.4), 0.6, b * 6, '#2f5a6a');
    P.add('tin', gableRoof(w + 7, 8, 1.4), 0, 3.8, 3, '#2f6a7a');
  };
  {
    const P = new Place(B, T(JETTY.x, KERB, 141, Math.PI));
    // the terminal: a white hall with a tiered roof and a clock, facing the town
    P.add('concrete', chamferBox(22, 4.6, 10, 0.2), 0, 0, 0, '#f2ede2');
    for (let k = 0; k < 5; k++) windowAt(P, r, -8 + k * 4, 1.4, 5, 1.6, 2.0, { frame: '#2f5a6a' });
    P.add('wood', box(3.4, 3.2, 0.1), 0, 0, 5.03, '#3e2a18');
    for (let t = 0; t < 3; t++) P.add('tin', hipRoof(24 - t * 7, 12 - t * 3.4, 1.7), 0, 4.6 + t * 1.6, 0, t % 2 ? '#3a7a8a' : '#2f6a7a');
    P.add('trim', cyl(0.9, 0.9, 0.2, 20), 0, 6.2, 5.6, '#f6f2e8', { rx: Math.PI / 2 });
    P.add('metal', box(0.1, 0.7, 0.05), 0, 6.5, 5.75, '#222');
    const rect = big([['ဘီလူးကျွန်း ကူးတို့ဆိပ်', '#fff', 700, 1.2], ['BILU ISLAND FERRY · 比卢岛渡口', '#fff', 700, 0.85]], { bg: '#1f4a5a', border: '#f0e2b0' });
    signBoard(P, 0, 3.4, 5.06, 14, 1.6, rect);
    occupyRot(JETTY.x, 141, 22, 10, 0);
    shops.push({ kind: 'jetty', x: JETTY.x, z: 141, y: KERB, yaw: Math.PI, w: 22, d: 10, h: 10, name: ['比卢岛渡口', 'Bilu Island ferry jetty', 'ဘီလူးကျွန်း ကူးတို့ဆိပ်', 'Ferry jetty'] });
    pier(JETTY.x, 146, JETTY.z1, 4);
    // the island's landing: a walkway from its bank out to a pontoon facing the town
    pier(JETTY.far.x, JETTY.far.z0, JETTY.far.z1, 4, Math.PI, true);
  }
  // ---------------------------------------------------------------- a colonial church and a green-domed mosque
  {
    const b = BLOCKS.find((q) => q.use === 'centreE');
    const cx = (b.x0 + b.x1) / 2 + 4, cz = (b.z0 + b.z1) / 2;
    const P = new Place(B, T(cx, KERB, cz, Math.PI / 2));
    // a brick nave with buttresses and lancet windows, a square tower and spire at the front
    P.add('wall', chamferBox(11, 7.5, 24, 0.12), 0, 0, -2, '#a8553a');
    for (let k = 0; k < 5; k++)
      for (const s of [-1, 1]) {
        P.add('wall', box(0.8, 5.5, 1.0), s * 5.8, 0, -12 + k * 5, '#8e4630');
        windowAt(new Place(B, T(cx, KERB, cz, Math.PI / 2 + (s * Math.PI) / 2)), r, (s > 0 ? 1 : -1) * (-9.5 + k * 5), 2.4, 5.5, 1.1, 3.0, { frame: '#e8e2d4', tint: '#4a6a9a' });
      }
    P.add('tile', gableRoof(12.4, 25, 4.2), 0, 7.5, -2, '#5a3a30');
    P.add('wall', chamferBox(6, 15, 6, 0.1), 0, 0, 12, '#b25e40');
    P.add('trim', box(6.4, 0.5, 6.4), 0, 15, 12, '#efe8da');
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add('trim', new THREE.ConeGeometry(0.35, 2, 4), a * 2.8, 15.5, 12 + c * 2.8, '#efe8da');
    P.add('tile', new THREE.ConeGeometry(3.4, 10, 4).rotateY(Math.PI / 4), 0, 15.5 + 5, 12, '#3f4a4e');
    P.add('gold', box(0.18, 2.2, 0.18), 0, 25.5, 12, '#d9b04a');
    P.add('gold', box(1.1, 0.18, 0.18), 0, 26.6, 12, '#d9b04a');
    P.add('trim', cyl(1.1, 1.1, 0.2, 20), 0, 10.5, 15.05, '#f6f2e8', { rx: Math.PI / 2 });
    P.add('wood', box(2.4, 4.0, 0.12), 0, 0, 15.03, '#4a2a1a');
    occupyRot(cx, cz + 0, 12, 32, Math.PI / 2);
    lights.push({ x: cx, z: cz, r: 10, c: '#ffe0b0', k: 'sign', i: 0.4 });
    shops.push({ kind: 'church', x: cx, z: cz, y: KERB, yaw: Math.PI / 2, w: 12, d: 30, h: 28, name: ['殖民时期教堂', 'Colonial-era church', 'ကိုလိုနီခေတ် ဘုရားရှိခိုးကျောင်း', 'Church'] });
  }
  {
    const b = BLOCKS.find((q) => q.use === 'centreW');
    const cx = (b.x0 + b.x1) / 2 - 2, cz = (b.z0 + b.z1) / 2;
    const P = new Place(B, T(cx, KERB, cz, 0));
    // a white prayer hall with arches, a big green onion dome, four small domes and a minaret
    P.add('wall', chamferBox(18, 7, 16, 0.12), 0, 0, 0, '#f1ece2');
    for (let k = 0; k < 4; k++) {
      P.add('trim', box(2.4, 3.6, 0.2), -6 + k * 4, 0.4, 8.05, '#2f7a4a');
      P.add('trim', new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), -6 + k * 4, 4.0, 8.05, '#2f7a4a');
    }
    P.add('trim', box(19, 0.6, 17), 0, 7, 0, '#e2dccf');
    const onion = (rad) => lathe([[0, 0], [rad * 0.95, 0], [rad * 1.12, rad * 0.5], [rad, rad * 1.0], [rad * 0.55, rad * 1.5], [rad * 0.12, rad * 1.85], [0, rad * 2.0]], 24);
    P.add('wall', cyl(4.3, 4.3, 1.6, 24), 0, 7.6, 0, '#f1ece2');
    P.add('tin', onion(4.4), 0, 9.2, 0, '#2f8a5a');
    P.add('gold', new THREE.ConeGeometry(0.16, 1.6, 8), 0, 9.2 + 8.6, 0, '#e0b84a');
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      P.add('wall', cyl(1.0, 1.0, 1.2, 12), a * 7.4, 7.6, c * 6.4, '#f1ece2');
      P.add('tin', onion(1.1), a * 7.4, 8.8, c * 6.4, '#2f8a5a');
    }
    // the minaret
    P.add('wall', cyl(1.2, 1.4, 20, 12), 10.5, 0, 6.5, '#f4efe6');
    for (const y of [8, 14]) P.add('trim', cyl(1.9, 1.9, 0.5, 14), 10.5, y, 6.5, '#2f7a4a');
    P.add('wall', cyl(0.9, 0.9, 2.4, 12), 10.5, 20, 6.5, '#f4efe6');
    P.add('tin', onion(1.05), 10.5, 22.4, 6.5, '#2f8a5a');
    P.add('gold', new THREE.ConeGeometry(0.1, 1.2, 8), 10.5, 24.4, 6.5, '#e0b84a');
    occupyRot(cx, cz, 26, 20, 0);
    lights.push({ x: cx, z: cz, r: 10, c: '#d8ffe0', k: 'sign', i: 0.35 });
    shops.push({ kind: 'mosque', x: cx, z: cz, y: KERB, yaw: 0, w: 20, d: 18, h: 25, name: ['清真寺', 'Mosque', 'ဗလီ', 'Mosque'] });
  }

  // ---------------------------------------------------------------- across the river: Mottama and the Bilu Island village
  {
    const bankZ = (x) => riverZ(x) + RIVER.bank - 3;
    // Mottama: two- and three-storey shophouses facing the street, backs to the river
    row(-262, THAI_Z - 6, -70, THAI_Z - 6, 0, { side: 'MM', floors: () => r.int(2, 3), skip: (x, z) => Math.abs(x - BRIDGE.x) < 22 || z - 6 < bankZ(x), y: 0, dmin: 9, dmax: 12, pad: 2 });
    // the Bilu village: timber houses on stilts, some with shops
    for (let x = -24; x < 258; x += r.range(9, 15)) {
      if (Math.abs(x - JETTY.far.x) < 9) continue;
      const z = THAI_Z - 9 + r.range(-1.5, 1.5);
      if (z - 4 < bankZ(x)) continue;
      woodHouse(x, z, r.range(-0.15, 0.15), 'bilu');
    }
    // a small monastery among palms on the island
    {
      const mx = 180, mz = THAI_Z - 2;
      const P = new Place(B, T(mx, 0, mz, Math.PI));
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) P.add('wood', cyl(0.2, 0.22, 1.8, 6), a * 5.5, 0, c * 3.5, '#4a3524');
      P.add('wood', box(13, 0.4, 9), 0, 1.8, 0, '#6a4a2e');
      P.add('wood', chamferBox(11, 3.2, 7, 0.08), 0, 2.2, 0, '#7a5232');
      for (let t = 0; t < 4; t++) P.add('tin', hipRoof(14 - t * 3.2, 10 - t * 2.2, 1.3), 0, 5.4 + t * 1.25, 0, t % 2 ? '#a3322a' : '#8f2a22');
      P.add('gold', cyl(0.02, 0.25, 2.2, 8), 0, 10.4, 0, '#e2b24a');
      occupyRot(mx, mz, 13, 9, 0);
      shops.push({ kind: 'monastery', x: mx, z: mz, y: 2.2, yaw: Math.PI, w: 13, d: 9, h: 10, name: ['比卢岛寺院', 'Bilu Island monastery', 'ဘီလူးကျွန်း ဘုန်းကြီးကျောင်း', 'Monastery'] });
    }
  }

  // ---------------------------------------------------------------- riverside houses on stilts and the promenade
  const promenade = [];
  for (let x = -244; x < 244; x += r.range(9, 14)) {
    if (Math.abs(x - JETTY.x) < 18 || Math.abs(x - BRIDGE.x) < 26 || (x > MARKET.x0 - 8 && x < MARKET.x1 + 8)) continue;
    const bank = riverZ(x) - RIVER.bank; // where the ground starts to fall to the water
    const room = bank - 134;
    if (room > 6 && r.chance(0.8)) {
      const w = r.range(6, 9), d = Math.min(room + 5, r.range(9, 13));
      const z = 135 + d / 2;
      const P = new Place(B, T(x, 0, z, Math.PI));
      const wood = r.pick(['#7a5232', '#8a6040', '#6a4a2e', '#9a7050']);
      const yb = 0.4;
      // stilts down the bank
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const px = -w / 2 + 0.4 + (i * (w - 0.8)) / 2, pz = -d / 2 + 0.4 + (j * (d - 0.8)) / 2;
          const wx = x - px, wz = z - pz;
          const gy = terrainY(wx, wz);
          P.add('wood', cyl(0.14, 0.16, yb - gy + 0.5, 6), px, gy - 0.4, pz, '#4a3524');
        }
      P.add('wood', box(w, 0.25, d), 0, yb, 0, wood);
      const fl = r.int(1, 2);
      P.add('wall', chamferBox(w - 1.4, 3 * fl, d - 3, 0.06), 0, yb + 0.25, 0.4, r.pick(['#e9dcc0', '#d6b48a', '#c6d6c4', '#efe6d2', wood]));
      for (let f = 0; f < fl; f++) for (let k = 0; k < 2; k++) windowAt(P, r, -w / 4 + k * (w / 2), yb + 1.2 + f * 3, d / 2 - 1.1, 1.2, 1.3, { frame: '#5a3a22', louvre: r.chance(0.5) });
      // the balcony over the river (at the back, which faces the water)
      balcony(new Place(B, T(x, 0, z, 0)), r, 0, yb, d / 2 - 1.5, w - 0.6, { deep: 1.6, rail: '#5a3a22', slab: wood, wash: true });
      P.add(r.chance(0.6) ? 'tin' : 'tile', gableRoof(w + 0.8, d - 1.6, 2.2), 0, yb + 0.25 + 3 * fl, 0.4, r.pick(ROOFS));
      const cafe = r.chance(0.35);
      if (cafe) {
        const S = SHOPS[r.pick(['coffee', 'tea', 'eat'])];
        const style = r.pick(FONTS_BG)(S);
        signBoard(P, 0, yb + 2.9, d / 2 - 1.4 + 0.02, w - 2, 0.55, atlas.add(signLines(S, 'MM', r, style), style));
        // tables on the deck
        for (let k = 0; k < 2; k++) P.add('plastic', cyl(0.5, 0.5, 0.75, 10), -1.5 + k * 3, yb + 0.25, -d / 2 + 0.6, '#d9d2c4');
      }
      occupyRot(x, z, w, d, 0);
      shops.push({ kind: cafe ? 'cafe' : 'house', type: cafe ? 'coffee' : null, x, z, y: yb, yaw: Math.PI, w, d, h: 3 * fl + 3, side: 'MM', name: cafe ? SHOPS.coffee.n : ['河边木屋', 'Riverside house', 'မြစ်ကမ်း သစ်သားအိမ်', 'House'] });
    } else promenade.push(x);
  }
  // steps down to the water, viewing platforms and a pavilion
  for (const x of [-236, 32, 96, 176, 238]) {
    const zb = riverZ(x) - RIVER.bank;
    const P = new Place(B, T(x, 0, zb, 0));
    for (let i = 0; i < 16; i++) P.add('stone', box(4, 0.35, 1.02), 0, Math.min(0, terrainY(x, zb + i + 0.5)) - 0.05, i + 0.5, '#bdb4a4');
  }
  for (const x of [64, 206]) {
    const zb = riverZ(x) - RIVER.bank + 2;
    const P = new Place(B, T(x, 0, zb, 0));
    P.add('wood', box(8, 0.3, 6), 0, 0.2, 3, '#7a5a3a');
    for (const [a, b] of [[-3.8, 0.2], [3.8, 0.2], [-3.8, 5.8], [3.8, 5.8]]) P.add('wood', cyl(0.15, 0.15, 6, 6), a, -5, b, '#4a3524');
    P.add('rail', new THREE.PlaneGeometry(8, 1), 0, 1.0, 5.95, '#4a3524', { uv: (q, U) => [U.getX(q) * (8 / 0.2), U.getY(q)] });
    // pavilion roof
    for (const [a, b] of [[-3.4, 0.6], [3.4, 0.6], [-3.4, 5.4], [3.4, 5.4]]) P.add('wood', cyl(0.12, 0.12, 3, 6), a, 0.5, b, '#5a3a22');
    P.add('tile', hipRoof(9, 7, 1.8), 0, 3.5, 3, '#8a2f22');
    shops.push({ kind: 'pavilion', x, z: zb + 3, y: 0.5, yaw: 0, w: 8, d: 6, h: 6, name: ['观景亭', 'River pavilion', 'မြစ်ကမ်း မဏ္ဍပ်', 'Pavilion'] });
  }

  // ---------------------------------------------------------------- west village and north foothill houses
  function woodHouse(x, z, yaw, where) {
    const gy = terrainY(x, z);
    const w = r.range(5, 8), d = r.range(5, 7.5);
    const P = new Place(B, T(x, gy, z, yaw));
    const stilt = r.range(0.8, 2);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const lx = (a * (w - 0.6)) / 2, lz = (b * (d - 0.6)) / 2;
      const wx = x + lx * Math.cos(yaw) + lz * Math.sin(yaw), wz = z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
      const gy2 = terrainY(wx, wz);
      P.add('wood', cyl(0.13, 0.15, stilt + gy - gy2 + 0.4, 6), lx, gy2 - gy - 0.4, lz, '#4a3524');
    }
    const wall = r.pick(['#8a6040', '#a07a52', '#6f5034', '#c2a57a']);
    P.add('wood', chamferBox(w, 2.8, d, 0.06), 0, stilt, 0, wall);
    windowAt(P, r, -w / 4, stilt + 1.0, d / 2, 1.1, 1.1, { frame: '#3e2a18', louvre: true, louvreCol: '#6a4a2e' });
    P.add('wood', box(1.0, 2.1, 0.08), w / 4, stilt, d / 2 + 0.03, '#3e2a18');
    P.add(r.chance(0.5) ? 'tin' : 'tile', gableRoof(w + 1, d + 1.4, r.range(1.6, 2.4)), 0, stilt + 2.8, 0, r.pick(['#8a8d92', '#7a5c48', '#9a3b2a', '#6a6a60']));
    occupyRot(x, z, w, d, yaw);
    shops.push({ kind: 'house', x, z, y: gy + stilt, yaw, w, d, h: 5.5, side: 'MM', name: where === 'bilu' ? ['比卢岛民居', 'Bilu Island house', 'ဘီလူးကျွန်း နေအိမ်', 'House'] : ['山地民居', 'Hill house', 'တောင်ပေါ်အိမ်', 'House'] });
  }
  for (let i = 0; i < 34; i++) {
    const west = i < 14;
    const x = west ? r.range(-292, -262) : r.range(-250, 250), z = west ? r.range(-90, 150) : r.range(-150, -112);
    if (occAt(x, z) || onRoad(x, z, 6) || Math.abs(x + 10) < 14 || terrainY(x, z) > 40) continue;
    woodHouse(x, z, west ? Math.PI / 2 : r.pick([0, Math.PI]) + r.range(-0.3, 0.3));
  }
  // houses in the quieter back of each city block
  for (const b of BLOCKS) {
    if (b.use === 'mall' || b.use === 'market') continue;
    for (let i = 0; i < 6; i++) {
      const x = r.range(b.x0 + 32, b.x1 - 32), z = r.range(b.z0 + 32, b.z1 - 32);
      if ([[0, 0], [-6, -6], [6, -6], [-6, 6], [6, 6]].some(([a, c]) => occAt(x + a, z + c)) || (Math.abs(z - MARKET.z) < 22 && b.use === 'nightmarket')) continue;
      if (b.corner && Math.hypot(x - b.corner.x, z - b.corner.z) < b.corner.r + 12) continue;
      const w = r.range(7, 11), d = r.range(7, 10), yaw = r.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]);
      const P = new Place(B, T(x, KERB, z, yaw));
      const wall = r.pick(WALLS), fl = r.int(1, 2);
      P.add('wall', chamferBox(w, 3 * fl, d, 0.1), 0, 0, 0, wall);
      for (let f = 0; f < fl; f++) for (let k = 0; k < 2; k++) windowAt(P, r, -w / 4 + k * (w / 2), 1 + f * 3, d / 2, 1.3, 1.3, { grille: r.chance(0.5) });
      P.add(r.chance(0.7) ? 'tin' : 'tile', hipRoof(w + 0.8, d + 0.8, 1.8), 0, 3 * fl, 0, r.pick(ROOFS));
      occupyRot(x, z, w, d, yaw);
      shops.push({ kind: 'house', x, z, y: KERB, yaw, w, d, h: 3 * fl + 2, side: 'MM', name: ['民居', 'Home', 'နေအိမ်', 'Home'] });
    }
  }

  // ---------------------------------------------------------------- poles, wires and lamps along the streets
  const poles = [];
  const lampAt = (x, z, yaw, y = KERB, h = 7.5) => {
    const P = new Place(B, T(x, y, z, yaw));
    P.add('paintMetal', cyl(0.11, 0.15, h, 8), 0, 0, 0, '#4b5054');
    P.add('paintMetal', box(0.09, 0.09, 2.0), 0, h - 0.1, 0.95, '#4b5054');
    P.add('paintMetal', chamferBox(0.42, 0.18, 0.9, 0.05), 0, h - 0.25, 1.8, '#3a3e42');
    P.add('bulb', box(0.3, 0.04, 0.7), 0, h - 0.29, 1.8, '#ffd9a0', { glow: -2 });
    const fx = x + Math.sin(yaw) * 1.8, fz = z + Math.cos(yaw) * 1.8;
    lights.push({ x: fx, z: fz, r: 9, c: '#ffcf8a', k: 'lamp', i: 1 });
  };
  for (const rd of ROADS) {
    if (rd.kind === 'bridge') continue;
    const [[ax, az], [bx, bz]] = rd.pts;
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const nx = uz, nz = -ux; // left of travel
    const step = rd.kind === 'avenue' ? 24 : 30;
    // on the raised blocks and the promenade the pavement is kerb height; elsewhere it is the ground
    const yAt = (x, z) => (inBlock(x, z) || (z > 134 && z < 153 && x > MARKET.x0 - 6 && x < MARKET.x1 + 6) ? KERB : Math.max(0, terrainY(x, z)));
    for (let t = 10; t < len - 8; t += step) {
      const x = ax + ux * t, z = az + uz * t;
      if (Math.hypot(x - RB.x, z - RB.z) < RB.outer + 8) continue;
      // lamps on both sides of avenues, poles with wires on one side of every street
      for (const s of rd.kind === 'avenue' ? [1, -1] : [1]) {
        const px = x + nx * s * (rd.w / 2 + 0.8), pz = z + nz * s * (rd.w / 2 + 0.8);
        if (occAt(px, pz) === 1) continue;
        lampAt(px, pz, Math.atan2(-nx * s, -nz * s), yAt(px, pz));
      }
      const px = x - nx * (rd.w / 2 + 1.3), pz = z - nz * (rd.w / 2 + 1.3);
      if (!occAt(px, pz)) poles.push({ x: px, z: pz, y: yAt(px, pz), road: rd.id, t, yaw: Math.atan2(ux, uz) });
    }
  }
  // a concrete pole with cross-arms; wires sag between neighbours on the same road
  for (const p of poles) {
    const P = new Place(B, T(p.x, p.y, p.z, p.yaw));
    P.add('concrete', cyl(0.13, 0.2, 9.5, 8), 0, 0, 0, '#9a968e');
    P.add('paintMetal', box(2.4, 0.12, 0.12), 0, 8.6, 0, '#5a5a5a');
    P.add('paintMetal', box(1.8, 0.12, 0.12), 0, 7.6, 0, '#5a5a5a');
    if (r.chance(0.2)) P.add('paintMetal', cyl(0.4, 0.4, 1.1, 10), 0.5, 6.2, 0.4, '#6d7175'); // transformer
  }
  const wire = (a, b, ya, yb, sag) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector3(lerp(a[0], b[0], t), lerp(ya, yb, t) - Math.sin(t * Math.PI) * sag, lerp(a[1], b[1], t)));
    }
    B.add('wire', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.035, 3), new THREE.Matrix4(), '#1c1c1c');
  };
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i], b = poles[i + 1];
    if (a.road !== b.road || Math.hypot(a.x - b.x, a.z - b.z) > 34) continue;
    // the arms run along the pole's x axis, across the street
    const cx = Math.cos(a.yaw), cz = -Math.sin(a.yaw);
    for (const [off, h] of [[-1.1, 8.65], [1.1, 8.65], [-0.8, 7.65], [0.8, 7.65]]) wire([a.x + cx * off, a.z + cz * off], [b.x + cx * off, b.z + cz * off], a.y + h, b.y + h, 0.7 + r.range(0, 0.5));
  }

  MATS_EXTRA.road ||= std({ roughness: 0.92 }, { bump: 'asphalt', bumpK: 0.8, road: true });
  MATS_EXTRA.paint ||= std({ roughness: 0.6 }, { road: true });
  MATS_EXTRA.stone ||= std({ roughness: 0.85 }, { bump: 'stone', bumpK: 1.1 });
  const meshes = B.build({ ...mats, ...MATS_EXTRA }, scene);
  for (const k of ['rail', 'grille', 'wire', 'cloth', 'sign', 'bulb']) if (meshes[k]) meshes[k].castShadow = k === 'cloth' || k === 'rail';
  return { meshes, shops, lights, doors, fronts, awnings: awningsList, poles, atlas, mats };
}
const MATS_EXTRA = {};
