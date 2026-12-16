// Scene assembly, the clock and the weather, light, interaction, interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, ANANDA, LM, FIELD, HILL, HALF, HOUSES, RIVER, FALL, WATER, terrainY } from './terrain.js';
import { buildSource, SOURCE } from './source.js';
import { buildTemples } from './temples.js';
import { buildNature, Boats } from './nature.js';
import { LightMap } from './lightmap.js';
import { Balloons, TYPES } from './balloons.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { newLook, lookAtHour, keyLight, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Rig, filmPose, FILM_LEN } from './camera.js';
import { Ambience, MIX } from './audio.js';
import { exportGLB, download } from './export.js';
import { tr, nextLang, onLang, myNum, lang } from './i18n.js';
import { PEOPLE, ROLES, STATUS, GREET, BEASTS, CARTS, CART_TX, BOAT, BALLOON, GUIDE } from './data.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp;
const deg = Math.PI / 180;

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
  const scene = new THREE.Scene();

  await step(6, ['铺开蒲甘平原与伊洛瓦底江…', 'Laying out the plain and the Irrawaddy…', 'ပုဂံလွင်ပြင်နှင့် ဧရာဝတီမြစ်ကို ခင်းကျင်းနေသည်…']);
  const { water } = buildTerrain(scene);
  await step(26, ['雕刻阿南达寺与五座名塔…', 'Carving Ananda and five great temples…', 'အာနန္ဒာနှင့် ဘုရားကြီးငါးဆူကို ထုဆစ်နေသည်…']);
  const temples = buildTemples(scene);
  await step(58, ['种下糖棕树，搭起木屋村庄…', 'Planting palms and raising the village…', 'ထန်းပင်များစိုက်၍ ရွာကို တည်ဆောက်နေသည်…']);
  const nature = buildNature(scene);
  buildSource(scene, water.u)();
  const boats = new Boats(scene);
  await step(76, ['给热气球充气…', 'Filling the balloons…', 'မီးပုံးပျံများကို လေဖြည့်နေသည်…']);
  const balloons = new Balloons(scene);
  await step(86, ['邀请僧侣、旅人和马车…', 'Inviting monks, travellers and carriages…', 'ရဟန်းများ၊ ခရီးသည်များနှင့် မြင်းလှည်းများကို ဖိတ်ခေါ်နေသည်…']);
  const fx = new Fx(scene, { censers: temples.censers, chimneys: nature.chimneys, trees: nature.trees });
  const crowd = new Crowd(scene, fx);
  const sky = buildSky(scene);
  const lm = new LightMap(renderer, [...temples.lights, ...nature.lights]);
  scene.environment = makeEnv(renderer);
  const lod = [...temples.lod, ...nature.lod];
  await step(94, ['等待日出…', 'Waiting for sunrise…', 'နေထွက်ချိန်ကို စောင့်နေသည်…']);

  // ---------------------------------------------------------------- light and camera
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 1.6;
  scene.add(hemi, sun, sun.target);
  const camera = new THREE.PerspectiveCamera(14, 1, 1, 3000);
  const rig = new Rig(camera, canvas);
  const pipe = new Pipeline(renderer, scene, camera);
  const view = { w: 1, h: 1 };
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return;
    Object.assign(view, { w, h });
    const atHome = rig.mode === 'orbit' && !rig.fly && rig.goalH === rig.home.h && rig.cur.target.distanceTo(rig.home.target) < 1;
    // the whole slab and its balloons must fit between the title and the dock on any screen
    // shape; with the interface hidden (or in the film) it takes the middle of the screen
    const open = !document.body.classList.contains('bare') && !document.body.classList.contains('film');
    const dock = open ? clamp(h - $('#dock').getBoundingClientRect().top + 6, 70, h * 0.46) : 24, top = open ? Math.min(58, h * 0.08) : 24, free = h - dock - top;
    rig.home.h = Math.max((326 * h) / free, (w < h ? 486 : 478) * (h / w));
    // lift the picture by half the difference: move the target down the screen's up axis
    rig.home.target.y = -(((dock - top) / 2) * (rig.home.h / h)) / Math.cos(rig.home.el);
    camera.aspect = w / h;
    if (atHome) {
      rig.cur.target.copy(rig.home.target);
      rig.cur.h = rig.goalH = rig.home.h;
    }
    pipe.resize(w, h);
    sky.uRes.value.set(w, h);
    rig.apply();
  }

  // ---------------------------------------------------------------- state
  const S = { hour: 6.5, speed: 0, paused: false, jump: null, snow: 0, depth: 0.6, wind: 0.3, cloud: false, mist: false, rain: false, breeze: false, sand: false, bow: false, lamps: false };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, mist: 0, cloud: 0, sand: 0, over: 0, wind: 0.6, bow: 0, cover: 0, lamps: 0 };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new THREE.Vector3();
  const st = { tint: new THREE.Color() };
  const fogCol = new THREE.Color();
  const audio = new Ambience();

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
    const night = cur.stars;

    // ---- weather eases from one state to the next
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    go('snow', RATE[S.snow], 0.45);
    go('rain', S.rain ? 1 : 0, 0.7);
    go('sand', S.sand ? 1 : 0, 0.5);
    go('cloud', S.cloud ? 1 : S.rain ? 0.6 : S.snow ? 0.5 : 0.14, 0.4);
    go('mist', Math.max(S.mist ? 1 : 0, S.rain ? 0.32 : 0, S.snow ? 0.22 : 0), 0.4);
    go('over', Math.max(S.rain ? 0.8 : 0, [0, 0.5, 0.74, 0.92][S.snow], S.mist ? 0.12 : 0, S.sand ? 0.3 : 0, S.cloud ? 0.22 : 0), 0.4);
    go('wind', 0.15 + S.wind * 1.5 + (S.breeze ? 0.45 : 0) + (S.sand ? 0.9 : 0) + (S.snow === 3 ? 0.35 : 0) + (S.rain ? 0.2 : 0), 0.5);
    if (bowT > 0) bowT -= dt;
    go('bow', (S.bow || bowT > 0) && !S.rain ? 1 - night * 0.55 : 0, 0.5);
    go('lamps', S.lamps ? 1 : 0, 0.6);
    // snow builds up over 20-40 s, melts in about 20 s (rain washes it away faster)
    const cap = COVER[S.snow] * (0.45 + 0.55 * S.depth);
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.014 + 0.036 * wx.snow) * (wx.snow > 0.04 ? 1 : 0) * (S.rain ? 0.4 : 1));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.048 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    G.uThick.value += (S.depth - G.uThick.value) * Math.min(1, dt * 1.5);
    const wet = S.rain ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : S.bow || bowT > 0 ? 0.35 : 0;
    G.uWet.value += (wet - G.uWet.value) * (1 - Math.exp(-dt * 0.35));
    G.uDust.value = wx.sand;
    G.uCloudy.value = clamp(wx.cloud * 1.15 - 0.16, 0, 1) * (1 - wx.over * 0.6) * (1 - night * 0.6);
    const wa = -0.25 + Math.sin(time * 0.07) * 0.3;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);

    // ---- light
    const over = wx.over, cam = rig.cur;
    look.focus = rig.dist;
    // the shadow map covers what is on screen: all of the slab, or a tighter box close up
    const close = cam.h * Math.max(1, camera.aspect) * 0.8;
    const ext = rig.mode === 'walk' ? 70 : close > 130 || rig.mode === 'film' || rig.mode === 'aerial' ? 232 : close > 62 ? 130 : 70;
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 900 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = ext * 0.0019;
    }
    const dir = tmpV.copy(sun.position).normalize();
    pipe.fogU.uSunDir.value.copy(dir);
    sky.uSun.value.copy(dir);
    const tx = ext > 200 ? 0 : clamp(cam.target.x, -HALF, HALF), tz = ext > 200 ? 0 : clamp(cam.target.z, -HALF, HALF);
    const snap = (ext * 2) / (sun.shadow.mapSize.x / 8);
    sun.target.position.set(Math.round(tx / snap) * snap, 24, Math.round(tz / snap) * snap);
    sun.position.copy(dir).multiplyScalar(440).add(sun.target.position);
    const beam = key * (1 - over * 0.72) * (1 - wx.sand * 0.45);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.7).lerp(tmpC.set('#ffb069'), wx.sand * 0.4);
    sun.intensity = cur.sunI * beam;
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b4c6e0').multiplyScalar(0.3 + cur.hemiI * 0.4 * (1 - night)), over * 0.65).lerp(tmpC.set('#d8a268').multiplyScalar(1 - night * 0.7), wx.sand * 0.6);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.4 * (1 - night));
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value;
    // the festival of lights: oil lamps on every temple, brighter windows and glowing balloons
    const fest = wx.lamps * (0.3 + 0.7 * night);
    E[1] = 0.35 + cur.lamp * 2.4 + over * 0.5 + fest * 2.6;
    E[2] = cur.win * 1.7 + over * 0.35 + fest * 0.9;
    E[3] = cur.temple * 1.1 + over * 0.3 + fest * 1.4;
    E[5] = 2.6;
    G.uLampPow.value = cur.lamp + over * 0.12 + fest * 0.7;
    G.uFlood.value = cur.flood * 1.15 * (1 + fest * 0.5);
    balloons.glow = cur.glow + over * 0.15 + fest * 0.5;

    // ---- sky, river, mist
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
    sky.uSand.value = wx.sand;
    sky.uTime.value = time;
    sky.uAz.value = cam.az / Math.PI;
    sky.uMeteor.value = S.hour > 21 || S.hour < 4.5 ? 1 : 0.25 * night;
    sky.uPersp.value = THREE.MathUtils.smoothstep(cam.fov, 26, 42);
    sky.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    water.u.uSky.value.copy(cur.water).lerp(tmpC.copy(cur.mid).multiplyScalar(0.8), over * 0.6);
    water.u.uGlint.value.copy(cur.glint).multiplyScalar((1 - over * 0.75) * (night ? 0.5 + 0.5 * (1 - night) : 1));
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beam);
    f.uMist.value = wx.mist * 1.25 + cur.haze * 0.4;
    f.uHaze.value = cur.haze * (1 + wx.mist * 0.5) + wx.snow * 0.5 + wx.rain * 0.4;
    f.uSand.value = wx.sand;
    f.uShaft.value = cur.shaft;
    f.uFocus.value.copy(cam.target);

    // ---- movers
    lm.begin();
    balloons.update(dt, time, wx.wind, lm);
    boats.update(dt, time, wx.wind);
    Object.assign(st, { snow: wx.snow, rain: wx.rain, sand: wx.sand, cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, flies: cur.flies * (1 - Math.min(1, wx.rain + wx.cover * 1.4 + wx.sand)) });
    st.tint.copy(cur.tint).multiplyScalar((1 - over * 0.1) * (1 - night * 0.12));
    fx.update(dt, st);
    crowd.update(dt, time, wx);
    lm.render();
    nature.drifts.visible = wx.cover > 0.2;

    // ---- sound follows the camera
    let burn = 0;
    for (const b of balloons.list) {
      if (b.fired) audio.burner(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z), (b.fired = false);
      if (b === rig.balloon) burn = b.burn;
    }
    for (const c of crowd.carts) if (c.hoof) audio.knock(c.x, c.y, c.z, c.beast);
    if (audio.on) {
      const near = Math.min(rig.dist, cam.h * 0.55), p = camera.position, t = cam.target, k = near / rig.dist;
      const m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      audio.update(dt, { hour: S.hour, night, rain: wx.rain, wind: wx.wind, snow: wx.snow, sand: wx.sand, burn: burn * 0.7, ear, river: riverPoint(ear.x, ear.z), fall: nearestFall(ear) });
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const d = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / d > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }

    look.ao = 0.95 - wx.mist * 0.2;
    look.bloom = cur.bloom + wx.snow * 0.03;
    look.exposure = cur.exp * (1 + over * 0.1) * (1 - wx.sand * 0.06);
    look.cold = Math.min(1, wx.cover * 0.75 + wx.rain * 0.3);
    look.time = time;
    look.dof = rig.mode === 'film' ? 3.2 : rig.mode === 'walk' || rig.mode === 'aerial' ? 1.2 : 2.6;
  }
  // the spring and the falls at the edge share one voice: whichever is closer
  const fallA = [0, -8, 0], fallB = [SOURCE.x, 14, SOURCE.z];
  function nearestFall(e) {
    fallA[0] = FALL.x - 4;
    fallA[2] = clamp(e.z, FALL.z0, FALL.z1);
    const d = (p) => Math.hypot(p[0] - e.x, p[1] - e.y, p[2] - e.z);
    return d(fallA) < d(fallB) ? fallA : fallB;
  }
  function riverPoint(x, z) {
    let best = RIVER[0], bd = 1e9;
    for (let i = 0; i + 1 < RIVER.length; i++) {
      const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1], dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      const p = [ax + dx * t, az + dz * t], d = Math.hypot(x - p[0], z - p[1]);
      if (d < bd) (bd = d), (best = p);
    }
    return best;
  }

  // ---------------------------------------------------------------- who is who
  const humans = crowd.actors.filter((a) => ['walk', 'kneel', 'offer', 'photo', 'look', 'sell'].includes(a.mode));
  humans.forEach((a, i) => (a.who = PEOPLE[i]));
  const beasts = crowd.actors.filter((a) => a.mode === 'roam' && BEASTS[a.beast]);
  crowd.carts.forEach((c, i) => (c.info = CARTS[i]));
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.9, 0.25) }));
  marker.name = 'marker';
  marker.visible = false;
  scene.add(marker);

  // ---------------------------------------------------------------- interface
  const toastEl = $('#toast');
  let toastT = 0;
  /** t: [zh, en, my] */
  function toast(t, ms = 2800) {
    toastEl.textContent = Array.isArray(t) ? tr(t) : t;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }
  const press = (b, on) => {
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', !!on);
  };
  const acts = (k) => $$(`[data-act="${k}"]`);
  const calm = () => !S.snow && !S.rain && !S.cloud && !S.mist && !S.sand && !S.bow && !S.breeze;
  let tour = null; // walk | aerial | ride | balloon | actor | cinema
  let pop = null, curView = null, sel = null, userMuted = false;
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.7));
    const on = { sun: calm(), cloud: S.cloud, mist: S.mist, rain: S.rain, snow: S.snow > 0, breeze: S.breeze, sand: S.sand, bow: S.bow };
    $$('[data-wx]').forEach((b) => press(b, on[b.dataset.wx]));
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    $$('[data-view]').forEach((b) => press(b, b.dataset.view === curView));
    const A = {
      rotate: rig.auto, walk: tour === 'walk', cinema: tour === 'cinema', followBalloon: tour === 'balloon' || tour === 'aerial', hideBalloons: !balloons.visible,
      mute: !audio.on, full: !!document.fullscreenElement, lamps: S.lamps, guide: sel?.kind === 'guide',
    };
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.cloud || S.mist || S.sand || S.breeze || S.bow);
    press($('[data-pop="view"]'), !!curView);
    $$('[data-pop]').forEach((b) => {
      b.classList.toggle('open', b.dataset.pop === pop);
      b.setAttribute('aria-expanded', b.dataset.pop === pop);
    });
    $('#play').classList.toggle('paused', S.paused);
    for (const [id, v] of [['wind', S.wind], ['wind2', S.wind], ['depth', S.depth], ['volume', audio.vol], ...MIX.map((k) => ['mix-' + k, audio.mix[k]])]) {
      const i = $('#' + id);
      i.value = Math.round(v * 100);
      i.parentElement.querySelector('output').textContent = i.value;
    }
  }
  const dockEl = $('#dock');
  function openPop(k) {
    pop = k;
    $$('.pop').forEach((p) => (p.hidden = p.id !== `pop-${k}`));
    document.body.classList.toggle('pop-open', !!k);
    if (!k) return;
    if (k === 'launch') countText();
    const p = $(`#pop-${k}`), r = $(`[data-pop="${k}"]`).getBoundingClientRect(), d = dockEl.getBoundingClientRect();
    const w = p.offsetWidth;
    p.style.left = `${clamp(r.left + r.width / 2 - w / 2, 12, view.w - w - 12)}px`;
    p.style.bottom = `${view.h - d.top + 10}px`;
    p.style.maxHeight = `${d.top - 24}px`;
  }
  function dockSlim() {
    dockEl.classList.toggle('slim', window.innerWidth > 640 && window.innerWidth < 1100);
  }

  // ---- time
  const speedOf = (v) => (v <= 0 ? 0 : 0.1 * Math.pow(900, v / 100)); // game minutes per real second
  const num = (n) => (lang === 'my' ? myNum(n) : String(n));
  function setSpeed(v) {
    S.speed = speedOf(v);
    const m = S.speed;
    $('#speedOut').textContent = m === 0 ? tr(['静止', 'Stopped', 'ရပ်']) : `${num(m < 10 ? m.toFixed(1) : Math.round(m))} ${tr(['分/秒', 'min/s', 'မိနစ်/စက္ကန့်'])}`;
  }
  let shown = '';
  function showClock() {
    const m = Math.floor(S.hour * 60 + 0.02) % 1440;
    const t = num(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    if (t === shown) return;
    shown = t;
    $('#now').textContent = t;
    if (!$('#hour').matches(':active')) $('#hour').value = S.hour;
    $('#hour').setAttribute('aria-valuetext', t);
    if (!S.jump) $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - S.hour) < 0.7));
  }

  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
    },
    snow(n) {
      S.snow = n;
      toast([
        ['雪停了，积雪正在慢慢融化', 'The snow has stopped and is melting', 'နှင်းရပ်ပြီ'],
        ['小雪飘落蒲甘', 'Light snow over Bagan', 'နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞', 'Snow is falling', 'နှင်းကျ'],
        ['暴雪来临，万塔银装', 'A blizzard wraps the temples in white', 'နှင်းမုန်တိုင်း'],
      ][n]);
    },
    rain(on) {
      if (S.rain && !on && S.hour > 5.6 && S.hour < 18.3) (bowT = 45), toast(['雨停了，彩虹出现', 'The rain has passed: a rainbow', 'မိုးစဲပြီ၊ သက်တံပေါ်လာသည်']);
      S.rain = on;
      if (on) bowT = 0;
    },
    wx(k) {
      if (k === 'sun') {
        if (S.snow || S.rain) toast(['天空放晴', 'The sky is clearing', 'နေသာ']);
        Object.assign(S, { snow: 0, cloud: false, mist: false, rain: false, sand: false, bow: false, breeze: false });
        bowT = 0;
      } else if (k === 'snow') set.snow(S.snow ? 0 : 2);
      else if (k === 'rain') set.rain(!S.rain);
      else if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) (S.rain = false), toast(S.hour > 5.6 && S.hour < 18.3 ? ['雨后彩虹', 'A rainbow after the rain', 'သက်တံ'] : ['夜里的月虹，颜色较淡', 'A pale moonbow', 'လရောင်သက်တံ']);
      } else if (k in S) S[k] = !S[k];
    },
    lamps(on) {
      S.lamps = on;
      if (!on) return toast(['油灯渐渐熄灭', 'The lamps are put out', 'ဆီမီးများ ငြိမ်းသွားသည်']);
      if (S.hour > 5.2 && S.hour < 18.2) set.hour(19.1, 3.2);
      toast(['点灯节：每座佛塔都点起了油灯', 'Festival of lights: lamps glow on every temple', 'မီးထွန်းပွဲ: ဘုရားတိုင်းတွင် ဆီမီးများ ထွန်းထားသည်'], 3400);
      for (let i = 0; i < 3; i++) setTimeout(() => S.lamps && launch(undefined, false), 900 + i * 1600);
      ringBell(false);
    },
    quality(q) {
      quality = q;
      const Q = QUALITY[q];
      pipe.setQuality(Q);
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
        localStorage.setItem('bagan-quality', q);
      } catch (e) { /* private mode */ }
    },
  };

  // ---------------------------------------------------------------- tours and following
  const leave = $('#leave');
  let leaveT = null;
  /** keep: leave the card open (following what it shows) */
  function enter(k, label, keep = false) {
    endTour(false);
    tour = k;
    rig.auto = false;
    if (!keep) deselect();
    openPop(null);
    leaveT = label;
    leave.textContent = tr(label);
    leave.hidden = false;
    $('#pad').hidden = k !== 'walk';
    document.body.classList.toggle('film', k === 'cinema');
    if (k === 'cinema') resize();
    sync();
  }
  /** back = fly to the overview as well */
  function endTour(back = true) {
    if (rig.balloon) rig.balloon.followed = false;
    rig.balloon = null;
    const was = tour;
    tour = null;
    curView = null;
    leave.hidden = true;
    $('#pad').hidden = true;
    document.body.classList.remove('film');
    if (was === 'cinema') resize();
    if (back) rig.orbit({ target: rig.home.target.clone(), az: rig.home.az, el: rig.home.el, h: rig.home.h }, 2.6);
    sync();
  }
  leave.addEventListener('click', () => {
    const following = tour === 'actor' || tour === 'balloon';
    endTour();
    if (following) deselect();
  });
  const pick = () => {
    const l = balloons.list.filter((b) => b.state === 'rise' && b.y > 24 && b.y < 78);
    return l[0] || balloons.list.filter((b) => b.state === 'cruise').sort((a, b) => a.rad - b.rad)[0] || launch(undefined, false);
  };
  /** type: index into TYPES, -1 for a random one, undefined for the next in turn */
  function launch(type, say = true) {
    balloons.visible = true;
    const { b, full } = balloons.release(type === -1 ? Math.floor(Math.random() * TYPES.length) : type);
    if (say) toast(full ? ['天空已满，最早的一只飘走了', 'The sky is full, so the oldest balloon drifts away', 'ကောင်းကင်ပြည့်နေ၍ အစောဆုံးမီးပုံးပျံ ထွက်ခွာသွားသည်'] : [`${b.T.zh}正在充气升空`, `${b.T.en} is taking off`, `${b.T.my} တက်နေသည်`]);
    countText();
    sync();
    return b;
  }
  function countText() {
    const n = balloons.count;
    $('#count').textContent = tr([`天空中有 ${n} 个热气球（最多 ${balloons.cap} 个）`, `${n} balloons in the sky (up to ${balloons.cap})`, `ကောင်းကင်တွင် မီးပုံးပျံ ${myNum(n)} လုံး (အများဆုံး ${myNum(balloons.cap)})`]);
  }
  const STOP = ['退出跟随 · 拖动可环绕', 'Stop following · drag to circle round', 'နောက်လိုက်ခြင်း ရပ်ရန် · ဆွဲ၍ လှည့်ကြည့်ပါ'];
  function followBalloon(b, card = true) {
    balloons.visible = true;
    enter('balloon', STOP, true);
    rig.balloon = b;
    b.followed = true;
    const p = new THREE.Vector3();
    rig.follow(() => ({ pos: p.copy(b.mesh.position).add({ x: 0, y: 3, z: 0 }), yaw: 0 }), { h: view.w < view.h ? 62 : 46, el: 16 * deg, fov: 28 }, 3);
    if (card) showCard({ kind: 'balloon', b });
  }
  function followActor(a) {
    enter('actor', STOP, true);
    const p = new THREE.Vector3();
    rig.follow(() => ({ pos: p.set(a.x, a.y + 1.6 * (a.s || 1), a.z), yaw: a.yaw }), { h: view.w < view.h ? 28 : 19, el: 22 * deg, fov: 26 }, 2.4);
    if (a.who) showCard({ kind: 'person', a });
    else if (a.beast) showCard({ kind: 'beast', a });
  }
  function followBoat(b) {
    enter('actor', STOP, true);
    const p = new THREE.Vector3();
    rig.follow(() => ({ pos: p.copy(b.m.position).add({ x: 0, y: 1.5, z: 0 }), yaw: b.yaw || 0 }), { h: view.w < view.h ? 44 : 30, el: 20 * deg, fov: 28 }, 2.6);
    showCard({ kind: 'boat', b });
  }
  const tours = {
    walk() {
      enter('walk', view.w < 900 ? ['退出漫步 · 拖动转头，方向键行走', 'Stop walking · drag to look, arrows to move', 'ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ၊ မြှားဖြင့် လျှောက်ပါ'] : ['退出漫步 · WASD 行走，Shift 快走，拖动转头', 'Stop walking · WASD to move, Shift to hurry, drag to look', 'ထွက်ရန် · WASD ဖြင့် လျှောက်ပါ၊ Shift ဖြင့် မြန်မြန်၊ ဆွဲ၍ ကြည့်ပါ']);
      rig.keys.clear();
      rig.first('walk', { x: 3, z: 92, y: 0, yaw: Math.PI, pitch: 0.12 }, null, 3.4);
    },
    aerial(b) {
      b = b || balloons.list.filter((x) => x.state === 'cruise').sort((p, q) => Math.abs(p.rad - 96) - Math.abs(q.rad - 96))[0] || pick();
      balloons.visible = true;
      enter('aerial', ['离开热气球 · 拖动环顾四周', 'Leave the balloon · drag to look around', 'ထွက်ရန် · ဆွဲ၍ ပတ်လည်ကြည့်ပါ']);
      rig.balloon = b;
      b.followed = true;
      const p = b.mesh.position;
      rig.first('aerial', { yaw: Math.atan2(-p.x, -p.z), pitch: -0.42 }, () => ({ pos: b.mesh.position }), 3.6);
      toast(['登上热气球，俯瞰万塔之城', 'Aboard a balloon above the temples', 'မီးပုံးပျံပေါ်မှ ပုဂံရှုခင်း']);
    },
    ride(c = crowd.carts[0]) {
      enter('ride', ['离开马车 · 拖动转动视角，滚轮调整距离', 'Leave the cart · drag to turn, scroll to zoom', 'ထွက်ရန် · ဆွဲ၍ လှည့်ပါ၊ ဘီးဖြင့် ချဲ့ပါ']);
      const p = new THREE.Vector3();
      rig.follow(() => ({ pos: p.set(c.x, c.y + 4.4, c.z), yaw: c.yaw }), { h: 15, el: 15 * deg, az: -0.55, fov: 40, chase: true }, 3.2);
      toast(c.beast === 'ox' ? ['坐上牛车，慢慢穿过村庄', 'Riding the ox cart through the village', 'နွားလှည်းဖြင့် ရွာကို ဖြတ်သွားခြင်း'] : ['跟随马车环游佛塔', 'Touring the temples by horse cart', 'မြင်းလှည်းဖြင့် ဘုရားများကို လှည့်လည်ခြင်း']);
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      set.hour(16.6, 2.6);
      rig.film((t) => {
        // the light reaches golden hour just as the camera reaches balloon height
        if (!S.jump && t > 0) S.hour = 16.6 + Math.min(1, t / (FILM_LEN - 6)) * 1.0;
        return filmPose(t);
      }, () => endTour());
    },
  };

  // ---------------------------------------------------------------- big images and models
  const wait = () => new Promise((r) => setTimeout(r, 60));
  async function shoot(w) {
    if (quiet) return;
    quiet = true;
    const mk = marker.visible;
    marker.visible = false;
    try {
      const a = view.w / view.h, W = a >= 1 ? w : Math.round(w * a), H = a >= 1 ? Math.round(w / a) : w;
      toast([`正在渲染 ${W}×${H} 高清截图…`, `Rendering a ${W}×${H} image…`, `${W}×${H} ဓာတ်ပုံကို ပြင်ဆင်နေသည်…`]);
      await wait();
      const blob = await pipe.capture(look, W, H);
      if (!blob) throw new Error('empty image');
      download(blob, `mini-bagan-${shown.replace(/[^0-9၀-၉]/g, '')}-${W}x${H}.png`);
      toast(['截图已保存到下载文件夹', 'Image saved to your downloads folder', 'ဓာတ်ပုံကို ဒေါင်းလုဒ်ဖိုင်တွဲတွင် သိမ်းပြီးပါပြီ']);
    } catch (e) {
      console.error(e);
      toast(['显存不足，无法渲染这个尺寸，请换小一号', 'Not enough graphics memory for this size. Try a smaller one.', 'ဂရပ်ဖစ်မှတ်ဉာဏ် မလုံလောက်ပါ။ ပိုသေးသောအရွယ်ကို ရွေးပါ။']);
      pipe.build();
    }
    marker.visible = mk;
    quiet = false;
  }
  const GLB = {
    ananda: { roots: () => [temples.ananda], file: 'ananda-temple.glb', say: ['正在导出阿南达寺…', 'Exporting Ananda Temple…', 'အာနန္ဒာဘုရားကို ထုတ်ယူနေသည်…'] },
    balloons: { roots: () => balloons.list.map((b) => b.mesh), file: 'bagan-balloons.glb', say: ['正在导出天上的热气球…', 'Exporting the balloons in the sky…', 'မီးပုံးပျံများကို ထုတ်ယူနေသည်…'] },
    all: { roots: () => [scene], file: 'mini-bagan.glb', say: ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] },
  };
  async function glb(kind) {
    const G2 = GLB[kind];
    if (quiet || !G2) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(G2.say);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'marker', ...(kind === 'all' ? ['grass', 'dry grass', 'loose bricks'] : [])];
      const blob = await exportGLB(G2.roots(), { skip });
      download(blob, G2.file);
      const mb = `${(blob.size / 1048576).toFixed(1)} MB`;
      toast([`GLB 已保存（${mb}）`, `GLB saved (${mb})`, `GLB သိမ်းပြီးပါပြီ (${num(mb)})`]);
    } catch (e) {
      console.error(e);
      toast(['导出失败，请检查网络后重试', 'Export failed. Check your connection and try again.', 'ထုတ်ယူ၍မရပါ။ အင်တာနက်ကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။']);
    }
    $$('[data-glb]').forEach((b) => (b.disabled = false));
    quiet = false;
  }

  // ---------------------------------------------------------------- sound
  try {
    userMuted = localStorage.getItem('bagan-mute') === '1';
  } catch (e) { /* private mode */ }
  // sound may only begin after the visitor's first action
  const wake = () => {
    if (!userMuted && !audio.on) audio.setOn(true), sync();
  };
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });
  function setMute(m) {
    userMuted = m;
    audio.setOn(!m);
    try {
      localStorage.setItem('bagan-mute', m ? '1' : '0');
    } catch (e) { /* private mode */ }
    toast(m ? ['环境音已关闭', 'Sound off', 'အသံ ပိတ်ထားသည်'] : ['环境音已开启', 'Sound on', 'အသံ ဖွင့်ထားသည်']);
  }
  function ringBell(say = true) {
    if (!audio.on && !userMuted) audio.setOn(true);
    audio.next.gong = 40;
    audio.bell(true);
    if (say) toast(['阿南达寺的钟声', 'The bell of Ananda', 'အာနန္ဒာဘုရား ခေါင်းလောင်းသံ']);
  }

  // ---------------------------------------------------------------- places
  const boxAt = (x, z, r, y0, y1) => new THREE.Box3(new THREE.Vector3(x - r, y0, z - r), new THREE.Vector3(x + r, y1, z + r));
  const mark = (l, ht, h, o) => ({ b: boxAt(l.x, l.z, l.r * 0.82, l.h, l.h + ht), at: [l.x, l.h + ht * 0.42, l.z], h, ...o });
  const A0 = ANANDA.h;
  const SPOTS = [
    { b: boxAt(0, 0, 13, A0 + 50, A0 + 84), at: [0, A0 + 62, 0], h: 62, el: 16, zh: '阿南达寺金塔', en: 'Golden sikhara', my: 'ရွှေကွန်းမွန်း', tx: ['玉米穗形的金色塔身高五十余米，顶端是宝伞与宝珠。1990 年为纪念建寺九百年贴上金箔。', 'The corncob-shaped spire rises more than fifty metres to a jewelled umbrella finial. It was gilded in 1990 to mark nine hundred years of the temple.', 'မီတာငါးဆယ်ကျော်မြင့်သော ပြောင်းဖူးပုံ ရွှေရောင်မုဒ်ဖြစ်ပြီး ထိပ်တွင် ထီးတော်နှင့် စိန်ဖူးတော် ရှိသည်။ ဘုရားသက်တမ်း နှစ်ကိုးရာပြည့်အဖြစ် ၁၉၉၀ ပြည့်နှစ်တွင် ရွှေချခဲ့သည်။'] },
    { b: new THREE.Box3(new THREE.Vector3(-34, A0, -34), new THREE.Vector3(34, A0 + 52, 34)), at: [0, A0 + 30, 0], h: 128, el: 27, zh: '阿南达寺', en: 'Ananda Temple', my: 'အာနန္ဒာဘုရား', tx: ['江喜陀王约于 1105 年建成，平面是完美的等臂十字。四面门廊各通向一尊九米多高的立佛。', 'Completed by King Kyansittha around 1105 on a perfect Greek-cross plan. Each of the four porches leads to a standing Buddha over nine metres tall.', 'ကျန်စစ်သားမင်းကြီးသည် ၁၁၀၅ ခုနှစ်ခန့်တွင် တည်ထားခဲ့ပြီး လက်တံညီ ကြက်ခြေခတ်ပုံစံ ဖြစ်သည်။ မုခ်လေးဖက်စီတွင် ကိုးမီတာကျော်မြင့်သော ရပ်တော်မူဘုရားတစ်ဆူစီ ရှိသည်။'] },
    { b: new THREE.Box3(new THREE.Vector3(-13, A0, 34), new THREE.Vector3(13, A0 + 26, 60)), at: [0, A0 + 12, 52], h: 44, el: 18, az: 22, zh: '南门廊', en: 'Southern porch', my: 'တောင်ဘက်မုခ်', tx: ['火焰形山花下是尖拱入口，信众在阶前献花、跪拜，殿内佛像终年灯火通明。', 'A pointed arch under a flame-shaped pediment. Devotees offer flowers and kneel on the steps, and lamps burn before the Buddha inside.', 'မီးလျှံပုံ မုခ်ဦးအောက်တွင် ချွန်သောပေါင်းကူးဝင်ပေါက် ရှိသည်။ ဘုရားဖူးများသည် လှေကားထစ်ရှေ့တွင် ပန်းကပ်လှူ၍ ဝတ်ပြုကြသည်။'] },
    { b: new THREE.Box3(new THREE.Vector3(34, A0, -13), new THREE.Vector3(60, A0 + 26, 13)), at: [52, A0 + 12, 0], h: 44, el: 18, az: 68, zh: '东门廊', en: 'Eastern porch', my: 'အရှေ့ဘက်မုခ်', tx: ['清晨第一缕阳光落在东门廊上，是僧侣入寺的方向。', 'The first light of the morning falls on this porch, the way the monks enter.', 'နံနက်ခင်း၏ ပထမဆုံးနေရောင်သည် ဤမုခ်ပေါ်သို့ ကျရောက်ပြီး ရဟန်းတော်များ ဝင်ရာဘက် ဖြစ်သည်။'] },
    mark(LM.dhamma, 38, 92, { zh: '达玛央吉寺', en: 'Dhammayangyi', my: 'ဓမ္မရံကြီးဘုရား', tx: ['蒲甘体量最大的寺庙，像一座红砖金字塔。砖缝之间据说连针都插不进去，塔顶早已损毁。', 'The most massive temple in Bagan, like a pyramid of red brick. The joints are said to be too tight for a needle; its crown was lost long ago.', 'ပုဂံတွင် ထုထည်အကြီးဆုံးဘုရားဖြစ်ပြီး အုတ်နီပိရမစ်နှင့် တူသည်။ အုတ်ကြားတွင် အပ်ပင် မထိုးနိုင်ဟု ဆိုကြပြီး ထိပ်ပိုင်းမှာ ပျက်စီးခဲ့ပြီ ဖြစ်သည်။'] }),
    mark(LM.sula, 56, 84, { zh: '苏拉玛尼寺', en: 'Sulamani', my: 'စူဠာမဏိဘုရား', tx: ['1183 年由那罗波帝悉都王建造，名字意为“王冠上的宝石”，以精细的砖雕和壁画闻名。', 'Built in 1183 by King Narapatisithu. The name means “crowning jewel”, and it is known for fine brickwork and murals.', 'နရပတိစည်သူမင်းသည် ၁၁၈၃ ခုနှစ်တွင် တည်ခဲ့သည်။ အမည်မှာ “မကိုဋ်မှ ပတ္တမြား” ဟု အဓိပ္ပာယ်ရပြီး အုတ်လက်ရာနှင့် နံရံဆေးရေးပန်းချီများကြောင့် ကျော်ကြားသည်။'] }),
    mark(LM.that, 70, 100, { zh: '他冰瑜寺', en: 'Thatbyinnyu', my: 'သဗ္ဗညုဘုရား', tx: ['蒲甘最高的寺庙之一，约六十一米。两个白色方体上下相叠，名字意为“全知”。', 'One of the tallest temples in Bagan at about sixty-one metres: two white cubes stacked one above the other. The name means “omniscience”.', 'ပုဂံတွင် အမြင့်ဆုံးဘုရားများထဲမှ တစ်ဆူဖြစ်ပြီး ၆၁ မီတာခန့် မြင့်သည်။ ဖြူသောအဆောင်နှစ်ဆင့် ထပ်ထားပြီး အမည်မှာ “အလုံးစုံသိမြင်ခြင်း” ဟု အဓိပ္ပာယ်ရသည်။'] }),
    mark(LM.sanda, 56, 84, { zh: '瑞山陀塔', en: 'Shwesandaw', my: 'ရွှေဆံတော်ဘုရား', tx: ['五层方台配四面陡阶，曾是看日出日落最有名的地方，相传供奉着佛发。', 'Five square terraces with steep stairs on every side, once the best-known place to watch sunrise and sunset. It is said to enshrine hairs of the Buddha.', 'လေးထောင့်ပစ္စယာငါးဆင့်နှင့် လေးဖက်လှေကားမတ်များ ရှိသည်။ နေထွက်နေဝင်ကြည့်ရန် အကျော်ကြားဆုံးနေရာ ဖြစ်ခဲ့ပြီး ဆံတော်များ ဌာပနာထားသည်ဟု ဆိုသည်။'] }),
    mark(LM.zigon, 62, 92, { zh: '瑞西光塔', en: 'Shwezigon', my: 'ရွှေစည်းခုံဘုရား', tx: ['通体贴金的钟形大塔，阿奴律陀王始建，后来缅甸的许多佛塔都以它为样式。', 'A great gilded bell-shaped stupa begun by King Anawrahta. Many later stupas in Myanmar follow its form.', 'အနော်ရထာမင်း စတင်တည်ခဲ့သော ခေါင်းလောင်းပုံ ရွှေစေတီကြီး ဖြစ်သည်။ နောက်ပိုင်း မြန်မာစေတီများစွာသည် ဤပုံစံကို အတုယူခဲ့ကြသည်။'] }),
    { b: boxAt(HILL.x, HILL.z, 9, HILL.h, HILL.h + 24), at: [HILL.x, HILL.h + 9, HILL.z], h: 56, zh: '江畔小塔', en: 'Hilltop stupa', my: 'တောင်ပေါ်စေတီ', tx: ['建在河岸高处的小塔，可以俯瞰伊洛瓦底江的船只和沙洲。', 'A small stupa on the high bank, looking down on the boats and beaches of the Irrawaddy.', 'မြစ်ကမ်းကုန်းမြင့်ပေါ်ရှိ စေတီငယ်ဖြစ်ပြီး ဧရာဝတီမြစ်မှ လှေများနှင့် သောင်ပြင်ကို မြင်ရသည်။'] },
    { b: new THREE.Box3(new THREE.Vector3(-26, WATER, -160), new THREE.Vector3(28, SOURCE.top + 5, -143)), at: [SOURCE.x, 17, SOURCE.z], h: 74, el: 20, az: -36, zh: '江水源头', en: 'The spring', my: 'ရေထွက်ရာ', tx: ['泉水从岩壁顶上涌出，分两级落入江中，再流过整座沙盘。这是微缩世界里的想象，真实的伊洛瓦底江发源于北方雪山。', 'Spring water wells up on top of the bluff, drops in two steps into the river and runs the length of the diorama. This is imagined: the real Irrawaddy rises in the mountains of the far north.', 'စမ်းရေသည် ကျောက်ဆောင်ထိပ်မှ ထွက်၍ အဆင့်နှစ်ဆင့်ဖြင့် မြစ်ထဲသို့ ကျသည်။ ဤမြင်ကွင်းသည် စိတ်ကူးယဉ်ဖြစ်ပြီး တကယ့်ဧရာဝတီမြစ်သည် မြောက်ဘက်စွန်း တောင်တန်းများမှ မြစ်ဖျားခံသည်။'] },
    { b: new THREE.Box3(new THREE.Vector3(FALL.x - 12, -50, FALL.z0), new THREE.Vector3(FALL.x + 5, WATER + 2, FALL.z1)), at: [FALL.x + 12, -8, (FALL.z0 + FALL.z1) / 2], h: 124, el: 17, az: -66, zh: '江水飞瀑', en: 'The falls', my: 'ရေတံခွန်', tx: ['伊洛瓦底江流到沙盘尽头，从边缘倾泻而下，散成水雾。这是微缩世界里的想象，真实的蒲甘没有这道瀑布。', 'The Irrawaddy reaches the end of the diorama and pours over the edge into mist. It belongs to this miniature world; there is no such waterfall in Bagan.', 'ဧရာဝတီမြစ်သည် ပုံစံငယ်၏ အစွန်းမှ စီးကျ၍ ရေမှုန်များ ဖြစ်သွားသည်။ ဤရေတံခွန်သည် စိတ်ကူးယဉ်ဖြစ်ပြီး တကယ့်ပုဂံတွင် မရှိပါ။'] },
    { b: boxAt(FIELD.x, FIELD.z, 24, 8, 17), at: [FIELD.x, 16, FIELD.z], h: 78, el: 30, zh: '热气球起飞场', en: 'Balloon field', my: 'မီးပုံးပျံကွင်း', tx: ['每年十月到次年四月，热气球在日出时从平原上升空。', 'From October to April, balloons rise from the plain at sunrise.', 'အောက်တိုဘာလမှ ဧပြီလအထိ နေထွက်ချိန်တွင် မီးပုံးပျံများ လွင်ပြင်မှ တက်ကြသည်။'] },
    ...HOUSES.map(([x, z]) => ({ b: boxAt(x, z, 8, terrainY(x, z), terrainY(x, z) + 15), at: [x, terrainY(x, z) + 6, z], h: 44, el: 24, zh: '木屋村庄', en: 'Village', my: 'ရိုးရာရွာ', tx: ['竹编墙和茅草顶的高脚屋，屋下放着陶罐与柴火，傍晚窗里会亮起灯。', 'Stilt houses with woven bamboo walls and thatched roofs. Pots and firewood are kept below, and the windows light up in the evening.', 'ဝါးထရံ၊ သက်ကယ်မိုးနှင့် ခြေတံရှည်အိမ်များ ဖြစ်သည်။ အိမ်အောက်တွင် မြေအိုးနှင့် ထင်းများ ထားပြီး ညနေတွင် ပြတင်းပေါက်များ၌ မီးလင်းသည်။'] })),
    ...temples.spots.map((s) => ({
      b: boxAt(s.x, s.z, s.r, s.y, s.y + s.h), at: [s.x, s.y + s.h * 0.42, s.z], h: s.kind === 'medium' ? 58 : 34, el: 24,
      ...{
        medium: { zh: '砖砌寺塔', en: 'Brick temple', my: 'အုတ်ဘုရား', tx: ['蒲甘平原上现存三千五百多座佛教建筑，多数建于十一至十三世纪。', 'More than 3,500 Buddhist monuments survive on the plain, most of them from the eleventh to thirteenth centuries.', 'ပုဂံလွင်ပြင်တွင် ဘုရားပုထိုး ၃,၅၀၀ ကျော် ကျန်ရှိပြီး အများစုကို ၁၁ ရာစုမှ ၁၃ ရာစုအတွင်း တည်ခဲ့သည်။'] },
        small: { zh: '小佛塔', en: 'Votive stupa', my: 'စေတီငယ်', tx: ['历代信众捐建的小塔，有的刷白，有的裸露红砖，各不相同。', 'Small stupas given by the faithful over the centuries: some whitewashed, some bare brick, no two alike.', 'ခေတ်အဆက်ဆက် အလှူရှင်များ တည်ခဲ့သော စေတီငယ်များ ဖြစ်သည်။ အချို့ကို ထုံးသုတ်ထားပြီး အချို့မှာ အုတ်နီသား ပေါ်နေသည်။'] },
        ruin: { zh: '古塔遗址', en: 'Ruin', my: 'ဘုရားပျက်', tx: ['地震与岁月留下的残墙，散落的砖块仍躺在荒草里。', 'Walls left by earthquakes and time, with their fallen bricks still lying in the grass.', 'ငလျင်နှင့် အချိန်ကာလကြောင့် ကျန်ရစ်သော နံရံပျက်များဖြစ်ပြီး ကျိုးကျနေသောအုတ်များ မြက်ထဲတွင် ရှိနေဆဲ ဖြစ်သည်။'] },
      }[s.kind],
    })),
  ];
  const ID = { 阿南达寺金塔: 'spire', 阿南达寺: 'ananda', 南门廊: 'porch', 东门廊: 'eporch', 达玛央吉寺: 'dhamma', 苏拉玛尼寺: 'sula', 他冰瑜寺: 'that', 瑞山陀塔: 'sanda', 瑞西光塔: 'zigon', 江畔小塔: 'hill', 江水源头: 'spring', 江水飞瀑: 'falls', 热气球起飞场: 'field', 木屋村庄: 'village' };
  for (const s of SPOTS) {
    s.id = ID[s.zh] || 'other';
    s.k = ['spring', 'falls'].includes(s.id) ? 'river' : s.id === 'village' ? 'village' : s.id === 'field' ? 'balloon' : 'temple';
    s.act = ['ananda', 'spire', 'porch', 'eporch'].includes(s.id) ? 'bell' : s.id === 'field' ? 'launch' : null;
  }
  const spotById = (id) => SPOTS.find((s) => s.id === id);
  const KIND = {
    temple: ['蒲甘古寺', 'Temples of Bagan', 'ပုဂံဘုရားများ'],
    river: ['伊洛瓦底江', 'The Irrawaddy', 'ဧရာဝတီမြစ်'],
    village: ['蒲甘人家', 'Life in Bagan', 'ပုဂံ ဒေသခံဘဝ'],
    balloon: ['热气球', 'Balloons', 'မီးပုံးပျံ'],
  };

  // ---------------------------------------------------------------- picking
  const ray = new THREE.Raycaster(), hitP = new THREE.Vector3(), ndc = new THREE.Vector2(), pc = new THREE.Vector3(), tp = new THREE.Vector3();
  function pickAt(x, y) {
    ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    const px = (2 * Math.tan((camera.fov * deg) / 2)) / view.h; // size of a pixel at one unit away
    // the nearest building the ray meets hides the people behind it
    let wall = Infinity, spot = null;
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const dd = hitP.distanceTo(o);
      if (dd < wall) (wall = dd), (spot = s);
    }
    let best = null, bd = Infinity;
    const near = (c, r, hit, slack = 8) => {
      const along = pc.copy(c).sub(o).dot(d);
      if (along <= 0 || along >= bd || along > wall + slack) return;
      if (ray.ray.distanceToPoint(c) > Math.max(r, along * px * 7)) return;
      bd = along;
      best = hit;
    };
    if (balloons.visible) for (const b of balloons.list) near(tp.copy(b.mesh.position).setY(b.mesh.position.y + 7), 8.5, { kind: 'balloon', b }, 1e9);
    for (const c of crowd.carts) near(tp.set(c.x, c.y + 2.6, c.z), 3.2, { kind: 'cart', c });
    for (const b of boats.list) if (b.m.visible) near(tp.copy(b.m.position).setY(b.m.position.y + 1), 4, { kind: 'boat', b });
    for (const a of humans) near(tp.set(a.x, a.y + 1.7 * a.s, a.z), 1.4, { kind: 'person', a });
    for (const a of beasts) near(tp.set(a.x, a.y + 1, a.z), 1.6, { kind: 'beast', a });
    return best || (spot && { kind: 'spot', s: spot });
  }
  const tm = new THREE.Vector3();
  function markAt(h, out) {
    if (h.kind === 'person') return out.set(h.a.x, h.a.y + 3.7 * h.a.s, h.a.z);
    if (h.kind === 'beast') return out.set(h.a.x, h.a.y + 2.8, h.a.z);
    if (h.kind === 'cart') return out.set(h.c.x, h.c.y + 6.4, h.c.z);
    if (h.kind === 'boat') return h.b.m.visible ? out.copy(h.b.m.position).setY(h.b.m.position.y + 4) : null;
    if (h.kind === 'balloon') return h.b.gone ? null : out.copy(h.b.mesh.position).setY(h.b.mesh.position.y + 18);
    return null;
  }
  function placeMarker() {
    const m = sel && tour !== 'cinema' && tour !== 'walk' && tour !== 'aerial' ? markAt(sel, tm) : null;
    marker.visible = !!m;
    if (!m) return;
    const k = clamp(rig.dist * 0.011, 0.6, 4.5);
    marker.position.copy(m).y += k * (0.6 + Math.sin(time * 3) * 0.35);
    marker.scale.set(k, k * 1.5, k);
    marker.rotation.y = time * 1.6;
  }

  // ---------------------------------------------------------------- the card
  const cardEl = $('#card');
  const C = { kicker: $('.card-kicker'), title: $('.card-title'), sub: $('.card-sub'), meta: $('.card-meta'), body: $('.card-body'), acts: $('.card-actions') };
  const stateOf = (b) => (b.state === 'inflate' ? 'inflate' : b.state === 'leave' ? 'leave' : b.state === 'cruise' ? 'cruise' : 'rise');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const metaRow = (k, v, cls = '') => `<div><dt>${esc(tr(k))}</dt><dd class="${cls}">${esc(v)}</dd></div>`;
  const btn = (id, t) => `<button data-card="${id}">${esc(tr(t))}</button>`;
  const L = {
    follow: ['跟随', 'Follow', 'လိုက်ကြည့်'],
    greet: ['打招呼', 'Say hello', 'နှုတ်ဆက်'],
    again: ['再放一个同款', 'Launch another', 'နောက်တစ်လုံး လွှတ်'],
    board: ['登上吊篮', 'Climb aboard', 'တက်စီး'],
    ride: ['坐上去', 'Ride along', 'လိုက်စီး'],
    bell: ['敲寺钟', 'Ring the bell', 'ခေါင်းလောင်းထိုး'],
    launch: ['放飞一个热气球', 'Launch a balloon', 'မီးပုံးပျံ လွှတ်'],
    doing: ['正在', 'Now', 'ယခု'],
    role: ['身份', 'Role', 'အဆင့်'],
    from: ['来自', 'From', 'မှ'],
    age: ['年龄', 'Age', 'အသက်'],
    height: ['高度', 'Height', 'အမြင့်'],
    state: ['状态', 'State', 'အခြေအနေ'],
    driver: ['车夫', 'Driver', 'လှည်းသမား'],
    heading: ['航向', 'Heading', 'ဦးတည်ရာ'],
  };
  const ageText = (n) => tr([`${n} 岁`, `${n}`, `${myNum(n)} နှစ်`]);
  const heightOf = (b) => `${num(Math.max(0, Math.round((b.mesh.position.y - terrainY(b.mesh.position.x, b.mesh.position.z)) * 2.4)))} ${tr(['米', 'm', 'မီတာ'])}`;
  const headingOf = (b) => tr(b.sp > 0 ? BOAT.down : BOAT.up);
  function renderCard() {
    if (!sel) return;
    let html = '';
    C.sub.textContent = '';
    C.meta.innerHTML = '';
    if (sel.kind === 'spot') {
      const s = sel.s;
      C.kicker.textContent = tr(KIND[s.k]);
      C.title.textContent = tr([s.zh, s.en, s.my]);
      C.body.innerHTML = `<p>${esc(tr(s.tx))}</p>`;
      html = s.act ? btn(s.act, L[s.act]) : '';
    } else if (sel.kind === 'person') {
      const p = sel.a.who;
      C.kicker.textContent = tr(ROLES[p.role]);
      C.title.textContent = tr(p.name);
      C.sub.textContent = tr(['蒲甘平原上的人物 · 虚构', 'A fictional figure on the plain', 'ပုဂံလွင်ပြင်ရှိ စိတ်ကူးယဉ် ဇာတ်ကောင်']);
      C.meta.innerHTML = metaRow(L.doing, tr(STATUS[p.status])) + metaRow(L.from, tr(p.home)) + metaRow(L.age, ageText(p.age)) + metaRow(L.role, tr(ROLES[p.role]));
      C.body.innerHTML = `<p>${esc(tr(p.bio))}</p>`;
      html = btn('follow', L.follow) + btn('greet', L.greet);
    } else if (sel.kind === 'beast') {
      const B = BEASTS[sel.a.beast];
      C.kicker.textContent = tr(['平原上的动物', 'Animals of the plain', 'လွင်ပြင်ရှိ တိရစ္ဆာန်']);
      C.title.textContent = tr(B.name);
      C.body.innerHTML = `<p>${esc(tr(B.tx))}</p>`;
      html = btn('follow', L.follow);
    } else if (sel.kind === 'cart') {
      const c = sel.c;
      C.kicker.textContent = tr(['蒲甘的车', 'Carts of Bagan', 'ပုဂံ လှည်း']);
      C.title.textContent = tr(c.info.name);
      C.meta.innerHTML = metaRow(L.driver, tr(c.info.driver)) + metaRow(L.doing, tr(c.info.status));
      C.body.innerHTML = `<p>${esc(tr(CART_TX[c.beast === 'ox' ? 'ox' : 'horse']))}</p>`;
      html = btn('ride', L.ride);
    } else if (sel.kind === 'boat') {
      C.kicker.textContent = tr(KIND.river);
      C.title.textContent = tr(BOAT.name);
      C.meta.innerHTML = metaRow(L.heading, headingOf(sel.b), 'live');
      C.body.innerHTML = `<p>${esc(tr(BOAT.tx))}</p>`;
      html = btn('follow', L.follow);
    } else if (sel.kind === 'balloon') {
      const b = sel.b;
      C.kicker.textContent = tr(BALLOON.kicker);
      C.title.textContent = tr([b.T.zh, b.T.en, b.T.my]);
      C.meta.innerHTML = metaRow(L.state, tr(BALLOON.state[stateOf(b)]), 'live') + metaRow(L.height, heightOf(b), 'live2');
      C.body.innerHTML = `<p>${esc(tr(BALLOON.tx))}</p>`;
      html = btn('follow', L.follow) + btn('board', L.board) + btn('again', L.again);
    } else if (sel.kind === 'guide') {
      C.kicker.textContent = tr(GUIDE.kicker);
      C.title.textContent = tr(GUIDE.title);
      C.sub.textContent = tr(GUIDE.sub);
      C.body.innerHTML = GUIDE.tx.map((t) => `<p>${esc(tr(t))}</p>`).join('') + `<p class="card-label">${esc(tr(GUIDE.go))}</p>`;
      html = ['ananda', 'sanda', 'that', 'field', 'village', 'falls', 'ride', 'walk'].map((v) => `<button data-view="${v}">${esc($(`#pop-view [data-view="${v}"]`).textContent)}</button>`).join('') + btn('cinema', ['看一段电影', 'Watch the film', 'ရုပ်ရှင်ကြည့်']);
    }
    C.acts.innerHTML = html;
    C.acts.hidden = !html;
  }
  setInterval(() => {
    if (!sel || !cardEl.classList.contains('show')) return;
    const live = C.meta.querySelector('.live'), live2 = C.meta.querySelector('.live2');
    if (sel.kind === 'boat' && live) live.textContent = headingOf(sel.b);
    if (sel.kind === 'balloon') {
      if (sel.b.gone) return deselect();
      if (live) live.textContent = tr(BALLOON.state[stateOf(sel.b)]);
      if (live2) live2.textContent = heightOf(sel.b);
    }
  }, 300);
  function showCard(s) {
    sel = s;
    renderCard();
    cardEl.classList.add('show');
    cardEl.scrollTop = 0;
    sync();
  }
  function deselect() {
    sel = null;
    cardEl.classList.remove('show');
    sync();
  }
  $('.card-close').addEventListener('click', () => {
    if (tour === 'actor' || tour === 'balloon') endTour();
    deselect();
  });
  C.acts.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !b.dataset.card || !sel) return;
    const k = b.dataset.card;
    if (k === 'follow') {
      if (sel.kind === 'balloon') followBalloon(sel.b);
      else if (sel.kind === 'boat') followBoat(sel.b);
      else followActor(sel.a);
    } else if (k === 'greet') {
      const p = sel.a.who;
      toast(GREET[p.role === 'monk' || p.role === 'novice' || p.role === 'seller' ? p.role : p.foreign ? 'foreign' : 'other'], 3200);
    } else if (k === 'again') launch(TYPES.indexOf(sel.b.T));
    else if (k === 'board') tours.aerial(sel.b);
    else if (k === 'ride') tours.ride(sel.c);
    else if (k === 'bell') ringBell();
    else if (k === 'launch') launch();
    else if (k === 'cinema') act.cinema();
  });
  function flyToSpot(s, el) {
    rig.orbit({ target: new THREE.Vector3(...s.at), h: s.h * (view.w < view.h ? 1.5 : 1), el: (el ?? s.el ?? 25) * deg, ...(s.az === undefined ? {} : { az: s.az * deg }) }, 2);
  }
  function select(h) {
    if (!h) return deselect();
    rig.auto = false;
    curView = null;
    if (h.kind === 'balloon') return followBalloon(h.b);
    if (tour) endTour(false);
    if (h.kind === 'spot') flyToSpot(h.s);
    else {
      const p = h.kind === 'cart' ? [h.c.x, h.c.y + 2, h.c.z] : h.kind === 'boat' ? [h.b.m.position.x, WATER + 2, h.b.m.position.z] : [h.a.x, h.a.y + 1.5, h.a.z];
      rig.orbit({ target: new THREE.Vector3(...p), h: Math.min(rig.cur.h, view.w < view.h ? 52 : 36), el: clamp(rig.cur.el, 16 * deg, 40 * deg) }, 1.6);
    }
    showCard(h);
  }

  // ---------------------------------------------------------------- views
  const HV = HOUSES.reduce((v, [x, z]) => v.add(new THREE.Vector3(x / HOUSES.length, 0, z / HOUSES.length)), new THREE.Vector3());
  HV.y = terrainY(HV.x, HV.z) + 4;
  function goView(name) {
    openPop(null);
    deselect();
    rig.auto = false;
    if (name === 'ride') tours.aerial();
    else if (name === 'cart') tours.ride();
    else if (name === 'walk') tours.walk();
    else if (name === 'monk') {
      const m = humans.filter((a) => a.mode === 'walk' && (a.who.role === 'monk' || a.who.role === 'novice'));
      followActor(m[Math.floor(Math.random() * m.length)]);
    } else {
      if (tour) endTour(false);
      if (name === 'above') rig.orbit({ target: rig.home.target.clone().setY(14), az: rig.cur.az, el: 80 * deg, h: rig.home.h * (view.w < view.h ? 1.05 : 0.86) }, 2.4);
      else if (name === 'village') rig.orbit({ target: HV.clone(), el: 26 * deg, az: 30 * deg, h: view.w < view.h ? 150 : 104 }, 2.2);
      else if (spotById(name)) flyToSpot(spotById(name), name === 'spire' ? 10 : undefined);
    }
    curView = name;
    sync();
  }

  // ---------------------------------------------------------------- buttons
  const act = {
    rain: () => set.rain(!S.rain),
    mist: () => set.wx('mist'),
    launch: () => void launch(),
    fleet() {
      balloons.visible = true;
      toast(['热气球群升空', 'A fleet of balloons takes off', 'မီးပုံးပျံအုပ်စု တက်နေသည်']);
      for (let i = 0; i < 6; i++) setTimeout(() => launch(undefined, false), i * 1500);
    },
    followBalloon: () => (tour === 'balloon' || tour === 'aerial' ? (endTour(), deselect()) : followBalloon(pick())),
    hideBalloons() {
      balloons.visible = !balloons.visible;
      if (!balloons.visible && rig.balloon) endTour();
      if (!balloons.visible && sel?.kind === 'balloon') deselect();
      toast(balloons.visible ? ['热气球回来了', 'The balloons are back', 'မီးပုံးပျံများ ပြန်လာပြီ'] : ['热气球已隐藏', 'Balloons hidden', 'မီးပုံးပျံများကို ဖျောက်ထားသည်']);
    },
    lamps: () => set.lamps(!S.lamps),
    walk: () => (tour === 'walk' ? endTour() : tours.walk()),
    aerial: () => (tour === 'aerial' ? endTour() : tours.aerial()),
    ride: () => (tour === 'ride' ? endTour() : tours.ride()),
    cinema: () => (tour === 'cinema' ? endTour() : tours.cinema()),
    guide() {
      if (sel?.kind === 'guide') return deselect();
      if (tour === 'actor' || tour === 'balloon') endTour(false);
      showCard({ kind: 'guide' });
    },
    bell: () => ringBell(),
    mute: () => setMute(audio.on),
    rotate() {
      const on = !rig.auto;
      if (tour) endTour(false);
      if (on) deselect();
      if (on && rig.mode !== 'orbit') rig.orbit({}, 0.6);
      rig.auto = on;
    },
    home() {
      rig.auto = false;
      deselect();
      endTour();
    },
    shot: () => void shoot(3840),
    shot8k: () => void shoot(7680),
    full() {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']));
      else toast(['此浏览器不允许全屏', 'This browser does not allow full screen', 'ဤဘရောက်ဇာတွင် မျက်နှာပြင်အပြည့် မရနိုင်ပါ']);
    },
  };
  const QKEYS = ['low', 'mid', 'high', 'ultra'];
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || b.dataset.card) return;
    if (tour === 'cinema' && !b.closest('#leave') && !b.closest('.top')) return;
    const d = b.dataset;
    if (d.act && act[d.act]) act[d.act]();
    else if (d.view) return goView(d.view);
    else if (d.glb) return void glb(d.glb);
    else if (d.balloon) return void launch(+d.balloon);
    else if (d.wx) set.wx(d.wx);
    else if (d.snow) set.snow(+d.snow);
    else if (d.hour) set.hour(+d.hour);
    else if (d.tick) set.hour(+d.tick);
    else if (d.q) set.quality(window.innerWidth <= 640 && b.classList.contains('on') ? QKEYS[(QKEYS.indexOf(quality) + 1) % QKEYS.length] : d.q);
    else if (d.pop) {
      openPop(pop === d.pop ? null : d.pop);
      if (d.pop === 'snow' && pop && !S.snow) set.snow(2); // one click is enough to make it snow
    } else return;
    sync();
  });
  $('#lang').addEventListener('click', () => {
    openPop(null);
    nextLang();
    sync();
  });
  onLang(() => {
    if (leaveT) leave.textContent = tr(leaveT);
    renderCard();
    shown = '';
    showClock();
    setSpeed(+$('#speed').value);
    toastEl.classList.remove('show');
    if (pop === 'launch') countText();
  });
  $('#fold').addEventListener('click', () => {
    dockEl.classList.toggle('folded');
    openPop(null);
    resize();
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
  $('#depth').addEventListener('input', (e) => ((S.depth = e.target.value / 100), sync()));
  $('#volume').addEventListener('input', (e) => {
    audio.setVolume(e.target.value / 100);
    if (!audio.on && !userMuted) audio.setOn(true);
    sync();
  });
  for (const k of MIX) $('#mix-' + k).addEventListener('input', (e) => (audio.setMix(k, e.target.value / 100), sync()));
  const bare = (on) => {
    document.body.classList.toggle('bare', on);
    if (on) openPop(null);
    resize();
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
    if (tour === 'walk' && WALK.includes(k)) {
      rig.keys.add(k);
      return e.preventDefault();
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
    if (tour === 'cinema') {
      if (k === 'escape' || k === 'c') endTour();
      return;
    }
    if ('1234'.includes(k) && k) set.hour([6.5, 12, 17.5, 20][+k - 1]);
    else if (k === ' ') e.preventDefault(), (S.paused = !S.paused);
    else if (k === '[' || k === ']') set.hour((S.hour + (k === ']' ? 1 : 23)) % 24, 1.2);
    else if (k === 's') set.snow((S.snow + 1) % 4);
    else if (k === 'r') act.rain();
    else if (k === 'f') act.mist();
    else if (k === 'b') act.launch();
    else if (k === 'v') act.fleet();
    else if (k === 'n') act.lamps();
    else if (k === 'p') act.walk();
    else if (k === 'c') act.cinema();
    else if (k === 'g') act.guide();
    else if (k === 'l') nextLang();
    else if (k === 'm') act.mute();
    else if (k === 'h') bare(!document.body.classList.contains('bare'));
    else if (k === '0') act.home();
    else if (k === 'escape') pop ? openPop(null) : tour ? (endTour(), deselect()) : deselect();
    else return;
    sync();
  });
  window.addEventListener('keyup', (e) => rig.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => rig.keys.clear());

  // ---------------------------------------------------------------- pointer: click to look closer, hover for a name
  const tooltip = $('#tooltip');
  function nameOf(h) {
    if (h.kind === 'spot') return [tr([h.s.zh, h.s.en, h.s.my]), tr(KIND[h.s.k])];
    if (h.kind === 'person') return [tr(h.a.who.name), `${tr(ROLES[h.a.who.role])} · ${tr(STATUS[h.a.who.status])}`];
    if (h.kind === 'beast') return [tr(BEASTS[h.a.beast].name), tr(['平原上的动物', 'Animals of the plain', 'လွင်ပြင်ရှိ တိရစ္ဆာန်'])];
    if (h.kind === 'cart') return [tr(h.c.info.name), tr(h.c.info.status)];
    if (h.kind === 'boat') return [tr(BOAT.name), headingOf(h.b)];
    return [tr([h.b.T.zh, h.b.T.en, h.b.T.my]), tr(BALLOON.state[stateOf(h.b)])];
  }
  let lastHover = 0;
  rig.onHover = (x, y) => {
    const now = performance.now();
    if (now - lastHover < 80) return;
    lastHover = now;
    const h = rig.mode === 'orbit' || rig.mode === 'follow' ? pickAt(x, y) : null;
    canvas.classList.toggle('hot', !!h);
    if (!h || tour === 'cinema') return tooltip.classList.remove('show');
    const [t, s] = nameOf(h);
    tooltip.innerHTML = `<b>${esc(t)}</b><span>${esc(s)}</span>`;
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
    tooltip.classList.add('show');
  };
  canvas.addEventListener('pointerleave', () => tooltip.classList.remove('show'));
  rig.onGrab = (drag) => {
    tooltip.classList.remove('show');
    if (pop) openPop(null), sync();
    if (drag && tour === 'cinema') endTour(false), rig.orbit({ target: new THREE.Vector3(0, 30, 0), h: rig.home.h, el: Math.max(rig.cur.el, 0.4) }, 2);
  };
  rig.onDouble = () => act.home();
  rig.onClick = (x, y) => {
    if (rig.fly || tour === 'cinema' || tour === 'walk' || tour === 'aerial') return;
    select(pickAt(x, y));
  };
  window.addEventListener('resize', () => (dockSlim(), resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('bagan-quality');
  } catch (e) { /* private mode */ }
  set.quality(QUALITY[saved] ? saved : matchMedia('(pointer: coarse)').matches ? 'low' : 'high');
  setSpeed(+$('#speed').value);
  dockSlim();
  resize();
  sync();

  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
  function tick(now) {
    const ms = now - last;
    last = now;
    if (quiet) return; // a still or an export is being made
    const dt = clamp(ms / 1000, 0, 0.1);
    pipe.adapt(ms);
    rig.step(dt);
    update(dt);
    placeMarker();
    showClock();
    if (frame++ % pipe.q.every === 0) renderer.shadowMap.needsUpdate = true;
    pipe.render(look);
    fpsT += ms;
    fpsN++;
    if (fpsT > 600) {
      $('#fps').textContent = num(Math.round((1000 * fpsN) / fpsT));
      fpsT = fpsN = 0;
    }
  }
  // let the first balloons, carts and walkers settle before the curtain rises
  for (let i = 0; i < 30; i++) update(0.05);
  S.hour = 6.5;
  // a link can open on another hour, weather or view: ?hour=19&wx=rain,mist&snow=2&lamps=1&pause=1&view=sanda
  const params = new URLSearchParams(location.search);
  const ph = Number(params.get('hour'));
  if (params.has('hour') && ph >= 0 && ph < 24) S.hour = ph;
  for (const k of (params.get('wx') || '').split(',')) if (['cloud', 'mist', 'rain', 'breeze', 'sand', 'bow'].includes(k)) S[k] = true;
  const sp = Number(params.get('snow'));
  if (sp >= 1 && sp <= 3) S.snow = sp;
  if (params.get('lamps') === '1') S.lamps = true;
  if (params.get('pause') === '1') S.paused = true;
  sync();
  rig.step(0);
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['日出', 'Sunrise', 'နေထွက်ချိန်']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1300);
  if (params.get('view') && $(`[data-view="${params.get('view')}"]`)) goView(params.get('view'));

  // small handle for debugging and automated checks
  window.diorama = window.bagan = {
    S, wx, set, act, sync, balloons, boats, fx, crowd, temples, nature, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, pickAt, SPOTS,
    humans, beasts, marker, select, deselect, goView, launch, glb, followActor, tour: () => tour, sel: () => sel, exportGLB, sun, shot: shoot,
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
