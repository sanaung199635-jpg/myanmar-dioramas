// The night market on the pedestrian street: stalls that fold away by day and open at dusk
// (canopies rise, goods come out, strings of coloured bulbs light up), charcoal grills with
// glowing coals and smoke, noodle pots with steam, tea kettles, fruit piles, and a 3D model of
// each dish for the food card, with its name in Chinese, Burmese and English.
import * as THREE from 'three';
import { G, Builder, std, chamferBox, box, cyl, lathe, T, rng, lerp, clamp } from './core.js';
import { MARKET, KERB, occupyRot } from './layout.js';
import { kitMaterials, AWNINGS, signBoard, Place } from './kit.js';

// ---------------------------------------------------------------- the dishes
export const FOODS = {
  bbq: { n: ['烧烤串', 'BBQ Skewers', 'အကင်', 'หมูปิ้ง'], d: ['炭火慢烤的肉串和蔬菜串', 'Meat and vegetable skewers over charcoal', 'မီးသွေးဖြင့်ကင်သော အသားကင်', 'ไม้เสียบย่างเตาถ่าน'] },
  noodle: { n: ['掸族米线', 'Shan Noodles', 'ရှမ်းခေါက်ဆွဲ', 'ข้าวซอยไทใหญ่'], d: ['番茄肉酱拌米线，配腌菜', 'Rice noodles with tomato-pork sauce and pickles', 'ခရမ်းချဉ်သီးအသားနှင့် ရှမ်းခေါက်ဆွဲ', 'เส้นข้าวราดซอสมะเขือเทศ'] },
  mohinga: { n: ['鱼汤米线', 'Mohinga', 'မုန့်ဟင်းခါး', 'โมฮิงกา'], d: ['缅甸国民早餐：鱼汤米线', 'Myanmar\'s fish-broth noodle soup', 'မြန်မာ့ ငါးဟင်းရည်မုန့်', 'ก๋วยเตี๋ยวน้ำปลาพม่า'] },
  tea: { n: ['缅式奶茶', 'Milk Tea', 'လက်ဖက်ရည်', 'ชานมพม่า'], d: ['浓红茶加炼乳，茶馆的灵魂', 'Strong tea with condensed milk', 'နို့ဆီနှင့် လက်ဖက်ရည်ချို', 'ชาเข้มกับนมข้น'] },
  salad: { n: ['茶叶沙拉', 'Tea Leaf Salad', 'လက်ဖက်သုပ်', 'ยำใบชา'], d: ['腌茶叶拌炸豆、花生和番茄', 'Fermented tea leaves with fried beans and nuts', 'လက်ဖက်၊ ပဲကြော်နှင့် သုပ်', 'ใบชาหมักกับถั่วทอด'] },
  mango: { n: ['芒果糯米饭', 'Mango Sticky Rice', 'သရက်သီးကောက်ညှင်း', 'ข้าวเหนียวมะม่วง'], d: ['香甜芒果配椰浆糯米', 'Sweet mango with coconut sticky rice', 'သရက်သီးနှင့် အုန်းနို့ကောက်ညှင်း', 'มะม่วงกับข้าวเหนียวมูน'] },
  fruit: { n: ['热带水果', 'Tropical Fruit', 'သစ်သီးများ', 'ผลไม้เมืองร้อน'], d: ['山竹、红毛丹、菠萝、西瓜', 'Mangosteen, rambutan, pineapple, watermelon', 'မင်းကွတ်၊ ကြက်မောက်၊ နာနတ်', 'มังคุด เงาะ สับปะรด'] },
  roti: { n: ['印度飞饼', 'Roti', 'ပလာတာ', 'โรตี'], d: ['煎得酥脆，淋炼乳和糖', 'Crisp griddle bread with condensed milk', 'နို့ဆီဆမ်း ပလာတာ', 'โรตีราดนมข้น'] },
  juice: { n: ['鲜榨果汁', 'Fresh Juice', 'သစ်သီးဖျော်ရည်', 'น้ำผลไม้ปั่น'], d: ['甘蔗汁、牛油果奶昔', 'Sugarcane juice and avocado shakes', 'ကြံရည်နှင့် ထောပတ်သီးဖျော်ရည်', 'น้ำอ้อยและอะโวคาโดปั่น'] },
};
const FOOD_KEYS = ['bbq', 'bbq', 'noodle', 'mohinga', 'tea', 'salad', 'mango', 'fruit', 'roti', 'juice', 'bbq', 'noodle', 'fruit', 'mango'];

/** a dish as a small group of meshes, about 1 unit across, centred on the origin */
export function foodModel(key) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const r = rng(key.length * 31 + 7);
  const plate = (rad = 0.55, c = '#f4f1ea') => add(lathe([[0, 0], [rad * 0.6, 0], [rad * 0.7, 0.02], [rad, 0.07], [rad * 0.98, 0.08], [rad * 0.68, 0.035], [0, 0.035]], 40), M(c, { roughness: 0.25 }));
  const bowl = (rad = 0.42, c = '#f4f1ea', soup = null) => {
    add(lathe([[0, 0], [rad * 0.45, 0], [rad * 0.5, 0.03], [rad * 0.9, 0.2], [rad, 0.34], [rad * 0.94, 0.34], [rad * 0.84, 0.2], [rad * 0.42, 0.05], [0, 0.05]], 40), M(c, { roughness: 0.2 }));
    if (soup) add(new THREE.CircleGeometry(rad * 0.88, 32), M(soup, { roughness: 0.15 }), 0, 0.29, 0, -Math.PI / 2);
  };
  const noodles = (y, rad, col) => {
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = r() * rad;
      const t = new THREE.TorusGeometry(0.1 + r() * 0.07, 0.013, 5, 16, Math.PI * (1 + r()));
      add(t, M(col), Math.cos(a) * d, y + r() * 0.04, Math.sin(a) * d, Math.PI / 2 + r.range(-0.3, 0.3), 0, r() * 6);
    }
  };
  switch (key) {
    case 'bbq': {
      plate(0.6, '#2b2b2b');
      for (let i = 0; i < 5; i++) {
        const z = -0.32 + i * 0.16;
        add(cyl(0.01, 0.01, 1.0, 5), M('#d8c39a'), -0.5, 0.1, z, 0, 0, -Math.PI / 2);
        for (let k = 0; k < 5; k++) {
          const meat = i % 2 ? (k % 2 ? '#7a3418' : '#3f7a2a') : '#8a3a1c';
          const m = add(new THREE.BoxGeometry(0.11, 0.09, 0.1), M(meat, { roughness: 0.7 }), -0.25 + k * 0.12, 0.12, z, r() * 0.3, r() * 0.3, r() * 0.3);
          m.scale.setScalar(0.9 + r() * 0.3);
        }
      }
      add(new THREE.SphereGeometry(0.06, 8, 6), M('#2f8a2a'), 0.4, 0.1, 0.3);
      add(new THREE.SphereGeometry(0.05, 8, 6), M('#c8302a'), 0.42, 0.1, 0.18);
      break;
    }
    case 'noodle':
      bowl(0.45, '#e9e3d6');
      noodles(0.22, 0.3, '#f1e3b6');
      for (let i = 0; i < 10; i++) add(new THREE.SphereGeometry(0.04, 6, 5), M('#b8402a'), r.range(-0.12, 0.12), 0.3, r.range(-0.12, 0.12));
      add(new THREE.ConeGeometry(0.05, 0.2, 5), M('#5a9a3a'), 0.16, 0.32, 0.05, 0, 0, 1.2);
      add(new THREE.ConeGeometry(0.05, 0.2, 5), M('#5a9a3a'), -0.12, 0.32, -0.1, 0, 1, 1.4);
      break;
    case 'mohinga':
      bowl(0.46, '#7a4a2a', '#c8843a');
      noodles(0.27, 0.3, '#f4ecd6');
      for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.06, 8, 6), M('#e8b04a'), Math.cos(i) * 0.2, 0.31, Math.sin(i) * 0.2); // fritters
      add(new THREE.SphereGeometry(0.07, 10, 8), M('#f4f0e6'), 0.05, 0.31, 0.12);
      add(new THREE.TorusGeometry(0.05, 0.015, 6, 12), M('#6aa83a'), -0.1, 0.32, 0.08, Math.PI / 2);
      break;
    case 'tea':
      plate(0.36, '#f4f1ea');
      add(lathe([[0, 0], [0.13, 0], [0.16, 0.05], [0.18, 0.3], [0.165, 0.3], [0.15, 0.05], [0, 0.05]], 32), M('#f6f4ef', { roughness: 0.15 }), 0, 0.035);
      add(new THREE.CircleGeometry(0.16, 24), M('#b97a46', { roughness: 0.2 }), 0, 0.3, 0, -Math.PI / 2);
      add(new THREE.TorusGeometry(0.07, 0.016, 6, 16), M('#f6f4ef'), 0.2, 0.2, 0, 0, 0, 0);
      add(cyl(0.006, 0.006, 0.42, 4), M('#c9c9c9', { metalness: 0.9, roughness: 0.2 }), 0.22, 0.04, 0.12, 0, 0, -1.3);
      break;
    case 'salad':
      plate(0.55, '#f2ede2');
      for (let i = 0; i < 70; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.33;
        const c = r.pick(['#3d5a22', '#4a6a2a', '#c8a24a', '#e8c46a', '#b8302a', '#8a5a2a', '#f2ede2']);
        add(new THREE.SphereGeometry(0.035, 5, 4), M(c), Math.cos(a) * d, 0.05 + (0.33 - d) * 0.3 + r() * 0.03, Math.sin(a) * d);
      }
      break;
    case 'mango':
      plate(0.6, '#2f6a3a');
      add(new THREE.SphereGeometry(0.28, 20, 14), M('#f2efe6', { roughness: 0.8 }), -0.15, 0.04, 0, 0, 0, 0).scale.set(1, 0.55, 0.85);
      for (let i = 0; i < 6; i++) {
        const m = add(new THREE.SphereGeometry(0.14, 16, 10), M('#f6b01e', { roughness: 0.35 }), 0.2, 0.08, -0.28 + i * 0.11, 0, 0.3, 0);
        m.scale.set(1.3, 0.4, 0.45);
      }
      add(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#fbf6e6', { roughness: 0.2 }), -0.15, 0.17, 0).scale.set(1, 0.25, 0.8);
      for (let i = 0; i < 12; i++) add(new THREE.SphereGeometry(0.018, 5, 4), M('#d9c27a'), -0.15 + r.range(-0.12, 0.12), 0.21, r.range(-0.1, 0.1));
      break;
    case 'fruit':
      plate(0.62, '#c9a46a');
      for (let i = 0; i < 5; i++) {
        const m = add(new THREE.SphereGeometry(0.1, 12, 10), M('#4a1830'), Math.cos(i * 1.2) * 0.3, 0.11, Math.sin(i * 1.2) * 0.3);
        add(cyl(0.05, 0.07, 0.05, 6), M('#3d6a2a'), m.position.x, 0.2, m.position.z);
      }
      for (let i = 0; i < 6; i++) {
        const m = add(new THREE.IcosahedronGeometry(0.09, 1), M('#d8262a'), Math.cos(i * 1.1 + 0.5) * 0.14, 0.12, Math.sin(i * 1.1 + 0.5) * 0.14);
        for (let k = 0; k < 10; k++) add(new THREE.ConeGeometry(0.012, 0.06, 3), M('#e84a2a'), m.position.x + r.range(-0.08, 0.08), 0.16 + r() * 0.05, m.position.z + r.range(-0.08, 0.08), r() * 3, 0, r() * 3);
      }
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 16, 1, false, 0, Math.PI), M('#e8455a'), 0.05, 0.07, -0.18, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 10), M('#e0a83a', { roughness: 0.8 }), -0.25, 0.04, 0.12);
      break;
    case 'roti':
      plate(0.55, '#f4f1ea');
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.28, 0.03, 0.28), M(i % 2 ? '#e4b45a' : '#d8a048', { roughness: 0.6 }), (i % 2) * 0.12 - 0.06, 0.06 + i * 0.03, Math.floor(i / 2) * 0.12 - 0.06, 0, i * 0.4, 0);
      for (let i = 0; i < 6; i++) add(cyl(0.012, 0.012, 0.5, 4), M('#fbf6e6'), r.range(-0.15, 0.15), 0.2, r.range(-0.15, 0.15), Math.PI / 2, r() * 3, 0);
      break;
    case 'juice':
      for (const [x, c] of [[-0.18, '#c9d64a'], [0.18, '#7ab24a']]) {
        add(lathe([[0, 0], [0.11, 0], [0.14, 0.45], [0.13, 0.45], [0.1, 0.02], [0, 0.02]], 24), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 0.9, roughness: 0.05, thickness: 0.05 }), x, 0);
        add(lathe([[0, 0], [0.1, 0], [0.125, 0.4], [0, 0.4]], 24), M(c, { roughness: 0.3 }), x, 0.02);
        add(cyl(0.012, 0.012, 0.6, 6), M('#e8303a'), x + 0.04, 0.15, 0, 0, 0, -0.2);
      }
      break;
  }
  return g;
}

// ---------------------------------------------------------------- the stalls
export function buildMarket(scene, atlas) {
  const B = new Builder(), Bo = new Builder();
  const r = rng(1830);
  const kit = kitMaterials();
  const stalls = [];
  const smoke = [];
  const lights = [];
  const y0 = KERB;
  const zc = MARKET.z;
  // two rows facing each other across a walkway down the middle
  for (const side of [-1, 1]) {
    let x = MARKET.x0 + 6;
    while (x < MARKET.x1 - 6) {
      const w = r.range(3.2, 4.2);
      const food = r.pick(FOOD_KEYS);
      const sx = x + w / 2, sz = zc + side * 3.6, yaw = side > 0 ? Math.PI : 0;
      const P = new Place(B, T(sx, y0, sz, yaw)), O = new Place(Bo, T(sx, y0, sz, yaw));
      // frame: table, four posts; folded state is just the frame and a cover
      P.add('metal', box(w, 0.08, 1.4), 0, 0.85, 0, '#9aa0a4');
      for (const a of [-1, 1]) for (const b of [-1, 1]) P.add('metal', cyl(0.04, 0.04, b > 0 ? 0.85 : 2.4, 6), (a * (w - 0.1)) / 2, 0, (b * 1.3) / 2, '#6d7175');
      P.add('wood', box(w - 0.1, 0.75, 1.3), 0, 0.08, 0, r.pick(['#7a5a3c', '#8a6a48', '#6a4a2e', '#3f6a8a', '#8a3a2a']));
      // the canopy (rises at dusk): a pitched cloth roof in stall colours
      const [c1, c2] = r.pick(AWNINGS);
      O.add('cloth', new THREE.ConeGeometry(Math.max(w, 2.6) * 0.75, 0.8, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 0.75), 0, 2.85, 0, c1);
      O.add('cloth', box(w + 0.2, 0.3, 0.04), 0, 2.15, 1.05, c2);
      // the goods on the table
      const gy = 0.93;
      switch (food) {
        case 'bbq': {
          O.add('metal', box(w * 0.6, 0.18, 0.7), -w * 0.12, gy, 0.1, '#2a2a2a');
          O.add('coal', box(w * 0.56, 0.04, 0.6), -w * 0.12, gy + 0.16, 0.1, '#ff5a1a', { glow: -2 });
          for (let i = 0; i < 9; i++) O.add('food', box(0.06, 0.05, 0.6), -w * 0.12 - w * 0.25 + i * (w * 0.06), gy + 0.24, 0.1, r.pick(['#8a3a1c', '#7a3418', '#3f7a2a', '#a8582a']));
          smoke.push({ x: sx + (side > 0 ? 1 : -1) * w * 0.12, y: y0 + gy + 0.4, z: sz, k: 'bbq' });
          lights.push({ x: sx, z: sz, r: 3, c: '#ff7a2a', k: 'sign', i: 0.6 });
          break;
        }
        case 'noodle':
        case 'mohinga':
          for (let i = 0; i < 2; i++) {
            O.add('metal', cyl(0.35, 0.3, 0.55, 14), -w / 4 + i * 0.85, gy, 0.1, '#b9bcbf');
            smoke.push({ x: sx - w / 4 + i * 0.85, y: y0 + gy + 0.6, z: sz, k: 'steam' });
          }
          for (let i = 0; i < 6; i++) O.add('plastic', cyl(0.16, 0.11, 0.12, 10), w / 6 + (i % 3) * 0.36, gy, -0.3 + Math.floor(i / 3) * 0.36, '#e9e3d6');
          break;
        case 'tea':
          for (let i = 0; i < 3; i++) O.add('metal', lathe([[0, 0], [0.2, 0], [0.24, 0.2], [0.18, 0.42], [0.06, 0.5], [0, 0.5]], 12), -w / 3 + i * 0.6, gy, 0.15, '#c9ccd0');
          for (let i = 0; i < 10; i++) O.add('plastic', cyl(0.07, 0.06, 0.12, 8), (i % 5) * 0.22, gy, -0.35 + Math.floor(i / 5) * 0.2, '#f4f1ea');
          smoke.push({ x: sx, y: y0 + gy + 0.6, z: sz, k: 'steam' });
          break;
        case 'fruit':
          for (let i = 0; i < 22; i++) O.add('food', new THREE.SphereGeometry(r.range(0.1, 0.18), 8, 6), r.range(-w / 2 + 0.3, w / 2 - 0.3), gy + 0.12, r.range(-0.5, 0.5), r.pick(['#f2c230', '#4a1830', '#d8262a', '#6aa83a', '#e8803a', '#f0e05a']));
          break;
        case 'mango':
          for (let i = 0; i < 14; i++) O.add('food', new THREE.SphereGeometry(0.14, 8, 6).scale(1.3, 0.8, 0.9), r.range(-w / 2 + 0.3, w / 2 - 0.3), gy + 0.1, r.range(-0.5, 0.5), '#f6b01e');
          O.add('food', box(1.0, 0.25, 0.6), w / 4, gy, -0.2, '#f2efe6');
          break;
        case 'roti':
          O.add('metal', cyl(0.5, 0.5, 0.06, 20), 0, gy, 0.1, '#2a2a2a');
          O.add('food', box(0.4, 0.02, 0.4), 0, gy + 0.07, 0.1, '#e4b45a');
          smoke.push({ x: sx, y: y0 + gy + 0.3, z: sz, k: 'steam' });
          break;
        case 'juice':
          for (let i = 0; i < 8; i++) O.add('plastic', cyl(0.08, 0.07, 0.3, 8), -w / 3 + i * 0.3, gy, 0.2, r.pick(['#c9d64a', '#7ab24a', '#f2a03a', '#e84a5a']));
          O.add('metal', box(0.6, 0.9, 0.5), w / 3, gy, -0.1, '#c9ccd0'); // the cane press
          break;
        default:
          for (let i = 0; i < 10; i++) O.add('food', box(0.4, 0.06, 0.3), r.range(-w / 2 + 0.4, w / 2 - 0.4), gy, r.range(-0.4, 0.4), '#d8a048');
      }
      // a little stall sign and a string of coloured bulbs along the canopy edge
      const F = FOODS[food];
      const style = { bg: r.pick(['#7a1f1a', '#1f5a3a', '#e0a428', '#2a5f7a', '#5d1f6a', '#123a2a']), border: '#f6e2a0' };
      const rect = atlas.add([[F.n[2], '#fff6d8', 700, 1.2], [F.n[1].toUpperCase() + ' · ' + F.n[0], '#fff6d8', 600, 0.8]], style);
      signBoard(O, 0, 2.2, 0.75, Math.min(w - 0.4, 2.6), 0.5, rect);
      const bulbCols = ['#ffd27a', '#ff9a4a', '#9fe3ff', '#ff9ac8', '#fff2c4'];
      for (let i = 0; i <= 8; i++) {
        const bx = -w / 2 + (i * w) / 8;
        O.add('bulb', new THREE.SphereGeometry(0.06, 6, 5), bx, 2.1 - Math.sin((i / 8) * Math.PI) * 0.18, 0.75, bulbCols[(i + stalls.length) % 5], { glow: -2 });
      }
      // stools in front
      for (let i = 0; i < 2; i++) O.add('plastic', cyl(0.18, 0.2, 0.45, 8), -w / 4 + i * (w / 2), 0, 1.6, r.pick(['#d8302a', '#2a6ad8', '#2a9a5a']));
      occupyRot(sx, sz, w, 1.4, yaw);
      stalls.push({ x: sx, z: sz, y: y0, yaw, w, food, vendor: { x: sx - Math.sin(yaw) * 1.25, z: sz - Math.cos(yaw) * 1.25, yaw }, seat: { x: sx + Math.sin(yaw) * 1.6, z: sz + Math.cos(yaw) * 1.6 } });
      lights.push({ x: sx, z: sz + (side > 0 ? -1.2 : 1.2), r: 4, c: bulbCols[stalls.length % 5], k: 'sign', i: 0.5 });
      x += w + r.range(0.4, 1.0);
    }
  }
  // strings of lights across the street between the restaurant rows
  for (let x = MARKET.x0 + 4; x < MARKET.x1; x += 7) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, z = zc - 8 + t * 16;
      pts.push(new THREE.Vector3(x, y0 + 6.2 - Math.sin(t * Math.PI) * 0.9, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    Bo.add('wire', new THREE.TubeGeometry(curve, 12, 0.025, 3), new THREE.Matrix4(), '#202020');
    for (let i = 1; i < 12; i++) {
      const p = curve.getPoint(i / 12);
      Bo.add('bulb', new THREE.SphereGeometry(0.11, 6, 5), T(p.x, p.y - 0.12, p.z), ['#ffd27a', '#ff9a4a', '#9fe3ff', '#ff9ac8'][i % 4], { glow: -2 });
    }
  }
  // the entrance arches at both ends
  for (const ex of [MARKET.x0 + 1, MARKET.x1 - 1]) {
    const P = new Place(B, T(ex, y0, zc, Math.PI / 2));
    for (const s of [-1, 1]) P.add('red', chamferBox(0.5, 5.2, 0.5, 0.08), s * 4.2, 0, 0, '#a8261e');
    P.add('red', chamferBox(9.4, 0.5, 0.6, 0.08), 0, 5.2, 0, '#8e1f19');
    const rect = atlas.add([['ညဈေး · NIGHT MARKET', '#ffe9a8', 800, 1.1], ['夜市 · ตลาดกลางคืน', '#ffe9a8', 700, 0.9]], { bg: '#7a1f1a', border: '#f0c86a' });
    signBoard(P, 0, 4.1, 0.31, 7.5, 1.0, rect);
    signBoard(new Place(B, T(ex, y0, zc, -Math.PI / 2)), 0, 4.1, 0.31, 7.5, 1.0, rect);
  }
  atlas.texture().needsUpdate = true;
  const mats = {
    metal: kit.metal,
    wood: kit.wood,
    red: kit.paintMetal,
    paintMetal: kit.paintMetal,
    sign: kit.sign,
    cloth: kit.cloth,
    plastic: kit.plastic,
    bulb: kit.bulb,
    wire: kit.wire,
    food: std({ roughness: 0.55 }, { snow: false }),
    coal: kit.bulb,
  };
  const fixed = B.build(mats, scene);
  // the open parts live in one group that unfolds at dusk
  const open = new THREE.Group();
  open.name = 'market-open';
  scene.add(open);
  const openMeshes = Bo.build(mats, open);
  let k = 0, target = 0;
  return {
    stalls,
    smoke,
    lights,
    meshes: { ...fixed, ...openMeshes },
    group: open,
    get open() {
      return k;
    },
    setOpen(v) {
      target = v ? 1 : 0;
    },
    update(dt) {
      k += clamp(target - k, -dt * 0.35, dt * 0.35);
      // canopies rise from the posts, goods slide out: scale about the table height
      const s = Math.max(0.001, k);
      open.scale.set(1, s, 1);
      open.position.y = (1 - s) * 0.95;
      open.visible = k > 0.01;
    },
  };
}
