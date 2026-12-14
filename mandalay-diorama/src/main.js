// Scene assembly, the clock and the weather, light, interaction, interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, bakeGround, terrainY, groundY, inMoat, sq, G0, WATER, M0, M1, WALL, MID, LO, HI, PEAK, KNOLLS, GARDEN, BELL, TOWER, HOUSES, TEA, ZAYAT, BRIDGE } from './terrain.js';
import { buildPalace, PAL_Z } from './palace.js';
import { buildCity, turn } from './city.js';
import { buildNature } from './nature.js';
import { Moat } from './water.js';
import { Moatlife } from './life.js';
import { LightMap } from './lightmap.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { newLook, lookAtHour, keyLight, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Rig, filmPose, FILM_LEN } from './camera.js';
import { Ambience } from './audio.js';
import { exportGLB, download } from './export.js';
import { CARDS } from './cards.js';
import { tr, nextLang, onLang } from './i18n.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp;
const deg = Math.PI / 180;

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
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();

  await step(6, ['挖开护城河，堆起曼德勒山…', 'Digging the moat, raising Mandalay Hill…', 'ကျုံးတူး၍ မန္တလေးတောင်ကို ဖော်နေသည်…']);
  buildTerrain(scene);
  await step(24, ['雕刻皇宫的七重尖顶…', 'Carving the seven-tiered spire…', 'ခုနစ်ဆင့်ပြာသာဒ်ကို ထုဆစ်နေသည်…']);
  const palace = buildPalace(scene);
  await step(42, ['砌起红砖城墙与十二座城门…', 'Laying the brick walls and twelve gates…', 'အုတ်မြို့ရိုးနှင့် တံခါးဆယ်နှစ်ပေါက်ကို တည်ဆောက်နေသည်…']);
  const city = buildCity(scene);
  await step(58, ['种下棕榈与紫薇，搭起集市…', 'Planting palms and pyinma, opening the market…', 'ထန်းပင်နှင့် ပျဉ်းမပင်များ စိုက်၍ ဈေးဖွင့်နေသည်…']);
  const nature = buildNature(scene);
  bakeGround();
  await step(74, ['荷花入水，锦鲤入池…', 'Setting out lotus and koi…', 'ကြာပန်းနှင့် ငါးများကို ကျုံးထဲ ထည့်နေသည်…']);
  const moat = new Moat(renderer, scene);
  const life = new Moatlife(scene, moat);
  await step(86, ['邀请僧侣、宫人和皇家马车…', 'Inviting monks, courtiers and carriages…', 'ရဟန်းများ၊ နန်းတွင်းသူနန်းတွင်းသားများကို ဖိတ်ခေါ်နေသည်…']);
  const fx = new Fx(scene, { chimneys: nature.chimneys, trees: nature.trees, flowers: nature.flowers, eaves: [...palace.eaves, ...city.eaves] });
  const crowd = new Crowd(scene, fx, life.boats);
  crowd.gates = city.gates;
  const sky = buildSky(scene);
  scene.getObjectByName('sky').layers.set(1);
  const lm = new LightMap(renderer, [...palace.lights, ...city.lights, ...nature.lights]);
  scene.environment = makeEnv(renderer);
  const lod = nature.lod;
  await step(94, ['等待日落…', 'Waiting for sunset…', 'နေဝင်ချိန်ကို စောင့်နေသည်…']);

  // ---------------------------------------------------------------- light and camera
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 1.6;
  scene.add(hemi, sun, sun.target);
  for (const l of [hemi, sun]) l.layers.enable(1);
  const camera = new THREE.PerspectiveCamera(14, 1, 1, 3000);
  camera.layers.enable(1);
  const rig = new Rig(camera, canvas);
  const pipe = new Pipeline(renderer, scene, camera);
  pipe.before = () => moat.reflect(camera);
  const view = { w: 1, h: 1 };
  /** words under the icons where they fit, icons alone where they do not */
  function fitDock() {
    const d = $('#dock'), t = d.querySelector('.tools');
    d.classList.remove('slim');
    if (view.w <= 640 || t.scrollWidth > view.w - 26) d.classList.add('slim');
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    Object.assign(view, { w, h });
    fitDock();
    const atHome = rig.mode === 'orbit' && !rig.fly && rig.goalH === rig.home.h && rig.cur.target.distanceTo(rig.home.target) < 1;
    // the whole slab and the spire must fit above the dock on any screen shape
    const dock = Math.min(176, h * 0.24), top = Math.min(40, h * 0.05), free = h - dock - top;
    rig.home.h = Math.max((368 * h) / free, (w < h ? 490 : 476) * (h / w));
    rig.home.target.y = -rig.home.h * 0.5 * ((dock - top) / h) * 0.72;
    rig.home.target.y = Math.max(0, rig.home.target.y);
    camera.aspect = w / h;
    if (atHome) {
      rig.cur.target.copy(rig.home.target);
      rig.cur.h = rig.goalH = rig.home.h;
    }
    pipe.resize(w, h);
    moat.resize(pipe.W, pipe.H);
    sky.uRes.value.set(w, h);
    rig.apply();
  }

  // ---------------------------------------------------------------- state
  const S = { hour: 17.5, speed: 0, paused: false, jump: null, snow: 0, depth: 0.6, flakes: 0.6, wind: 0.3, cloud: false, mist: false, rain: false, storm: false, breeze: false, bow: false, fest: false };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, mist: 0, cloud: 0, over: 0, wind: 0.6, bow: 0, cover: 0, fest: 0, storm: 0, night: 0 };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false, boltIn = 4, fireIn = 1, ring = null;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new THREE.Vector3();
  const st = { tint: new THREE.Color() };
  const ls = { lm };
  const fogCol = new THREE.Color();
  const audio = new Ambience();
  const FIRE = ['#ff5a4a', '#ffc64a', '#7ae06a', '#5ab8ff', '#ff7ad0', '#c08aff', '#ffe9a8'];

  function update(dt) {
    time += dt;
    G.uTime.value = time;
    // ---- clock: jumps run forward through the hours instead of cutting
    if (S.jump) {
      const j = S.jump;
      j.t = Math.min(1, j.t + dt / j.dur);
      const k = j.t * j.t * (3 - 2 * j.t);
      S.hour = (j.from + j.d * k + 24) % 24;
      if (j.t >= 1) S.jump = null;
    } else if (!S.paused) S.hour = (S.hour + (S.speed * dt) / 60) % 24;
    lookAtHour(S.hour, cur);
    const key = keyLight(S.hour, sun.position);
    const night = (wx.night = cur.stars);

    // ---- weather eases from one state to the next over a few seconds
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    go('snow', RATE[S.snow] * (0.35 + S.flakes * 1.1), 0.5);
    go('rain', S.storm ? 1.25 : S.rain ? 0.75 : 0, 0.6);
    go('storm', S.storm ? 1 : 0, 0.5);
    go('cloud', S.cloud || S.storm ? 1 : S.rain ? 0.6 : S.snow ? 0.5 : 0.14, 0.45);
    go('mist', Math.max(S.mist ? 1 : 0, S.rain ? 0.28 : 0, S.snow ? 0.2 : 0), 0.45);
    go('over', Math.max(S.storm ? 0.96 : S.rain ? 0.76 : 0, [0, 0.5, 0.74, 0.92][S.snow], S.mist ? 0.12 : 0, S.cloud ? 0.24 : 0), 0.45);
    go('wind', 0.15 + S.wind * 1.5 + (S.breeze ? 0.45 : 0) + (S.snow === 3 ? 0.35 : 0) + (S.rain ? 0.2 : 0) + (S.storm ? 0.7 : 0), 0.5);
    go('fest', S.fest ? 1 : 0, 0.55);
    if (bowT > 0) bowT -= night > 0.4 ? dt * 12 : dt;
    go('bow', (S.bow || bowT > 0) && !S.rain ? 1 - night * 0.78 : 0, 0.5);
    // snow builds up over 20-40 s, melts in about 20 s (rain washes it away faster)
    const cap = COVER[S.snow] * (0.3 + 0.7 * S.depth);
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.014 + 0.05 * Math.min(1, wx.snow)) * (wx.snow > 0.04 ? 1 : 0) * (S.rain ? 0.4 : 1));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.048 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    G.uThick.value += (S.depth - G.uThick.value) * Math.min(1, dt * 1.5);
    const wet = S.rain ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : S.bow || bowT > 0 ? 0.35 : 0;
    G.uWet.value += (wet - G.uWet.value) * (1 - Math.exp(-dt * 0.4));
    G.uCloudy.value = clamp(wx.cloud * 1.15 - 0.16, 0, 1) * (1 - wx.over * 0.6) * (1 - night * 0.6);
    const wa = -0.25 + Math.sin(time * 0.07) * 0.3;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);
    if (wx.storm > 0.5 && (boltIn -= dt) < 0) {
      boltIn = 3 + Math.random() * 7;
      const a = Math.random() * 6.28, r = 110 + Math.random() * 70;
      fx.strike(clamp(MID + Math.cos(a) * r, LO + 6, HI - 6), clamp(MID + Math.sin(a) * r, LO + 6, HI - 6));
      audio.thunder(Math.random());
    }

    // ---- light
    const over = wx.over, cam = rig.cur;
    look.focus = rig.dist;
    // the shadow map covers what is on screen: all of the slab, or a tighter box close up
    const near = cam.h * Math.max(1, camera.aspect) * 0.8;
    const ext = rig.mode === 'walk' ? 70 : near > 130 || rig.mode === 'film' || rig.mode === 'lookout' ? 234 : near > 62 ? 130 : 70;
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 900 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = ext * 0.0019;
    }
    const dir = tmpV.copy(sun.position).normalize();
    pipe.fogU.uSunDir.value.copy(dir);
    sky.uSun.value.copy(dir);
    moat.u.uSunV.value.copy(dir);
    const tx = ext > 200 ? MID : clamp(cam.target.x, LO, HI), tz = ext > 200 ? MID : clamp(cam.target.z, LO, HI);
    const snap = (ext * 2) / (sun.shadow.mapSize.x / 8);
    sun.target.position.set(Math.round(tx / snap) * snap, 24, Math.round(tz / snap) * snap);
    sun.position.copy(dir).multiplyScalar(440).add(sun.target.position);
    const beam = key * (1 - over * 0.72);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.7);
    sun.intensity = cur.sunI * beam;
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b4c6e0').multiplyScalar(0.3 + cur.hemiI * 0.4 * (1 - night)), over * 0.65);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.4 * (1 - night)) * (1 - wx.storm * 0.25);
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value, F = wx.fest;
    const flick = 0.96 + 0.04 * Math.sin(time * 5.1) * Math.sin(time * 3.3);
    const eye = rig.mode === 'walk' || rig.mode === 'lookout' || rig.mode === 'film' ? 0.5 : 1; // lamps at arm's length
    E[1] = (0.35 + cur.lamp * 2.4 * eye + over * 0.5 + F * 0.8 * eye) * flick;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.1 + over * 0.3 + F * 0.5;
    E[4] = 0.4 + F * 1.5 * flick;
    E[5] = 2.6;
    E[6] = 0.9 + cur.lamp * 0.8;
    G.uLampPow.value = cur.lamp + over * 0.12 + F * 0.12;
    G.uFlood.value = cur.flood * 1.0 + F * 0.3 * (0.3 + night);

    // ---- sky, water, mist
    sky.uTop.value.copy(cur.top);
    sky.uMid.value.copy(cur.mid);
    sky.uBot.value.copy(cur.bot);
    sky.uCloud.value.copy(cur.cloud);
    sky.uStars.value = cur.stars;
    sky.uMoon.value = cur.moon;
    sky.uDisc.value = cur.disc * (1 - night);
    sky.uSx.value = S.hour < 12 ? 0.86 : 0.15;
    sky.uOver.value = over;
    sky.uCl.value = wx.cloud;
    sky.uTime.value = time;
    sky.uAz.value = cam.az / Math.PI;
    sky.uMeteor.value = S.hour > 21 || S.hour < 4.5 ? 1 : 0.25 * night;
    sky.uPersp.value = THREE.MathUtils.smoothstep(cam.fov, 26, 42);
    sky.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    moat.u.uSky.value.copy(cur.water).lerp(tmpC.copy(cur.mid).multiplyScalar(0.8), over * 0.6);
    moat.u.uGlint.value.copy(cur.glint).multiplyScalar((1 - over * 0.75) * (night ? 0.45 + 0.55 * (1 - night) : 1));
    moat.u.uMistW.value = Math.min(1, wx.rain);
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beam);
    f.uMist.value = wx.mist * 1.1 + cur.haze * 0.22;
    f.uHaze.value = cur.haze * (0.8 + wx.mist * 0.5) + Math.min(1, wx.snow) * 0.5 + wx.rain * 0.4;
    const dawn = Math.max(0, 1 - Math.abs(S.hour - 5.8) / 1.6);
    f.uMoat.value = dawn * 0.9 + wx.mist * 0.9 + wx.cover * 0.5;
    f.uHill.value = 0.55 + cur.haze * 0.6 + wx.mist * 1.2 + over * 0.5;
    f.uShaft.value = cur.shaft;
    f.uFocus.value.copy(cam.target);

    // ---- movers
    lm.begin();
    for (const g of city.gates) {
      // people or wheels in the doorway: the guards wait before closing
      if (g.want < g.open && crowd.inGate(g)) {
        if (g.open > 0.75) continue;
        g.want = 1;
      }
      // traffic that waits long enough is let through
      if (g.asked) (g.wait = (g.wait || 0) + dt), (g.asked = 0);
      else g.wait = 0;
      if (g.wait > 1.2 && !(g.hold > 0)) g.want = 1;
      g.step(dt);
    }
    Object.assign(ls, { hour: S.hour, night, ice: wx.cover, wind: wx.wind, fest: F });
    life.update(dt, time, ls);
    city.fest.visible = F > 0.02;
    if (F > 0.02) for (const l of city.festL) lm.add(l.x, l.z, 8, 0.6 * F, 0.17 * F, 0.06 * F, 0);
    // fireworks over the palace
    if (F > 0.8 && (fireIn -= dt) < 0) {
      fireIn = 0.3 + Math.random() * 0.75;
      const q = fx.burst(-30 + (Math.random() - 0.5) * 170, 108 + Math.random() * 34, -40 + (Math.random() - 0.5) * 90, FIRE[Math.floor(Math.random() * FIRE.length)], 30 + Math.random() * 18);
      q.x = 1;
    }
    for (const q of fx.shells) if (q.o.w > 0 && q.o.w < 2) {
      const k = (2 - q.o.w) * 0.45;
      lm.add(q.o.x, q.o.z, 80, q.c.x * k, q.c.y * k, q.c.z * k, 0);
      if (q.fresh) (q.fresh = false), audio.on && (audio.hiss(500, 0.9, 0.16, 'lowpass'), audio.hiss(3600, 1.2, 0.035, 'highpass', 0.25));
    }
    Object.assign(st, {
      snow: Math.min(1, wx.snow), rain: Math.min(1, wx.rain), cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, fest: F, big: clamp(cam.h / 170, 0.8, 2.4),
      flies: cur.flies * (1 - Math.min(1, wx.rain + wx.cover * 1.4)), wings: clamp((S.hour - 6.5) * 1.5, 0, 1) * clamp((18.3 - S.hour) * 1.5, 0, 1) * (1 - Math.min(1, wx.rain * 1.5 + wx.cover * 1.6)),
    });
    st.tint.copy(cur.tint).multiplyScalar((1 - over * 0.1) * (1 - night * 0.12));
    fx.update(dt, st);
    crowd.update(dt, time, wx);
    lm.render();
    moat.simulate(dt, Math.min(1.2, wx.rain), wx.cover);
    nature.drifts.visible = wx.cover > 0.2;

    // ---- the bell swings for a while after it is struck
    if (ring) {
      ring.t += dt;
      palace.bell.rotation.x = Math.sin(ring.t * 2.5) * 0.36 * Math.exp(-ring.t * 0.15);
      const n = Math.floor((ring.t * 2.5) / Math.PI + 0.5);
      if (n !== ring.n && n % 2 === 1 && ring.t < 9) (ring.n = n), audio.bell([BELL.x, G0 + 12, BELL.z]);
      if (ring.t > 26) (palace.bell.rotation.x = 0), (ring = null);
    }

    // ---- sound follows the camera
    for (const c of crowd.carts) if (c.hoof) audio.knock(c.x, c.y, c.z, c.beast);
    if (audio.on) {
      const d = Math.min(rig.dist, cam.h * 0.55), p = camera.position, t = cam.target, k = d / rig.dist;
      const m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      audio.update(dt, { hour: S.hour, night, rain: Math.min(1, wx.rain), wind: wx.wind, snow: Math.min(1, wx.snow), fest: S.fest || S.music ? 1 : 0, ear, water: nearestWater(ear.x, ear.z) });
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const d = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / d > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }

    look.ao = 0.95 - wx.mist * 0.2;
    look.bloom = (cur.bloom + Math.min(1, wx.snow) * 0.03 + F * 0.06) * (eye < 1 ? 0.65 : 1);
    look.exposure = cur.exp * (1 + over * 0.1) * (1 - wx.storm * 0.1);
    look.cold = Math.min(1, wx.cover * 0.75 + wx.rain * 0.25);
    look.time = time;
    look.dof = rig.mode === 'film' ? 3 : rig.mode === 'walk' || rig.mode === 'lookout' ? 1 : 2.4;
  }
  /** the closest bit of moat to a point */
  function nearestWater(x, z) {
    const r = sq(x, z) || 1, k = clamp(r, M0 + 4, M1 - 4) / r;
    return [x * k, z * k];
  }

  // ---------------------------------------------------------------- interface
  const toastEl = $('#toast');
  let toastT = 0;
  /** t: [zh, en, my] */
  function toast(t) {
    toastEl.textContent = tr(t);
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }
  const press = (b, on) => {
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', !!on);
  };
  const acts = (k) => $$(`[data-act="${k}"]`);
  const calm = () => !S.snow && !S.rain && !S.cloud && !S.mist && !S.bow;
  const VIEWS = ['walk', 'hall', 'lookout', 'garden', 'gallery', 'yard'];
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.7));
    const on = { sun: calm(), cloud: S.cloud, mist: S.mist, storm: S.storm, breeze: S.breeze, bow: S.bow };
    $$('[data-wx]').forEach((b) => press(b, on[b.dataset.wx]));
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    const A = {
      rain: S.rain && !S.storm, mist: S.mist, rotate: rig.auto, festival: S.fest, mute: !audio.on, music: S.music, full: !!document.fullscreenElement, elephant: tour === 'elephant', lotus: tour === 'lotus',
      ride: tour === 'ride', boat: tour === 'boat', cinema: tour === 'cinema',
    };
    for (const k of VIEWS) A[k] = tour === k;
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.cloud || S.storm || S.breeze || S.bow);
    press($('[data-pop="view"]'), VIEWS.includes(tour));
    $$('[data-pop]').forEach((b) => {
      b.classList.toggle('open', b.dataset.pop === pop);
      b.setAttribute('aria-expanded', b.dataset.pop === pop);
    });
    $('#play').classList.toggle('paused', S.paused);
    for (const [id, v] of [['wind', S.wind], ['wind2', S.wind], ['depth', S.depth], ['flakes', S.flakes], ['volume', audio.vol]]) {
      const i = $('#' + id);
      i.value = Math.round(v * 100);
      i.parentElement.querySelector('output').textContent = i.value;
    }
  }
  let pop = null;
  function openPop(k) {
    pop = k;
    $$('.pop').forEach((p) => (p.hidden = p.id !== `pop-${k}`));
    document.body.classList.toggle('pop-open', !!k);
    if (!k) return;
    const p = $(`#pop-${k}`), r = $(`[data-pop="${k}"]`).getBoundingClientRect(), d = $('#dock').getBoundingClientRect();
    const w = p.offsetWidth / 2 + 10;
    p.style.left = `${clamp(r.left + r.width / 2, w, view.w - w) - p.offsetWidth / 2}px`;
    p.style.bottom = `${view.h - d.top + 6}px`;
  }

  // ---- time
  const speedOf = (v) => (v <= 0 ? 0 : 0.1 * Math.pow(900, v / 100)); // game minutes per real second
  function setSpeed(v) {
    S.speed = speedOf(v);
    const m = S.speed;
    $('#speedOut').textContent = m === 0 ? tr(['静止', 'Stopped', 'ရပ်']) : `${m < 10 ? m.toFixed(1) : Math.round(m)} ${tr(['分/秒', 'min/s', 'မိနစ်/စက္ကန့်'])}`;
  }
  $('#lang').addEventListener('click', () => {
    openPop(null);
    nextLang();
    fitDock();
    sync();
  });
  onLang(() => {
    if (leaveT) leave.textContent = tr(leaveT);
    fillCard();
    setSpeed(+$('#speed').value);
    toastEl.classList.remove('show');
  });
  let shown = '';
  function showClock() {
    const m = Math.floor(S.hour * 60 + 0.02) % 1440;
    const t = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (t === shown) return;
    shown = t;
    $('#now').textContent = t;
    if (!$('#hour').matches(':active')) $('#hour').value = S.hour;
    $('#hour').setAttribute('aria-valuetext', t);
    if (!S.jump) $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - S.hour) < 0.7));
  }

  const daylight = () => S.hour > 5.6 && S.hour < 18.3;
  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
    },
    snow(n) {
      S.snow = n;
      if (n) (S.rain = S.storm = S.bow = false), (bowT = 0);
      toast([
        ['雪停了，皇宫正慢慢化雪', 'The snow has stopped; the palace is thawing', 'နှင်းရပ်ပြီ၊ နန်းတော် ပြန်လည်နွေးလာသည်'],
        ['小雪飘落皇宫', 'Light snow over the palace', 'နန်းတော်ပေါ် နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞', 'Snow is falling', 'နှင်းကျ'],
        ['暴雪来临，化作冰雪皇宫', 'A blizzard turns the palace to ice', 'နှင်းမုန်တိုင်း'],
      ][n]);
    },
    rain(on, storm = false) {
      if (S.rain && !on && daylight()) (bowT = 45), toast(['雨停了，彩虹出现', 'The rain has passed: a rainbow', 'မိုးစဲပြီ၊ သက်တံပေါ်လာသည်']);
      S.rain = on;
      S.storm = on && storm;
      if (on) (bowT = 0), (S.snow = 0), (S.bow = false);
    },
    wx(k) {
      if (k === 'sun') {
        if (S.snow || S.rain) toast(['天空放晴', 'The sky is clearing', 'နေသာ']);
        Object.assign(S, { snow: 0, cloud: false, mist: false, rain: false, storm: false, bow: false, breeze: false });
        bowT = 0;
      } else if (k === 'storm') {
        set.rain(!S.storm, true);
        boltIn = 2.5;
      } else if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) (S.rain = S.storm = false), toast(daylight() ? ['雨后彩虹', 'A rainbow after the rain', 'သက်တံ'] : ['夜里的月虹，颜色较淡', 'A pale moonbow', 'လရောင်သက်တံ']);
      } else S[k] = !S[k];
    },
    quality(q) {
      quality = q;
      const Q = QUALITY[q];
      pipe.setQuality(Q);
      [moat.scale, moat.every] = { low: [0.3, 2], mid: [0.4, 1], high: [0.5, 1], ultra: [0.75, 1] }[q];
      moat.resize(pipe.W, pipe.H);
      fx.density = Math.min(1, Q.density);
      for (const g of nature.grass) g.m.count = Math.round(g.n * Math.min(1, Q.density));
      const size = Math.min(Q.shadow, renderer.capabilities.maxTextureSize);
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      renderer.shadowMap.needsUpdate = true;
      try {
        localStorage.setItem('mandalay-quality', q);
      } catch (e) { /* private mode */ }
    },
    festival(on) {
      S.fest = on;
      if (on) {
        if (daylight() || S.hour < 5) set.hour(19.1, 4);
        fireIn = 5;
        openPop(null);
        if (!audio.on) (heard = true), audio.start();
        toast(['皇家庆典开始：灯笼点亮，河灯入水，烟花升空', 'The royal festival begins: lanterns, river lights, fireworks', 'တော်ဝင်ပွဲတော် စတင်ပြီ']);
      } else toast(['庆典结束，灯火渐渐安静下来', 'The festival is over; the lights grow quiet', 'ပွဲတော် ပြီးဆုံးပြီ']);
    },
  };

  // ---------------------------------------------------------------- tours
  let tour = null;
  const leave = $('#leave');
  let leaveT = null;
  function enter(k, label) {
    endTour(false);
    tour = k;
    rig.auto = false;
    hideInfo();
    openPop(null);
    leaveT = label;
    leave.textContent = tr(label);
    leave.hidden = false;
    $('#pad').hidden = k !== 'walk' && k !== 'hall';
    document.body.classList.toggle('film', k === 'cinema');
    sync();
  }
  /** back = fly to the overview as well */
  function endTour(back = true) {
    if (tour === 'cinema') {
      crowd.carts[0].film = null;
      crowd.carts[0].v = crowd.carts[0].speed;
    }
    tour = null;
    leave.hidden = true;
    $('#pad').hidden = true;
    document.body.classList.remove('film');
    if (back) rig.orbit({ target: rig.home.target.clone(), az: rig.home.az, el: rig.home.el, h: rig.home.h }, 2.6);
    sync();
  }
  leave.addEventListener('click', () => endTour());
  const tall = () => (view.w < view.h ? 1.5 : 1);
  /** fly to a place and leave a way back */
  const visit = (k, label, at, h, el, az, dur = 2.4, fov) => {
    enter(k, label);
    rig.orbit({ target: new THREE.Vector3(...at), h: h * tall(), el: el * deg, az: az * deg, fov }, dur);
  };
  const OUT = { garden: ['离开花园', 'Leave the garden', 'ဥယျာဉ်မှ ထွက်ရန်'], gallery: ['离开长廊', 'Leave the gallery', 'စင်္ကြံမှ ထွက်ရန်'], yard: ['离开庭院', 'Leave the courtyard', 'ရင်ပြင်မှ ထွက်ရန်'], lotus: ['离开荷塘', 'Leave the lotus', 'ကြာကန်မှ ထွက်ရန်'] };
  const walkHint = () => (view.w < 900 ? ['退出漫步 · 拖动转头，方向键行走', 'Stop walking · drag to look, arrows to move', 'ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ၊ မြှားဖြင့် လျှောက်ပါ'] : ['退出漫步 · WASD 行走，Shift 快走，拖动转头', 'Stop walking · WASD to move, Shift to hurry, drag to look', 'ထွက်ရန် · WASD ဖြင့် လျှောက်ပါ၊ Shift ဖြင့် မြန်မြန်၊ ဆွဲ၍ ကြည့်ပါ']);
  const tours = {
    walk() {
      enter('walk', walkHint());
      rig.keys.clear();
      rig.first('walk', { x: 3.4, z: 103, y: 0, yaw: Math.PI + 0.06, pitch: 0.1 }, null, 3.4);
    },
    hall() {
      enter('hall', ['离开大殿 · 可以走动，拖动转头', 'Leave the hall · walk around, drag to look', 'နန်းဆောင်မှ ထွက်ရန် · လျှောက်ကြည့်နိုင်သည်']);
      rig.keys.clear();
      rig.first('walk', { x: 0, z: 31, y: 0, yaw: Math.PI, pitch: 0.1 }, null, 3.4);
      toast(['中央大殿的狮子宝座', 'The Lion Throne in the great audience hall', 'သီဟာသနပလ္လင်တော်']);
    },
    lookout() {
      enter('lookout', ['走下瞭望塔 · 拖动俯瞰全城', 'Leave the tower · drag to look over the city', 'မျှော်စင်မှ ဆင်းရန် · ဆွဲ၍ ကြည့်ပါ']);
      rig.first('lookout', { x: TOWER.x - 5.6, y: G0 + 35.4, z: TOWER.z + 4.6, yaw: Math.atan2(-50, 34), pitch: -0.3 }, null, 3.2);
    },
    garden: () => visit('garden', OUT.garden, [46.5, G0 + 2.5, 44], 33, 33, 42, 2.8, 50),
    gallery() {
      enter('gallery', OUT.gallery);
      rig.first('lookout', { x: 29.3, y: G0 + 4, z: 62.6, yaw: Math.PI - 0.1, pitch: 0.03 }, null, 3.2);
    },
    yard: () => visit('yard', OUT.yard, [-3, G0 + 5, 41], 36, 19, 26, 2.8, 52),
    ride(c = crowd.carts[0]) {
      enter('ride', ['离开马车 · 拖动转动视角，滚轮调整距离', 'Leave the carriage · drag to turn, scroll to zoom', 'ထွက်ရန် · ဆွဲ၍ လှည့်ပါ၊ ဘီးဖြင့် ချဲ့ပါ']);
      const p = new THREE.Vector3();
      rig.follow(() => ({ pos: p.set(c.x * 0.6 + (c.hx ?? c.x) * 0.4, c.y + 4.2, c.z * 0.6 + (c.hz ?? c.z) * 0.4), yaw: c.yaw }), { h: 15 * tall(), el: 13 * deg, az: -0.2, fov: 42, chase: true }, 3.2);
      toast(['跟随皇家马车，过桥入城', 'Over the bridge and into the palace with the royal carriage', 'တော်ဝင်မြင်းလှည်းနှင့်အတူ နန်းတော်သို့']);
    },
    boat(b = life.boats[0]) {
      enter('boat', ['离开游船 · 拖动可环绕', 'Leave the boat · drag to look around', 'လှေမှ ဆင်းရန် · ဆွဲ၍ လှည့်ကြည့်ပါ']);
      const p = new THREE.Vector3();
      rig.follow(() => ({ pos: p.set(b.x, b.y + 2.6, b.z), yaw: b.yaw }), { h: (b.royal ? 24 : 20) * tall(), el: 25 * deg, az: 0.35, fov: 34, chase: true }, 3);
      toast(b.royal ? ['跟随皇家画舫游护城河', 'Round the moat with the royal barge', 'တော်ဝင်ဖောင်တော်ဖြင့် ကျုံးပတ်ခြင်း'] : ['乘木船环游护城河', 'Round the moat by wooden boat', 'သစ်သားလှေဖြင့် ကျုံးပတ်ခြင်း']);
    },
    elephant() {
      const a = crowd.elephant, p = new THREE.Vector3();
      a.call ||= 1;
      a.salute = 1.6;
      enter('elephant', ['离开大象', 'Leave the elephant', 'ဆင်ထံမှ ထွက်ရန်']);
      rig.follow(() => ({ pos: p.set(a.x, a.y + 5, a.z), yaw: a.yaw }), { h: 17 * tall(), el: 15 * deg, az: 2.45, fov: 44, chase: true }, 2.6);
      audio.trumpet(a.x, a.y + 5, a.z);
      toast(['皇家大象踱步走向庭院', 'The royal elephant sets out for the courtyard', 'တော်ဝင်ဆင် ရင်ပြင်သို့ ထွက်ခွာသည်']);
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      Object.assign(S, { snow: 0, rain: false, storm: false, mist: false, cloud: false, bow: false });
      set.hour(17.15, 2.4);
      const c = crowd.carts[0], L = c.path.len;
      let T = 0;
      city.front.want = 1;
      // clear the road and the river for the shot
      crowd.carts[2].d = L * 0.55;
      life.boats[0].d = life.frontD - 34;
      life.boats[1].d = life.frontD + 190;
      c.film = () => 14 + (T - 14.5) * 4.3;
      c.d = c.film();
      rig.film((t) => {
        T = t;
        if (!S.jump && t > 0) S.hour = 17.15 + Math.min(1, t / (FILM_LEN - 8)) * 2.1;
        if (t > 40 && life.lamps.length < 70 && Math.random() < 0.12) life.release(true, true);
        if (t > 50 && !S.snow) S.snow = 2;
        return filmPose(t);
      }, () => endTour());
    },
  };

  const wait = () => new Promise((r) => setTimeout(r, 60));
  async function shoot(w) {
    if (quiet) return;
    quiet = true;
    try {
      const a = view.w / view.h, W = a >= 1 ? w : Math.round(w * a), H = a >= 1 ? Math.round(w / a) : w;
      toast([`正在渲染 ${W}×${H} 高清截图…`, `Rendering a ${W}×${H} image…`, `${W}×${H} ဓာတ်ပုံကို ပြင်ဆင်နေသည်…`]);
      await wait();
      const blob = await pipe.capture(look, W, H);
      if (!blob) throw new Error('empty image');
      download(blob, `mini-mandalay-${shown.replace(':', '')}-${W}x${H}.png`);
      toast(['截图已保存到下载文件夹', 'Image saved to your downloads folder', 'ဓာတ်ပုံကို ဒေါင်းလုဒ်ဖိုင်တွဲတွင် သိမ်းပြီးပါပြီ']);
    } catch (e) {
      console.error(e);
      toast(['显存不足，无法渲染这个尺寸，请换小一号', 'Not enough graphics memory for this size. Try a smaller one.', 'ဂရပ်ဖစ်မှတ်ဉာဏ် မလုံလောက်ပါ။ ပိုသေးသောအရွယ်ကို ရွေးပါ။']);
      pipe.build();
    }
    quiet = false;
  }
  const single = (m) => {
    const o = new THREE.Mesh(m.geometry, m.material);
    o.name = m.name;
    return o;
  };
  const models = {
    palace: () => [palace.main], tower: () => [palace.tower], bell: () => [palace.belfry, palace.bell], bridge: () => [single(city.bridges)],
    gate: () => ['gate', 'gate pavilion', 'gate doors'].map((n) => scene.children.find((o) => o.name === n)),
    all: () => [scene],
  };
  async function glb(k) {
    if (quiet) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(k === 'all' ? ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] : ['正在导出模型…', 'Exporting the model…', 'မော်ဒယ်ကို ထုတ်ယူနေသည်…']);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'lightning', 'grass', 'red flowers', 'yellow flowers', ...(S.fest ? [] : ['festival lantern'])];
      const blob = await exportGLB(models[k](), { skip });
      download(blob, `mini-mandalay${k === 'all' ? '' : '-' + k}.glb`);
      const mb = `${(blob.size / 1048576).toFixed(1)} MB`;
      toast([`GLB 已保存（${mb}）`, `GLB saved (${mb})`, `GLB သိမ်းပြီးပါပြီ (${mb})`]);
    } catch (e) {
      console.error(e);
      toast(['导出失败，请检查网络后重试', 'Export failed. Check your connection and try again.', 'ထုတ်ယူ၍မရပါ။ အင်တာနက်ကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။']);
    }
    $$('[data-glb]').forEach((b) => (b.disabled = false));
    quiet = false;
  }

  let heard = false;
  const wake = () => {
    heard = true;
    if (!audio.on) audio.start();
  };
  function toll(fly = true) {
    wake();
    ring = { t: 0, n: 0 };
    audio.bell([BELL.x, G0 + 12, BELL.z]);
    if (fly) showCard('bell');
  }
  let lotusI = 0;
  function seeLotus(x, z) {
    const f = life.bloom(x, z);
    enter('lotus', OUT.lotus);
    const out = Math.atan2(f.x, f.z);
    rig.orbit({ target: new THREE.Vector3(f.x, f.y + 0.9, f.z), h: 9.5 * tall(), el: 24 * deg, az: Math.abs(f.x) > 88 || Math.abs(f.z) > 88 ? out + Math.PI + 0.5 : 0.5 }, 2.4);
    audio.plash(f.x, f.z, 0.1);
  }
  const act = {
    rain: () => set.rain(S.storm || !S.rain),
    mist: () => set.wx('mist'),
    lotus() {
      if (tour === 'lotus' && lotusI % 5 === 0) return endTour();
      const b = life.beds[life.beds.length - 5 + (lotusI++ % 5)];
      if (!daylight()) toast(['夜里荷花合拢，这一朵为你绽放', 'Lotus close at night; this one opens for you', 'ညတွင် ကြာပန်းပိတ်သော်လည်း ဤပန်းက သင့်အတွက် ပွင့်သည်']);
      seeLotus(b[0], b[1]);
    },
    boat: () => (tour === 'boat' ? endTour() : tours.boat(life.boats[lotusI % 2])),
    ride: () => (tour === 'ride' ? endTour() : tours.ride()),
    elephant: () => (tour === 'elephant' ? endTour() : tours.elephant()),
    lamp() {
      const l = life.release();
      audio.plash(l.x, l.z);
      setTimeout(() => audio.plash(l.x, l.z, 0.12), 1150);
      // bring the bridge into view the first time, then leave the camera alone
      if (rig.mode === 'orbit' && rig.goalH > 150 && !rig.fly) rig.orbit({ target: new THREE.Vector3(4, 12, 101), h: 62 * tall(), el: 26 * deg, az: 30 * deg }, 2.4);
      toast(S.hour > 18 || S.hour < 5.5 ? ['一盏莲花河灯漂入护城河', 'A lotus lantern drifts into the moat', 'ကြာပုံမီးပုံးတစ်လုံး ကျုံးထဲသို့ မျောသွားသည်'] : ['河灯已入水，夜里看会更美', 'A lantern is afloat; it glows best at night', 'မီးပုံး မျောပြီ၊ ညတွင် ပိုလှသည်']);
    },
    festival: () => set.festival(!S.fest),
    bell: () => toll(),
    cinema: () => (tour === 'cinema' ? endTour() : tours.cinema()),
    mute() {
      heard = true;
      toast(audio.toggle() ? ['环境音已开启', 'Ambient sound on', 'သဘာဝအသံ ဖွင့်ထားသည်'] : ['已静音', 'Muted', 'အသံပိတ်ထားသည်']);
    },
    music() {
      S.music = !S.music;
      if (S.music) wake();
    },
    rotate() {
      const on = !rig.auto;
      if (tour) endTour();
      rig.auto = on;
    },
    home() {
      rig.auto = false;
      hideInfo();
      endTour();
    },
    shot: () => void shoot(3840),
    shot8k: () => void shoot(7680),
    full() {
      const no = () => toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']);
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(no);
      else no();
    },
  };
  for (const k of VIEWS) act[k] = () => (tour === k ? endTour() : tours[k]());
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.act) act[d.act]();
    else if (d.wx) set.wx(d.wx);
    else if (d.snow) set.snow(+d.snow);
    else if (d.hour) set.hour(+d.hour);
    else if (d.tick) set.hour(+d.tick);
    else if (d.q) {
      const all = Object.keys(QUALITY);
      set.quality(d.q === quality && view.w <= 640 ? all[(all.indexOf(d.q) + 1) % all.length] : d.q);
    }
    else if (d.glb) void glb(d.glb);
    else if (d.pop) {
      openPop(pop === d.pop ? null : d.pop);
      if (d.pop === 'snow' && pop && !S.snow) set.snow(2); // one click is enough to make it snow
      if (d.pop === 'sound' && pop) wake();
    } else return;
    sync();
  });
  // sound may only begin after the visitor's first action
  window.addEventListener('pointerup', () => {
    if (heard) return;
    wake();
    sync();
  });
  $('#play').addEventListener('click', () => {
    S.paused = !S.paused;
    sync();
  });
  $('#hour').addEventListener('input', (e) => {
    S.jump = null;
    S.hour = Math.min(23.99, +e.target.value);
    sync();
  });
  $('#speed').addEventListener('input', (e) => setSpeed(+e.target.value));
  for (const id of ['wind', 'wind2']) $('#' + id).addEventListener('input', (e) => ((S.wind = e.target.value / 100), sync()));
  for (const id of ['depth', 'flakes']) $('#' + id).addEventListener('input', (e) => ((S[id] = e.target.value / 100), sync()));
  $('#volume').addEventListener('input', (e) => {
    wake();
    audio.setVolume(e.target.value / 100);
    sync();
  });
  $('#fold').addEventListener('click', () => {
    openPop(null);
    $('#fold').setAttribute('aria-expanded', !$('#dock').classList.toggle('folded'));
    sync();
  });
  const bare = (on) => {
    document.body.classList.toggle('bare', on);
    if (on) openPop(null);
  };
  $('#hide').addEventListener('click', () => (bare(true), toast(['界面已隐藏，按 H 或点右上角恢复', 'Interface hidden: press H or the top-right corner to bring it back', 'H ကိုနှိပ်ပါ သို့မဟုတ် ညာဘက်အပေါ်ထောင့်ကို နှိပ်၍ ပြန်ဖော်ပါ'])));
  $('#show').addEventListener('click', () => bare(false));
  for (const b of $$('.pad button')) {
    b.addEventListener('pointerdown', (e) => (e.preventDefault(), rig.keys.add(b.dataset.k)));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => rig.keys.delete(b.dataset.k));
  }
  const WALK = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'];
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (rig.mode === 'walk' && WALK.includes(k)) {
      rig.keys.add(k);
      return e.preventDefault();
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
    if ('1234'.includes(k)) set.hour([6.5, 12, 17.5, 20][+k - 1]);
    else if (k === 's') set.snow((S.snow + 1) % 4);
    else if (k === 'r') act.rain();
    else if (k === 'f') act.mist();
    else if (k === 'l') act.lamp();
    else if (k === 'b') act.bell();
    else if (k === 'c') act.cinema();
    else if (k === 'h') bare(!document.body.classList.contains('bare'));
    else if (k === '0' || k === 'escape') pop ? openPop(null) : act.home();
    else return;
    sync();
  });
  window.addEventListener('keyup', (e) => rig.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => rig.keys.clear());
  // closed doors stop walkers too
  rig.blocked = (x, z) => city.gates.some((g) => g.open < 0.7 && Math.abs(x - g.x) < (g.side % 2 ? 3.4 : g.w) && Math.abs(z - g.z) < (g.side % 2 ? g.w : 3.4));

  // ---------------------------------------------------------------- click to look closer
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const around = (x, z, r, y0, y1) => box(x - r, y0, z - r, x + r, y1, z + r);
  const A0 = G0;
  const SPOTS = [
    { k: 'spire', b: box(-11, A0 + 26, PAL_Z - 11, 11, A0 + 90, PAL_Z + 11), at: [0, A0 + 50, PAL_Z], h: 86, el: 18 },
    { k: 'hall', b: box(-20, A0, 3, 20, A0 + 27, 41), at: [0, A0 + 13, 28], h: 46, el: 10, az: 17, fov: 56, act: 'hall' },
    { k: 'palace', b: box(-35, A0, -55, 35, A0 + 26, 3), at: [0, A0 + 24, -8], h: 104, el: 28, act: 'hall' },
    { k: 'tower', b: around(TOWER.x, TOWER.z, 8, A0, A0 + 56), at: [TOWER.x, A0 + 27, TOWER.z], h: 80, el: 33, az: 58, act: 'lookout' },
    { k: 'bell', b: around(BELL.x, BELL.z, 10, A0, A0 + 44), at: [BELL.x, A0 + 13, BELL.z], h: 33, el: 9, az: -18, fov: 60 },
    { k: 'garden', b: around(GARDEN.x, GARDEN.z, GARDEN.r, A0 - 1, A0 + 6), at: [46.5, A0 + 2.5, 44], h: 33, el: 33, az: 42, fov: 50 },
    { k: 'yard', b: box(-25, A0 - 1, 42, 25, A0 + 2, 63), at: [-3, A0 + 5, 41], h: 36, el: 19, az: 26, fov: 52 },
    ...[[-31, 53.5, 10], [31, 53.5, 10], [-53, -46, 7], [53, -46, 7], [-53, -20, 7], [53, -20, 7]].map(([x, z, l]) => ({ k: 'gallery', b: box(x - 5, A0, z - l, x + 5, A0 + 18, z + l), at: [x, A0 + 6, z], h: 26, el: 16, az: x > 0 ? (z > 40 ? -35 : 35) : z > 40 ? 35 : -35, fov: 54 })),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ k: 'corner', b: around(a * WALL, b * WALL, 9, A0, A0 + 52), at: [a * WALL, A0 + 22, b * WALL], h: 70, el: 18 })),
    ...city.gates.map((g) => {
      const [dx, dz] = turn(g.side, 1, 0), w = g.kind === 'side' ? 10 : 14.5, e = g.kind === 'side' ? 24 : 30;
      const x = Math.abs(dx) * w + Math.abs(dz) * 5.5, z = Math.abs(dz) * w + Math.abs(dx) * 5.5;
      return { k: g.kind === 'front' ? 'front' : 'gate', gate: g, b: box(g.x - x, A0, g.z - z, g.x + x, A0 + e + 14, g.z + z), at: [g.x, A0 + (g.kind === 'side' ? 13 : 17), g.z], h: g.kind === 'side' ? 44 : 60, el: 12, az: g.side * 90 + 12 };
    }),
    ...[0, 1, 2, 3].map((s) => {
      const [ax, az] = turn(s, -8, BRIDGE.a + 2), [bx, bz] = turn(s, 8, BRIDGE.b);
      const m = turn(s, 0, 101);
      return { k: 'bridge', b: box(Math.min(ax, bx), A0, Math.min(az, bz), Math.max(ax, bx), A0 + 8, Math.max(az, bz)), at: [m[0], A0 + 3, m[1]], h: 46, el: 23, az: s * 90 - 36 };
    }),
    ...[0, 1, 2, 3].flatMap((s) => [-60, -23, 23, 60].map((t) => {
      const [x, z] = turn(s, t, WALL), w = Math.abs(t) > 40 ? 8 : 12, h = s % 2;
      return { k: 'wall', b: box(x - (h ? 4 : w), A0, z - (h ? w : 4), x + (h ? 4 : w), A0 + 17, z + (h ? w : 4)), at: [x, A0 + 8, z], h: 44, el: 18, az: s * 90 + 22 };
    })),
    { k: 'hill', b: box(PEAK.x - 15, 16, PEAK.z - 15, PEAK.x + 30, PEAK.h + 36, PEAK.z + 30), at: [PEAK.x + 8, 52, PEAK.z + 8], h: 108, el: 18, az: 45 },
    ...KNOLLS.slice(0, 2).map(([x, z]) => ({ k: 'hill', b: around(x, z, 7, terrainY(x, z), terrainY(x, z) + 26), at: [x, terrainY(x, z) + 9, z], h: 54, el: 18, az: 45 })),
    { k: 'tea', b: around(TEA[0], TEA[1], 9, terrainY(TEA[0], TEA[1]), terrainY(TEA[0], TEA[1]) + 18), at: [TEA[0], terrainY(TEA[0], TEA[1]) + 6, TEA[1]], h: 36, el: 18, az: 160 },
    ...ZAYAT.map(([x, z, q]) => ({ k: 'zayat', b: around(x, z, 9, terrainY(x, z), terrainY(x, z) + 24), at: [x, terrainY(x, z) + 8, z], h: 42, el: 20, az: q * 90 })),
    ...nature.stalls.map((s) => ({ k: 'market', b: around(s.x, s.z, 3.6, s.y, s.y + 7.5), at: [s.x, s.y + 3, s.z], h: 28, el: 26 })),
    ...HOUSES.map(([x, z]) => ({ k: 'house', b: around(x, z, 7.5, terrainY(x, z), terrainY(x, z) + 17), at: [x, terrainY(x, z) + 7, z], h: 42, el: 24 })),
  ];
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    const c = CARDS[card.k], [en, my] = info.querySelectorAll('em');
    info.querySelector('b').textContent = c.zh;
    en.textContent = c.en;
    my.textContent = c.my;
    info.querySelector('p').textContent = tr(c.tx);
    const b = $('#infoDo');
    const label = card.gate ? (card.gate.want > 0.5 ? ['关闭城门', 'Close the gate', 'တံခါးပိတ်ရန်'] : ['打开城门', 'Open the gate', 'တံခါးဖွင့်ရန်'])
      : card.k === 'bell' ? ['再敲一次', 'Ring it again', 'ထပ်ထိုးရန်'] : card.act === 'hall' ? ['走进大殿', 'Step inside', 'အတွင်းသို့ ဝင်ရန်'] : card.act === 'lookout' ? ['登上塔顶', 'Climb to the top', 'အပေါ်သို့ တက်ရန်'] : null;
    b.hidden = !label;
    if (label) b.textContent = tr(label);
  }
  $('#infoDo').addEventListener('click', () => {
    if (card.gate) swing(card.gate);
    else if (card.k === 'bell') toll(false);
    else act[card.act]();
    fillCard();
    sync();
  });
  function swing(g) {
    const open = g.toggle();
    audio.gate(g.x, G0 + 6, g.z);
    toast(open ? ['城门缓缓打开', 'The gate swings slowly open', 'မြို့တံခါး ဖြည်းဖြည်းချင်း ပွင့်လာသည်'] : crowd.inGate(g) ? ['等人马通过后就关门', 'The gate will close once the way is clear', 'လူနှင့်လှည်း ဖြတ်ပြီးမှ ပိတ်မည်'] : ['城门缓缓关闭', 'The gate swings slowly shut', 'မြို့တံခါး ဖြည်းဖြည်းချင်း ပိတ်သည်']);
  }
  function hideInfo() {
    info.hidden = true;
  }
  function showCard(s) {
    if (typeof s === 'string') s = SPOTS.find((q) => q.k === s);
    if (tour) endTour(false);
    rig.auto = false;
    rig.orbit({ target: new THREE.Vector3(...s.at), h: s.h * tall(), el: (s.el ?? 25) * deg, fov: s.fov, ...(s.az === undefined ? {} : { az: s.az * deg }) }, 2);
    card = s;
    fillCard();
    info.hidden = false;
  }
  info.querySelector('.x').addEventListener('click', () => (hideInfo(), act.home()));
  const ray = new THREE.Raycaster(), hitP = new THREE.Vector3(), ndc = new THREE.Vector2(), pt = new THREE.Vector3();
  function pickAt(x, y) {
    ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    let best = null, bd = Infinity;
    const ball = (px, py, pz, r, o) => {
      const d = ray.ray.distanceToPoint(pt.set(px, py, pz)), along = pt.sub(ray.ray.origin).dot(ray.ray.direction) - r;
      if (d < r && along > 0 && along < bd) (bd = along), (best = o);
    };
    for (const c of crowd.carts) if (c.beast === 'horse') ball(c.x, c.y + 3, c.z, 4, { cart: c });
    for (const b of life.boats) ball(b.x, b.y + 2.4, b.z, b.royal ? 7 : 4.6, { boat: b });
    const a = crowd.elephant;
    ball(a.x, a.y + 4.4, a.z, 5, { elephant: true });
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const d = hitP.distanceTo(ray.ray.origin);
      if (d < bd) (bd = d), (best = { spot: s });
    }
    // the water itself
    const o = ray.ray.origin, v = ray.ray.direction, t = (WATER - o.y) / v.y;
    if (t > 0 && t < bd) {
      const wx0 = o.x + v.x * t, wz = o.z + v.z * t;
      if (inMoat(wx0, wz)) {
        best = { water: [wx0, wz] };
        const f = life.flowers.find((q) => Math.hypot(q.x - wx0, q.z - wz) < 1.9 * Math.max(1, rig.cur.h / 90));
        if (f) best = { lotus: f };
        else if (life.lamps.some((l) => Math.hypot(l.x - wx0, l.z - wz) < 1.8)) best = { lamp: true };
      }
    }
    return best;
  }
  rig.onHover = (x, y) => canvas.classList.toggle('hot', (rig.mode === 'orbit' || rig.mode === 'follow') && !!pickAt(x, y));
  rig.onGrab = (drag) => {
    if (pop) openPop(null), sync();
    if (drag && tour === 'cinema') endTour(false), rig.orbit({ target: rig.home.target.clone(), h: rig.home.h, el: Math.max(rig.cur.el, 0.4) }, 2);
  };
  rig.onDouble = () => act.home();
  rig.onClick = (x, y) => {
    if (rig.fly || ['cinema', 'walk', 'hall', 'lookout', 'gallery'].includes(tour)) return;
    const h = pickAt(x, y);
    if (!h) return;
    if (h.water) {
      const [wx0, wz] = h.water;
      moat.drop(wx0, wz, 1.6, 0.95);
      setTimeout(() => moat.drop(wx0, wz, 1.1, 0.5), 260);
      life.scare(wx0, wz, 7);
      audio.plash(wx0, wz, 0.3);
      return;
    }
    if (h.lotus) seeLotus(h.lotus.x, h.lotus.z);
    else if (h.lamp) act.lamp();
    else if (h.boat) tours.boat(h.boat);
    else if (h.cart) tours.ride(h.cart.kind === 'parked' ? crowd.carts[0] : h.cart);
    else if (h.elephant) tours.elephant();
    else {
      const again = card === h.spot && !info.hidden;
      if (!again) showCard(h.spot);
      if (h.spot.gate) swing(h.spot.gate), fillCard();
      if (h.spot.k === 'bell') toll(false);
    }
    sync();
  };
  window.addEventListener('resize', () => (resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('mandalay-quality');
  } catch (e) { /* private mode */ }
  resize();
  set.quality(QUALITY[saved] ? saved : matchMedia('(pointer: coarse)').matches ? 'low' : 'high');
  setSpeed(+$('#speed').value);
  // the gates on the four axes stand open, the side gates are shut
  for (const g of city.gates) if (g.along === 0) (g.want = 1), (g.open = 0.999);
  sync();

  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
  function tick(now) {
    const ms = now - last;
    last = now;
    if (quiet) return; // a still or an export is being made
    const dt = clamp(ms / 1000, 0, 0.1);
    pipe.adapt(ms);
    rig.step(dt);
    renderer.info.reset();
    update(dt);
    showClock();
    if (frame++ % pipe.q.every === 0) renderer.shadowMap.needsUpdate = true;
    pipe.render(look);
    fpsT += ms;
    fpsN++;
    if (fpsT > 600) {
      $('#fps').textContent = Math.round((1000 * fpsN) / fpsT);
      fpsT = fpsN = 0;
    }
  }
  // let the first ripples, carts and walkers settle before the curtain rises
  for (let i = 0; i < 30; i++) update(0.05);
  S.hour = 17.5;
  rig.step(0);
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['日落', 'Sunset', 'နေဝင်ချိန်']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1300);

  // small handle for debugging and automated checks
  window.mandalay = { S, wx, set, act, sync, moat, life, fx, crowd, city, palace, nature, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, lm, pickAt, SPOTS, showCard, tour: () => tour, exportGLB, models, sun, groundY };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
