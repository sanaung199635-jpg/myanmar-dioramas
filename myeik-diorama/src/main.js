// Scene assembly, the clock, the tide and the weather, light, interaction, interface and main loop.
import * as THREE from 'three';
import { G } from './voxel.js';
import { buildTerrain, bakeGround, bakeRoofs, terrainY, groundY, isSolid, LO, HI, SEA, TIDE } from './terrain.js';
import { Sea } from './sea.js';
import { newLook, lookAtHour, keyLight, buildSky, makeEnv } from './sky.js';
import { Pipeline, QUALITY } from './pipeline.js';
import { Rig, filmPose, FILM_LEN, CUES } from './camera.js';
import { LightMap } from './lightmap.js';
import { buildPort, paintTown, PLAN } from './port.js';
import { buildNature } from './nature.js';
import { buildReef } from './reef.js';
import { Fauna } from './fauna.js';
import { Fleet } from './boats.js';
import { buildPearl, rollPearl, pearlKind, lustreName, Collection } from './pearl.js';
import { Crowd } from './people.js';
import { Fx } from './fx.js';
import { Ambience, MIX } from './audio.js';
import { exportGLB, download } from './export.js';
import { CARDS } from './cards.js';
import { tr, nextLang, onLang } from './i18n.js';
import { ISLES, HARBOR, REEF, WRECK, CAVE, LIGHTHOUSE } from './layout.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#stage');
const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const deg = Math.PI / 180;
const V3 = THREE.Vector3;
const myNum = (k) => String(k).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);
const phone = matchMedia('(pointer: coarse)').matches;
const L = () => tr([0, 1, 2]); // 0 zh, 1 en, 2 my

const bar = $('.bar span');
const note = $('#loading p');
const step = (p, text) => {
  bar.style.width = `${p}%`;
  note.textContent = tr(text);
  return new Promise((r) => setTimeout(r, 20));
};

/** coconuts that drop from a palm, roll down the sand and float away on the sea */
class Coconuts {
  constructor(scene, sea) {
    this.sea = sea;
    this.list = [];
    const g = new THREE.IcosahedronGeometry(0.42, 1);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#6b4a2a', roughness: 0.9, flatShading: true }), 24);
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'coconuts';
    scene.add(this.mesh);
    this.o = new THREE.Object3D();
  }
  drop(x, y, z) {
    if (this.list.length >= 24) this.list.shift();
    this.list.push({ p: new V3(x, y, z), v: new V3((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8), spin: new V3(), age: 0, wet: false });
  }
  update(dt) {
    const t = G.uTime.value, seaY = G.uSea.value;
    this.list.forEach((c, i) => {
      c.age += dt;
      const g = terrainY(c.p.x, c.p.z);
      if (c.p.y > seaY + 0.1 || g > seaY - 0.3) {
        c.v.y -= 18 * dt;
        c.p.addScaledVector(c.v, dt);
        const g2 = terrainY(c.p.x, c.p.z) + 0.4;
        if (c.p.y < g2) {
          c.p.y = g2;
          c.v.y = c.v.y < -3 ? c.v.y * -0.3 : 0;
          // roll down the slope
          const e = 0.8, sx = terrainY(c.p.x + e, c.p.z) - terrainY(c.p.x - e, c.p.z), sz = terrainY(c.p.x, c.p.z + e) - terrainY(c.p.x, c.p.z - e);
          c.v.x += -sx * 9 * dt, c.v.z += -sz * 9 * dt;
          c.v.x *= 1 - dt * 0.9, c.v.z *= 1 - dt * 0.9;
        }
        if (isSolid(c.p.x, c.p.z) && g2 > seaY) c.v.x *= -0.5, c.v.z *= -0.5;
      } else {
        // afloat: bob on the swell and drift with the wind
        if (!c.wet) (c.wet = true), this.sea.drop(c.p.x, c.p.z, 1.2, 0.6);
        c.p.y = this.sea.heightAt(c.p.x, c.p.z, t) - 0.1;
        c.v.x += (G.uWind.value.x * 0.3 - c.v.x) * dt * 0.5, c.v.z += (G.uWind.value.y * 0.3 - c.v.z) * dt * 0.5;
        const nx = c.p.x + c.v.x * dt, nz = c.p.z + c.v.z * dt;
        if (terrainY(nx, nz) > seaY - 0.2) c.v.multiplyScalar(-1);
        else (c.p.x = nx), (c.p.z = nz);
      }
      c.p.x = clamp(c.p.x, LO + 1, HI - 1), c.p.z = clamp(c.p.z, LO + 1, HI - 1);
      c.spin.x += c.v.z * dt * 2.4, c.spin.z -= c.v.x * dt * 2.4;
      this.o.position.copy(c.p), this.o.rotation.set(c.spin.x, 0, c.spin.z), this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();

  await step(6, ['托起翡翠海与群岛…', 'Raising the emerald sea and the islands…', 'မြနီလာပင်လယ်နှင့် ကျွန်းများကို တည်ဆောက်နေသည်…']);
  buildTerrain(scene, { paintAt: paintTown });
  await step(22, ['搭起渔港、高脚屋与灯塔…', 'Building the harbour, the stilt houses and the lighthouse…', 'ဆိပ်ကမ်း၊ ခြေတံရှည်အိမ်များနှင့် မီးပြတိုက်ကို ဆောက်နေသည်…']);
  const port = buildPort(scene);
  await step(36, ['种下椰林与雨林…', 'Planting palms and rainforest…', 'အုန်းပင်နှင့် မိုးသစ်တောကို စိုက်နေသည်…']);
  const nature = buildNature(scene, phone ? 0.6 : 1);
  await step(50, ['铺开珊瑚礁、沉船与珍珠养殖场…', 'Laying out the reef, the wreck and the pearl farm…', 'သန္တာကျောက်တန်း၊ သင်္ဘောပျက်နှင့် ပုလဲခြံကို ပြင်ဆင်နေသည်…']);
  const reef = buildReef(scene, phone ? 0.6 : 1);
  const pearl = buildPearl(scene);
  bakeGround();
  bakeRoofs(renderer, scene, ['house', 'stilt house', 'hall', 'store', 'yard', 'tea', 'fruit', 'baskets', 'restaurant', 'shelter', 'beach hut', 'pagoda', 'lookout']);
  await step(66, ['注入海水，放入鱼群、海龟与海豚…', 'Filling the sea with fish, turtles and dolphins…', 'ပင်လယ်ထဲသို့ ငါးများ၊ လိပ်များနှင့် လင်းပိုင်များ ထည့်နေသည်…']);
  const sea = new Sea(renderer, scene);
  const fauna = new Fauna(scene, sea, { dense: phone ? 0.5 : 1, anemones: reef.anemones });
  await step(80, ['船队出港，渔民与游客到来…', 'The fleet puts out; fishermen and visitors arrive…', 'လှေများ ထွက်ခွာ၍ တံငါသည်များနှင့် ခရီးသွားများ ရောက်လာသည်…']);
  const fleet = new Fleet(scene, sea);
  const fx = new Fx(scene, { trees: nature.trees, flowers: nature.flowers, eaves: [] });
  const crowd = new Crowd(scene, fx, { huts: nature.huts, loungers: nature.loungers });
  const nuts = new Coconuts(scene, sea);
  const audio = new Ambience();
  fauna.splash = (x, z, s) => {
    sea.drop(x, z, s * 1.4, 0.7);
    if (audio.on) audio.plash(x, z, 0.25 * s);
  };
  const sky = buildSky(scene);
  scene.getObjectByName('sky').layers.set(1);
  const lm = new LightMap(renderer, port.lights);
  scene.environment = makeEnv(renderer);
  const lod = [...(port.lod || []), ...nature.lod];
  await step(94, ['等待落日…', 'Waiting for the sunset…', 'နေဝင်ချိန်ကို စောင့်နေသည်…']);

  // ---------------------------------------------------------------- the lighthouse beam, the floes, a campfire
  const beam = new THREE.Group();
  {
    const g = new THREE.CylinderGeometry(7, 0.5, 90, 24, 1, true).rotateZ(-Math.PI / 2).translate(45, 0, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vX; void main(){ vX = position.x / 90.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vX; uniform float uA; void main(){ float k = clamp(1.0 - vX, 0.0, 1.0); gl_FragColor = vec4(vec3(1.0, 0.93, 0.72) * uA * k * k * 0.32, 1.0); }',
    });
    for (const s of [0, Math.PI]) {
      const c = new THREE.Mesh(g, m);
      c.rotation.y = s;
      c.layers.set(1);
      c.renderOrder = 4;
      beam.add(c);
    }
    beam.position.copy(port.lightTop);
    beam.userData.m = m;
    beam.name = 'lighthouse beam';
    scene.add(beam);
  }
  const floes = (() => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1), new THREE.MeshStandardMaterial({ color: '#eef6fb', roughness: 0.4 }), 90);
    mesh.name = 'ice floes';
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const list = [];
    for (let i = 0, t = 0; list.length < 90 && t < 5000; t++) {
      const x = LO + 10 + Math.random() * (HI - LO - 20), z = LO + 10 + Math.random() * (HI - LO - 20);
      if (terrainY(x, z) < SEA - TIDE - 2) list.push({ x, z, s: 1.2 + Math.random() * 3.2, r: Math.random() * 6, w: 0.6 + Math.random() * 0.7 });
    }
    return { mesh, list, o: new THREE.Object3D() };
  })();
  const fire = (() => {
    const h = nature.huts[0] || { x: ISLES.beach.x, z: ISLES.beach.z, r: 0, y: 3 };
    let x = h.x + Math.sin(h.r) * 9, z = h.z + Math.cos(h.r) * 9;
    for (let k = 9; k > 3 && terrainY(x, z) < SEA + TIDE + 0.3; k--) (x = h.x + Math.sin(h.r) * k), (z = h.z + Math.cos(h.r) * k);
    const y = terrainY(x, z), grp = new THREE.Group();
    const logs = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: '#5a3a22' }));
    const logs2 = logs.clone();
    logs2.rotation.y = Math.PI / 2;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 5), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.9 }));
    flame.position.y = 0.7;
    flame.layers.set(1);
    grp.add(logs, logs2, flame);
    grp.position.set(x, y + 0.15, z);
    grp.name = 'campfire';
    scene.add(grp);
    return { grp, flame, x, y, z };
  })();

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
  pipe.before = () => sea.reflect(camera);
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
    // the whole slab must fit above the dock on any screen shape
    const dockTop = $('#dock').getBoundingClientRect().top, dock = $('#dock').classList.contains('folded') ? 60 : clamp(h - dockTop + (h < 520 ? 4 : 20), 60, h * 0.46), top = Math.min(34, h * 0.05), free = h - dock - top;
    rig.home.h = Math.max((350 * h) / free, (w < h ? 500 : 440) * (h / w));
    rig.home.target.y = -10 - (rig.home.h * (dock - top)) / 2 / h / 0.8165;
    camera.aspect = w / h;
    if (atHome) {
      rig.cur.target.copy(rig.home.target);
      rig.cur.h = rig.goalH = rig.home.h;
    }
    pipe.resize(w, h);
    sea.resize(pipe.W, pipe.H);
    sky.uRes.value.set(w, h);
    rig.apply();
  }

  // ---------------------------------------------------------------- state
  const S = {
    hour: 18.5, speed: 0, paused: false, jump: null,
    wx: 'sun', bow: false, breeze: false,
    snow: 0, flakes: 0.6, depth: 0.6, wind: 0.35, floes: 0.4,
    clear: 0.7, wave: 0.35, seaCol: 'emerald',
    tideMode: 'auto', tide: 0.5, tideAmp: 1, tidePh: 1.2, tideSpeed: 0.35, tidePaused: false,
    glow: true, glowI: 0.75, glowR: 0.45, glowN: 0.6, glowCol: 'blue',
    helm: { f: 0, t: 0, stop: false },
  };
  const SEA_COLS = {
    shallow: { sh: '#91E6D0', dp: '#2ab8c4', abs: [0.05, 0.02, 0.016] },
    emerald: { sh: '#38CEBA', dp: '#12678C', abs: [0.075, 0.03, 0.024] },
    deep: { sh: '#20A8C0', dp: '#073D60', abs: [0.11, 0.045, 0.03] },
  };
  const GLOW_COLS = { blue: '#3fe8ff', green: '#5affb0', violet: '#b48aff', cyan: '#9ff8ff' };
  const cur = newLook();
  const wx = { snow: 0, rain: 0, cloud: 0, over: 0, fog: 0.2, wind: 0.6, bow: 0, cover: 0, night: 0, icy: 0, thick: 0, glow: 0, swell: 0.35, flash: 0, floes: 0, storm: 0 };
  const RATE = [0, 0.16, 0.45, 1];
  const COVER = [0, 0.62, 0.88, 1];
  let time = 0, quality = 'high', bowT = 0, quiet = false, boltT = 6;
  const look = { ao: 1, bloom: 0.3, exposure: 1, cold: 0, time: 0, dof: 0, focus: 1, light: sun };
  const tmpC = new THREE.Color(), tmpV = new V3();
  const st = { tint: new THREE.Color(), glowC: new THREE.Color() };
  const fogCol = new THREE.Color();
  const market = PLAN.big.find((b) => b.kind === 'hall');
  const keys = rig.keys, stick = { x: 0, y: 0 };
  let tour = null, followed = null;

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
    const W = S.wx, wet = W === 'rain' ? 0.45 : W === 'storm' ? 0.85 : W === 'tempest' ? 1.1 : 0;
    go('rain', wet, 0.4);
    go('storm', W === 'storm' ? 0.6 : W === 'tempest' ? 1 : 0, 0.35);
    go('snow', RATE[S.snow] * (0.35 + S.flakes * 1.1), 0.45);
    go('cloud', W === 'cloud' ? 1 : wet ? 0.8 : S.snow ? 0.5 : W === 'fog' ? 0.4 : 0.14, 0.35);
    go('over', Math.max(wet ? 0.5 + wx.storm * 0.4 : 0, [0, 0.42, 0.66, 0.84][S.snow], W === 'fog' ? 0.3 : 0, W === 'cloud' ? 0.3 : 0), 0.35);
    go('wind', 0.15 + S.wind * 1.4 + (S.breeze ? 0.7 : 0) + wx.storm * 1.2 + (S.snow === 3 ? 0.3 : 0), 0.4);
    go('swell', S.wave + wx.storm * 0.75 + (S.breeze ? 0.12 : 0), 0.3);
    go('fog', W === 'fog' ? 1.25 : 0.16 + Math.max(0, 1 - Math.abs(S.hour - 6) / 1.6) * 0.3 + wx.rain * 0.2, 0.3);
    if (bowT > 0) bowT -= night > 0.4 ? dt * 12 : dt;
    go('bow', (S.bow || bowT > 0) && wet === 0 ? 1 - night * 0.78 : 0, 0.4);
    go('glow', S.glow ? S.glowI * (0.25 + 0.75 * ease(night, 0.05, 0.6)) : 0, 0.5);
    go('floes', S.snow ? S.floes : 0, 0.12);
    // lightning in a storm
    if (wx.storm > 0.3 && (boltT -= dt) < 0) {
      boltT = (W === 'tempest' ? 2.5 : 5) + Math.random() * 8;
      wx.flash = 1;
      if (audio.on) audio.thunder(Math.random());
    }
    wx.flash = Math.max(0, wx.flash - dt * 2.6);
    G.uFlash.value = wx.flash > 0.5 ? wx.flash : wx.flash * Math.max(0, Math.sin(time * 90)) * 0.6;
    // snow builds up over 20-40 s and melts in about 20 s; never on the sea or under the eaves
    const cap = COVER[S.snow] * (0.3 + 0.7 * S.depth);
    if (wx.cover < cap) wx.cover = Math.min(cap, wx.cover + dt * (0.014 + 0.05 * Math.min(1, wx.snow)) * (wx.snow > 0.04 ? 1 : 0));
    else wx.cover = Math.max(cap, wx.cover - dt * (0.048 + wx.rain * 0.05));
    G.uSnow.value = wx.cover;
    go('thick', S.snow ? S.depth : wx.cover > 0.1 ? S.depth : 0, 1);
    G.uThick.value = wx.thick;
    const icy = ease(wx.cover, 0.3, 0.8);
    wx.icy += Math.sign(icy - wx.icy) * Math.min(Math.abs(icy - wx.icy), dt * (icy > wx.icy ? 0.045 : 0.06));
    G.uIcy.value = wx.icy;
    const damp = wet ? 1 : S.snow === 0 && wx.cover > 0.05 ? 0.5 : 0;
    G.uWet.value += (damp - G.uWet.value) * (1 - Math.exp(-dt * (damp > G.uWet.value ? 0.3 : 0.12)));
    G.uCloudy.value = clamp(wx.cloud * 1.15 - 0.1, 0, 1) * (1 - wx.over * 0.6) * (1 - night * 0.6);
    const wa = -0.6 + Math.sin(time * 0.05) * 0.25;
    const gust = wx.wind * (0.85 + 0.3 * Math.sin(time * 0.43) * Math.sin(time * 0.19));
    G.uWind.value.set(Math.cos(wa) * gust, Math.sin(wa) * gust);

    // ---- the tide: an automatic cycle, or held high or low
    if (S.tideMode === 'auto' && !S.tidePaused) S.tidePh += dt * S.tideSpeed * 0.12;
    const want = S.tideMode === 'high' ? 1 : S.tideMode === 'low' ? 0 : 0.5 + 0.5 * Math.sin(S.tidePh);
    S.tide += (want - S.tide) * Math.min(1, dt * (S.tideMode === 'auto' ? 3 : 0.25));
    G.uSea.value = SEA + (S.tide - 0.5) * 2 * TIDE * S.tideAmp;
    sea.u.uAmp.value = 0.12 + wx.swell * 1.3;
    sea.u.uChop.value = Math.min(1, wx.swell * 0.6 + wx.storm * 0.3);

    // ---- light
    const over = wx.over, cam = rig.cur;
    const near = cam.h * Math.max(1, camera.aspect) * 0.8, inside = rig.mode === 'walk' || rig.mode === 'lookout' || rig.mode === 'dive';
    const ext = rig.mode === 'walk' || rig.mode === 'dive' ? 70 : near > 130 || rig.mode === 'film' || rig.mode === 'lookout' ? 246 : near > 62 ? 130 : 70;
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 900 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = ext * 0.0019;
    }
    const dir = tmpV.copy(sun.position).normalize();
    pipe.fogU.uSunDir.value.copy(dir);
    sky.uSun.value.copy(dir);
    sea.u.uSunV.value.copy(dir);
    const tx = ext > 200 ? 0 : clamp(cam.target.x, LO, HI), tz = ext > 200 ? 0 : clamp(cam.target.z, LO, HI), ty = ext > 200 ? 0 : clamp(cam.target.y, -20, 40);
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
    const E = G.uE.value, flick = 0.96 + 0.04 * Math.sin(time * 5.1) * Math.sin(time * 3.3), eye = inside || rig.mode === 'film' ? 0.6 : 1;
    E[1] = (0.35 + cur.lamp * 2.4 * eye + over * 0.5) * flick;
    E[2] = cur.win * 1.7 + over * 0.35;
    E[3] = cur.temple * 1.1 + over * 0.3;
    E[4] = 0.2 + wx.glow * 1.6 + night * 0.4; // corals and jellyfish glow in the dark
    E[5] = 2.6;
    E[6] = 0.9;
    G.uLampPow.value = (cur.lamp + over * 0.12) * (1 - wx.cover * 0.34);
    G.uFlood.value = cur.flood;

    // ---- the water: daylight in it, its colour, its clarity, the glowing night
    const day = clamp(cur.sunI * key * 0.22 + cur.hemiI * 0.35, 0.12, 1.2) * (1 - over * 0.35);
    G.uWaterL.value = day;
    const SC = SEA_COLS[S.seaCol];
    G.uShallow.value.set(SC.sh).multiply(tmpC.copy(cur.tint)).multiplyScalar(0.5);
    G.uDeepC.value.set(SC.dp).multiply(tmpC.copy(cur.tint)).multiplyScalar(0.55);
    const cl = 0.3 + (1 - S.clear) * 1.6 + wx.storm * 0.8;
    G.uAbs.value.set(...SC.abs).multiplyScalar(cl);
    G.uCaus.value = key * (1 - night) * (1 - over * 0.6);
    G.uGlow.value = wx.glow;
    st.glowC.set(GLOW_COLS[S.glowCol]);
    sea.u.uGlowC.value.copy(st.glowC);
    sea.u.uGlowR.value = 2 + S.glowR * 16;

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
    sky.uMeteor.value = S.hour > 21 || S.hour < 4.5 ? 1 : 0.25 * night;
    sky.uPersp.value = ease(cam.fov, 26, 42);
    sky.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    G.uSkyC.value.copy(cur.mid).multiplyScalar(0.5 + 0.5 * (1 - over));
    sea.u.uSky.value.copy(cur.water).lerp(cur.mid, 0.4).lerp(tmpC.copy(cur.mid).multiplyScalar(0.7), over * 0.6);
    sea.u.uGlint.value.copy(cur.glint).multiplyScalar((1 - over * 0.8) * (0.45 + 0.55 * (1 - night)));
    sea.u.uRainW.value = Math.min(1, wx.rain);
    sea.u.uMoon.value = cur.moon;
    fogCol.copy(cur.mist).lerp(tmpC.set('#c9d5e8').multiplyScalar(1 - night * 0.74), over * 0.55);
    fogCol.lerp(tmpC.set('#f2f6fa').multiplyScalar(1 - night * 0.62), 0.35 * (1 - night) * (1 - dark));
    fogCol.lerp(tmpC.set('#5a6573').multiplyScalar(1 - night * 0.7), dark * 0.7);
    const f = pipe.fogU;
    f.uMistCol.value.copy(fogCol);
    f.uSunCol.value.copy(sun.color).multiplyScalar(0.3 * Math.min(1.3, cur.sunI * 0.28) * beamK);
    f.uMist.value = wx.fog * 0.6;
    f.uHaze.value = cur.haze * 0.6 + Math.min(1, wx.snow) * 0.4 + wx.rain * 0.3 + wx.storm * 0.3;
    f.uMoat.value = Math.min(1.2, wx.fog) * 0.9 + wx.rain * 0.1; // the sea fog lies on the water
    f.uHill.value = 0.35 + wx.fog * 0.5;
    f.uSea.value = 0;
    f.uSeaY.value = G.uSea.value;
    f.uShaft.value = cur.shaft * (1 - over);
    f.uFocus.value.copy(cam.target);

    // ---- the lighthouse sweeps at night, in fog and in storms
    const lit = clamp(Math.max(night * 1.4 - 0.1, wx.fog * 0.6, wx.storm * 0.8, cur.lamp * 0.8), 0, 1);
    beam.rotation.y = time * 0.7;
    beam.userData.m.uniforms.uA.value = lit * (1 + wx.fog * 0.6);
    beam.visible = lit > 0.02;

    // ---- movers
    const hour = S.hour;
    S.helm.f = 0, S.helm.t = 0, S.helm.stop = false;
    if (tour === 'drive') {
      S.helm.f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - stick.y;
      S.helm.t = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + stick.x;
      S.helm.stop = keys.has(' ');
    }
    fleet.update(dt, hour, { helm: S.helm, storm: wx.storm > 0.4 });
    lm.begin();
    fleet.lamps(lm, Math.max(night, over * 0.6));
    // the beam's spot travels over the sea; the campfire glows
    if (lit > 0.05) for (const s of [0, Math.PI]) {
      const a = beam.rotation.y + s;
      for (const d of [22, 46]) lm.add(port.lightTop.x + Math.cos(a) * d, port.lightTop.z - Math.sin(a) * d, 8 + d * 0.2, 0.5 * lit, 0.45 * lit, 0.3 * lit, 0);
    }
    const fireOn = clamp((night - 0.2) * 2, 0, 1) * (1 - Math.min(1, wx.rain * 2)) * (1 - Math.min(1, wx.cover * 2));
    fire.grp.visible = fireOn > 0.05;
    if (fire.grp.visible) {
      fire.flame.scale.set(1, 0.8 + Math.sin(time * 9) * 0.15 + Math.sin(time * 13) * 0.1, 1);
      lm.add(fire.x, fire.z, 7, 0.9 * fireOn, 0.5 * fireOn, 0.15 * fireOn, 0);
    }
    lm.render();
    const flies = cur.flies * (1 - Math.min(1, wx.rain + wx.cover * 1.4));
    Object.assign(st, {
      snow: Math.min(1, wx.snow) * (1 - G.uUnder.value), flake: 1.05, rain: Math.min(1, wx.rain) * (1 - G.uUnder.value), cloud: wx.cloud, wind: wx.wind, bow: wx.bow, camAz: cam.az, px: cam.h / view.h,
      flies, swarm: 0.4, ice: wx.icy, drip: 0, pollen: cur.shaft * (1 - over) * (1 - night) * 0.6,
      wings: clamp((hour - 6.2) * 1.5, 0, 1) * clamp((18.3 - hour) * 1.5, 0, 1) * (1 - Math.min(1, wx.rain * 1.5 + wx.cover * 1.6)),
      glow: Math.min(1, wx.glow * 1.3) * clamp(night * 1.6, 0.15, 1), glowN: S.glowN, glowR: 1 + S.glowR * 14,
    });
    st.tint.copy(cur.tint).multiplyScalar((1 - over * 0.1) * (1 - night * 0.12));
    fx.update(dt, st);
    crowd.update(dt, time, { hour, night, rain: Math.min(1, wx.rain), snow: Math.min(1, wx.snow), thick: wx.thick, wind: wx.wind });
    fauna.follow(fleet.player || followBoat());
    fauna.update(dt, time, {});
    pearl.update(dt, time, sea);
    nuts.update(dt);
    sea.simulate(dt, Math.min(1.2, wx.rain));
    nature.drifts.visible = wx.cover > 0.2;
    // ice floes drift on a winter sea
    const nf = Math.round(floes.list.length * wx.floes);
    floes.mesh.count = nf;
    for (let i = 0; i < nf; i++) {
      const q = floes.list[i];
      q.x += G.uWind.value.x * dt * 0.3 * q.w, q.z += G.uWind.value.y * dt * 0.3 * q.w;
      if (q.x > HI - 4) q.x = LO + 4;
      if (q.x < LO + 4) q.x = HI - 4;
      if (q.z > HI - 4) q.z = LO + 4;
      if (q.z < LO + 4) q.z = HI - 4;
      const melt = Math.min(1, wx.floes * 2) * (terrainY(q.x, q.z) < G.uSea.value - 0.5 ? 1 : 0);
      floes.o.position.set(q.x, sea.heightAt(q.x, q.z, time) + 0.02, q.z);
      floes.o.rotation.set(0, q.r, 0);
      floes.o.scale.set(q.s * melt + 0.001, 1, q.s * 0.7 * melt + 0.001);
      floes.o.updateMatrix();
      floes.mesh.setMatrixAt(i, floes.o.matrix);
    }
    floes.mesh.instanceMatrix.needsUpdate = true;
    const p = camera.position;
    G.uUnder.value = p.y < sea.heightAt(p.x, p.z, time) - 0.05 && Math.abs(p.x) < 159.5 && Math.abs(p.z) < 159.5 ? 1 : 0;

    // ---- sound follows the camera
    if (audio.on) {
      const dd = Math.min(rig.dist, cam.h * 0.55), t = cam.target, k = dd / rig.dist, m = camera.matrixWorld.elements;
      const ear = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k, rx: m[0], rz: m[2] };
      audio.update(dt, { hour, night, rain: Math.min(1, wx.rain), wind: wx.wind, snow: Math.min(1, wx.snow), wave: wx.swell, under: G.uUnder.value > 0.5, ear, surf: nearestShore(ear.x, ear.z), market: [market.x, 2, market.z], fire: [fire.x, fire.y, fire.z], boats: fleet.boats });
    }

    // ---- detail where it shows
    const px = view.h / (2 * Math.tan((camera.fov * deg) / 2)), lim = pipe.q.lod * (view.h / 1080);
    for (const l of lod) {
      const dl = Math.max(1, l.c.distanceTo(camera.position) - l.r);
      const hi = px / dl > lim * (l.hi.visible ? 0.92 : 1);
      if (hi !== l.hi.visible) (l.hi.visible = hi), (l.lo.visible = !hi);
    }
    look.ao = 0.95 - Math.min(0.4, wx.fog * 0.15);
    look.bloom = (cur.bloom + Math.min(1, wx.snow) * 0.03 + wx.glow * night * 0.12) * (eye < 1 ? 0.7 : 1);
    look.exposure = cur.exp * (1 + over * 0.08 - wx.storm * 0.22) * (1 + G.uUnder.value * 0.15);
    look.cold = Math.min(1, wx.cover * 0.75 + wx.rain * 0.25);
    look.time = time;
    look.focus = rig.dist;
    look.dof = rig.mode === 'film' ? 2.6 : inside ? 1 : 2.2;
  }
  /** points along the beaches, for the sound of the surf */
  const shore = [];
  for (let z = LO + 4; z < HI; z += 6) for (let x = LO + 4; x < HI; x += 6) {
    const h = terrainY(x, z);
    if (h > SEA - 1.5 && h < SEA + 1.5) shore.push([x, z]);
  }
  function nearestShore(x, z) {
    let b = shore[0] || [0, 0], bd = 1e9;
    for (const q of shore) {
      const d = (q[0] - x) ** 2 + (q[1] - z) ** 2;
      if (d < bd) (bd = d), (b = q);
    }
    return b;
  }
  const followBoat = () => (['boat', 'tour', 'sail', 'fish'].includes(tour) ? followed : null);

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
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', !!on);
  };
  const acts = (k) => $$(`[data-act="${k}"]`);
  const VIEWS = ['reef', 'isles', 'beach', 'market', 'bird', 'side', 'tower', 'stroll', 'whale', 'drive', 'sail', 'tour', 'fish'];
  const SLIDERS = { clear: 'clear', wave: 'wave', wind: 'wind', wind2: 'wind', wind3: 'wind', tideAmp: 'tideAmp', tideSpeed: 'tideSpeed', flakes: 'flakes', depth: 'depth', floes: 'floes', glowI: 'glowI', glowR: 'glowR', glowN: 'glowN' };
  function sync() {
    const goal = S.jump ? S.jump.to : S.hour;
    $$('[data-hour], [data-tick]').forEach((b) => press(b, Math.abs((b.dataset.hour || b.dataset.tick) - goal) < 0.4));
    const stormy = S.wx === 'rain' || S.wx === 'storm' || S.wx === 'tempest';
    $$('[data-wx]').forEach((b) => {
      const k = b.dataset.wx;
      press(b, k === 'bow' ? S.bow : k === 'breeze' ? S.breeze : k === 'snow' ? S.snow > 0 : b.closest('.tools') && k === 'rain' ? stormy : S.wx === k);
    });
    $$('[data-snow]').forEach((b) => press(b, +b.dataset.snow === S.snow));
    $$('[data-tide]').forEach((b) => press(b, b.dataset.tide === S.tideMode && !(b.dataset.tide === 'auto' && S.tidePaused)));
    $$('[data-tidep]').forEach((b) => press(b, S.tidePaused));
    $$('[data-sea]').forEach((b) => press(b, b.dataset.sea === S.seaCol));
    $$('[data-gcol]').forEach((b) => press(b, b.dataset.gcol === S.glowCol));
    $$('[data-q]').forEach((b) => press(b, b.dataset.q === quality));
    const A = { glow: S.glow, rotate: rig.auto, mute: !audio.on, full: !!document.fullscreenElement, cinema: tour === 'cinema', dolphins: tour === 'dolphin', turtles: tour === 'turtle', dive: tour === 'dive' };
    for (const k of VIEWS) A[k] = tour === k;
    for (const k in A) acts(k).forEach((b) => press(b, A[k]));
    press($('[data-pop="snow"]'), S.snow > 0);
    press($('[data-pop="sound"]'), audio.on);
    press($('[data-pop="weather"]'), S.wx !== 'sun' || S.breeze || S.bow);
    press($('[data-pop="glow"]'), S.glow);
    press($('[data-pop="sea"]'), S.tideMode !== 'auto' || S.tidePaused);
    press($('[data-pop="view"]'), ['reef', 'isles', 'beach', 'market', 'bird', 'side', 'tower', 'stroll', 'whale'].includes(tour));
    press($('[data-pop="boats"]'), ['drive', 'sail', 'tour', 'fish', 'boat'].includes(tour));
    press($('[data-pop="pearl"]'), tour === 'pearl');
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
    $('#pcount').textContent = tr([`已收藏 ${box.length} 颗珍珠`, `${box.length} pearls collected`, `ပုလဲ ${myNum(box.length)} လုံး စုဆောင်းပြီး`]);
  }
  let pop = null;
  function openPop(k) {
    pop = k;
    $$('.pop').forEach((p) => (p.hidden = p.id !== `pop-${k}`));
    document.body.classList.toggle('pop-open', !!k);
    if (!k) return;
    if (view.w <= 640) hideInfo();
    if (k === 'box') fillBox();
    const p = $(`#pop-${k}`), src = $(`[data-pop="${k}"]`) || $('[data-pop="pearl"]'), r = src.getBoundingClientRect(), d = $('#dock').getBoundingClientRect();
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
  onLang(() => {
    if (leaveT) leave.textContent = tr(leaveT);
    fillCard();
    setSpeed(+$('#speed').value);
    if (pop === 'box') fillBox();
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
  const WX_SAY = {
    sun: ['天空放晴，海面一片碧蓝', 'The sky clears over a blue sea', 'ကောင်းကင် ကြည်လင်လာပြီ'],
    cloud: ['云层堆起，海面暗了下来', 'Clouds pile up and the sea darkens', 'တိမ်များ ထူလာသည်'],
    fog: ['海雾从海面漫上群岛', 'Sea fog creeps over the islands', 'ပင်လယ်မြူ ကျွန်းများပေါ် ဖုံးလာသည်'],
    rain: ['小雨落在海面上', 'A light rain on the sea', 'ပင်လယ်ပေါ် မိုးဖွဲဖွဲရွာသည်'],
    storm: ['雷雨来了，渔船陆续回港', 'Thunder and rain: the boats head home', 'မိုးကြိုးမိုးသက်၊ လှေများ ဆိပ်ကမ်းသို့ ပြန်လာကြသည်'],
    tempest: ['暴风雨！巨浪拍打海岸', 'A tempest: great waves pound the shore', 'မုန်တိုင်း၊ လှိုင်းကြီးများ ကမ်းကို ရိုက်ခတ်နေသည်'],
  };
  function calmSky() {
    Object.assign(S, { snow: 0, wx: 'sun', bow: false, breeze: false });
    bowT = 0;
    fleet.recall(false);
  }
  const set = {
    hour(h, dur) {
      const d = (h - S.hour + 24) % 24;
      if (d < 0.02) return;
      S.jump = { from: S.hour, to: h, d, t: 0, dur: dur ?? 1.6 + d * 0.16 };
    },
    snow(n) {
      S.snow = n;
      if (n && S.wx !== 'sun' && S.wx !== 'cloud' && S.wx !== 'fog') (S.wx = 'cloud'), fleet.recall(false);
      if (n) (S.bow = false), (bowT = 0);
      toast([
        ['雪停了，积雪慢慢融化', 'The snow has stopped and is melting', 'နှင်းရပ်ပြီ၊ အရည်ပျော်နေသည်'],
        ['热带海岛飘起了小雪', 'Light snow over the tropical islands', 'အပူပိုင်းကျွန်းများပေါ် နှင်းဖွဲဖွဲကျ'],
        ['中雪纷飞，椰林渐白', 'Snow falling, the palms turning white', 'နှင်းကျ၍ အုန်းပင်များ ဖြူလာသည်'],
        ['暴雪覆盖群岛，海上漂起浮冰', 'A blizzard: ice floats on the sea', 'နှင်းမုန်တိုင်း၊ ပင်လယ်ပေါ် ရေခဲများ မျောနေသည်'],
      ][n]);
    },
    wx(k) {
      if (k === 'bow') {
        S.bow = !S.bow;
        bowT = 0;
        if (S.bow) {
          if (S.wx === 'rain' || S.wx === 'storm' || S.wx === 'tempest') (S.wx = 'sun'), fleet.recall(false);
          toast(daylight() ? ['彩虹跨过群岛', 'A rainbow arches over the islands', 'ကျွန်းများပေါ် သက်တံ'] : ['夜里的月虹，颜色较淡', 'A pale moonbow', 'လရောင်သက်တံ']);
        }
        return;
      }
      if (k === 'breeze') {
        S.breeze = !S.breeze;
        if (S.breeze) toast(['海风吹起，椰叶摇动，海浪变大', 'The sea wind rises: palms sway, waves grow', 'ပင်လယ်လေ တိုက်လာ၍ လှိုင်းကြီးလာသည်']);
        return;
      }
      if (k === 'snow') return set.snow(S.snow ? 0 : 2);
      const was = S.wx, wasWet = was === 'rain' || was === 'storm' || was === 'tempest';
      if (k === 'rain' && wasWet) k = 'sun';
      if (k === was && k !== 'sun') k = 'sun';
      if (wasWet && k === 'sun' && daylight()) (bowT = 45), toast(['雨停了，海上出现彩虹', 'The rain has passed: a rainbow over the sea', 'မိုးစဲပြီ၊ ပင်လယ်ပေါ် သက်တံ']);
      else toast(WX_SAY[k]);
      S.wx = k;
      if (k !== 'sun' && k !== 'cloud' && k !== 'fog') (S.snow = 0), (S.bow = false), (bowT = 0);
      if (k === 'sun') S.snow = 0;
      fleet.recall(k === 'storm' || k === 'tempest');
    },
    tide(k) {
      const ph = () => Math.asin(clamp(S.tide * 2 - 1, -1, 1));
      if (k === 'pause') {
        S.tidePaused = !S.tidePaused;
        if (S.tideMode !== 'auto') (S.tideMode = 'auto'), (S.tidePh = ph());
        return;
      }
      if (S.tideMode !== 'auto' && k === 'auto') S.tidePh = ph();
      S.tideMode = k;
      S.tidePaused = false;
      if (k === 'high') toast(['涨潮了，海水漫上沙滩', 'The tide comes in over the sand', 'ဒီရေတက်လာပြီ']);
      if (k === 'low') toast(['退潮了：沙洲露出，螃蟹和海星出来了', 'Low tide: sandbars appear, crabs and starfish come out', 'ဒီရေကျပြီ၊ သဲသောင်များ ပေါ်လာ၍ ဂဏန်းများ ထွက်လာသည်']);
      if (k === 'auto') toast(['潮汐自动涨落', 'The tide rises and falls by itself', 'ဒီရေ အလိုအလျောက် အတက်အကျ']);
    },
    quality(q) {
      quality = q;
      const Q = QUALITY[q];
      pipe.setQuality(Q);
      [sea.scale, sea.every] = { low: [0.3, 2], mid: [0.4, 1], high: [0.5, 1], ultra: [0.75, 1] }[q];
      sea.resize(pipe.W, pipe.H);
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
        localStorage.setItem('myeik-quality', q);
      } catch (e) { /* private mode */ }
    },
  };

  // ---------------------------------------------------------------- tours
  const leave = $('#leave');
  let leaveT = null;
  function enter(k, label, pad = false) {
    endTour(false);
    tour = k;
    rig.auto = false;
    hideInfo();
    openPop(null);
    leaveT = label;
    leave.textContent = tr(label);
    leave.hidden = false;
    $('#pad').hidden = !pad;
    $('#pad').dataset.mode = k;
    document.body.classList.toggle('film', k === 'cinema');
    sync();
  }
  function endTour(back = true) {
    if (fleet.player) {
      const b = fleet.player;
      fleet.take(null);
      b.state = 'wait';
      fleet.go(b, b.home, () => ((b.state = 'moored'), (b.yaw = b.home[2])));
    }
    tour = null;
    followed = null;
    leave.hidden = true;
    $('#pad').hidden = true;
    stick.x = stick.y = 0;
    rig.stick = null;
    rig.rise = rig.sink = false;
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
  /** keep the camera on something that moves */
  function chase(k, label, subject, o) {
    enter(k, label, o.pad);
    const pos = new V3();
    rig.follow(() => {
      const s = subject();
      return { pos: pos.set(s.x, s.y + (o.lift ?? 1), s.z), yaw: s.yaw };
    }, { h: o.h * tall(), el: o.el * deg, az: o.az ?? 0.4, fov: o.fov ?? 42, chase: o.chase ?? true }, 2.6);
  }
  /** the nearest spot of open water, deep enough to float in with room all round */
  function openWater(x0, z0) {
    for (let r = 0; r < 60; r += 2) for (let a = 0; a < 6.28; a += r ? 1.2 / r : 7) {
      const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, fl = terrainY(x, z), y = Math.min(G.uSea.value - 2.2, fl + 4);
      if (y - fl < 3 || isSolid(x, z)) continue;
      let ok = true;
      for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) if (terrainY(x + dx, z + dz) > y - 1.5 || isSolid(x + dx, z + dz)) ok = false;
      if (ok) return { x, y, z };
    }
    return { x: x0, y: Math.max(terrainY(x0, z0) + 3, G.uSea.value - 5), z: z0 };
  }
  const boatPose = (b) => () => ({ x: b.x, y: b.g.position.y, z: b.z, yaw: b.yaw });
  const animalPose = (a) => () => ({ x: a.p.x, y: a.p.y, z: a.p.z, yaw: a.yaw });
  const tours = {
    reef: () => visit('reef', ['离开珊瑚礁', 'Leave the reef', 'သန္တာကျောက်တန်းမှ ထွက်ရန်'], [REEF.x, -4, REEF.z], 62, 38, 30, 2.8, 40),
    isles: () => visit('isles', ['离开雨林岛', 'Leave the islands', 'ကျွန်းများမှ ထွက်ရန်'], [ISLES.forest.x, 12, ISLES.forest.z], 150, 30, -40, 2.8, 36),
    beach: () => visit('beach', ['离开海滩', 'Leave the beach', 'ကမ်းခြေမှ ထွက်ရန်'], [ISLES.beach.x, 2, ISLES.beach.z], 80, 26, 200, 2.8, 40),
    market: () => visit('market', ['离开海鲜市场', 'Leave the market', 'ဈေးမှ ထွက်ရန်'], [market.x, 2, market.z], 30, 30, 40, 2.6, 40),
    bird: () => visit('bird', ['离开鸟瞰', 'Leave the bird view', 'အပေါ်စီးမြင်ကွင်းမှ ထွက်ရန်'], [0, -6, 0], (rig.home.h * 1.04) / tall(), 70, 0, 2.8),
    side: () => visit('side', ['离开海洋剖面', 'Leave the cross-section', 'ပင်လယ်ဖြတ်ပိုင်းမှ ထွက်ရန်'], [0, -24, 0], rig.home.h * 0.62, 3.5, 12, 3, 30),
    tower() {
      enter('tower', ['走下灯塔 · 拖动环顾', 'Climb down · drag to look round', 'မီးပြတိုက်မှ ဆင်းရန်']);
      const t = port.lightTop, yaw = Math.atan2(HARBOR.x - t.x, HARBOR.z - t.z);
      rig.first('lookout', { x: t.x + Math.sin(yaw) * 2.6, y: t.y + 0.6, z: t.z + Math.cos(yaw) * 2.6, yaw, pitch: -0.12 }, null, 3.2);
    },
    stroll() {
      enter('stroll', hint(['退出漫步 · 拖动转头，摇杆行走', '退出漫步 · WASD 行走，Shift 快走，拖动转头'], ['Stop walking · drag to look, stick to move', 'Stop walking · WASD to move, Shift to hurry, drag to look'], ['ထွက်ရန် · ဆွဲ၍ ကြည့်ပါ', 'ထွက်ရန် · WASD ဖြင့် လျှောက်ပါ']), true);
      keys.clear();
      const h = nature.huts[1] || nature.huts[0];
      rig.first('walk', { x: h.x + Math.sin(h.r) * 6, z: h.z + Math.cos(h.r) * 6, y: 0, yaw: h.r + 1.2, pitch: 0.02 }, null, 3.6);
    },
    whale() {
      const a = fauna.kinds.whale.list[0];
      chase('whale', ['停止跟随鲸鲨', 'Stop following the whale shark', 'ဝေလငါးမန်း နောက်လိုက်ခြင်း ရပ်ရန်'], animalPose(a), { h: 26, el: 14, lift: 1, fov: 46 });
      showAnimal('whale', a);
    },
    turtle(a) {
      a ||= fauna.nearestOf('turtle', rig.cur.target.x, rig.cur.target.y, rig.cur.target.z);
      chase('turtle', ['停止跟随海龟', 'Stop following the turtle', 'လိပ် နောက်လိုက်ခြင်း ရပ်ရန်'], animalPose(a), { h: 9, el: 18, lift: 0.4, fov: 46 });
      showAnimal('turtle', a);
    },
    dolphin() {
      const a = fauna.kinds.dolphin.list[0];
      chase('dolphin', ['停止跟随海豚', 'Stop following the dolphins', 'လင်းပိုင် နောက်လိုက်ခြင်း ရပ်ရန်'], () => ({ x: fauna.pod.c.x, y: G.uSea.value, z: fauna.pod.c.z, yaw: a.yaw }), { h: 34, el: 22, lift: 0, fov: 44 });
      fauna.show(3);
      wake();
      setTimeout(() => audio.on && audio.dolphin(fauna.pod.c.x, fauna.pod.c.z), 600);
      toast(['海豚群跃出水面！', 'The dolphins leap from the sea!', 'လင်းပိုင်အုပ် ရေပေါ်သို့ ခုန်တက်လာပြီ']);
    },
    dive(at) {
      enter('dive', hint(['结束潜水 · 拖动转头，按钮上浮下潜', '结束潜水 · WASD 游动，空格上浮，Shift 下潜，E 互动，Esc 退出'], ['Surface · drag to look, buttons to rise and sink', 'Surface · WASD to swim, Space up, Shift down, E to interact, Esc to leave'], ['ရေပေါ်တက်ရန် · ဆွဲ၍ ကြည့်ပါ', 'ရေပေါ်တက်ရန် · WASD ကူး၊ Space တက်၊ Shift ဆင်း၊ E']), true);
      keys.clear();
      rig.stick = stick;
      const want = at || { x: REEF.x - REEF.r - 2, z: REEF.z + 8, yaw: Math.PI / 2 };
      const p = openWater(want.x, want.z);
      const yaw = at ? want.yaw : Math.atan2(REEF.x - p.x, REEF.z - p.z);
      rig.first('dive', { x: p.x, z: p.z, y: p.y, yaw, pitch: -0.1 }, null, 3.2);
      toast(['潜入海底：靠近贝壳或动物按 E', 'Under the sea: press E near a shell or an animal', 'ရေအောက်သို့ ရောက်ပြီ၊ ခရု သို့မဟုတ် သတ္တဝါအနီးတွင် E ကိုနှိပ်ပါ']);
    },
    drive() {
      const b = fleet.boats.find((q) => q.type === 'speed') || fleet.boats[0];
      chase('drive', hint(['靠岸停船 · 摇杆驾驶', '靠岸停船 · WASD 驾驶，空格停船'], ['Moor the boat · steer with the stick', 'Moor the boat · WASD to steer, Space to stop'], ['လှေရပ်ရန် · လက်တံဖြင့် မောင်းပါ', 'လှေရပ်ရန် · WASD ဖြင့် မောင်းပါ']), boatPose(b), { h: 22, el: 16, lift: 1.5, fov: 46, pad: true });
      fleet.take(b);
      followed = b;
      toast(['你掌舵了！小心别撞上码头和礁石', "You're at the helm: mind the piers and the rocks", 'သင် လှေမောင်းနေပြီ၊ ဆိပ်ခံတံတားနှင့် ကျောက်များကို သတိထားပါ']);
    },
    sail() {
      const b = fleet.boats.find((q) => q.type === 'sail');
      chase('sail', ['结束帆船旅行', 'End the sailing trip', 'ရွက်လှေခရီး ပြီးဆုံးရန်'], boatPose(b), { h: 30, el: 14, lift: 3, fov: 44 });
      followed = b;
      const route = [...fleet.loop, fleet.loop[0]];
      let i = 0;
      const next = () => (++i < route.length ? fleet.go(b, route[i], next) : ((b.state = 'wait'), (b.rest = 300)));
      fleet.go(b, route[0], next);
      b.state = 'cruise';
      toast(['扬帆起航，环游群岛', 'Sails up: a trip round the islands', 'ရွက်တိုက်၍ ကျွန်းများကို ပတ်လည်သွားမည်']);
    },
    tour() {
      const b = fleet.boats.find((q) => q.tour && q.state !== 'moored' && q.state !== 'wait') || fleet.boats.find((q) => q.tour);
      chase('tour', ['离开游船', 'Leave the tour boat', 'ခရီးသွားလှေမှ ထွက်ရန်'], boatPose(b), { h: 28, el: 16, lift: 2, fov: 44 });
      followed = b;
      if (b.state === 'moored' || b.state === 'wait') (b.rest = 0), (b.state = 'wait'), fleet.plan(b, 12);
      toast(['乘游船环岛观光', 'On the tour boat round the islands', 'ခရီးသွားလှေဖြင့် ကျွန်းပတ်']);
    },
    fish() {
      const b = fleet.boats.find((q) => q.type === 'trawler' && q.state === 'moored') || fleet.boats.find((q) => q.type === 'trawler');
      chase('fish', ['离开渔船', 'Leave the fishing boat', 'ငါးဖမ်းလှေမှ ထွက်ရန်'], boatPose(b), { h: 26, el: 16, lift: 2, fov: 44 });
      followed = b;
      const gr = fleet.grounds[Math.floor(Math.random() * fleet.grounds.length)];
      fleet.go(b, gr, () => ((b.state = 'fishing'), (b.until = (S.hour + 1.5) % 24)));
      toast(['跟着渔船出海捕鱼', 'Out to the fishing grounds with a trawler', 'ငါးဖမ်းလှေနှင့်အတူ ပင်လယ်ထွက်']);
    },
    boat(b) {
      chase('boat', ['离开这条船', 'Leave this boat', 'ဤလှေမှ ထွက်ရန်'], boatPose(b), { h: 20 + b.T.L * 1.5, el: 16, lift: 1.5, fov: 44 });
      followed = b;
    },
    cinema() {
      enter('cinema', ['退出电影模式', 'Leave the film', 'ရုပ်ရှင်ပုံစံမှ ထွက်ရန်']);
      calmSky();
      S.glow = true;
      set.hour(5.8, 2.4);
      // the light of each act
      const H = [[0, 5.8], [CUES.port, 7.4], [CUES.pearl, 10.5], [CUES.dolphins, 15.2], [CUES.dusk, 17.4], [CUES.night, 18.9], [CUES.night + 6, 21], [FILM_LEN, 21.6]];
      let leapt = false;
      const pod = fauna.pod.c;
      rig.film((t) => {
        if (!S.jump && t > 0) {
          let i = 0;
          while (i < H.length - 2 && H[i + 1][0] < t) i++;
          const [a, b] = [H[i], H[i + 1]];
          S.hour = a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
        }
        // the dolphins come to their mark for their shot
        if (t > CUES.dolphins - 8 && t < CUES.dolphins + 6) pod.lerp(tmpV.set(70, pod.y, 96), 0.04);
        if (t > CUES.dolphins + 0.5 && !leapt) (leapt = true), fauna.show(2);
        return filmPose(t);
      }, () => endTour());
    },
  };

  // ---------------------------------------------------------------- the pearls
  let box = Collection.load();
  let openI = -1;
  const nameOf = (p) => tr([pearlKind(p.kind).zh, pearlKind(p.kind).en, pearlKind(p.kind).my]);
  function openShell(i = -1, fly = true) {
    if (i < 0) {
      // the nearest closed shell that still holds a pearl
      const t = rig.cur.target;
      let bd = 1e9;
      pearl.oysters.forEach((o, k) => {
        const d = Math.hypot(o.x - t.x, o.z - t.z) + (o.has ? 0 : 1e5) + (o.open > 0.5 ? 60 : 0);
        if (d < bd) (bd = d), (i = k);
      });
    }
    const o = pearl.oysters[i];
    if (!o.has) {
      toast(['这只贝壳里的珍珠已经采走了，过一会儿再来', 'This shell has given up its pearl; come back later', 'ဤခရုမှ ပုလဲကို ယူပြီးပါပြီ']);
      return;
    }
    openI = i;
    o.roll = o.roll || rollPearl();
    const k = pearlKind(o.roll.kind);
    o.pearl.material.color.set(k.c);
    o.pearl.material.sheenColor.set(k.sheen);
    o.size = o.roll.mm / 11;
    pearl.open(i);
    wake();
    if (audio.on) audio.tone(520, 0.4, 0.03, { to: 380, bus: 'sea' });
    if (fly && tour !== 'dive') {
      enter('pearl', ['离开珍珠贝', 'Leave the oyster', 'ပုလဲခရုမှ ထွက်ရန်']);
      rig.orbit({ target: new V3(o.x, o.y + 0.4, o.z), h: 8 * tall(), el: 40 * deg, az: o.g.rotation.y + Math.PI + 0.3, fov: 40 }, 3);
    }
    setTimeout(() => openI === i && o.has && toast([`贝壳打开了：一颗${k.zh}！点“采集珍珠”收下它`, `The shell opens: a ${k.en.toLowerCase()}! Press Collect to keep it`, `ခရုပွင့်လာပြီ: ${k.my}! သိမ်းရန် နှိပ်ပါ`]), 1400);
  }
  function takePearl() {
    const o0 = pearl.oysters[openI];
    if (openI < 0 || !o0.has || o0.open < 0.4) return openShell();
    const o = pearl.take(openI), p = o.roll;
    o.roll = null;
    box = Collection.add(p);
    if (audio.on) audio.chime();
    showPearl(p, box.filter((q) => q.kind === p.kind).length);
    openI = -1;
    sync();
  }
  function showPearl(p, n) {
    const k = pearlKind(p.kind);
    if (pop) openPop(null);
    card = { k: 'pearl-found', p, n };
    fillCard();
    info.hidden = false;
    const ball = info.querySelector('.ball');
    ball.hidden = false;
    ball.style.setProperty('--c', k.c);
    ball.style.setProperty('--s', k.sheen);
  }
  function fillBox() {
    const list = $('#plist');
    list.innerHTML = '';
    if (!box.length) {
      const e = document.createElement('p');
      e.className = 'hint';
      e.textContent = tr(['还没有珍珠：去珍珠养殖场打开贝壳吧', 'No pearls yet: open a shell at the pearl farm', 'ပုလဲ မရှိသေးပါ']);
      list.appendChild(e);
      return;
    }
    const counts = {};
    for (const p of box) counts[p.kind] = (counts[p.kind] || 0) + 1;
    for (const p of box.slice().reverse().slice(0, 40)) {
      const k = pearlKind(p.kind), row = document.createElement('div');
      row.className = 'prow';
      row.innerHTML = `<i class="ball" style="--c:${k.c};--s:${k.sheen}"></i><span><b></b><small></small></span><em>×${counts[p.kind]}</em>`;
      row.querySelector('b').textContent = nameOf(p);
      row.querySelector('small').textContent = `${p.mm} mm · ${lustreName(p.lustre, L())} · ${p.date}`;
      list.appendChild(row);
    }
  }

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
      download(blob, `mini-myeik-${shown.replace(':', '')}-${W2}x${H2}.png`);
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
    lighthouse: () => named('lighthouse'),
    market: () => named('hall'),
    boat: () => [fleet.boats.find((b) => b.type === 'trawler').g],
    pearl: () => named('pearl hut', 'pearl raft'),
    all: () => [scene],
  };
  async function glb(k) {
    if (quiet) return;
    quiet = true;
    $$('[data-glb]').forEach((b) => (b.disabled = true));
    toast(k === 'all' ? ['正在打包整个沙盘，大约需要十几秒…', 'Packing the whole scene, this takes some seconds…', 'မြင်ကွင်းတစ်ခုလုံးကို ထုပ်ပိုးနေသည်…'] : ['正在导出模型…', 'Exporting the model…', 'မော်ဒယ်ကို ထုတ်ယူနေသည်…']);
    await wait();
    try {
      const skip = ['sky', 'footprints', 'snow drifts', 'icicles', 'grass', 'pink flowers', 'yellow flowers', 'white flowers', 'sea', 'sea sides', 'ice floes', 'coconuts', 'lighthouse beam'];
      const blob = await exportGLB(models[k](), { skip });
      download(blob, `mini-myeik${k === 'all' ? '' : '-' + k}.glb`);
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
  const wake = () => {
    heard = true;
    if (!audio.on) audio.start();
  };
  const act = {
    glow() {
      S.glow = !S.glow;
      if (S.glow) {
        if (daylight()) set.hour(20.5, 4);
        toast(['荧光海：浪花、船迹和水母泛起蓝光', 'The glowing sea: waves, wakes and jellyfish shine blue', 'အလင်းပင်လယ်: လှိုင်းနှင့် ရေဘဝဲများ အပြာရောင် လင်းလာသည်']);
      }
    },
    dolphins: () => (tour === 'dolphin' ? endTour() : tours.dolphin()),
    turtles: () => (tour === 'turtle' ? endTour() : tours.turtle()),
    dive: () => (tour === 'dive' ? endTour() : tours.dive()),
    open: () => openShell(),
    take: () => takePearl(),
    box: () => openPop('box'),
    pdive() {
      const o = pearl.oysters.find((q) => q.has) || pearl.oysters[0];
      tours.dive({ x: o.x - 6, z: o.z - 6, yaw: Math.atan2(6, 6) });
    },
    ret() {
      const b = fleet.player;
      if (b) {
        fleet.take(null);
        followed = b;
        tour = 'boat';
        $('#pad').hidden = true;
        fleet.go(b, b.home, () => ((b.state = 'moored'), (b.yaw = b.home[2])));
        toast(['掉头返回码头', 'Heading back to the harbour', 'ဆိပ်ကမ်းသို့ ပြန်လှည့်']);
      } else {
        fleet.recall(true);
        setTimeout(() => S.wx !== 'storm' && S.wx !== 'tempest' && fleet.recall(false), 400);
        visit('harbor', ['离开码头', 'Leave the harbour', 'ဆိပ်ကမ်းမှ ထွက်ရန်'], [HARBOR.x - 4, 1, HARBOR.z - 6], 60, 30, 30, 2.6, 40);
        toast(['船只陆续回港', 'The boats come home', 'လှေများ ဆိပ်ကမ်းသို့ ပြန်လာကြသည်']);
      }
    },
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
  for (const k of VIEWS) act[k] ||= () => (tour === k ? endTour() : tours[k]());
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.act) act[d.act]();
    else if (d.wx) set.wx(d.wx);
    else if (d.snow) set.snow(+d.snow);
    else if (d.tide) set.tide(d.tide);
    else if (d.tidep) set.tide('pause');
    else if (d.sea) S.seaCol = d.sea;
    else if (d.gcol) S.glowCol = d.gcol;
    else if (d.hour) set.hour(+d.hour);
    else if (d.tick) set.hour(+d.tick);
    else if (d.q) {
      const all = Object.keys(QUALITY);
      set.quality(d.q === quality && view.w <= 640 ? all[(all.indexOf(d.q) + 1) % all.length] : d.q);
    } else if (d.glb) void glb(d.glb);
    else if (d.pop) {
      openPop(pop === d.pop ? null : d.pop);
      if (d.pop === 'snow' && pop && !S.snow) set.snow(2);
      if (d.pop === 'glow' && pop && !S.glow) act.glow();
      if (d.pop === 'sound' && pop) wake();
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
  for (const [id, k] of Object.entries(SLIDERS)) $('#' + id)?.addEventListener('input', (e) => ((S[k] = e.target.value / 100), sync()));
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
  $('#hide').addEventListener('click', () => (bare(true), toast(['界面已隐藏，按 H 或点右上角恢复', 'Interface hidden: press H or the top-right corner to bring it back', 'H ကိုနှိပ်၍ ပြန်ဖော်ပါ'])));
  $('#show').addEventListener('click', () => bare(false));
  // ---- the stick and the buttons for phones: steer a boat, walk, swim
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
      // walking reads the stick as keys
      if (rig.mode === 'walk') for (const [k, on] of [['w', y < -0.3], ['s', y > 0.3], ['a', x < -0.3], ['d', x > 0.3]]) on ? keys.add(k) : keys.delete(k);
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
    for (const b of $$('#pad [data-k]')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (b.dataset.k === 'up') rig.rise = true;
        else if (b.dataset.k === 'down') rig.sink = true;
        else keys.add(b.dataset.k);
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => {
        if (b.dataset.k === 'up') rig.rise = false;
        else if (b.dataset.k === 'down') rig.sink = false;
        else keys.delete(b.dataset.k);
      });
    }
    $('#padE').addEventListener('click', () => interact());
  }
  const MOVE = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '];
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((rig.mode === 'walk' || rig.mode === 'dive' || tour === 'drive') && MOVE.includes(k)) {
      keys.add(k);
      return e.preventDefault();
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
    if (k === 'e' && tour === 'dive') interact();
    else if ('1234'.includes(k)) set.hour([6.5, 12, 17.5, 20][+k - 1]);
    else if (k === 'n') set.snow((S.snow + 1) % 4);
    else if (k === 'r') set.wx('rain');
    else if (k === 'f') set.wx('fog');
    else if (k === 'g') act.glow();
    else if (k === 't') set.tide(S.tideMode === 'high' ? 'low' : 'high');
    else if (k === 'c') act.cinema();
    else if (k === 'h') bare(!document.body.classList.contains('bare'));
    else if (k === '0' || k === 'escape') pop ? openPop(null) : act.home();
    else return;
    sync();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  /** E under water: open the nearest shell, or meet the nearest animal */
  function interact() {
    const p = camera.position;
    let bi = -1, bd = 7;
    pearl.oysters.forEach((o, i) => {
      const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
      if (d < bd) (bd = d), (bi = i);
    });
    if (bi >= 0) {
      const o = pearl.oysters[bi];
      if (o.open > 0.5 && o.has && openI === bi) takePearl();
      else openShell(bi, false);
      return;
    }
    let best = null;
    bd = 12;
    for (const a of fauna.all) {
      const d = a.p.distanceTo(p);
      if (d < bd) (bd = d), (best = a);
    }
    if (best) showAnimal(best.kind.k, best);
    else toast(['附近没有可以互动的东西', 'Nothing close enough to touch', 'အနီးတွင် ဘာမှ မရှိပါ']);
  }

  // ---------------------------------------------------------------- click to look closer
  const box3 = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1));
  const around = (x, z, r, y0, y1) => box3(x - r, y0, z - r, x + r, y1, z + r);
  const pg = PLAN.big.find((b) => b.kind === 'pagoda');
  const ty = (x, z) => terrainY(x, z);
  const SPOTS = [
    { k: 'market', b: around(market.x, market.z, 10, 0, 9), at: [market.x, 3, market.z], h: 30, el: 30, act: 'market' },
    { k: 'lighthouse', b: around(LIGHTHOUSE.x, LIGHTHOUSE.z, 5, port.lightTop.y - 22, port.lightTop.y + 4), at: [LIGHTHOUSE.x, port.lightTop.y - 8, LIGHTHOUSE.z], h: 40, el: 14, az: 40, act: 'tower' },
    { k: 'pagoda', b: around(pg.x, pg.z, 8, pg.y - 1, pg.y + 24), at: [pg.x, pg.y + 9, pg.z], h: 40, el: 16, az: 30 },
    { k: 'pearl', b: around(pearl.hut.x, pearl.hut.z, 8, -1, 9), at: [pearl.hut.x - 10, 0, pearl.hut.z], h: 46, el: 30, az: 200 },
    { k: 'harbor', b: around(PLAN.beacon[0], PLAN.beacon[1], 2.5, 0, 12), at: [HARBOR.x - 4, 1, HARBOR.z - 6], h: 60, el: 30, az: 30, act: 'ret' },
    { k: 'wreck', b: around(WRECK.x, WRECK.z, 16, ty(WRECK.x, WRECK.z) - 2, ty(WRECK.x, WRECK.z) + 10), at: [WRECK.x, ty(WRECK.x, WRECK.z) + 3, WRECK.z], h: 36, el: 20, az: 40, act: 'dive', dive: { x: WRECK.x - 14, z: WRECK.z - 10, yaw: 0.9 } },
    { k: 'cave', b: around(CAVE.x, CAVE.z, 8, ty(CAVE.x, CAVE.z) - 2, ty(CAVE.x, CAVE.z) + 8), at: [CAVE.x, ty(CAVE.x, CAVE.z) + 2, CAVE.z], h: 24, el: 18, az: 20, act: 'dive', dive: { x: CAVE.x - 10, z: CAVE.z - 8, yaw: 0.9 } },
    ...nature.huts.map((h) => ({ k: 'beach', b: around(h.x, h.z, 3.5, h.y - 2, h.y + 6), at: [h.x, h.y, h.z], h: 40, el: 22, az: (h.r * 180) / Math.PI + 180, act: 'stroll' })),
  ];
  const info = $('#info');
  let card = null;
  function fillCard() {
    if (!card) return;
    const ball = info.querySelector('.ball');
    const b = $('#infoDo');
    if (card.k === 'pearl-found') {
      const p = card.p, k = pearlKind(p.kind);
      info.querySelector('b').textContent = nameOf(p);
      info.querySelector('p').textContent = tr([
        `直径 ${p.mm} 毫米 · 光泽${lustreName(p.lustre, 0)} · ${p.round ? '正圆' : '巴洛克'} · ${p.date}。这是你收藏的第 ${card.n} 颗${k.zh}，共 ${box.length} 颗珍珠。`,
        `${p.mm} mm · lustre ${lustreName(p.lustre, 1).toLowerCase()} · ${p.round ? 'round' : 'baroque'} · ${p.date}. Your ${card.n === 1 ? 'first' : `no. ${card.n}`} ${k.en.toLowerCase()}, ${box.length} pearls in all.`,
        `အချင်း ${myNum(p.mm)} မီလီမီတာ · ${lustreName(p.lustre, 2)} · ${p.date}။ စုစုပေါင်း ပုလဲ ${myNum(box.length)} လုံး။`,
      ]);
      b.hidden = false;
      b.textContent = tr(['查看珍珠收藏', 'See the collection', 'ပုလဲစုစည်းမှု ကြည့်ရန်']);
      return;
    }
    ball.hidden = true;
    const c = CARDS[card.k];
    info.querySelector('b').textContent = tr(c.name);
    info.querySelector('p').textContent = tr(c.tx);
    const follow = card.animal && ['turtle', 'whale', 'dolphin', 'manta', 'shark'].includes(card.k) && tour !== 'turtle' && tour !== 'whale' && tour !== 'dolphin';
    const label = card.k === 'pearl' ? ['打开一只贝壳', 'Open a shell', 'ခရုဖွင့်ရန်'] : card.k === 'palm' ? ['再摇一个椰子', 'Another coconut', 'အုန်းသီး ထပ်ချရန်']
      : card.k === 'boat' ? ['跟着这条船', 'Follow this boat', 'ဤလှေနောက်လိုက်ရန်'] : follow ? ['跟随它', 'Follow it', 'နောက်လိုက်ရန်']
        : { market: ['走近市场', 'Visit the market', 'ဈေးသို့ သွားရန်'], tower: ['登上灯塔', 'Climb the lighthouse', 'မီးပြတိုက်ပေါ် တက်ရန်'], ret: ['船只回港', 'Bring the boats home', 'လှေများ ပြန်ခေါ်ရန်'], dive: ['潜水观察', 'Dive here', 'ဤနေရာတွင် ရေငုပ်ရန်'], stroll: ['沙滩漫步', 'Walk on the beach', 'ကမ်းခြေလမ်းလျှောက်ရန်'] }[card.act];
    b.hidden = !label;
    if (label) b.textContent = tr(label);
  }
  $('#infoDo').addEventListener('click', () => {
    const c = card;
    if (c.k === 'pearl-found') openPop('box');
    else if (c.k === 'pearl') openShell();
    else if (c.k === 'palm') dropNut(c.tree);
    else if (c.k === 'boat') tours.boat(c.boat);
    else if (c.animal) followAnimal(c.animal);
    else if (c.act === 'dive') tours.dive(c.dive);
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
  function showAnimal(k, a = null) {
    if (!CARDS[k]) return;
    if (pop) openPop(null);
    card = { k, animal: a };
    fillCard();
    info.hidden = false;
  }
  function followAnimal(a) {
    const k = a.kind.k;
    if (k === 'turtle') return tours.turtle(a);
    if (k === 'whale') return tours.whale();
    if (k === 'dolphin') return tours.dolphin();
    chase('animal', ['停止跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်'], animalPose(a), { h: 6 + a.kind.size * 4, el: 16, lift: 0.3, fov: 46 });
    showAnimal(k, a);
  }
  function dropNut(t) {
    nuts.drop(t.x + Math.sin(t.r) * 1.5 * t.s, t.y + 9 * t.sy, t.z + Math.cos(t.r) * 1.5 * t.s);
    if (audio.on) setTimeout(() => audio.tone(140, 0.12, 0.06, { to: 90, bus: 'nature' }), 650);
  }
  info.querySelector('.x').addEventListener('click', () => hideInfo());
  const ray = new THREE.Raycaster(), hitP = new V3(), ndc = new THREE.Vector2(), pt = new V3();
  function pickAt(x, y, cheap = false) {
    ray.setFromCamera(ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    const o = ray.ray.origin, v = ray.ray.direction;
    // the ground (land or sea bed) along the ray, and the water surface
    let land = Infinity, ground = null;
    const t0 = Math.max(0, v.y < 0 ? (60 - o.y) / v.y : 0);
    for (let t = t0; t < t0 + 900; t += 1) {
      const X = o.x + v.x * t, Yy = o.y + v.y * t, Z = o.z + v.z * t;
      if (Yy < -70) break;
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
    let best = null, bd = land + 3;
    const ball = (px, py, pz, r, hit) => {
      const d = ray.ray.distanceToPoint(pt.set(px, py, pz)), along = pt.sub(o).dot(v) - r;
      if (d < r && along > 0 && along < bd) (bd = along), (best = hit);
    };
    for (const s of SPOTS) {
      if (!ray.ray.intersectBox(s.b, hitP)) continue;
      const d = hitP.distanceTo(o);
      if (d < bd) (bd = d), (best = { spot: s });
    }
    const scale = Math.max(1, rig.dist / 80);
    pearl.oysters.forEach((q, i) => ball(q.x, q.y, q.z, 1.6 * scale, { oyster: i }));
    for (const b of fleet.boats) ball(b.x, b.g.position.y + 1, b.z, b.T.L * 0.8, { boat: b });
    for (const t of nature.palms) ball(t.x + Math.sin(t.r) * 1.2 * t.s, t.y + 8 * t.sy, t.z + Math.cos(t.r) * 1.2 * t.s, 3 * t.s, { palm: t });
    if (!cheap) for (const k in fauna.kinds) for (const a of fauna.kinds[k].list) if (!a.hide) ball(a.p.x, a.p.y, a.p.z, Math.max(0.7, a.kind.size * (k === 'whale' ? 5 : k === 'manta' ? 3 : 1.2)) * scale, { animal: a });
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
    if (rig.fly || ['cinema', 'stroll', 'dive', 'tower'].includes(tour)) return;
    const h = pickAt(x, y);
    if (!h) return;
    wake();
    if (h.water) {
      const [X, , Z] = h.water;
      sea.drop(X, Z, 2.2, 0.9);
      setTimeout(() => sea.drop(X, Z, 1.4, 0.5), 260);
      fauna.scare(X, Z, 18);
      if (audio.on) audio.plash(X, Z, 0.35);
    } else if (h.oyster !== undefined) {
      const o = pearl.oysters[h.oyster];
      if (o.open > 0.5 && o.has && openI === h.oyster) takePearl();
      else openShell(h.oyster);
    } else if (h.boat) {
      if (pop) openPop(null);
      card = { k: 'boat', boat: h.boat };
      fillCard();
      info.hidden = false;
    } else if (h.palm) {
      dropNut(h.palm);
      card = { k: 'palm', tree: h.palm };
      fillCard();
      info.hidden = false;
    } else if (h.animal) {
      const a = h.animal;
      if (a.kind.k === 'turtle' || a.kind.k === 'whale') followAnimal(a);
      else showAnimal(a.kind.k, a);
      if (a.school || a.hover) fauna.scare(a.p.x, a.p.z, 6, a.p.y);
    } else if (h.spot) {
      if (card !== h.spot || info.hidden) showCard(h.spot);
    }
    sync();
  };
  window.addEventListener('resize', () => (resize(), openPop(null), sync()));

  // ---------------------------------------------------------------- go
  let saved = null;
  try {
    saved = localStorage.getItem('myeik-quality');
  } catch (e) { /* private mode */ }
  resize();
  set.quality(QUALITY[saved] ? saved : phone ? 'low' : 'high');
  setSpeed(+$('#speed').value);
  sync();

  let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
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
    fpsT += ms;
    fpsN++;
    if (fpsT > 600) {
      $('#fps').textContent = Math.round((1000 * fpsN) / fpsT);
      fpsT = fpsN = 0;
    }
  }
  for (let i = 0; i < 40; i++) update(0.05);
  S.hour = 18.5;
  rig.step(0);
  tick(last);
  renderer.setAnimationLoop(tick);
  await step(100, ['安达曼海的黄昏', 'Dusk on the Andaman Sea', 'အန္ဒမန်ပင်လယ်၏ ဆည်းဆာ']);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 1300);

  // small handle for debugging and automated checks
  window.diorama = { S, wx, set, act, sync, sea, fauna, fleet, pearl, crowd, fx, nature, reef, port, tours, endTour, rig, camera, pipe, renderer, scene, update, look, lod, cur, audio, lm, pickAt, SPOTS, showCard, tour: () => tour, exportGLB, models, sun, G, PLAN, nuts, beam, Collection, openShell, takePearl, toast };
}

boot().catch((err) => {
  console.error(err);
  note.textContent = tr([
    '无法启动 3D 场景：请使用支持 WebGL 2 的新版浏览器，并检查网络能否访问 cdn.jsdelivr.net。',
    'The 3D scene could not start. Please use a recent browser with WebGL 2 and check that cdn.jsdelivr.net is reachable.',
    '3D မြင်ကွင်းကို ဖွင့်၍မရပါ။ WebGL 2 ပါသော ဘရောက်ဇာအသစ်ကို သုံးပြီး cdn.jsdelivr.net သို့ ချိတ်ဆက်နိုင်မှု စစ်ဆေးပါ။',
  ]);
});
