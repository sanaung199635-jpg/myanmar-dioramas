// Scene assembly, the clock and the weather, light, interaction, interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, bakeGround, bakeRoofs, terrainY, groundY, wetAt, bankAt, TOPY, WATER, LO, HI, MID, TM, BELL, BODHI, LODGE, CENSER, VIEW, STAIR, FALLS, LAKE, RIVER, BRIDGE, HOUSES, TEA, ZAYAT, PADDY, FAR } from './terrain.js';
import { buildTemple } from './temple.js';
import { buildNature } from './nature.js';
import { Water } from './water.js';
import { Lakelife } from './life.js';
import { LightMap } from './lightmap.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { newLook, lookAtHour, keyLight, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Rig, filmPose, FILM_LEN, CUES, poseFrom } from './camera.js';
import { Ambience, MIX } from './audio.js';
import { exportGLB, download } from './export.js';
import { CARDS } from './cards.js';
import { tr, nextLang, onLang } from './i18n.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const deg = Math.PI / 180;
const phone = matchMedia('(pointer: coarse)').matches;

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

  await step(6, ['堆起山峦，凿出三级瀑布…', 'Raising the hills, cutting the falls…', 'တောင်တန်းနှင့် ရေတံခွန်ကို ဖော်နေသည်…']);
  buildTerrain(scene);
  await step(30, ['在山顶建起曼苏寺…', 'Building Mansu Monastery on the summit…', 'တောင်ထိပ်တွင် မန်ဆူကျောင်းကို တည်နေသည်…']);
  const temple = buildTemple(scene);
  await step(48, ['种下松林与竹林，盖起掸族木屋…', 'Planting pine and bamboo, building the village…', 'ထင်းရှူးနှင့် ဝါးပင်များ စိုက်၍ ရွာကို တည်နေသည်…']);
  const nature = buildNature(scene, phone ? 0.6 : 1);
  bakeGround();
  bakeRoofs(renderer, scene, ['temple', 'monks lodge', 'bell pavilion', 'covered walk', 'view pavilion', 'temple gate', 'foot gate', 'teak house', 'tea house', 'rest pavilion']);
  await step(68, ['引来溪水，放入荷花与小鱼…', 'Letting in the stream, lotus and fish…', 'စမ်းရေ၊ ကြာပန်းနှင့် ငါးများကို ထည့်နေသည်…']);
  const water = new Water(renderer, scene);
  const life = new Lakelife(scene, water);
  await step(82, ['邀请僧侣、村民和林中的动物…', 'Inviting monks, villagers and animals…', 'ရဟန်းများ၊ ရွာသားများနှင့် တိရစ္ဆာန်များကို ဖိတ်ခေါ်နေသည်…']);
  const fx = new Fx(scene, { chimneys: nature.chimneys, incense: temple.smoke, trees: nature.trees, flowers: nature.flowers, eaves: [...temple.eaves, ...nature.eaves] });
  const crowd = new Crowd(scene, fx, nature.trees, temple.bell);
  const sky = buildSky(scene);
  scene.getObjectByName('sky').layers.set(1);
  const lm = new LightMap(renderer, [...temple.lights, ...nature.lights]);
  scene.environment = makeEnv(renderer);
  const lod = nature.lod;
  await step(94, ['等待晨雾升起…', 'Waiting for the morning mist…', 'နံနက်မြူကို စောင့်နေသည်…']);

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
  pipe.before = () => water.reflect(camera);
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
    // the whole slab and the tip of the stupa must fit above the dock on any screen shape
    const dockTop = $('#dock').getBoundingClientRect().top, dock = $('#dock').classList.contains('folded') ? 60 : clamp(h - dockTop + (h < 520 ? 4 : 20), 60, h * 0.46), top = Math.min(34, h * 0.05), free = h - dock - top;
    rig.home.h = Math.max((376 * h) / free, (w < h ? 478 : 470) * (h / w));
    rig.home.target.y = -10 - (rig.home.h * (dock - top)) / 2 / h / 0.8165;
    camera.aspect = w / h;
    if (atHome) {
      rig.cur.target.copy(rig.home.target);
      rig.cur.h = rig.goalH = rig.home.h;
    }
    pipe.resize(w, h);
    water.resize(pipe.W, pipe.H);
    sky.uRes.value.set(w, h);
    rig.apply();
  }

  // ---------------------------------------------------------------- state
  const S = {
    hour: 6.4, speed: 0, paused: false, jump: null,
    fog: 1, dens: 0.5, high: 0.5, drift: 0.3, // 0 clear, 1 light mist, 2 dense mist, 3 sea of cloud
    snow: 0, flakes: 0.6, depth: 0.6, wind: 0.3, size: 0.4, rate: 0.5,
    cloud: false, rain: false, storm: false, breeze: false, bow: false, fire: false,
  };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, mist: 0.5, hill: 0.8, sea: 0, cloud: 0, over: 0, wind: 0.6, bow: 0, cover: 0, storm: 0, night: 0, swarm: 0, drip: 0, icy: 0, hour: 6.4, thick: 0 };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false, boltIn = 4, ring = null, wasRing = 0;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new THREE.Vector3();
  const st = { tint: new THREE.Color() };
  const ls = {};
  const fogCol = new THREE.Color();
  const audio = new Ambience();
  const earFalls = FALLS.map((f) => [f.x, (f.y0 + f.y1) / 2, f.z + 2]);
  const glades = fx.flies.u.uHome.value, homes = glades.map((h) => h.clone());

  function update(dt) {
    time += dt;
    G.uTime.value = time;
    const before = S.hour;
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
    wx.hour = S.hour;
    const passed = (h) => before < h && S.hour >= h && S.hour - before < 3;
    if (passed(5.5) || passed(17.5)) toll(false); // morning and evening bell
    if (passed(6.3)) crowd.startle(40, 34, 60), crowd.fly();

    // ---- weather eases from one state to the next over a few seconds
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    go('snow', RATE[S.snow] * (0.35 + S.flakes * 1.1), 0.5);
    go('rain', S.storm ? 1.25 : S.rain ? 0.7 : 0, 0.5);
    go('storm', S.storm ? 1 : 0, 0.5);
    go('cloud', S.cloud || S.storm ? 1 : S.rain ? 0.6 : S.snow ? 0.5 : 0.14, 0.4);
    go('over', Math.max(S.storm ? 0.96 : S.rain ? 0.74 : 0, [0, 0.5, 0.74, 0.92][S.snow], S.fog === 2 ? 0.2 : 0, S.cloud ? 0.26 : 0), 0.4);
    go('wind', 0.15 + S.wind * 1.5 + (S.breeze ? 0.85 : 0) + (S.snow === 3 ? 0.35 : 0) + (S.rain ? 0.2 : 0) + (S.storm ? 0.7 : 0), 0.5);
    go('swarm', S.fire ? 1 : 0, 0.35);
    go('drip', S.rain ? 1 : 0, S.rain ? 0.4 : 0.05);
    if (bowT > 0) bowT -= night > 0.4 ? dt * 12 : dt;
    go('bow', (S.bow || bowT > 0) && !S.rain ? 1 - night * 0.78 : 0, 0.5);
    // mist: thickest before sunrise, thin at noon, never there when it is switched off
    const d = 0.3 + S.dens * 1.4, dawn = Math.max(0, 1 - Math.abs(S.hour - 6) / 2.2), damp = S.fog ? (S.rain ? 0.1 : 0) + (S.snow ? 0.25 : 0) : 0;
    go('mist', [0, 0.34 + dawn * 0.5, 1.9, 0.3][S.fog] * d + damp, 0.4);
    go('hill', [0, 0.5 + dawn * 0.55, 1.7, 0.5][S.fog] * d + damp, 0.4);
    go('sea', S.fog === 3 ? 1 : 0, S.fog === 3 ? 0.4 : 0.6);
    // snow builds up over 20-40 s, melts in about 20 s (rain washes it away faster)
    const cap = COVER[S.snow] * (0.3 + 0.7 * S.depth), pace = 0.3 + S.rate * 1.4;
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * pace * (0.014 + 0.05 * Math.min(1, wx.snow)) * (wx.snow > 0.04 ? 1 : 0));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.048 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    go('thick', S.snow ? S.depth : wx.cover > 0.1 ? S.depth : 0, 1);
    G.uThick.value = wx.thick;
    // ice needs longer, both to grow and to go
    const icy = ease(wx.cover, 0.3, 0.8);
    wx.icy += Math.sign(icy - wx.icy) * Math.min(Math.abs(icy - wx.icy), dt * (icy > wx.icy ? 0.045 * pace : 0.06));
    G.uIcy.value = wx.icy;
    const wet = S.rain ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : Math.min(0.6, wx.drip);
    G.uWet.value += (wet - G.uWet.value) * (1 - Math.exp(-dt * (wet > G.uWet.value ? 0.3 : 0.12)));
    G.uCloudy.value = clamp(wx.cloud * 1.15 - 0.1 + wx.hill * 0.12, 0, 1) * (1 - wx.over * 0.6) * (1 - night * 0.6);
    const wa = -0.25 + Math.sin(time * 0.07) * 0.3;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa + 0.35) * gust);
    if (wx.storm > 0.5 && (boltIn -= dt) < 0) {
      boltIn = 3 + Math.random() * 7;
      const a = Math.random() * 6.28, r = 110 + Math.random() * 60;
      fx.strike(clamp(Math.cos(a) * r, LO + 6, HI - 6), clamp(Math.sin(a) * r, LO + 6, HI - 6));
      audio.thunder(Math.random());
    }

    // ---- light
    const over = wx.over, cam = rig.cur;
    look.focus = rig.dist;
    // the shadow map covers what is on screen: all of the slab, or a tighter box close up
    const near = cam.h * Math.max(1, camera.aspect) * 0.8, inside = rig.mode === 'walk' || rig.mode === 'lookout';
    const ext = rig.mode === 'walk' ? 70 : near > 130 || rig.mode === 'film' || rig.mode === 'lookout' ? 246 : near > 62 ? 130 : 70;
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 900 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = ext * 0.0019;
    }
    const dir = tmpV.copy(sun.position).normalize();
    pipe.fogU.uSunDir.value.copy(dir);
    sky.uSun.value.copy(dir);
    water.u.uSunV.value.copy(dir);
    const tx = ext > 200 ? MID : clamp(cam.target.x, LO, HI), tz = ext > 200 ? MID : clamp(cam.target.z, LO, HI), ty = ext > 200 ? 30 : clamp(cam.target.y, 10, 100);
    const snap = (ext * 2) / (sun.shadow.mapSize.x / 8);
    sun.target.position.set(Math.round(tx / snap) * snap, Math.round(ty / snap) * snap, Math.round(tz / snap) * snap);
    sun.position.copy(dir).multiplyScalar(440).add(sun.target.position);
    const beam = key * (1 - over * 0.72);
    sun.color.copy(cur.sun).lerp(tmpC.set('#c7d3e6'), over * 0.7);
    sun.intensity = cur.sunI * beam;
    hemi.color.copy(cur.hs).lerp(tmpC.set('#b4c6e0').multiplyScalar(0.3 + cur.hemiI * 0.4 * (1 - night)), over * 0.65);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = cur.hemiI * (1 + over * 0.4 * (1 - night)) * (1 - wx.storm * 0.25);
    scene.environmentIntensity = cur.env * (1 - over * 0.12);
    const E = G.uE.value;
    const flick = 0.96 + 0.04 * Math.sin(time * 5.1) * Math.sin(time * 3.3);
    const eye = inside || rig.mode === 'film' ? 0.5 : 1; // lamps at arm's length
    E[1] = (0.35 + cur.lamp * 2.4 * eye + over * 0.5) * flick;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.1 + over * 0.3;
    E[4] = 0.4;
    E[5] = 2.6;
    E[6] = 0.9;
    G.uLampPow.value = cur.lamp + over * 0.12;
    G.uFlood.value = cur.flood + wx.swarm * 0.12 * night;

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
    sky.uPersp.value = ease(cam.fov, 26, 42);
    sky.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    G.uSkyC.value.copy(cur.mid).multiplyScalar(0.5 + 0.5 * (1 - over));
    const W = water.u;
    W.uSky.value.copy(cur.water).lerp(tmpC.copy(cur.mid).multiplyScalar(0.8), over * 0.6);
    W.uGlint.value.copy(cur.glint).multiplyScalar((1 - over * 0.75) * (0.45 + 0.55 * (1 - night)));
    W.uMistW.value = Math.min(1, wx.rain);
    const FU = water.fallU;
    FU.uAmb.value.copy(hemi.color).multiplyScalar(0.1 + hemi.intensity * 0.36);
    FU.uSun.value.copy(sun.color).multiplyScalar(sun.intensity * 0.17);
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    // clouds are white by day; only the light on them is coloured
    fogCol.lerp(tmpC.set('#f2f6fa').multiplyScalar(1 - night * 0.62), 0.45 * (1 - night) + wx.sea * 0.15);
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beam);
    f.uMist.value = wx.mist;
    const hazy = S.fog ? 1 : 0.1;
    f.uHaze.value = cur.haze * (0.8 * hazy + wx.mist * 0.3) + Math.min(1, wx.snow) * 0.5 + wx.rain * 0.12;
    f.uMoat.value = Math.min(1, wx.mist) * (0.35 + dawn * 0.6) + wx.cover * 0.35 + wx.rain * 0.06;
    f.uHill.value = wx.hill;
    f.uSea.value = Math.max(0, wx.sea * 1.05 - 0.05);
    f.uDens.value = S.dens;
    f.uSeaY.value += (30 + S.high * 28 - f.uSeaY.value) * Math.min(1, dt * 1.2);
    f.uSeaT.value += dt * (0.002 + S.drift * 0.05) * (0.6 + wx.wind * 0.5);
    f.uShaft.value = cur.shaft;
    f.uFocus.value.copy(cam.target);

    // ---- movers
    lm.begin();
    Object.assign(ls, { hour: S.hour, night, ice: wx.cover, wind: wx.wind });
    life.update(dt, time, ls);
    const flies = cur.flies * (0.6 + wx.swarm * 0.4) * (1 - Math.min(1, wx.rain + wx.cover * 1.4));
    if (flies > 0.05) glades.forEach((h, i) => {
      const k = (0.5 + 0.5 * Math.sin(time * 0.9 + i * 2.1)) * flies * (0.05 + wx.swarm * 0.11);
      lm.add(h.x, h.z, 13, k * 1.1, k, k * 0.28, 0);
    });
    Object.assign(st, {
      snow: Math.min(1, wx.snow), flake: 0.55 + S.size * 1.15, rain: Math.min(1, wx.rain), cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, px: cam.h / view.h,
      flies, swarm: wx.swarm, flow: water.fallU.uFlow.value, ice: wx.icy, drip: wx.drip * (1 - Math.min(1, wx.rain * 2)),
      smoke: 0.2 + 0.8 * Math.max(ease(S.hour, 4.8, 5.6) * (1 - ease(S.hour, 8, 10)), ease(S.hour, 16.4, 17.4) * (1 - ease(S.hour, 19, 21))) - 0.2 * night,
      pollen: cur.shaft * (1 - over) * (1 - night) * 0.8,
      wings: clamp((S.hour - 6.2) * 1.5, 0, 1) * clamp((18.3 - S.hour) * 1.5, 0, 1) * (1 - Math.min(1, wx.rain * 1.5 + wx.cover * 1.6)),
    });
    st.tint.copy(cur.tint).multiplyScalar((1 - over * 0.1) * (1 - night * 0.12));
    fx.update(dt, st);
    crowd.update(dt, time, wx);
    lm.render();
    water.simulate(dt, Math.min(1.2, wx.rain), wx.cover);
    nature.drifts.visible = wx.cover > 0.2;

    // ---- the bell swings for a while after it is struck
    if (ring) {
      ring.t += dt;
      temple.bell.rotation.x = Math.sin(ring.t * 2.1) * 0.26 * Math.exp(-ring.t * 0.16);
      if (ring.t > 26) (temple.bell.rotation.x = 0), (ring = null);
    }

    // ---- sound follows the camera
    if (audio.on) {
      for (const w of crowd.walkers) if (w.stepped) audio.foot(w.x, w.y, w.z, wx.cover);
      const dd = Math.min(rig.dist, cam.h * 0.55), p = camera.position, t = cam.target, k = dd / rig.dist;
      const m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      const gx = clamp(ear.x, LO + 1, HI - 1), gz = clamp(ear.z, LO + 1, HI - 1);
      audio.update(dt, { hour: S.hour, night, rain: Math.min(1, wx.rain), wind: wx.wind, snow: Math.min(1, wx.snow), flow: st.flow, ice: wx.icy, chant: tour === 'zen', floor: terrainY(gx, gz), ear, water: nearestWater(ear.x, ear.z), falls: earFalls, hall: [TM.x, TOPY + 6, TM.z], village: [40, 16, 130] });
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const dl = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / dl > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }

    look.ao = 0.95 - Math.min(0.4, wx.mist * 0.15);
    look.bloom = (cur.bloom + Math.min(1, wx.snow) * 0.03 + wx.swarm * night * 0.05) * (eye < 1 ? 0.65 : 1);
    look.exposure = cur.exp * (1 + over * 0.1) * (1 - wx.storm * 0.1);
    look.cold = Math.min(1, wx.cover * 0.75 + wx.rain * 0.25);
    look.time = time;
    look.dof = rig.mode === 'film' ? 2.6 : inside ? 1 : 2.2;
  }
  /** the closest bit of stream, lake or river to a point */
  const shore = [...RIVER, [LAKE.x, LAKE.z], [92, -10], [84, -38], [76, -60], [64, -96]];
  function nearestWater(x, z) {
    let b = shore[0], bd = 1e9;
    for (const p of shore) {
      const q = Math.hypot(p[0] - x, p[1] - z);
      if (q < bd) (bd = q), (b = p);
    }
    return b;
  }

  // ---------------------------------------------------------------- interface
  const toastEl = $('#toast');
  let toastT = 0;
  /** t: [zh, en, my] */
  function toast(t) {
    if (tour === 'zen' || tour === 'cinema') return;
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
  const VIEWS = ['walk', 'monk', 'summit', 'falls', 'hall', 'bird', 'circle', 'village'];
  const SLIDERS = { dens: 'dens', high: 'high', drift: 'drift', flakes: 'flakes', depth: 'depth', wind: 'wind', wind2: 'wind', size: 'size', rate: 'rate' };
  const zen = { env: 'forest', min: 10 };
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.4));
    const calm = !S.snow && !S.rain && !S.cloud && !S.bow && !S.breeze;
    const on = { sun: calm, cloud: S.cloud, rain: S.rain && !S.storm, storm: S.storm, breeze: S.breeze };
    $$('[data-wx]').forEach((b) => press(b, on[b.dataset.wx]));
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-fog]').forEach((b) => press(b, +b.dataset.fog === S.fog));
    $$('[data-env]').forEach((b) => press(b, b.dataset.env === zen.env));
    $$('[data-min]').forEach((b) => press(b, +b.dataset.min === zen.min));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    const A = { rain: S.rain, sea: S.fog === 3, bow: S.bow, rotate: rig.auto, fire: S.fire, mute: !audio.on, full: !!document.fullscreenElement, cinema: tour === 'cinema' };
    for (const k of VIEWS) A[k] = tour === k;
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0);
    press($('[data-pop="fog"]'), S.fog === 1 || S.fog === 2);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.cloud || S.storm || S.breeze);
    press($('[data-pop="view"]'), VIEWS.includes(tour) && tour !== 'walk' && tour !== 'falls');
    $$('[data-pop]').forEach((b) => {
      b.classList.toggle('open', b.dataset.pop === pop);
      b.setAttribute('aria-expanded', b.dataset.pop === pop);
    });
    $('#play').classList.toggle('paused', S.paused);
    const vals = [...Object.entries(SLIDERS).map(([id, k]) => [id, S[k]]), ['volume', audio.vol], ...MIX.map((k) => [`mix-${k}`, audio.mix[k]])];
    for (const [id, v] of vals) {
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
    p.style.maxHeight = `${d.top - 16}px`;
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
    if (!S.jump) $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - S.hour) < 0.4));
  }

  const daylight = () => S.hour > 5.6 && S.hour < 18.3;
  const bed = (h) => h > 20.2 || h < 4.9;
  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      const slept = bed(S.hour);
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
      // a jump skips the walk home: those on the road are found where they ought to be
      if (slept !== bed(h) && tour !== 'monk') setTimeout(() => crowd.stage(bed(h) ? 'hall' : undefined), S.jump.dur * 500);
    },
    fog(n, say = true) {
      S.fog = n;
      if (say) toast([
        ['云雾散去，山谷清晰可见', 'The mist lifts and the valley lies clear', 'မြူများ ကွဲသွားပြီ'],
        ['轻薄的晨雾绕过树林', 'Thin mist drifts through the trees', 'မြူပါးပါး သစ်တောကို ဖြတ်သန်းသည်'],
        ['浓雾漫过山间', 'Dense mist rolls over the hills', 'မြူထူထပ်စွာ ဆိုင်းသည်'],
        ['云海升起，只留山顶佛寺', 'A sea of cloud rises; only the summit stays above', 'တိမ်ပင်လယ်ပေါ်တွင် ကျောင်းတော်သာ ပေါ်နေသည်'],
      ][n]);
    },
    snow(n) {
      S.snow = n;
      if (n) (S.rain = S.storm = S.bow = false), (bowT = 0);
      toast([
        ['雪停了，山林正慢慢融雪', 'The snow has stopped; the forest is thawing', 'နှင်းရပ်ပြီ၊ တောတောင် ပြန်စိမ်းလာသည်'],
        ['小雪飘落山城', 'Light snow over the hills', 'နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞，森林渐白', 'Snow is falling; the forest turns white', 'နှင်းကျ၍ သစ်တော ဖြူလာသည်'],
        ['暴雪来临', 'A blizzard sweeps in', 'နှင်းမုန်တိုင်း'],
      ][n]);
    },
    rain(on, storm = false) {
      if (S.rain && !on && daylight()) (bowT = 45), toast(['雨停了，山谷上方出现彩虹', 'The rain has passed: a rainbow over the valley', 'မိုးစဲပြီ၊ တောင်ကြားပေါ် သက်တံပေါ်လာသည်']);
      S.rain = on;
      S.storm = on && storm;
      if (on) (bowT = 0), (S.snow = 0), (S.bow = false);
    },
    wx(k) {
      if (k === 'sun') {
        if (S.snow || S.rain || S.cloud) toast(['天空放晴', 'The sky is clearing', 'နေသာ']);
        Object.assign(S, { snow: 0, cloud: false, rain: false, storm: false, bow: false, breeze: false });
        bowT = 0;
      } else if (k === 'storm') {
        set.rain(!S.storm, true);
        boltIn = 2.5;
      } else if (k === 'rain') set.rain(S.storm || !S.rain);
      else if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) (S.rain = S.storm = false), toast(daylight() ? ['彩虹跨过山谷', 'A rainbow spans the valley', 'တောင်ကြားပေါ်မှ သက်တံ'] : ['夜里的月虹，颜色较淡', 'A pale moonbow', 'လရောင်သက်တံ']);
      } else S[k] = !S[k];
    },
    fire(on) {
      S.fire = on;
      if (!on) return toast(['萤火虫慢慢散去', 'The fireflies drift away', 'ပိုးစုန်းကြူးများ ပျံ့သွားသည်']);
      Object.assign(S, { snow: 0, rain: false, storm: false, cloud: false, bow: false, breeze: false });
      if (S.fog > 1) S.fog = 1;
      if (S.hour < 19.5 && S.hour > 4) set.hour(20.5, 4);
      toast(['萤火虫从森林、草地和溪边升起', 'Fireflies rise from forest, grass and stream', 'တော၊ မြက်ခင်းနှင့် စမ်းချောင်းမှ ပိုးစုန်းကြူးများ ထွက်လာသည်']);
    },
    quality(q) {
      quality = q;
      const Q = QUALITY[q];
      pipe.setQuality(Q);
      [water.scale, water.every] = { low: [0.3, 2], mid: [0.4, 1], high: [0.5, 1], ultra: [0.75, 1] }[q];
      water.resize(pipe.W, pipe.H);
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
        localStorage.setItem('lashio-quality', q);
      } catch (e) { /* private mode */ }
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
    document.body.classList.toggle('zen', k === 'zen');
    sync();
  }
  /** back = fly to the overview as well */
  function endTour(back = true) {
    if (tour === 'zen') glades.forEach((h, i) => h.copy(homes[i])), (S.paused = false);
    tour = null;
    leave.hidden = true;
    $('#pad').hidden = true;
    document.body.classList.remove('film', 'zen', 'stir');
    if (back) rig.orbit({ target: rig.home.target.clone(), az: rig.home.az, el: rig.home.el, h: rig.home.h }, 2.6), (rig.goalH = rig.home.h);
    sync();
  }
  leave.addEventListener('click', () => endTour());
  const tall = () => (view.w < view.h ? 1.5 : 1);
  /** fly to a place and leave a way back */
  const visit = (k, label, at, h, el, az, dur = 2.6, fov) => {
    enter(k, label);
    rig.orbit({ target: new THREE.Vector3(...at), h: h * tall(), el: el * deg, az: az * deg, fov }, dur);
  };
  const walkHint = () => (view.w < 900 ? ['退出漫步 · 拖动转头，方向键行走', 'Stop walking · drag to look, arrows to move', 'ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ၊ မြှားဖြင့် လျှောက်ပါ'] : ['退出漫步 · WASD 行走，Shift 快走，拖动转头', 'Stop walking · WASD to move, Shift to hurry, drag to look', 'ထွက်ရန် · WASD ဖြင့် လျှောက်ပါ၊ Shift ဖြင့် မြန်မြန်၊ ဆွဲ၍ ကြည့်ပါ']);
  const tours = {
    walk() {
      enter('walk', walkHint());
      rig.keys.clear();
      rig.first('walk', { x: 21, z: 111.6, y: 0, yaw: Math.atan2(-14, -4.4), pitch: 0.12 }, null, 3.6);
    },
    hall() {
      enter('hall', ['离开佛殿 · 可以走动，拖动转头', 'Leave the hall · walk around, drag to look', 'ဘုရားကျောင်းဆောင်မှ ထွက်ရန် · လျှောက်ကြည့်နိုင်သည်']);
      rig.keys.clear();
      rig.first('walk', { x: TM.x, z: TM.z + 15.4, y: 0, yaw: Math.PI, pitch: 0.08 }, null, 3.6);
    },
    summit() {
      enter('summit', ['离开观景亭 · 拖动环顾山谷', 'Leave the pavilion · drag to look over the valley', 'ရှုခင်းကြည့်ဆောင်မှ ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ']);
      rig.first('lookout', { x: VIEW.x + 5.4, y: TOPY + 5.6, z: VIEW.z + 5.6, yaw: Math.atan2(38, 62), pitch: -0.3 }, null, 3.2);
    },
    falls: () => visit('falls', ['离开瀑布', 'Leave the falls', 'ရေတံခွန်မှ ထွက်ရန်'], [86, 27, -32], 62, 13, 14, 2.8, 42),
    bird: () => visit('bird', ['离开鸟瞰', 'Leave the bird view', 'အပေါ်စီးမြင်ကွင်းမှ ထွက်ရန်'], [6, 20, 4], rig.home.h * 0.92 / tall(), 64, 18, 2.8),
    village: () => visit('village', ['离开村庄', 'Leave the village', 'ရွာမှ ထွက်ရန်'], [44, 17, 127], 62, 20, 24, 2.8, 34),
    circle() {
      visit('circle', ['停止环绕', 'Stop circling', 'လှည့်ပတ်ခြင်း ရပ်ရန်'], [TM.x, TOPY + 50, TM.z], 96, 16, 30, 2.8, 30);
      rig.auto = true;
    },
    monk(m = nearestClimber()) {
      enter('monk', ['离开僧侣 · 拖动转动视角，滚轮调整距离', 'Leave the monk · drag to turn, scroll to zoom', 'ထွက်ရန် · ဆွဲ၍ လှည့်ပါ၊ ဘီးဖြင့် ချဲ့ပါ']);
      const p = new THREE.Vector3(), still = m.mode !== 'walk';
      rig.follow(() => ({ pos: p.set(m.x, m.y + (still ? 2 : 2.6), m.z), yaw: m.yaw }), { h: (still ? 10 : 12) * tall(), el: 16 * deg, az: still ? 2.6 : 0.35, fov: 42, chase: true }, 3);
      if (!still) toast(['跟随僧侣沿石阶上山', 'Up the white stairs with the monks', 'ရဟန်းများနှင့်အတူ လှေကားမှ တက်ခြင်း']);
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      Object.assign(S, { snow: 0, rain: false, storm: false, cloud: false, bow: false, breeze: false, fire: false, fog: 1, dens: 0.5, high: 0.5 });
      set.hour(5.9, 2.4);
      crowd.stage(undefined);
      const H = [[0, 5.9], [CUES.gate, 7], [CUES.stupa, 16.8], [CUES.night, 18.5], [FILM_LEN, 20]];
      rig.film((t) => {
        if (!S.jump && t > 0) {
          let i = 0;
          while (i < H.length - 2 && H[i + 1][0] < t) i++;
          const [a, b] = [H[i], H[i + 1]];
          S.hour = a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
        }
        if (t > CUES.stupa - 1 && t < CUES.night + 1) (S.fog = 3), (S.high = 0.9);
        if (t > CUES.night + 1) (S.fog = 1), (S.high = 0.5);
        if (t > CUES.night - 1) (S.fire = t < CUES.night + 9), S.snow || ((S.snow = 2), (S.rate = 1));
        return filmPose(t);
      }, () => {
        S.rate = 0.5;
        endTour();
      });
    },
    zen() {
      enter('zen', ['结束冥想', 'End meditation', 'တရားထိုင်ခြင်း ပြီးဆုံးရန်']);
      wake();
      Object.assign(S, { snow: 0, rain: false, storm: false, cloud: false, bow: false, breeze: false, fire: false, fog: 1, paused: true });
      const hour = { forest: 6.9, rain: 10, fire: 21, snow: 17.7, sea: 6.35 }[zen.env];
      if (zen.env === 'rain') set.rain(true);
      if (zen.env === 'fire') (S.fire = true), glades.forEach((h, i) => i % 5 === 0 && h.set(-74 + ((i * 7.3) % 30), TOPY + 0.5, -6 + ((i * 4.7) % 22)));
      if (zen.env === 'snow') S.snow = 2;
      if (zen.env === 'sea') S.fog = 3;
      set.hour(hour, 4);
      zen.t = 0;
      zen.bell = 24;
      const eye = new THREE.Vector3(), at = new THREE.Vector3();
      rig.film((t) => {
        // an arc so slow that only the light seems to move
        const a = t * 0.0075, k = Math.sin(a) * 0.5 + 0.5;
        if (zen.env === 'sea') eye.set(-6 + k * 34, TOPY + 22 + k * 8, 62 - k * 12), at.set(-34, TOPY + 12, -18);
        else eye.set(-67 + k * 8, TOPY + 5.8 + k * 1.2, 20.3), at.set(-57 - k * 2.5, TOPY + 3.4, 2);
        return poseFrom(eye, at, view.w < view.h ? 66 : 56);
      }, () => {});
      rig.fly.dur = 6;
    },
  };
  function nearestClimber() {
    return crowd.file.find((m) => m.x > STAIR.x && m.z > 40 && m.yaw && Math.abs(m.yaw) > 2) || crowd.file[0];
  }
  function zenStep(dt) {
    if (tour !== 'zen') return;
    zen.t += dt;
    if ((zen.bell -= dt) < 0) (zen.bell = 55 + Math.random() * 35), toll(false);
    if (zen.min && zen.t > zen.min * 60) {
      toll(false);
      S.paused = false;
      endTour();
      toast(['冥想结束，愿你安宁', 'The session is complete. May you be at peace.', 'တရားထိုင်ချိန် ပြီးဆုံးပြီ၊ ငြိမ်းချမ်းပါစေ']);
    }
  }
  // the way out shows itself only when the visitor stirs
  let stirT = 0;
  for (const ev of ['pointermove', 'pointerdown']) window.addEventListener(ev, () => {
    if (tour !== 'zen') return;
    document.body.classList.add('stir');
    clearTimeout(stirT);
    stirT = setTimeout(() => document.body.classList.remove('stir'), 2600);
  });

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
      download(blob, `mini-lashio-${shown.replace(':', '')}-${W}x${H}.png`);
      toast(['截图已保存到下载文件夹', 'Image saved to your downloads folder', 'ဓာတ်ပုံကို ဒေါင်းလုဒ်ဖိုင်တွဲတွင် သိမ်းပြီးပါပြီ']);
    } catch (e) {
      console.error(e);
      toast(['显存不足，无法渲染这个尺寸，请换小一号', 'Not enough graphics memory for this size. Try a smaller one.', 'ဂရပ်ဖစ်မှတ်ဉာဏ် မလုံလောက်ပါ။ ပိုသေးသောအရွယ်ကို ရွေးပါ။']);
      pipe.build();
    }
    quiet = false;
  }
  const named = (...n) => scene.children.filter((o) => n.includes(o.name));
  const single = (m) => {
    const o = new THREE.Mesh(m.geometry, m.material);
    o.name = m.name;
    return o;
  };
  const models = {
    temple: () => [temple.main, temple.buddha], lodge: () => named('monks lodge'), bell: () => [temple.belfry, temple.bell], gate: () => [temple.gate], view: () => [temple.view],
    house: () => [single(named('teak house')[1])], bridge: () => named('wooden bridge'), all: () => [scene],
  };
  async function glb(k) {
    if (quiet) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(k === 'all' ? ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] : ['正在导出模型…', 'Exporting the model…', 'မော်ဒယ်ကို ထုတ်ယူနေသည်…']);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'icicles', 'ice crystals', 'lightning', 'grass', 'red flowers', 'yellow flowers', 'blue flowers', 'fern'];
      const blob = await exportGLB(models[k](), { skip });
      download(blob, `mini-lashio${k === 'all' ? '' : '-' + k}.glb`);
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
  function strike() {
    ring = { t: 0 };
    audio.bell([BELL.x, TOPY + 12, BELL.z]);
  }
  /** the monk swings his mallet, then the bell speaks */
  function toll(show = true) {
    if (show) wake(), showCard('bell');
    if (time - wasRing < 1) return;
    wasRing = time;
    crowd.toll(strike);
  }
  const act = {
    rain: () => set.rain(!S.rain),
    sea: () => set.fog(S.fog === 3 ? 1 : 3),
    bow: () => set.wx('bow'),
    fire: () => set.fire(!S.fire),
    bell: () => toll(),
    zen: () => tours.zen(),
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
    else if (d.fog) set.fog(+d.fog);
    else if (d.env) zen.env = d.env;
    else if (d.min) zen.min = +d.min;
    else if (d.hour) set.hour(+d.hour);
    else if (d.tick) set.hour(+d.tick);
    else if (d.q) {
      const all = Object.keys(QUALITY);
      set.quality(d.q === quality && view.w <= 640 ? all[(all.indexOf(d.q) + 1) % all.length] : d.q);
    }
    else if (d.glb) void glb(d.glb);
    else if (d.pop) {
      openPop(pop === d.pop ? null : d.pop);
      // one click is enough to make it snow, or to bring the mist
      if (d.pop === 'snow' && pop && !S.snow) set.snow(2);
      if (d.pop === 'fog' && pop && (!S.fog || S.fog === 3)) set.fog(1);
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
  for (const [id, k] of Object.entries(SLIDERS)) $('#' + id).addEventListener('input', (e) => ((S[k] = e.target.value / 100), sync()));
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
    else if (k === 'f') set.fog((S.fog + 1) % 4);
    else if (k === 'y') act.fire();
    else if (k === 'b') act.bell();
    else if (k === 'c') act.cinema();
    else if (k === 'h') bare(!document.body.classList.contains('bare'));
    else if (k === '0' || k === 'escape') pop ? openPop(null) : act.home();
    else return;
    sync();
  });
  window.addEventListener('keyup', (e) => rig.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => rig.keys.clear());

  // ---------------------------------------------------------------- click to look closer
  const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const around = (x, z, r, y0, y1) => box(x - r, y0, z - r, x + r, y1, z + r);
  const on = (x, z, r, up, o) => ({ b: around(x, z, r, terrainY(x, z) - 1, terrainY(x, z) + up), at: [x, terrainY(x, z) + up * 0.42, z], ...o });
  const Y = TOPY, foot = terrainY(STAIR.x, STAIR.z1 - 1);
  const SPOTS = [
    { k: 'stupa', b: box(TM.x - 11, Y + 36, TM.z - 11, TM.x + 11, temple.tip, TM.z + 11), at: [TM.x, Y + 52, TM.z], h: 92, el: 14, fov: 30, circle: true },
    { k: 'temple', b: box(TM.x - 21, Y, TM.z - 21, TM.x + 21, Y + 36, TM.z + 21), at: [TM.x, Y + 22, TM.z], h: 88, el: 17, az: 22, act: 'hall' },
    { k: 'bell', b: around(BELL.x, BELL.z, 7, Y, Y + 25), at: [BELL.x, Y + 10, BELL.z], h: 29, el: 9, az: 30, fov: 44 },
    { k: 'lodge', b: box(LODGE.x - 10, Y, LODGE.z - 16, LODGE.x + 10, Y + 22, LODGE.z + 16), at: [LODGE.x, Y + 8, LODGE.z], h: 46, el: 30, az: -52 },
    { k: 'bodhi', b: around(BODHI.x, BODHI.z, 8, Y, Y + 22), at: [BODHI.x, Y + 6, BODHI.z], h: 34, el: 27, az: -24 },
    { k: 'censer', b: around(CENSER.x, CENSER.z, 5, Y, Y + 10), at: [CENSER.x - 1, Y + 5.5, CENSER.z], h: 16.5, el: 13, az: 56, fov: 54 },
    { k: 'gate', b: box(STAIR.x - 11, Y, 16, STAIR.x + 11, Y + 34, 30), at: [STAIR.x, Y + 13, 22], h: 54, el: 9, az: 16 },
    { k: 'view', b: around(VIEW.x, VIEW.z, 8, Y, Y + 26), at: [VIEW.x, Y + 9, VIEW.z], h: 42, el: 14, az: 56, act: 'summit' },
    ...[[30, 52], [52, 76], [76, 101]].map(([a, b]) => ({ k: 'stairs', b: box(STAIR.x - 6, terrainY(STAIR.x, b - 1) - 1, a, STAIR.x + 6, terrainY(STAIR.x, a + 1) + 7, b), at: [STAIR.x, terrainY(STAIR.x, (a + b) / 2) + 4, (a + b) / 2], h: 48, el: 16, az: 24, act: 'monk' })),
    { k: 'stairs', b: around(STAIR.x, STAIR.z1 + 1, 7, foot - 2, foot + 17), at: [STAIR.x, foot + 7, STAIR.z1], h: 42, el: 14, az: 18, act: 'monk' },
    ...FALLS.map((f, i) => ({ falls: i, b: box(f.x - f.w - 1, f.y1, f.z - 2, f.x + f.w + 1, f.y0 + 1, f.z + 6) })),
    { k: 'bridge', b: box(BRIDGE.a, 10, BRIDGE.z - 4, BRIDGE.b, 21, BRIDGE.z + 4), at: [BRIDGE.x, 15, BRIDGE.z], h: 34, el: 17, az: 18 },
    { k: 'paddy', b: box(PADDY.x0, 12, PADDY.z0, PADDY.x1, 19, PADDY.z1), at: [(PADDY.x0 + PADDY.x1) / 2, 16, (PADDY.z0 + PADDY.z1) / 2], h: 54, el: 24, az: 20 },
    on(FAR.x, FAR.z, 8, 24, { k: 'shrine', h: 56, el: 14, az: 42 }),
    on(TEA[0], TEA[1], 9, 17, { k: 'tea', h: 36, el: 17, az: 24 }),
    ...ZAYAT.map(([x, z, q]) => on(x, z, 7, 20, { k: 'zayat', h: 36, el: 18, az: q * 90 + 20 })),
    ...nature.stalls.map((s) => on(s.x, s.z, 3.8, 8, { k: 'market', h: 26, el: 24 })),
    ...HOUSES.map(([x, z]) => on(x, z, 8, 18, { k: 'house', h: 40, el: 22 })),
  ];
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    const c = CARDS[card.k];
    info.querySelector('b').textContent = tr(c.name);
    info.querySelector('p').textContent = tr(c.tx);
    const b = $('#infoDo');
    const label = card.k === 'bell' ? ['再敲一次', 'Ring it again', 'ထပ်ထိုးရန်'] : { hall: ['走进佛殿', 'Step inside', 'အတွင်းသို့ ဝင်ရန်'], summit: ['俯瞰山谷', 'Look over the valley', 'တောင်ကြားကို ကြည့်ရန်'], monk: ['跟随僧侣上山', 'Climb with a monk', 'ရဟန်းနှင့်အတူ တက်ရန်'] }[card.act];
    b.hidden = !label;
    if (label) b.textContent = tr(label);
  }
  $('#infoDo').addEventListener('click', () => {
    if (card.k === 'bell') toll(false), wake();
    else act[card.act]();
    sync();
  });
  function hideInfo() {
    info.hidden = true;
  }
  function showCard(s) {
    if (typeof s === 'string') s = SPOTS.find((q) => q.k === s);
    if (tour) endTour(false);
    rig.auto = false;
    rig.orbit({ target: new THREE.Vector3(...s.at), h: s.h * tall(), el: (s.el ?? 25) * deg, fov: s.fov, ...(s.az === undefined ? {} : { az: s.az * deg }) }, 2.2);
    if (s.circle) rig.auto = true;
    card = s;
    fillCard();
    info.hidden = false;
  }
  info.querySelector('.x').addEventListener('click', () => (hideInfo(), act.home()));
  const ray = new THREE.Raycaster(), hitP = new THREE.Vector3(), ndc = new THREE.Vector2(), pt = new THREE.Vector3();
  function pickAt(x, y) {
    ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    const o = ray.ray.origin, v = ray.ray.direction;
    // where the ray meets the hills or the water: nothing behind that can be clicked
    let land = Infinity, ground = null;
    const t0 = Math.max(0, v.y < 0 ? (142 - o.y) / v.y : 0);
    for (let t = t0; t < t0 + 700; t += 1.2) {
      const X = o.x + v.x * t, Yy = o.y + v.y * t, Z = o.z + v.z * t;
      if (X < LO || X > HI || Z < LO || Z > HI) {
        if (Yy < 0) break;
        continue;
      }
      const g = wetAt(X, Z) === 1 ? WATER : groundY(X, Z);
      if (Yy < g) {
        if (Yy > g - 6 || ground) (land = t), (ground = [X, g, Z]);
        else land = t;
        break;
      }
    }
    let best = null, bd = land + 5;
    const ball = (px, py, pz, r, hit) => {
      const d = ray.ray.distanceToPoint(pt.set(px, py, pz)), along = pt.sub(o).dot(v) - r;
      if (d < r && along > 0 && along < bd) (bd = along), (best = hit);
    };
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const d = hitP.distanceTo(o);
      if (d < bd) (bd = d), (best = s.falls === undefined ? { spot: s } : { falls: true });
    }
    for (const t of nature.trees) ball(t.x, t.y + 9 * t.s, t.z, 5.4 * t.s, { tree: t });
    for (const m of crowd.monks) ball(m.x, m.y + 2, m.z, Math.max(2, rig.cur.h / 110), { monk: m });
    if (!best && ground) {
      const [X, , Z] = ground;
      if (wetAt(X, Z) === 1) {
        const f = life.flowers.find((q) => Math.hypot(q.x - X, q.z - Z) < 1.7 * Math.max(1, rig.cur.h / 90));
        best = f ? { lotus: f } : { water: [X, Z] };
      } else best = { ground };
    }
    if (best && ground) best.at = ground;
    return best;
  }
  const swarming = () => cur.flies > 0.25 && !S.rain && wx.cover < 0.4;
  rig.onHover = (x, y) => {
    if (rig.mode !== 'orbit' && rig.mode !== 'follow') return;
    const h = pickAt(x, y);
    canvas.classList.toggle('hot', !!h && !h.ground);
  };
  rig.onGrab = (drag) => {
    if (pop) openPop(null), sync();
    if (tour === 'circle' || (rig.auto && !info.hidden)) rig.auto = false;
    if (drag && tour === 'cinema') endTour(false), rig.orbit({ target: rig.home.target.clone(), h: rig.home.h, el: Math.max(rig.cur.el, 0.4) }, 2);
  };
  rig.onDouble = () => tour === 'zen' || act.home();
  rig.onClick = (x, y) => {
    if (rig.fly || ['cinema', 'walk', 'hall', 'summit', 'zen'].includes(tour)) return;
    const h = pickAt(x, y);
    if (!h) return;
    // at night a click anywhere in the woods stirs the fireflies
    const stir = swarming() && (h.tree || h.ground || h.water) && h.at;
    if (stir) fx.scatter(h.at[0], h.at[1] + 2, h.at[2]);
    if (h.water) {
      const [wx0, wz] = h.water;
      water.drop(wx0, wz, 1.6, 0.95);
      setTimeout(() => water.drop(wx0, wz, 1.1, 0.5), 260);
      life.scare(wx0, wz, 7);
      audio.plash(wx0, wz, 0.3);
    } else if (h.lotus) life.bloom(h.lotus.x, h.lotus.z), audio.plash(h.lotus.x, h.lotus.z, 0.1);
    else if (h.falls) tour === 'falls' ? null : tours.falls();
    else if (h.monk) h.monk === crowd.ringer ? toll() : tours.monk(h.monk);
    else if (h.tree) {
      const t = h.tree;
      if (!stir) crowd.startle(t.x, t.y + 12 * t.s, t.z), audio.wings(t.x, t.y, t.z);
    } else if (h.spot) {
      if (card !== h.spot || info.hidden) showCard(h.spot);
      if (h.spot.k === 'bell') toll(false), wake();
      if (h.spot.k === 'temple') crowd.fly(), audio.wings(TM.x, Y + 30, TM.z, 16);
    }
    sync();
  };
  window.addEventListener('resize', () => (resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('lashio-quality');
  } catch (e) { /* private mode */ }
  resize();
  set.quality(QUALITY[saved] ? saved : phone ? 'low' : 'high');
  setSpeed(+$('#speed').value);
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
    zenStep(dt);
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
  // let the first ripples, smoke and walkers settle before the curtain rises
  for (let i = 0; i < 30; i++) update(0.05);
  S.hour = 6.4;
  rig.step(0);
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['清晨', 'Daybreak', 'အရုဏ်ဦး']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1300);
  // the doves leave the roof as the mist opens
  setTimeout(() => crowd.fly(), 900);

  // small handle for debugging and automated checks
  window.lashio = { S, wx, set, act, sync, water, life, fx, crowd, temple, nature, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, lm, pickAt, SPOTS, showCard, tour: () => tour, zen, exportGLB, models, sun, groundY, bankAt, filmPose };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
