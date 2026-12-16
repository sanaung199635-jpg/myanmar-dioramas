// Mini Myanmar — the country map. Builds the land from real geographic data, places the
// thirteen cities at their coordinates, runs weather, day and night, traffic, the journey,
// and opens the finished city scenes in place.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Geo, project, distanceKm } from './geo.js';
import { U } from './shared.js';
import { buildLand } from './terrain.js';
import { buildBackdrop, newState, stateAt, sunDir } from './sky.js';
import { buildCities } from './cities.js';
import { Labels } from './labels.js';
import { Weather, TYPES } from './weather.js';
import { buildTraffic } from './traffic.js';
import { buildForest } from './forest.js';
import { CityView } from './cityview.js';
import { JOURNEY, JOURNEY_SECONDS } from './tour.js';
import { Sound } from './audio.js';
import { t, pick, lang, setLang, onLang, LANGS, num } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches;
const store = (k, v) => (v === undefined ? JSON.parse(localStorage.getItem('mm-map-' + k) || 'null') : localStorage.setItem('mm-map-' + k, JSON.stringify(v)));

// ------------------------------------------------------------------ renderer and scene
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 1, 16000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.screenSpacePanning = false;
controls.minDistance = 6;
controls.maxDistance = 4600;
controls.maxPolarAngle = Math.PI * 0.49;
controls.zoomSpeed = 1.1;
controls.autoRotateSpeed = 0.35;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
const pipe = new Pipeline(renderer, scene, camera);
let quality = store('quality') || (touch && Math.min(innerWidth, innerHeight) < 900 ? 'low' : 'high');
pipe.setQuality(QUALITY[quality]);

const back = buildBackdrop();
scene.add(back.mesh);
const sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#cfe4ff', '#6f735e', 1);
scene.add(hemi);
const SHADOW = { low: 2048, mid: 3072, high: 4096, ultra: 6144 };

// ------------------------------------------------------------------ state
const S = {
  hour: params.has('hour') ? +params.get('hour') : 8.5,
  speed: 0.1, // game hours per second (1 h / 10 s)
  playing: true,
  realtime: false,
  admin: 0,
  adminOn: false,
  hover: null,
  hoverRegion: 0,
  selected: null,
  level: 1,
  measure: null,
  follow: null,
  wallpaper: false,
  mini: store('mini') ?? true,
  explored: new Set(store('explored') || []),
  favs: store('favs') || [],
  layers: Object.assign({ labels: true, borders: false, mountains: true, rivers: true, roads: true, rails: true, planes: true, ships: true, clouds: true, landmarks: true }, store('layers') || {}),
};
const st = newState();
let geo, land, cities, weather, traffic, labels, cityView, sound, forest;
let flight = null, tour = null, inCity = false, returnView = null;

// ------------------------------------------------------------------ camera helpers
const sph = new THREE.Spherical();
const tmpV = new THREE.Vector3();
function viewState() {
  sph.setFromVector3(tmpV.copy(camera.position).sub(controls.target));
  return { target: controls.target.clone(), r: sph.radius, phi: sph.phi, theta: sph.theta };
}
function applyView(v) {
  sph.set(v.r, v.phi, v.theta);
  camera.position.copy(controls.target.copy(v.target)).add(tmpV.setFromSpherical(sph));
  camera.lookAt(controls.target);
}
/** a shot: { at: city id | [lon, lat] | Vector3, dist, el (deg), az (deg) } */
function shotView(s) {
  let target;
  if (typeof s.at === 'string') {
    const c = cities.byId(s.at) || cities.extras.find((e) => e.id === s.at);
    target = c.root.position.clone();
    target.y += 2;
  } else if (Array.isArray(s.at)) {
    target = project(s.at[0], s.at[1]);
    target.y = Math.max(0, geo.surfaceAt(target.x, target.z));
  } else target = s.at.clone();
  return { target, r: s.dist, phi: THREE.MathUtils.degToRad(90 - (s.el ?? 45)), theta: THREE.MathUtils.degToRad(s.az ?? 0) };
}
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function flyTo(v, dur = 2.4, done) {
  const a = viewState();
  // the shorter way round
  let dt = v.theta - a.theta;
  dt = Math.atan2(Math.sin(dt), Math.cos(dt));
  const span = a.target.distanceTo(v.target);
  const peak = Math.max(a.r, v.r, span * 0.85);
  flight = { a, b: { ...v, theta: a.theta + dt }, t: 0, dur, done, peak };
  controls.enabled = false;
}
function stepFlight(dt) {
  if (!flight) return;
  flight.t = Math.min(1, flight.t + dt / flight.dur);
  const k = ease(flight.t), { a, b } = flight;
  const target = a.target.clone().lerp(b.target, k);
  // rise in the middle of a long flight, so the camera arcs over the country
  const lift = Math.sin(Math.PI * k) * Math.max(0, flight.peak - THREE.MathUtils.lerp(a.r, b.r, k)) * 0.8;
  const r = Math.exp(THREE.MathUtils.lerp(Math.log(a.r), Math.log(b.r), k)) + lift;
  applyView({ target, r, phi: THREE.MathUtils.lerp(a.phi, b.phi, k), theta: THREE.MathUtils.lerp(a.theta, b.theta, k) });
  if (flight.t >= 1) {
    const f = flight;
    flight = null;
    controls.enabled = !tour;
    f.done?.();
  }
}
const HOME = () => ({ ...shotView({ at: [innerWidth < innerHeight ? 96.85 : 96.55, 19.2], dist: innerWidth < innerHeight ? Math.min(4500, 2600 * Math.max(1, 0.78 / (innerWidth / innerHeight))) : 2600, el: 54, az: 0 }) });

// ------------------------------------------------------------------ ground picking (ray march over the height data)
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function groundHit(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let prev = 0;
  const far = camera.position.distanceTo(controls.target) * 3 + 400;
  for (let s = 1; s < far; s += Math.max(0.5, s * 0.012)) {
    const px = o.x + d.x * s, pz = o.z + d.z * s, py = o.y + d.y * s;
    if (!geo.onSlab(px, pz)) {
      prev = s;
      continue;
    }
    if (py <= Math.max(0, geo.heightAt(px, pz))) {
      let lo = prev, hi = s;
      for (let i = 0; i < 10; i++) {
        const m = (lo + hi) / 2;
        const mx = o.x + d.x * m, mz = o.z + d.z * m;
        if (o.y + d.y * m <= Math.max(0, geo.heightAt(mx, mz))) hi = m;
        else lo = m;
      }
      return new THREE.Vector3(o.x + d.x * hi, o.y + d.y * hi, o.z + d.z * hi);
    }
    prev = s;
  }
  return null;
}
function pickCity(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(cities.picks, false);
  return hits.length ? hits[0].object.userData.city : null;
}
function pickPlane(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  ray.params.Mesh = {};
  const ms = traffic.planes.map((p) => p.mesh).filter((m) => m.visible);
  for (const m of ms) {
    const sp = new THREE.Sphere(m.position, 4 * m.scale.x);
    if (ray.ray.intersectsSphere(sp)) return traffic.planes.find((p) => p.mesh === m);
  }
  return null;
}

// ------------------------------------------------------------------ UI
const ICON = {
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  admin: 'M4 5h7v6H4zM13 5h7v9h-7zM4 13h7v6H4zM13 16h7v3h-7z',
  city: 'M4 20V9l5-3v14M9 20V4l6 3v13M15 20v-9l5 2v7M3 20h18',
  landmark: 'M12 3l1.5 3.5L12 8l-1.5-1.5zM8 20l2-12h4l2 12M6 20h12M10 13h4',
  nature: 'M12 21V11M12 11c-4 0-6-3-6-6 3 0 6 2 6 6zM12 14c4 0 6-3 6-6-3 0-6 2-6 6z',
  transport: 'M5 16V7a3 3 0 013-3h8a3 3 0 013 3v9M5 12h14M8 19l-2 2M16 19l2 2M8 16h.01M16 16h.01',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM6 15V9a3 3 0 013-3h3M18 9v6a3 3 0 01-3 3h-3',
  fav: 'M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z',
  weather: 'M7 18h10a4 4 0 000-8 6 6 0 00-11.5 2A3 3 0 007 18z',
  orbit: 'M12 5c5 0 9 3 9 7s-4 7-9 7-9-3-9-7M3 12l-2-2M3 12l2-2',
  tour: 'M12 2a10 10 0 100 20 10 10 0 000-20zM15.5 8.5l-2 5-5 2 2-5z',
  music: 'M9 18V6l11-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  shot: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
  hide: 'M3 3l18 18M10.6 6.1A9.7 9.7 0 0112 6c5 0 9 6 9 6a17 17 0 01-3.2 3.8M6.2 7.6C4 9.3 3 12 3 12s4 6 9 6a8 8 0 004-1.1',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  north: 'M12 3l5 16-5-4-5 4z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  d23: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
  sat: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2v4M12 18v4M2 12h4M18 12h4',
  home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  measure: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  wall: 'M3 5h18v12H3zM8 21h8M12 17v4',
  snow: 'M12 2v20M4.9 6.5l14.2 11M4.9 17.5l14.2-11M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5',
  rain: 'M7 14h10a4 4 0 000-8 6 6 0 00-11.5 2A3 3 0 007 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3',
};
const svg = (k) => `<svg class="i" viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg>`;

function buildUI() {
  const ui = $('#ui');
  ui.innerHTML = `
  <div class="brand glass"><svg class="mark" viewBox="0 0 40 40"><path d="M20 3l3 7-3 3-3-3zM14 37l3-21h6l3 21M10 37h20M16 26h8" fill="none" stroke="#d6b778" stroke-width="1.6"/><circle cx="20" cy="20" r="18" fill="none" stroke="#43b99b" stroke-opacity=".5"/></svg>
    <div><div class="t1">MINI MYANMAR</div><div class="t2">မြန်မာနိုင်ငံ</div><div class="t3">微缩缅甸</div></div></div>
  <div class="search glass"><input id="q" autocomplete="off" /><div class="results" id="results"></div></div>
  <div class="rail glass">
    ${['map', 'admin', 'cities', 'landmarks', 'nature', 'transport', 'routes', 'favs'].map((k, i) => `<button data-panel="${k}">${svg(['map', 'admin', 'city', 'landmark', 'nature', 'transport', 'route', 'fav'][i])}<span data-t="${k}"></span></button>`).join('')}
  </div>
  <div class="tr glass">
    <span class="clock" id="clock">08:30</span>
    <span class="wx" id="wx"></span>
    <button class="chip" id="langBtn"></button>
    <select class="chip" id="qual">${['low', 'mid', 'high', 'ultra'].map((q) => `<option value="${q}" data-t="q_${q}"></option>`).join('')}</select>
    <button class="chip" id="fullBtn" data-tt="fullscreen">${svg('full')}</button>
  </div>
  <div class="side glass">
    <div class="compass" id="compass" data-tt="compass"><svg viewBox="0 0 44 44"><path d="M22 6l5 16h-10z" fill="#d6b778"/><path d="M22 38l5-16h-10z" fill="#5b7a86"/><text x="22" y="5.5" text-anchor="middle" font-size="5" fill="#f6f3e9">N</text></svg></div>
    <button id="zin" data-tt="zoomIn">${svg('plus')}</button>
    <button id="zout" data-tt="zoomOut">${svg('minus')}</button>
    <button id="northBtn" data-tt="north">${svg('north')}</button>
    <button id="d23" data-tt="d23">${svg('d23')}</button>
    <button id="satBtn" data-tt="satellite">${svg('sat')}</button>
    <button id="homeBtn" data-tt="home">${svg('home')}</button>
    <div class="level" id="level"></div>
  </div>
  <div class="dock">
    <div class="timebar glass">
      <button class="chip" id="playBtn">❚❚</button>
      <span class="now" id="now">08:30</span>
      <input type="range" id="hour" min="0" max="24" step="0.05" />
      <button class="chip" data-hour="6.3" data-t="sunrise"></button>
      <button class="chip" data-hour="17.7" data-t="sunset"></button>
      <button class="chip" data-hour="12" data-t="day"></button>
      <button class="chip" data-hour="21.5" data-t="night"></button>
      <select class="chip" id="speed"><option value="real" data-t="realtime"></option><option value="0.0167">1 h / 60 s</option><option value="0.1" selected>1 h / 10 s</option><option value="0.4">1 h / 2.5 s</option></select>
    </div>
    <div class="tools glass">
      <button data-pop="weather">${svg('weather')}<span data-t="weather"></span></button>
      <button id="snowBtn">${svg('snow')}<span data-t="snow"></span></button>
      <button id="rainBtn">${svg('rain')}<span data-t="rain"></span></button>
      <span class="sep"></span>
      <button id="orbitBtn">${svg('orbit')}<span data-t="orbit"></span></button>
      <button id="tourBtn" class="explore">${svg('tour')}<b>EXPLORE MYANMAR</b></button>
      <button id="measureBtn">${svg('measure')}<span data-t="measure"></span></button>
      <span class="sep"></span>
      <button id="musicBtn">${svg('music')}<span data-t="music"></span></button>
      <button data-pop="shot">${svg('shot')}<span data-t="shot"></span></button>
      <button id="wallBtn">${svg('wall')}<span data-t="wallpaper"></span></button>
      <button id="hideBtn">${svg('hide')}<span data-t="hide"></span></button>
    </div>
  </div>
  <div class="panel glass" id="panel"></div>
  <div class="card glass" id="card"></div>
  <div class="pop glass" id="pop-weather"></div>
  <div class="pop glass" id="pop-shot"><h4 data-t="shot"></h4><div class="chips"><button class="chip" data-shot="3840" data-t="shot4k"></button><button class="chip" data-shot="7680" data-t="shot8k"></button></div></div>
  <div class="hover glass" id="hover"></div>
  <button class="glass" id="unhide">◉ UI</button>`;
  document.body.insertAdjacentHTML('beforeend', `<div class="caption glass" id="caption"><div class="n" id="capN"></div><div class="c" id="capC"></div>
    <div class="ctl"><button class="chip" id="tPause"></button><button class="chip" id="tSkip" data-t="skip"></button><button class="chip" id="tStop" data-t="stopTour"></button></div><div class="bar"><i id="capBar"></i></div></div>
    <div class="toast glass" id="toast"></div>`);
}

function applyLang() {
  $$('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t)));
  $$('[data-tt]').forEach((e) => (e.title = t(e.dataset.tt)));
  $('#langBtn').textContent = { zh: '中文', en: 'EN', my: 'မြန်မာ' }[lang];
  $('#q').placeholder = t('search');
  labels?.refresh();
  if (openPanel) showPanel(openPanel, true);
  if (S.selected) showCard(S.selected);
  renderWeatherPop();
  document.title = `${t('title')} · Mini Myanmar · မြန်မာနိုင်ငံ`;
}

let toastT = 0;
function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), ms);
}

// ------------------------------------------------------------------ panels
let openPanel = null;
const regionName = (id) => {
  const r = geo.region(id);
  return r ? pick([r.zh, r.en, r.my]) : '';
};
const cityName = (c) => pick([c.zh, c.en, c.my]);
const thumb = (c) => c.thumb || '';
const ECO = [
  { at: [97.6, 26.8], d: 520, n: ['北部克钦：雪山与峡谷', 'Kachin: snow peaks and gorges', 'ကချင်'], tx: ['高山、雪峰、森林、峡谷与瀑布，迈立开江与恩梅开江在密松交汇。', 'High peaks, snow, forest and gorges; the Mali and N\'Mai meet at Myitsone.', 'တောင်မြင့်၊ နှင်းနှင့် သစ်တော။'] },
  { at: [93.6, 22.3], d: 520, n: ['西部钦邦：连绵高山', 'Chin: the western ranges', 'ချင်း'], tx: ['连绵的高山与原始森林，山地村庄，心形湖藏在靠近印度边境的高原上。', 'Endless ridges and old forest, hill villages, and the heart-shaped Rih Lake near India.', 'တောင်တန်းများနှင့် ရိဒ်ကန်။'] },
  { at: [97.3, 20.9], d: 560, n: ['东部掸邦：高原与湖', 'Shan: plateau and lakes', 'ရှမ်း'], tx: ['开阔的高原、茶园、梯田与松林，茵莱湖，东枝的热气球。', 'Open plateau, tea, terraces and pine, Inle Lake and Taunggyi\'s balloons.', 'ကုန်းပြင်မြင့်နှင့် အင်းလေးကန်။'] },
  { at: [95.4, 21.0], d: 600, n: ['中部干燥区', 'The central dry zone', 'အလယ်ပိုင်း ခြောက်သွေ့ဒေသ'], tx: ['曼德勒与马圭的干燥平原：红砖佛塔、农田、糖棕与古代遗迹。', 'Dry plains of Mandalay and Magway: brick temples, fields, toddy palms and ruins.', 'ပုဂံနှင့် မကွေး။'] },
  { at: [95.4, 16.6], d: 560, n: ['南部三角洲', 'The Ayeyarwady delta', 'မြစ်ဝကျွန်းပေါ်'], tx: ['三角洲、水稻田与纵横的河道，仰光的城市与港口。', 'Delta, rice paddies and channels; Yangon\'s city and port.', 'စပါးခင်းနှင့် မြစ်ချောင်းများ။'] },
  { at: [97.9, 16.9], d: 500, n: ['东南：石灰岩山峰', 'The south-east: karst hills', 'ကရင်နှင့် မွန်'], tx: ['孟邦与克伦邦的石灰岩山峰、河流、橡胶园与热带森林。', 'Limestone peaks, rivers, rubber estates and tropical forest of Mon and Kayin.', 'ထုံးကျောက်တောင်များ။'] },
  { at: [98.6, 12.6], d: 620, n: ['德林达依：群岛与红树林', 'Tanintharyi: islands and mangroves', 'တနင်္သာရီ'], tx: ['热带岛屿、红树林、珍珠养殖与渔船。', 'Tropical islands, mangroves, pearl farms and fishing boats.', 'ကျွန်းများနှင့် လမုတော။'] },
  { at: [93.6, 19.4], d: 560, n: ['西部若开：海岸', 'Rakhine: the Bay of Bengal coast', 'ရခိုင်ကမ်းရိုးတန်း'], tx: ['孟加拉湾的沙滩、海岸山脉与渔村。', 'Beaches on the Bay of Bengal, coastal ranges and fishing villages.', 'ကမ်းခြေများနှင့် ရွာများ။'] },
];

function layerToggles() {
  const L = [['labels', 'L_labels'], ['borders', 'L_borders'], ['mountains', 'L_mountains'], ['rivers', 'L_rivers'], ['roads', 'L_roads'], ['rails', 'L_rails'], ['planes', 'L_planes'], ['ships', 'L_ships'], ['clouds', 'L_clouds'], ['landmarks', 'L_landmarks']];
  return `<div class="toggles">${L.map(([k, w]) => `<label class="tog"><input type="checkbox" data-layer="${k}" ${S.layers[k] ? 'checked' : ''}/>${t(w)}</label>`).join('')}
    <label class="tog"><input type="checkbox" id="enNames" ${labels.showEn ? 'checked' : ''}/>${t('L_en')}</label></div>`;
}
function showPanel(name, keep = false) {
  const p = $('#panel');
  if (!keep && openPanel === name) return closePanel();
  openPanel = name;
  $$('.rail button').forEach((b) => b.classList.toggle('on', b.dataset.panel === name));
  const head = (k) => `<h3>${t(k)}<button class="x" data-close>×</button></h3>`;
  let h = '';
  if (name === 'map') {
    h = head('map') + `<p class="hint">${t('subtitle')}</p><h4>${t('layers')}</h4>${layerToggles()}
      <h4>${t('mini')} / ${t('geomode')}</h4><div class="chips"><button class="chip ${S.mini ? 'on' : ''}" data-mini="1">${t('mini')}</button><button class="chip ${!S.mini ? 'on' : ''}" data-mini="0">${t('geomode')}</button></div>
      <p class="hint" style="margin-top:12px">${t('dataNote')}</p>`;
  } else if (name === 'admin') {
    h = head('admin') + `<div class="list">${geo.regions.map((r) => `<button class="row" data-region="${r.id}"><span class="sw" style="background:${['', '#3f8f6e', '#c9a14a', '#b4664c', '#7f9a4a', '#5a8fb0', '#d0915c', '#6aa66a', '#d6b778', '#c77b6a', '#8aa27a', '#a98ac4', '#d6a15c', '#5fb3a0', '#4f9a8a', '#f0d27a'][r.id]}"></span><span class="tx"><b>${num(String(r.id).padStart(2, '0'))} · ${pick([r.zh, r.en, r.my])}</b><small>${r.en} · <span lang="my">${r.my}</span></small></span></button>`).join('')}</div>`;
  } else if (name === 'cities') {
    h = head('cities') + `<div class="list">${cities.cities.map((c) => `<button class="row" data-city="${c.id}"><img src="${thumb(c)}" alt="" loading="lazy" /><span class="tx"><b>${cityName(c)} ${S.explored.has(c.id) ? '✦' : ''}</b><small>${c.en} · ${regionName(c.region)}</small></span><span class="tag ${c.diorama ? '' : 'lite'}">${c.diorama ? '3D' : 'Lite'}</span></button>`).join('')}</div>`;
  } else if (name === 'landmarks') {
    const items = [];
    for (const c of cities.cities) for (const l of c.landmarks) items.push([c.id, l]);
    items.push(['myitsone', ['密松双江交汇', 'Myitsone confluence', 'မြစ်ဆုံ']]);
    for (const lk of geo.lakes) items.push([`lake:${lk.id}`, [lk.zh, lk.en, lk.my]]);
    h = head('landmarks') + `<div class="list">${items.map(([id, l]) => `<button class="row" data-goto="${id}"><span class="tx"><b>${pick(l)}</b><small>${l[1]}</small></span></button>`).join('')}</div>`;
  } else if (name === 'nature') {
    h = head('nature') + `<p class="hint">${t('ecoTitle')}</p><div class="list">${ECO.map((e, i) => `<button class="row" data-eco="${i}"><span class="tx"><b>${pick(e.n)}</b><small style="white-space:normal">${pick(e.tx)}</small></span></button>`).join('')}</div>`;
  } else if (name === 'transport') {
    const nm = (id) => cityName(cities.byId(id));
    h = head('transport') + `<div class="toggles">${['roads', 'rails', 'planes', 'ships'].map((k) => `<label class="tog"><input type="checkbox" data-layer="${k}" ${S.layers[k] ? 'checked' : ''}/>${t('L_' + k)}</label>`).join('')}</div>
      <h4>${t('L_roads')}</h4><div class="list">${traffic.info.roads.map(([a, b]) => `<button class="row" data-route="${a},${b}"><span class="tx"><b>${nm(a)} — ${nm(b)}</b></span></button>`).join('')}</div>
      <h4>${t('L_rails')}</h4><div class="list">${traffic.info.rails.map(([a, b]) => `<button class="row" data-route="${a},${b}"><span class="tx"><b>${nm(a)} — ${nm(b)}</b></span></button>`).join('')}</div>
      <h4>${t('airRoutes')}</h4><p class="hint">✈ ${traffic.planes.length} · ${lang === 'zh' ? '点击地图上的飞机切换到高空跟随视角。' : lang === 'my' ? 'လေယာဉ်ကို နှိပ်ပါ။' : 'Click a plane on the map to ride along.'}</p>
      <p class="hint">${t('trafficNote')}</p>`;
  } else if (name === 'routes') {
    const d = store('tourDur') || 180;
    h = head('routes') + `<h4>EXPLORE MYANMAR · ${t('tour')}</h4><div class="chips">${[[60, 'd60'], [180, 'd180'], [300, 'd300'], [0, 'dLoop']].map(([v, k]) => `<button class="chip ${d === v ? 'on' : ''}" data-dur="${v}">${t(k)}</button>`).join('')}</div>
      <div class="btns"><button class="btn" id="startTour">${t('start')}</button></div>
      <h4>${t('custom')}</h4><p class="hint">${t('customHint')}</p><div class="toggles">${cities.cities.map((c) => `<label class="tog"><input type="checkbox" data-pickc="${c.id}"/>${cityName(c)}</label>`).join('')}</div>
      <div class="btns"><button class="btn ghost" id="goCustom">${t('go')}</button></div>`;
  } else if (name === 'favs') {
    const n = S.explored.size;
    h = head('favs') + `<div class="progress"><b>${num(n)} / ${num(13)}</b> ${t('citiesWord')} ${t('explored')} · <span style="letter-spacing:.08em">${n} / 13 Cities Explored</span></div>
      <h4>${t('badges')}</h4><div class="badges">${cities.cities.map((c) => `<div class="badge ${S.explored.has(c.id) ? 'got' : ''}" title="${c.en}">${cityName(c)}</div>`).join('')}</div>
      <h4>${t('favs')}</h4>${S.favs.length ? `<div class="list">${S.favs.map((f, i) => `<button class="row" data-fav="${i}"><img src="${thumb(cities.byId(f.id))}" alt="" /><span class="tx"><b>${cityName(cities.byId(f.id))}</b><small>${t('w_' + f.weather)} · ${String(Math.floor(f.hour)).padStart(2, '0')}:${String(Math.round((f.hour % 1) * 60)).padStart(2, '0')}</small></span><span class="tag" data-unfav="${i}">×</span></button>`).join('')}</div>` : `<p class="hint">${t('favNone')}</p>`}`;
  }
  p.innerHTML = h;
  p.classList.add('on');
  if (innerWidth <= 860) $('#card').classList.remove('on'); // one sheet at a time on a phone
  if (name === 'admin') setAdmin(true);
}
function closePanel() {
  openPanel = null;
  $('#panel').classList.remove('on');
  $$('.rail button').forEach((b) => b.classList.remove('on'));
}

// ------------------------------------------------------------------ city card, selection, entering
function showCard(c) {
  const el = $('#card');
  const fav = S.favs.some((f) => f.id === c.id);
  el.innerHTML = `<img class="hero" src="${thumb(c)}" alt="" />
    <button class="fav" id="favBtn" title="${t('favAdd')}">${fav ? '★' : '☆'}</button><button class="x" id="cardX">×</button>
    <div class="bd"><div class="names"><b>${c.zh}</b><i>${c.en.toUpperCase()}</i><span>${c.my}</span></div>
    <dl class="meta"><dt>${t('region')}</dt><dd>${regionName(c.region)}</dd><dt>${t('coords')}</dt><dd>${c.lat.toFixed(4)}°N, ${c.lon.toFixed(4)}°E</dd></dl>
    <p>${pick(c.about)}</p>
    <h4 style="color:var(--gold);font-size:12px;margin:10px 0 2px">${t('mainLandmarks')}</h4><ul>${c.landmarks.map((l) => `<li>${pick(l)}</li>`).join('')}</ul>
    <h4 style="color:var(--gold);font-size:12px;margin:8px 0 2px">${t('features')}</h4><ul>${c.features.map((f) => `<li>${f}</li>`).join('')}</ul>
    ${c.diorama ? '' : `<div class="note">${t('noDiorama')}</div>`}
    <div class="btns"><button class="btn" id="enterBtn">${t('enter')}</button><button class="btn ghost" id="autoBtn">${t('autoTour')}</button><button class="btn ghost" id="backBtn">${t('back')}</button></div></div>`;
  el.classList.add('on');
  $('#cardX').onclick = () => deselect();
  $('#enterBtn').onclick = () => enterCity(c);
  $('#autoBtn').onclick = () => {
    flyTo(shotView({ at: c.id, dist: 95, el: 28, az: THREE.MathUtils.radToDeg(viewState().theta) }), 2, () => {
      controls.autoRotate = true;
      $('#orbitBtn').classList.add('on');
    });
  };
  $('#backBtn').onclick = () => goHome();
  $('#favBtn').onclick = () => toggleFav(c);
}
function selectCity(c, fly = true) {
  if (S.measure) return measurePick(c);
  if (S.selected) S.selected.selected = false;
  S.selected = c;
  c.selected = true;
  cityView.prefetch(c);
  $$('.lbl-city').forEach((e) => e.classList.toggle('hot', e.dataset.id === c.id));
  showCard(c);
  closePanel();
  if (fly) {
    if (S.level <= 2) returnView = viewState();
    flyTo(shotView({ at: c.id, dist: 190, el: 36, az: THREE.MathUtils.radToDeg(viewState().theta) * 0.3 }), 2.6, () => visit(c, false));
  }
}
function deselect() {
  if (S.selected) S.selected.selected = false;
  S.selected = null;
  $('#card').classList.remove('on');
  $$('.lbl-city').forEach((e) => e.classList.remove('hot'));
}
function goHome() {
  deselect();
  controls.autoRotate = false;
  $('#orbitBtn').classList.remove('on');
  S.follow = null;
  flyTo(returnView || HOME(), 2.6);
  returnView = null;
}
function visit(c, entered) {
  // a city counts as explored once you enter it (or come close, for the light models)
  if (!entered && c.diorama) return;
  if (S.explored.has(c.id)) return;
  S.explored.add(c.id);
  store('explored', [...S.explored]);
  $(`.lbl-city[data-id="${c.id}"]`)?.classList.add('explored');
  toast(`✦ ${cityName(c)} · ${num(S.explored.size)} / ${num(13)} ${t('explored')}`);
  if (openPanel === 'favs') showPanel('favs', true);
}
async function enterCity(c) {
  if (inCity) return;
  stopTour();
  controls.autoRotate = false;
  if (!c.diorama) {
    flyTo(shotView({ at: c.id, dist: 42, el: 24, az: THREE.MathUtils.radToDeg(viewState().theta) + 40 }), 2.2, () => {
      visit(c, true);
      toast(t('noDiorama'), 4200);
    });
    return;
  }
  if (!returnView) returnView = viewState();
  inCity = true;
  const veilText = `<div class="k">${t('loadingCity')}</div><b>${c.zh}</b><span>${c.my}</span><div class="k" style="margin-top:6px">${c.en.toUpperCase()}</div><div class="vbar"><i></i></div><div class="vmsg"></div>`;
  flyTo(shotView({ at: c.id, dist: 34, el: 30, az: THREE.MathUtils.radToDeg(viewState().theta) }), 2.3, async () => {
    cityView.veilOn(veilText);
    // the city page shares this thread: start it behind the veil so the fly-in stays smooth.
    // Its files are usually cached already (fetched on hover); otherwise show the download
    const pf = cityView.prefetch(c);
    const files = t('files');
    const tick = setInterval(() => cityView.progress((pf.st.done / pf.st.total) * 0.5, `${files} ${pf.st.done} / ${pf.st.total}`), 120);
    await Promise.all([pf.p, new Promise((r) => setTimeout(r, 650))]);
    clearInterval(tick);
    cityView.progress(0.5, t('building'));
    cityView.onStage = (k, note) => cityView.progress(k, note || t('building'));
    await cityView.preload(c);
    cityView.onStage = null;
    cityView.progress(1, t('ready'));
    if (!inCity) return;
    cityView.show(`<b>${cityName(c)}</b><span class="lv">${t('level')} 5 · ${t('lv5')}</span><button class="btn" id="exitCity">← ${t('back')}</button>`);
    $('#exitCity').onclick = () => exitCity();
    setTimeout(() => cityView.veilOff(), 350);
    S.level = 5;
    visit(c, true);
  });
}
function exitCity() {
  if (!inCity) return;
  cityView.veilOn(`<b>MINI MYANMAR</b><span>မြန်မာနိုင်ငံ</span><div class="spin"></div>`);
  setTimeout(() => {
    cityView.close();
    inCity = false;
    S.level = 3;
    setTimeout(() => cityView.veilOff(), 200);
    flyTo(returnView || HOME(), 2.6);
    returnView = null;
  }, 500);
}

// ------------------------------------------------------------------ favourites, measuring, admin, modes
function toggleFav(c) {
  const i = S.favs.findIndex((f) => f.id === c.id);
  if (i >= 0) S.favs.splice(i, 1);
  else {
    const v = viewState();
    S.favs.push({ id: c.id, view: { t: v.target.toArray(), r: v.r, phi: v.phi, theta: v.theta }, weather: weather.at(c.pos.x, c.pos.z).type, hour: S.hour });
    toast(`★ ${cityName(c)}`);
  }
  store('favs', S.favs);
  showCard(c);
}
let measureLine = null;
function measurePick(c) {
  if (!S.measure.a) {
    S.measure.a = c;
    toast(`${cityName(c)} → …`);
    return;
  }
  const a = S.measure.a, b = c;
  const km = distanceKm([a.lon, a.lat], [b.lon, b.lat]);
  if (measureLine) scene.remove(measureLine);
  const A = a.root.position.clone(), B = b.root.position.clone();
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const p = A.clone().lerp(B, i / 64);
    p.y += Math.sin((i / 64) * Math.PI) * A.distanceTo(B) * 0.12 + 3;
    pts.push(p);
  }
  measureLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffd98a' }));
  measureLine.renderOrder = 11;
  scene.add(measureLine);
  toast(`${cityName(a)} — ${cityName(b)} : ${num(Math.round(km))} ${t('km')}`, 6000);
  S.measure = { a: null };
}
function setAdmin(on) {
  S.adminOn = on;
  S.layers.borders = on;
  if (!on) U.uHover.value = U.uSel.value = 0;
}
function setMini(on) {
  S.mini = on;
  store('mini', on);
}
function setQuality(q) {
  quality = q;
  store('quality', q);
  pipe.setQuality(QUALITY[q]);
  sun.shadow.mapSize.set(SHADOW[q], SHADOW[q]);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  renderer.shadowMap.needsUpdate = true;
  resize();
}
function setLayer(k, on) {
  S.layers[k] = on;
  store('layers', S.layers);
  applyLayers();
}
function applyLayers() {
  const L = S.layers;
  labels.layers.city = L.labels;
  labels.layers.town = L.labels;
  labels.layers.physical = L.mountains || L.rivers;
  land.riverMesh.visible = L.rivers;
  land.lakeMeshes.forEach((m, i) => (m.visible = L.rivers && land.lakes[i].id !== 'rih'));
  land.roads.visible = L.roads;
  land.rails.visible = L.rails;
  Object.assign(traffic.show, { roads: L.roads, rails: L.rails, planes: L.planes, ships: L.ships });
  weather.clouds.visible = L.clouds;
  for (const c of [...cities.cities, ...cities.extras]) c.scaled.visible = L.landmarks;
  labels.items.forEach((it) => {
    if (it.kind === 'physical') it.hidden = (it.sub === 'river' && !L.rivers) || (it.sub !== 'river' && it.sub !== 'sea' && !L.mountains);
  });
}

// ------------------------------------------------------------------ weather UI
function renderWeatherPop() {
  const el = $('#pop-weather');
  if (!el || !weather) return;
  const m = weather.mode;
  const scopeSel = m === 'region'
    ? `<select class="chip" id="wScope"><option value="">${lang === 'zh' ? '全部省邦' : lang === 'my' ? 'အားလုံး' : 'All regions'}</option>${geo.regions.map((r) => `<option value="${r.id}">${pick([r.zh, r.en, r.my])}</option>`).join('')}</select>`
    : m === 'city'
      ? `<select class="chip" id="wScope"><option value="">${lang === 'zh' ? '全国' : lang === 'my' ? 'အားလုံး' : 'Whole country'}</option>${cities.cities.map((c) => `<option value="${c.id}" ${S.selected?.id === c.id ? 'selected' : ''}>${cityName(c)} · ${t('w_' + weather.cityW[c.id])}</option>`).join('')}</select>`
      : '';
  el.innerHTML = `<h4>${t('mode')}</h4><div class="chips">${['national', 'region', 'city', 'season', 'fantasy'].map((k) => `<button class="chip ${m === k ? 'on' : ''}" data-wmode="${k}">${t('m_' + k)}</button>`).join('')}</div>
    <h4>${t('weather')} ${scopeSel ? '· ' + t('applyTo') : ''} ${scopeSel}</h4><div class="chips">${TYPES.map((k) => `<button class="chip" data-wx="${k}">${t('w_' + k)}</button>`).join('')}</div>
    <h4>${t('snow')}</h4><div class="chips"><button class="chip ${weather.snowFront.on ? 'on' : ''}" id="natSnow">❄ ${t('nationalSnow')}</button><button class="chip" id="restoreWx">${t('restore')}</button></div>`;
}

// ------------------------------------------------------------------ journey
function startTour(list = JOURNEY, seconds = store('tourDur') ?? 180, custom = false) {
  stopTour();
  deselect();
  closePanel();
  const loop = seconds === 0;
  const k = (loop ? 180 : seconds) / (custom ? list.reduce((a, s) => a + s.dur, 0) : JOURNEY_SECONDS);
  tour = { list, i: -1, t: 0, k, loop, paused: false, keep: { mode: weather.mode, national: weather.national } };
  controls.autoRotate = false;
  $('#tourBtn').classList.add('on');
  $('#caption').classList.add('on');
  nextShot();
}
function nextShot() {
  if (!tour) return;
  tour.i++;
  if (tour.i >= tour.list.length) {
    if (tour.loop) {
      tour.i = 0;
      weather.nationalSnow(false);
    } else return stopTour(true);
  }
  const s = tour.list[tour.i];
  tour.t = 0;
  tour.dur = s.dur * tour.k;
  if (s.hour != null) glideHour(s.hour, Math.min(3, tour.dur * 0.5));
  if (s.weather) {
    const c = typeof s.at === 'string' ? cities.byId(s.at) : null;
    if (c && weather.mode === 'city') weather.set(s.weather, c.id);
    else weather.set(s.weather);
  }
  if (s.fx === 'snow') weather.nationalSnow(true);
  const fly = Math.min(tour.dur * 0.55, 3.6);
  if (s.fx === 'river') {
    // follow the Ayeyarwady upstream from the delta
    flyTo(shotView(s), fly);
  } else flyTo(shotView(s), fly);
  $('#capN').textContent = `${num(String(tour.i + 1).padStart(2, '0'))} / ${num(tour.list.length)}`;
  $('#capC').textContent = pick(s.cap);
  $('#tPause').textContent = t('pause');
}
function stopTour(finished = false) {
  if (!tour) return;
  const keep = tour.keep;
  tour = null;
  $('#tourBtn').classList.remove('on');
  $('#caption').classList.remove('on');
  controls.enabled = !flight;
  if (finished) toast('EXPLORE MYANMAR ✦');
  if (keep && !finished) {
    weather.nationalSnow(false);
  }
}
function stepTour(dt) {
  if (!tour || tour.paused) return;
  tour.t += dt;
  $('#capBar').style.width = `${Math.min(100, (tour.t / tour.dur) * 100)}%`;
  const s = tour.list[tour.i];
  if (!flight) {
    // a slow drift while holding a shot
    const v = viewState();
    v.theta += dt * 0.03;
    if (s.fx === 'river') v.target.z -= dt * 22 / tour.k;
    applyView(v);
  }
  if (tour.t >= tour.dur) nextShot();
}
let hourGlide = null;
function glideHour(h, dur) {
  let d = h - S.hour;
  if (d < -12) d += 24;
  if (d > 12) d -= 24;
  hourGlide = { from: S.hour, d, t: 0, dur };
}

// ------------------------------------------------------------------ screenshot
async function shot(width) {
  toast(t('rendering'), 15000);
  await new Promise((r) => setTimeout(r, 60));
  const W = width, Hh = Math.round((width * innerHeight) / innerWidth);
  const n = width > 4200 ? 2 : 1, tw = Math.ceil(W / n), th = Math.ceil(Hh / n);
  const out = document.createElement('canvas');
  out.width = W;
  out.height = Hh;
  const ctx = out.getContext('2d');
  const keep = { scale: pipe.scale, ceil: pipe.ceil };
  pipe.q = { ...QUALITY[quality], dpr: 1, ao: true };
  pipe.scale = 1;
  pipe.css = [tw, th];
  pipe.build();
  const keepRes = back.u.uRes.value.clone();
  back.u.uRes.value.set(W, Hh);
  try {
    for (let ty = 0; ty < n; ty++)
      for (let tx = 0; tx < n; tx++) {
        camera.setViewOffset(W, Hh, tx * tw, ty * th, tw, th);
        back.u.uTile.value.set((tx * tw) / W, 1 - ((ty + 1) * th) / Hh, tw / W, th / Hh);
        pipe.render(look());
        ctx.drawImage(renderer.domElement, tx * tw, ty * th);
      }
  } finally {
    camera.clearViewOffset();
    back.u.uTile.value.set(0, 0, 1, 1);
    back.u.uRes.value.copy(keepRes);
    pipe.q = QUALITY[quality];
    pipe.scale = keep.scale;
    pipe.ceil = keep.ceil;
    resize();
  }
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mini-myanmar-${n > 1 ? '8k' : '4k'}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(t('saved'));
}

// ------------------------------------------------------------------ search
function searchIndex() {
  const idx = [];
  for (const c of cities.cities) idx.push({ names: [c.zh, c.en, c.my], kind: t('cities'), go: () => selectCity(c) });
  idx.push({ names: ['密松', 'Myitsone', 'မြစ်ဆုံ'], kind: t('landmarks'), go: () => flyTo(shotView({ at: 'myitsone', dist: 140, el: 36 }), 2.6) });
  for (const r of geo.regions) idx.push({ names: [r.zh, r.en, r.my, r.ne], kind: t('admin'), go: () => goRegion(r.id) });
  for (const [id, n] of Object.entries(geo.riverNames)) {
    const rv = land.rivers.filter((r) => r.id === id).sort((a, b) => b.pts.length - a.pts.length)[0];
    if (rv) idx.push({ names: n, kind: t('rivers'), go: () => flyTo({ target: rv.pts[Math.floor(rv.pts.length * 0.45)].clone(), r: 520, phi: 0.75, theta: 0 }, 2.6) });
  }
  for (const lk of land.lakes) {
    const meta = geo.lakes.find((l) => l.id === lk.id);
    idx.push({ names: [meta.zh, meta.en, meta.my], kind: t('rivers'), go: () => flyTo({ target: lk.center.clone().setY(lk.level), r: lk.id === 'rih' ? 90 : 160, phi: 0.8, theta: 0 }, 2.6) });
  }
  for (const tw of geo.towns.slice(0, 120)) {
    const p = project(tw.c[0], tw.c[1]);
    idx.push({ names: [tw.n, tw.n, tw.n], kind: '', go: () => flyTo({ target: p.setY(geo.surfaceAt(p.x, p.z)), r: 200, phi: 0.8, theta: 0 }, 2.6) });
  }
  return idx;
}
function goRegion(id) {
  const r = geo.region(id);
  const a = project(r.bbox[0], r.bbox[3]), b = project(r.bbox[2], r.bbox[1]);
  const c = project(r.c[0], r.c[1]);
  const span = Math.max(b.x - a.x, (b.z - a.z) * 0.8);
  setAdmin(true);
  U.uSel.value = id;
  flyTo({ target: c.setY(geo.surfaceAt(c.x, c.z)), r: THREE.MathUtils.clamp(span * 2.2, 260, 2000), phi: 0.72, theta: 0 }, 2.6);
}

// ------------------------------------------------------------------ events
function wire() {
  const ui = document.body;
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button, label, .lbl-city, [data-close]');
    if (!b) return;
    const d = b.dataset;
    if (d.close !== undefined) return closePanel();
    if (d.panel) return showPanel(d.panel);
    if (d.city) return selectCity(cities.byId(d.city));
    if (b.classList.contains('lbl-city')) {
      const c = cities.byId(b.dataset.id);
      if (c) selectCity(c);
      return;
    }
    if (d.region) return goRegion(+d.region);
    if (d.goto) {
      if (d.goto.startsWith('lake:')) {
        const lk = land.lakes.find((l) => l.id === d.goto.slice(5));
        return flyTo({ target: lk.center.clone().setY(lk.level), r: lk.id === 'rih' ? 90 : 160, phi: 0.8, theta: 0 }, 2.6);
      }
      if (d.goto === 'myitsone') return flyTo(shotView({ at: 'myitsone', dist: 140, el: 36 }), 2.6);
      return selectCity(cities.byId(d.goto));
    }
    if (d.eco) {
      const e2 = ECO[+d.eco];
      return flyTo(shotView({ at: e2.at, dist: e2.d, el: 40, az: 0 }), 2.6);
    }
    if (d.route) {
      const [a, bb] = d.route.split(',').map((id) => cities.byId(id));
      const mid = a.root.position.clone().lerp(bb.root.position, 0.5);
      return flyTo({ target: mid, r: Math.max(260, a.root.position.distanceTo(bb.root.position) * 1.6), phi: 0.6, theta: 0 }, 2.6);
    }
    if (d.dur !== undefined) {
      store('tourDur', +d.dur);
      return showPanel('routes', true);
    }
    if (d.mini !== undefined) {
      setMini(d.mini === '1');
      return showPanel('map', true);
    }
    if (d.fav !== undefined) {
      if (e.target.dataset.unfav !== undefined) {
        S.favs.splice(+e.target.dataset.unfav, 1);
        store('favs', S.favs);
        return showPanel('favs', true);
      }
      const f = S.favs[+d.fav];
      const c = cities.byId(f.id);
      weather.set(f.weather, weather.mode === 'city' ? c.id : null);
      glideHour(f.hour, 2);
      flyTo({ target: new THREE.Vector3().fromArray(f.view.t), r: f.view.r, phi: f.view.phi, theta: f.view.theta }, 2.6, () => selectCity(c, false));
      return;
    }
    if (d.wmode) {
      weather.setMode(d.wmode);
      return renderWeatherPop();
    }
    if (d.wx) {
      const sc = $('#wScope')?.value || null;
      weather.set(d.wx, sc ? (weather.mode === 'region' ? +sc : sc) : null);
      return renderWeatherPop();
    }
    if (d.shot) return shot(+d.shot);
    if (d.hour) return glideHour(+d.hour, 2.5);
    if (d.pop) {
      const p = $('#pop-' + d.pop);
      const on = !p.classList.contains('on');
      $$('.pop').forEach((x) => x.classList.remove('on'));
      if (on) {
        if (d.pop === 'weather') renderWeatherPop();
        p.classList.add('on');
      }
      b.classList.toggle('on', on);
      return;
    }
    switch (b.id) {
      case 'natSnow':
        weather.nationalSnow(!weather.snowFront.on);
        return renderWeatherPop();
      case 'restoreWx':
        weather.restore();
        return renderWeatherPop();
      case 'startTour':
        return startTour();
      case 'goCustom': {
        const ids = $$('[data-pickc]').filter((x) => x.checked).map((x) => x.dataset.pickc);
        if (ids.length < 2) return toast(t('customHint'));
        // order by nearest neighbour from the first one ticked
        const rest = ids.map((id) => cities.byId(id));
        const order = [rest.shift()];
        while (rest.length) {
          const l = order[order.length - 1];
          rest.sort((a, bb) => a.pos.distanceTo(l.pos) - bb.pos.distanceTo(l.pos));
          order.push(rest.shift());
        }
        const list = [{ at: [96.6, 19.4], dist: 2400, el: 52, az: 0, dur: 5, cap: [t('custom'), t('custom'), t('custom')] }, ...order.map((c) => ({ at: c.id, dist: 130, el: 32, az: 30, dur: 9, cap: [c.zh, c.en, c.my] }))];
        return startTour(list, list.reduce((a, s) => a + s.dur, 0), true);
      }
      case 'tourBtn':
        return tour ? stopTour() : startTour();
      case 'tPause':
        if (!tour) return;
        tour.paused = !tour.paused;
        b.textContent = tour.paused ? t('resume') : t('pause');
        return;
      case 'tSkip':
        return nextShot();
      case 'tStop':
        return stopTour();
      case 'orbitBtn':
        controls.autoRotate = !controls.autoRotate;
        b.classList.toggle('on', controls.autoRotate);
        return;
      case 'measureBtn':
        S.measure = S.measure ? null : { a: null };
        b.classList.toggle('on', !!S.measure);
        if (S.measure) toast(t('measureHint'), 4000);
        else if (measureLine) scene.remove(measureLine);
        return;
      case 'musicBtn':
        b.classList.toggle('on', sound.toggle());
        return;
      case 'hideBtn':
        document.body.classList.add('hideui');
        return;
      case 'unhide':
        document.body.classList.remove('hideui', 'wallpaper');
        S.wallpaper = false;
        controls.autoRotate = false;
        return;
      case 'wallBtn':
        S.wallpaper = true;
        document.body.classList.add('hideui', 'wallpaper');
        deselect();
        flyTo(HOME(), 2.5, () => (controls.autoRotate = true));
        weather.setMode('season');
        return;
      case 'snowBtn':
        weather.nationalSnow(!weather.snowFront.on);
        b.classList.toggle('on', weather.snowFront.on);
        return;
      case 'rainBtn': {
        const raining = weather.mode === 'national' && ['rain', 'drizzle', 'storm'].includes(weather.national);
        weather.set(raining ? 'clear' : 'rain');
        b.classList.toggle('on', !raining);
        return;
      }
      case 'playBtn':
        S.playing = !S.playing;
        b.textContent = S.playing ? '❚❚' : '▶';
        return;
      case 'langBtn':
        setLang(LANGS[(LANGS.indexOf(lang) + 1) % 3]);
        return;
      case 'fullBtn':
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
        return;
      case 'zin':
      case 'zout': {
        const v = viewState();
        v.r = THREE.MathUtils.clamp(v.r * (b.id === 'zin' ? 0.6 : 1.6), controls.minDistance, controls.maxDistance);
        return flyTo(v, 0.7);
      }
      case 'northBtn':
      case 'compass': {
        const v = viewState();
        v.theta = 0;
        return flyTo(v, 1);
      }
      case 'd23': {
        const v = viewState();
        const flat = v.phi < 0.1;
        v.phi = flat ? 0.75 : 0.0001;
        v.theta = flat ? v.theta : 0;
        setAdmin(!flat);
        b.classList.toggle('on', !flat);
        return flyTo(v, 1.4);
      }
      case 'satBtn': {
        const v = viewState();
        v.phi = 0.0001;
        v.theta = 0;
        setAdmin(false);
        return flyTo(v, 1.4);
      }
      case 'homeBtn':
        return goHome();
    }
  });
  $('#compass').addEventListener('click', () => {
    const v = viewState();
    v.theta = 0;
    flyTo(v, 1);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.layer) return setLayer(el.dataset.layer, el.checked);
    if (el.id === 'enNames') return labels.setEn(el.checked);
    if (el.id === 'qual') return setQuality(el.value);
    if (el.id === 'speed') {
      S.realtime = el.value === 'real';
      if (!S.realtime) S.speed = +el.value;
      return;
    }
  });
  $('#hour').addEventListener('input', (e) => {
    S.hour = +e.target.value;
    S.realtime = false;
    hourGlide = null;
  });
  // search
  let idx = null;
  $('#q').addEventListener('input', (e) => {
    idx = idx || searchIndex();
    const q = e.target.value.trim().toLowerCase();
    const res = $('#results');
    if (!q) return res.classList.remove('on');
    const hits = idx.filter((it) => it.names.some((n) => n && n.toLowerCase().includes(q))).slice(0, 12);
    res.innerHTML = hits.map((h, i) => `<button data-hit="${i}">${pick(h.names)}<small>${h.kind}</small></button>`).join('') || `<button disabled>—</button>`;
    res.classList.add('on');
    res.onclick = (ev) => {
      const bt = ev.target.closest('[data-hit]');
      if (!bt) return;
      hits[+bt.dataset.hit].go();
      res.classList.remove('on');
      e.target.blur();
    };
  });
  // pointer: hover and click on the map
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY, performance.now()];
    if (flight && !tour) {
      flight = null;
      controls.enabled = true;
    }
    if (S.follow) S.follow = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    pointer = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerleave', () => (pointer = null));
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 500) return;
    const c = pickCity(e.clientX, e.clientY);
    if (c) return selectCity(c);
    const pl = pickPlane(e.clientX, e.clientY);
    if (pl) {
      S.follow = pl;
      toast('✈ ' + cityName(cities.byId(pl.mesh.userData.plane.from) || { zh: pl.mesh.userData.plane.from, en: pl.mesh.userData.plane.from, my: '' }));
      return;
    }
    if (S.adminOn) {
      const g = groundHit(e.clientX, e.clientY);
      const id = g ? geo.regionAt(g.x, g.z) : 0;
      if (id) return goRegion(id);
    }
  });
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') {
      if (inCity) return exitCity();
      if (tour) return stopTour();
      if (document.body.classList.contains('hideui')) return $('#unhide').click();
      deselect();
      closePanel();
    }
    if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('hideui');
  });
  addEventListener('message', (e) => {
    if (e.data === 'mini-myanmar:back') exitCity();
  });
}
let pointer = null;

// ------------------------------------------------------------------ frame
function look() {
  return { ao: 0.55, bloom: st.bloom, exposure: st.exp, cold: S.under ? 0.5 : 0, time: U.uTime.value, dof: S.level >= 3 && !S.under ? 0.35 : 0.12, focusY: 0.5 };
}
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  pipe.resize(w, h);
  back.u.uRes.value.set(w, h);
}
let lastSun = -1, frame = 0, hoverFrame = 0;
function update(dt) {
  const time = (U.uTime.value += dt);
  // time of day
  if (hourGlide) {
    hourGlide.t = Math.min(1, hourGlide.t + dt / hourGlide.dur);
    S.hour = (((hourGlide.from + hourGlide.d * ease(hourGlide.t)) % 24) + 24) % 24;
    if (hourGlide.t >= 1) hourGlide = null;
  } else if (S.realtime) {
    const n = new Date();
    S.hour = (n.getUTCHours() + 6.5 + n.getUTCMinutes() / 60 + n.getUTCSeconds() / 3600) % 24;
  } else if (S.playing) S.hour = (S.hour + dt * S.speed * (S.wallpaper ? 3 : 1)) % 24;
  stateAt(S.hour, st);
  sunDir(st.az, st.el, U.uSunDir.value);
  const night = st.lights;
  // weather dims the sun
  const here = weather.update(dt, time, camera, controls.target, camera.position.distanceTo(controls.target), night);
  const cover = here.v[0];
  sun.color.copy(st.sun);
  sun.intensity = st.sunI * (1 - cover * 0.55);
  hemi.color.copy(st.hs);
  hemi.groundColor.copy(st.hg);
  hemi.intensity = st.hemiI * (1 - cover * 0.15) + U.uFlash.value * 2;
  U.uSunCol.value.copy(st.sun).multiplyScalar(1 - cover * 0.5);
  U.uSkyCol.value.copy(st.mid);
  U.uHorizon.value.copy(st.bot);
  U.uAmbient.value.copy(st.hs).multiplyScalar(st.hemiI * 0.5);
  U.uNight.value = night;
  U.uCam.value.copy(camera.position);
  U.uCamDist.value = camera.position.distanceTo(controls.target);
  U.uTide.value = Math.sin((S.hour / 12.42) * Math.PI * 2) * 0.12;
  for (const k of ['uTop', 'uMid', 'uBot']) back.u[k].value.copy(st[k.slice(1).toLowerCase()]);
  back.u.uGlow.value.copy(st.glow);
  back.u.uGlowI.value = st.glowI * (1 - cover * 0.6);
  back.u.uStars.value = st.stars;
  back.u.uCloud.value = cover * 0.8;
  back.u.uFlash.value = U.uFlash.value;
  back.u.uTime.value = time;
  // landmark scale: miniature or geographic
  U.uScale.value += ((S.mini ? 1 : 0.4) - U.uScale.value) * Math.min(1, dt * 3);
  // admin colouring fades in and out
  S.admin += ((S.adminOn ? 1 : 0) - S.admin) * Math.min(1, dt * 4);
  U.uAdmin.value = S.admin;
  land.setAdmin(S.layers.borders ? Math.max(S.admin, 0.6) : S.admin);
  // camera, follow, journey
  stepFlight(dt);
  stepTour(dt);
  if (S.follow) {
    const p = S.follow.mesh.position;
    const v = viewState();
    v.target.lerp(p, Math.min(1, dt * 3));
    v.r += (60 - v.r) * Math.min(1, dt);
    applyView(v);
  }
  controls.update();
  const dist = camera.position.distanceTo(controls.target);
  if (!inCity) S.level = dist > 1400 ? 1 : dist > 450 ? 2 : dist > 110 ? 3 : 4;
  // under the sea near Myeik
  const under = camera.position.y < U.uTide.value - 0.05 && !geo.isLand(camera.position.x, camera.position.z);
  if (under !== S.under) {
    S.under = under;
    scene.fog = under ? new THREE.FogExp2('#0f5f6e', 0.035) : null;
    document.body.classList.toggle('underwater', under);
  }
  // sun and shadows: the shadow box covers the country from far away and the view close up
  const near = dist < 600;
  const half = near ? Math.max(40, dist * 1.1) : 1150;
  const center = near ? controls.target : new THREE.Vector3(30, 0, 40);
  sun.position.copy(U.uSunDir.value).multiplyScalar(2600).add(center);
  sun.target.position.copy(center);
  const sc = sun.shadow.camera;
  if (sc.right !== half) {
    Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 5200 });
    sc.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }
  frame++;
  if (Math.abs(S.hour - lastSun) > 0.03 || (near && frame % 12 === 0) || frame % 90 === 0) {
    lastSun = S.hour;
    renderer.shadowMap.needsUpdate = true;
  }
  // cities, traffic, labels
  cities.update(time, dt, camera, controls.target, night, S.hover);
  traffic.update(dt, night, dist);
  forest.update(controls.target, dist, S.layers.landmarks);
  labels.layers.region = S.adminOn || S.level === 2;
  labels.update(camera, innerWidth, innerHeight, dist, false);
  // hover (one ray per few frames)
  if (pointer && ++hoverFrame % 3 === 0 && !flight) {
    const c = pickCity(pointer[0], pointer[1]);
    if (c !== S.hover) {
      S.hover = c;
      if (c) cityView.prefetch(c);
      $$('.lbl-city').forEach((e) => e.classList.toggle('hot', e.dataset.id === c?.id || e.dataset.id === S.selected?.id));
      const hv = $('#hover');
      if (c && !touch) {
        hv.innerHTML = `<img src="${thumb(c)}" alt="" /><div class="bd"><b>${cityName(c)}</b> · <span lang="my">${c.my}</span><small>${c.features.slice(0, 3).join(' · ')}</small></div>`;
        hv.classList.add('on');
      } else hv.classList.remove('on');
    }
    if (c) {
      const hv = $('#hover');
      hv.style.left = Math.min(innerWidth - 240, pointer[0] + 18) + 'px';
      hv.style.top = Math.min(innerHeight - 200, pointer[1] + 18) + 'px';
    }
    if (S.adminOn && !c) {
      const g = groundHit(pointer[0], pointer[1]);
      U.uHover.value = g ? geo.regionAt(g.x, g.z) : 0;
    } else if (!S.adminOn) U.uHover.value = 0;
    canvas.style.cursor = c || (S.adminOn && U.uHover.value) ? 'pointer' : '';
  }
  // HUD
  if (frame % 10 === 0) {
    const hh = Math.floor(S.hour), mm = Math.floor((S.hour % 1) * 60);
    const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    $('#clock').textContent = num(clock);
    $('#now').textContent = num(clock);
    if (document.activeElement !== $('#hour')) $('#hour').value = S.hour;
    $('#wx').innerHTML = `<b>${t('w_' + here.type)}</b>${S.adminOn && U.uHover.value ? ' · ' + regionName(U.uHover.value) : ''}`;
    $('#level').textContent = `${t('level')} ${num(S.level)} · ${t('lv' + S.level)}`;
    $('#compass svg').style.transform = `rotate(${THREE.MathUtils.radToDeg(viewState().theta)}deg)`;
  }
  sound.update(dt, { night, rain: here.v[1], wind: here.v[0] * 0.5 + (dist > 1000 ? 0.5 : 0.1), sea: dist < 900 ? 0.6 : 0.25 });
  // the wallpaper slowly changes the weather of the cities
  if (S.wallpaper && frame % 1800 === 0) {
    const c = cities.cities[(Math.random() * 13) | 0];
    weather.mode = 'city';
    weather.set(TYPES[(Math.random() * 7) | 0], c.id);
  }
}
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!inCity || flight || $('#veil')?.classList.contains('on')) {
    update(dt);
    pipe.render(look());
    pipe.adapt(dt * 1000);
  }
  requestAnimationFrame(tick);
}

// ------------------------------------------------------------------ boot
async function boot() {
  const bar = $('.ld-bar i'), msg = $('.ld-msg');
  const step = (k, m) => {
    bar.style.width = `${k * 100}%`;
    msg.textContent = m;
    return new Promise((r) => setTimeout(r, 0));
  };
  try {
    await step(0.05, '读取国界、省邦、河流与高程数据… · Loading geography…');
    geo = await new Geo().load('./data/');
    await step(0.35, '生成地形与海洋… · Building the land…');
    const pads = geo.cities.filter((c) => c.id !== 'myeik').map((c) => ({ ...project(c.lon, c.lat), r: 16 }));
    land = buildLand(scene, geo, quality, pads);
    land.lakeMeshes.forEach((m, i) => (m.visible = land.lakes[i].id !== 'rih')); // the Rih model draws its own heart
    await step(0.55, '放置 13 座城市… · Placing the cities…');
    cities = buildCities(scene, geo);
    await step(0.7, '天气、交通… · Weather and traffic…');
    weather = new Weather(scene, geo, cities.cities, quality);
    weather.onStrike = () => sound.thunder();
    traffic = buildTraffic(scene, geo, cities.cities);
    forest = buildForest(scene, geo, cities.cities, quality);
    if (traffic.info.failed.length) console.info('routes not found on the road data:', traffic.info.failed);
    await step(0.85, '界面… · Interface…');
    sound = new Sound();
    cityView = new CityView({ onExit: () => exitCity() });
    labels = new Labels($('#labels'));
    for (const c of cities.cities) {
      const pos = c.root.position.clone();
      pos.y += 16;
      const it = labels.add({ kind: 'city', names: [c.zh, c.en, c.my], pos, prio: c.rank === 1 ? 10 : 8, data: c });
      if (S.explored.has(c.id)) it.el.classList.add('explored');
      c.label = it;
    }
    const ms = cities.extras[0];
    labels.add({ kind: 'physical', names: ['密松 · 双江交汇', 'Myitsone', 'မြစ်ဆုံ'], pos: ms.root.position.clone().setY(ms.root.position.y + 6), prio: 5, maxDist: 900 });
    for (const r of geo.regions) {
      const p = project(r.c[0], r.c[1]);
      p.y = geo.surfaceAt(p.x, p.z) + 4;
      labels.add({ kind: 'region', names: [r.zh, r.en, r.my], pos: p, prio: 4, maxDist: 3400, minDist: 300 });
    }
    const PHYS = [
      ['mountain', [97.53, 28.33], ['开加博峰 5881 m', 'Hkakabo Razi 5881 m', 'ခါကာဘိုရာဇီ']], ['mountain', [93.93, 21.23], ['维多利亚山', 'Mount Victoria', 'နတ်မတောင်']],
      ['mountain', [95.25, 20.92], ['波巴山', 'Mount Popa', 'ပုပ္ပားတောင်']], ['range', [94.2, 19.4], ['若开山脉', 'Rakhine Yoma', 'ရခိုင်ရိုးမ']],
      ['range', [98.2, 21.8], ['掸邦高原', 'Shan Plateau', 'ရှမ်းကုန်းပြင်မြင့်']], ['range', [96.0, 18.3], ['勃固山脉', 'Bago Yoma', 'ပဲခူးရိုးမ']],
      ['range', [99.1, 14.6], ['德林达依山脉', 'Tanintharyi Range', 'တနင်္သာရီတောင်တန်း']], ['range', [96.9, 26.5], ['库蒙山', 'Kumon Range', 'ကုမွန်တောင်တန်း']],
      ['range', [98.4, 17.4], ['道纳山脉', 'Dawna Range', 'ဒေါနတောင်တန်း']], ['sea', [92.6, 17.3], ['孟加拉湾', 'Bay of Bengal', 'ဘင်္ဂလားပင်လယ်အော်']],
      ['sea', [96.3, 13.9], ['安达曼海', 'Andaman Sea', 'ကပ္ပလီပင်လယ်']], ['sea', [97.1, 16.0], ['莫塔马湾', 'Gulf of Mottama', 'မုတ္တမပင်လယ်ကွေ့']],
      ['sea', [93.5, 12.9], ['印度洋', 'Indian Ocean', 'အိန္ဒိယသမုဒ္ဒရာ']],
    ];
    for (const [sub, ll, names] of PHYS) {
      const p = project(ll[0], ll[1]);
      p.y = Math.max(0, geo.surfaceAt(p.x, p.z)) + 3;
      const it = labels.add({ kind: 'physical', names, pos: p, prio: sub === 'sea' ? 3 : 2, maxDist: sub === 'mountain' ? 1500 : 4200, sub });
      if (sub === 'sea') it.el.classList.add('sea');
    }
    for (const [id, n] of Object.entries(geo.riverNames)) {
      const rv = land.rivers.filter((r) => r.id === id).sort((a, b) => b.pts.length - a.pts.length)[0];
      if (!rv) continue;
      const p = rv.pts[Math.floor(rv.pts.length * (id === 'irrawaddy' ? 0.5 : 0.4))].clone();
      p.y += 2;
      labels.add({ kind: 'physical', names: n, pos: p, prio: id === 'irrawaddy' || id === 'salween' ? 3 : 1.5, maxDist: 2600, sub: 'river' });
    }
    for (const lk of land.lakes) {
      const meta = geo.lakes.find((l) => l.id === lk.id);
      if (lk.id === 'rih') continue;
      labels.add({ kind: 'physical', names: [meta.zh, meta.en, meta.my], pos: lk.center.clone().setY(lk.level + 3), prio: 2, maxDist: 1200, sub: 'river' });
    }
    const near = (p) => cities.cities.some((c) => c.pos.distanceTo(p) < 25);
    for (const tw of geo.towns.slice(0, 90)) {
      const p = project(tw.c[0], tw.c[1]);
      if (near(p)) continue;
      p.y = geo.surfaceAt(p.x, p.z) + 2;
      labels.add({ kind: 'town', names: [tw.n, tw.n, tw.n], pos: p, prio: 0.5 + Math.log10(tw.p + 10) * 0.2, maxDist: tw.cap ? 1100 : 700 });
    }
    buildUI();
    wire();
    $('#qual').value = quality;
    sun.shadow.mapSize.set(SHADOW[quality], SHADOW[quality]);
    applyLayers();
    onLang(applyLang);
    setLang(lang);
    applyView(HOME());
    controls.update();
    resize();
    await step(1, '');
    window.diorama = {
      scene, camera, controls, geo, land, cities, weather, traffic, labels, pipe, S, U, cityView,
      flyTo, shotView, selectCity, enterCity, exitCity, startTour, stopTour, goHome, goRegion, setAdmin, setQuality, setLayer, glideHour,
      setHour: (h) => ((S.hour = h), (hourGlide = null)), viewState, applyView, tour: () => tour, shot, groundHit,
    };
    $('#loading').classList.add('done');
    requestAnimationFrame(tick);
  } catch (err) {
    console.error(err);
    msg.textContent = '加载失败 · Failed to load: ' + err.message;
  }
}
addEventListener('resize', resize);
boot();
