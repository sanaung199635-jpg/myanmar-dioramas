// Rih Dil and Rihkhawdar, Chin State, on the Tiau river facing Zokhawthar in India: builds the
// town, the heart-shaped lake on the hill, runs the day, the weather, the river, the market, the
// festival and the traffic, and drives the interface. The slab is turned so the river (the west)
// is in front; the sun is turned with it (az + 90).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { G, clamp } from './core.js';
import { loadFonts } from './text.js';
import { RB, PAGODA, BRIDGE, MARKET, STAIR, RIVER, riverZ, KERB, LAKE, heartD } from './layout.js';
import { buildTerrain, buildStreets } from './terrain.js';
import { buildCity } from './city.js';
import { buildLandmark } from './landmark.js';
import { buildWater } from './water.js';
import { buildBridge, onBridge } from './bridge.js';
import { buildLake } from './lake.js';
import { buildChurch, CHURCH } from './church.js';
import { buildNature } from './nature.js';
import { buildMarket, FOODS, foodModel } from './market.js';
import { buildPeople } from './people.js';
import { buildTraffic } from './traffic.js';
import { buildFestival, ACTS } from './festival.js';
import { buildDrive, TOURS } from './drive.js';
import { LightPool, Fx, Trails, renderOcclusion } from './fx.js';
import { buildSky, makeEnv, newState, stateAt, sunDir } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Ambience, MIX } from './audio.js';
import { exportGLB, download } from './export.js';
import { tr, onLang, nextLang, myNum } from './i18n.js';
import * as I18N from './i18n.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const deg = Math.PI / 180;
const params = new URLSearchParams(location.search);
const L = () => I18N.lang;
const num = (n) => (L() === 'my' ? myNum(n) : String(n));

// ---------------------------------------------------------------- settings kept on this device
const SAVE_KEY = 'rih-settings';
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {};
} catch (e) { /* private mode */ }
let saveT = 0;
const save = (patch) => {
  Object.assign(saved, patch);
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch (e) { /* private mode */ }
  }, 300);
};

// ---------------------------------------------------------------- loading
const bar = $('.bar span');
const step = (p) => {
  bar.style.width = `${Math.round(p * 100)}%`;
  return new Promise((r) => setTimeout(r, 16));
};

async function boot() {
  const touch = matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  await step(0.04);
  await loadFonts();
  await step(0.08);
  buildTerrain(scene);
  const streets = buildStreets(scene);
  await step(0.16);
  const city = buildCity(scene);
  await step(0.32);
  const lm = await buildLandmark(scene);
  const water = buildWater(scene, renderer);
  const bridge = buildBridge(scene);
  await step(0.42);
  const pagoda = buildLake(scene); // the lake takes the old pagoda's place on the hill
  const church = buildChurch(scene);
  await step(0.5);
  const nature = buildNature(scene);
  await step(0.62);
  const market = buildMarket(scene, city.atlas);
  const fest = buildFestival(scene, city.atlas);
  await step(0.7);
  const people = buildPeople(scene, { stalls: market.stalls, pagoda });
  people.festivalActors(fest.stage, fest.splashers);
  people.mesh.userData.noExport = true;
  const traffic = buildTraffic(scene, { people });
  const drive = buildDrive(scene, { traffic, people, water });
  await step(0.8);
  const sky = buildSky(scene);
  scene.environment = makeEnv(renderer);
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 10, far: 1400 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.25;
  scene.add(hemi, sun, sun.target);
  const pool = new LightPool(renderer, [...city.lights, ...bridge.lights, ...pagoda.lights, ...market.lights, ...lm.lights, ...church.lights]);
  const fx = new Fx(scene, { smoke: [...pagoda.smoke, ...market.smoke], fall: nature.stream.fall, pagoda });
  fx.setSplash(fest.splashers);
  const trails = new Trails(renderer);
  trails.flush(true);
  renderOcclusion(renderer, scene, [...fx.hideList(), people.mesh, drive.group, ...Object.values(traffic.meshes), traffic.wheels, water.mesh, fest.group]);
  await step(0.9);
  const audio = new Ambience();
  const marketAt = new THREE.Vector3((MARKET.x0 + MARKET.x1) / 2, 3, MARKET.z);
  const audioSpots = () => ({
    pagoda: [PAGODA.x, PAGODA.h + 22, PAGODA.z],
    market: [marketAt.x, 3, marketAt.z],
    river: [riverX, 0, riverZ(riverX)],
    fall: [nature.stream.fall.x, nature.stream.fall.y, nature.stream.fall.z],
    stage: [fest.center.x, fest.center.y, fest.center.z],
  });
  let riverX = 0;

  // ---------------------------------------------------------------- cameras
  const ISO = Math.atan(1 / Math.SQRT2);
  const DIST = 1300, PD = 900; // ortho distance; perspective distance at zoom 1
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 2800);
  const persp = new THREE.PerspectiveCamera(36, 1, 0.4, 3200);
  let camera = ortho;
  const controls = new OrbitControls(ortho, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.55;
  controls.enableZoom = false;
  controls.autoRotateSpeed = 0.6;
  controls.minPolarAngle = 4 * deg;
  controls.maxPolarAngle = 88 * deg;
  controls.screenSpacePanning = false;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  const home = { target: new THREE.Vector3(0, 0, 30), az: 32 * deg, el: ISO, zoom: 1, persp: false };
  const view = { w: 1, h: 1, halfW: 1, halfH: 1 };
  let Z = 1, zoomGoal = 1, fly = null, film = null;
  const dirOf = (az, el, out = new THREE.Vector3()) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const camAngles = () => {
    const o = camera.position.clone().sub(controls.target);
    return { az: Math.atan2(o.x, o.z), el: Math.asin(clamp(o.y / o.length(), -1, 1)) };
  };
  function place(target, az, el, zoom = Z) {
    controls.target.copy(target);
    Z = zoom;
    const d = dirOf(az, el);
    ortho.position.copy(target).addScaledVector(d, DIST);
    ortho.zoom = zoom;
    ortho.lookAt(target);
    ortho.updateProjectionMatrix();
    persp.position.copy(target).addScaledVector(d, PD / zoom);
    persp.lookAt(target);
  }
  function usePersp(on) {
    const want = on ? persp : ortho;
    if (want === camera) return;
    const a = camAngles();
    camera = want;
    controls.object = camera;
    pipe.camera = camera;
    place(controls.target.clone(), a.az, a.el, Z);
    controls.minDistance = 0;
    $('[data-act="persp"]')?.classList.toggle('on', on);
  }
  place(home.target, home.az, home.el, 1);
  const pipe = new Pipeline(renderer, scene, camera);
  pipe.before = (c) => water.reflect(c);
  const dockEl = $('#dock');
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    Object.assign(view, { w, h });
    const dock = document.body.classList.contains('bare') || film ? 40 : clamp(h - dockEl.getBoundingClientRect().top, 90, h * 0.45);
    const needH = 600, needW = w < h ? 980 : 860;
    const upp = Math.max(needH / (h - dock * 0.9), needW / w);
    view.halfH = (h * upp) / 2;
    view.halfW = (w * upp) / 2;
    home.target.y = -((dock * upp) * 0.42) / Math.cos(ISO);
    ortho.left = -view.halfW;
    ortho.right = view.halfW;
    ortho.top = view.halfH;
    ortho.bottom = -view.halfH;
    ortho.updateProjectionMatrix();
    persp.aspect = w / h;
    persp.updateProjectionMatrix();
    pipe.resize(w, h);
    sky.uRes.value.set(w, h);
    dockSlim();
  }
  function flyTo(v, dur = 2) {
    if (v.persp !== undefined) usePersp(v.persp);
    const a = camAngles();
    let daz = (v.az ?? a.az) - a.az;
    daz = Math.atan2(Math.sin(daz), Math.cos(daz));
    fly = { t: 0, dur, t0: controls.target.clone(), t1: v.target.clone(), az0: a.az, daz, el0: a.el, el1: v.el ?? a.el, z0: Z, z1: v.zoom ?? Z };
    zoomGoal = fly.z1;
    controls.enabled = false;
  }
  let zoomAt = null;
  function stepCamera(dt) {
    if (drive.active) {
      const p = new THREE.Vector3(), look = new THREE.Vector3();
      const fov = drive.camera(p, look);
      if (camera !== persp) usePersp(true);
      persp.position.lerp(p, Math.min(1, dt * 5));
      if (persp.fov !== fov) (persp.fov += (fov - persp.fov) * Math.min(1, dt * 3)), persp.updateProjectionMatrix();
      controls.target.lerp(look, Math.min(1, dt * 6));
      persp.lookAt(controls.target);
      return;
    }
    if (persp.fov !== 36) (persp.fov = 36), persp.updateProjectionMatrix();
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.dur);
      const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      place(new THREE.Vector3().lerpVectors(fly.t0, fly.t1, k), fly.az0 + fly.daz * k, fly.el0 + (fly.el1 - fly.el0) * k, fly.z0 * Math.pow(fly.z1 / fly.z0, k));
      if (fly.t >= 1) {
        fly = null;
        controls.enabled = !film;
      }
      return;
    }
    if (Math.abs(zoomGoal - Z) > 0.0005) {
      const z0 = Z;
      Z += (zoomGoal - z0) * Math.min(1, dt * 9);
      if (zoomAt && camera === ortho) {
        // keep the point under the cursor in place
        const k = 1 / z0 - 1 / Z;
        const d = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(zoomAt.x * view.halfW * k);
        d.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), zoomAt.y * view.halfH * k);
        controls.target.add(d);
        camera.position.add(d);
      }
      ortho.zoom = Z;
      ortho.updateProjectionMatrix();
    }
    if (camera === persp) {
      const d = persp.position.clone().sub(controls.target).normalize();
      persp.position.copy(controls.target).addScaledVector(d, PD / Z);
    }
    const t = controls.target, c = new THREE.Vector3(clamp(t.x, -300, 300), clamp(t.y, -40, 120), clamp(t.z, -300, 300)).sub(t);
    if (c.lengthSq() > 0) t.add(c), camera.position.add(c);
    controls.update(dt);
  }
  const zoomBy = (f) => (zoomGoal = clamp(zoomGoal * f, 0.7, 60));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (fly || film || drive.active) return;
    zoomAt = { x: (e.clientX / view.w) * 2 - 1, y: 1 - (e.clientY / view.h) * 2 };
    zoomBy(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0018));
  }, { passive: false });
  // pinch zoom on touch screens
  const touches = new Map();
  let pinch0 = 0;
  canvas.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2 && pinch0 && !drive.active) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt = null;
      zoomBy(d / pinch0);
      pinch0 = d;
    }
  });
  const lift = (e) => (touches.delete(e.pointerId), touches.size < 2 && (pinch0 = 0));
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  // ---------------------------------------------------------------- places and views
  const shop = (kind) => city.shops.find((s) => s.kind === kind);
  const hall = shop('market');
  const fall = nature.stream.fall;
  const V = (x, y, z, az, el, zoom, persp = false) => ({ target: new THREE.Vector3(x, y, z), az: az * deg, el: el * deg, zoom, persp });
  const pd = (dist) => PD / dist; // a perspective distance as a zoom
  const VIEWS = {
    above: () => ({ ...home, target: home.target.clone(), el: 62 * deg }),
    landmark: () => V(RB.x, 12, RB.z, 28, 16, pd(95), true),
    bridge: () => V(0, 4, (BRIDGE.z0 + BRIDGE.z1) / 2, 58, 24, 4.2),
    maesai: () => V(0, 4, 250, 160, 26, 3.6),
    pagoda: () => V(LAKE.x, PAGODA.h, LAKE.z + 4, 0, 52, pd(150), true),
    lake: () => V(LAKE.x, PAGODA.h, LAKE.z + 4, 0, 52, pd(150), true),
    shore: () => V(LAKE.x, PAGODA.h + 3, LAKE.z + 20, 10, 12, pd(60), true),
    stair: () => V(STAIR.x, 26, (STAIR.z0 + STAIR.z1) / 2 + 4, 8, 16, pd(120), true),
    border: () => V(hall.x, 6, hall.z, 36, 26, pd(95), true),
    night: () => V(MARKET.x1 - 52, 2.2, MARKET.z, 90, 9, pd(34), true),
    church: () => V(CHURCH.x, 10, CHURCH.z - 6, 205, 18, pd(95), true),
    tea: () => V(fall.x + 10, fall.y, fall.z + 10, -35, 26, pd(150), true),
    river: () => V(-120, 2, riverZ(-120) - RIVER.bank + 4, 20, 22, 4.5),
    street: () => V(-2.5, 2.2, 108, 0, 4, pd(14), true),
  };
  function goView(name) {
    if (drive.active) drive.exit();
    controls.autoRotate = false;
    $('[data-act="rotate"]')?.classList.remove('on');
    flyTo(VIEWS[name](), 2.2);
    $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
  }
  const goHome = () => {
    if (drive.active) drive.exit();
    flyTo({ ...home, target: home.target.clone() }, 1.6);
    $$('[data-view]').forEach((b) => b.classList.remove('on'));
  };

  // ---------------------------------------------------------------- time
  const time = { hour: Number(params.get('hour') ?? 17.5), playing: true, speed: saved.speed ?? 12, anim: null };
  const hps = () => (time.speed / 100) ** 2 * 1.2; // game hours per real second
  function setHour(h, glide = false) {
    if (glide) {
      let to = h;
      if (to < time.hour - 12) to += 24;
      time.anim = { from: time.hour, to, t: 0, dur: 2.4 };
    } else {
      time.anim = null;
      time.hour = h;
    }
  }
  function setPlaying(on) {
    time.playing = on;
    $('#play').classList.toggle('paused', !on);
  }
  const hhmm = (h) => {
    const m = Math.floor(((h % 24) + 24) % 24 * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  function showTime() {
    $('#now').textContent = num(hhmm(time.hour));
    if (document.activeElement !== $('#hour')) $('#hour').value = time.hour;
  }
  const showSpeed = () => ($('#speedOut').textContent = time.speed ? `${(hps() * 60).toFixed(time.speed < 30 ? 1 : 0)}h/min` : '—');
  $('#speed').value = time.speed;
  showSpeed();
  $('#speed').addEventListener('input', (e) => {
    time.speed = Number(e.target.value);
    showSpeed();
    save({ speed: time.speed });
  });
  $('#hour').addEventListener('input', (e) => setHour(Number(e.target.value)));
  $('#play').addEventListener('click', () => setPlaying(!time.playing));
  $$('[data-hour],[data-tick]').forEach((b) => b.addEventListener('click', () => setHour(Number(b.dataset.hour ?? b.dataset.tick), true)));

  // ---------------------------------------------------------------- weather
  const S = { wx: params.get('wx') || 'fog', snow: 0, fest: false, wind: saved.wind ?? 0.3, cover: saved.cover ?? 0.2 };
  const SN = { amount: 0.6, flake: 0.5, fall: 0.5, depth: 0.6, melt: 0.4, ...(saved.sn || {}) };
  const cur = newState();
  stateAt(time.hour, cur);
  const wx = { snow: 0, rain: 0, mist: 0.1, over: 0, wind: 0.6, fest: 0, cover: 0, bow: 0, bowT: 0, flash: 0, bolt: 2, storm: 0, wet: 0 };
  const RAIN = { drizzle: 0.4, rain: 0.85, storm: 1 };
  const SNOW_RATE = [0, 0.3, 0.55, 0.8, 1];
  const SNOW_CAP = [0, 0.5, 0.72, 0.9, 1];
  const WX = {
    sun: ['钦山上空晴朗', 'Clear skies over the Chin hills', 'ချင်းတောင်တန်း ကောင်းကင် ကြည်လင်'],
    cloud: ['云层压低了山头', 'Clouds settle on the hills', 'တိမ်များ တောင်ပေါ် ဆင်းလာသည်', 'เมฆต่ำคลุมยอดเขา'],
    fog: ['山雾漫过松林和心形湖', 'Mist drifts over the pines and the lake', 'ထင်းရှူးတောနှင့် ကန်ပေါ် မြူဆိုင်း'],
    drizzle: ['细雨蒙蒙，路面泛起反光', 'A light rain; the streets begin to shine', 'မိုးဖွဲဖွဲ၊ လမ်းများ ပြောင်လာသည်', 'ฝนปรอย ถนนเริ่มสะท้อนแสง'],
    rain: ['大雨，行人撑起了伞', 'Heavy rain, and the umbrellas go up', 'မိုးသည်း၍ ထီးများ ဖွင့်ကြသည်', 'ฝนตกหนัก ร่มกางกันทั่ว'],
    storm: ['雷暴来了', 'A thunderstorm rolls in', 'မိုးကြိုးမုန်တိုင်း ရောက်လာသည်', 'พายุฝนฟ้าคะนองมาแล้ว'],
    gust: ['大风吹过河谷', 'A strong wind sweeps the valley', 'ချိုင့်ဝှမ်းကို လေပြင်း တိုက်သည်', 'ลมแรงพัดผ่านหุบเขา'],
  };
  const sliderOut = (id, v) => {
    $(id).value = Math.round(v * 100);
    $(id).nextElementSibling.textContent = num(Math.round(v * 100));
  };
  function setWind(v) {
    S.wind = v;
    sliderOut('#wind', v);
    sliderOut('#sn-wind', v);
    save({ wind: v });
  }
  function setCover(v) {
    S.cover = v;
    sliderOut('#cover', v);
    save({ cover: v });
  }
  function labelWeather() {
    $$('[data-wx]').forEach((b) => {
      const k = b.dataset.wx;
      const inPop = !!b.closest('.pop');
      b.classList.toggle('on', k === 'snow' ? S.snow > 0 : inPop ? k === S.wx : k === S.wx || (k === 'drizzle' && RAIN[S.wx] > 0));
    });
    $$('[data-snow]').forEach((b) => b.classList.toggle('on', Number(b.dataset.snow) === S.snow));
    $('[data-pop="weather"]').classList.toggle('on', S.wx !== 'sun');
    $('[data-pop="snow"]').classList.toggle('on', S.snow > 0);
  }
  function setWeather(k, quiet = false, fromDock = false) {
    if (k === 'snow') return setSnow(S.snow ? 0 : 2);
    if (fromDock && RAIN[S.wx]) k = 'sun'; // the dock's rain button toggles
    else if (k === S.wx && k !== 'sun' && !fromDock) k = 'sun';
    const wasRain = RAIN[S.wx] > 0;
    S.wx = k;
    if (RAIN[k] && S.snow) setSnow(0, true);
    if (wasRain && !RAIN[k] && k !== 'fog') wx.bowT = 40; // a rainbow after the rain
    if (k === 'cloud') setCover(Math.max(S.cover, 0.75));
    if (k === 'sun' && S.cover > 0.5) setCover(0.2);
    if (k === 'gust') setWind(0.9);
    else if (k === 'storm') setWind(Math.max(S.wind, 0.6));
    else if (S.wind > 0.8) setWind(0.3);
    if (k === 'storm') wx.bolt = 0.8;
    if (!quiet) toast(WX[k]);
    labelWeather();
  }
  function setSnow(n, quiet = false) {
    S.snow = n;
    if (n && RAIN[S.wx]) S.wx = 'cloud';
    if (n === 4) setWind(Math.max(S.wind, 0.75));
    if (!quiet)
      toast([
        ['雪停了，积雪开始融化', 'The snow stops and starts to melt', 'နှင်းရပ်၍ အရည်ပျော်စ ပြုသည်', 'หิมะหยุดและเริ่มละลาย'],
        ['小雪飘落 —— 热带边城罕见的一幕', 'Light snow, a rare sight in a tropical border town', 'နှင်းဖွဲဖွဲ — အပူပိုင်းနယ်စပ်မြို့တွင် ရှားပါးမြင်ကွင်း', 'หิมะโปรย ภาพหาดูยากในเมืองชายแดนเขตร้อน'],
        ['中雪纷飞', 'Snow is falling', 'နှင်းကျနေသည်', 'หิมะกำลังตก'],
        ['大雪覆盖了钦山', 'Heavy snow over the Chin hills', 'ချင်းတောင်ပေါ် နှင်းထူထပ်စွာကျ'],
        ['暴雪！', 'A blizzard!', 'နှင်းမုန်တိုင်း!', 'พายุหิมะ!'],
      ][n]);
    labelWeather();
  }
  $('#wind').addEventListener('input', (e) => setWind(e.target.value / 100));
  $('#sn-wind').addEventListener('input', (e) => setWind(e.target.value / 100));
  $('#cover').addEventListener('input', (e) => setCover(e.target.value / 100));
  for (const k of ['amount', 'flake', 'fall', 'depth', 'melt']) {
    sliderOut(`#sn-${k}`, SN[k]);
    $(`#sn-${k}`).addEventListener('input', (e) => {
      SN[k] = e.target.value / 100;
      e.target.nextElementSibling.textContent = num(e.target.value);
      save({ sn: SN });
    });
  }
  setWind(S.wind);
  setCover(S.cover);
  $$('[data-wx]').forEach((b) => b.addEventListener('click', () => setWeather(b.dataset.wx, false, !b.closest('.pop'))));
  $$('[data-snow]').forEach((b) => b.addEventListener('click', () => setSnow(Number(b.dataset.snow))));

  // ---------------------------------------------------------------- river
  const LV = RIVER.levels;
  const levelOf = (k) => (LV[k] - LV.dry) / (LV.rainy - LV.dry);
  const RV = { level: saved.level ?? 0.5, flow: saved.flow ?? 0.45, clear: saved.clear ?? 0.45 };
  function setLevel(k) {
    RV.level = clamp(k, 0, 1);
    water.setLevel(LV.dry + (LV.rainy - LV.dry) * RV.level);
    sliderOut('#level', RV.level);
    $$('[data-level]').forEach((b) => b.classList.toggle('on', Math.abs(levelOf(b.dataset.level) - RV.level) < 0.04));
    save({ level: RV.level });
  }
  const setFlow = (v) => ((RV.flow = v), (water.U.uFlow.value = 0.15 + v * 2.2), sliderOut('#flow', v), save({ flow: v }));
  const setClear = (v) => ((RV.clear = v), (water.U.uClear.value = v), sliderOut('#clear', v), save({ clear: v }));
  setLevel(saved.level ?? levelOf('normal'));
  setFlow(RV.flow);
  setClear(RV.clear);
  $$('[data-level]').forEach((b) => b.addEventListener('click', () => setLevel(levelOf(b.dataset.level))));
  $('#level').addEventListener('input', (e) => setLevel(e.target.value / 100));
  $('#flow').addEventListener('input', (e) => setFlow(e.target.value / 100));
  $('#clear').addEventListener('input', (e) => setClear(e.target.value / 100));

  // ---------------------------------------------------------------- market and festival
  let marketOpen = true;
  function setMarket(on, quiet = false) {
    marketOpen = on;
    market.setOpen(on);
    $$('[data-act="market"]').forEach((b) => b.classList.toggle('on', on));
    if (!quiet) toast(on ? ['夜市开张了：烤串、米线、奶茶', 'The night market opens: skewers, noodles, milk tea', 'ညဈေး ဖွင့်ပြီ- အကင်၊ ခေါက်ဆွဲ၊ လက်ဖက်ရည်', 'ตลาดกลางคืนเปิดแล้ว: ปิ้งย่าง ก๋วยเตี๋ยว ชานม'] : ['夜市收摊了', 'The night market packs up', 'ညဈေး သိမ်းပြီ', 'ตลาดกลางคืนเก็บร้านแล้ว']);
  }
  setMarket(params.get('open') !== '0', true);
  function setFest(on, quiet = false) {
    S.fest = on;
    people.setFestival(on);
    $$('[data-act="fest"]').forEach((b) => b.classList.toggle('on', on));
    $('[data-pop="fest"]').classList.toggle('on', on);
    if (!quiet) toast(on ? ['泼水节开始了！新年快乐 —— မင်္ဂလာနှစ်သစ်', 'Thingyan begins! Happy New Year', 'သင်္ကြန်ပွဲ စပြီ! မင်္ဂလာနှစ်သစ်ပါ', 'สงกรานต์เริ่มแล้ว! สวัสดีปีใหม่'] : ['泼水节结束', 'The water festival ends', 'သင်္ကြန်ပွဲ ပြီးဆုံး', 'เทศกาลสาดน้ำจบแล้ว']);
  }
  function nextAct() {
    if (!S.fest) setFest(true);
    const a = fest.nextAct();
    audio.tempo = ACTS[a].tempo;
    toast(['舞台：', 'On stage: ', 'စင်ပေါ်- ', 'บนเวที: '].map((p, i) => p + ACTS[a].name[i]));
  }
  if (params.get('fest') === '1') setFest(true, true);

  // ---------------------------------------------------------------- toast
  const toastEl = $('#toast');
  let toastT = 0;
  function toast(t, ms = 2800) {
    toastEl.textContent = Array.isArray(t) ? tr(t) : t;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---------------------------------------------------------------- driving
  const hud = $('#hud'), pad = $('#pad');
  let beforeDrive = null;
  function startDrive(tour) {
    if (film) endFilm();
    closePops();
    deselect();
    if (!drive.active) beforeDrive = { target: controls.target.clone(), ...camAngles(), zoom: Z, persp: camera === persp };
    controls.autoRotate = false;
    if (tour === 'self') {
      drive.enter({ pos: new THREE.Vector3(-3, KERB, 40), yaw: 0 });
      $('#tourName').textContent = '';
    } else {
      const T = drive.tour(tour, () => toast(['旅程结束，按 Esc 下车或继续自己驾驶', 'Tour over: press Esc to get out or drive on', 'ခရီးပြီးပြီ၊ Esc နှိပ်၍ ဆင်းပါ', 'จบทัวร์ กด Esc เพื่อลงรถหรือขับต่อ'], 4000));
      if (T.hour != null) setHour(T.hour, true);
      $('#tourName').textContent = tr(T.name);
    }
    drive.state.cam = 0;
    controls.enabled = false;
    document.body.classList.add('driving');
    hud.hidden = false;
    pad.hidden = !document.body.classList.contains('touch');
    audio.on || wake();
  }
  drive.onExit = () => {
    document.body.classList.remove('driving');
    hud.hidden = pad.hidden = true;
    controls.enabled = !film;
    if (beforeDrive) flyTo({ ...beforeDrive, target: beforeDrive.target }, 1.4);
    beforeDrive = null;
  };
  drive.onBump = (what) => {
    if (what === 'person') toast(['小心行人！', 'Watch out for people!', 'လူကို သတိထား!', 'ระวังคนเดิน!'], 1200);
    else if (what === 'water') toast(['前面是河 —— 只能从大桥过境', 'That is the river: cross by the bridge', 'ရှေ့တွင် မြစ် — တံတားမှသာ ဖြတ်ပါ', 'ข้างหน้าคือแม่น้ำ ข้ามได้ทางสะพานเท่านั้น'], 1600);
  };
  $$('[data-tour]').forEach((b) => b.addEventListener('click', () => startDrive(b.dataset.tour)));
  $$('[data-drive]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.drive;
      if (k === 'lamps') b.classList.toggle('on', drive.toggleLamps());
      if (k === 'cam') drive.state.cam = (drive.state.cam + 1) % 4;
      if (k === 'exit') drive.exit();
    }),
  );
  // touch wheel and pedals
  const wheel = $('#wheel');
  let wheelA = 0, wheelP = null;
  wheel.addEventListener('pointerdown', (e) => {
    wheelP = e.pointerId;
    wheel.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  wheel.addEventListener('pointermove', (e) => {
    if (e.pointerId !== wheelP) return;
    const r = wheel.getBoundingClientRect();
    const a = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2)));
    wheelA = clamp(a, -1.6, 1.6);
    drive.touch.steer = -wheelA / 1.6;
    wheel.style.transform = `rotate(${wheelA}rad)`;
  });
  const wheelUp = () => {
    wheelP = null;
    drive.touch.steer = 0;
    wheel.style.transform = '';
  };
  wheel.addEventListener('pointerup', wheelUp);
  wheel.addEventListener('pointercancel', wheelUp);
  for (const [id, k] of [['#gas', 'gas'], ['#brake', 'brake']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      drive.touch[k] = 1;
      b.classList.add('on');
      if (drive.state.auto) drive.state.auto = null;
    });
    const up = () => ((drive.touch[k] = 0), b.classList.remove('on'));
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
  }

  // ---------------------------------------------------------------- picking and the card
  const ray = new THREE.Raycaster();
  const pickMeshes = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o === people.mesh || o === water.mesh) return;
    if (o.material?.isShaderMaterial || o.name === 'sky') return;
    pickMeshes.push(o);
  });
  const card = $('#card');
  let sel = null;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const metaRow = (k, v) => `<div><dt>${esc(tr(k))}</dt><dd>${esc(v)}</dd></div>`;
  const SIDE = { MM: ['缅甸 · Rihkhawdar', 'Myanmar · Rihkhawdar', 'မြန်မာ · ရိဒ်ခေါ်ဒါ'], TH: ['印度 · 佐卡塔', 'India · Zokhawthar', 'အိန္ဒိယ · ဇိုခေါ်သာ'] };
  const KIND = {
    shop: ['临街商铺', 'Shophouse', 'လမ်းဘေးဆိုင်', 'ตึกแถว'],
    market: ['边境市场', 'Border market', 'နယ်စပ်ဈေး', 'ตลาดชายแดน'],
    hotel: ['酒店', 'Hotel', 'ဟိုတယ်', 'โรงแรม'],
    mall: ['教堂', 'Church', 'ဘုရားကျောင်း'],
    parking: ['停车场', 'Car park', 'ကားပါကင်'],
    customs: ['口岸', 'Border post', 'နယ်စပ်ဂိတ်', 'ด่านพรมแดน'],
    cafe: ['河畔咖啡', 'Riverside café', 'မြစ်ကမ်း ကော်ဖီဆိုင်', 'คาเฟ่ริมน้ำ'],
    house: ['民居', 'House', 'နေအိမ်', 'บ้าน'],
    pavilion: ['凉亭', 'Pavilion', 'မဏ္ဍပ်', 'ศาลา'],
  };
  const ABOUT = {
    shop: ['底层开店、楼上住家的临街商铺。钦邦的小镇多是木屋和铁皮屋顶，招牌用缅文、英文和钦语。', 'A shophouse: the shop below, the family upstairs. Signs are in Burmese, English and the Chin languages.', 'အောက်ထပ်ဆိုင်၊ အပေါ်ထပ်နေအိမ်။ ဆိုင်းဘုတ်များ မြန်မာ၊ အင်္ဂလိပ်နှင့် ချင်းဘာသာ။'],
    market: ['边境市场：两岸的钦族和米佐族本是同源，说相近的语言，日用品、药品和蔬菜在这里交易。', 'The border market: the Chin and Mizo on either bank are kin and speak related languages; household goods, medicine and vegetables change hands here.', 'နယ်စပ်ဈေး- ချင်းနှင့် မီဇိုတို့ ဆွေမျိုးတော်စပ်၍ ဘာသာစကား ဆင်တူသည်။'],
    hotel: ['山城小镇的旅馆，来看心形湖的游客住在这里。', 'A hotel in the hill town, where visitors to Rih Dil stay.', 'ရိဒ်ကန် လာရောက်သူများ တည်းခိုရာ ဟိုတယ်။'],
    mall: ['镇上的教堂。钦邦居民大多信仰基督教，礼拜日的钟声传遍山谷。', 'The town church. Most people in Chin State are Christian, and on Sundays the bell carries across the valley.', 'မြို့ရှိ ဘုရားကျောင်း။ ချင်းပြည်နယ်သားအများစုသည် ခရစ်ယာန်ဖြစ်သည်။'],
    customs: ['边检与海关：缅印边民凭边境通行证往来。', 'Immigration and customs: people from both sides cross with border passes.', 'လူဝင်မှုကြီးကြပ်ရေးနှင့် အကောက်ခွန်။'],
    cafe: ['提奥河边吊脚楼里的小店，对岸就是印度米佐拉姆邦。', 'A shop on stilts by the Tiau, with Mizoram in India across the water.', 'တီယိုမြစ်ကမ်း ဆိုင်၊ တစ်ဖက်ကမ်းမှာ အိန္ဒိယ။'],
    house: ['木结构的高脚民居，钦山常见的样式，建在坡地上。', 'A timber house on stilts, built on the slope in the Chin hills style.', 'ချင်းတောင်ပုံစံ သစ်သားအိမ်။'],
    pavilion: ['河岸上的观景亭，傍晚有人来乘凉。', 'A riverside pavilion where people come to cool off in the evening.', 'ညနေ လေညင်းခံရာ မြစ်ကမ်းမဏ္ဍပ်။', 'ศาลาริมน้ำ ผู้คนมานั่งรับลมยามเย็น'],
    parking: ['教堂的停车场，礼拜日停满了车。', 'The church car park, full on Sundays.', 'ဘုရားကျောင်း ကားပါကင်။'],
  };
  const PERSON = {
    monk: ['登山的人', 'Hiker', 'တောင်တက်သူ', '', '沿着阶梯上山去看心形湖。', 'Climbing the stair to see the lake.', 'ကန်ကြည့်ရန် လှေကားတက်နေသည်။'],
    nun: ['尼姑', 'Nun', 'သီလရှင်', 'แม่ชี', '粉色袈裟的缅甸尼姑。', 'A Burmese nun in pink robes.', 'ပန်းရောင်သင်္ကန်း သီလရှင်။', 'แม่ชีพม่าในชุดสีชมพู'],
    cook: ['摊主', 'Stall cook', 'ဈေးသည်', 'แม่ค้า', '在夜市的炭炉前忙个不停。', 'Busy over a charcoal stove in the night market.', 'ညဈေးတွင် မီးဖိုရှေ့ အလုပ်များနေသည်။', 'ง่วนอยู่หน้าเตาถ่านในตลาดกลางคืน'],
    sit: ['食客', 'Diner', 'စားသုံးသူ', 'ลูกค้า', '坐在矮凳上喝茶聊天。', 'Sitting on a low stool with tea and talk.', 'ခုံပုလေးပေါ်တွင် လက်ဖက်ရည်သောက်နေသည်။', 'นั่งเก้าอี้เตี้ยจิบชาคุยกัน'],
    pray: ['看湖的人', 'Visitor', 'ဧည့်သည်', '', '坐在湖边看水。', 'Sitting by the lake.', 'ကန်ဘေးတွင် ထိုင်နေသည်။'],
    walk: ['行人', 'Passer-by', 'လမ်းသွားလမ်းလာ', 'คนเดินถนน', '穿着纱笼的本地人，走在骑楼下。', 'A local in a longyi, walking under the arcades.', 'လုံချည်ဝတ် ဒေသခံ။', 'ชาวบ้านนุ่งโสร่งเดินใต้ทางเดิน'],
    ride: ['骑手', 'Rider', 'ယာဉ်မောင်း', 'คนขี่', '摩托和三轮是这里最常见的交通工具。', 'Motorbikes and tuk-tuks are the usual way to get around.', 'ဆိုင်ကယ်နှင့် သုံးဘီးကားများ အသုံးများသည်။', 'มอเตอร์ไซค์และตุ๊กตุ๊กคือพาหนะหลัก'],
    dance: ['舞者', 'Dancer', 'အကသမား', 'นักเต้น', '泼水节舞台上的表演。', 'Performing on the Thingyan stage.', 'သင်္ကြန်စင်ပေါ်တွင် ကပြနေသည်။', 'แสดงบนเวทีสงกรานต์'],
    splash: ['泼水的人', 'Splasher', 'ရေပက်သူ', 'คนสาดน้ำ', '新年泼水，洗去旧年的烦恼。', 'Splashing water to wash away the old year.', 'နှစ်ဟောင်းကို ရေဖြင့် ဆေးကြောသည်။', 'สาดน้ำล้างสิ่งไม่ดีของปีเก่า'],
  };
  const VEH = {
    moto: ['摩托车', 'Motorbike', 'ဆိုင်ကယ်', 'มอเตอร์ไซค์'], tuk: ['三轮车', 'Tuk-tuk', 'သုံးဘီးကား', 'ตุ๊กตุ๊ก'], car: ['轿车', 'Car', 'ကား', 'รถยนต์'],
    taxi: ['出租车', 'Taxi', 'တက္ကစီ', 'แท็กซี่'], pickup: ['皮卡', 'Pickup', 'ပစ်ကပ်ကား'], van: ['面包车', 'Van', 'ဗန်ကား', 'รถตู้'], truck: ['货车', 'Truck', 'ကုန်တင်ကား', 'รถบรรทุก'],
  };
  function showCard({ kicker = '', title = '', sub = '', meta = '', body = '', actions = [], dish = null }) {
    card.querySelector('.card-kicker').textContent = kicker;
    card.querySelector('.card-title').textContent = title;
    card.querySelector('.card-sub').textContent = sub;
    card.querySelector('.card-meta').innerHTML = meta;
    card.querySelector('.card-body').innerHTML = body;
    const A = card.querySelector('.card-actions');
    A.innerHTML = '';
    for (const [label, f] of actions) {
      const b = document.createElement('button');
      b.textContent = tr(label);
      b.addEventListener('click', f);
      A.appendChild(b);
    }
    card.querySelector('.card-dish').hidden = !dish;
    dishView.show(dish);
    card.classList.add('show');
  }
  function deselect() {
    sel = null;
    card.classList.remove('show');
    dishView.show(null);
  }
  card.querySelector('.card-close').addEventListener('click', deselect);
  const lookAt = (x, y, z, zoom = 9) => flyTo({ target: new THREE.Vector3(x, y, z), zoom, persp: camera === persp }, 1.4);
  const CARDS = {
    landmark: () => ({
      kicker: tr(['地标 · 环岛', 'Landmark · Roundabout', 'အထိမ်းအမှတ် · အဝိုင်း']),
      title: tr(['犀鸟地标', 'Hornbill Monument', 'အောင်လောင်းငှက် အထိမ်းအမှတ်']),
      sub: 'RIHKHAWDAR · CHIN STATE · ရိဒ်ခေါ်ဒါ',
      body: `<p>${esc(tr(['小镇中心的环岛：石鼓上绕着钦族织锦的菱形花纹，一只双角犀鸟站在树枝上，望向西边的印度。犀鸟是钦邦的象征。造型为艺术化设计。', 'The roundabout at the heart of town: a stone drum banded with a Chin textile pattern, and a great hornbill on a branch looking west to India. The hornbill is the emblem of Chin State. The design is artistic.', 'မြို့လယ်အဝိုင်း- ချင်းရက်ကန်းပုံစံ ကျောက်စည်ပေါ်ရှိ အောင်လောင်းငှက်။ အောင်လောင်းငှက်သည် ချင်းပြည်နယ်၏ သင်္ကေတ ဖြစ်သည်။']))}</p>`,
      actions: [[['看近一点', 'Closer', 'နီးနီးကြည့်'], () => goView('landmark')]],
    }),
    pagoda: () => ({
      kicker: tr(['山顶 · 心形湖', 'Hilltop · Rih Dil', 'တောင်ထိပ် · ရိဒ်ကန်']),
      title: tr(['心形湖 Rih Dil', 'Rih Dil, the heart-shaped lake', 'ရိဒ်ကန်']),
      sub: tr(['钦邦 · 离印度边境约三公里', 'Chin State · about 3 km from the Indian border', 'ချင်းပြည်နယ် · အိန္ဒိယနယ်စပ်မှ ၃ ကီလိုမီတာခန့်']),
      body: `<p>${esc(tr(['松林环抱的山间湖泊，从高处看形如一颗心。在米佐族和钦族的传说里，逝者的灵魂会经过这里前往来世，所以它被视为圣湖。湖边有环湖步道、长椅和观景亭；晨雾常常从水面升起。真实的湖在镇外的山上，沙盘把它挪到了小镇背后。', 'A hill lake ringed by pines that looks like a heart from above. In Mizo and Chin legend the souls of the dead pass by it on their way to the afterlife, so it is held sacred. There is a path round it, benches and a pavilion; morning mist often rises off the water. The real lake is in the hills outside town; the diorama brings it close.', 'ထင်းရှူးတောဝိုင်းထားသော နှလုံးသားပုံ တောင်ပေါ်ကန်။ မီဇိုနှင့် ချင်းဒဏ္ဍာရီတွင် ကွယ်လွန်သူတို့၏ဝိညာဉ် ဤကန်ကိုဖြတ်၍ သွားသည်ဟု ယုံကြည်ကြသည်။']))}</p>`,
      actions: [[['俯瞰心形', 'See the heart', 'နှလုံးပုံ ကြည့်'], () => goView('lake')], [['到湖边', 'Down by the water', 'ကန်ဘေးသို့'], () => goView('shore')]],
    }),
    church: () => ({
      kicker: tr(['小镇 · 教堂', 'Town · Church', 'မြို့ · ဘုရားကျောင်း']),
      title: tr(['小镇教堂', 'The Town Church', 'မြို့ ဘုရားကျောင်း']),
      sub: 'RIHKHAWDAR',
      body: `<p>${esc(tr(['钦邦居民大多是基督徒，几乎每个村子都有教堂。钟楼顶上的十字架入夜会亮起来，礼拜日的赞美诗在山谷间回荡。', 'Most people in Chin State are Christian and nearly every village has a church. The cross on the tower lights up at night, and on Sundays hymns echo round the valley.', 'ချင်းပြည်နယ်သားအများစု ခရစ်ယာန်ဖြစ်ပြီး ရွာတိုင်းလိုလို ဘုရားကျောင်းရှိသည်။']))}</p>`,
      actions: [[['看教堂', 'View the church', 'ဘုရားကျောင်းကြည့်'], () => goView('church')], [['敲钟', 'Ring the bell', 'ခေါင်းလောင်းထိုး'], () => (wake(), audio.gong())]],
    }),
    bridge: () => ({
      kicker: tr(['边境 · 提奥河', 'Border · Tiau River', 'နယ်စပ် · တီယိုမြစ်']),
      title: tr(['提奥河边境桥', 'Tiau River Border Bridge', 'တီယိုမြစ် နယ်စပ်တံတား']),
      sub: 'RIHKHAWDAR ⇄ ZOKHAWTHAR',
      body: `<p>${esc(tr(['提奥河是缅甸和印度米佐拉姆邦的界河，对岸是印度小镇佐卡塔（Zokhawthar）。缅甸靠右行驶，印度靠左，所以车辆在对岸桥头交换车道。', 'The Tiau is the border between Myanmar and Mizoram in India; across it is the Indian town of Zokhawthar. Myanmar keeps right and India keeps left, so traffic swaps sides at the far end of the bridge.', 'တီယိုမြစ်သည် မြန်မာနှင့် အိန္ဒိယ မီဇိုရမ်ပြည်နယ်ကြား နယ်နိမိတ်ဖြစ်သည်။ မြန်မာ ညာမောင်း၊ အိန္ဒိယ ဘယ်မောင်း ဖြစ်၍ တံတားထိပ်တွင် လမ်းကြောင်းပြောင်းသည်။']))}</p>`,
      actions: [[['开车过桥', 'Drive across', 'ကားမောင်းဖြတ်'], () => startDrive('bridge')]],
    }),
  };
  function pickAt(cx, cy) {
    const p = new THREE.Vector2((cx / view.w) * 2 - 1, 1 - (cy / view.h) * 2);
    ray.setFromCamera(p, camera);
    const shown = (o) => {
      for (let q = o; q; q = q.parent) if (!q.visible) return false;
      return true;
    };
    const hits = ray.intersectObjects(pickMeshes, false).filter((h) => shown(h.object));
    let hit = hits[0]?.point || null;
    // the river surface: a plane at the water level
    const lvl = water.level;
    const t = (lvl - ray.ray.origin.y) / ray.ray.direction.y;
    if (t > 0) {
      const wp = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
      if (water.waterAt(wp.x, wp.z) > -Infinity && (!hit || hits[0].distance > t)) return { kind: 'water', p: wp };
    }
    if (!hit) return null;
    return { kind: 'ground', p: hit };
  }
  function select(cx, cy) {
    const h = pickAt(cx, cy);
    if (!h) return deselect();
    const p = h.p;
    if (h.kind === 'water') {
      water.ripple(p.x, p.z, 1);
      wake();
      audio.splash();
      return;
    }
    if (Math.hypot(p.x - RB.x, p.z - RB.z) < RB.island + 1) return showCard(CARDS.landmark());
    if (Math.hypot(p.x - PAGODA.x, (p.z - PAGODA.z) * 1.05) < PAGODA.r + 2 && p.y > PAGODA.h - 8) return showCard(CARDS.pagoda());
    if (Math.abs(p.x - CHURCH.x) < 50 && Math.abs(p.z - CHURCH.z) < 38 && !traffic.query(p.x, p.z, 1.2).length && p.y > KERB) return showCard(CARDS.church());
    if (S.fest && fest.onStage(p.x, p.z)) return nextAct();
    // a market stall: the food card
    if (marketOpen) {
      let best = null, bd = 2.6;
      for (const s of market.stalls) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < bd) (bd = d), (best = s);
      }
      if (best) return showFood(best.food);
    }
    // people and vehicles near the point
    const who = people.query(p.x, p.z, 1.6).filter((a) => a.visible !== false && !a.hidden)[0];
    if (who) return showPerson(who);
    const car = traffic.query(p.x, p.z, 1.2)[0];
    if (car) return showVehicle(car);
    if (onBridge(p.x, p.z)) return showCard(CARDS.bridge());
    // a building
    for (const s of city.shops) {
      const dx = p.x - s.x, dz = p.z - s.z, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      const u = dx * c - dz * sn, v = dx * sn + dz * c;
      if (Math.abs(u) < s.w / 2 + 0.8 && Math.abs(v) < s.d / 2 + 1.5) return showShop(s);
    }
    deselect();
  }
  function showShop(s) {
    sel = s;
    const kind = KIND[s.kind] || KIND.shop;
    const floorsK = ['楼层', 'Floors', 'အထပ်', 'ชั้น'];
    const sideK = ['位置', 'Where', 'နေရာ', 'ที่ตั้ง'];
    showCard({
      kicker: tr(kind),
      title: tr(s.name),
      sub: s.name.filter((n, i) => i < 3 && n && i !== ['zh', 'en', 'my'].indexOf(L())).slice(0, 2).join(' · '),
      meta: (s.floors ? metaRow(floorsK, num(s.floors)) : '') + metaRow(sideK, tr(SIDE[s.side === 'TH' || s.z > 214 ? 'TH' : 'MM'])),
      body: `<p>${esc(tr(ABOUT[s.kind] || ABOUT.shop))}</p>`,
      actions: [[['看近一点', 'Closer', 'နီးနီးကြည့်', 'ดูใกล้ ๆ'], () => lookAt(s.x, s.y + 3, s.z, 14)]],
    });
  }
  function showPerson(a) {
    sel = a;
    const k = a.look?.monk || a.outfit === 'monk' ? 'monk' : a.outfit === 'nun' ? 'nun' : PERSON[a.kind] ? a.kind : 'walk';
    const P = PERSON[k];
    showCard({
      kicker: tr(['人物', 'Person', 'လူ', 'ผู้คน']),
      title: tr(P.slice(0, 4)),
      body: `<p>${esc(tr(P.slice(4)))}</p>`,
      actions: [[['看近一点', 'Closer', 'နီးနီးကြည့်', 'ดูใกล้ ๆ'], () => lookAt(a.pos.x, a.pos.y + 1, a.pos.z, 30)]],
    });
  }
  function showVehicle(v) {
    sel = v;
    const actions = [];
    if (v.type === 'tuk' || v.type === 'moto') actions.push([['我来开三轮', 'Drive a tuk-tuk', 'သုံးဘီးကား မောင်းမည်', 'ขับตุ๊กตุ๊ก'], () => startDrive('self')]);
    showCard({
      kicker: tr(['交通', 'Traffic', 'ယာဉ်', 'การจราจร']),
      title: tr(VEH[v.type] || VEH.car),
      meta: metaRow(['速度', 'Speed', 'အမြန်နှုန်း', 'ความเร็ว'], `${num(Math.round(Math.abs(v.v) * 3.6))} km/h`) + metaRow(['行驶', 'Keeps', 'မောင်းဘက်', 'ขับชิด'], tr(v.pos.z > 211 ? ['靠左 · 泰国', 'Left · Thailand', 'ဘယ် · ထိုင်း', 'ซ้าย · ไทย'] : ['靠右 · 缅甸', 'Right · Myanmar', 'ညာ · မြန်မာ', 'ขวา · เมียนมาร์'])),
      actions,
    });
  }
  function showFood(key) {
    const F = FOODS[key];
    sel = { food: key };
    const LN = [['中文', 'zh'], ['English', 'en'], ['မြန်မာ', 'my']];
    showCard({
      kicker: tr(['夜市美食', 'Night market food', 'ညဈေး အစားအစာ', 'อาหารตลาดกลางคืน']),
      title: tr(F.n),
      dish: key,
      body: `<dl class="card-names">${LN.map(([n, l], i) => `<dt>${n}</dt><dd lang="${l}">${esc(F.n[i])}</dd>`).join('')}</dl><p style="margin-top:10px">${esc(tr(F.d))}</p>`,
    });
  }

  // ---- the 3D dish viewer
  const dishView = (() => {
    const cv = $('#dish');
    let r = null, sc, cam, obj = null, key = null, spin = 0.6, drag = null, ang = 0, tilt = 0.5;
    function init() {
      r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      r.setPixelRatio(Math.min(2, devicePixelRatio));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      sc = new THREE.Scene();
      sc.environment = scene.environment;
      sc.environmentIntensity = 0.6;
      sc.add(new THREE.HemisphereLight('#fff6e6', '#3a3024', 1.6));
      const d = new THREE.DirectionalLight('#ffffff', 2.4);
      d.position.set(2, 4, 3);
      sc.add(d);
      cam = new THREE.PerspectiveCamera(32, cv.width / cv.height, 0.05, 20);
      cv.addEventListener('pointerdown', (e) => ((drag = [e.clientX, e.clientY, ang, tilt]), cv.setPointerCapture(e.pointerId)));
      cv.addEventListener('pointermove', (e) => {
        if (!drag) return;
        ang = drag[2] + (e.clientX - drag[0]) * 0.012;
        tilt = clamp(drag[3] + (e.clientY - drag[1]) * 0.008, 0.05, 1.3);
      });
      const up = () => (drag = null);
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
    }
    return {
      show(k) {
        if (k === key) return;
        key = k;
        if (!k) return;
        if (!r) init();
        if (obj) sc.remove(obj);
        obj = foodModel(k);
        const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length();
        obj.position.sub(c);
        obj.scale.setScalar(1.6 / s);
        obj.position.multiplyScalar(1.6 / s);
        sc.add(obj);
      },
      update(dt) {
        if (!key || !r) return;
        if (!drag) ang += dt * spin;
        cam.position.set(Math.sin(ang) * Math.cos(tilt), Math.sin(tilt), Math.cos(ang) * Math.cos(tilt)).multiplyScalar(2.5);
        cam.lookAt(0, -0.05, 0);
        r.render(sc, cam);
      },
    };
  })();

  // hover: name of what is under the pointer (cheap: no raycast, only the ground plane)
  const tip = $('#tooltip');
  let downAt = null;
  canvas.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY, performance.now()]));
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || film || drive.active) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    if (moved < 6 && performance.now() - downAt[2] < 500) select(e.clientX, e.clientY);
    downAt = null;
  });

  // ---------------------------------------------------------------- film: 90 seconds in eight acts
  const capEl = $('#caption');
  const NUMS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const FILM = [
    { t: 0, h: [5.5, 7.0], wx: 'fog', v: () => V(LAKE.x, PAGODA.h, LAKE.z + 4, -30, 30, pd(170), true), v2: () => V(LAKE.x, PAGODA.h, LAKE.z + 4, 0, 52, pd(150), true), cap: ['黎明 · 雾中的心形湖', 'Daybreak: Rih Dil in the mist', 'မိုးသောက် · မြူထဲက ရိဒ်ကန်'] },
    { t: 11, h: [7.5, 9.5], wx: 'sun', v: () => V(STAIR.x, 20, STAIR.z0 - 10, 10, 10, pd(90), true), v2: () => V(RB.x, 14, RB.z, -30, 14, pd(85), true), cap: ['清晨 · 小镇醒来', 'Morning: the town wakes', 'နံနက် · မြို့နိုးလာ'] },
    { t: 22, h: [10, 12], wx: 'sun', v: () => V(CHURCH.x, 10, CHURCH.z - 6, 205, 18, pd(110), true), v2: () => V(CHURCH.x, 8, CHURCH.z - 20, 170, 12, pd(70), true), cap: ['上午 · 教堂的钟声', 'Late morning: the church bell', 'နံနက်ပိုင်း · ဘုရားကျောင်း ခေါင်းလောင်းသံ'] },
    { t: 33, h: [12.5, 14], wx: 'sun', drive: 'cross', v: () => V(0, 5, 150, 70, 26, 3.6), v2: () => V(0, 5, 200, 120, 22, 4.2), cap: ['正午 · 过提奥河去印度', 'Noon: across the Tiau to India', 'မွန်းတည့် · တီယိုမြစ်ဖြတ်၍ အိန္ဒိယသို့'] },
    { t: 44, h: [14.5, 16.4], wx: 'storm', wx2: 'sun', v: () => ({ ...home, target: home.target.clone(), el: 40 * deg, az: -10 * deg }), v2: () => V(-60, 10, 60, 20, 28, 1.8), cap: ['午后雷雨 · 雨后彩虹', 'An afternoon storm, then a rainbow', 'နေ့လည် မိုးကြိုး · ပြီးနောက် သက်တံ'] },
    { t: 55, h: [17, 18.7], wx: 'sun', v: () => V(LAKE.x, PAGODA.h + 3, LAKE.z + 22, 20, 14, pd(70), true), v2: () => V(LAKE.x, PAGODA.h, LAKE.z + 4, 40, 40, pd(160), true), cap: ['日落 · 湖光山色', 'Sunset over the lake', 'နေဝင် · ကန်ရှုခင်း'] },
    { t: 66, h: [19, 20.2], wx: 'drizzle', market: true, v: () => V(MARKET.x1 - 40, 3, MARKET.z, 90, 16, pd(55), true), v2: () => V(MARKET.x0 + 40, 2.5, MARKET.z, 95, 10, pd(42), true), cap: ['夜市 · 烟火人间', 'The night market comes alive', 'ညဈေး · အသက်ဝင်လာ'] },
    { t: 78, h: [20.5, 21.3], wx: 'sun', fest: true, v: () => V(fest.center.x, 3.5, fest.center.z, -135, 14, pd(19), true), v2: () => V(RB.x, 10, RB.z, 200, 20, pd(110), true), cap: ['节日之夜 · 钦山小镇', 'Festival night in the Chin hills', 'ပွဲတော်ည · ချင်းတောင်မြို့'] },
  ];
  const FILM_LEN = 90;
  function startFilm() {
    if (drive.active) drive.exit();
    closePops();
    deselect();
    film = { t: 0, act: -1, keep: { hour: time.hour, wx: S.wx, fest: S.fest, snow: S.snow, market: marketOpen, cam: { target: controls.target.clone(), ...camAngles(), zoom: Z, persp: camera === persp } } };
    if (S.snow) setSnow(0, true);
    controls.enabled = false;
    controls.autoRotate = false;
    document.body.classList.add('film');
    $('#leave').hidden = false;
    $('#leave').textContent = tr(['结束电影', 'End film', 'ရုပ်ရှင်ရပ်', 'จบภาพยนตร์']);
    wake();
    resize();
  }
  function stepFilm(dt) {
    film.t += dt;
    const t = film.t;
    let i = FILM.length - 1;
    while (i > 0 && FILM[i].t > t) i--;
    const A = FILM[i], end = i + 1 < FILM.length ? FILM[i + 1].t : FILM_LEN;
    const k = clamp((t - A.t) / (end - A.t), 0, 1);
    if (i !== film.act) {
      film.act = i;
      if (drive.active) drive.exit();
      setWeather(A.wx, true);
      if (A.market) setMarket(true, true);
      setFest(!!A.fest, true);
      if (A.fest) nextAct();
      flyTo(A.v(), i ? 2.4 : 0.01);
      film.second = false;
      capEl.hidden = false;
      capEl.style.animation = 'none';
      void capEl.offsetWidth;
      capEl.style.animation = '';
      capEl.querySelector('small').textContent = L() === 'zh' ? `第${'一二三四五六七八'[i]}幕` : L() === 'my' ? `အခန်း ${myNum(i + 1)}` : L() === 'th' ? `องก์ ${i + 1}` : `ACT ${NUMS[i]}`;
      capEl.querySelector('b').textContent = tr(A.cap);
      if (A.drive) setTimeout(() => film && film.act === i && (drive.tour(A.drive), (drive.state.cam = 2)), 1200);
    }
    if (!film.second && k > 0.45 && !drive.active) {
      film.second = true;
      if (A.wx2) setWeather(A.wx2, true);
      flyTo(A.v2(), (end - A.t) * 0.5);
    }
    time.hour = A.h[0] + (A.h[1] - A.h[0]) * k;
    if (t >= FILM_LEN) endFilm();
  }
  function endFilm() {
    if (!film) return;
    const f = film.keep;
    film = null;
    if (drive.active) drive.exit();
    document.body.classList.remove('film');
    $('#leave').hidden = true;
    capEl.hidden = true;
    time.hour = f.hour;
    setWeather(f.wx, true);
    setFest(f.fest, true);
    setMarket(f.market, true);
    if (f.snow) setSnow(f.snow, true);
    controls.enabled = true;
    flyTo({ ...f.cam, target: f.cam.target }, 1.6);
    resize();
  }
  $('#leave').addEventListener('click', endFilm);

  // ---------------------------------------------------------------- guide
  function guide() {
    const go = (v) => () => goView(v);
    showCard({
      kicker: tr(['导览', 'Guide', 'လမ်းညွှန်', 'แนะนำ']),
      title: tr(['心形湖 · 钦邦边境', 'Rih Dil, Chin State border', 'ရိဒ်ကန် · ချင်းပြည်နယ် နယ်စပ်']),
      sub: 'ရိဒ်ကန် · RIH DIL · RIHKHAWDAR',
      body: `<p>${esc(tr(['缅甸钦邦西部，提奥河边的小镇 Rihkhawdar，对岸是印度米佐拉姆邦。镇后的松林山上有一座心形的湖。拖动旋转，滚轮或双指缩放，点击湖、教堂、建筑、行人、车辆和河面看看会发生什么。', 'Rihkhawdar, a small town on the Tiau river in western Chin State, with Mizoram in India across the water, and a heart-shaped lake in the pine hills behind. Drag to turn, scroll or pinch to zoom, and click the lake, the church, buildings, people, vehicles or the river.', 'ချင်းပြည်နယ် အနောက်ပိုင်း တီယိုမြစ်ကမ်းရှိ ရိဒ်ခေါ်ဒါမြို့၊ တစ်ဖက်ကမ်းမှာ အိန္ဒိယ မီဇိုရမ်။ မြို့နောက် ထင်းရှူးတောင်ပေါ်တွင် နှလုံးသားပုံကန် ရှိသည်။']))}</p>`,
      actions: [
        [['心形湖', 'Rih Dil', 'ရိဒ်ကန်'], go('lake')],
        [['犀鸟环岛', 'Hornbill', 'အောင်လောင်းငှက်'], go('landmark')],
        [['边境桥', 'Border bridge', 'နယ်စပ်တံတား'], go('bridge')],
        [['教堂', 'Church', 'ဘုရားကျောင်း'], go('church')],
        [['开三轮车', 'Drive a tuk-tuk', 'သုံးဘီးကားမောင်း', 'ขับตุ๊กตุ๊ก'], () => startDrive('city')],
        [['看电影', 'Watch the film', 'ရုပ်ရှင်ကြည့်', 'ดูภาพยนตร์'], startFilm],
      ],
    });
  }

  // ---------------------------------------------------------------- images and models
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0 };
  let quality = saved.quality || (touch && Math.min(screen.width, screen.height) < 700 ? 'mid' : 'high');
  async function shot(width) {
    const btns = $$('[data-act^="shot"]');
    btns.forEach((b) => (b.disabled = true));
    toast(['正在渲染…', 'Rendering…', 'ပုံဖော်နေသည်…', 'กำลังเรนเดอร์…'], 12000);
    await new Promise((r) => setTimeout(r, 60));
    const W = width, Hh = Math.round((width * view.h) / view.w);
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
    renderer.shadowMap.needsUpdate = true;
    const keepRes = sky.uRes.value.clone();
    sky.uRes.value.set(W, Hh);
    try {
      for (let ty = 0; ty < n; ty++)
        for (let tx = 0; tx < n; tx++) {
          camera.setViewOffset(W, Hh, tx * tw, ty * th, tw, th);
          sky.uTile.value.set((tx * tw) / W, 1 - ((ty + 1) * th) / Hh, tw / W, th / Hh);
          pipe.render(look);
          ctx.drawImage(renderer.domElement, tx * tw, ty * th);
        }
    } finally {
      camera.clearViewOffset();
      sky.uTile.value.set(0, 0, 1, 1);
      sky.uRes.value.copy(keepRes);
      pipe.q = QUALITY[quality];
      pipe.scale = keep.scale;
      pipe.ceil = keep.ceil;
      resize();
    }
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    btns.forEach((b) => (b.disabled = false));
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    download(blob, `rih-${n > 1 ? '8k' : '4k'}-${stamp}.png`);
    toast(['截图已保存', 'Image saved', 'ဓာတ်ပုံ သိမ်းပြီး', 'บันทึกภาพแล้ว']);
  }
  async function glb(kind) {
    const btns = $$('[data-glb]');
    btns.forEach((b) => (b.disabled = true));
    toast(['正在导出模型…', 'Exporting the model…', 'မော်ဒယ် ထုတ်နေသည်…', 'กำลังส่งออกโมเดล…'], 20000);
    await new Promise((r) => setTimeout(r, 60));
    try {
      const sets = {
        landmark: [lm.group],
        pagoda: Object.values(pagoda.meshes),
        bridge: Object.values(bridge.meshes),
        all: [scene],
      };
      const blob = await exportGLB(sets[kind], `rih-${kind}`, kind === 'all' ? { water: { mesh: water.mesh, level: water.level } } : {});
      download(blob, `rih-${kind}.glb`);
      toast(['模型已保存', 'Model saved', 'မော်ဒယ် သိမ်းပြီး', 'บันทึกโมเดลแล้ว']);
    } catch (e) {
      console.error(e);
      toast(['导出失败', 'Export failed', 'ထုတ်၍ မရပါ', 'ส่งออกไม่สำเร็จ']);
    }
    btns.forEach((b) => (b.disabled = false));
  }
  $$('[data-glb]').forEach((b) => b.addEventListener('click', () => glb(b.dataset.glb)));

  // ---------------------------------------------------------------- sound
  const labelSound = () => $$('[data-pop="sound"]').forEach((b) => b.classList.toggle('on', audio.on));
  function wake() {
    if (audio.on || saved.muted) return;
    audio.setOn(true);
    audio.place(audioSpots());
    audio.setVolume(saved.volume ?? 0.7);
    for (const k of MIX) audio.setMix(k, saved.mix?.[k] ?? audio.mix[k]);
    labelSound();
  }
  function setMute(m) {
    save({ muted: m });
    if (m) audio.on && audio.setOn(false);
    else wake();
    $('[data-act="mute"]').classList.toggle('on', m);
    labelSound();
  }
  sliderOut('#volume', saved.volume ?? 0.7);
  $('#volume').addEventListener('input', (e) => {
    const v = e.target.value / 100;
    e.target.nextElementSibling.textContent = num(e.target.value);
    save({ volume: v });
    wake();
    audio.setVolume(v);
  });
  for (const k of MIX) {
    sliderOut(`#mix-${k}`, saved.mix?.[k] ?? audio.mix[k]);
    $(`#mix-${k}`).addEventListener('input', (e) => {
      const v = e.target.value / 100;
      e.target.nextElementSibling.textContent = num(e.target.value);
      save({ mix: { ...(saved.mix || {}), [k]: v } });
      wake();
      audio.setMix(k, v);
    });
  }
  // browsers only allow sound after a gesture: the first click anywhere starts it
  addEventListener('pointerdown', () => wake(), { once: true });
  addEventListener('keydown', () => wake(), { once: true });

  // ---------------------------------------------------------------- dock, pops, buttons
  function dockSlim() {
    dockEl.classList.toggle('slim', view.w < 1180 && view.w > 640);
  }
  function closePops() {
    $$('.pop').forEach((p) => (p.hidden = true));
    $$('[data-pop]').forEach((b) => b.classList.remove('open'));
    document.body.classList.remove('pop-open');
  }
  function openPop(name, btn) {
    const pop = $(`#pop-${name}`);
    const was = !pop.hidden;
    closePops();
    if (was) return;
    pop.hidden = false;
    btn.classList.add('open');
    document.body.classList.add('pop-open');
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = `${clamp(r.left + r.width / 2 - w / 2, 10, view.w - w - 10)}px`;
    pop.style.top = `${Math.max(10, r.top - h - 12)}px`;
  }
  $$('[data-pop]').forEach((b) => b.addEventListener('click', (e) => (e.stopPropagation(), openPop(b.dataset.pop, b))));
  canvas.addEventListener('pointerdown', closePops);
  $('#fold').addEventListener('click', () => (dockEl.classList.toggle('folded'), resize()));
  const setBare = (on) => (document.body.classList.toggle('bare', on), closePops(), resize());
  $('#hide').addEventListener('click', () => setBare(true));
  $('#show').addEventListener('click', () => setBare(false));
  $('#lang').addEventListener('click', () => nextLang());
  function setQuality(q) {
    quality = q;
    const Q = QUALITY[q];
    pipe.setQuality(Q);
    water.setQuality(Q);
    sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    fx.density = Q.density;
    traffic.setDensity(Q.cars);
    $$('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
    save({ quality: q });
  }
  $$('[data-q]').forEach((b) =>
    b.addEventListener('click', () => {
      const ks = Object.keys(QUALITY);
      // on phones only the current level shows: a tap moves on to the next one
      setQuality(view.w <= 640 && b.classList.contains('on') ? ks[(ks.indexOf(b.dataset.q) + 1) % ks.length] : b.dataset.q);
    }),
  );
  const ACT = {
    market: () => setMarket(!marketOpen),
    fest: () => setFest(!S.fest),
    act: nextAct,
        gong: () => (wake(), audio.gong(), toast(['当 —— 教堂的钟声', 'Dong: the church bell', 'ဒေါင် — ဘုရားကျောင်း ခေါင်းလောင်းသံ'])),
    cinema: startFilm,
    guide,
    rotate: () => {
      controls.autoRotate = !controls.autoRotate;
      $('[data-act="rotate"]').classList.toggle('on', controls.autoRotate);
    },
    persp: () => {
      usePersp(camera !== persp);
      save({ persp: camera === persp });
    },
    full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()),
    home: goHome,
    shot: () => shot(3840),
    shot8k: () => shot(7680),
    mute: () => setMute(!saved.muted),
  };
  $$('[data-act]').forEach((b) => b.addEventListener('click', () => ACT[b.dataset.act]?.()));
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => goView(b.dataset.view)));
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || drive.active) return;
    if (e.key === 'Escape') (film ? endFilm() : (closePops(), deselect()));
    if (e.key === 'h' || e.key === 'H') setBare(!document.body.classList.contains('bare'));
  });
  onLang(() => {
    showTime();
    showSpeed();
    if (sel?.food) showFood(sel.food);
    else deselect();
  });

  // ---------------------------------------------------------------- update
  let simT = 0, lastHour = time.hour;
  const tmpC = new THREE.Color();
  const tint = new THREE.Color();
  const fxW = { rain: 0, snow: 0, flake: 1, density: 1, mist: 0, fest: 0, smoke: 1, fallRate: 1 };
  const lp = new THREE.Vector3(), lf = new THREE.Vector3();
  let trailK = 0;
  function update(dt) {
    simT += dt;
    G.uTime.value = simT;
    if (time.anim) {
      const a = time.anim;
      a.t = Math.min(1, a.t + dt / a.dur);
      const k = a.t * a.t * (3 - 2 * a.t);
      time.hour = (((a.from + (a.to - a.from) * k) % 24) + 24) % 24;
      if (a.t >= 1) time.anim = null;
    } else if (time.playing && !film) time.hour = (time.hour + dt * hps()) % 24;
    if (film) stepFilm(dt);
    // the night market opens at 18:30 and packs up at 23:30
    const a0 = lastHour, a1 = time.hour;
    const crossed = (h) => (a1 >= a0 ? a0 < h && a1 >= h : a0 - a1 > 12 && (a0 < h || a1 >= h));
    if (!film) {
      if (crossed(18.5) && !marketOpen) setMarket(true);
      if (crossed(23.5) && marketOpen) setMarket(false);
    }
    lastHour = time.hour;
    showTime();
    stateAt(time.hour, cur);
    const night = cur.stars;

    // weather drifts toward what was asked for
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    const rainy = RAIN[S.wx] || 0;
    go('snow', SNOW_RATE[S.snow], 0.5);
    go('rain', rainy, 0.7);
    go('mist', S.wx === 'fog' ? 1 : Math.max(cur.mist * 0.5, rainy * 0.45, S.snow * 0.12), 0.45);
    go('over', Math.max(S.cover * 0.7, rainy ? 0.55 + rainy * 0.42 : 0, [0, 0.5, 0.65, 0.8, 0.92][S.snow], S.wx === 'fog' ? 0.35 : 0, S.wx === 'cloud' ? 0.6 : 0), 0.5);
    go('wind', 0.15 + S.wind * 1.6 + rainy * 0.35 + (S.snow === 4 ? 0.8 : 0), 0.4);
    go('fest', S.fest ? 1 : 0, 0.7);
    go('storm', S.wx === 'storm' ? 1 : 0, 0.6);
    wx.bowT = Math.max(0, wx.bowT - dt);
    go('bow', wx.bowT > 0 && rainy === 0 ? 1 : 0, 0.4);
    if (S.wx === 'storm' && (wx.bolt -= dt) < 0) {
      wx.bolt = 3 + Math.random() * 7;
      wx.flash = 1;
      audio.thunder(0.3 + Math.random() * 1.4, 0.6 + Math.random() * 0.4);
    }
    wx.flash = wx.flash > 0.02 ? Math.min(1, wx.flash * Math.exp(-dt * 7) * (Math.random() < 0.08 ? 1.8 : 1)) : 0;
    // snow builds up and melts
    const cap = SNOW_CAP[S.snow] * (0.5 + SN.depth * 0.5);
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.012 + 0.03 * wx.snow) * (0.5 + SN.amount) * (wx.snow > 0.05 ? 1 : 0));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.01 + SN.melt * 0.09 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    G.uSnowDepth.value = 0.25 + SN.depth * 0.75;
    go('wet', rainy ? 0.55 + rainy * 0.45 : wx.cover > 0.05 && S.snow === 0 ? 0.5 : 0, rainy ? 0.5 : 0.08);
    G.uWet.value = wx.wet;
    G.uPuddle.value = clamp(wx.wet * 1.2 - 0.3, 0, 1) * (rainy > 0.5 ? 1 : 0.6);
    const wa = -0.2 + Math.sin(simT * 0.07) * 0.35;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(simT * 0.43) * Math.sin(simT * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);

    // light
    const over = wx.over;
    sunDir(cur.az + 90, cur.el, sun.position).multiplyScalar(600);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.75);
    sun.intensity = cur.sunI * (1 - over * 0.72);
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b9c9e2').multiplyScalar(0.35 + cur.hemiI * 0.4), over * 0.6);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.35 * (1 - night)) + wx.flash * 2.2;
    scene.environmentIntensity = cur.env * (1 - over * 0.15);
    G.uWin.value = cur.win + over * 0.12 * (1 - night);
    G.uLamp.value = Math.max(cur.lamp, over * 0.5 * (1 - cur.sunI / 5));
    G.uSign.value = Math.min(1, cur.sign + over * 0.3);
    G.uGold.value = cur.gold;
    look.bloom = cur.bloom;
    look.exposure = cur.exp;
    look.cold = Math.min(0.6, wx.cover * 0.5 + wx.snow * 0.2);
    look.time = simT;
    cur.sunDir = sun.position.clone().normalize();

    // sky
    for (const k of ['Top', 'Mid', 'Bot', 'Cloud', 'Ridge', 'Haze']) sky['u' + k].value.copy(cur[k.toLowerCase()]);
    sky.uStars.value = cur.stars;
    sky.uMoon.value = cur.moon;
    sky.uDisc.value = cur.disc * (1 - cur.stars);
    sky.uSx.value = cur.sx;
    sky.uSy.value = cur.sy;
    sky.uMist.value = Math.max(cur.mist, wx.mist);
    sky.uOver.value = over;
    sky.uGrey.value.set('#8794a6').lerp(tmpC.set('#3d4658'), wx.storm);
    sky.uTime.value = simT;
    sky.uAz.value = camAngles().az / Math.PI;
    sky.uBow.value = wx.bow * (1 - night) * (cur.sunI > 1.5 ? 1 : 0) * (1 - wx.rain);
    sky.uFlash.value.multiplyScalar(Math.exp(-dt * 5));
    if (wx.flash > 0.02) sky.uFlash.value.setRGB(0.75, 0.82, 1).multiplyScalar(wx.flash * 0.55);

    // the town
    water.U.uRain && (water.U.uRain.value = wx.rain);
    water.U.uMist && (water.U.uMist.value = wx.mist);
    water.U.uSnow && (water.U.uSnow.value = wx.cover);
    water.update(dt, cur);
    bridge.update();
    market.update(dt);
    fest.update(dt, wx.fest, cur.lamp);
    traffic.update(dt, { night: cur.lamp });
    people.update(dt, { rain: wx.rain, night, market: market.open, fest: wx.fest });
    drive.update(dt);
    pool.render([...traffic.lights, ...drive.lights()], { lamp: G.uLamp.value, sign: G.uSign.value, gold: G.uGold.value, head: Math.max(cur.lamp, over * 0.6) });
    tint.copy(hemi.color).multiplyScalar(hemi.intensity * 0.55).add(tmpC.copy(sun.color).multiplyScalar(sun.intensity * 0.2));
    fxW.rain = wx.rain;
    fxW.snow = wx.snow;
    fxW.flake = 0.5 + SN.flake * 1.6;
    fxW.density = 0.35 + SN.amount * 0.65;
    fxW.fallRate = 0.35 + SN.fall * 1.3;
    fxW.mist = wx.mist;
    fxW.fest = wx.fest;
    fx.update(dt, fxW, tint);
    if (fx.birds) fx.birds.visible = cur.sunI > 0.8 && wx.rain < 0.5;
    // footprints and tyre tracks while there is snow on the ground
    if (wx.cover > 0.05 && (trailK += dt) > 0.12) {
      trailK = 0;
      let i = 0;
      for (const a of people.agents) if (!a.ride && !a.hidden && (i++ & 1) === 0 && a.speed > 0.1) trails.stamp(a.pos.x, a.pos.z, 0.32);
      for (const v of traffic.veh) if (!v.hidden && Math.abs(v.v) > 0.3) trails.stamp(v.pos.x, v.pos.z, v.type === 'moto' ? 0.35 : 0.9);
      if (drive.active) trails.stamp(drive.state.pos.x, drive.state.pos.z, 0.8);
      trails.flush();
    } else if (wx.cover < 0.02 && trailK !== -1) {
      trails.flush(true);
      trailK = -1;
    }
    // sound: the listener stands a little in front of the camera
    lf.copy(controls.target).sub(camera.position).normalize();
    lp.copy(controls.target).addScaledVector(lf, -(camera === ortho ? 260 / Z : Math.min(80, PD / Z)));
    riverX = clamp(lp.x, -280, 280);
    if (audio.on) {
      audio.place({ river: [riverX, 0, riverZ(riverX)] });
      audio.listen(lp, lf);
      audio.update(dt, { night, rain: wx.rain, wind: wx.wind, storm: wx.storm, fest: wx.fest, market: market.open * (cur.lamp > 0.3 ? 1 : 0.4), drive: drive.active, speed: drive.state.v, flow: RV.flow, chant: 1 - night * 0.5 });
    }
    // driving readout
    if (drive.active) $('#kmh').textContent = num(Math.round(Math.abs(drive.state.v) * 3.6));
    dishView.update(dt);
  }

  // ---------------------------------------------------------------- go
  setQuality(quality);
  if (saved.persp) usePersp(true);
  resize();
  addEventListener('resize', resize);
  new ResizeObserver(resize).observe(dockEl);
  labelWeather();
  setPlaying(true);
  showTime();
  await step(1);
  $('#loading').classList.add('done');
    setTimeout(() => toast(['17:30 的心形湖：山雾漫过松林，小镇亮起灯火', 'Rih Dil at 17:30: mist over the pines, the town lights coming on', 'ညနေ ၅:၃၀ ရိဒ်ကန်- ထင်းရှူးတောပေါ် မြူဆိုင်း၊ မြို့မီးများ လင်း'], 4200), 900);
  let last = performance.now(), frames = 0, acc = 0;
  function tick(now) {
    const ms = now - last;
    last = now;
    const dt = Math.min(0.1, ms / 1000);
    update(dt);
    stepCamera(dt);
    pipe.render(look);
    pipe.adapt(ms);
    acc += ms;
    if (++frames % 30 === 0) {
      $('#fps').textContent = num(Math.round(30000 / acc));
      acc = 0;
    }
  }
  renderer.setAnimationLoop(tick);
  window.diorama = { film: () => film, scene, camera: () => camera, controls, time, S, wx, pipe, look, drive, traffic, people, market, water, fest, fx, audio, goView, startFilm, setWeather, setSnow, setFest, setMarket, startDrive, select, setQuality, glb, shot, usePersp, flyTo, VIEWS };
}

boot().catch((e) => {
  console.error(e);
  const p = $('#loading p');
  if (p) p.textContent = `出错了 / Error: ${e.message}`;
});
