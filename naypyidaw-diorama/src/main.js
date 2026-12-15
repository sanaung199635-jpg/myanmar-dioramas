// Scene assembly, the clock and the weather, light, interaction, interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, bakeGround, bakeRoofs, terrainY, groundY, wetAt, bankAt, WATER, LO, HI, MID, G0, PLAZA_Y, TERR_Y, BUD, LAKE, ISLE, DECKS, GARDEN, POOLS, BELL, LAMPS, GATE, BODHI, STUPAS, lakeSD } from './terrain.js';
import { buildMonument } from './monument.js';
import { buildNature } from './nature.js';
import { Water } from './water.js';
import { Lakelife } from './life.js';
import { LightMap } from './lightmap.js';
import { Fx } from './fx.js';
import { Crowd } from './people.js';
import { Offerings, STANDS } from './offer.js';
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
const myNum = (k) => String(k).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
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

  await step(6, ['铺开白玉广场与莲花湖…', 'Laying the marble plaza and the lotus lake…', 'ကျောက်ဖြူရင်ပြင်နှင့် ကြာကန်ကို ခင်းနေသည်…']);
  buildTerrain(scene);
  await step(30, ['立起白色大佛与 720 座石经塔…', 'Raising the white Buddha and 720 stupas…', 'ရုပ်ပွားတော်ကြီးနှင့် စေတီ ၇၂၀ ကို တည်နေသည်…']);
  const mon = await buildMonument(scene);
  await step(50, ['种下菩提树、棕榈与花圃…', 'Planting bodhi trees, palms and flower beds…', 'ဗောဓိပင်၊ ထန်းပင်နှင့် ပန်းခင်းများ စိုက်နေသည်…']);
  const nature = buildNature(scene, phone ? 0.6 : 1);
  const gifts = new Offerings(scene);
  bakeGround();
  bakeRoofs(renderer, scene, ['throne', 'pavilion', 'garden pavilion', 'gate']);
  await step(66, ['注入湖水，放入莲花与锦鲤…', 'Filling the lake, adding lotus and koi…', 'ကန်ရေဖြည့်၍ ကြာပန်းနှင့် ငါးများ ထည့်နေသည်…']);
  const water = new Water(renderer, scene);
  const life = new Lakelife(scene, water);
  await step(82, ['迎请僧侣、信众与白鸽…', 'Welcoming monks, pilgrims and white doves…', 'ရဟန်းတော်များ၊ ဘုရားဖူးများနှင့် ချိုးဖြူများကို ကြိုဆိုနေသည်…']);
  const fx = new Fx(scene, { incense: mon.smoke, trees: nature.trees, flowers: nature.flowers, eaves: mon.eaves });
  const crowd = new Crowd(scene, fx, nature.trees);
  const sky = buildSky(scene);
  scene.getObjectByName('sky').layers.set(1);
  const lm = new LightMap(renderer, mon.lights);
  scene.environment = makeEnv(renderer);
  mon.lod.push(...nature.lod);
  const lod = mon.lod; // the full sculpture joins this list once it has been fetched
  await step(94, ['等待第一缕晨光…', 'Waiting for the first light…', 'အရုဏ်ဦးအလင်းကို စောင့်နေသည်…']);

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
    // the whole slab and the statue must fit above the dock on any screen shape
    const dockTop = $('#dock').getBoundingClientRect().top, dock = $('#dock').classList.contains('folded') ? 60 : clamp(h - dockTop + (h < 520 ? 4 : 20), 60, h * 0.46), top = Math.min(34, h * 0.05), free = h - dock - top;
    rig.home.h = Math.max((328 * h) / free, (w < h ? 492 : 470) * (h / w));
    rig.home.target.y = 2 - (rig.home.h * (dock - top)) / 2 / h / 0.8165;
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
    snow: 0, flakes: 0.6, depth: 0.6, wind: 0.3, size: 0.4,
    cloud: false, rain: false, mist: false, breeze: false, bow: false, petals: false, petal: 0.5,
    fest: false, reach: 999, pray: false,
  };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, mist: 0.5, hill: 0.6, cloud: 0, over: 0, wind: 0.6, bow: 0, cover: 0, night: 0, swarm: 0, drip: 0, icy: 0, hour: 6.4, thick: 0, petals: 0, grace: 0, oil: 0, afloat: 0, fest: false };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false, ring = null, wasRing = 0;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new THREE.Vector3();
  const st = { tint: new THREE.Color() };
  const ls = {};
  const fogCol = new THREE.Color();
  const audio = new Ambience();
  const glades = fx.flies.u.uHome.value;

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
    if (passed(6.35)) crowd.fly(99, 32);

    // ---- weather eases from one state to the next over a few seconds
    const go = (k, to, r) => (wx[k] += (to - wx[k]) * (1 - Math.exp(-dt * r)));
    go('snow', RATE[S.snow] * (0.35 + S.flakes * 1.1), 0.5);
    go('rain', S.rain ? 0.8 : 0, 0.5);
    go('cloud', S.cloud ? 1 : S.rain ? 0.6 : S.snow ? 0.4 : 0.14, 0.4);
    go('over', Math.max(S.rain ? 0.74 : 0, [0, 0.42, 0.66, 0.84][S.snow], S.mist ? 0.12 : 0, S.cloud ? 0.26 : 0), 0.4);
    go('wind', 0.15 + S.wind * 1.5 + (S.breeze ? 0.7 : 0) + (S.snow === 3 ? 0.3 : 0) + (S.rain ? 0.15 : 0), 0.5);
    go('swarm', S.fest ? 1 : 0.25, 0.35);
    go('petals', S.petals ? 0.12 + S.petal * 0.88 : 0, 0.45);
    go('grace', S.pray ? 1 : 0, 0.5);
    go('drip', S.rain ? 1 : 0, S.rain ? 0.4 : 0.05);
    if (bowT > 0) bowT -= night > 0.4 ? dt * 12 : dt;
    go('bow', (S.bow || bowT > 0) && !S.rain ? 1 - night * 0.78 : 0, 0.5);
    // mist: thickest before sunrise, thin at noon, never there when it is switched off
    const dawn = Math.max(0, 1 - Math.abs(S.hour - 5.9) / 1.9), damp = (S.rain ? 0.14 : 0) + (S.snow ? 0.22 : 0);
    go('mist', (S.mist ? 1.25 : 0.24) + dawn * 0.42 + damp, 0.4);
    go('hill', (S.mist ? 1.15 : 0.08) + dawn * 0.4 + damp, 0.4);
    // ---- the night of a thousand lamps: light travels from the gate to the feet of the Buddha
    if (S.fest) {
      if (!S.jump && night < 0.35 && S.hour > 5 && S.hour < 18 && tour !== 'cinema') set.fest(false);
      else if (night > 0.5 || S.hour > 18.6) S.reach = Math.min(400, S.reach + dt * S.pace);
    }
    wx.fest = S.fest;
    G.uReach.value = S.fest ? S.reach : 999;
    go('oil', S.fest ? 1 : 0, S.fest ? 2 : 0.6);
    G.uOil.value = wx.oil;
    wx.afloat = S.fest && S.reach > 236 ? 1 : 0;
    // snow builds up over 20-40 s, melts in about 20 s (rain washes it away faster)
    const cap = COVER[S.snow] * (0.3 + 0.7 * S.depth), pace = S.quickSnow ? 2.4 : 1;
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
    hemi.intensity = cur.hemiI * (1 + over * 0.4 * (1 - night));
    G.uSunD.value.copy(dir);
    G.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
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
    const glow = S.fest ? night : 0;
    // snow throws the lamplight back, so the lamps burn a little lower
    G.uLampPow.value = (cur.lamp * (1 + glow * 0.18) + over * 0.12) * (1 - wx.cover * 0.34);
    G.uFlood.value = cur.flood * (1 + glow * 0.5);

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
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    // clouds are white by day; only the light on them is coloured
    fogCol.lerp(tmpC.set('#f2f6fa').multiplyScalar(1 - night * 0.62), 0.4 * (1 - night));
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beam);
    f.uMist.value = wx.mist;
    f.uHaze.value = cur.haze * (0.7 + wx.mist * 0.3) + Math.min(1, wx.snow) * 0.4 + wx.rain * 0.14;
    f.uMoat.value = Math.min(1, wx.mist) * (0.35 + dawn * 0.6) + wx.cover * 0.35 + wx.rain * 0.06;
    f.uHill.value = wx.hill;
    f.uSea.value = 0;
    f.uShaft.value = cur.shaft;
    f.uFocus.value.copy(cam.target);

    // ---- movers
    lm.begin();
    Object.assign(ls, { hour: S.hour, night, ice: wx.cover, wind: wx.wind, afloat: wx.afloat, lm });
    life.update(dt, time, ls);
    gifts.update(dt, time, lm, Math.min(1, cur.lamp + over * 0.2));
    // the lamps of the festival warm the stone around them
    if (wx.oil > 0.02 && night > 0.1) for (const p of pools) {
      const k = clamp((S.reach - (160 - p[1]) - (Math.abs(p[0]) > 14 ? 44 : 0)) / 9, 0, 1) * wx.oil * night;
      if (k > 0.01) lm.add(p[0], p[1], p[2], 0.5 * k, 0.29 * k, 0.12 * k, 0);
    }
    const flies = cur.flies * (0.6 + wx.swarm * 0.4) * (1 - Math.min(1, wx.rain + wx.cover * 1.4));
    if (flies > 0.05) glades.forEach((h, i) => {
      const k = (0.5 + 0.5 * Math.sin(time * 0.9 + i * 2.1)) * flies * (0.05 + wx.swarm * 0.11);
      lm.add(h.x, h.z, 13, k * 1.1, k, k * 0.28, 0);
    });
    Object.assign(st, {
      snow: Math.min(1, wx.snow), flake: 0.55 + S.size * 1.15, rain: Math.min(1, wx.rain), cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, px: cam.h / view.h,
      flies, swarm: wx.swarm, ice: wx.icy, petals: wx.petals, grace: wx.grace, drip: wx.drip * (1 - Math.min(1, wx.rain * 2)),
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
      mon.bell.rotation.z = Math.sin(ring.t * 2.1) * 0.26 * Math.exp(-ring.t * 0.16);
      if (ring.t > 26) (mon.bell.rotation.z = 0), (ring = null);
    }

    // ---- sound follows the camera
    if (audio.on) {
      for (const w of crowd.walkers) if (w.stepped) audio.foot(w.x, w.y, w.z, wx.cover);
      const dd = Math.min(rig.dist, cam.h * 0.55), p = camera.position, t = cam.target, k = dd / rig.dist;
      const m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      const gx = clamp(ear.x, LO + 1, HI - 1), gz = clamp(ear.z, LO + 1, HI - 1);
      audio.update(dt, { hour: S.hour, night, rain: Math.min(1, wx.rain), wind: wx.wind, snow: Math.min(1, wx.snow), ice: wx.icy, chant: tour === 'zen' || S.pray || S.fest, floor: terrainY(gx, gz), ear, water: nearestWater(ear.x, ear.z), hall: [0, TERR_Y + 6, -56], broom: crowd.sweeper });
      audio.still(wx.grace);
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const dl = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / dl > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }

    look.ao = 0.95 - Math.min(0.4, wx.mist * 0.15);
    look.bloom = (cur.bloom + Math.min(1, wx.snow) * 0.03 + wx.oil * night * 0.07) * (eye < 1 ? 0.65 : 1);
    look.exposure = cur.exp * (1 + over * 0.08);
    look.cold = Math.min(1, wx.cover * 0.75 + wx.rain * 0.25);
    look.time = time;
    look.dof = rig.mode === 'film' ? 2.6 : inside ? 1 : 2.2;
  }
  /** where the festival lamps stand thick enough to light the ground */
  const pools = [];
  for (const s of [-1, 1]) {
    for (let z = 24; z < 144; z += 8) pools.push([s * 7, z, 8]);
    for (let x = 20; x < 148; x += 11) if (Math.abs(x - 82) > 5) pools.push([s * x, 60, 10], [s * x, 103, 10]);
    for (let z = 26; z < 144; z += 12) pools.push([s * 82, z, 9]);
    for (let x = 6; x < 38; x += 10) pools.push([s * x, BUD.z + 29, 11]);
  }
  /** the closest bit of water to a point */
  const shore = POOLS.map((p) => [p[0], p[1]]);
  for (let i = 0; i < 24; i++) for (const k of [0.45, 0.9]) {
    const x = LAKE.x + Math.cos(i * 0.2618) * LAKE.a * k, z = LAKE.z + Math.sin(i * 0.2618) * LAKE.b * k;
    if (lakeSD(x, z) < 0) shore.push([x, z]);
  }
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
  const VIEWS = ['worship', 'walk', 'lanes', 'shore', 'naga', 'monk', 'bird', 'circle'];
  const SLIDERS = { flakes: 'flakes', depth: 'depth', wind: 'wind', wind2: 'wind', size: 'size', petal: 'petal' };
  const zen = { env: 'dawn', min: 10 };
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.4));
    const calm = !S.snow && !S.rain && !S.cloud && !S.bow && !S.breeze && !S.mist && !S.petals;
    const on = { sun: calm, cloud: S.cloud, mist: S.mist, rain: S.rain, snow: S.snow > 0, breeze: S.breeze, bow: S.bow, petals: S.petals };
    $$('[data-wx]').forEach((b) => press(b, on[b.dataset.wx]));
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-env]').forEach((b) => press(b, b.dataset.env === zen.env));
    $$('[data-min]').forEach((b) => press(b, +b.dataset.min === zen.min));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    const A = { fest: S.fest, pray: S.pray, rotate: rig.auto, mute: !audio.on, full: !!document.fullscreenElement, cinema: tour === 'cinema' };
    for (const k of VIEWS) A[k] = tour === k;
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.cloud || S.breeze);
    press($('[data-pop="view"]'), VIEWS.includes(tour));
    $('#count').textContent = tr([`已供奉 ${gifts.given} 朵花 · ${gifts.lit} 盏灯`, `${gifts.given} flowers · ${gifts.lit} lamps offered`, `ပန်း ${myNum(gifts.given)} ပွင့် · ဆီမီး ${myNum(gifts.lit)} တိုင် လှူပြီး`]);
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
    if (view.w <= 640) hideInfo(); // a phone has room for one panel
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
  function calmSky() {
    Object.assign(S, { snow: 0, cloud: false, rain: false, mist: false, bow: false, breeze: false, petals: false });
    bowT = 0;
  }
  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
    },
    snow(n) {
      S.snow = n;
      if (n) (S.rain = S.bow = false), (bowT = 0);
      S.quickSnow = false;
      toast([
        ['雪停了，园林正慢慢融雪', 'The snow has stopped; the garden is thawing', 'နှင်းရပ်ပြီ၊ ဥယျာဉ် ပြန်စိမ်းလာသည်'],
        ['小雪飘落白玉佛国', 'Light snow over the white garden', 'နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞，千塔渐白', 'Snow is falling on seven hundred stupas', 'နှင်းကျ၍ စေတီများ ဖြူလာသည်'],
        ['大雪静静覆盖园林', 'Heavy snow settles on the garden', 'နှင်းထူထပ်စွာ ကျနေသည်'],
      ][n]);
    },
    rain(on) {
      if (S.rain && !on && daylight()) (bowT = 45), toast(['雨停了，佛塔上方出现彩虹', 'The rain has passed: a rainbow over the stupas', 'မိုးစဲပြီ၊ စေတီများပေါ် သက်တံပေါ်လာသည်']);
      S.rain = on;
      if (on) (bowT = 0), (S.snow = 0), (S.bow = false);
    },
    wx(k) {
      if (k === 'sun') {
        if (S.snow || S.rain || S.cloud || S.mist) toast(['天空放晴', 'The sky is clearing', 'နေသာ']);
        calmSky();
      } else if (k === 'rain') set.rain(!S.rain);
      else if (k === 'snow') set.snow(S.snow ? 0 : 2);
      else if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) (S.rain = false), toast(daylight() ? ['彩虹跨过千塔', 'A rainbow spans the stupas', 'စေတီများပေါ်မှ သက်တံ'] : ['夜里的月虹，颜色较淡', 'A pale moonbow', 'လရောင်သက်တံ']);
      } else {
        S[k] = !S[k];
        if (S[k] && k === 'petals') toast(['白色与粉色的莲瓣缓缓飘落', 'White and pink lotus petals drift down', 'ကြာပွင့်ချပ် ဖြူနှင့် ပန်းရောင် ဖြည်းညင်းစွာ ကျသည်']);
        if (S[k] && k === 'mist') toast(['薄雾漫过塔林与湖面', 'Mist drifts between the stupas and over the lake', 'စေတီများနှင့် ကန်ပေါ် မြူဆိုင်းသည်']);
      }
    },
    /** the night of a thousand lamps. pace: how fast the light travels, in world units a second */
    fest(on, speed = 13) {
      S.fest = on;
      if (!on) return;
      S.reach = -12;
      S.pace = speed;
      (S.rain = false), (bowT = 0);
      if (S.hour < 18.9 && S.hour > 4.6) set.hour(19.4, 5);
      toast(['千灯夜：灯火从山门一路亮到佛前', 'The night of a thousand lamps: light travels from the gate to the Buddha', 'ဆီမီးပူဇော်ပွဲ · မုခ်ဦးမှ ဘုရားရှေ့အထိ မီးများ လင်းလာသည်']);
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
        localStorage.setItem('naypyidaw-quality', q);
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
    $('#pad').hidden = k !== 'walk' && k !== 'lanes';
    document.body.classList.toggle('film', k === 'cinema');
    document.body.classList.toggle('zen', k === 'zen');
    sync();
  }
  /** back = fly to the overview as well */
  function endTour(back = true) {
    if (tour === 'zen') S.paused = false;
    S.pray = false;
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
      rig.first('walk', { x: GARDEN.x, z: -27, y: 0, yaw: Math.PI, pitch: 0.04 }, null, 3.6);
    },
    lanes() {
      enter('lanes', walkHint());
      rig.keys.clear();
      rig.first('walk', { x: -20, z: 60.1, y: 0, yaw: -Math.PI / 2 - 0.5, pitch: 0.12 }, null, 3.6);
    },
    worship: () => visit('worship', ['离开佛前', 'Leave the Buddha', 'ဘုရားရှေ့မှ ထွက်ရန်'], [0, 56, -88], 108, 1.5, 0, 3.2, 40),
    shore: () => visit('shore', ['离开湖畔', 'Leave the lake', 'ကန်ဘေးမှ ထွက်ရန်'], [99, 19, -78], 50, 9, 24, 2.8, 42),
    naga: () => visit('naga', ['离开龙王护佛', 'Leave the naga pond', 'မုစလိန္ဒကန်မှ ထွက်ရန်'], [ISLE.x, 22, ISLE.z], 27, 9, 12, 2.8, 36),
    bird: () => visit('bird', ['离开鸟瞰', 'Leave the bird view', 'အပေါ်စီးမြင်ကွင်းမှ ထွက်ရန်'], [0, 14, 34], (rig.home.h * 1.06) / tall(), 66, 0, 2.8),
    circle() {
      visit('circle', ['停止环绕', 'Stop circling', 'လှည့်ပတ်ခြင်း ရပ်ရန်'], [0, 54, BUD.z], 112, 13, 24, 2.8, 30);
      rig.auto = true;
    },
    monk(m = crowd.file[0]) {
      enter('monk', ['离开僧侣 · 拖动转动视角，滚轮调整距离', 'Leave the monk · drag to turn, scroll to zoom', 'ထွက်ရန် · ဆွဲ၍ လှည့်ပါ၊ ဘီးဖြင့် ချဲ့ပါ']);
      const p = new THREE.Vector3(), still = m.mode !== 'walk';
      rig.follow(() => ({ pos: p.set(m.x, m.y + (still ? 2 : 2.6), m.z), yaw: m.yaw }), { h: (still ? 10 : 12) * tall(), el: 16 * deg, az: still ? 2.6 : 0.35, fov: 42, chase: true }, 3);
      if (!still) toast(['跟随僧侣走向大佛', 'Walking to the Buddha with the monks', 'ရဟန်းတော်များနှင့်အတူ ဘုရားဆီသို့ လျှောက်ခြင်း']);
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      calmSky();
      S.fest = false;
      set.hour(6.1, 2.4);
      crowd.stage(undefined);
      const H = [[0, 6.1], [CUES.avenue, 7], [CUES.face, 9], [CUES.dusk, 17], [CUES.night, 18.8], [CUES.night + 4, 21], [FILM_LEN, 22]];
      let doves = false;
      rig.film((t) => {
        if (!S.jump && t > 0) {
          let i = 0;
          while (i < H.length - 2 && H[i + 1][0] < t) i++;
          const [a, b] = [H[i], H[i + 1]];
          S.hour = a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
        }
        if (t > CUES.avenue + 9 && !doves) (doves = true), crowd.fly(99, 30);
        // dusk falls, then the lamps are lit and snow begins
        if (t > CUES.night - 1.5 && !S.fest) set.fest(true, 26), (S.jump = null);
        if (t > CUES.night - 5 && !S.snow) (S.snow = 2), (S.quickSnow = true);
        return filmPose(t);
      }, () => {
        S.quickSnow = false;
        endTour();
      });
    },
    /** a wish: the plaza falls silent before the Buddha */
    pray() {
      enter('pray', ['离开佛前', 'Leave the Buddha', 'ဘုရားရှေ့မှ ထွက်ရန်']);
      wake();
      S.pray = true;
      const eye = new THREE.Vector3(), at = new THREE.Vector3(), wide = view.w < view.h ? 1.35 : 1;
      rig.film((t) => {
        if (t > 34) return null;
        const k = ease(t, 0, 30);
        eye.set(0, 40 + k * 16, 22 - k * 24), at.set(0, 58 + k * 10, -90);
        return poseFrom(eye, at, 46 * wide);
      }, () => {
        endTour();
        toast(['愿你平安喜乐', 'May you be well and at peace', 'ကျန်းမာချမ်းသာပါစေ']);
      });
      rig.fly.dur = 4.2;
      setTimeout(() => S.pray && audio.bell([BELL.x, PLAZA_Y + 8, BELL.z], 0.5), 3200);
      setTimeout(() => S.pray && audio.bell([BELL.x, PLAZA_Y + 8, BELL.z], 0.4), 17000);
    },
    zen() {
      enter('zen', ['结束冥想', 'End meditation', 'တရားထိုင်ခြင်း ပြီးဆုံးရန်']);
      wake();
      calmSky();
      S.fest = false;
      S.paused = true;
      set.hour({ dawn: 6.5, rain: 9.5, snow: 19.6, lamps: 20.2, lake: 7.4, stars: 23.2 }[zen.env], 4);
      if (zen.env === 'rain') set.rain(true);
      if (zen.env === 'snow') S.snow = 2;
      if (zen.env === 'lamps') set.fest(true, 18);
      zen.t = 0;
      zen.bell = 24;
      const eye = new THREE.Vector3(), at = new THREE.Vector3();
      rig.film((t) => {
        // an arc so slow that only the light seems to move
        const a = t * 0.0075, k = Math.sin(a) * 0.5 + 0.5;
        if (zen.env === 'lake') eye.set(122 - k * 16, 17 + k * 1.6, -42 - k * 4), at.set(100 - k * 4, 19, -86);
        else if (zen.env === 'stars') eye.set(-34 + k * 22, 18.5, 20), at.set(-6, 62, -96);
        else eye.set(-9 + k * 18, 23 + k * 4, 24), at.set(0, 45 + k * 2, -90);
        return poseFrom(eye, at, view.w < view.h ? 68 : zen.env === 'lake' ? 46 : 52);
      }, () => {});
      rig.fly.dur = 6;
    },
  };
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
      download(blob, `mini-naypyidaw-${shown.replace(':', '')}-${W}x${H}.png`);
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
    throne: () => [named('throne')[0], ...named('altar')], stupa: () => [single(named('stupas').reduce((a, m) => (m.geometry.index.count > a.geometry.index.count ? m : a)))],
    naga: () => named('naga'), gate: () => named('gate'), bell: () => [named('pavilion')[0], mon.bell], all: () => [scene],
  };
  async function glb(k) {
    if (quiet) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(k === 'all' ? ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] : ['正在导出模型…', 'Exporting the model…', 'မော်ဒယ်ကို ထုတ်ယူနေသည်…']);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'icicles', 'ice crystals', 'grass', 'pink flowers', 'yellow flowers', 'white flowers'];
      if (k === 'buddha') await mon.statue.refine(); // always the full sculpture
      const blob = await exportGLB(k === 'buddha' ? [mon.statue.hi] : models[k](), { skip });
      download(blob, `mini-naypyidaw${k === 'all' ? '' : '-' + k}.glb`);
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
    audio.bell([BELL.x, PLAZA_Y + 8, BELL.z]);
  }
  /** the monk swings his mallet, then the bell speaks */
  function toll(show = true) {
    if (show) wake(), showCard('bell');
    if (time - wasRing < 1) return;
    wasRing = time;
    crowd.toll(strike);
  }
  /** stand before the offerings, unless the camera is there already */
  function closeTo(side) {
    if (tour === 'gift' && rig.side === side) return;
    visit('gift', ['离开供奉区', 'Leave the offerings', 'လှူဖွယ်နေရာမှ ထွက်ရန်'], [side * (STANDS.x - (view.w < view.h ? 0 : 2)), TERR_Y + (view.w < view.h ? -0.5 : 3.4), STANDS.z], 16.5, 21, -side * 22, 2.4, 36);
    rig.side = side;
  }
  const FLOWER_SAYS = {
    white: ['献上一朵白莲', 'A white lotus is offered', 'ကြာဖြူတစ်ပွင့် လှူပြီး'], pink: ['献上一朵粉莲', 'A pink lotus is offered', 'ပန်းရောင်ကြာတစ်ပွင့် လှူပြီး'],
    red: ['献上一朵红莲', 'A red lotus is offered', 'ကြာနီတစ်ပွင့် လှူပြီး'], yellow: ['献上一朵黄花', 'A yellow flower is offered', 'ပန်းဝါတစ်ပွင့် လှူပြီး'],
  };
  function offer(kind) {
    const keep = pop;
    closeTo(-1);
    if (keep !== pop) openPop(keep);
    gifts.flower(kind);
    audio.on && audio.tone(880, 1.2, 0.02, { attack: 0.03 });
    toast(FLOWER_SAYS[kind]);
  }
  const act = {
    lamp() {
      gifts.light();
      closeTo(1);
      audio.on && audio.tone(660, 1.4, 0.03, { attack: 0.02 });
      toast(['一盏灯亮了起来，愿光明常在', 'A lamp is lit. May the light remain.', 'ဆီမီးတစ်တိုင် လင်းလာသည်၊ အလင်းရောင် တည်ပါစေ']);
    },
    fest() {
      set.fest(!S.fest);
      if (!S.fest) toast(['灯火渐渐暗去', 'The lamps grow dim', 'ဆီမီးများ မှိန်သွားသည်']);
      if (tour || !info.hidden) endTour();
    },
    doves() {
      crowd.fly(99, 34);
      audio.on && audio.wings(10, 18, -8, 18);
      toast(['白鸽从广场起飞，绕过千塔', 'Doves rise from the plaza and circle the stupas', 'ချိုးဖြူများ ရင်ပြင်မှ ပျံတက်၍ စေတီများကို ပတ်ပျံသည်']);
      if (!tour && info.hidden && rig.cur.h < 200) act.home();
    },
    pray: () => (tour === 'pray' ? endTour() : tours.pray()),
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
    else if (d.flower) offer(d.flower);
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
      if (d.pop === 'offer' && pop) offer('pink');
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
    else if (k === 'r') set.rain(!S.rain);
    else if (k === 'f') set.wx('mist');
    else if (k === 'l') act.fest();
    else if (k === 'p') set.wx('petals');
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
  const SPOTS = [
    { k: 'buddha', b: box(-22, BUD.seat + 2, BUD.z - 16, 22, BUD.seat + 63, BUD.z + 16), at: [0, BUD.seat + 30, BUD.z], h: 92, el: 7, az: 16, fov: 34, act: 'pray' },
    { k: 'throne', b: box(-38, TERR_Y, BUD.z - 27, 38, BUD.seat + 1, BUD.z + 27), at: [0, TERR_Y + 10, BUD.z + 20], h: 42, el: 12, az: 26, fov: 34 },
    { k: 'altar', b: box(-14, TERR_Y, -63, 14, TERR_Y + 9, -56), at: [0, TERR_Y + 4, -60], h: 21, el: 13, az: 12, fov: 40 },
    ...[-1, 1].map((q) => ({ k: q < 0 ? 'flowers' : 'lamps', b: box(q * STANDS.x - 7, TERR_Y, STANDS.z - 3, q * STANDS.x + 7, TERR_Y + 6, STANDS.z + 4), at: [q * (STANDS.x - 2), TERR_Y + 3.4, STANDS.z], h: 16.5, el: 21, az: -q * 22, fov: 36 })),
    { k: 'plaza', b: box(-12, PLAZA_Y - 1, -26, 12, PLAZA_Y + 1.2, -2), at: [0, PLAZA_Y + 3, -14], h: 62, el: 34, az: 20 },
    { k: 'bell', b: around(BELL.x, BELL.z, 6.5, PLAZA_Y, PLAZA_Y + 22), at: [BELL.x, PLAZA_Y + 7.5, BELL.z], h: 23, el: 9, az: 34, fov: 44 },
    { k: 'rack', b: around(LAMPS.x, LAMPS.z, 6.5, PLAZA_Y, PLAZA_Y + 22), at: [LAMPS.x, PLAZA_Y + 7, LAMPS.z], h: 25, el: 10, az: -28, fov: 44 },
    { k: 'naga', b: around(ISLE.x, ISLE.z, 7.5, WATER, WATER + 24), at: [ISLE.x, 22, ISLE.z], h: 27, el: 9, az: 14, fov: 36 },
    { k: 'gate', b: box(-18, PLAZA_Y, GATE.z - 4, 18, PLAZA_Y + 32, GATE.z + 4), at: [0, PLAZA_Y + 12, GATE.z], h: 46, el: 8, az: 18 },
    { k: 'pavilion', b: around(GARDEN.x, GARDEN.z, 8, PLAZA_Y, PLAZA_Y + 26), at: [GARDEN.x, PLAZA_Y + 8, GARDEN.z], h: 44, el: 18, az: 28, act: 'walk' },
    ...DECKS.map(([x, z, hw, hd]) => ({ k: 'lake', b: box(x - hw, PLAZA_Y - 2, z - hd, x + hw, PLAZA_Y + 4, z + hd), at: [(x + LAKE.x) / 2, 14, (z + LAKE.z) / 2], h: 62, el: 20, act: 'shore' })),
    ...BODHI.map(([x, z]) => ({ k: 'bodhi', b: around(x, z, 7, G0 + 3, G0 + 22), at: [x, G0 + 8, z], h: 36, el: 20 })),
  ];
  /** every stupa answers with its own number and place */
  function stupaCard(n) {
    const t = STUPAS[n - 1], i = (n - 1) % 60, f = t.field + 1, row = Math.floor(i / 10) + 1, col = (i % 10) + 1, my = myNum;
    const near = Math.abs(t.x) < 30 ? 0 : Math.abs(t.x) > 130 ? 2 : 1;
    return {
      name: [`第 ${n} 座石经塔`, `Scripture stupa ${n}`, `ကျောက်စာစေတီ အမှတ် ${my(n)}`],
      tx: [
        `位于大佛${t.side < 0 ? '左' : '右'}前方塔林第 ${f} 区，第 ${row} 排第 ${col} 座，${['紧邻中央大道', '在塔林深处', '靠近园林外侧'][near]}。白色塔身里立着一方石碑，碑上刻巴利文佛典，塔顶贴金。720 座塔各护一方石经，编号为沙盘自编。`,
        `Field ${f} on the ${t.side < 0 ? 'left' : 'right'} of the avenue, row ${row}, place ${col}, ${['beside the central avenue', 'deep among the stupas', 'near the outer lawns'][near]}. Inside the white shrine stands a marble slab carved with Pali scripture, under a gilded spire. Each of the 720 shelters one slab; the numbers are this diorama's own.`,
        `လမ်းမကြီး၏ ${t.side < 0 ? 'ဘယ်' : 'ညာ'}ဘက် အကွက် ${my(f)}၊ အတန်း ${my(row)}၊ အမှတ် ${my(col)} တွင် ရှိသည်။ စေတီဖြူအတွင်း ပါဠိတော် ရေးထိုးထားသော ကျောက်စာတစ်ချပ် ရှိပြီး ထီးတော်ကို ရွှေချထားသည်။ စေတီ ၇၂၀ စီတွင် ကျောက်စာတစ်ချပ်စီ ရှိသည်။ နံပါတ်များမှာ ဤပုံစံငယ်အတွက်သာ ဖြစ်သည်။`,
      ],
    };
  }
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    const c = card.k === 'stupa' ? stupaCard(card.n) : CARDS[card.k];
    info.querySelector('b').textContent = tr(c.name);
    info.querySelector('p').textContent = tr(c.tx);
    const b = $('#infoDo');
    const label = card.k === 'bell' ? ['再敲一次', 'Ring it again', 'ထပ်ထိုးရန်'] : card.k === 'stupa' ? ['下一座', 'Next stupa', 'နောက်စေတီ'] : card.k === 'flowers' ? ['献上一朵莲花', 'Offer a lotus', 'ကြာပန်း လှူရန်'] : card.k === 'lamps' ? ['再点一盏灯', 'Light a lamp', 'ဆီမီး ထွန်းရန်']
      : { pray: ['在佛前祈福', 'Make a wish', 'ဆုတောင်းရန်'], walk: ['在花园漫步', 'Walk in the garden', 'ဥယျာဉ်တွင် လျှောက်ရန်'], shore: ['到湖畔坐坐', 'Sit by the lake', 'ကန်ဘေးသို့ သွားရန်'] }[card.act];
    b.hidden = !label;
    if (label) b.textContent = tr(label);
  }
  $('#infoDo').addEventListener('click', () => {
    if (card.k === 'bell') toll(false), wake();
    else if (card.k === 'stupa') visitStupa((card.n % 720) + 1);
    else if (card.k === 'flowers') gifts.flower(['pink', 'white', 'red', 'yellow'][gifts.given % 4]);
    else if (card.k === 'lamps') gifts.light();
    else act[card.act]();
    sync();
  });
  function visitStupa(n) {
    const t = STUPAS[n - 1], d = t.x < 0 ? 1 : -1; // the door looks to the avenue
    showCard({ k: 'stupa', n, at: [t.x, G0 + 4.9, t.z], h: 15, el: 41, az: d * 46, fov: 34 });
  }
  function hideInfo() {
    info.hidden = true;
  }
  function showCard(s) {
    if (typeof s === 'string') s = SPOTS.find((q) => q.k === s);
    if (tour) endTour(false);
    if (pop) openPop(null);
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
    const t0 = Math.max(0, v.y < 0 ? (104 - o.y) / v.y : 0);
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
      if (d < bd) (bd = d), (best = { spot: s });
    }
    // walk the ray through the fields of stupas
    if (v.y < -0.02) for (let t = (G0 + 9.5 - o.y) / v.y, e = Math.min(bd, (G0 - o.y) / v.y + 1); t < e; t += 0.5) {
      if (t < 0) continue;
      const X = o.x + v.x * t, Yy = o.y + v.y * t, Z = o.z + v.z * t, w = Yy < G0 + 4 ? 2.3 : 1.5;
      const hit = STUPAS.find((q) => Math.abs(q.x - X) < w && Math.abs(q.z - Z) < w);
      if (hit) {
        (bd = t), (best = { stupa: hit.n });
        break;
      }
    }
    for (const t of nature.trees) ball(t.x, t.y + 9 * t.s, t.z, 4.6 * t.s, { tree: t });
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
    if (drag && (tour === 'cinema' || tour === 'pray')) endTour(false), rig.orbit({ target: rig.home.target.clone(), h: rig.home.h, el: Math.max(rig.cur.el, 0.4) }, 2);
  };
  rig.onDouble = () => tour === 'zen' || act.home();
  rig.onClick = (x, y) => {
    if (rig.fly || ['cinema', 'walk', 'lanes', 'pray', 'zen'].includes(tour)) return;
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
    else if (h.stupa) visitStupa(h.stupa);
    else if (h.monk) h.monk === crowd.ringer ? toll() : tours.monk(h.monk);
    else if (h.tree) {
      const t = h.tree;
      if (!stir) crowd.startle(t.x, t.y + 12 * t.s, t.z), audio.wings(t.x, t.y, t.z);
    } else if (h.spot) {
      if (card !== h.spot || info.hidden) showCard(h.spot);
      if (h.spot.k === 'bell') toll(false), wake();
      if (h.spot.k === 'plaza') crowd.fly(30, 24), audio.wings(0, 16, -14, 16);
    }
    sync();
  };
  window.addEventListener('resize', () => (resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('naypyidaw-quality');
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
  // doves rise from the plaza as the curtain opens
  setTimeout(() => crowd.fly(99, 34), 700);
  void mon.statue.refine().then(() => (renderer.shadowMap.needsUpdate = true)).catch((e) => console.warn('full sculpture not loaded', e));

  // small handle for debugging and automated checks
  window.diorama = { S, wx, set, act, sync, water, life, fx, crowd, mon, gifts, nature, visitStupa, tours, endTour, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, lm, pickAt, SPOTS, showCard, tour: () => tour, zen, exportGLB, models, sun, groundY, bankAt, wetAt, filmPose, STUPAS };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
