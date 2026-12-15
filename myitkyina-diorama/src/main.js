// Scene assembly, the clock, the seasons and the weather, the rivers, light, interaction,
// interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, bakeGround, bakeRoofs, terrainY, groundY, kindAt, K, LO, HI, SEA, TIDE } from './terrain.js';
import { River } from './river.js';
import { newLook, lookAtHour, keyLight, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Rig, filmPose, FILM_LEN, CUES } from './camera.js';
import { LightMap } from './lightmap.js';
import { buildTown, paintTown, PLAN } from './town.js';
import { buildNature } from './nature.js';
import { Crowd, TROUPES, MAX_DANCERS } from './people.js';
import { Animals } from './animals.js';
import { Train, Boats, Cars } from './traffic.js';
import { Lanterns } from './lanterns.js';
import { JADE, Collection, JadeViewer, fillLists, PEBBLE_NAMES } from './jade.js';
import { Fx } from './fx.js';
import { Ambience, MIX } from './audio.js';
import { exportGLB, download } from './export.js';
import { CARDS } from './cards.js';
import { tr, nextLang, onLang } from './i18n.js';
import { CONFLUENCE, PEBBLES, MANAU, VILLAGE, JADE as JADE_AT, TOWN, PEAK, LOOKOUT, FALLS, RIVERS, BRIDGE } from './layout.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const deg = Math.PI / 180;
const V3 = THREE.Vector3;
const myNum = (k) => String(k).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
const phone = matchMedia('(pointer: coarse)').matches;

const bar = $('.bar span');
const note = $('#loading p');
const step = (p, text) => {
  bar.style.width = `${p}%`;
  note.textContent = tr(text);
  return new Promise((r) => setTimeout(r, 20));
};
// the colours of the two rivers: [Mali shallow, Mali deep, N'Mai shallow, N'Mai deep]
const RIVER_COLS = {
  two: ['#4fd69a', '#0b6a46', '#58b6e2', '#093c74'],
  jade: ['#4fd69a', '#0b6a46', '#46c79a', '#0a5a48'],
  blue: ['#5ac0e6', '#0a4a7a', '#58b6e2', '#093c74'],
  clear: ['#a8ecd8', '#2a8a78', '#a4e0f0', '#2a6a92'],
};

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();

  await step(6, ['托起雪山与两条江…', 'Raising the snow range and the two rivers…', 'နှင်းတောင်နှင့် မြစ်နှစ်စင်းကို တည်ဆောက်နေသည်…']);
  buildTerrain(scene, { paintAt: paintTown });
  await step(26, ['立起示栋柱，搭起长屋与小城…', 'Raising the Manau posts, the longhouses and the town…', 'မနောတိုင်များ၊ အိမ်ရှည်များနှင့် မြို့ကို ဆောက်နေသည်…']);
  const town = buildTown(scene);
  await step(40, ['种下松林、竹林与稻田…', 'Planting pines, bamboo and paddy…', 'ထင်းရှူး၊ ဝါးနှင့် စပါးခင်းကို စိုက်နေသည်…']);
  const nature = buildNature(scene, phone ? 0.6 : 1);
  bakeGround();
  bakeRoofs(renderer, scene, ['kachin house', 'long house', 'town house', 'church', 'museum', 'market', 'tea', 'restaurant', 'station', 'jadehall', 'stand', 'stage', 'granary', 'craft stall', 'kiosk', 'night market', 'jade stall', 'jade workshop']);
  await step(56, ['江水流动起来…', 'The rivers begin to run…', 'မြစ်ရေ စီးဆင်းလာသည်…']);
  const river = new River(renderer, scene);
  const fx = new Fx(scene, { trees: nature.trees, flowers: nature.flowers, chimneys: town.chimneys });
  await step(70, ['村民、舞者与大象来了…', 'Villagers, dancers and elephants arrive…', 'ရွာသားများ၊ ကချေသည်များနှင့် ဆင်များ ရောက်လာသည်…']);
  const crowd = new Crowd(scene, fx, { town, nature });
  const animals = new Animals(scene, { trees: nature.trees, river, dense: phone ? 0.6 : 1 });
  await step(84, ['火车出山，小船下水…', 'The train leaves the hills; the boats put out…', 'ရထား တောင်ထဲမှ ထွက်လာ၍ လှေများ ရေထဲဆင်းသည်…']);
  const train = new Train(scene), boats = new Boats(scene, river), cars = new Cars(scene);
  cars.fx = fx;
  const lanterns = new Lanterns(scene);
  const audio = new Ambience();
  const sky = buildSky(scene);
  scene.getObjectByName('sky').layers.set(1);
  const lm = new LightMap(renderer, town.lights);
  scene.environment = makeEnv(renderer);
  const lod = [...(town.lod || []), ...nature.lod];
  const coll = new Collection();
  await step(94, ['等待雪山上的第一缕阳光…', 'Waiting for the first sun on the snow…', 'နှင်းတောင်ပေါ်သို့ ပထမဆုံး နေရောင်ကို စောင့်နေသည်…']);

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
  pipe.before = () => river.reflect(camera);
  const view = { w: 1, h: 1 };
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
    const dockTop = $('#dock').getBoundingClientRect().top, dock = $('#dock').classList.contains('folded') ? 60 : clamp(h - dockTop + (h < 520 ? 4 : 20), 60, h * 0.46), top = Math.min(34, h * 0.05), free = h - dock - top;
    rig.home.h = Math.max((360 * h) / free, (w < h ? 520 : 450) * (h / w));
    rig.home.target.y = 2 - (rig.home.h * (dock - top)) / 2 / h / 0.8165;
    camera.aspect = w / h;
    if (atHome) {
      rig.cur.target.copy(rig.home.target);
      rig.cur.h = rig.goalH = rig.home.h;
    }
    pipe.resize(w, h);
    river.resize(pipe.W, pipe.H);
    sky.uRes.value.set(w, h);
    rig.apply();
  }

  // ---------------------------------------------------------------- state
  const S = {
    hour: 6.8, speed: 0, paused: false, jump: null,
    wx: 'sun', bow: false, gust: false, cloudSea: true, wind: 0.3,
    snow: 0, flakes: 0.6, depth: 0.6, zones: { m: true, f: true, c: true },
    season: 'auto', level: 0.5, levelHeld: false,
    rcol: 'two', clear: 0.75, flow: 0.5, ripple: 0.5, mist: 0.5,
    dance: true, fest: false, count: 40, troupe: 0,
  };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, cloud: 0, over: 0, fog: 0.2, wind: 0.5, bow: 0, cover: 0, low: 0, zone: new V3(), night: 0, icy: 0, thick: 0, flash: 0, storm: 0, sea: 0.5, mud: 0, wet: 0, cs: 0.6 };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false, boltT = 6;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new V3();
  const st = { tint: new THREE.Color() };
  const fogCol = new THREE.Color();
  const market = PLAN.big.find((b) => b.kind === 'market') || { x: TOWN.x, z: TOWN.z };
  const pagoda = PLAN.big.find((b) => b.kind === 'pagoda') || { x: TOWN.x, z: TOWN.z, y: 4 };
  train.onHorn = (c) => audio.on && audio.horn(c.x, c.y, c.z);
  train.onArrive = () => audio.on && audio.announce(PLAN.station.x, PLAN.station.z);
  const keys = rig.keys, stick = { x: 0, y: 0 };
  let tour = null, followed = null;
  const falls = FALLS.map((f) => [f.x, terrainY(f.x, f.z), f.z]);

  function update(dt) {
    time += dt;
    G.uTime.value = time;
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

    // ---- weather eases from one state to the next over five to ten seconds
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    const W = S.wx, wet = W === 'rain' ? 0.45 : W === 'storm' ? 1 : 0;
    go('rain', wet, 0.4);
    go('storm', W === 'storm' ? 1 : 0, 0.35);
    go('snow', RATE[S.snow] * (0.35 + S.flakes * 1.1), 0.45);
    go('cloud', W === 'cloud' ? 1 : wet ? 0.8 : S.snow ? 0.5 : W === 'fog' ? 0.4 : 0.14, 0.35);
    go('over', Math.max(wet ? 0.5 + wx.storm * 0.4 : 0, [0, 0.42, 0.66, 0.84][S.snow], W === 'fog' ? 0.3 : 0, W === 'cloud' ? 0.3 : 0), 0.35);
    go('wind', 0.15 + S.wind * 1.4 + (S.gust ? 0.9 : 0) + wx.storm * 1.2 + (S.snow === 3 ? 0.3 : 0), 0.4);
    go('fog', W === 'fog' ? 1.25 : 0.16 + Math.max(0, 1 - Math.abs(S.hour - 6.5) / 1.8) * 0.35 + wx.rain * 0.2, 0.3);
    go('cs', S.cloudSea ? 0.5 + Math.max(0, 1 - Math.abs(S.hour - 7) / 3) * 0.5 : 0, 0.3);
    if (bowT > 0) bowT -= night > 0.4 ? dt * 12 : dt;
    go('bow', (S.bow || bowT > 0) && wet === 0 ? 1 - night * 0.78 : 0, 0.4);
    if (wx.storm > 0.3 && (boltT -= dt) < 0) {
      boltT = 4 + Math.random() * 8;
      wx.flash = 1;
      if (audio.on) audio.thunder(Math.random());
    }
    wx.flash = Math.max(0, wx.flash - dt * 2.6);
    G.uFlash.value = wx.flash > 0.5 ? wx.flash : wx.flash * Math.max(0, Math.sin(time * 90)) * 0.6;
    // snow settles zone by zone; when it stops the lowlands melt first and the range stays white
    const cap = COVER[S.snow] * (0.3 + 0.7 * S.depth), Z = S.zones, falling = wx.snow > 0.04;
    const zoneGo = (i, on, high) => {
      const c = wx.zone.getComponent(i), want = on ? cap : 0;
      let n = c;
      if (c < want) n = Math.min(want, c + dt * (0.014 + 0.05 * Math.min(1, wx.snow)) * (falling ? 1 : 0));
      else if (high && on) n = Math.max(want, Math.min(c, 0.85)); // the peaks keep their snow
      else n = Math.max(want, c - dt * (0.048 + wx.rain * 0.05) * (1 + ease(S.hour, 8, 13) * 0.5));
      wx.zone.setComponent(i, n);
    };
    zoneGo(0, Z.m, true), zoneGo(1, Z.f, false), zoneGo(2, Z.c, false);
    G.uSnowZ.value.copy(wx.zone);
    wx.cover = Math.max(wx.zone.x, wx.zone.y, wx.zone.z);
    wx.low = Math.max(wx.zone.y, wx.zone.z); // the snow where people live, not on the peaks
    G.uSnow.value = wx.cover;
    go('thick', wx.cover > 0.05 ? S.depth : 0, 1);
    G.uThick.value = wx.thick;
    const icy = ease(Math.max(wx.low, wx.zone.x * 0.6), 0.3, 0.8);
    wx.icy += Math.sign(icy - wx.icy) * Math.min(Math.abs(icy - wx.icy), dt * (icy > wx.icy ? 0.045 : 0.06));
    G.uIcy.value = wx.icy;
    const damp = wet ? 1 : wx.cover > 0.05 && !falling ? 0.5 : 0;
    G.uWet.value += (damp - G.uWet.value) * (1 - Math.exp(-dt * (damp > G.uWet.value ? 0.3 : 0.12)));
    G.uCloudy.value = clamp(wx.cloud * 1.15 - 0.1, 0, 1) * (1 - wx.over * 0.6) * (1 - night * 0.6);
    const wa = -0.6 + Math.sin(time * 0.05) * 0.25;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa) * gust);

    // ---- the seasons: the dry season shows the shingle, the rains bring the river up, brown as tea
    const wetSeason = S.season === 'wet' ? 1 : S.season === 'dry' ? 0 : 0.5;
    wx.wet += ((S.wx === 'rain' || S.wx === 'storm' ? 1 : 0) - wx.wet) * Math.min(1, dt * 0.05);
    const levelGoal = S.levelHeld ? S.level : clamp(wetSeason * 0.9 + 0.05 + wx.wet * 0.25, 0, 1);
    if (!S.levelHeld) S.level = levelGoal;
    go('sea', levelGoal, 0.25);
    G.uSea.value = SEA + (wx.sea - 0.5) * 2 * TIDE;
    go('mud', clamp(Math.max(0, wetSeason - 0.5) * 1.7 + wx.wet * 0.45, 0, 1), 0.2);
    G.uMud.value = wx.mud;

    // ---- the rivers: colour, clarity, speed, ripples, mist
    const RC = RIVER_COLS[S.rcol];
    G.uShallow.value.set(RC[0]);
    G.uDeepC.value.set(RC[1]);
    G.uShallow2.value.set(RC[2]);
    G.uDeep2.value.set(RC[3]);
    G.uAbs.value.set(0.1, 0.04, 0.03).multiplyScalar(0.4 + (1 - S.clear) * 2.4 + wx.storm * 0.6);
    river.u.uClear.value = 0.4 + S.clear * 0.8;
    river.u.uSpeed.value = (0.3 + S.flow * 1.4) * (1 + wx.mud * 0.35);
    river.u.uAmp.value = 0.12 + S.ripple * 0.96 + wx.storm * 0.6 + (S.gust ? 0.2 : 0);
    river.u.uFoam.value = 0.6 + S.ripple * 0.8;

    // ---- light
    const over = wx.over, cam = rig.cur;
    const near = cam.h * Math.max(1, camera.aspect) * 0.8, inside = rig.mode === 'walk' || rig.mode === 'lookout';
    const ext = inside ? 70 : near > 130 || rig.mode === 'film' ? 246 : near > 62 ? 130 : 70;
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 900 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = ext * 0.0019;
    }
    const dir = tmpV.copy(sun.position).normalize();
    pipe.fogU.uSunDir.value.copy(dir);
    sky.uSun.value.copy(dir);
    river.u.uSunV.value.copy(dir);
    const tx = ext > 200 ? 0 : clamp(cam.target.x, LO, HI), tz = ext > 200 ? 0 : clamp(cam.target.z, LO, HI), ty = ext > 200 ? 0 : clamp(cam.target.y, -20, 60);
    const snap = (ext * 2) / (sun.shadow.mapSize.x / 8);
    sun.target.position.set(Math.round(tx / snap) * snap, Math.round(ty / snap) * snap, Math.round(tz / snap) * snap);
    sun.position.copy(dir).multiplyScalar(440).add(sun.target.position);
    const dark = wx.storm, beamK = key * (1 - over * 0.72) * (1 - dark * 0.6);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.7);
    sun.intensity = cur.sunI * beamK;
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b4c6e0').multiplyScalar(0.3 + cur.hemiI * 0.4 * (1 - night)), over * 0.65);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.4 * (1 - night)) * (1 - dark * 0.42);
    G.uSunD.value.copy(dir);
    G.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value, flick = 0.96 + 0.04 * Math.sin(time * 5.1) * Math.sin(time * 3.3), eye = inside || rig.mode === 'film' ? 0.7 : 1;
    E[1] = (0.35 + cur.lamp * 2.4 * eye + over * 0.5) * flick;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.1 + over * 0.3;
    E[4] = 0.3 + night * 1.2 + (S.fest ? 0.6 : 0);
    E[5] = 2.6;
    E[6] = 1.1 + night * 0.6;
    G.uLampPow.value = (cur.lamp + over * 0.12) * (1 - wx.low * 0.34);
    G.uFlood.value = cur.flood;
    G.uWaterL.value = clamp(cur.sunI * key * 0.22 + cur.hemiI * 0.35, 0.12, 1.2) * (1 - over * 0.35);
    G.uCaus.value = key * (1 - night) * (1 - over * 0.6);

    // ---- sky, fog
    sky.uTop.value.copy(cur.top);
    sky.uMid.value.copy(cur.mid);
    sky.uBot.value.copy(cur.bot);
    sky.uCloud.value.copy(cur.cloud);
    sky.uStars.value = cur.stars;
    sky.uMoon.value = cur.moon;
    sky.uDisc.value = cur.disc * (1 - night);
    sky.uSx.value = S.hour < 12 ? 0.86 : 0.15;
    sky.uOver.value = Math.min(1, over + dark * 0.2);
    sky.uGrey.value.set('#8794a6').lerp(tmpC.set('#414b5a'), dark);
    sky.uCl.value = wx.cloud;
    sky.uTime.value = time;
    sky.uAz.value = cam.az / Math.PI;
    if (sky.uMeteor) sky.uMeteor.value = S.hour > 21 || S.hour < 4.5 ? 1 : 0.25 * night;
    sky.uPersp.value = ease(cam.fov, 26, 42);
    sky.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    G.uSkyC.value.copy(cur.mid).multiplyScalar(0.5 + 0.5 * (1 - over));
    river.u.uSky.value.copy(cur.water).lerp(cur.mid, 0.4).lerp(tmpC.copy(cur.mid).multiplyScalar(0.7), over * 0.6);
    river.u.uGlint.value.copy(cur.glint).multiplyScalar((1 - over * 0.8) * (0.45 + 0.55 * (1 - night)));
    river.u.uRainW.value = Math.min(1, wx.rain);
    river.u.uMoon.value = cur.moon;
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    fogCol.lerp(tmpC.set('#5a6573').multiplyScalar(1 - night * 0.7), dark * 0.7);
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beamK);
    f.uMist.value = wx.fog * 0.35;
    f.uHaze.value = cur.haze * 0.6 + Math.min(1, wx.snow) * 0.4 + wx.rain * 0.3 + wx.storm * 0.3;
    f.uMoat.value = 0.12 + S.mist * 0.36 + Math.min(1.2, wx.fog) * 0.5;
    f.uHill.value = 0.35 + wx.fog * 0.5 + wx.cs * 0.2;
    f.uSea.value = 0;
    f.uSeaY.value = G.uSea.value;
    f.uShaft.value = cur.shaft * (1 - over);
    f.uFocus.value.copy(cam.target);

    // ---- movers
    const hour = S.hour;
    const D = crowd.dance;
    D.paused = !S.dance;
    const pst = { hour, night, rain: Math.min(1, wx.rain), snow: Math.min(1, wx.snow), thick: wx.low > 0.2 ? wx.thick : 0, wind: wx.wind, dance: 1, fest: S.fest ? 1 : 0, calm: tour === 'animal' ? 1 : 0, storm: wx.storm, flow: 0.4 + S.flow * 1.2, train: { open: train.open, here: train.here, doors: train.doors } };
    crowd.update(dt, time, pst);
    animals.update(dt, time, pst);
    train.update(dt, pst);
    boats.update(dt, time, pst);
    cars.update(dt, time, pst);
    lanterns.update(dt, time, pst);
    lm.begin();
    const festK = S.fest ? 0.5 + night * 0.8 : 0;
    if (festK) for (const l of town.fest) lm.add(l[0], l[1], l[2], l[3] * festK, l[4] * festK, l[5] * festK, 0);
    for (const l of town.night) lm.add(l[0], l[1], l[2], l[3] * night, l[4] * night, l[5] * night, 0);
    const lampN = Math.max(night, over * 0.6);
    train.lamps(lm, lampN), boats.lamps(lm, lampN), cars.lamps(lm, lampN);
    lanterns.lamps(lm, night);
    lm.render();
    const flies = cur.flies * (1 - Math.min(1, wx.rain + wx.low * 1.4));
    const smoke = clamp(Math.max(1 - Math.abs(hour - 6.8) / 2.2, 1 - Math.abs(hour - 18.2) / 1.8, 0.25), 0, 1) * (1 - Math.min(1, wx.rain * 1.4));
    Object.assign(st, {
      snow: Math.min(1, wx.snow), flake: 1.05, rain: Math.min(1, wx.rain), cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, px: cam.h / view.h,
      flies, swarm: 0.4, ice: wx.icy, drip: 0, pollen: cur.shaft * (1 - over) * (1 - night) * 0.6,
      wings: clamp((hour - 6.2) * 1.5, 0, 1) * clamp((18.3 - hour) * 1.5, 0, 1) * (1 - Math.min(1, wx.rain * 1.5 + wx.low * 1.6)),
      mist: S.mist * (0.4 + Math.max(0, 1 - Math.abs(hour - 6.5) / 2.5) * 1.2 + wx.rain * 0.5), smoke, cloudSea: wx.cs, eye: camera.position, at: cam.target,
    });
    st.tint.copy(cur.tint).multiplyScalar((1 - over * 0.1) * (1 - night * 0.12));
    fx.update(dt, st);
    river.simulate(dt, Math.min(1.2, wx.rain));
    nature.drifts.visible = wx.low > 0.2;
    if (nature.stoneMat.userData.sh) nature.stoneMat.userData.sh.uniforms.uSea.value = G.uSea.value;

    // ---- sound follows the camera
    if (audio.on) {
      const p = camera.position, dd = Math.min(rig.dist, cam.h * 0.55), t = cam.target, k = dd / rig.dist, m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      const rv = nearestWater(ear.x, ear.z);
      const tr2 = train.cars[0];
      const engines = [...cars.list.filter((c) => c.v > 0.5 && c.type !== 'oxcart'), ...boats.list.filter((b) => b.role !== 'fish')];
      audio.update(dt, {
        hour, night, rain: Math.min(1, wx.rain), wind: wx.wind, snow: Math.min(1, wx.snow), ear, flow: S.flow, ice: wx.icy,
        river: { d: Math.hypot(rv[0] - ear.x, rv[1] - ear.z, ear.y - G.uSea.value), pan: 0, rapid: rv[2] }, falls,
        market: [market.x, 2, market.z], pagoda: [pagoda.x, (pagoda.y ?? 4) + 6, pagoda.z], manau: [MANAU.x, 4, MANAU.z],
        dance: S.dance && D.n > 0, beat: D.beat, fest: S.fest, train: { x: tr2.x, y: tr2.y, z: tr2.z, v: train.v, on: train.state !== 'away' }, engines,
      });
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const dl = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / dl > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }
    look.ao = 0.95 - Math.min(0.4, wx.fog * 0.15);
    look.bloom = (cur.bloom + Math.min(1, wx.snow) * 0.03 + (S.fest ? night * 0.08 : 0)) * (eye < 1 ? 0.75 : 1);
    look.exposure = cur.exp * (1 + over * 0.08 - wx.storm * 0.22);
    look.cold = Math.min(1, wx.low * 0.75 + wx.zone.x * 0.15 + wx.rain * 0.25);
    look.time = time;
    look.focus = rig.dist;
    look.dof = rig.mode === 'film' ? 2.6 : inside ? 1 : 2.2;
  }
  /** the nearest point of water, and how rough it runs there */
  const wetPts = [];
  for (const k in RIVERS) for (const p of RIVERS[k]) wetPts.push([p.x, p.z, k === 'nmai' ? 1 : k === 'mali' ? 0.35 : 0.25]);
  function nearestWater(x, z) {
    let b = wetPts[0], bd = 1e9;
    for (const q of wetPts) {
      const d = (q[0] - x) ** 2 + (q[1] - z) ** 2;
      if (d < bd) (bd = d), (b = q);
    }
    return b;
  }

  // ---------------------------------------------------------------- interface
  const toastEl = $('#toast');
  let toastT = 0;
  function toast(t) {
    if (tour === 'cinema') return;
    toastEl.textContent = tr(t);
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }
  const press = (b, on) => {
    if (!b) return;
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', !!on);
  };
  const acts = (k) => $$(`[data-act="${k}"]`);
  const VIEWS = ['conf', 'pebbles', 'manau', 'village', 'town', 'jademkt', 'station', 'peak', 'lookout', 'falls', 'rope', 'bird', 'side', 'stroll'];
  const SLIDERS = { wind: 'wind', wind2: 'wind', flakes: 'flakes', depth: 'depth', clear: 'clear', flow: 'flow', ripple: 'ripple', mist: 'mist', level: 'level', level2: 'level' };
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.4));
    const stormy = S.wx === 'rain' || S.wx === 'storm';
    $$('[data-wx]').forEach((b) => {
      const k = b.dataset.wx;
      press(b, k === 'bow' ? S.bow : k === 'gust' ? S.gust : k === 'cloudsea' ? S.cloudSea : k === 'snow' ? S.snow > 0 : b.closest('.tools') && k === 'rain' ? stormy : S.wx === k);
    });
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-zone]').forEach((b) => press(b, S.zones[b.dataset.zone]));
    $$('[data-season]').forEach((b) => press(b, b.dataset.season === S.season && !S.levelHeld));
    $$('[data-rcol]').forEach((b) => press(b, b.dataset.rcol === S.rcol));
    $$('[data-troupe]').forEach((b) => press(b, +b.dataset.troupe === S.troupe));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    const A = {
      rotate: rig.auto, mute: !audio.on, full: !!document.fullscreenElement, cinema: tour === 'cinema',
      dance: S.dance, fest: S.fest, nightfest: S.fest && S.hour > 18.5, lead: tour === 'lead', above: tour === 'above',
      follow: tour === 'train', cab: tour === 'cab', stream: lanterns.stream > 0,
    };
    for (const k of VIEWS) A[k] = tour === k;
    for (const a of ['elephant', 'buffalo', 'deer', 'boar', 'peacock', 'monkey', 'squirrel', 'hornbill']) A['f-' + a] = tour === 'animal' && followed?.k === a;
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0 || wx.cover > 0.05);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.wx !== 'sun' || S.gust || S.bow);
    press($('[data-pop="season"]'), S.season !== 'auto' || S.levelHeld);
    press($('[data-pop="manau"]'), S.fest || tour === 'lead' || tour === 'above');
    press($('[data-pop="lantern"]'), lanterns.list.length > 0);
    press($('[data-pop="train"]'), ['train', 'cab', 'station'].includes(tour));
    press($('[data-pop="animals"]'), tour === 'animal');
    press($('[data-pop="view"]'), VIEWS.includes(tour));
    $$('[data-pop]').forEach((b) => {
      b.classList.toggle('open', b.dataset.pop === pop);
      b.setAttribute('aria-expanded', b.dataset.pop === pop);
    });
    $('#play').classList.toggle('paused', S.paused);
    const vals = [...Object.entries(SLIDERS).map(([id, k]) => [id, S[k]]), ['volume', audio.vol], ...MIX.map((k) => [`mix-${k}`, audio.mix[k]])];
    for (const [id, v] of vals) {
      const i = $('#' + id);
      if (!i) continue;
      i.value = Math.round(v * 100);
      i.parentElement.querySelector('output').textContent = i.value;
    }
    const ci = $('#count');
    ci.value = S.count;
    ci.parentElement.querySelector('output').textContent = tr([String(S.count), String(S.count), myNum(S.count)]);
    const n = coll.jade.length, ns = Object.values(coll.stones).reduce((a, b) => a + b, 0);
    $('#jcount').textContent = tr([`翡翠收藏 ${n} 件 · 图鉴 ${coll.found.size}/11`, `${n} jade pieces kept · ${coll.found.size} of 11 kinds found`, `ကျောက်စိမ်း ${myNum(n)} ခု · အမျိုးအစား ${myNum(coll.found.size)}/၁၁`]);
    $('#scount').textContent = tr([`已收集 ${ns} 块卵石`, `${ns} pebbles collected`, `ကျောက်စရစ် ${myNum(ns)} လုံး စုဆောင်းပြီး`]);
  }
  let pop = null;
  function openPop(k) {
    pop = k;
    $$('.pop').forEach((p) => (p.hidden = p.id !== `pop-${k}`));
    document.body.classList.toggle('pop-open', !!k);
    if (!k) return;
    if (view.w <= 640) hideInfo();
    const p = $(`#pop-${k}`), src = $(`[data-pop="${k}"]`), r = src.getBoundingClientRect(), d = $('#dock').getBoundingClientRect();
    const w = p.offsetWidth / 2 + 10;
    p.style.left = `${clamp(r.left + r.width / 2, w, view.w - w) - p.offsetWidth / 2}px`;
    p.style.bottom = `${view.h - d.top + 6}px`;
    p.style.maxHeight = `${d.top - 16}px`;
  }

  // ---- time
  const speedOf = (v) => (v <= 0 ? 0 : 0.1 * Math.pow(900, v / 100));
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
  let shown = '';
  function showClock() {
    const m = Math.floor(S.hour * 60 + 0.02) % 1440;
    const t = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (t === shown) return;
    shown = t;
    $('#now').textContent = t;
    if (!$('#hour').matches(':active')) $('#hour').value = S.hour;
    $('#hour').setAttribute('aria-valuetext', t);
    if (!S.jump) $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - S.hour) < 0.4));
  }
  const daylight = () => S.hour > 5.6 && S.hour < 18.3;
  const WX_SAY = {
    sun: ['天空放晴，雪峰清晰可见', 'The sky clears and the snow peaks stand out', 'ကောင်းကင် ကြည်လင်၍ နှင်းတောင်ထိပ်များ ထင်ရှားလာသည်'],
    cloud: ['云层堆起，山间暗了下来', 'Clouds pile up and the hills darken', 'တိမ်များ ထူလာ၍ တောင်များ မှောင်လာသည်'],
    fog: ['山雾从江面漫上山坡', 'Mist climbs from the rivers up the hills', 'မြစ်ပြင်မှ မြူများ တောင်စောင်းပေါ် တက်လာသည်'],
    rain: ['小雨落在江面和稻田上', 'A light rain on the rivers and the paddy', 'မြစ်ပြင်နှင့် စပါးခင်းပေါ် မိုးဖွဲဖွဲ ရွာသည်'],
    storm: ['雷雨来了，江水涨起，变成茶色', 'Thunder and rain: the rivers rise and turn the colour of tea', 'မိုးကြိုးမိုးသက်၊ မြစ်ရေ တက်၍ လက်ဖက်ရည်ရောင် ပြောင်းသည်'],
  };
  function calmSky() {
    Object.assign(S, { snow: 0, wx: 'sun', bow: false, gust: false });
    bowT = 0;
  }
  const festCount = () => ({ low: 100, mid: 150, high: 200, ultra: 300 })[quality];
  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
    },
    snow(n) {
      S.snow = n;
      if (n && S.wx !== 'sun' && S.wx !== 'cloud' && S.wx !== 'fog') S.wx = 'cloud';
      if (n) (S.bow = false), (bowT = 0);
      toast([
        ['雪停了：低处的雪慢慢融化，雪山依旧洁白', 'The snow stops: it melts in the valleys, the peaks stay white', 'နှင်းရပ်ပြီ၊ ချိုင့်ဝှမ်းတွင် အရည်ပျော်၍ တောင်ထိပ်များ ဖြူနေဆဲ'],
        ['小雪飘落在克钦山区', 'Light snow over the Kachin hills', 'ကချင်တောင်တန်းပေါ် နှင်းဖွဲဖွဲ ကျသည်'],
        ['中雪纷飞，松林和长屋渐渐变白', 'Snow falling: the pines and the longhouses turn white', 'နှင်းကျ၍ ထင်းရှူးတောနှင့် အိမ်ရှည်များ ဖြူလာသည်'],
        ['暴雪！瀑布结冰，江边结起薄冰', 'A blizzard: the falls freeze, thin ice along the banks', 'နှင်းမုန်တိုင်း၊ ရေတံခွန် ခဲ၍ မြစ်ကမ်းတွင် ရေခဲပါး ဖြစ်သည်'],
      ][n]);
    },
    zone(k) {
      S.zones[k] = !S.zones[k];
      if (S.zones[k] && !S.snow) set.snow(2);
    },
    wx(k) {
      if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) {
          if (S.wx === 'rain' || S.wx === 'storm') S.wx = 'sun';
          toast(daylight() ? ['彩虹挂在两江交汇处', 'A rainbow over the confluence', 'မြစ်ဆုံပေါ်တွင် သက်တံ'] : ['夜里的月虹，颜色很淡', 'A pale moonbow', 'လရောင်သက်တံ']);
        }
        return;
      }
      if (k === 'gust') {
        S.gust = !S.gust;
        if (S.gust) toast(['山风从雪山吹下，松林摇动，江面起浪', 'Wind off the snow range: the pines sway, the rivers ruffle', 'နှင်းတောင်မှ လေတိုက်၍ ထင်းရှူးပင်များ လှုပ်ရှားသည်']);
        return;
      }
      if (k === 'cloudsea') {
        S.cloudSea = !S.cloudSea;
        if (S.cloudSea) toast(['云海涌进山谷，雪峰浮在云上', 'A sea of cloud fills the valleys; the peaks float above it', 'တိမ်ပင်လယ် ချိုင့်ဝှမ်းထဲ ဖြည့်၍ တောင်ထိပ်များ တိမ်ပေါ်တွင် ပေါ်နေသည်']);
        return;
      }
      if (k === 'snow') return set.snow(S.snow ? 0 : 2);
      const was = S.wx, wasWet = was === 'rain' || was === 'storm';
      if (k === 'rain' && wasWet) k = 'sun';
      if (k === was && k !== 'sun') k = 'sun';
      if (wasWet && k === 'sun' && daylight()) (bowT = 45), toast(['雨停了，彩虹出现在交汇处上空', 'The rain has passed: a rainbow over the confluence', 'မိုးစဲပြီ၊ မြစ်ဆုံပေါ်တွင် သက်တံ ပေါ်လာသည်']);
      else toast(WX_SAY[k]);
      S.wx = k;
      if (k !== 'sun' && k !== 'cloud' && k !== 'fog') (S.snow = 0), (S.bow = false), (bowT = 0);
      if (k === 'sun') S.snow = 0;
    },
    season(k) {
      S.season = k;
      S.levelHeld = false;
      toast({
        dry: ['旱季：江水退去，露出大片卵石滩，河水清澈', 'Dry season: the water falls, the shingle shows, the rivers run clear', 'နွေရာသီ၊ ရေကျ၍ ကျောက်စရစ်သောင်များ ပေါ်လာသည်'],
        wet: ['雨季：江水上涨，变成茶色，水流更急', 'Rainy season: the rivers rise, brown as tea and faster', 'မိုးရာသီ၊ မြစ်ရေတက်၍ လက်ဖက်ရည်ရောင် ဖြစ်ကာ ပိုစီးသည်'],
        auto: ['水位随天气自然变化', 'The water follows the weather', 'ရေအမြင့်သည် ရာသီဥတုအလိုက် ပြောင်းသည်'],
      }[k]);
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
      // the festival grows with the quality, up to three hundred dancers at Ultra
      if (S.fest) crowd.setCount((S.count = festCount()));
      renderer.shadowMap.needsUpdate = true;
      try {
        localStorage.setItem('myitkyina-quality', q);
      } catch (e) { /* private mode */ }
    },
  };

  // ---------------------------------------------------------------- tours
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
    $('#pad').hidden = k !== 'stroll';
    document.body.classList.toggle('film', k === 'cinema');
    sync();
  }
  function endTour(back = true) {
    tour = null;
    followed = null;
    leave.hidden = true;
    $('#pad').hidden = true;
    stick.x = stick.y = 0;
    keys.clear();
    document.body.classList.remove('film');
    if (back) rig.orbit({ target: rig.home.target.clone(), az: rig.home.az, el: rig.home.el, h: rig.home.h }, 2.6), (rig.goalH = rig.home.h);
    sync();
  }
  leave.addEventListener('click', () => endTour());
  const tall = () => (view.w < view.h ? 1.5 : 1);
  const visit = (k, label, at, h, el, az, dur = 2.6, fov) => {
    enter(k, label);
    rig.orbit({ target: new V3(...at), h: h * tall(), el: el * deg, az: az * deg, fov }, dur);
  };
  const hint = (zh, en, my) => (view.w < 900 ? [zh[0], en[0], my[0]] : [zh[1], en[1], my[1]]);
  function chase(k, label, subject, o) {
    enter(k, label);
    const pos = new V3();
    rig.follow(() => {
      const s = subject();
      return { pos: pos.set(s.x, s.y + (o.lift ?? 1), s.z), yaw: s.yaw };
    }, { h: o.h * tall(), el: o.el * deg, az: o.az ?? 0.4, fov: o.fov ?? 42, chase: o.chase ?? true }, 2.6);
  }
  const animalPose = (a) => () => ({ x: a.p.x, y: a.p.y, z: a.p.z, yaw: a.yaw });
  const actorPose = (a) => () => ({ x: a.x, y: a.y ?? groundY(a.x, a.z), z: a.z, yaw: a.yaw });
  const boatPose = (b) => () => ({ x: b.x, y: b.g.position.y, z: b.z, yaw: b.yaw });
  const ty = (x, z) => terrainY(x, z);
  const st0 = PLAN.station, look0 = town.lookTop;
  const tours = {
    conf: () => visit('conf', ['离开交汇处', 'Leave the confluence', 'မြစ်ဆုံမှ ထွက်ရန်'], [CONFLUENCE.x, G.uSea.value, CONFLUENCE.z], 120, 86, 45, 2.8, 30),
    pebbles: () => visit('pebbles', ['离开卵石滩', 'Leave the shingle', 'ကျောက်စရစ်သောင်မှ ထွက်ရန်'], [PEBBLES.x, ty(PEBBLES.x, PEBBLES.z), PEBBLES.z], 24, 34, 20, 2.6, 40),
    manau: () => visit('manau', ['离开目瑙广场', 'Leave the Manau ground', 'မနောကွင်းမှ ထွက်ရန်'], [MANAU.x, 6, MANAU.z], 60, 34, 30, 2.6, 36),
    village: () => visit('village', ['离开克钦村寨', 'Leave the village', 'ကချင်ရွာမှ ထွက်ရန်'], [VILLAGE.x, 7, VILLAGE.z], 70, 34, 30, 2.6, 36),
    town: () => visit('town', ['离开密支那城', 'Leave the town', 'မြို့မှ ထွက်ရန်'], [TOWN.x, 4, TOWN.z], 90, 34, 40, 2.6, 34),
    jademkt: () => visit('jademkt', ['离开翡翠市场', 'Leave the jade market', 'ကျောက်စိမ်းဈေးမှ ထွက်ရန်'], [JADE_AT.x, 7, JADE_AT.z], 46, 32, 30, 2.6, 38),
    station: () => visit('station', ['离开火车站', 'Leave the station', 'ဘူတာမှ ထွက်ရန်'], [st0.x, st0.y + 2, st0.z], 40, 26, 300, 2.6, 40),
    peak: () => visit('peak', ['离开雪山', 'Leave the snow peak', 'နှင်းတောင်မှ ထွက်ရန်'], [PEAK.x, 80, PEAK.z], 90, 22, 60, 3, 36),
    falls: () => visit('falls', ['离开瀑布', 'Leave the waterfall', 'ရေတံခွန်မှ ထွက်ရန်'], [FALLS[1].x, ty(FALLS[1].x, FALLS[1].z) - 4, FALLS[1].z], 34, 20, 40, 2.8, 40),
    bird: () => visit('bird', ['离开鸟瞰', 'Leave the bird view', 'အပေါ်စီးမြင်ကွင်းမှ ထွက်ရန်'], [0, -6, 0], (rig.home.h * 1.04) / tall(), 70, 0, 2.8),
    side: () => visit('side', ['离开剖面', 'Leave the cross-section', 'ဖြတ်ပိုင်းမှ ထွက်ရန်'], [0, -12, 0], rig.home.h * 0.62, 3.5, 12, 3, 30),
    lookout() {
      enter('lookout', ['走下观景台 · 拖动环顾', 'Climb down · drag to look round', 'ရှုခင်းစင်မှ ဆင်းရန်']);
      const yaw = Math.atan2(CONFLUENCE.x - look0.x, CONFLUENCE.z - look0.z);
      rig.first('lookout', { x: look0.x, y: look0.y + 1.2, z: look0.z, yaw, pitch: -0.18 }, null, 3.2);
    },
    rope() {
      enter('rope', ['离开吊桥 · 拖动环顾', 'Leave the rope bridge · drag to look round', 'ကြိုးတံတားမှ ထွက်ရန်']);
      const rp = PLAN.rope.path, p = rp[Math.floor(rp.length / 2)], a = rp[0];
      // stand in the middle of the deck and look along it to the far bank
      const yaw = Math.atan2(a[0] - p[0], a[2] - p[2]);
      rig.first('lookout', { x: p[0], y: p[1] + 1.5, z: p[2], yaw, pitch: -0.12 }, null, 3.2);
    },
    stroll() {
      enter('stroll', hint(['退出漫步 · 拖动转头，摇杆行走', '退出漫步 · WASD 行走，Shift 快走，拖动转头'], ['Stop walking · drag to look, stick to move', 'Stop walking · WASD to move, Shift to hurry, drag to look'], ['ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ', 'ထွက်ရန် · WASD ဖြင့် လျှောက်ပါ']));
      keys.clear();
      const s = PLAN.spots.square;
      rig.first('walk', { x: s[0], z: s[1], y: 0, yaw: Math.PI * 1.25, pitch: 0.02 }, null, 3.6);
    },
    above() {
      visit('above', ['离开俯视', 'Leave the view from above', 'အပေါ်စီးမှ ထွက်ရန်'], [MANAU.x, 4, MANAU.z], 46, 88, 45, 2.6, 34);
    },
    lead() {
      const a = crowd.leaders.find((l) => l.slot >= 0) || crowd.leaders[0];
      chase('lead', ['停止跟随领舞', 'Stop following the leader', 'ခေါင်းဆောင်ကချေသည် နောက်လိုက်ခြင်း ရပ်ရန်'], actorPose(a), { h: 9, el: 18, lift: 0.6, fov: 46 });
      showCardK('leader');
    },
    dancer(a) {
      chase('dancer', ['停止跟随舞者', 'Stop following the dancer', 'ကချေသည် နောက်လိုက်ခြင်း ရပ်ရန်'], actorPose(a), { h: 7, el: 16, lift: 0.5, fov: 46 });
      showCardK(a.lead >= 0 ? 'leader' : 'dancer');
    },
    train() {
      train.call();
      chase('train', ['停止跟随火车', 'Stop following the train', 'ရထား နောက်လိုက်ခြင်း ရပ်ရန်'], () => train.pose(), { h: 46, el: 34, lift: 1.5, fov: 44 });
      toast(train.state === 'away' ? ['火车从隧道里开出来了', 'The train comes out of the tunnel', 'ရထား ဥမင်ထဲမှ ထွက်လာပြီ'] : ['跟着火车', 'Following the train', 'ရထား နောက်လိုက်နေသည်']);
    },
    cab() {
      train.call();
      chase('cab', ['离开车头', 'Leave the engine', 'စက်ခေါင်းမှ ထွက်ရန်'], () => train.pose(), { h: 3, el: 9, lift: 5.2, fov: 62 });
    },
    boat(b) {
      chase('boat', ['离开这条船', 'Leave this boat', 'ဤလှေမှ ထွက်ရန်'], boatPose(b), { h: 16 + b.T.L * 1.5, el: 16, lift: 1.5, fov: 44 });
      followed = b;
    },
    animal(a) {
      chase('animal', ['停止跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်'], animalPose(a), { h: 9 + (a.kind.size || 1) * 6, el: 30, lift: 0.4, fov: 46 });
      followed = a;
      showCardK(a.k, a);
    },
    hornbill() {
      const a = crowd.actors.find((q) => q.mode === 'fly');
      chase('animal', ['停止跟随犀鸟', 'Stop following the hornbill', 'အောင်လောင်းငှက် နောက်လိုက်ခြင်း ရပ်ရန်'], () => ({ x: a.x, y: a.ly ?? 40, z: a.z, yaw: a.yaw }), { h: 22, el: 12, lift: 0, fov: 46 });
      followed = { k: 'hornbill' };
      showCardK('hornbill');
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      calmSky();
      S.cloudSea = true;
      S.dance = true;
      set.hour(6.1, 2.4);
      train.reset(1e9);
      // the light of each act
      const H = [[0, 6.1], [CUES.falls, 7.2], [CUES.conf, 9.5], [CUES.manau, 13], [CUES.village, 15.4], [CUES.jade, 16.4], [CUES.train, 17.6], [CUES.night, 19.6], [FILM_LEN, 21]];
      const done = {};
      const once = (k, f) => done[k] || ((done[k] = true), f());
      rig.film((t) => {
        if (!S.jump && t > 0) {
          let i = 0;
          while (i < H.length - 2 && H[i + 1][0] < t) i++;
          const [a, b] = [H[i], H[i + 1]];
          S.hour = a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
        }
        if (t > CUES.manau - 3) once('fest', () => ((S.fest = true), crowd.setCount((S.count = festCount()))));
        if (t > CUES.train - 0.5) once('train', () => train.runFrom(-82));
        if (t > CUES.night - 3) once('lanterns', () => lanterns.go('hundred'));
        return filmPose(t);
      }, () => endTour());
    },
  };

  // ---------------------------------------------------------------- jade, pebbles, lanterns
  const jadeEl = $('#jade');
  let wake = () => {};
  const viewer = new JadeViewer(jadeEl, { coll, audio, onChange: () => (fillLists(jadeEl, coll, viewer), sync(), jbtns()) });
  function jbtns() {
    const s = viewer.stage;
    press(jadeEl.querySelector('[data-j="torch"]'), viewer.torchOn);
    press(jadeEl.querySelector('[data-j="spin"]'), viewer.ctl?.autoRotate);
    jadeEl.querySelector('[data-j="cut"]').disabled = s !== 'rough';
    jadeEl.querySelector('[data-j="keep"]').disabled = !viewer.kind;
  }
  function openJade(tab = 'list', fresh = false) {
    hideInfo();
    openPop(null);
    jadeEl.hidden = false;
    viewer.show(true);
    if (fresh) viewer.rough();
    jtab(tab);
    fillLists(jadeEl, coll, viewer);
    jbtns();
  }
  function closeJade() {
    viewer.show(false);
    jadeEl.hidden = true;
  }
  function jtab(k) {
    for (const b of jadeEl.querySelectorAll('[data-jtab]')) press(b, b.dataset.jtab === k);
    for (const p of jadeEl.querySelectorAll('.jpane')) p.hidden = p.dataset.pane !== k;
  }
  jadeEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.jtab) return jtab(b.dataset.jtab);
    const k = b.dataset.j;
    if (!k) return;
    wake();
    if (k === 'close') closeJade();
    else if (k === 'new') viewer.rough();
    else if (k === 'spin') viewer.ctl.autoRotate = !viewer.ctl.autoRotate;
    else if (k === 'torch') viewer.setTorch(!viewer.torchOn);
    else if (k === 'cut') viewer.cut();
    else if (k === 'polish') viewer.polish();
    else if (k === 'keep') {
      viewer.keep();
      toast(['已放进翡翠收藏', 'Kept in the jade collection', 'ကျောက်စိမ်းစုဆောင်းမှုထဲ ထည့်ပြီးပါပြီ']);
    }
    jbtns();
    sync();
  });
  $('#jlight').addEventListener('input', (e) => viewer.setLight(e.target.value / 100));
  /** a stone from the shingle: the common ones into the nature collection, a green one into the jade */
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  function takeStone(s) {
    if (s.taken) return;
    s.taken = true;
    nature.stoneMesh.setMatrixAt(s.i, hidden);
    nature.stoneMesh.instanceMatrix.needsUpdate = true;
    if (s.kind === 'green') {
      const k = JADE[[2, 3, 4, 10][Math.floor(Math.random() * 4)]];
      coll.add({ k: k.id, s: 'grey', f: 'bead', seed: Math.floor(Math.random() * 99999) });
      if (audio.on) audio.chime(1.2);
      toast([`一块绿色的河石！原来是${k.name[0]}，已放进翡翠收藏`, `A green river stone: it is ${k.name[1].toLowerCase()}! Kept in the jade collection`, `ကျောက်စိမ်းခဲ တွေ့ပြီ: ${k.name[2]}`]);
    } else {
      coll.stone(s.kind);
      if (audio.on) audio.click();
      const n = PEBBLE_NAMES[s.kind];
      toast([`捡起一块${n[0]}，放进自然收藏`, `Picked up a ${n[1].toLowerCase()} for the nature collection`, `${n[2]} တစ်လုံး ကောက်ယူပြီး`]);
    }
    sync();
  }
  function nearStone(x, z, R) {
    let best = null, bd = R;
    for (const s of nature.stones) if (!s.taken) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) (bd = d), (best = s);
    }
    return best;
  }
  const wishEl = $('#wish'), wishTag = $('#wishTag');
  let toldNight = false;
  function lantern(mode) {
    wake();
    if (mode === 'clear') return lanterns.clear(), toast(['河灯都漂走了', 'The lanterns have drifted away', 'မီးပုံးများ မျောပါသွားပြီ']);
    if (daylight() && !toldNight) (toldNight = true), set.hour(19.6, 4);
    const w = wishEl.value.trim().slice(0, 40);
    lanterns.go(mode, w);
    try {
      if (w) localStorage.setItem('myitkyina-wish', w);
    } catch (e) { /* private mode */ }
    toast({
      one: w ? ['河灯载着你的愿望，漂向两江交汇处', 'Your lantern carries your wish down to the confluence', 'သင့်ဆုတောင်းကို မီးပုံးက မြစ်ဆုံသို့ သယ်ဆောင်သွားသည်'] : ['一盏河灯放进了江里', 'A lantern is set on the river', 'မီးပုံးတစ်လုံး မြစ်ထဲ ချလိုက်သည်'],
      stream: lanterns.stream > 0 ? ['河灯一盏接一盏放下', 'Lanterns go out one after another', 'မီးပုံးများ တစ်လုံးပြီးတစ်လုံး'] : ['停止连续放灯', 'No more lanterns for now', 'မီးပုံး ရပ်ပြီ'],
      hundred: ['一百盏河灯漂满江面', 'A hundred lanterns fill the rivers', 'မီးပုံး တစ်ရာ မြစ်ပြင်ကို ဖုံးလွှမ်းသည်'],
    }[mode]);
    if (mode !== 'one') return;
    const l = lanterns.last;
    chase('lantern', ['停止跟随河灯', 'Stop following the lantern', 'မီးပုံး နောက်လိုက်ခြင်း ရပ်ရန်'], () => ({ x: l.x, y: G.uSea.value, z: l.z, yaw: Math.atan2(l.vx, l.vz) }), { h: 26, el: 26, lift: 0, fov: 42, chase: false });
  }
  try {
    wishEl.value = localStorage.getItem('myitkyina-wish') || '';
  } catch (e) { /* private mode */ }

  // ---------------------------------------------------------------- export
  const wait = () => new Promise((r) => setTimeout(r, 60));
  async function shoot(w) {
    if (quiet) return;
    quiet = true;
    try {
      const a = view.w / view.h, W2 = a >= 1 ? w : Math.round(w * a), H2 = a >= 1 ? Math.round(w / a) : w;
      toast([`正在渲染 ${W2}×${H2} 高清截图…`, `Rendering a ${W2}×${H2} image…`, `${W2}×${H2} ဓာတ်ပုံကို ပြင်ဆင်နေသည်…`]);
      await wait();
      const blob = await pipe.capture(look, W2, H2);
      if (!blob) throw new Error('empty image');
      download(blob, `mini-myitkyina-${shown.replace(':', '')}-${W2}x${H2}.png`);
      toast(['截图已保存到下载文件夹', 'Image saved to your downloads folder', 'ဓာတ်ပုံကို ဒေါင်းလုဒ်ဖိုင်တွဲတွင် သိမ်းပြီးပါပြီ']);
    } catch (e) {
      console.error(e);
      toast(['显存不足，无法渲染这个尺寸，请换小一号', 'Not enough graphics memory for this size. Try a smaller one.', 'ဂရပ်ဖစ်မှတ်ဉာဏ် မလုံလောက်ပါ']);
      pipe.build();
    }
    quiet = false;
  }
  const named = (...n) => scene.children.filter((o) => n.includes(o.name));
  const models = {
    manau: () => named('manau posts'),
    train: () => [...train.meshes, train.wheels],
    longhouse: () => named('long house', 'granary'),
    jade: () => named('jadehall', 'jade stall', 'jade workshop'),
    all: () => [scene],
  };
  async function glb(k) {
    if (quiet) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(k === 'all' ? ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] : ['正在导出模型…', 'Exporting the model…', 'မော်ဒယ်ကို ထုတ်ယူနေသည်…']);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'icicles', 'grass', 'river', 'river sides', 'waterfall', 'river lanterns'];
      const blob = await exportGLB(models[k](), { skip });
      download(blob, `mini-myitkyina${k === 'all' ? '' : '-' + k}.glb`);
      const mb = `${(blob.size / 1048576).toFixed(1)} MB`;
      toast([`GLB 已保存（${mb}）`, `GLB saved (${mb})`, `GLB သိမ်းပြီးပါပြီ (${mb})`]);
    } catch (e) {
      console.error(e);
      toast(['导出失败，请重试', 'Export failed. Please try again.', 'ထုတ်ယူ၍မရပါ']);
    }
    $$('[data-glb]').forEach((b) => (b.disabled = false));
    quiet = false;
  }

  let heard = false;
  wake = () => {
    heard = true;
    if (!audio.on) audio.start();
  };
  const follow = (k) => {
    const t = rig.cur.target;
    let best = null, bd = 1e9;
    for (const a of animals.list) if (a.k === k) {
      const d = Math.hypot(a.p.x - t.x, a.p.z - t.z);
      if (d < bd) (bd = d), (best = a);
    }
    if (best) tours.animal(best);
    else toast(['附近没有找到', 'None to be found', 'မတွေ့ပါ']);
  };
  const act = {
    cinema: () => (tour === 'cinema' ? endTour() : tours.cinema()),
    mute() {
      heard = true;
      toast(audio.toggle() ? ['环境音已开启', 'Ambient sound on', 'သဘာဝအသံ ဖွင့်ထားသည်'] : ['已静音', 'Muted', 'အသံပိတ်ထားသည်']);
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
    // the Manau
    dance() {
      S.dance = !S.dance;
      wake();
      toast(S.dance ? ['鼓声响起，舞队开始绕着示栋柱起舞', 'The drums sound and the dance begins round the posts', 'ဗုံသံ မြည်လာ၍ မနောတိုင်ပတ်လည် ကခုန်ကြသည်'] : ['舞队停下脚步', 'The dancers stop', 'ကချေသည်များ ရပ်နားသည်']);
    },
    troupe() {
      S.troupe = (S.troupe + 1) % TROUPES.length;
      crowd.setTroupe(S.troupe);
      toast(['换了一支舞队上场', 'Another troupe takes the ground', 'အခြားအဖွဲ့ ကွင်းထဲ ဝင်လာသည်']);
    },
    fest() {
      S.fest = !S.fest;
      S.dance = true;
      crowd.setCount((S.count = S.fest ? festCount() : 40));
      wake();
      toast(S.fest ? [`目瑙节到了！${S.count} 人跟着领舞绕成长龙`, `Manau festival! ${S.count} dancers wind behind the leaders`, `မနောပွဲတော်! ကချေသည် ${myNum(S.count)} ဦး`] : ['节日结束，舞队回到平日规模', 'The festival is over', 'ပွဲတော် ပြီးဆုံးပြီ']);
    },
    nightfest() {
      if (!S.fest) act.fest();
      S.dance = true;
      set.hour(20.2, 4);
      tours.above();
      toast(['夜间目瑙：灯笼点亮，鼓声更响', 'Manau by night: the lanterns are lit and the drums grow louder', 'ညမနော၊ မီးအိမ်များ လင်း၍ ဗုံသံ ပိုကျယ်လာသည်']);
    },
    lead: () => (tour === 'lead' ? endTour() : tours.lead()),
    above: () => (tour === 'above' ? endTour() : tours.above()),
    // the train
    calltrain() {
      const away = train.state === 'away';
      train.call();
      toast(away ? ['火车出发了，几秒后从隧道里开出来', 'The train is on its way out of the tunnel', 'ရထား ဥမင်ထဲမှ ထွက်လာတော့မည်'] : ['火车已经在路上了', 'The train is already running', 'ရထား လာနေပြီ']);
    },
    follow: () => (tour === 'train' ? endTour() : tours.train()),
    cab: () => (tour === 'cab' ? endTour() : tours.cab()),
    // jade and stones
    findstone: () => openJade('list', true),
    jadecoll: () => openJade('list'),
    jadecat: () => openJade('cat'),
    natcoll: () => openJade('nat'),
    // lanterns
    lone: () => lantern('one'),
    stream: () => lantern('stream'),
    hundred: () => lantern('hundred'),
    lclear: () => lantern('clear'),
  };
  for (const k of VIEWS) act[k] ||= () => (tour === k ? endTour() : tours[k]());
  for (const a of ['elephant', 'buffalo', 'deer', 'boar', 'peacock', 'monkey', 'squirrel']) act['f-' + a] = () => (tour === 'animal' && followed?.k === a ? endTour() : follow(a));
  act['f-hornbill'] = () => (tour === 'animal' && followed?.k === 'hornbill' ? endTour() : tours.hornbill());
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.closest('#jade')) return;
    const d = b.dataset;
    if (d.act) act[d.act]?.();
    else if (d.wx) set.wx(d.wx);
    else if (d.snow) set.snow(+d.snow);
    else if (d.zone) set.zone(d.zone);
    else if (d.season) set.season(d.season);
    else if (d.rcol) S.rcol = d.rcol;
    else if (d.troupe) (S.troupe = +d.troupe), crowd.setTroupe(S.troupe);
    else if (d.hour) set.hour(+d.hour);
    else if (d.tick) set.hour(+d.tick);
    else if (d.q) {
      const all = Object.keys(QUALITY);
      set.quality(d.q === quality && view.w <= 640 ? all[(all.indexOf(d.q) + 1) % all.length] : d.q);
    } else if (d.glb) void glb(d.glb);
    else if (d.pop) {
      openPop(pop === d.pop ? null : d.pop);
      if (d.pop === 'snow' && pop && !S.snow) set.snow(2);
      if ((d.pop === 'sound' || d.pop === 'manau') && pop) wake();
    } else return;
    sync();
  });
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
  for (const [id, k] of Object.entries(SLIDERS)) $('#' + id)?.addEventListener('input', (e) => {
    S[k] = e.target.value / 100;
    if (k === 'level') S.levelHeld = true;
    sync();
  });
  $('#count').addEventListener('input', (e) => {
    S.count = +e.target.value;
    crowd.setCount(S.count);
    sync();
  });
  $('#volume').addEventListener('input', (e) => {
    wake();
    audio.setVolume(e.target.value / 100);
    sync();
  });
  for (const k of MIX) $(`#mix-${k}`).addEventListener('input', (e) => {
    wake();
    audio.setMix(k, e.target.value / 100);
    sync();
  });
  wishEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') lantern('one'), sync();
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
  $('#hide').addEventListener('click', () => (bare(true), toast(['界面已隐藏，按 H 或点右上角恢复', 'Interface hidden: press H or the top-right corner to bring it back', 'H ကိုနှိပ်၍ ပြန်ဖော်ပါ'])));
  $('#show').addEventListener('click', () => bare(false));
  // ---- the stick for phones: walk in the town
  {
    const s = $('#stick'), knob = s.querySelector('i');
    let id = null;
    const move = (e) => {
      const r = s.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y);
      if (l > 1) (x /= l), (y /= l);
      stick.x = x, stick.y = y;
      knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
      for (const [k, on] of [['w', y < -0.3], ['s', y > 0.3], ['a', x < -0.3], ['d', x > 0.3]]) on ? keys.add(k) : keys.delete(k);
    };
    s.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      s.setPointerCapture(id);
      move(e);
      e.preventDefault();
    });
    s.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    for (const ev of ['pointerup', 'pointercancel']) s.addEventListener(ev, () => {
      id = null;
      stick.x = stick.y = 0;
      knob.style.transform = '';
      for (const k of 'wasd') keys.delete(k);
    });
  }
  const MOVE = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '];
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (rig.mode === 'walk' && MOVE.includes(k)) {
      keys.add(k);
      return e.preventDefault();
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
    if (!jadeEl.hidden) {
      if (k === 'escape') closeJade();
      return;
    }
    if ('1234'.includes(k)) set.hour([6.8, 12, 17.6, 20.5][+k - 1]);
    else if (k === 'n') set.snow((S.snow + 1) % 4);
    else if (k === 'r') set.wx('rain');
    else if (k === 'f') set.wx('fog');
    else if (k === 'm') act.fest();
    else if (k === 'l') lantern('one');
    else if (k === 't') act.calltrain();
    else if (k === 'c') act.cinema();
    else if (k === 'h') bare(!document.body.classList.contains('bare'));
    else if (k === '0' || k === 'escape') pop ? openPop(null) : act.home();
    else return;
    sync();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  // ---------------------------------------------------------------- click to look closer
  const box3 = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1));
  const around = (x, z, r, y0, y1) => box3(x - r, y0, z - r, x + r, y1, z + r);
  const bigSpot = (k, card, h, act2) => PLAN.big.filter((b) => b.kind === k).map((b) => {
    const y = b.y ?? terrainY(b.x, b.z);
    return { k: card, b: around(b.x, b.z, Math.max(b.hw || 5, b.hd || 5), y - 1, y + 14), at: [b.x, y + 3, b.z], h, el: 26, act: act2 };
  });
  const rp = PLAN.rope.path, rm = rp[Math.floor(rp.length / 2)];
  const SPOTS = [
    { k: 'manau', b: around(MANAU.x, MANAU.z, 7, 0, 34), at: [MANAU.x, 6, MANAU.z], h: 60, el: 30, act: 'fest' },
    ...bigSpot('museum', 'museum', 40), ...bigSpot('stand', 'stand', 40), ...bigSpot('stage', 'stage', 40, 'dance'),
    ...bigSpot('church', 'church', 40), ...bigSpot('pagoda', 'pagoda', 40), ...bigSpot('clock', 'clock', 40),
    ...bigSpot('market', 'market', 36), ...bigSpot('tea', 'tea', 30), ...bigSpot('restaurant', 'tea', 30), ...bigSpot('jadehall', 'jadehall', 40, 'findstone'),
    ...PLAN.jade.map((j) => ({ k: 'jadestall', b: around(j.x, j.z, 2.6, j.y - 1, j.y + 5), at: [j.x, j.y + 1, j.z], h: 22, el: 28, act: 'findstone' })),
    ...PLAN.longs.map((l) => ({ k: 'longhouse', b: around(l.x, l.z, 6, l.y - 1, l.y + 10), at: [l.x, l.y + 2, l.z], h: 44, el: 28 })),
    ...PLAN.village.map((v) => ({ k: 'house', b: around(v.x, v.z, 3, v.y - 1, v.y + 8), at: [v.x, v.y + 2, v.z], h: 36, el: 28 })),
    { k: 'station', b: around(st0.x, st0.z, 7, st0.y - 1, st0.y + 9), at: [st0.x, st0.y + 2, st0.z], h: 40, el: 26, act: 'calltrain' },
    { k: 'lookout', b: around(look0.x, look0.z, 3, look0.y - 8, look0.y + 4), at: [look0.x, look0.y, look0.z], h: 40, el: 22, act: 'lookout' },
    { k: 'rope', b: box3(Math.min(rp[0][0], rp.at(-1)[0]) - 1, rm[1] - 3, Math.min(rp[0][2], rp.at(-1)[2]) - 2, Math.max(rp[0][0], rp.at(-1)[0]) + 1, rm[1] + 4, Math.max(rp[0][2], rp.at(-1)[2]) + 2), at: [rm[0], rm[1], rm[2]], h: 50, el: 24, act: 'rope' },
    ...falls.map((f) => ({ k: 'falls', b: around(f[0], f[2], 4, f[1] - 14, f[1] + 3), at: [f[0], f[1] - 4, f[2]], h: 34, el: 20, act: 'falls' })),
    { k: 'peak', b: around(PEAK.x, PEAK.z, 22, 60, 102), at: [PEAK.x, 80, PEAK.z], h: 90, el: 22, az: 60 },
    { k: 'bridge', b: box3(PLAN.bridge.a[0], PLAN.bridge.y - 4, Math.min(PLAN.bridge.a[1], PLAN.bridge.b[1]) - 3, PLAN.bridge.b[0], PLAN.bridge.y + 6, Math.max(PLAN.bridge.a[1], PLAN.bridge.b[1]) + 3), at: [(BRIDGE.x0 + BRIDGE.x1) / 2, PLAN.bridge.y, (BRIDGE.z0 + BRIDGE.z1) / 2], h: 60, el: 24 },
  ];
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    const c = CARDS[card.k];
    if (!c) return;
    info.querySelector('b').textContent = tr(c.name);
    info.querySelector('p').textContent = tr(c.tx);
    const b = $('#infoDo');
    const follow2 = card.animal && tour !== 'animal';
    const label = card.boat && tour !== 'boat' ? ['跟着这条船', 'Follow this boat', 'ဤလှေနောက်လိုက်ရန်'] : card.k === 'train' && tour !== 'train' ? ['跟随火车', 'Follow the train', 'ရထားနောက်လိုက်ရန်'] : follow2 ? ['跟随它', 'Follow it', 'နောက်လိုက်ရန်']
      : {
        fest: ['开始目瑙节', 'Start the Manau festival', 'မနောပွဲ စတင်ရန်'], dance: ['开始 / 暂停舞蹈', 'Start or pause the dance', 'က / ရပ်'], findstone: ['挑一块原石', 'Pick a rough stone', 'ကျောက်ကြမ်း ရွေးရန်'],
        calltrain: ['呼叫火车', 'Call the train', 'ရထား ခေါ်ရန်'], lookout: ['登上观景台', 'Climb the lookout', 'ရှုခင်းစင်ပေါ် တက်ရန်'], rope: ['走上吊桥', 'Walk onto the bridge', 'ကြိုးတံတားပေါ် လျှောက်ရန်'], falls: ['走近瀑布', 'Go closer', 'အနီးသို့ သွားရန်'],
      }[card.act];
    b.hidden = !label;
    if (label) b.textContent = tr(label);
  }
  $('#infoDo').addEventListener('click', () => {
    const c = card;
    if (c.boat) tours.boat(c.boat);
    else if (c.k === 'train') tours.train();
    else if (c.animal) tours.animal(c.animal);
    else if (c.act) act[c.act]();
    sync();
  });
  function hideInfo() {
    info.hidden = true;
  }
  function showCard(s) {
    if (tour) endTour(false);
    rig.auto = false;
    rig.orbit({ target: new V3(...s.at), h: s.h * tall(), el: (s.el ?? 25) * deg, fov: s.fov, ...(s.az === undefined ? {} : { az: s.az * deg }) }, 2.2);
    if (pop) openPop(null);
    card = s;
    fillCard();
    info.hidden = false;
  }
  function showCardK(k, animal = null, extra = {}) {
    if (!CARDS[k]) return;
    if (pop) openPop(null);
    card = { k, animal, ...extra };
    fillCard();
    info.hidden = false;
  }
  info.querySelector('.x').addEventListener('click', () => hideInfo());
  onLang(() => {
    if (leaveT) leave.textContent = tr(leaveT);
    fillCard();
    setSpeed(+$('#speed').value);
    if (!jadeEl.hidden) fillLists(jadeEl, coll, viewer);
    toastEl.classList.remove('show');
    sync();
  });
  const ray = new THREE.Raycaster(), hitP = new V3(), ndc = new THREE.Vector2(), pt = new V3();
  function pickAt(x, y, cheap = false) {
    ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    const o = ray.ray.origin, v = ray.ray.direction;
    let land = Infinity, ground = null;
    const t0 = Math.max(0, v.y < 0 ? (110 - o.y) / v.y : 0);
    for (let t = t0; t < t0 + 1200; t += 0.5) {
      const X = o.x + v.x * t, Yy = o.y + v.y * t, Z = o.z + v.z * t;
      if (Yy < -50) break;
      if (X < LO || X > HI || Z < LO || Z > HI) continue;
      const g = Math.max(terrainY(X, Z), groundY(X, Z));
      if (Yy < g) {
        land = t;
        ground = [X, g, Z];
        break;
      }
    }
    const seaY = G.uSea.value, ts = v.y !== 0 ? (seaY - o.y) / v.y : -1;
    const wp = ts > 0 ? [o.x + v.x * ts, seaY, o.z + v.z * ts] : null;
    const water = wp && ts < land && Math.abs(wp[0]) < HI && Math.abs(wp[2]) < HI ? wp : null;
    let best = null, bd = Math.min(land, water ? ts : Infinity) + 3;
    const ball = (px, py, pz, r, hit) => {
      const d = ray.ray.distanceToPoint(pt.set(px, py, pz)), along = pt.sub(o).dot(v) - r;
      if (d < r && along > 0 && along < bd) (bd = along), (best = hit);
    };
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const d = hitP.distanceTo(o);
      if (d < bd) (bd = d), (best = { spot: s });
    }
    const scale = Math.max(1, rig.dist / 90);
    for (const b of boats.list) ball(b.x, b.g.position.y + 1, b.z, b.T.L * 0.8, { boat: b });
    for (const c of train.cars) if (train.state !== 'away') ball(c.x, c.y + 2, c.z, 4.5, { train: true });
    if (!cheap) {
      for (const a of animals.list) if (!a.hide) ball(a.p.x, a.p.y + 0.6, a.p.z, Math.max(0.8, (a.kind.size || 1) * 1.3) * scale, { animal: a });
      const p = ground || water;
      if (p && Math.hypot(p[0] - MANAU.x, p[2] - MANAU.z) < 22 && rig.dist < 320) {
        const a = crowd.nearestDancer(p[0], p[2], 1.2 * scale);
        if (a) best = { dancer: a };
      }
    }
    if (!best && water) best = { water };
    else if (!best && ground) best = { ground };
    return best;
  }
  let hoverT = 0;
  rig.onHover = (x, y) => {
    if (rig.mode !== 'orbit' && rig.mode !== 'follow') return;
    const now = performance.now();
    if (now - hoverT < 90) return;
    hoverT = now;
    const h = pickAt(x, y, true);
    canvas.classList.toggle('hot', !!h && !h.ground && !h.water);
  };
  rig.onGrab = (drag) => {
    if (pop) openPop(null), sync();
    if (rig.auto && !info.hidden) rig.auto = false;
    if (drag && tour === 'cinema') endTour(false), rig.orbit({ target: rig.home.target.clone(), h: rig.home.h, el: Math.max(rig.cur.el, 0.4) }, 2);
  };
  rig.onDouble = () => act.home();
  rig.onClick = (x, y) => {
    if (rig.fly || ['cinema', 'stroll', 'lookout', 'rope'].includes(tour)) return;
    const h = pickAt(x, y);
    if (!h) return;
    wake();
    if (h.water) {
      const [X, , Z] = h.water;
      river.drop(X, Z, 2.2, 0.9);
      setTimeout(() => river.drop(X, Z, 1.4, 0.5), 260);
      animals.scare(X, Z, 10);
      if (audio.on) audio.plash(X, Z, 0.35);
      // the confluence: straight overhead
      if (Math.hypot(X - CONFLUENCE.x, Z - CONFLUENCE.z) < 22 && tour !== 'conf') tours.conf(), showCardK('conf');
    } else if (h.ground) {
      const [X, , Z] = h.ground;
      if (kindAt(X, Z) === K.SHINGLE) {
        const s = rig.dist < 200 ? nearStone(X, Z, 1.4) : null;
        if (s) takeStone(s);
        else if (tour !== 'pebbles') tours.pebbles(), showCardK('pebbles');
      }
    } else if (h.boat) {
      tours.boat(h.boat);
      showCardK(h.boat.role === 'ferry' ? 'ferry' : h.boat.role === 'fish' ? 'sampan' : 'boat', null, { boat: h.boat });
    } else if (h.train) {
      tours.train();
      showCardK('train');
    } else if (h.dancer) {
      tours.dancer(h.dancer);
    } else if (h.animal) {
      const a = h.animal;
      showCardK(a.k, a);
      if (a.k !== 'elephant') animals.scare(a.p.x, a.p.z, 3);
    } else if (h.spot) {
      if (card !== h.spot || info.hidden) showCard(h.spot);
    }
    sync();
  };
  window.addEventListener('resize', () => (resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('myitkyina-quality');
  } catch (e) { /* private mode */ }
  resize();
  set.quality(QUALITY[saved] ? saved : phone ? 'low' : 'high');
  setSpeed(+$('#speed').value);
  sync();

  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
  const tag = {};
  function tick(now) {
    const ms = now - last;
    last = now;
    if (quiet) return;
    const dt = clamp(ms / 1000, 0, 0.1);
    pipe.adapt(ms);
    rig.step(dt);
    renderer.info.reset();
    update(dt);
    showClock();
    if (frame++ % pipe.q.every === 0) renderer.shadowMap.needsUpdate = true;
    pipe.render(look);
    // the wish rides above its lantern
    const p = lanterns.label(camera, view.w, view.h, tag);
    wishTag.hidden = !p;
    if (p) {
      wishTag.textContent = lanterns.last.wish;
      wishTag.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -130%)`;
      wishTag.style.opacity = p.a;
    }
    fpsT += ms;
    fpsN++;
    if (fpsT > 600) {
      $('#fps').textContent = Math.round((1000 * fpsN) / fpsT);
      fpsT = fpsN = 0;
    }
  }
  // the opening: morning light on the snow, the train already out of the forest
  train.reset(0);
  for (let i = 0; i < 40; i++) update(0.05);
  for (let i = 0; i < 160; i++) train.update(0.1, { hour: 7, snow: 0 });
  S.hour = 6.8;
  rig.step(0);
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['密支那的清晨', 'Morning in Myitkyina', 'မြစ်ကြီးနား၏ နံနက်ခင်း']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1300);

  // small handle for debugging and automated checks
  window.diorama = { S, wx, set, act, sync, river, animals, crowd, train, boats, cars, lanterns, viewer, coll, fx, nature, town, tours, endTour, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, lm, pickAt, SPOTS, showCard, tour: () => tour, exportGLB, models, sun, G, PLAN, toast, openJade, takeStone };
}

boot().catch((err) => {
  console.error(err);
  window.bootError = String(err.stack || err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
