// Jade: the eleven kinds, the rough stones of the market, and a viewer of its own where a stone can
// be turned in the hand, lit with a torch through its window, cut in two and polished into a bangle,
// an egg or a pendant. What is found is kept in a collection and ticked off in a catalogue. There is
// no money and no price anywhere: every stone holds jade, the only question is which.
// The pebbles of the shingle are collected here too: the common ones go into the nature collection,
// the rare green ones into the jade collection.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './voxel.js';
import { tr, onLang } from './i18n.js';

// ---------------------------------------------------------------- the kinds
// c: body colour; tr: how much light passes (0..1); w: how often it turns up; fl: flecks or flowers
export const JADE = [
  { id: 'imperial', c: '#0f9a4a', c2: '#1fc060', tr: 0.82, w: 3, fl: 0, name: ['帝王绿', 'Imperial green', 'ဧကရာဇ်အစိမ်း'],
    tx: ['最浓、最匀、最透的一种绿，像被阳光照透的嫩叶，绿色均匀地铺满整块玉。', 'The deepest, most even and most translucent green, like a young leaf with the sun behind it, the colour spread evenly through the stone.', 'အစိမ်းရောင် အရင့်ဆုံး၊ အညီညာဆုံးနှင့် အကြည်ဆုံး ဖြစ်ပြီး နေရောင်ဖောက်ဝင်သော ရွက်နုကဲ့သို့ ဖြစ်သည်။'] },
  { id: 'bright', c: '#2fae4e', c2: '#5fd07a', tr: 0.62, w: 7, fl: 0.2, name: ['阳绿', 'Bright green', 'အစိမ်းတောက်'],
    tx: ['明亮鲜活的绿色，偏一点黄，像雨后的稻田。', 'A lively, sunny green leaning a little towards yellow, like paddy after rain.', 'အဝါဘက် အနည်းငယ်ယိမ်းသော တောက်ပသည့် အစိမ်းရောင်၊ မိုးပြီးနောက် စပါးခင်းကဲ့သို့။'] },
  { id: 'apple', c: '#6cc070', c2: '#a8e0a0', tr: 0.5, w: 12, fl: 0.25, name: ['苹果绿', 'Apple green', 'ပန်းသီးစိမ်း'],
    tx: ['柔和的浅绿，像青苹果的果皮，质地细腻。', 'A soft, pale green like the skin of a green apple, fine in texture.', 'ပန်းသီးစိမ်းအခွံကဲ့သို့ နူးညံ့သော အစိမ်းနုရောင်။'] },
  { id: 'oily', c: '#3d6a4e', c2: '#5a8a68', tr: 0.55, w: 14, fl: 0.1, name: ['油青', 'Oily green', 'ဆီစိမ်း'],
    tx: ['暗沉带灰蓝的绿，表面有一层油润的光泽，是最常见的翡翠之一。', 'A dark green with a grey-blue cast and an oily lustre: one of the most common jades.', 'မီးခိုးပြာရောင် သမ်းသော အစိမ်းရင့်ရောင်၊ ဆီကဲ့သို့ ပြောင်လက်မှု ရှိသည်။'] },
  { id: 'icy', c: '#d8efe6', c2: '#f4fffa', tr: 0.9, w: 8, fl: 0.3, name: ['冰种', 'Icy jade', 'ရေခဲကျောက်စိမ်း'],
    tx: ['几乎无色，清透如冰，里面常有一点点棉絮般的白雾。', 'Nearly colourless and clear as ice, often with a little cottony mist inside.', 'အရောင်မရှိသလောက် ရေခဲကဲ့သို့ ကြည်လင်ပြီး အထဲတွင် ဝါဂွမ်းကဲ့သို့ မြူအနည်းငယ် ရှိတတ်သည်။'] },
  { id: 'glass', c: '#eefaf4', c2: '#ffffff', tr: 0.97, w: 3, fl: 0, name: ['玻璃种', 'Glassy jade', 'ဖန်သားကျောက်စိမ်း'],
    tx: ['最透明的质地，像玻璃一样清亮，在灯下会泛出一层柔光。', 'The clearest of all, bright as glass, with a soft glow that floats on it under a lamp.', 'အကြည်ဆုံးအမျိုးအစား ဖြစ်ပြီး ဖန်ကဲ့သို့ ကြည်လင်ကာ မီးအောက်တွင် အလင်းဖျော့ဖျော့ ထွက်သည်။'] },
  { id: 'lavender', c: '#b59ad6', c2: '#d6c4ee', tr: 0.55, w: 8, fl: 0.2, name: ['紫罗兰', 'Lavender', 'ခရမ်းရောင်ကျောက်စိမ်း'],
    tx: ['淡淡的紫色，像清晨的山雾，有的偏粉，有的偏蓝。', 'A gentle violet like mountain mist at dawn, some leaning pink, some blue.', 'နံနက်တောင်မြူကဲ့သို့ ခရမ်းနုရောင်၊ အချို့ ပန်းရောင်သမ်း၍ အချို့ အပြာသမ်းသည်။'] },
  { id: 'yellow', c: '#d9a536', c2: '#f0c85a', tr: 0.4, w: 12, fl: 0.15, name: ['黄翡', 'Yellow jade', 'အဝါရောင်ကျောက်စိမ်း'],
    tx: ['蜂蜜一样的黄色，来自石头外层渗入的铁质，常长在皮下。', 'A honey yellow from iron that seeped in from the skin; it grows just beneath the rind.', 'ပျားရည်ကဲ့သို့ အဝါရောင်၊ အခွံမှ စိမ့်ဝင်သော သံဓာတ်ကြောင့် ဖြစ်သည်။'] },
  { id: 'red', c: '#b8452e', c2: '#d8683e', tr: 0.38, w: 12, fl: 0.15, name: ['红翡', 'Red jade', 'အနီရောင်ကျောက်စိမ်း'],
    tx: ['橙红到深红的颜色，同样是铁质染成的，暖得像炉火。', 'Orange-red to deep red, also coloured by iron, as warm as a hearth fire.', 'လိမ္မော်နီမှ အနီရင့်အထိ၊ သံဓာတ်ကြောင့် ဖြစ်ပြီး မီးဖိုကဲ့သို့ နွေးထွေးသည်။'] },
  { id: 'black', c: '#1d2a22', c2: '#2c4a36', tr: 0.25, w: 6, fl: 0, name: ['墨翠', 'Black jade', 'မင်နက်ကျောက်စိမ်း'],
    tx: ['平时看是黑色，用手电一照，透出浓浓的墨绿色。', 'It looks black, but shine a torch through it and a deep ink-green appears.', 'ပုံမှန်တွင် အနက်ရောင် ထင်ရသော်လည်း ဓာတ်မီးထိုးကြည့်လျှင် အစိမ်းရင့်ရောင် ပေါ်လာသည်။'] },
  { id: 'flower', c: '#e4f2ec', c2: '#2f9a6a', tr: 0.85, w: 12, fl: 1, name: ['飘花', 'Floating flower', 'ပန်းပွင့်ကျောက်စိမ်း'],
    tx: ['透明的底子里飘着一缕缕蓝绿色的花，像水里的水草。', 'Wisps of blue-green drift in a clear body, like weed in a stream.', 'ကြည်လင်သော ကိုယ်ထည်ထဲတွင် အပြာစိမ်းရောင် ပန်းကွက်များ ရေမှော်ကဲ့သို့ မျောနေသည်။'] },
];
const SKINS = [
  { id: 'sand', c: '#b89a68', name: ['黄沙皮', 'Yellow sand skin', 'သဲဝါအခွံ'] },
  { id: 'salt', c: '#d8d2c2', name: ['白盐沙皮', 'White salt skin', 'ဆားဖြူအခွံ'] },
  { id: 'crow', c: '#3a3630', name: ['黑乌沙皮', 'Black crow skin', 'အနက်အခွံ'] },
  { id: 'rust', c: '#9a5a36', name: ['红蜡皮', 'Red wax skin', 'ဖယောင်းနီအခွံ'] },
  { id: 'grey', c: '#8a8a80', name: ['水翻砂', 'River grey skin', 'မြစ်ကျောက်မီးခိုး'] },
];
const FORMS = [
  { id: 'bangle', name: ['手镯', 'Bangle', 'လက်ကောက်'] },
  { id: 'egg', name: ['蛋面', 'Cabochon', 'ဘဲဥပုံ'] },
  { id: 'pendant', name: ['平安扣', 'Peace disc', 'ဆွဲသီး'] },
  { id: 'bead', name: ['珠子', 'Bead', 'ပုတီး'] },
];
export const PEBBLE_NAMES = {
  white: ['白石英', 'White quartz', 'ကျောက်ဖြူ'], grey: ['灰色河石', 'Grey river stone', 'မီးခိုးရောင်ကျောက်'], buff: ['米黄砂岩', 'Buff sandstone', 'သဲကျောက်'],
  dark: ['黑色玄武石', 'Dark basalt', 'ကျောက်နက်'], rust: ['铁锈红石', 'Rust stone', 'သံချေးရောင်ကျောက်'], banded: ['条纹石', 'Banded stone', 'အစင်းကျောက်'], green: ['绿色河石', 'Green river stone', 'ကျောက်စိမ်းခဲ'],
};
const pickW = (list, q) => {
  let t = q * list.reduce((a, s) => a + s.w, 0);
  for (const s of list) if ((t -= s.w) < 0) return s;
  return list[0];
};

// ---------------------------------------------------------------- what has been found
const KEY = 'myitkyina-jade', KEY2 = 'myitkyina-stones';
const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) { /* private mode */ }
};
export class Collection {
  constructor() {
    this.jade = load(KEY, []);
    this.stones = load(KEY2, {});
  }
  add(item) {
    this.jade.push({ ...item, t: Date.now() });
    if (this.jade.length > 200) this.jade.shift();
    save(KEY, this.jade);
  }
  remove(i) {
    this.jade.splice(i, 1);
    save(KEY, this.jade);
  }
  stone(id) {
    this.stones[id] = (this.stones[id] || 0) + 1;
    save(KEY2, this.stones);
  }
  get found() {
    return new Set(this.jade.map((j) => j.k));
  }
}

// ---------------------------------------------------------------- geometry
function noise3(x, y, z, s) {
  const h = (a, b, c) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + s) * 43758.5453;
    return n - Math.floor(n);
  };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let k = 0; k < 8; k++) {
    const a = k & 1, b = (k >> 1) & 1, c = k >> 2;
    r += h(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return r;
}
const fbm3 = (x, y, z, s) => noise3(x, y, z, s) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1, s + 3) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3, s + 7) * 0.15;

/** a rough boulder: lumpy, a little flattened, its skin pitted; a window polished on one side */
function boulder(seed, skin, kind, win) {
  const ico = new THREE.IcosahedronGeometry(1, 30);
  ico.deleteAttribute('normal'), ico.deleteAttribute('uv');
  const g = mergeVertices(ico), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
  const sx = 1 + (seed % 7) * 0.05, sy = 0.72 + ((seed >> 3) % 5) * 0.05, sz = 0.85 + ((seed >> 5) % 5) * 0.04;
  const cs = new THREE.Color(skin.c), cj = new THREE.Color(kind.c), cd = new THREE.Color(skin.c).multiplyScalar(0.7), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const big = fbm3(v.x * 1.3 + 4, v.y * 1.3, v.z * 1.3, seed) - 0.5, fine = noise3(v.x * 14, v.y * 14, v.z * 14, seed + 1) - 0.5;
    const w = Math.max(0, v.dot(win) - 0.82) / 0.18; // inside the window
    const r = 1 + big * 0.42 + fine * 0.035 * (1 - w);
    p.setXYZ(i, v.x * r * sx, v.y * r * sy - (w > 0 ? w * 0.04 : 0), v.z * r * sz);
    const grit = noise3(v.x * 40, v.y * 40, v.z * 40, seed + 2) - 0.5;
    c.copy(cs).multiplyScalar(0.92 + grit * 0.25).lerp(cd, Math.max(0, fine * 2.6 + big * 0.8)).lerp(cj, Math.min(1, w * 2.6));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** the face of a cut: the outline where the plane meets the stone, the rind round its edge */
function capGeo(geo, n, skin, kind) {
  const p = geo.attributes.position, v = new THREE.Vector3(), bins = 96, R = new Float32Array(bins);
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(n.x) > 0.9) u.set(0, 1, 0);
  u.cross(n).normalize();
  const w = new THREE.Vector3().crossVectors(n, u);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (Math.abs(v.dot(n)) > 0.07) continue;
    const a = Math.atan2(v.dot(w), v.dot(u)), b = Math.floor(((a + Math.PI) / (Math.PI * 2)) * bins) % bins, r = Math.hypot(v.dot(u), v.dot(w));
    R[b] = Math.max(R[b], r);
  }
  for (let k = 0; k < 3; k++) for (let b = 0; b < bins; b++) if (!R[b]) R[b] = R[(b + 1) % bins] || R[(b + bins - 1) % bins];
  const pos = [0, 0, 0], uv = [0.5, 0.5], col = [], ind = [], cj = new THREE.Color(kind.c2), cs = new THREE.Color(skin.c);
  col.push(cj.r, cj.g, cj.b);
  for (let b = 0; b < bins; b++) {
    const a = (b / bins) * Math.PI * 2 - Math.PI, r = R[b] * 0.985;
    for (const [k, c] of [[0.9, new THREE.Color(kind.c)], [1, cs]]) {
      const q = u.clone().multiplyScalar(Math.cos(a) * r * k).addScaledVector(w, Math.sin(a) * r * k);
      pos.push(q.x, q.y, q.z), col.push(c.r, c.g, c.b), uv.push(0.5 + Math.cos(a) * r * k * 0.4, 0.5 + Math.sin(a) * r * k * 0.4);
    }
  }
  for (let b = 0; b < bins; b++) {
    const i0 = 1 + b * 2, i1 = 1 + ((b + 1) % bins) * 2;
    ind.push(0, i0, i1, i0, i0 + 1, i1 + 1, i0, i1 + 1, i1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}
/** a texture of cloudy cotton and, for some kinds, drifting flowers of colour */
function bodyTex(kind, seed) {
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const x = cv.getContext('2d'), r = rng(seed), c1 = new THREE.Color(kind.c), c2 = new THREE.Color(kind.c2);
  const img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S;
    const n = fbm3(u * 6, v * 6, seed * 0.01, seed), m = fbm3(u * 3 + 9, v * 9, 1, seed + 5);
    const k = Math.min(1, Math.max(0, (n - 0.35) * 2.2));
    const c = c1.clone().lerp(c2, k * 0.8);
    if (kind.fl > 0.5 && m > 0.6) c.lerp(new THREE.Color('#1f8a6a'), Math.min(1, (m - 0.6) * 5));
    const o = (j * S + i) * 4;
    img.data[o] = c.r * 255, img.data[o + 1] = c.g * 255, img.data[o + 2] = c.b * 255, img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  void r;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function jadeMat(kind, seed, polished) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: bodyTex(kind, seed), roughness: polished ? 0.06 : 0.32, metalness: 0,
    transmission: kind.tr * (polished ? 1 : 0.8), thickness: 1.4, ior: 1.66,
    attenuationColor: new THREE.Color(kind.c).lerp(new THREE.Color('#ffffff'), kind.tr > 0.85 ? 0.6 : 0.1), attenuationDistance: 0.25 + kind.tr * 1.6,
    clearcoat: polished ? 1 : 0.2, clearcoatRoughness: 0.06, sheen: 0.4, sheenColor: new THREE.Color(kind.c2), sheenRoughness: 0.5,
    emissive: new THREE.Color(kind.c), emissiveIntensity: 0, side: THREE.DoubleSide,
  });
  return m;
}
function formGeo(form) {
  if (form === 'bangle') {
    const g = new THREE.TorusGeometry(0.78, 0.17, 48, 160);
    g.scale(1, 1, 1.15);
    return g;
  }
  if (form === 'egg') {
    const g = new THREE.SphereGeometry(0.7, 96, 64);
    g.scale(1, 0.55, 0.78);
    return g;
  }
  if (form === 'pendant') {
    // a disc with a hole and rounded edges: a lathe of a rounded profile
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI;
      pts.push(new THREE.Vector2(0.62 + Math.sin(a) * 0.14 + 0.18 * Math.sin(a) ** 6, Math.cos(a) * 0.14));
    }
    const prof = [new THREE.Vector2(0.22, 0.1), ...pts.map((q) => new THREE.Vector2(0.22 + (q.x - 0.62) + 0.4 * (q.x > 0.62 ? 1 : 0.5), q.y)), new THREE.Vector2(0.22, -0.1)];
    const g = new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(Math.max(0.2, q.x), q.y)), 128);
    g.rotateX(Math.PI / 2);
    return g;
  }
  return new THREE.SphereGeometry(0.42, 64, 48);
}

// ---------------------------------------------------------------- the viewer
export class JadeViewer {
  constructor(root, { coll, audio, onChange = () => {} }) {
    this.root = root;
    this.coll = coll;
    this.audio = audio;
    this.onChange = onChange;
    this.canvas = root.querySelector('canvas');
    this.open = false;
    this.seed = Date.now() % 100000;
    this.ready = false;
    onLang(() => this.open && this.say());
  }
  init() {
    if (this.ready) return;
    this.ready = true;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.localClippingEnabled = true;
    const s = (this.scene = new THREE.Scene());
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.7;
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
    this.cam.position.set(1.1, 1.9, 5.6);
    const c = (this.ctl = new OrbitControls(this.cam, this.canvas));
    c.enableDamping = true;
    c.minDistance = 2.4;
    c.maxDistance = 9;
    c.target.set(0, -0.2, 0);
    c.enablePan = false;
    c.autoRotateSpeed = 1.4;
    // a lightbox behind, as the jade traders use, and a teak stand
    const box = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ color: '#cfe9dc' }));
    box.position.set(0, -0.6, -3.4);
    this.box = box;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.62, 0.2, 64), new THREE.MeshStandardMaterial({ color: '#4a2a18', roughness: 0.5 }));
    stand.position.y = -0.98;
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.02, 64), new THREE.MeshStandardMaterial({ color: '#6e1820', roughness: 0.95 }));
    cloth.position.y = -0.88;
    s.add(box, stand, cloth);
    this.key = new THREE.DirectionalLight('#fff4e0', 2.2);
    this.fill = new THREE.HemisphereLight('#e8f4ff', '#3a2a20', 0.6);
    this.torch = new THREE.SpotLight('#fff8e0', 0, 8, 0.22, 0.5);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.2, 48, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float a = 0.16 * edge * smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.92, vUv.y); gl_FragColor = vec4(1.0, 0.95, 0.8, a); }',
    }));
    this.beam.visible = false;
    s.add(this.key, this.fill, this.torch, this.torch.target, this.beam);
    this.group = new THREE.Group();
    s.add(this.group);
    this.setLight(0.35);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.canvas);
    this.resize();
    // pointer: a click on the stone with the torch on moves the beam there
    this.canvas.addEventListener('pointerdown', (e) => {
      this.downAt = [e.clientX, e.clientY];
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.downAt || Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 5 || !this.torchOn) return;
      const b = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.cam);
      const hit = ray.intersectObjects(this.group.children, true)[0];
      if (hit) this.aim(hit.point, hit.face?.normal ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : hit.point.clone().normalize());
    });
  }
  resize() {
    if (!this.renderer) return;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  /** the angle of the key light, 0..1 round the stone */
  setLight(t) {
    this.lightT = t;
    const a = t * Math.PI * 2;
    this.key.position.set(Math.cos(a) * 4, 3.2, Math.sin(a) * 4);
    const warm = new THREE.Color('#ffd9a0'), cool = new THREE.Color('#e0f0ff');
    this.key.color.copy(cool).lerp(warm, 0.5 + 0.5 * Math.sin(a));
    this.box.material.color.set('#cfe9dc').multiplyScalar(0.5 + 0.5 * (0.5 + 0.5 * Math.cos(a)));
  }
  clear() {
    for (const o of [...this.group.children]) {
      this.group.remove(o);
      o.traverse((q) => {
        q.geometry?.dispose();
        if (q.material) for (const m of [].concat(q.material)) m.map?.dispose(), m.dispose();
      });
    }
  }
  /** a new rough stone, as from a stall in the market (or a given one, kept in the collection) */
  rough(o = {}) {
    this.init();
    this.clear();
    const r = rng((this.seed = o.seed ?? (this.seed * 1103 + 12345) % 999983));
    this.kind = o.k ? JADE.find((j) => j.id === o.k) : pickW(JADE, r());
    this.skin = o.s ? SKINS.find((j) => j.id === o.s) : SKINS[Math.floor(r() * SKINS.length)];
    this.win = new THREE.Vector3(r() - 0.5, 0.5 + r() * 0.5, r() - 0.5).normalize();
    this.stage = 'rough';
    this.form = null;
    const g = boulder(this.seed, this.skin, this.kind, this.win);
    this.geo = g;
    const skin = this.skinMaterial();
    this.skinMats = [skin];
    const m = new THREE.Mesh(g, skin);
    this.group.add(m);
    this.group.rotation.set(0, 0, 0);
    this.torchOn = false;
    this.setTorch(false);
    this.say();
    this.onChange();
  }
  /** the rind: rough and dull, but the polished window glows when the torch shines into it */
  skinMaterial() {
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, emissive: new THREE.Color(this.kind.c), emissiveIntensity: 0 });
    const glow = { value: 0 };
    skin.userData.glow = glow;
    skin.onBeforeCompile = (sh) => {
      sh.uniforms.uWin = { value: this.win };
      sh.uniforms.uGlow = glow;
      sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = normalize(position);');
      sh.fragmentShader = 'uniform vec3 uWin; uniform float uGlow; varying vec3 vObj;\n' + sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float wk = smoothstep(0.8, 0.9, dot(vObj, uWin)); roughnessFactor = mix(roughnessFactor, 0.12, wk);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = emissive * uGlow * (0.15 + wk * 1.6);');
    };
    return skin;
  }
  setTorch(on) {
    this.torchOn = on;
    this.torch.intensity = on ? 40 : 0;
    this.beam.visible = on;
    if (on) this.aim(this.win.clone().multiplyScalar(0.95), this.win);
    this.glow();
  }
  aim(p, n) {
    const from = p.clone().addScaledVector(n, 1.4);
    this.torch.position.copy(from);
    this.torch.target.position.copy(p);
    this.beam.position.copy(p).addScaledVector(n, 1.1 + 0.05);
    this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), n.clone().negate());
    this.aimN = n.clone();
    this.glow();
  }
  /** light passing through: stronger where the torch meets the window and the cut faces */
  glow() {
    const on = this.torchOn ? 1 : 0, k = this.kind;
    for (const m of this.skinMats || []) m.userData.glow.value = on * (this.aimN ? Math.max(0.2, this.aimN.dot(this.win)) : 1) * (0.4 + k.tr);
    for (const m of this.jadeMats || []) m.emissiveIntensity = on * (0.08 + k.tr * 0.25) * (k.id === 'black' ? 3 : 1);
    if (this.kind?.id === 'black') for (const m of this.jadeMats || []) m.emissive.set(on ? '#1c6a3a' : '#000000');
  }
  cut() {
    if (this.stage !== 'rough') return;
    this.stage = 'cut';
    const g = this.geo, n = new THREE.Vector3().crossVectors(this.win, new THREE.Vector3(0, 0, 1)).normalize();
    if (n.lengthSq() < 0.1) n.set(1, 0, 0);
    this.cutN = n;
    // keep the boulder's shape: take the old meshes off without freeing it
    for (const o of [...this.group.children]) this.group.remove(o);
    for (const m of this.skinMats) m.dispose();
    this.jadeMats = [];
    this.halves = [];
    this.skinMats = [];
    for (const s of [1, -1]) {
      // each half keeps the side its normal points to; the plane moves with the half as it opens
      const h = new THREE.Group(), base = new THREE.Plane(n.clone().multiplyScalar(s), 0), plane = base.clone();
      const skin = this.skinMaterial();
      this.skinMats.push(skin);
      skin.clippingPlanes = [plane];
      skin.side = THREE.DoubleSide;
      const outer = new THREE.Mesh(g, skin);
      const jm = jadeMat(this.kind, this.seed, false);
      this.jadeMats.push(jm);
      const cap = new THREE.Mesh(capGeo(g, n, this.skin, this.kind), jm);
      jm.vertexColors = true;
      h.add(outer, cap);
      this.group.add(h);
      this.halves.push({ h, s, skin, base, plane });
    }
    this.cutT = 0;
    this.audio?.hiss?.(3200, 0.9, 0.06, 'bandpass', 0, 'nature', 0, 1.5);
    this.glow();
    this.say();
    this.onChange();
  }
  polish(form) {
    if (this.stage === 'rough') this.cut();
    this.stage = 'polish';
    // each press of polish turns the stone into the next form
    this.formI = ((this.formI ?? this.seed % FORMS.length) + 1) % FORMS.length;
    this.form = form || FORMS[this.formI].id;
    this.clear();
    const jm = jadeMat(this.kind, this.seed, true);
    this.jadeMats = [jm];
    const m = new THREE.Mesh(formGeo(this.form), jm);
    this.group.add(m);
    this.group.rotation.set(0.35, 0, 0);
    this.polT = 0;
    this.audio?.chime?.(1);
    this.glow();
    this.say();
    this.onChange();
  }
  keep() {
    this.coll.add({ k: this.kind.id, s: this.skin.id, f: this.form || this.stage, seed: this.seed });
    this.audio?.chime?.(1.25);
    this.onChange();
  }
  /** the label under the viewer: what this stone is and what has happened to it */
  say() {
    const el = this.root.querySelector('.jname'), tx = this.root.querySelector('.jtext');
    if (!el || !this.kind) return;
    if (this.stage === 'rough') {
      el.textContent = tr(this.skin.name);
      tx.textContent = tr(['皮壳下是什么还看不见。打开手电，照进那块磨开的“窗口”看看。', 'What lies under the rind cannot be seen yet. Switch on the torch and shine it into the polished window.', 'အခွံအောက်တွင် ဘာရှိသည်ကို မမြင်ရသေးပါ။ ဓာတ်မီးဖွင့်၍ ပွတ်ထားသော ပြတင်းထဲသို့ ထိုးကြည့်ပါ။']);
    } else {
      el.textContent = tr(this.kind.name) + (this.form ? ' · ' + tr(FORMS.find((f) => f.id === this.form).name) : '');
      tx.textContent = tr(this.kind.tx);
    }
  }
  show(on) {
    this.open = on;
    this.root.hidden = !on;
    if (on) {
      this.init();
      this.resize();
      if (!this.kind) this.rough();
      this.last = performance.now();
      const loop = (now) => {
        if (!this.open) return;
        this.frame(Math.min(0.1, (now - this.last) / 1000));
        this.last = now;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }
  frame(dt) {
    if (this.halves && this.stage === 'cut') {
      this.cutT = Math.min(1, this.cutT + dt * 1.2);
      const e = 1 - (1 - this.cutT) ** 3;
      // the halves part and open like a book, so both faces turn towards us
      const axis = new THREE.Vector3().crossVectors(this.cutN, new THREE.Vector3(0, 1, 0));
      if (axis.lengthSq() < 0.01) axis.set(1, 0, 0);
      axis.normalize();
      for (const { h, s, base, plane } of this.halves) {
        h.position.copy(this.cutN).multiplyScalar(s * e * 0.5);
        h.quaternion.setFromAxisAngle(axis, s * e * 0.5);
        h.updateMatrixWorld(true);
        plane.copy(base).applyMatrix4(h.matrixWorld);
      }
    }
    if (this.stage === 'polish') {
      this.polT = Math.min(1, this.polT + dt * 1.5);
      this.group.scale.setScalar(0.6 + 0.4 * (1 - (1 - this.polT) ** 3));
    } else this.group.scale.setScalar(1);
    this.ctl.update();
    this.renderer.render(this.scene, this.cam);
  }
}

// ---------------------------------------------------------------- the lists
/** fill the collection and catalogue panels */
export function fillLists(root, coll, viewer) {
  const list = root.querySelector('.jlist'), cat = root.querySelector('.jcat'), nat = root.querySelector('.jnat');
  if (list) {
    list.textContent = '';
    if (!coll.jade.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = tr(['还没有收藏。找一块原石，切开、抛光，然后收藏它。', 'Nothing kept yet. Find a rough stone, cut it, polish it, then keep it.', 'စုဆောင်းထားခြင်း မရှိသေးပါ။ ကျောက်ကြမ်းရှာ၍ ဖြတ်ပြီး ပွတ်ကာ သိမ်းပါ။']);
      list.append(p);
    }
    coll.jade.slice().reverse().forEach((j, n) => {
      const k = JADE.find((q) => q.id === j.k) || JADE[0], b = document.createElement('button');
      b.className = 'jitem';
      b.style.setProperty('--jc', k.c);
      b.style.setProperty('--jc2', k.c2);
      const f = FORMS.find((q) => q.id === j.f);
      b.innerHTML = `<i></i><span></span>`;
      b.querySelector('span').textContent = tr(k.name) + (f ? ' · ' + tr(f.name) : '');
      b.onclick = () => {
        viewer.rough({ k: j.k, s: j.s, seed: j.seed });
        if (j.f !== 'rough') j.f === 'cut' ? viewer.cut() : viewer.polish(j.f);
      };
      void n;
      list.append(b);
    });
  }
  if (cat) {
    cat.textContent = '';
    const found = coll.found;
    for (const k of JADE) {
      const b = document.createElement('div'), got = found.has(k.id);
      b.className = 'jcard' + (got ? '' : ' locked');
      b.style.setProperty('--jc', k.c);
      b.style.setProperty('--jc2', k.c2);
      b.innerHTML = '<i></i><b></b><small></small>';
      b.querySelector('b').textContent = got ? tr(k.name) : '?';
      b.querySelector('small').textContent = got ? tr(k.tx) : tr(['尚未发现', 'Not found yet', 'မတွေ့ရသေးပါ']);
      cat.append(b);
    }
  }
  if (nat) {
    nat.textContent = '';
    for (const id in PEBBLE_NAMES) {
      const d = document.createElement('div'), n = coll.stones[id] || 0;
      d.className = 'jcard' + (n ? '' : ' locked');
      d.style.setProperty('--jc', { white: '#ece8de', grey: '#a8a49a', buff: '#d9c9a2', dark: '#55524c', rust: '#b07a54', banded: '#c9bfae', green: '#6aa883' }[id]);
      d.style.setProperty('--jc2', '#ffffff');
      d.innerHTML = '<i></i><b></b><small></small>';
      d.querySelector('b').textContent = tr(PEBBLE_NAMES[id]);
      d.querySelector('small').textContent = '× ' + n;
      nat.append(d);
    }
  }
}
export { FORMS, SKINS };
