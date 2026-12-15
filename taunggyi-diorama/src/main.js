// Scene assembly, camera rig, 24-hour time, weather, the cards, views, film, export and main loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { G } from './voxel.js';
import { buildTerrain, TEMPLE, FIELD, POND, SHRINE, PLAZA, HOUSES, STAIR, terrainY } from './terrain.js';
import { buildTemple } from './temple.js';
import { buildVillage } from './village.js';
import { LightMap } from './lightmap.js';
import { Balloons, TYPES } from './balloons.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { stateAt, newState, sunDir, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Ambience, MIX } from './audio.js';
import { tr, nextLang, onLang, lang, myNum } from './i18n.js';
import { PEOPLE, ROLES, STATUS, GREET, BEASTS, BALLOON, GUIDE } from './data.js';
import { exportVox, download } from './export.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp;
const deg = Math.PI / 180;
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- loading
const bar = $('.bar span');
const note = $('#loading p');
const step = (p, text) => {
  bar.style.width = `${p}%`;
  note.textContent = tr(text);
  // yield so the bar paints; the timer keeps background tabs loading too
  return new Promise((r) => setTimeout(r, 20));
};

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = true;
  const scene = new THREE.Scene();

  await step(8, ['铺设掸邦高原…', 'Laying out the Shan plateau…', 'ရှမ်းကုန်းပြင်မြင့်ကို ခင်းနေသည်…']);
  const terrain = buildTerrain(scene);
  await step(34, ['雕刻苏拉穆尼寺…', 'Carving Sulamuni Temple…', 'စူဠာမုနိဘုရားကို ထုလုပ်နေသည်…']);
  const temple = buildTemple(scene);
  await step(60, ['种下松林与村庄…', 'Planting pines and villages…', 'ထင်းရှူးပင်များနှင့် ရွာများကို ဖန်တီးနေသည်…']);
  const village = buildVillage(scene);
  await step(78, ['准备热气球…', 'Preparing the balloons…', 'မီးပုံးပျံများကို ပြင်ဆင်နေသည်…']);
  const balloons = new Balloons(scene);
  await step(88, ['邀请僧侣与游客…', 'Inviting monks and visitors…', 'ရဟန်းများနှင့် ခရီးသည်များကို ဖိတ်ခေါ်နေသည်…']);
  const before = new Set(scene.children);
  const fx = new Fx(scene, { censers: temple.censers, chimneys: village.chimneys, trees: village.trees });
  const crowd = new Crowd(scene, fx);
  const sky = buildSky(scene);
  const effects = new Set(scene.children.filter((o) => !before.has(o))); // never exported
  const lm = new LightMap(renderer, village.lights);
  scene.environment = makeEnv(renderer);
  await step(96, ['点亮灯火…', 'Lighting the lamps…', 'မီးများ ထွန်းညှိနေသည်…']);

  // the people, in the order the crowd made them, then the animals
  const humans = crowd.actors.filter((a) => !a.beast && a.mode !== 'fly');
  humans.forEach((a, i) => (a.who = PEOPLE[i]));
  for (const a of humans) if (a.who?.role === 'novice') a.s *= 0.8;
  const beasts = crowd.actors.filter((a) => a.beast && a.mode === 'roam');

  // ---------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -186, right: 186, top: 186, bottom: -186, near: 40, far: 720 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.45;
  sun.shadow.radius = 1.6;
  sun.target.position.set(0, 40, 0);
  scene.add(hemi, sun, sun.target);

  // a little flame-coloured diamond over whatever is selected
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.75, 0.12) }));
  marker.scale.y = 1.5;
  marker.visible = false;
  scene.add(marker);
  effects.add(marker);

  // ---------------------------------------------------------------- camera
  const ISO = Math.atan(1 / Math.SQRT2); // 35.264 degrees
  const DIST = 520;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 60, 1000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.6;
  controls.enableZoom = false; // zoom is handled below with its own damping
  controls.autoRotateSpeed = 0.7;
  controls.minPolarAngle = 6 * deg;
  controls.maxPolarAngle = 86 * deg;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  const home = { target: new THREE.Vector3(0, 38, 0), az: 45 * deg, el: ISO, zoom: 1 };
  const view = { w: 1, h: 1, halfW: 1, halfH: 1 };
  let zoomGoal = 1;
  let fly = null;
  let follow = null;
  const setCam = (target, az, el) => {
    controls.target.copy(target);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(DIST).add(target);
    camera.lookAt(target);
  };
  setCam(home.target, home.az, home.el);
  const camAngles = () => {
    const o = camera.position.clone().sub(controls.target);
    return { az: Math.atan2(o.x, o.z), el: Math.asin(clamp(o.y / o.length(), -1, 1)) };
  };

  const pipe = new Pipeline(renderer, scene, camera);
  const dockEl = $('#dock');
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    Object.assign(view, { w, h });
    const atHome = !fly && !follow && Math.abs(zoomGoal - 1) < 0.01 && controls.target.distanceTo(home.target) < 0.5;
    // keep the slab, the spire and the balloon layer clear of the dock on any aspect ratio
    // with the interface hidden the hill sits in the middle of the window
    const dock = document.body.classList.contains('bare') || film ? 50 : clamp(h - dockEl.getBoundingClientRect().top, 90, h * 0.4);
    const needH = 306, needW = 372;
    const upp = Math.max(needH / (h - dock * 0.85), needW / w);
    view.halfH = (h * upp) / 2;
    view.halfW = (w * upp) / 2;
    home.target.y = 40 - (dock * upp * (w < h ? 0.24 : 0.5)) / Math.cos(ISO);
    if (atHome) {
      const a = camAngles();
      setCam(home.target, a.az, a.el);
    }
    camera.left = -view.halfW;
    camera.right = view.halfW;
    camera.top = view.halfH;
    camera.bottom = -view.halfH;
    camera.updateProjectionMatrix();
    pipe.resize(w, h);
    sky.uRes.value.set(w, h);
    dockSlim();
  }

  // smooth flights between views
  function flyTo({ target, az, el, zoom }, dur = 1.8) {
    const a = camAngles();
    let daz = (az ?? a.az) - a.az;
    daz = Math.atan2(Math.sin(daz), Math.cos(daz));
    fly = { t: 0, dur, t0: controls.target.clone(), t1: target.clone(), az0: a.az, daz, el0: a.el, el1: el ?? a.el, z0: camera.zoom, z1: zoom ?? camera.zoom };
    zoomGoal = fly.z1;
    controls.enabled = false;
  }
  const fv = new THREE.Vector3();
  function stepCamera(dt) {
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.dur);
      const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      if (follow && !follow.gone()) fly.t1.copy(follow.pos(fv));
      setCam(new THREE.Vector3().lerpVectors(fly.t0, fly.t1, k), fly.az0 + fly.daz * k, fly.el0 + (fly.el1 - fly.el0) * k);
      camera.zoom = fly.z0 * Math.pow(fly.z1 / fly.z0, k);
      camera.updateProjectionMatrix();
      if (fly.t >= 1) {
        fly = null;
        controls.enabled = !film;
      }
      return;
    }
    if (follow) {
      if (follow.gone()) stopFollow(true);
      else {
        const d = follow.pos(fv).sub(controls.target).multiplyScalar(Math.min(1, dt * 3));
        controls.target.add(d);
        camera.position.add(d);
        // a monk walking round the temple is watched from outside the circle, never through the walls
        if (follow.swing) {
          const a = camAngles(), want = follow.swing();
          const daz = Math.atan2(Math.sin(want - a.az), Math.cos(want - a.az));
          setCam(controls.target.clone(), a.az + daz * Math.min(1, dt * 1.2), a.el);
        }
      }
    }
    if (Math.abs(zoomGoal - camera.zoom) > 0.0005) {
      const z0 = camera.zoom;
      camera.zoom += (zoomGoal - z0) * Math.min(1, dt * 9);
      if (zoomAt && !follow) {
        const k = 1 / z0 - 1 / camera.zoom;
        const d = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(zoomAt.x * view.halfW * k);
        d.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), zoomAt.y * view.halfH * k);
        controls.target.add(d);
        camera.position.add(d);
      }
      camera.updateProjectionMatrix();
    }
    // keep the model in reach
    const t = controls.target, c = new THREE.Vector3(clamp(t.x, -130, 130), clamp(t.y, -20, 190), clamp(t.z, -130, 130)).sub(t);
    if (c.lengthSq() > 0) t.add(c), camera.position.add(c);
    controls.update(dt);
  }
  let zoomAt = null;
  const zoomBy = (f) => (zoomGoal = clamp(zoomGoal * f, 0.6, 14));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (fly || film) return;
    zoomAt = { x: (e.clientX / view.w) * 2 - 1, y: 1 - (e.clientY / view.h) * 2 };
    zoomBy(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0016));
  }, { passive: false });

  // ---------------------------------------------------------------- time
  const time = { hour: 17.5, playing: true, speed: 22, anim: null };
  {
    const sc = { dawn: 6.5, day: 12, noon: 12, dusk: 17.5, night: 20 }[params.get('scene')];
    const h = Number(params.get('hour'));
    if (sc) time.hour = sc;
    if (params.has('hour') && h >= 0 && h <= 24) time.hour = h;
  }
  const hps = () => (time.speed / 100) ** 2 * 1.2; // game hours per real second
  /** jump, or glide forward to an hour */
  function setHour(h, glide = false) {
    h = ((h % 24) + 24) % 24;
    if (!glide) {
      time.anim = null;
      time.hour = h;
      return;
    }
    let to = h;
    while (to < time.hour) to += 24;
    if (to - time.hour > 12) to -= 24; // go back rather than round the clock
    time.anim = { from: time.hour, to, t: 0, dur: clamp(Math.abs(to - time.hour) * 0.18, 0.6, 1.8) };
  }
  const hourEl = $('#hour'), nowEl = $('#now'), playEl = $('#play');
  function setPlaying(on) {
    time.playing = on;
    playEl.classList.toggle('paused', !on);
  }
  let shownMin = -1;
  function showTime() {
    const m = Math.floor(time.hour * 60) % 1440;
    if (m === shownMin) return;
    shownMin = m;
    const s = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    nowEl.textContent = lang === 'my' ? myNum(s) : s;
    if (document.activeElement !== hourEl) hourEl.value = time.hour.toFixed(2);
    $$('[data-hour]').forEach((b) => b.classList.toggle('on', Math.abs(time.hour - Number(b.dataset.hour)) < 0.75));
  }
  hourEl.addEventListener('input', () => setHour(Number(hourEl.value)));
  const speedEl = $('#speed');
  const showSpeed = () => ($('#speedOut').textContent = time.speed ? `${(hps() * 60).toFixed(time.speed < 30 ? 1 : 0)}h/min` : '—');
  speedEl.addEventListener('input', () => {
    time.speed = Number(speedEl.value);
    showSpeed();
  });
  playEl.addEventListener('click', () => setPlaying(!time.playing));

  // ---------------------------------------------------------------- weather
  const S = { wx: 'sun', snow: 0, fest: false, wind: 0.3, cover: 0.2 };
  const cur = newState();
  stateAt(time.hour, cur);
  const wx = { snow: 0, rain: 0, mist: cur.mistBase, over: 0, wind: 0.7, fest: 0, cover: 0, bow: 0, flash: 0, bolt: 2, lantern: 0, lanternT: 0, bell: 0, storm: 0 };
  const RATE = [0, 0.2, 0.52, 1];
  const COVER = [0, 0.56, 0.86, 1];
  const WX = {
    sun: ['晴朗的高原天空', 'Clear highland sky', 'ကောင်းကင် ကြည်လင်'],
    cloud: ['云层压低了山头', 'Clouds settle on the hills', 'တိမ်များ တောင်ပေါ် ဆင်းလာသည်'],
    fog: ['山间起了浓雾', 'Mist rolls over the hills', 'တောင်ကြားတွင် မြူထူထပ်လာသည်'],
    rain: ['下雨了，行人撑起了伞', 'Rain, and the umbrellas go up', 'မိုးရွာ၍ ထီးများ ဖွင့်ကြသည်'],
    storm: ['雷雨来了', 'A thunderstorm rolls in', 'မိုးကြိုးမုန်တိုင်း ရောက်လာသည်'],
    bow: ['雨后出了彩虹', 'A rainbow after the rain', 'မိုးတိတ်ပြီး သက်တံ ထွက်သည်'],
    gust: ['高原大风', 'A strong wind over the plateau', 'ကုန်းမြင့်ပေါ်တွင် လေပြင်းတိုက်သည်'],
  };
  function setWind(v) {
    S.wind = v;
    for (const id of ['#wind', '#wind2']) {
      $(id).value = Math.round(v * 100);
      $(id).nextElementSibling.textContent = Math.round(v * 100);
    }
  }
  function setCover(v) {
    S.cover = v;
    $('#cover').value = Math.round(v * 100);
    $('#cover').nextElementSibling.textContent = Math.round(v * 100);
  }
  function labelWeather() {
    $$('[data-wx]').forEach((b) => {
      const k = b.dataset.wx;
      b.classList.toggle('on', k === 'snow' ? S.snow > 0 : k === S.wx && (k !== 'sun' || !!b.closest('.pop')));
    });
    $$('[data-snow]').forEach((b) => b.classList.toggle('on', Number(b.dataset.snow) === S.snow));
    $('[data-pop="weather"]').classList.toggle('on', S.wx !== 'sun');
    $('[data-pop="snow"]').classList.toggle('on', S.snow > 0);
  }
  function setWeather(k, quiet = false) {
    if (k === 'snow') return setSnow(S.snow ? 0 : 2);
    if (k === S.wx && k !== 'sun') k = 'sun'; // a second press turns it off
    S.wx = k;
    if ((k === 'rain' || k === 'storm') && S.snow) setSnow(0, true);
    if (k === 'cloud') setCover(Math.max(S.cover, 0.75));
    if (k === 'sun' && S.cover > 0.5) setCover(0.2);
    if (k === 'gust') setWind(0.9);
    else if (k === 'storm') setWind(Math.max(S.wind, 0.6));
    else if (S.wind > 0.8) setWind(0.3);
    if (k === 'storm') wx.bolt = 0.8;
    if (!quiet) {
      if (k === 'bow' && cur.stars > 0.5) toast(['彩虹要等白天才看得见', 'A rainbow needs daylight', 'သက်တံကို နေ့ခင်းမှသာ မြင်ရသည်']);
      else toast(WX[k]);
    }
    labelWeather();
  }
  function setSnow(n, quiet = false) {
    S.snow = n;
    if (n && (S.wx === 'rain' || S.wx === 'storm' || S.wx === 'bow')) S.wx = 'sun';
    if (!quiet)
      toast([
        ['雪停了，积雪开始融化', 'The snow stops and starts to melt', 'နှင်းရပ်၍ အရည်ပျော်စ ပြုသည်'],
        ['小雪飘落', 'Light snow', 'နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞', 'Snow is falling', 'နှင်းကျနေသည်'],
        ['大雪，冰雪佛国', 'Heavy snow over the temple', 'ဘုရားပေါ် နှင်းထူထပ်စွာကျ'],
      ][n]);
    labelWeather();
  }
  $('#wind').addEventListener('input', (e) => setWind(e.target.value / 100));
  $('#wind2').addEventListener('input', (e) => setWind(e.target.value / 100));
  $('#cover').addEventListener('input', (e) => setCover(e.target.value / 100));

  // ---------------------------------------------------------------- festival, lanterns, fireworks, bell
  const audio = new Ambience();
  const fw = { next: 1, launch: 0, n: 0, volley: 0 };
  const FW = ['#ff3a2a', '#ffb52e', '#2fb4ff', '#5cf06a', '#ff4fc8', '#ffe9b8', '#8a63ff'].map((c) => new THREE.Color(c));
  function firework() {
    const a = Math.random() * 6.28, r = 45 + Math.random() * 70;
    const c = FW[Math.floor(Math.random() * FW.length)];
    fx.burst(Math.sin(a) * r, 118 + Math.random() * 38, Math.cos(a) * r, c, 22 + Math.random() * 16);
    sky.uFlash.value.copy(c).multiplyScalar(0.05);
    audio.boom();
  }
  function festival(dt) {
    fw.launch -= dt;
    if (S.fest && fw.launch <= 0 && balloons.count < balloons.cap) {
      balloons.spawn();
      audio.burner();
      fw.launch = 2.2;
    }
    fw.next -= dt;
    if (fw.next <= 0 && (S.fest || fw.volley > 0)) {
      fw.next = S.fest ? (fw.n++ % 5 === 4 ? 2.6 : 0.35 + Math.random() * 0.9) : 0.28 + Math.random() * 0.4;
      if (fw.volley > 0) fw.volley--;
      firework();
    }
  }
  function setFest(on, quiet = false) {
    S.fest = on;
    balloons.cap = on ? 22 : 15;
    balloons.min = on ? 18 : 10;
    fw.next = 0.8;
    fw.launch = 0;
    if (on) {
      // the fire-balloons fly after dark; the clock still runs and can be moved
      if (time.hour > 6 && time.hour < 18.4) setHour(19.6, true);
      if (!quiet) toast(['热气球节开始：天灯、烟花和鼓乐', 'The balloon festival begins: lanterns, fireworks and drums', 'မီးပုံးပျံပွဲတော် စတင်ပြီ'], 3000);
    } else for (const b of balloons.list.filter((x) => x.state === 'cruise' && !x.followed).slice(0, Math.max(0, balloons.count - 13))) (b.state = 'leave'), (b.t = 0);
    $$('[data-act="fest"]').forEach((b) => b.classList.toggle('on', on));
  }
  function lanterns() {
    wx.lanternT = 45;
    for (let i = 0; i < 4; i++) setTimeout(() => audio.lantern(), i * 500);
    toast(['一盏盏天灯飘向夜空', 'Sky lanterns drift up into the dark', 'မီးပုံးငယ်များ ကောင်းကင်သို့ လွင့်တက်သည်']);
    $$('[data-act="lanterns"]').forEach((b) => b.classList.add('on'));
  }
  function fireworks() {
    fw.volley = 9;
    fw.next = 0;
    toast(['烟花在山顶上空绽放', 'Fireworks burst above the hill', 'တောင်ပေါ်တွင် မီးပန်းများ ပွင့်သည်']);
  }
  function bell() {
    audio.bell();
    wx.bell = 1;
    toast(['寺钟敲响三下，声音传遍山谷', 'The temple bell rings three times across the valley', 'ဘုရားခေါင်းလောင်း သုံးချက် တီးသံ ချိုင့်ဝှမ်းတစ်လျှောက် ပျံ့သည်']);
  }

  // ---------------------------------------------------------------- update
  let simT = 0;
  let quality = 'high';
  const tmpC = new THREE.Color();
  const fxState = { tint: new THREE.Color(), mistCol: new THREE.Color() };
  let lodHi = null;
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
    if (film) film.hourAt?.();
    showTime();
    stateAt(time.hour, cur);
    const night = cur.stars;

    // weather drifts toward what was asked for
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    const rainy = S.wx === 'rain' || S.wx === 'storm';
    go('snow', RATE[S.snow], 0.5);
    go('rain', rainy ? (S.wx === 'storm' ? 1 : 0.8) : 0, 0.8);
    go('mist', S.wx === 'fog' ? 1 : Math.max(cur.mistBase * (S.wx === 'gust' ? 0.4 : 1), S.snow ? 0.46 : 0, rainy ? 0.5 : 0), 0.45);
    go('over', Math.max(S.cover * 0.7, rainy ? (S.wx === 'storm' ? 0.97 : 0.86) : 0, [0, 0.5, 0.72, 0.9][S.snow], S.wx === 'fog' ? 0.34 : 0), 0.5);
    go('wind', 0.2 + S.wind * 1.5 + (rainy ? 0.4 : 0) + S.snow * 0.22, 0.4);
    go('fest', S.fest ? 1 : 0, 0.7);
    go('bow', S.wx === 'bow' ? 1 : 0, 0.5);
    go('storm', S.wx === 'storm' ? 1 : 0, 0.6);
    wx.lanternT = Math.max(0, wx.lanternT - dt);
    if (!wx.lanternT) $$('[data-act="lanterns"].on').forEach((b) => b.classList.remove('on'));
    go('lantern', Math.max(wx.fest, wx.lanternT > 2 ? 1 : 0), 0.6);
    // lightning
    if (S.wx === 'storm' && (wx.bolt -= dt) < 0) {
      wx.bolt = 3 + Math.random() * 7;
      wx.flash = 1;
      audio.thunder(0.3 + Math.random() * 1.4, 0.6 + Math.random() * 0.4);
    }
    wx.flash = wx.flash > 0.02 ? Math.min(1, wx.flash * Math.exp(-dt * 7) * (Math.random() < 0.08 ? 1.8 : 1)) : 0;
    wx.bell *= Math.exp(-dt * 0.5);
    // snow builds up over ~20-40 s and melts in ~18 s (quicker in rain)
    const cap = COVER[S.snow];
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.018 + 0.034 * wx.snow) * (wx.snow > 0.05 ? 1 : 0));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.055 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    G.uWet.value += ((rainy ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : 0) - G.uWet.value) * (1 - Math.exp(-dt * 0.4));
    const wa = -0.1 + Math.sin(simT * 0.07) * 0.35;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(simT * 0.43) * Math.sin(simT * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);

    // light
    const over = wx.over;
    sunDir(cur.az, cur.el, sun.position).multiplyScalar(340).add(sun.target.position);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.75);
    sun.intensity = cur.sunI * (1 - over * 0.74);
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b9c9e2').multiplyScalar(0.35 + cur.hemiI * 0.4), over * 0.6);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.35 * (1 - night)) + wx.flash * 2.2;
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value;
    E[1] = 0.4 + cur.lamp * 2.4 + over * 0.5;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.15 + over * 0.3 + wx.bell * 0.9;
    E[5] = 2.8;
    G.uLampPow.value = cur.lamp * (1 + 0.25 * wx.fest) + over * 0.12;
    G.uFlood.value = cur.flood * 1.25;
    balloons.glow = cur.glow + over * 0.18;

    // sky
    sky.uTop.value.copy(cur.top);
    sky.uMid.value.copy(cur.mid);
    sky.uBot.value.copy(cur.bot);
    sky.uCloud.value.copy(cur.cloud);
    sky.uStars.value = cur.stars;
    sky.uMoon.value = cur.moon;
    sky.uDisc.value = cur.disc * (1 - cur.stars);
    sky.uSx.value = cur.sx;
    sky.uSy.value = cur.sy;
    sky.uOver.value = over;
    sky.uGrey.value.set('#8794a6').lerp(tmpC.set('#3d4658'), wx.storm);
    sky.uTime.value = simT;
    sky.uAz.value = camAngles().az / Math.PI;
    sky.uBow.value = wx.bow * (1 - night) * (1 - wx.rain) * (1 - Math.min(1, wx.cover * 2));
    sky.uFlash.value.multiplyScalar(Math.exp(-dt * 5));
    if (wx.flash > 0.02) sky.uFlash.value.setRGB(0.75, 0.82, 1).multiplyScalar(wx.flash * 0.55);

    // movers
    lm.begin();
    balloons.update(dt, simT, wx.wind, lm);
    const dark = 1 - over * 0.12;
    fxState.snow = wx.snow;
    fxState.rain = wx.rain;
    fxState.mist = wx.mist;
    fxState.cloud = over * 0.75;
    fxState.wind = wx.wind;
    fxState.tint.copy(cur.tint).multiplyScalar(dark * (1 - night * 0.15));
    fxState.mistCol.copy(cur.mist).lerp(tmpC.set('#cfd9e8').multiplyScalar(1 - cur.stars * 0.72), over * 0.5).multiplyScalar(1 - cur.stars * 0.35);
    fxState.flies = cur.flies * (1 - Math.min(1, wx.rain + wx.cover * 1.4));
    fxState.lanterns = wx.lantern;
    fx.update(dt, fxState, lm);
    crowd.update(dt, simT, wx);
    festival(dt);
    lm.render();
    audio.update(dt, { night, rain: wx.rain, wind: wx.wind, snow: wx.snow, fest: wx.fest });

    village.drifts.visible = wx.cover > 0.24;
    // tree detail follows the zoom level (the camera is orthographic)
    const hi = camera.zoom * (view.h / (view.halfH * 2)) > QUALITY[quality].lod * 3;
    if (hi !== lodHi) {
      lodHi = hi;
      for (const l of village.lod) (l.hi.visible = hi), (l.lo.visible = !hi);
    }
    // the marker floats over the selection
    const m = sel ? markAt(sel, fv) : null;
    marker.visible = !!m && !film;
    if (m) {
      const k = clamp(5 / camera.zoom, 1.1, 3.2);
      marker.position.copy(m).y += 1.6 * k + Math.sin(simT * 3) * 0.35 * k;
      marker.rotation.y = simT * 1.6;
      marker.scale.setScalar(k).y *= 1.5;
    }
  }

  // ---------------------------------------------------------------- toast
  const toastEl = $('#toast');
  let toastT = 0;
  function toast(t, ms = 2600) {
    toastEl.textContent = Array.isArray(t) ? tr(t) : t;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---------------------------------------------------------------- places
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const KIND = {
    temple: ['寺庙建筑', 'Temple architecture', 'ဘုရားဗိသုကာ'],
    town: ['东枝城镇', 'Taunggyi town', 'တောင်ကြီးမြို့'],
    nature: ['掸邦高原', 'Shan plateau', 'ရှမ်းကုန်းပြင်မြင့်'],
    fest: ['点灯节', 'Festival of lights', 'တန်ဆောင်တိုင်'],
  };
  const SPOTS = [
    { id: 'porch', k: 'temple', b: box(-12, 48, 2, 12, 66, 12), at: [0, 58, 8], z: 7, el: 16, az: 14, zh: '白色拱门与主佛', en: 'White porch and main Buddha', my: 'စူဠာမုနိ မုခ်ဦး', tx: ['火焰形金色山花下是尖拱入口，殿内金佛常年灯火通明，信众在门前跪拜。', 'A pointed arch under a flame-shaped golden pediment. Lamps burn before the golden Buddha all year, and devotees kneel at the door.', 'မီးလျှံပုံ ရွှေရောင်မုခ်ဦးအောက်တွင် ချွန်သောပေါင်းကူးဝင်ပေါက် ရှိသည်။ ရွှေဘုရားရှေ့တွင် တစ်နှစ်ပတ်လုံး မီးထွန်းထားပြီး ဘုရားဖူးများ ဝတ်ပြုကြသည်။'], act: 'bell' },
    { id: 'temple', k: 'temple', b: box(-24, 48, -48, 24, 84, 0), at: [0, 74, TEMPLE.z], z: 2.5, el: 24, zh: '苏拉穆尼寺', en: 'Sulamuni Temple', my: 'စူဠာမုနိ လောကချမ်းသာဘုရား', tx: ['东枝最醒目的白金佛寺。四面门廊、层层退台的布局致敬蒲甘阿南达寺。', 'The most striking white and gold temple in Taunggyi. Its four porches and stepped terraces pay homage to Ananda Temple in Bagan.', 'တောင်ကြီးမြို့၏ အထင်ရှားဆုံး ရွှေဖြူရောင်ဘုရား ဖြစ်သည်။ မုခ်လေးဖက်နှင့် အဆင့်ဆင့်ပစ္စယာများသည် ပုဂံ အာနန္ဒာဘုရားကို ဂုဏ်ပြုထားခြင်း ဖြစ်သည်။'], act: 'bell' },
    { id: 'spire', k: 'temple', b: box(-10, 84, -34, 10, 132, -14), at: [0, 102, TEMPLE.z], z: 4, el: 18, zh: '金色主塔', en: 'Golden spire', my: 'ရွှေစေတီတော်', tx: ['带棱的“玉米穗”式塔身贴满金箔，塔顶是宝伞、风标与宝珠。', 'The ribbed, corncob-shaped spire is covered in gold leaf and topped by an umbrella, a vane and a jewel.', 'ပြောင်းဖူးပုံ စေတီတော်ကို ရွှေချထားပြီး ထိပ်တွင် ထီးတော်၊ ငှက်မြတ်နားနှင့် စိန်ဖူးတော် ရှိသည်။'] },
    ...[[-41.5, 17.5], [41.5, 17.5], [-22, 17.5], [22, 17.5], [-41.5, -65.5], [41.5, -65.5], [-41.5, -2], [41.5, -2], [-41.5, -46], [41.5, -46], [-22, -65.5], [22, -65.5]].map(([x, z]) => ({
      id: 'stupas', k: 'temple', b: box(x - 4.5, 48, z - 4.5, x + 4.5, 78, z + 4.5), at: [x, 62, z], z: 6, el: 22, zh: '环寺小佛塔', en: 'Encircling stupas', my: 'စေတီရံများ', tx: ['十二座小佛塔环绕主寺，四面佛龛内供奉金佛，入夜后透出暖光。', 'Twelve small stupas surround the temple. Golden Buddhas sit in the niches on each side, and warm light shines out after dark.', 'စေတီငယ် ဆယ့်နှစ်ဆူသည် ဘုရားကို ဝန်းရံထားသည်။ လေးဖက်လိုဏ်များတွင် ရွှေဘုရားများ ကိန်းဝပ်ပြီး ညအချိန်တွင် အလင်းရောင်နွေးနွေး ထွက်သည်။'],
    })),
    { id: 'stairs', k: 'temple', b: box(-10, 12, 26, 10, 48, 98), at: [0, 32, 62], z: 2.8, el: 34, az: 32, zh: '朝圣石阶', en: 'Pilgrim stairway', my: 'စောင်းတန်း', tx: ['三段白色石阶从山脚直通山顶，两侧是雕花栏杆与金色路灯，僧侣每日往来。', 'Three flights of white steps climb from the foot of the hill to the top, between carved balustrades and golden lamps. Monks walk here every day.', 'အဖြူရောင်လှေကားသုံးဆင့်သည် တောင်ခြေမှ တောင်ထိပ်အထိ ရောက်သည်။ ဘေးတွင် ပန်းပုလက်ရန်းနှင့် ရွှေရောင်မီးတိုင်များ ရှိပြီး ရဟန်းများ နေ့စဉ် သွားလာကြသည်။'] },
    { id: 'gate', k: 'temple', b: box(-17, 12, 98, 17, 54, 118), at: [0, 28, 106], z: 4.4, el: 20, az: 24, zh: '山门与石狮', en: 'Gate and stone lions', my: 'မုခ်ဦးနှင့် ခြင်္သေ့ရုပ်', tx: ['缅式多层塔顶山门，一对白色守护石狮立于两旁。', 'A Burmese gateway with a tiered spire, guarded by a pair of white stone lions called chinthe.', 'အဆင့်ဆင့်ပြာသာဒ်ပါသော မြန်မာ့မုခ်ဦးဖြစ်ပြီး အဖြူရောင် ခြင်္သေ့ရုပ်တစ်စုံက စောင့်ကြပ်နေသည်။'] },
    { id: 'shrine', k: 'nature', b: box(SHRINE.x - 9, SHRINE.h - 8, SHRINE.z - 9, SHRINE.x + 9, SHRINE.h + 34, SHRINE.z + 9), at: [SHRINE.x, SHRINE.h + 12, SHRINE.z], z: 4, el: 22, zh: '山崖小金塔', en: 'Clifftop stupa', my: 'တောင်ပေါ်စေတီ', tx: ['“东枝”在缅语里意为“大山”。石灰岩山崖上的小塔俯瞰全城。', 'Taunggyi means “big mountain” in Burmese. This small stupa on a limestone cliff looks out over the whole town.', '“တောင်ကြီး” ဟူသည် တောင်ကြီးတစ်လုံးဟု အဓိပ္ပာယ်ရသည်။ ထုံးကျောက်ကမ်းပါးပေါ်ရှိ စေတီငယ်မှ မြို့တစ်မြို့လုံးကို မြင်ရသည်။'] },
    { id: 'field', k: 'fest', b: box(FIELD.x - 21, 12, FIELD.z - 21, FIELD.x + 21, 26, FIELD.z + 21), at: [FIELD.x, 24, FIELD.z], z: 3, el: 30, zh: '热气球节广场', en: 'Festival ground', my: 'မီးပုံးပျံကွင်း', tx: ['每年缅历八月（公历十一月前后）点灯节，东枝会放飞巨大的手工纸热气球。', 'During the Tazaungdaing festival of lights, around November each year, Taunggyi sends up huge handmade paper balloons.', 'နှစ်စဉ် နိုဝင်ဘာလဝန်းကျင် တန်ဆောင်တိုင်ပွဲတော်တွင် တောင်ကြီးမြို့၌ လက်လုပ်စက္ကူမီးပုံးပျံကြီးများ လွှတ်တင်ကြသည်။'], act: 'launch' },
    { id: 'pond', k: 'nature', b: box(POND.x - 18, 6, POND.z - 14, POND.x + 18, 13, POND.z + 14), at: [POND.x, 12, POND.z], z: 3.6, el: 32, zh: '莲花池', en: 'Lotus pond', my: 'ကြာကန်', tx: ['山脚的静水莲池，下雪时会慢慢结冰。', 'A still pond at the foot of the hill. It slowly freezes when it snows.', 'တောင်ခြေရှိ ငြိမ်သက်သော ကြာကန်ဖြစ်ပြီး နှင်းကျချိန်တွင် ဖြည်းဖြည်းချင်း ရေခဲသွားသည်။'] },
    ...HOUSES.map(([x, z]) => ({ id: 'village', k: 'town', b: box(x - 8, terrainY(x, z), z - 8, x + 8, terrainY(x, z) + 15, z + 8), at: [x, terrainY(x, z) + 7, z], z: 5.4, el: 26, zh: '山脚民居', en: 'Hillside homes', my: 'ရိုးရာရှမ်းအိမ်', tx: ['红色屋顶的木竹民居与高脚屋，入夜后窗户会亮起灯。', 'Red-roofed houses of wood and bamboo, some on stilts. Their windows light up after dark.', 'အနီရောင်အမိုးရှိ သစ်သားနှင့် ဝါးအိမ်များ၊ ခြေတံရှည်အိမ်များ ဖြစ်သည်။ ညအချိန်တွင် ပြတင်းပေါက်များ၌ မီးလင်းသည်။'] })),
  ];
  const spotById = (id) => SPOTS.find((s) => s.id === id);

  // ---------------------------------------------------------------- picking
  const ray = new THREE.Raycaster();
  const hitP = new THREE.Vector3(), pc = new THREE.Vector3();
  function pickAt(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let best = null, bd = Infinity;
    const near = (c, r, hit) => {
      if (ray.ray.distanceToPoint(c) > r) return;
      const along = pc.copy(c).sub(o).dot(d);
      if (along < bd) (bd = along), (best = hit);
    };
    const zr = clamp(1.4 / Math.sqrt(camera.zoom), 0.55, 1.3); // easier to hit when far away
    for (const b of balloons.list) {
      const c = b.mesh.position.clone();
      c.y += b.T.k === 'elephant' || b.T.k === 'peacock' ? 10 : 9;
      near(c, 9, { kind: 'balloon', b });
    }
    for (const a of humans) near(pc.set(a.x, a.y + 1.8 * a.s, a.z).clone(), 1.6 * a.s * zr * 1.4, { kind: 'person', a });
    for (const a of beasts) near(pc.set(a.x, a.y + 0.8, a.z).clone(), 1.5 * zr * 1.4, { kind: 'beast', a });
    if (best) return best;
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const dd = hitP.distanceTo(o);
      if (dd < bd) (bd = dd), (best = { kind: 'spot', s });
    }
    return best;
  }
  function markAt(h, out) {
    if (h.kind === 'person') return out.set(h.a.x, h.a.y + 3.9 * h.a.s, h.a.z);
    if (h.kind === 'beast') return out.set(h.a.x, h.a.y + 2.6, h.a.z);
    if (h.kind === 'balloon') return h.b.gone ? null : out.copy(h.b.mesh.position).setY(h.b.mesh.position.y + (h.b.T.k === 'elephant' || h.b.T.k === 'peacock' ? 22 : 24));
    return null;
  }

  // ---------------------------------------------------------------- the card
  const cardEl = $('#card');
  const C = { kicker: $('.card-kicker'), title: $('.card-title'), sub: $('.card-sub'), meta: $('.card-meta'), body: $('.card-body'), acts: $('.card-actions') };
  let sel = null; // { kind, ... } what the card shows
  const statusOf = (a) => {
    if (a.mode === 'walk') return a.role === 'monk' ? (a.z > 24 ? 'stairs' : 'circle') : a.role === 'visitor' ? 'climb' : 'road';
    return a.mode;
  };
  const stateOf = (b) => (b.state === 'inflate' ? 'inflate' : b.state === 'leave' ? 'leave' : b.state === 'cruise' ? 'cruise' : 'rise');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const metaRow = (k, v, cls = '') => `<div><dt>${esc(tr(k))}</dt><dd class="${cls}">${esc(v)}</dd></div>`;
  const act = (id, t) => `<button data-card="${id}">${esc(tr(t))}</button>`;
  const L = {
    follow: ['跟随', 'Follow', 'လိုက်ကြည့်'],
    greet: ['打招呼', 'Say hello', 'နှုတ်ဆက်'],
    again: ['再放一个同款', 'Launch another', 'နောက်တစ်လုံး လွှတ်'],
    bell: ['敲寺钟', 'Ring the bell', 'ခေါင်းလောင်းတီး'],
    launch: ['放飞一个热气球', 'Launch a balloon', 'မီးပုံးပျံ လွှတ်'],
    doing: ['正在', 'Now', 'ယခု'],
    role: ['身份', 'Role', 'အဆင့်'],
    from: ['来自', 'From', 'မှ'],
    age: ['年龄', 'Age', 'အသက်'],
    height: ['高度', 'Height', 'အမြင့်'],
    state: ['状态', 'State', 'အခြေအနေ'],
  };
  const num = (n) => (lang === 'my' ? myNum(n) : String(n));
  const ageText = (n) => tr([`${n} 岁`, `${n}`, `${myNum(n)} နှစ်`]);
  const heightOf = (b) => `${num(Math.max(0, Math.round((b.mesh.position.y - FIELD.h - b.base) * 2.2)))} ${tr(['米', 'm', 'မီတာ'])}`;
  function renderCard() {
    if (!sel) return;
    let html = '';
    if (sel.kind === 'spot') {
      const s = sel.s;
      C.kicker.textContent = tr(KIND[s.k]);
      C.title.textContent = tr([s.zh, s.en, s.my]);
      C.sub.textContent = '';
      C.meta.innerHTML = '';
      C.body.innerHTML = `<p>${esc(tr(s.tx))}</p>`;
      html = s.act ? act(s.act, L[s.act]) : '';
    } else if (sel.kind === 'person') {
      const a = sel.a, p = a.who;
      C.kicker.textContent = tr(ROLES[p.role]);
      C.title.textContent = tr(p.name);
      C.sub.textContent = tr(['苏拉穆尼寺一带的人物 · 虚构', 'A fictional figure on the hill', 'စိတ်ကူးယဉ် ဇာတ်ကောင်']);
      C.meta.innerHTML = metaRow(L.doing, tr(STATUS[statusOf(a)]), 'live') + metaRow(L.from, tr(p.home)) + metaRow(L.age, ageText(p.age)) + metaRow(L.role, tr(ROLES[p.role]));
      C.body.innerHTML = `<p>${esc(tr(p.bio))}</p>`;
      html = act('follow', L.follow) + act('greet', L.greet);
    } else if (sel.kind === 'beast') {
      const B = BEASTS[sel.a.beast];
      C.kicker.textContent = tr(['山林动物', 'Wildlife', 'တောရိုင်းတိရစ္ဆာန်']);
      C.title.textContent = tr(B.name);
      C.sub.textContent = '';
      C.meta.innerHTML = '';
      C.body.innerHTML = `<p>${esc(tr(B.tx))}</p>`;
      html = act('follow', L.follow);
    } else if (sel.kind === 'balloon') {
      const b = sel.b;
      C.kicker.textContent = tr(BALLOON.kicker);
      C.title.textContent = tr([b.T.zh, b.T.en, b.T.my]);
      C.sub.textContent = '';
      C.meta.innerHTML = metaRow(L.state, tr(BALLOON.state[stateOf(b)]), 'live') + metaRow(L.height, heightOf(b), 'live2');
      C.body.innerHTML = `<p>${esc(tr(BALLOON.tx))}</p>`;
      html = act('follow', L.follow) + act('again', L.again);
    } else if (sel.kind === 'guide') {
      C.kicker.textContent = tr(GUIDE.kicker);
      C.title.textContent = tr(GUIDE.title);
      C.sub.textContent = tr(GUIDE.sub);
      C.meta.innerHTML = '';
      C.body.innerHTML = GUIDE.tx.map((t) => `<p>${esc(tr(t))}</p>`).join('') + `<p class="card-label">${esc(tr(GUIDE.go))}</p>`;
      html = ['temple', 'stairs', 'field', 'village', 'shrine', 'ride'].map((v) => `<button data-view="${v}">${esc($(`#pop-view [data-view="${v}"]`).textContent)}</button>`).join('') + act('cinema', ['看一天的电影', 'Watch a day in a minute', 'တစ်ရက်တာ ရုပ်ရှင်']);
    }
    C.acts.innerHTML = html;
    C.acts.hidden = !html;
  }
  setInterval(() => {
    if (!sel || !cardEl.classList.contains('show')) return;
    const live = C.meta.querySelector('.live'), live2 = C.meta.querySelector('.live2');
    if (sel.kind === 'person' && live) live.textContent = tr(STATUS[statusOf(sel.a)]);
    if (sel.kind === 'balloon') {
      if (live) live.textContent = tr(BALLOON.state[stateOf(sel.b)]);
      if (live2) live2.textContent = heightOf(sel.b);
    }
  }, 300);
  function showCard(s) {
    sel = s;
    renderCard();
    cardEl.classList.add('show');
    cardEl.scrollTop = 0;
  }
  function deselect() {
    sel = null;
    cardEl.classList.remove('show');
    $$('[data-act="guide"]').forEach((b) => b.classList.remove('on'));
  }
  $('.card-close').addEventListener('click', () => {
    if (follow) stopFollow();
    deselect();
  });
  C.acts.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !b.dataset.card || !sel) return;
    const k = b.dataset.card;
    if (k === 'follow') {
      if (sel.kind === 'balloon') startFollow(followBalloon(sel.b));
      else startFollow(followActor(sel.a));
    } else if (k === 'greet') {
      const p = sel.a.who;
      toast(GREET[p.role === 'novice' ? 'novice' : p.role === 'monk' ? 'monk' : /^(Sai|Nang|Khun) /.test(p.name[1]) ? 'shan' : 'other'], 3000);
    } else if (k === 'again') launch(TYPES.indexOf(sel.b.T));
    else if (k === 'bell') bell();
    else if (k === 'launch') launch();
    else if (k === 'cinema') startFilm();
  });
  function select(h) {
    if (!h) return deselect();
    if (follow && !(h.kind === 'balloon' && follow.b === h.b) && !(h.a && follow.a === h.a)) stopFollow();
    controls.autoRotate = false;
    $('[data-act="rotate"]').classList.remove('on');
    $$('[data-act="guide"]').forEach((b) => b.classList.remove('on'));
    $$('[data-view]').forEach((b) => b.classList.remove('on'));
    if (h.kind === 'spot') {
      const s = h.s, mob = view.w < 640;
      flyTo({ target: new THREE.Vector3(...s.at), az: s.az !== undefined ? s.az * deg : undefined, el: s.el * deg, zoom: s.z * (mob ? 0.7 : 1) });
    } else if (h.kind === 'balloon') {
      startFollow(followBalloon(h.b), false);
    } else {
      const a = h.a;
      flyTo({ target: new THREE.Vector3(a.x, a.y + 2 * (a.s || 1), a.z), el: 30 * deg, zoom: Math.max(camera.zoom, view.w < 640 ? 4.2 : 5.5) }, 1.5);
    }
    showCard(h);
  }

  // ---------------------------------------------------------------- following
  const leave = $('#leave');
  const followBalloon = (b) => ({ kind: 'balloon', b, pos: (v) => v.copy(b.mesh.position).setY(b.mesh.position.y + 12), gone: () => !!b.gone, el: 22, zoom: view.w < 640 ? 2.6 : 3.2 });
  const followActor = (a) => ({
    kind: 'actor', a, pos: (v) => v.set(a.x, a.y + 2 * (a.s || 1), a.z), gone: () => false, el: 26, zoom: view.w < 640 ? 4.4 : 5.5,
    // seen from outside the temple's circle when walking round it
    swing: a.role === 'monk' ? () => (a.z < 24 ? Math.atan2(a.x - TEMPLE.x, a.z - TEMPLE.z) + 0.35 : null) : null,
  });
  function startFollow(f, card = true) {
    stopFollow();
    follow = f;
    if (f.b) f.b.followed = true;
    const sw = f.swing?.();
    if (f.swing) {
      const s0 = f.swing;
      f.swing = () => s0() ?? camAngles().az;
    }
    flyTo({ target: f.pos(new THREE.Vector3()), az: sw ?? undefined, el: f.el * deg, zoom: Math.max(camera.zoom, f.zoom) }, 1.8);
    if (!film) leave.textContent = tr(['退出跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်']);
    leave.hidden = false;
    $$('[data-act="follow"]').forEach((b) => b.classList.toggle('on', f.kind === 'balloon'));
    if (card && !film) {
      if (f.b) showCard({ kind: 'balloon', b: f.b });
      else if (f.a.who) showCard({ kind: 'person', a: f.a });
    }
  }
  function stopFollow(lost = false) {
    if (!follow) return;
    if (follow.b) follow.b.followed = false;
    follow = null;
    if (!film) leave.hidden = true;
    $$('[data-act="follow"]').forEach((b) => b.classList.remove('on'));
    if (lost && sel?.kind === 'balloon') deselect();
  }
  leave.addEventListener('click', () => (film ? endFilm() : (stopFollow(), deselect(), goHome())));

  function launch(type) {
    const { b, full } = balloons.release(type >= 0 ? type : type === -1 ? Math.floor(Math.random() * TYPES.length) : undefined);
    balloons.update(0, simT, wx.wind, { add() {} });
    audio.burner();
    toast(full ? ['天空已满，最早的热气球飘走了', 'The sky is full, so the oldest balloon drifts away', 'ကောင်းကင်ပြည့်နေ၍ အစောဆုံးမီးပုံးပျံ ထွက်ခွာသွားသည်'] : [`${b.T.zh}升空`, `${b.T.en} is taking off`, `${b.T.my} တက်နေသည်`]);
    countText();
    return b;
  }
  function countText() {
    const n = balloons.count;
    $('#count').textContent = tr([`天空中有 ${n} 个热气球（最多 ${balloons.cap} 个）`, `${n} balloons in the sky (up to ${balloons.cap})`, `ကောင်းကင်တွင် မီးပုံးပျံ ${myNum(n)} လုံး (အများဆုံး ${myNum(balloons.cap)})`]);
  }
  const goHome = () => {
    stopFollow();
    controls.autoRotate = false;
    $('[data-act="rotate"]').classList.remove('on');
    $$('[data-view]').forEach((b) => b.classList.remove('on'));
    zoomAt = null;
    flyTo(home, 1.6);
  };

  // ---------------------------------------------------------------- views
  const spotView = (id, zk = 1) => {
    const s = spotById(id), mob = view.w < 640;
    return { target: new THREE.Vector3(...s.at), az: s.az !== undefined ? s.az * deg : undefined, el: s.el * deg, zoom: s.z * zk * (mob ? 0.7 : 1) };
  };
  const VIEWS = {
    temple: () => spotView('temple'),
    spire: () => ({ ...spotView('spire'), el: 12 * deg }),
    porch: () => spotView('porch'),
    stairs: () => spotView('stairs'),
    gate: () => spotView('gate'),
    shrine: () => spotView('shrine'),
    field: () => ({ ...spotView('field'), zoom: (view.w < 640 ? 1.6 : 2.2) }),
    village: () => ({ target: new THREE.Vector3(-30, 22, 92), az: 20 * deg, el: 30 * deg, zoom: view.w < 640 ? 1.9 : 2.6 }),
    pond: () => spotView('pond'),
    above: () => ({ target: home.target.clone().setY(30), az: camAngles().az, el: 82 * deg, zoom: 1.05 }),
  };
  function goView(name) {
    deselect();
    stopFollow();
    controls.autoRotate = false;
    $('[data-act="rotate"]').classList.remove('on');
    $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
    if (name === 'ride') {
      const pool = balloons.list.filter((b) => b.state === 'cruise');
      const b = pool.length ? pool[Math.floor(Math.random() * pool.length)] : launch();
      return startFollow(followBalloon(b));
    }
    if (name === 'monk') {
      const monks = humans.filter((a) => a.role === 'monk');
      const onStairs = monks.filter((a) => a.z > 30);
      const pool = onStairs.length ? onStairs : monks;
      return startFollow(followActor(pool[Math.floor(Math.random() * pool.length)]));
    }
    flyTo(VIEWS[name](), 1.8);
  }

  // ---------------------------------------------------------------- film: a day on the hill in about a minute
  let film = null, filmKeep = null;
  function startFilm() {
    closePops();
    deselect();
    stopFollow();
    filmKeep = { hour: time.hour, playing: time.playing, wx: S.wx, snow: S.snow, fest: S.fest, cover: S.cover, wind: S.wind, target: controls.target.clone(), az: camAngles().az, el: camAngles().el, zoom: camera.zoom };
    document.body.classList.add('film');
    leave.textContent = tr(['退出电影', 'Leave the film', 'ရုပ်ရှင်မှ ထွက်ရန်']);
    leave.hidden = false;
    $('[data-act="cinema"]').classList.add('on');
    controls.enabled = false;
    setSnow(0, true);
    setFest(false, true);
    S.wx = 'sun';
    setWeather('fog', true);
    setCover(0.15);
    setWind(0.3);
    const cues = [], spans = [];
    const at = (t, f) => cues.push([t, f]);
    const hours = (t, a, b, d) => spans.push([t, a, b, d]);
    const cam = (t, v, d = 2.2) => at(t, () => flyTo(typeof v === 'function' ? v() : v, d));
    // 1. before dawn, mist in the valleys, the hill turning slowly
    hours(0, 5.0, 6.6, 9);
    at(0, () => {
      setCam(home.target, home.az - 0.7, 30 * deg);
      camera.zoom = zoomGoal = 0.92;
      camera.updateProjectionMatrix();
      controls.autoRotate = true;
      controls.autoRotateSpeed = 1.1;
    });
    // 2. sunrise on the golden spire, the mist lifts
    at(8.5, () => ((controls.autoRotate = false), setWeather('sun', true)));
    cam(9, () => ({ ...VIEWS.spire(), zoom: 3.2 }), 3);
    hours(9, 6.6, 9, 8);
    // 3. a monk on the pilgrim stairs
    at(17, () => goView('monk'));
    hours(17, 9, 12, 8);
    // 4. noon from above: a shower, then a rainbow
    at(25, () => stopFollow());
    cam(25, () => ({ target: home.target.clone().setY(34), az: home.az + 0.4, el: 48 * deg, zoom: 1.05 }), 2.6);
    hours(25, 12, 14.8, 10);
    at(26.5, () => setWeather('rain', true));
    at(31.5, () => (setWeather('sun', true), setWeather('bow', true)));
    // 5. afternoon on the festival ground: balloons go up and we ride one
    at(35, () => (setWeather('sun', true), launch(2), launch(5)));
    cam(35, () => VIEWS.field(), 2.4);
    hours(35, 15, 17.6, 9);
    at(39.5, () => startFollow(followBalloon(balloons.list.filter((b) => b.state !== 'leave').pop()), false));
    // 6. dusk into night: the festival, lanterns and fireworks
    at(44, () => (stopFollow(), setFest(true, true)));
    cam(44, () => ({ target: home.target.clone(), az: camAngles().az, el: 30 * deg, zoom: 1.0 }), 3);
    hours(44, 17.6, 20.2, 9);
    at(46, () => ((controls.autoRotate = true), (controls.autoRotateSpeed = 0.8)));
    at(49, () => bell());
    // 7. snow on the night temple, then back to the whole hill
    at(53, () => ((controls.autoRotate = false), setFest(false, true), setSnow(2, true)));
    cam(53, () => ({ ...spotView('temple'), zoom: 2.1 }), 2.5);
    hours(53, 20.2, 21.5, 9);
    cam(58, () => ({ target: home.target.clone(), az: home.az, el: ISO, zoom: 1 }), 3);
    film = { t: 0, cues: cues.sort((a, b) => a[0] - b[0]), spans, end: 62 };
    resize();
    film.hourAt = () => {
      for (const [t0, a, b, d] of film.spans) if (film.t >= t0 && film.t < t0 + d) time.hour = a + (b - a) * ((film.t - t0) / d);
    };
  }
  function stepFilm(dt) {
    if (!film) return;
    film.t += dt;
    while (film.cues.length && film.cues[0][0] <= film.t) film.cues.shift()[1]();
    if (film.t >= film.end) endFilm();
  }
  function endFilm() {
    if (!film) return;
    film = null;
    document.body.classList.remove('film');
    resize();
    leave.hidden = true;
    stopFollow();
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.7;
    controls.enabled = true;
    const k = filmKeep;
    setHour(k.hour);
    setPlaying(k.playing);
    setSnow(k.snow, true);
    S.wx = 'sun';
    setWeather(k.wx, true);
    setFest(k.fest, true);
    setCover(k.cover);
    setWind(k.wind);
    flyTo({ target: k.target, az: k.az, el: k.el, zoom: k.zoom }, 1.4);
    $('[data-act="cinema"]').classList.remove('on');
  }

  // ---------------------------------------------------------------- big images and models
  const look = { ao: 1, bloom: 0.4, exposure: 1, cold: 0, time: 0 };
  async function shot(width) {
    const btns = $$('[data-act^="shot"]');
    btns.forEach((b) => (b.disabled = true));
    toast(['正在渲染…', 'Rendering…', 'ပုံဖော်နေသည်…'], 9000);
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
    marker.visible = false;
    for (const l of village.lod) (l.hi.visible = true), (l.lo.visible = false);
    fx.density = 1;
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
      fx.density = QUALITY[quality].density;
      pipe.scale = keep.scale;
      pipe.ceil = keep.ceil;
      lodHi = null;
      resize();
    }
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    btns.forEach((b) => (b.disabled = false));
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    download(blob, `taunggyi-${n > 1 ? '8k' : '4k'}-${stamp}.png`);
    toast(['截图已保存', 'Image saved', 'ဓာတ်ပုံ သိမ်းပြီး']);
  }
  const centre = (x, y, z) => new THREE.Matrix4().makeTranslation(-x, -y, -z);
  async function glb(kind) {
    const btn = $(`[data-glb="${kind}"]`);
    btn.disabled = true;
    toast(['正在导出模型…', 'Exporting the model…', 'မော်ဒယ် ထုတ်နေသည်…'], 9000);
    await new Promise((r) => setTimeout(r, 60));
    let items = [];
    const at = (o, x, y, z) => ({ obj: o, matrix: centre(x, y, z).multiply(o.matrixWorld), name: o.name });
    scene.updateMatrixWorld(true);
    if (kind === 'temple') {
      items = [{ ...at(temple.temple, TEMPLE.x, TEMPLE.floor, TEMPLE.z), name: 'sulamuni-temple' }, { ...at(temple.lions, TEMPLE.x, TEMPLE.floor, TEMPLE.z), only: [0, 1, 2, 3, 6, 7], name: 'chinthe' }];
    } else if (kind === 'gate') {
      items = [{ ...at(temple.gate, 0, STAIR.y1, 106), name: 'gate' }, { ...at(temple.lions, 0, STAIR.y1, 106), only: [4, 5], name: 'chinthe' }];
    } else if (kind === 'shrine') {
      items = [{ ...at(temple.shrine, SHRINE.x, SHRINE.h, SHRINE.z), name: 'clifftop-stupa' }];
    } else if (kind === 'balloons') {
      items = TYPES.map((t, i) => {
        const o = new THREE.Mesh(balloons.geo[t.k]);
        o.position.set((i - 3) * 34, 0, 0);
        o.updateMatrixWorld();
        return { obj: o, name: t.k + '-balloon' };
      });
    } else {
      // the simpler tree models keep the whole hill to a sensible size
      const hi = new Set(village.lod.map((l) => l.hi));
      scene.traverse((o) => {
        if (!(o.isMesh || o.isInstancedMesh) || !o.geometry?.attributes.aCol) return;
        if (effects.has(o) || hi.has(o) || o === crowd.mesh || o === village.tufts || o === village.drifts) return;
        let p = o;
        while (p.parent && p.parent !== scene) p = p.parent;
        if (effects.has(p)) return;
        items.push({ obj: o, matrix: centre(0, 0, 0).multiply(o.matrixWorld), name: o.name || (o.isInstancedMesh ? 'instanced' : 'part') });
      });
    }
    try {
      const blob = await exportVox(items);
      download(blob, `taunggyi-${kind}.glb`);
      toast(['模型已导出', 'Model saved', 'မော်ဒယ် သိမ်းပြီး']);
    } catch (e) {
      console.error(e);
      toast(['导出失败', 'Export failed', 'ထုတ်၍ မရပါ']);
    }
    btn.disabled = false;
  }
  $$('[data-glb]').forEach((b) => b.addEventListener('click', () => glb(b.dataset.glb)));

  // ---------------------------------------------------------------- sound
  let userMuted = false;
  try {
    userMuted = localStorage.getItem('taunggyi-mute') === '1';
  } catch (e) { /* private mode */ }
  function labelSound() {
    $('[data-act="mute"]').classList.toggle('on', !audio.on);
    $('[data-pop="sound"]').classList.toggle('on', audio.on);
  }
  const wake = () => {
    if (!userMuted && !audio.on) audio.setOn(true), labelSound();
  };
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });
  function setMute(m) {
    userMuted = m;
    audio.setOn(!m);
    try {
      localStorage.setItem('taunggyi-mute', m ? '1' : '0');
    } catch (e) { /* private mode */ }
    labelSound();
    toast(m ? ['环境音已关闭', 'Sound off', 'အသံ ပိတ်ထားသည်'] : ['环境音已开启', 'Sound on', 'အသံ ဖွင့်ထားသည်']);
  }
  $('#volume').addEventListener('input', (e) => {
    audio.setVolume(e.target.value / 100);
    e.target.nextElementSibling.textContent = e.target.value;
    if (!audio.on && !userMuted) audio.setOn(true), labelSound();
  });
  for (const k of MIX)
    $('#mix-' + k).addEventListener('input', (e) => {
      audio.setMix(k, e.target.value / 100);
      e.target.nextElementSibling.textContent = e.target.value;
    });
  $$('#pop-sound .slide output').forEach((o) => (o.textContent = o.previousElementSibling.value));

  // ---------------------------------------------------------------- dock, pops, buttons
  function dockSlim() {
    dockEl.classList.toggle('slim', window.innerWidth > 640 && window.innerWidth < 1060);
  }
  function closePops() {
    $$('.pop').forEach((p) => (p.hidden = true));
    $$('[data-pop]').forEach((b) => b.classList.remove('open'));
    document.body.classList.remove('pop-open');
  }
  function openPop(name, btn) {
    const pop = $('#pop-' + name);
    const was = !pop.hidden;
    closePops();
    if (was) return;
    if (name === 'launch') countText();
    pop.hidden = false;
    btn.classList.add('open');
    document.body.classList.add('pop-open');
    const r = btn.getBoundingClientRect(), d = dockEl.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.left = clamp(r.left + r.width / 2 - w / 2, 12, window.innerWidth - w - 12) + 'px';
    pop.style.bottom = window.innerHeight - d.top + 10 + 'px';
    pop.style.maxHeight = d.top - 24 + 'px';
  }
  const ACTS = {
    fest: () => setFest(!S.fest),
    follow() {
      if (follow?.kind === 'balloon') return stopFollow(), deselect(), goHome();
      const rising = balloons.list.filter((b) => b.state === 'inflate' || (b.state === 'rise' && b.y < 60)).pop();
      startFollow(followBalloon(rising || launch()));
    },
    lanterns,
    fireworks,
    bell,
    rotate() {
      if (!controls.autoRotate) stopFollow(), deselect();
      controls.autoRotate = !controls.autoRotate;
      $('[data-act="rotate"]').classList.toggle('on', controls.autoRotate);
    },
    cinema: () => (film ? endFilm() : startFilm()),
    guide() {
      if (sel?.kind === 'guide') return deselect();
      stopFollow();
      showCard({ kind: 'guide' });
      $$('[data-act="guide"]').forEach((b) => b.classList.add('on'));
    },
    full() {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']));
      else toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']);
    },
    home() {
      deselect();
      goHome();
    },
    mute: () => setMute(audio.on),
    shot: () => shot(3840),
    shot8k: () => shot(7680),
  };
  document.addEventListener('fullscreenchange', () => $('[data-act="full"]').classList.toggle('on', !!document.fullscreenElement));
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (film && !b.closest('#leave')) return;
    if (b.dataset.pop) return openPop(b.dataset.pop, b);
    if (b.dataset.wx) return setWeather(b.dataset.wx);
    if (b.dataset.snow) return setSnow(Number(b.dataset.snow));
    if (b.dataset.view) return closePops(), goView(b.dataset.view);
    if (b.dataset.balloon) return launch(Number(b.dataset.balloon));
    if (b.dataset.hour) return setHour(Number(b.dataset.hour), true);
    if (b.dataset.tick) return setHour(Number(b.dataset.tick), true);
    if (b.dataset.q) return setQuality(window.innerWidth <= 640 && b.classList.contains('on') ? QKEYS[(QKEYS.indexOf(quality) + 1) % QKEYS.length] : b.dataset.q);
    const a = b.dataset.act;
    if (a && ACTS[a]) ACTS[a]();
  });
  $('#fold').addEventListener('click', () => {
    dockEl.classList.toggle('folded');
    closePops();
    resize();
  });
  $('#lang').addEventListener('click', () => (closePops(), nextLang()));
  const setBare = (on) => (document.body.classList.toggle('bare', on), closePops(), resize());
  $('#hide').addEventListener('click', () => setBare(true));
  $('#show').addEventListener('click', () => setBare(false));
  const QKEYS = ['low', 'mid', 'high'];
  function setQuality(q) {
    quality = q;
    const Q = QUALITY[q];
    pipe.setQuality(Q);
    fx.density = Q.density;
    village.tufts.count = Math.round(village.tuftCount * Q.density);
    if (sun.shadow.mapSize.x !== Q.shadow) {
      sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
    lodHi = null;
    $$('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
    try {
      localStorage.setItem('taunggyi-quality', q);
    } catch (e) { /* private mode */ }
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
    const k = e.key.toLowerCase();
    if (film) {
      if (k === 'escape' || k === 'c') endFilm();
      return;
    }
    const hours = { 1: 6.5, 2: 12, 3: 17.5, 4: 20 };
    if (hours[k]) setHour(hours[k], true);
    else if (k === ' ') e.preventDefault(), setPlaying(!time.playing);
    else if (k === '[' || k === ']') setHour(time.hour + (k === ']' ? 1 : -1), true);
    else if (k === 's') setSnow((S.snow + 1) % 4);
    else if (k === 'r') setWeather('rain');
    else if (k === 'f') setWeather('fog');
    else if (k === 't') setWeather('storm');
    else if (k === 'b') launch();
    else if (k === 'v') ACTS.fest();
    else if (k === 'n') lanterns();
    else if (k === 'k') fireworks();
    else if (k === 'g') ACTS.guide();
    else if (k === 'c') startFilm();
    else if (k === 'l') nextLang();
    else if (k === 'm') ACTS.mute();
    else if (k === 'h') setBare(!document.body.classList.contains('bare'));
    else if (k === '0') ACTS.home();
    else if (k === 'escape') follow ? (stopFollow(), deselect(), goHome()) : (closePops(), deselect());
  });
  onLang(() => {
    renderCard();
    shownMin = -1;
    showTime();
    showSpeed();
    toastEl.classList.remove('show');
    if (follow && !film) leave.textContent = tr(['退出跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်']);
    if (film) leave.textContent = tr(['退出电影', 'Leave the film', 'ရုပ်ရှင်မှ ထွက်ရန်']);
    if (!$('#pop-launch').hidden) countText();
  });

  // ---------------------------------------------------------------- pointer: click to look closer, hover for a name
  const tooltip = $('#tooltip');
  const ptr = new Map();
  let moved = 0, pinch = 0, lastHover = 0;
  canvas.addEventListener('pointerdown', (e) => {
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) moved = 0;
    else moved = 99;
    pinch = 0;
    closePops();
    tooltip.classList.remove('show');
    canvas.classList.add('drag');
    if (fly && !film) {
      fly = null;
      controls.enabled = true;
    }
  });
  function nameOf(h) {
    if (h.kind === 'spot') return [tr([h.s.zh, h.s.en, h.s.my]), tr(KIND[h.s.k])];
    if (h.kind === 'person') return [tr(h.a.who.name), `${tr(ROLES[h.a.who.role])} · ${tr(STATUS[statusOf(h.a)])}`];
    if (h.kind === 'beast') return [tr(BEASTS[h.a.beast].name), tr(['山林动物', 'Wildlife', 'တောရိုင်းတိရစ္ဆာန်'])];
    return [tr([h.b.T.zh, h.b.T.en, h.b.T.my]), tr(BALLOON.state[stateOf(h.b)])];
  }
  window.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) {
      if (e.target !== canvas || e.pointerType !== 'mouse' || film) return tooltip.classList.remove('show');
      const now = performance.now();
      if (now - lastHover < 80) return;
      lastHover = now;
      const h = pickAt(e.clientX, e.clientY);
      canvas.classList.toggle('hot', !!h);
      if (h) {
        const [t, s] = nameOf(h);
        tooltip.innerHTML = `<b>${esc(t)}</b><span>${esc(s)}</span>`;
        tooltip.style.left = e.clientX + 'px';
        tooltip.style.top = e.clientY + 'px';
        tooltip.classList.add('show');
      } else tooltip.classList.remove('show');
      return;
    }
    moved += Math.hypot(e.clientX - p[0], e.clientY - p[1]);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) {
        zoomAt = { x: (a[0] + b[0]) / view.w - 1, y: 1 - (a[1] + b[1]) / view.h };
        zoomBy(d / pinch);
      }
      pinch = d;
    }
  });
  canvas.addEventListener('pointerleave', () => tooltip.classList.remove('show'));
  const release = (e) => {
    if (!ptr.delete(e.pointerId)) return;
    pinch = 0;
    if (!ptr.size) canvas.classList.remove('drag');
    if (e.type !== 'pointerup' || ptr.size || moved > 7 || film) return;
    select(pickAt(e.clientX, e.clientY));
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('resize', () => (resize(), closePops()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('taunggyi-quality');
  } catch (e) { /* private mode */ }
  setQuality(QUALITY[saved] ? saved : matchMedia('(pointer: coarse)').matches ? 'mid' : 'high');
  dockSlim();
  resize();
  setWind(S.wind);
  setCover(S.cover);
  showSpeed();
  if (WX[params.get('wx')]) setWeather(params.get('wx'), true);
  const sp = Number(params.get('snow'));
  if (sp >= 1 && sp <= 3) setSnow(sp, true);
  if (params.get('fest') === '1') setFest(true, true);
  setPlaying(params.get('pause') !== '1');
  labelWeather();
  labelSound();

  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
  function tick(now) {
    const ms = now - last;
    last = now;
    const dt = Math.min(0.1, Math.max(0, ms / 1000));
    pipe.adapt(ms);
    stepFilm(dt);
    stepCamera(dt);
    update(dt);
    if (frame++ % pipe.q.every === 0) renderer.shadowMap.needsUpdate = true;
    look.ao = 0.95 - wx.mist * 0.25;
    look.bloom = cur.bloom + wx.fest * 0.1 + wx.flash * 0.3;
    look.exposure = cur.exp * (1 + wx.over * 0.12) * (1 - wx.storm * 0.22) * (1 + wx.flash * 0.45);
    look.cold = Math.min(1, wx.cover * 0.8 + wx.rain * 0.35);
    look.time = simT;
    pipe.render(look);
    fpsT += ms;
    fpsN++;
    if (fpsT > 600) {
      $('#fps').textContent = Math.round((1000 * fpsN) / fpsT);
      fpsT = fpsN = 0;
    }
  }
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['完成', 'Ready', 'ပြီးပါပြီ']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1200);
  if (VIEWS[params.get('view')] || ['ride', 'monk'].includes(params.get('view'))) goView(params.get('view'));

  // a small handle for debugging and automated checks
  window.diorama = window.taunggyi = {
    S, wx, time, cur, balloons, fx, crowd, humans, beasts, camera, controls, pipe, renderer, sky, audio, village, temple, terrain,
    SPOTS, setHour, setPlaying, setWeather, setSnow, setWind, setCover, setFest, setQuality, goView, startFilm, endFilm, select, launch,
    acts: ACTS, get film() { return film; }, get follow() { return follow; }, get sel() { return sel; }, pickAt, flyTo, home,
  };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
