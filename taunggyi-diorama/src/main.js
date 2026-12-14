// Scene assembly, camera rig, time / weather state machine, interaction and main loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { G } from './voxel.js';
import { buildTerrain, TEMPLE, FIELD, POND, SHRINE, PLAZA, HOUSES, terrainY } from './terrain.js';
import { buildTemple } from './temple.js';
import { buildVillage } from './village.js';
import { LightMap } from './lightmap.js';
import { Balloons } from './balloons.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { TIMES, cloneTime, glide, sunDir, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Ambience } from './audio.js';
import { tr, nextLang, onLang } from './i18n.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp;
const deg = Math.PI / 180;

// ---------------------------------------------------------------- loading
const bar = $('.bar span');
const note = $('#loading small');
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
  buildTerrain(scene);
  await step(34, ['雕刻苏拉穆尼寺…', 'Carving Sulamuni Temple…', 'စူဠာမုနိဘုရားကို ထုလုပ်နေသည်…']);
  const temple = buildTemple(scene);
  await step(60, ['种下松林与村庄…', 'Planting pines and villages…', 'ထင်းရှူးပင်များနှင့် ရွာများကို ဖန်တီးနေသည်…']);
  const village = buildVillage(scene);
  await step(78, ['准备热气球…', 'Preparing the balloons…', 'မီးပုံးပျံများကို ပြင်ဆင်နေသည်…']);
  const balloons = new Balloons(scene);
  await step(88, ['邀请僧侣与游客…', 'Inviting monks and visitors…', 'ရဟန်းများနှင့် ခရီးသည်များကို ဖိတ်ခေါ်နေသည်…']);
  const fx = new Fx(scene, { censers: temple.censers, chimneys: village.chimneys, trees: village.trees });
  const crowd = new Crowd(scene, fx);
  const sky = buildSky(scene);
  const lm = new LightMap(renderer, village.lights);
  scene.environment = makeEnv(renderer);
  await step(96, ['点亮灯火…', 'Lighting the lamps…', 'မီးများ ထွန်းညှိနေသည်…']);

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
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    Object.assign(view, { w, h });
    const atHome = !fly && !follow && zoomGoal === 1 && controls.target.distanceTo(home.target) < 0.5;
    // keep the slab, the spire and the balloon layer above the dock on any aspect ratio
    const dock = w < 640 ? 122 : 128;
    const needH = 306, needW = 372;
    const upp = Math.max(needH / (h - dock * 0.8), needW / w);
    view.halfH = (h * upp) / 2;
    view.halfW = (w * upp) / 2;
    home.target.y = 40 - (dock * upp * (w < h ? 0.2 : 0.52)) / Math.cos(ISO);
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
  }

  // smooth flights between views
  function flyTo({ target, az, el, zoom }, dur = 1.8) {
    const a = camAngles();
    let daz = (az ?? a.az) - a.az;
    daz = Math.atan2(Math.sin(daz), Math.cos(daz));
    fly = { t: 0, dur, t0: controls.target.clone(), t1: target.clone(), az0: a.az, daz, el0: a.el, el1: el ?? a.el, z0: camera.zoom, z1: zoom };
    zoomGoal = zoom;
    controls.enabled = false;
  }
  function stepCamera(dt) {
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.dur);
      const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      if (follow) fly.t1.copy(follow.mesh.position);
      setCam(new THREE.Vector3().lerpVectors(fly.t0, fly.t1, k), fly.az0 + fly.daz * k, fly.el0 + (fly.el1 - fly.el0) * k);
      camera.zoom = fly.z0 * Math.pow(fly.z1 / fly.z0, k);
      camera.updateProjectionMatrix();
      if (fly.t >= 1) {
        fly = null;
        controls.enabled = true;
      }
      return;
    }
    if (follow) {
      if (follow.gone) stopFollow();
      else {
        const d = follow.mesh.position.clone().sub(controls.target).multiplyScalar(Math.min(1, dt * 3));
        controls.target.add(d);
        camera.position.add(d);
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
    if (fly) return;
    zoomAt = { x: (e.clientX / view.w) * 2 - 1, y: 1 - (e.clientY / view.h) * 2 };
    zoomBy(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0016));
  }, { passive: false });

  // ---------------------------------------------------------------- state
  const S = { time: 'dusk', snow: 0, rain: false, mist: false, fest: false };
  const cur = cloneTime(TIMES.dusk);
  const wx = { snow: 0, rain: 0, mist: cur.mistBase, over: 0, wind: 0.7, fest: 0, cover: 0 };
  const RATE = [0, 0.2, 0.52, 1];
  const COVER = [0, 0.56, 0.86, 1];
  let time = 0;
  let quality = 'high';

  function update(dt) {
    time += dt;
    G.uTime.value = time;
    glide(cur, TIMES[S.time], 1 - Math.exp(-dt * 0.85));
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    go('snow', RATE[S.snow], 0.5);
    go('rain', S.rain ? 1 : 0, 0.8);
    go('mist', S.mist ? 1 : Math.max(cur.mistBase, S.snow ? 0.46 : 0, S.rain ? 0.5 : 0), 0.45);
    go('over', Math.max(S.rain ? 0.86 : 0, [0, 0.5, 0.72, 0.9][S.snow], S.mist ? 0.34 : 0), 0.5);
    go('wind', 0.65 + (S.rain ? 0.7 : 0) + S.snow * 0.22, 0.4);
    go('fest', S.fest ? 1 : 0, 0.7);
    // snow builds up over ~20-40 s and melts in ~18 s (quicker in rain)
    const cap = COVER[S.snow];
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.018 + 0.034 * wx.snow) * (wx.snow > 0.05 ? 1 : 0));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.055 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    G.uWet.value += ((S.rain ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : 0) - G.uWet.value) * (1 - Math.exp(-dt * 0.4));
    const wa = -0.1 + Math.sin(time * 0.07) * 0.35;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);

    // light
    const over = wx.over;
    sunDir(cur.az, cur.el, sun.position).multiplyScalar(340).add(sun.target.position);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.75);
    sun.intensity = cur.sunI * (1 - over * 0.74);
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b9c9e2').multiplyScalar(0.35 + cur.hemiI * 0.4), over * 0.6);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.35 * (1 - cur.stars));
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value;
    E[1] = 0.4 + cur.lamp * 2.4 + over * 0.5;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.15 + over * 0.3;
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
    sky.uOver.value = over;
    sky.uTime.value = time;
    sky.uAz.value = camAngles().az / Math.PI;
    sky.uFlash.value.multiplyScalar(Math.exp(-dt * 5));

    // movers
    lm.begin();
    balloons.update(dt, time, wx.wind, lm);
    const dark = 1 - over * 0.12;
    fxState.snow = wx.snow;
    fxState.rain = wx.rain;
    fxState.mist = wx.mist;
    fxState.wind = wx.wind;
    fxState.tint.copy(cur.tint).multiplyScalar(dark * (S.time === 'night' ? 0.85 : 1));
    fxState.mistCol.copy(cur.mist).lerp(tmpC.set('#cfd9e8').multiplyScalar(1 - cur.stars * 0.72), over * 0.5).multiplyScalar(1 - cur.stars * 0.35);
    fxState.flies = cur.flies * (1 - Math.min(1, wx.rain + wx.cover * 1.4));
    fxState.lanterns = wx.fest;
    fx.update(dt, fxState, lm);
    crowd.update(dt, time, wx);
    if (S.fest) festival(dt);
    lm.render();
    audio.update(dt, { night: cur.stars, rain: wx.rain, wind: wx.wind, snow: wx.snow, fest: wx.fest });

    village.drifts.visible = wx.cover > 0.24;
    // tree detail follows the zoom level (the camera is orthographic)
    const hi = camera.zoom * (view.h / (view.halfH * 2)) > QUALITY[quality].lod * 3;
    if (hi !== lodHi) {
      lodHi = hi;
      for (const l of village.lod) (l.hi.visible = hi), (l.lo.visible = !hi);
    }
  }
  const tmpC = new THREE.Color();
  const fxState = { tint: new THREE.Color(), mistCol: new THREE.Color() };
  let lodHi = false;

  // ---------------------------------------------------------------- balloon festival
  const audio = new Ambience();
  const fw = { next: 1, launch: 0, n: 0 };
  const FW = ['#ff3a2a', '#ffb52e', '#2fb4ff', '#5cf06a', '#ff4fc8', '#ffe9b8', '#8a63ff'].map((c) => new THREE.Color(c));
  function festival(dt) {
    fw.launch -= dt;
    if (fw.launch <= 0 && balloons.count < balloons.cap) {
      balloons.spawn();
      audio.burner();
      fw.launch = 2.2;
    }
    fw.next -= dt;
    if (fw.next <= 0) {
      fw.next = fw.n++ % 5 === 4 ? 2.6 : 0.35 + Math.random() * 0.9;
      const a = Math.random() * 6.28, r = 45 + Math.random() * 70;
      const c = FW[Math.floor(Math.random() * FW.length)];
      fx.burst(Math.sin(a) * r, 118 + Math.random() * 38, Math.cos(a) * r, c, 22 + Math.random() * 16);
      sky.uFlash.value.copy(c).multiplyScalar(0.05);
      audio.boom();
    }
  }

  // ---------------------------------------------------------------- UI
  const toastEl = $('#toast');
  let toastT = 0;
  /** t: [zh, en, my] */
  function toast(t) {
    toastEl.textContent = tr(t);
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  const btn = (k) => $(`[data-act="${k}"]`);
  const levels = $('#levels');
  const press = (b, on) => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  };
  function sync() {
    document.querySelectorAll('[data-time]').forEach((b) => press(b, b.dataset.time === S.time));
    document.querySelectorAll('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    document.querySelectorAll('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    press(btn('snow'), S.snow > 0);
    press(btn('rain'), S.rain);
    press(btn('mist'), S.mist);
    press(btn('fest'), S.fest);
    press(btn('follow'), !!follow);
    press(btn('sound'), audio.on);
    press(btn('rotate'), controls.autoRotate);
    press(btn('full'), !!document.fullscreenElement);
  }
  function showLevels(on) {
    levels.hidden = !on;
    document.body.classList.toggle('levels-open', on);
    if (!on) return;
    const r = btn('snow').getBoundingClientRect(), w = levels.offsetWidth / 2 + 10;
    levels.style.left = `${clamp(r.left + r.width / 2, w, view.w - w)}px`;
    levels.style.bottom = `${view.h - $('#dock').getBoundingClientRect().top + 8}px`;
  }
  const set = {
    time(t) {
      S.time = t;
    },
    snow(n) {
      S.snow = n;
      if (n) S.rain = false;
      toast([
        ['雪停了，积雪开始融化', 'The snow has stopped and is melting', 'နှင်းရပ်ပြီ'],
        ['小雪飘落', 'Light snow', 'နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞', 'Snow is falling', 'နှင်းကျ'],
        ['大雪，冰雪佛国', 'Heavy snow over the temple', 'နှင်းထူထပ်စွာကျ'],
      ][n]);
    },
    rain(on) {
      S.rain = on;
      if (on) S.snow = 0;
    },
    mist(on) {
      S.mist = on;
    },
    fest(on) {
      S.fest = on;
      balloons.cap = on ? 22 : 15;
      balloons.min = on ? 18 : 10;
      fw.next = 0.8;
      fw.launch = 0;
      if (on) {
        S.time = 'night'; // the fire-balloons fly after dark; the time buttons still work
        toast(['热气球节开始', 'The balloon festival begins', 'တန်ဆောင်တိုင် မီးပုံးပျံပွဲတော် စတင်ပြီ']);
      } else for (const b of balloons.list.filter((x) => x.state === 'cruise' && !x.followed).slice(0, Math.max(0, balloons.count - 13))) (b.state = 'leave'), (b.t = 0);
    },
    quality(q) {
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
      try {
        localStorage.setItem('taunggyi-quality', q);
      } catch (e) { /* private mode */ }
    },
  };

  function stopFollow() {
    if (follow) follow.followed = false;
    follow = null;
    sync();
  }
  function startFollow(b) {
    stopFollow();
    hideInfo();
    follow = b;
    b.followed = true;
    flyTo({ target: b.mesh.position, el: 24 * deg, zoom: Math.max(camera.zoom, view.w < 640 ? 2.6 : 3.2) }, 2);
    toast([`正在跟随：${b.T.zh}`, `Following: ${b.T.en}`, `${b.T.my} နောက်သို့ လိုက်နေသည်`]);
    sync();
  }
  function launch() {
    const { b, full } = balloons.release();
    balloons.update(0, time, wx.wind, { add() {} });
    audio.burner();
    toast(full ? ['天空已满，最早的热气球飘走了', 'The sky is full, so the oldest balloon drifts away', 'ကောင်းကင်ပြည့်နေ၍ အစောဆုံးမီးပုံးပျံ ထွက်ခွာသွားသည်'] : [`${b.T.zh}升空`, `${b.T.en} is taking off`, `${b.T.my} တက်နေသည်`]);
    return b;
  }
  const goHome = () => {
    stopFollow();
    hideInfo();
    controls.autoRotate = false;
    zoomAt = null;
    flyTo(home, 1.8);
  };

  const act = {
    snow() {
      const open = levels.hidden;
      if (!S.snow && open) set.snow(2);
      showLevels(open);
    },
    rain: () => set.rain(!S.rain),
    mist: () => set.mist(!S.mist),
    balloon: launch,
    fest: () => set.fest(!S.fest),
    follow() {
      if (follow) return goHome();
      const rising = balloons.list.filter((b) => b.state === 'inflate' || (b.state === 'rise' && b.y < 60)).pop();
      startFollow(rising || launch());
    },
    sound() {
      toast(audio.toggle() ? ['环境音已开启', 'Ambient sound on', 'သဘာဝအသံ ဖွင့်ထားသည်'] : ['环境音已关闭', 'Ambient sound off', 'သဘာဝအသံ ပိတ်ထားသည်']);
    },
    rotate() {
      controls.autoRotate = !controls.autoRotate;
    },
    full() {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']));
      else toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']);
    },
    home: goHome,
  };
  document.addEventListener('fullscreenchange', sync);
  $('#dock').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act !== 'snow') showLevels(false);
    if (b.dataset.time) set.time(b.dataset.time);
    else act[b.dataset.act]();
    sync();
  });
  levels.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    set.snow(+b.dataset.snow);
    if (!S.snow) showLevels(false);
    sync();
  });
  $('#lang').addEventListener('click', () => {
    showLevels(false);
    nextLang();
  });
  onLang(() => {
    fillCard();
    toastEl.classList.remove('show');
  });
  $('.quality').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    set.quality(b.dataset.q);
    sync();
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ('1234'.includes(k)) set.time(['dawn', 'day', 'dusk', 'night'][+k - 1]);
    else if (k === 's') set.snow((S.snow + 1) % 4);
    else if (k === 'r') act.rain();
    else if (k === 'f') act.mist();
    else if (k === 'b') act.balloon();
    else if (k === 'v') act.fest();
    else if (k === 'h') document.body.classList.toggle('bare');
    else if (k === '0' || k === 'escape') act.home();
    else return;
    sync();
  });

  // ---------------------------------------------------------------- click to look closer
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const SPOTS = [
    { b: box(-12, 48, 2, 12, 66, 12), at: [0, 58, 8], z: 7, el: 16, az: 14, zh: '白色拱门与主佛', en: 'White porch and main Buddha', my: 'စူဠာမုနိ မုခ်ဦး', tx: ['火焰形金色山花下是尖拱入口，殿内金佛常年灯火通明，信众在门前跪拜。', 'A pointed arch under a flame-shaped golden pediment. Lamps burn before the golden Buddha all year, and devotees kneel at the door.', 'မီးလျှံပုံ ရွှေရောင်မုခ်ဦးအောက်တွင် ချွန်သောပေါင်းကူးဝင်ပေါက် ရှိသည်။ ရွှေဘုရားရှေ့တွင် တစ်နှစ်ပတ်လုံး မီးထွန်းထားပြီး ဘုရားဖူးများ ဝတ်ပြုကြသည်။'] },
    { b: box(-24, 48, -48, 24, 84, 0), at: [0, 74, TEMPLE.z], z: 2.5, el: 24, zh: '苏拉穆尼寺', en: 'Sulamuni Temple', my: 'စူဠာမုနိ လောကချမ်းသာဘုရား', tx: ['东枝最醒目的白金佛寺。四面门廊、层层退台的布局致敬蒲甘阿南达寺。', 'The most striking white and gold temple in Taunggyi. Its four porches and stepped terraces pay homage to Ananda Temple in Bagan.', 'တောင်ကြီးမြို့၏ အထင်ရှားဆုံး ရွှေဖြူရောင်ဘုရား ဖြစ်သည်။ မုခ်လေးဖက်နှင့် အဆင့်ဆင့်ပစ္စယာများသည် ပုဂံ အာနန္ဒာဘုရားကို ဂုဏ်ပြုထားခြင်း ဖြစ်သည်။'] },
    { b: box(-10, 84, -34, 10, 132, -14), at: [0, 102, TEMPLE.z], z: 4, el: 18, zh: '金色主塔', en: 'Golden spire', my: 'ရွှေစေတီတော်', tx: ['带棱的“玉米穗”式塔身贴满金箔，塔顶是宝伞、风标与宝珠。', 'The ribbed, corncob-shaped spire is covered in gold leaf and topped by an umbrella, a vane and a jewel.', 'ပြောင်းဖူးပုံ စေတီတော်ကို ရွှေချထားပြီး ထိပ်တွင် ထီးတော်၊ ငှက်မြတ်နားနှင့် စိန်ဖူးတော် ရှိသည်။'] },
    ...[[-41.5, 17.5], [41.5, 17.5], [-22, 17.5], [22, 17.5], [-41.5, -65.5], [41.5, -65.5], [-41.5, -2], [41.5, -2], [-41.5, -46], [41.5, -46], [-22, -65.5], [22, -65.5]].map(([x, z]) => ({
      b: box(x - 4.5, 48, z - 4.5, x + 4.5, 78, z + 4.5), at: [x, 62, z], z: 6, el: 22, zh: '环寺小佛塔', en: 'Encircling stupas', my: 'စေတီရံများ', tx: ['十二座小佛塔环绕主寺，四面佛龛内供奉金佛，入夜后透出暖光。', 'Twelve small stupas surround the temple. Golden Buddhas sit in the niches on each side, and warm light shines out after dark.', 'စေတီငယ် ဆယ့်နှစ်ဆူသည် ဘုရားကို ဝန်းရံထားသည်။ လေးဖက်လိုဏ်များတွင် ရွှေဘုရားများ ကိန်းဝပ်ပြီး ညအချိန်တွင် အလင်းရောင်နွေးနွေး ထွက်သည်။'],
    })),
    { b: box(-10, 12, 26, 10, 48, 98), at: [0, 32, 62], z: 2.8, el: 34, az: 32, zh: '朝圣石阶', en: 'Pilgrim stairway', my: 'စောင်းတန်း', tx: ['三段白色石阶从山脚直通山顶，两侧是雕花栏杆与金色路灯，僧侣每日往来。', 'Three flights of white steps climb from the foot of the hill to the top, between carved balustrades and golden lamps. Monks walk here every day.', 'အဖြူရောင်လှေကားသုံးဆင့်သည် တောင်ခြေမှ တောင်ထိပ်အထိ ရောက်သည်။ ဘေးတွင် ပန်းပုလက်ရန်းနှင့် ရွှေရောင်မီးတိုင်များ ရှိပြီး ရဟန်းများ နေ့စဉ် သွားလာကြသည်။'] },
    { b: box(-17, 12, 98, 17, 54, 118), at: [0, 28, 106], z: 4.4, el: 20, az: 24, zh: '山门与石狮', en: 'Gate and stone lions', my: 'မုခ်ဦးနှင့် ခြင်္သေ့ရုပ်', tx: ['缅式多层塔顶山门，一对白色守护石狮立于两旁。', 'A Burmese gateway with a tiered spire, guarded by a pair of white stone lions called chinthe.', 'အဆင့်ဆင့်ပြာသာဒ်ပါသော မြန်မာ့မုခ်ဦးဖြစ်ပြီး အဖြူရောင် ခြင်္သေ့ရုပ်တစ်စုံက စောင့်ကြပ်နေသည်။'] },
    { b: box(SHRINE.x - 9, SHRINE.h - 8, SHRINE.z - 9, SHRINE.x + 9, SHRINE.h + 34, SHRINE.z + 9), at: [SHRINE.x, SHRINE.h + 12, SHRINE.z], z: 4, el: 22, zh: '山崖小金塔', en: 'Clifftop stupa', my: 'တောင်ပေါ်စေတီ', tx: ['“东枝”在缅语里意为“大山”。石灰岩山崖上的小塔俯瞰全城。', 'Taunggyi means “big mountain” in Burmese. This small stupa on a limestone cliff looks out over the whole town.', '“တောင်ကြီး” ဟူသည် တောင်ကြီးတစ်လုံးဟု အဓိပ္ပာယ်ရသည်။ ထုံးကျောက်ကမ်းပါးပေါ်ရှိ စေတီငယ်မှ မြို့တစ်မြို့လုံးကို မြင်ရသည်။'] },
    { b: box(FIELD.x - 21, 12, FIELD.z - 21, FIELD.x + 21, 26, FIELD.z + 21), at: [FIELD.x, 24, FIELD.z], z: 3, el: 30, zh: '热气球节广场', en: 'Festival ground', my: 'မီးပုံးပျံကွင်း', tx: ['每年缅历八月（公历十一月前后）点灯节，东枝会放飞巨大的手工纸热气球。', 'During the Tazaungdaing festival of lights, around November each year, Taunggyi sends up huge handmade paper balloons.', 'နှစ်စဉ် နိုဝင်ဘာလဝန်းကျင် တန်ဆောင်တိုင်ပွဲတော်တွင် တောင်ကြီးမြို့၌ လက်လုပ်စက္ကူမီးပုံးပျံကြီးများ လွှတ်တင်ကြသည်။'] },
    { b: box(POND.x - 18, 6, POND.z - 14, POND.x + 18, 13, POND.z + 14), at: [POND.x, 12, POND.z], z: 3.6, el: 32, zh: '莲花池', en: 'Lotus pond', my: 'ကြာကန်', tx: ['山脚的静水莲池，下雪时会慢慢结冰。', 'A still pond at the foot of the hill. It slowly freezes when it snows.', 'တောင်ခြေရှိ ငြိမ်သက်သော ကြာကန်ဖြစ်ပြီး နှင်းကျချိန်တွင် ဖြည်းဖြည်းချင်း ရေခဲသွားသည်။'] },
    ...HOUSES.map(([x, z]) => ({ b: box(x - 8, terrainY(x, z), z - 8, x + 8, terrainY(x, z) + 15, z + 8), at: [x, terrainY(x, z) + 7, z], z: 5.4, el: 26, zh: '山脚民居', en: 'Hillside homes', my: 'ရိုးရာရှမ်းအိမ်', tx: ['红色屋顶的木竹民居与高脚屋，入夜后窗户会亮起灯。', 'Red-roofed houses of wood and bamboo, some on stilts. Their windows light up after dark.', 'အနီရောင်အမိုးရှိ သစ်သားနှင့် ဝါးအိမ်များ၊ ခြေတံရှည်အိမ်များ ဖြစ်သည်။ ညအချိန်တွင် ပြတင်းပေါက်များ၌ မီးလင်းသည်။'] })),
  ];
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    info.querySelector('b').textContent = tr([card.zh, card.en, card.my]);
    info.querySelector('p').textContent = tr(card.tx);
  }
  function hideInfo() {
    info.hidden = true;
  }
  info.querySelector('.x').addEventListener('click', goHome);
  const ray = new THREE.Raycaster();
  const hitP = new THREE.Vector3();
  function pickAt(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    let best = null, bd = Infinity;
    for (const b of balloons.list) {
      const c = b.mesh.position.clone();
      c.y += b.T.k === 'elephant' || b.T.k === 'peacock' ? 10 : 9;
      const d = ray.ray.distanceToPoint(c);
      const along = c.sub(ray.ray.origin).dot(ray.ray.direction);
      if (d < 9 && along < bd) (bd = along), (best = { balloon: b });
    }
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const d = hitP.distanceTo(ray.ray.origin);
      if (d < bd) (bd = d), (best = { spot: s });
    }
    return best;
  }
  // a press that barely moves is a click; anything else is a drag / pinch
  const ptr = new Map();
  let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) moved = 0;
    else moved = 99;
    pinch = 0;
    showLevels(false);
    canvas.classList.add('drag');
  });
  window.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) {
      if (e.target === canvas && e.pointerType === 'mouse') canvas.classList.toggle('hot', !!pickAt(e.clientX, e.clientY));
      return;
    }
    moved += Math.hypot(e.clientX - p[0], e.clientY - p[1]);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) {
        zoomAt = { x: ((a[0] + b[0]) / view.w) - 1, y: 1 - (a[1] + b[1]) / view.h };
        zoomBy(d / pinch);
      }
      pinch = d;
    }
  });
  const release = (e) => {
    if (!ptr.delete(e.pointerId)) return;
    pinch = 0;
    if (!ptr.size) canvas.classList.remove('drag');
    if (e.type !== 'pointerup' || ptr.size || moved > 7 || fly) return;
    const h = pickAt(e.clientX, e.clientY);
    if (!h) return;
    if (h.balloon) return startFollow(h.balloon);
    stopFollow();
    const s = h.spot;
    controls.autoRotate = false;
    const mob = view.w < 640;
    flyTo({ target: new THREE.Vector3(...s.at), az: s.az !== undefined ? s.az * deg : undefined, el: s.el * deg, zoom: s.z * (mob ? 0.7 : 1) });
    card = s;
    fillCard();
    info.hidden = false;
    sync();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('resize', () => (resize(), showLevels(false)));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('taunggyi-quality');
  } catch (e) { /* private mode */ }
  set.quality(QUALITY[saved] ? saved : matchMedia('(pointer: coarse)').matches ? 'mid' : 'high');
  resize();
  sync();

  const look = { ao: 1, bloom: 0.4, exposure: 1, cold: 0, time: 0 };
  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
  function tick(now) {
    const ms = now - last;
    last = now;
    const dt = Math.min(0.1, Math.max(0, ms / 1000));
    pipe.adapt(ms);
    stepCamera(dt);
    update(dt);
    if (frame++ % pipe.q.every === 0) renderer.shadowMap.needsUpdate = true;
    look.ao = 0.95 - wx.mist * 0.25;
    look.bloom = cur.bloom + wx.fest * 0.1;
    look.exposure = cur.exp * (1 + wx.over * 0.12);
    look.cold = Math.min(1, wx.cover * 0.8 + wx.rain * 0.35);
    look.time = time;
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

  // small handle for debugging and automated checks
  window.taunggyi = { SPOTS, S, wx, set, act, sync, balloons, fx, crowd, camera, controls, pipe, renderer, flyTo, update, home, deg, sky, cur };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
