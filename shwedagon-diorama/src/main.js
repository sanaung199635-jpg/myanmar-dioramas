import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { makeTextures, rng } from './textures.js';
import { PixelRenderer } from './pixel-renderer.js';
import { makeMaterials } from './pagoda.js';
import * as W from './world.js';
import { Person, randomLook } from './people.js';
import { Incense, Birds } from './effects.js';
import { Snow, SNOW_LEVELS, snowy, wet } from './snow.js';
import { stateAt, newState, nightAt } from './presets.js';
import { Sky, Clouds, Rain } from './sky.js';
import { bake, PICK_LAYER } from './bake.js';
import { Ambience, MIX } from './audio.js';
import { Offerings } from './offer.js';
import { exportGLB, download } from './export.js';
import { lang, tr, onLang, nextLang } from './i18n.js';
import { BUILDINGS, SOURCES, ROLES, STATUS, ACTIONS, UI, makePersonData } from './data.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const bar = $('.loading .bar span');
const step = async (pct) => {
  bar.style.width = pct + '%';
  await new Promise((r) => setTimeout(r, 0));
};
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- renderer / scene
const canvas = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const world = new THREE.Group();
const fx = new THREE.Group(); // sky, rain and transparent effects, left out of the edge pass
scene.add(world, fx);
scene.fog = new THREE.Fog('#ffffff', 200, 300);

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

// ---------------------------------------------------------------- camera + orbit controls
const DEG = THREE.MathUtils.degToRad;
const AZ = DEG(45);
const EL = DEG(32);
const DIST = 62;
const dirOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const camDir = dirOf(AZ, EL);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 20, 120);
camera.position.copy(camDir).multiplyScalar(DIST);
camera.lookAt(0, 0, 0);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.8;
controls.panSpeed = 0.8;
controls.screenSpacePanning = true;
controls.zoomToCursor = true;
controls.minZoom = 0.7;
controls.maxZoom = 5;
controls.minPolarAngle = DEG(16);
controls.maxPolarAngle = DEG(78);
controls.autoRotateSpeed = 0.45;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight('#eef4ff', '#a8977a', 1.5);
const sun = new THREE.DirectionalLight('#fff3df', 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 100 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
scene.add(hemi, sun, sun.target);
const floods = [];
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
  const l = new THREE.PointLight('#ffc46a', 0, 10, 1.4);
  l.position.set(W.PAGODA.x + Math.cos(a) * 9.0, 1.8, W.PAGODA.z + Math.sin(a) * 9.0);
  scene.add(l);
  floods.push(l);
}

// ---------------------------------------------------------------- build the diorama
await step(10);
const tex = makeTextures();
const M = makeMaterials(envMap, tex);
const swayers = [];
W.buildBase(world, tex, M);
W.buildBalustrade(world, M);
W.buildStairs(world, M);
await step(25);
const plaza = W.buildPlaza(world, M);
W.buildGreenery(world, swayers);
const hill = W.buildHill(world, M, swayers);
const incense = new Incense(fx, plaza.incense);
const birds = new Birds(world, W.PAGODA);
for (const b of birds.birds) b.g.userData.keep = true;
plaza.main.orb.userData.keep = true;
for (const l of plaza.lamps) if (l.material === M.flame) l.userData.keep = true;
await step(45);

// ---------------------------------------------------------------- people (fictional demo characters)
const Y = W.PLAZA_Y;
const C = W.PAGODA;
const TOP = new THREE.Vector3(C.x, Y + plaza.main.height, C.z);
const pr = rng(2024);
const PS = 1.45;
const people = [];
const free = (x, z, r = 0.5) =>
  Math.abs(x) < W.HX - 0.95 && Math.abs(z) < W.HZ - 0.95 && plaza.obstacles.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > or + r);

function addPerson(look, opts, x, z, ry) {
  const data = makePersonData(people.length + 1, opts.role, Math.floor(pr() * 1000));
  const p = new Person(look, { ...opts, data });
  p.root.position.set(x, Y, z);
  p.root.rotation.y = ry;
  p.root.scale.setScalar(PS);
  p.root.userData.keep = true;
  world.add(p.root);
  people.push(p);
  return p;
}
const matGeo = new THREE.BoxGeometry(0.62, 0.025, 0.86);
const rugDark = M.darkRed.clone();
for (const m of [M.rug, rugDark]) snowy(m, 0.5); // kneeling mats are brushed half clear
function kneel(x, z, target = [C.x, C.z]) {
  if (!free(x, z)) return;
  const ry = Math.atan2(target[0] - x, target[1] - z) + (pr() - 0.5) * 0.1;
  addPerson(randomLook(pr), { role: 'devotee', idle: pr() < 0.45 ? 'prostrate' : 'pray', phase: pr() * 7 }, x, z, ry);
  const rug = new THREE.Mesh(matGeo, pr() < 0.7 ? M.rug : rugDark);
  rug.position.set(x, 0.012, z);
  rug.rotation.y = ry;
  rug.receiveShadow = true;
  world.add(rug);
  plaza.obstacles.push([x, z, 0.38]);
}
for (const [r, a0, a1] of [[9.85, 0.0, 1.6], [10.75, 0.0, 1.6], [11.65, 0.0, 1.6], [12.55, 0.1, 1.5], [13.45, 0.3, 1.3], [9.85, 1.75, 2.5], [10.75, 1.8, 2.4], [9.85, -0.75, -0.05]]) {
  const st = 0.92 / r;
  for (let a = a0; a <= a1; a += st) kneel(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r);
}
for (const [x, z] of [[-5.4, 8.4], [10.2, 6.8], [9.4, 3.4], [-9.8, 6.0], [3.0, 9.0]]) {
  if (!free(x, z, 0.3)) continue;
  const look = { ...randomLook(pr), offering: ['#f2c94c', '#ffffff', '#e86a8a'][Math.floor(pr() * 3)] };
  addPerson(look, { role: 'pilgrim', idle: 'standPray' }, x, z, Math.atan2(C.x - x, C.z - z));
}
for (const [a, robe, bowl] of [[0.3, '#d9772b', true], [1.5, '#7c2b22', false], [2.6, '#e08a35', true], [3.8, '#7c2b22', true], [4.9, '#e9a7b4', false], [5.7, '#d9772b', false]]) {
  const nun = robe === '#e9a7b4';
  addPerson({ monk: true, skin: '#c48a62', robe, bowl }, { role: nun ? 'nun' : 'monk', idle: 'walk', walker: { center: C, radius: 8.75, angle: a, speed: 0.4 } }, 0, 0, 0);
}
const monks = people.filter((p) => p.walker);

// ---------------------------------------------------------------- pick lists (built once)
const proxies = people.map((p) => p.proxy);
const buildingMeshes = new Set();
const tagged = {};
world.traverse((o) => {
  if (!o.userData.pick) return;
  (tagged[o.userData.pick.id] ||= []).push(o);
  o.traverse((c) => c.isMesh && buildingMeshes.add(c));
});
const pickList = [...proxies, ...buildingMeshes];

// ---------------------------------------------------------------- snow
const driftSpots = [];
{
  const r = rng(4242);
  const openAt = (x, z, m) => plaza.obstacles.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > or * 0.8 + m);
  const onPath = (x, z) => Math.abs(Math.hypot(x - C.x, z - C.z) - 8.75) < 1.1;
  const put = (x, y, z, s, ry = r() * Math.PI, bank = false) => driftSpots.push({ x, y, z, s, ry, bank, l: bank ? 1.7 : 0.8 + r() * 0.6 });
  for (let i = 0; i < 900 && driftSpots.length < 80; i++) {
    const x = (r() * 2 - 1) * (W.HX - 0.7);
    const z = (r() * 2 - 1) * (W.HZ - 0.7);
    const s = 0.4 + r() * 0.45;
    if (Math.hypot(x - C.x, z - C.z) < 9.9 || onPath(x, z) || !openAt(x, z, s * 0.45)) continue;
    put(x, 0, z, s);
  }
  for (let t = -W.HX; t <= W.HX; t += 0.36) if (!W.stairGap('z', t - 0.9) && !W.stairGap('z', t) && !W.stairGap('z', t + 0.9)) put(t, -W.WALL_H, W.HZ + 0.16, 0.3 + r() * 0.14, Math.PI / 2, true);
  for (let t = -W.HZ; t <= W.HZ; t += 0.36) if (!W.stairGap('x', t - 0.9) && !W.stairGap('x', t) && !W.stairGap('x', t + 0.9)) put(W.HX + 0.16, -W.WALL_H, t, 0.3 + r() * 0.14, 0, true);
}
const snow = new Snow({ renderer, scene, world, fx, people, birds: birds.birds.map((b) => b.g), skip: [M.lamp, M.flame, M.jewel, M.niche], spots: driftSpots });
await step(60);

// ---------------------------------------------------------------- merge the still parts: thousands of draw calls become a few dozen
const baked = bake(world);
await step(75);

// ---------------------------------------------------------------- sky, clouds, rain, offerings
const sky = new Sky(fx);
const rain = new Rain(fx);
const clouds = new Clouds(scene, Math.max(W.AX, W.AZ));
snow.hideAlso = [clouds.group];
const off = new Offerings({ world, fx, C, free, HX: W.HX, HZ: W.HZ });
for (const d of off.doves) d.g.userData.keep = true;
const amb = new Ambience();

// ---------------------------------------------------------------- pixel pipeline + responsive fit
const skyBg = new THREE.Color('#26315f');
const pixel = new PixelRenderer(renderer, scene, camera, [fx], skyBg);
pixel.uniforms.uAO.value = 0.28;
pixel.uniforms.uNormalEdge.value = 0.2;
pixel.uniforms.uDepthEdge.value = 0.24;
const FIT = [];
for (let i = 0; i < 8; i++) FIT.push(new THREE.Vector3(i & 1 ? W.AX : -W.AX, i & 2 ? 3.6 : hill.bottom, i & 4 ? W.AZ : -W.AZ));
FIT.push(TOP.clone().setY(TOP.y + 0.3));

const QUALITY = {
  retro: { artW: 430, levels: 28, dither: 0.8, shadow: 1024 },
  std: { artW: 680, levels: 48, dither: 0.5, shadow: 2048 },
  hd: { artW: 980, levels: 64, dither: 0.35, shadow: 2048 },
  ultra: { artW: 1320, levels: 96, dither: 0.25, shadow: 4096 },
};
const QKEYS = Object.keys(QUALITY);
let quality = 'hd';
try {
  const q = localStorage.getItem('pagoda-q');
  if (QUALITY[q]) quality = q;
} catch (e) { /* private mode */ }

const view = { w: 1, h: 1, devW: 1, devH: 1, cssW: 1, cssH: 1, upp: 1, bw: 1 };
const home = { target: new THREE.Vector3(), offset: camDir.clone().multiplyScalar(DIST), zoom: 1 };
let homeSet = false;
const tmpCam = new THREE.OrthographicCamera();

/** the camera's frustum for a drawing buffer of bw x bh device pixels */
function frustum(bw, bh) {
  const ex = (pixel.lowW * pixel.pixelSize) / bw;
  const ey = (pixel.lowH * pixel.pixelSize) / bh;
  camera.left = -view.w / 2;
  camera.right = camera.left + view.w * ex;
  camera.bottom = -view.h / 2;
  camera.top = camera.bottom + view.h * ey;
  camera.updateProjectionMatrix();
}
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.setSize(w, h, false);
  const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
  tmpCam.position.copy(home.offset);
  tmpCam.lookAt(0, 0, 0);
  tmpCam.updateMatrixWorld();
  const inv = tmpCam.matrixWorldInverse;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const v = new THREE.Vector3();
  for (const p of FIT) {
    v.copy(p).applyMatrix4(inv);
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
  }
  const bw = maxX - minX;
  const bh = maxY - minY;
  const mobile = w <= 640;
  const navH = mobile ? 214 : 178;
  const topH = mobile ? 52 : 64;
  const fill = mobile ? 0.98 : 0.84;
  const upp = Math.max(bw / (w * fill), bh / ((h - navH - topH) * 0.96));
  Object.assign(view, { w: w * upp, h: h * upp, devW: buf.x, devH: buf.y, cssW: w, cssH: h, upp, bw });
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 - ((navH - topH) / 2) * upp;
  const right = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 1);
  const p0 = right.multiplyScalar(cx).addScaledVector(up, cy);
  const s = -(p0.x * camDir.x + p0.z * camDir.z) / (camDir.x * camDir.x + camDir.z * camDir.z);
  home.target.copy(p0).addScaledVector(camDir, s);

  const Q = QUALITY[quality];
  const ps = Math.max(2, Math.round(((bw / upp) * (buf.x / w)) / Q.artW));
  pixel.setSize(buf.x, buf.y, ps);
  pixel.uniforms.uLevels.value = Q.levels;
  pixel.uniforms.uDither.value = Q.dither;
  sky.u.uRes.value.set(pixel.lowW, pixel.lowH);
  sky.u.uDiscR.value = Math.max(5, Math.round(pixel.lowH * 0.035));
  if (!homeSet) {
    controls.target.copy(home.target);
    camera.position.copy(home.target).add(home.offset);
    camera.zoom = 1;
    homeSet = true;
  }
  frustum(buf.x, buf.y);
  controls.update();
  dockSlim();
}

// ---------------------------------------------------------------- camera moves (GSAP)
let flyTween = null;
function flyTo(dest, dur = 1.2) {
  if (flyTween) flyTween.kill();
  const t0 = controls.target.clone();
  const o0 = camera.position.clone().sub(controls.target);
  const z0 = camera.zoom;
  const s = { p: 0 };
  controls.enabled = false;
  flyTween = gsap.to(s, {
    p: 1,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => {
      controls.target.lerpVectors(t0, dest.target, s.p);
      const o = o0.clone().lerp(dest.offset, s.p).setLength(DIST);
      camera.position.copy(controls.target).add(o);
      camera.zoom = z0 + (dest.zoom - z0) * s.p;
      camera.updateProjectionMatrix();
    },
    onComplete: () => {
      controls.enabled = true;
      flyTween = null;
    },
  });
}
const captureView = () => ({ target: controls.target.clone(), offset: camera.position.clone().sub(controls.target), zoom: camera.zoom });
const homeView = () => ({ target: home.target.clone(), offset: home.offset.clone(), zoom: 1 });
const azNow = () => {
  const o = camera.position.clone().sub(controls.target);
  return Math.atan2(o.x, o.z);
};
function rotateBy(angle) {
  const v = captureView();
  v.offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  flyTo(v, 1.3);
}
function setAuto(on) {
  controls.autoRotate = on;
  $('[data-act="rotate"]').classList.toggle('on', on);
}

// ---------------------------------------------------------------- selection fx: highlight ring, burst, sparkles
const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
ringGeo.rotateX(-Math.PI / 2);
const selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0, depthWrite: false, fog: false }));
const burstRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0, depthWrite: false, fog: false }));
selRing.visible = burstRing.visible = false;
fx.add(selRing, burstRing);
const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
const sparks = [];
for (let i = 0; i < 16; i++) {
  const s = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  s.visible = false;
  fx.add(s);
  sparks.push({ mesh: s, vel: new THREE.Vector3(), life: 0 });
}
let burstT = 1;
let burstR = 1;
function burst(pos, radius) {
  burstRing.position.copy(pos);
  burstRing.visible = true;
  burstT = 0;
  burstR = radius;
  for (const s of sparks) {
    s.mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * radius, 0.2 + Math.random() * 0.4, (Math.random() - 0.5) * radius));
    s.vel.set((Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.9, (Math.random() - 0.5) * 0.6);
    s.life = 0;
    s.mesh.visible = true;
  }
}
function updateFx(dt, t) {
  if (burstT < 1) {
    burstT = Math.min(1, burstT + dt / 0.9);
    burstRing.scale.setScalar(burstR * (0.3 + 1.2 * (1 - Math.pow(1 - burstT, 3))));
    burstRing.material.opacity = 0.8 * (1 - burstT);
    if (burstT >= 1) burstRing.visible = false;
  }
  for (const s of sparks) {
    if (!s.mesh.visible) continue;
    s.life += dt / 1.2;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.rotation.y += dt * 4;
    s.mesh.material.opacity = Math.max(0, 1 - s.life);
    if (s.life >= 1) s.mesh.visible = false;
  }
  if (selRing.visible) {
    selRing.material.opacity = 0.55 + 0.25 * Math.sin(t * 3);
    if (sel && sel.person) selRing.position.set(sel.person.root.position.x, 0.03, sel.person.root.position.z);
  }
  if (sel && sel.person && sel.glow) for (const m of sel.glow) m.emissiveIntensity = 0.25 + 0.15 * Math.sin(t * 3);
}

// ---------------------------------------------------------------- selection
let sel = null;
let savedView = null;
const box = new THREE.Box3();

function glowPerson(p) {
  const glow = [];
  p._orig = p.meshes.map((mesh) => mesh.material);
  for (const mesh of p.meshes) {
    const c = mesh.material.clone();
    c.onBeforeCompile = mesh.material.onBeforeCompile;
    c.customProgramCacheKey = mesh.material.customProgramCacheKey;
    c.emissive = new THREE.Color('#ffc65a');
    c.emissiveIntensity = 0.3;
    mesh.material = c;
    glow.push(c);
  }
  return glow;
}
function unglowPerson(p) {
  if (!p._orig) return;
  p.meshes.forEach((mesh, i) => {
    mesh.material.dispose();
    mesh.material = p._orig[i];
  });
  p._orig = null;
}
function clearSelection() {
  if (sel && sel.person) unglowPerson(sel.person);
  selRing.visible = false;
  sel = null;
}
function focusPoint(center, zoom) {
  // keep the selection clear of the info card (right side on desktop, bottom sheet on phones)
  const mobile = view.cssW <= 640;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const pxToWorld = view.upp / zoom;
  const target = center.clone();
  if (mobile) target.addScaledVector(up, -view.cssH * 0.22 * pxToWorld);
  else target.addScaledVector(right, 190 * pxToWorld);
  flyTo({ target, offset: camera.position.clone().sub(controls.target), zoom }, 1.3);
}
function selectPerson(p) {
  stopFollow();
  if (!savedView) savedView = captureView();
  setAuto(false);
  clearSelection();
  sel = { kind: 'person', person: p };
  sel.glow = glowPerson(p);
  selRing.visible = true;
  selRing.scale.setScalar(0.55 * PS);
  const pos = p.root.position.clone();
  burst(pos.clone().setY(0.03), 0.7 * PS);
  p.play(p.pose.k > 0.5 ? 'bowHead' : 'gassho');
  focusPoint(pos.clone().setY(0.6 * PS), 3.4);
  showCard();
}
function selectBuilding(obj, id) {
  stopFollow();
  if (!savedView) savedView = captureView();
  setAuto(false);
  clearSelection();
  sel = { kind: 'building', id, obj };
  box.setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.z) / 2;
  selRing.visible = true;
  selRing.position.set(center.x, box.min.y + 0.03, center.z);
  selRing.scale.setScalar(r * 1.08 + 0.2);
  burst(new THREE.Vector3(center.x, box.min.y + 0.05, center.z), r);
  const zoom = THREE.MathUtils.clamp((view.h * 0.55) / Math.max(size.y, r * 1.6), 1.2, 3.8);
  focusPoint(center, zoom);
  showCard();
}
function deselect(restore = true) {
  const had = sel !== null || card.classList.contains('show');
  clearSelection();
  hideCard();
  if (had && restore && savedView) flyTo(savedView, 1.2);
  savedView = null;
}

// ---------------------------------------------------------------- picking + click/drag separation
const raycaster = new THREE.Raycaster();
raycaster.layers.enable(PICK_LAYER);
function ndcFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = view.devW / rect.width;
  const xd = (e.clientX - rect.left) * sx;
  const yd = view.devH - (e.clientY - rect.top) * sx;
  return new THREE.Vector2((xd / (pixel.lowW * pixel.pixelSize)) * 2 - 1, (yd / (pixel.lowH * pixel.pixelSize)) * 2 - 1);
}
function pick(e) {
  raycaster.setFromCamera(ndcFromEvent(e), camera);
  const hits = raycaster.intersectObjects(pickList, false);
  for (const h of hits) {
    if (h.object.userData.person) return { person: h.object.userData.person };
    let o = h.object;
    while (o && !o.userData.pick) o = o.parent;
    if (o) return { building: o, id: o.userData.pick.id };
  }
  return null;
}

// OrbitControls would start rotating on every pointerdown; the event is held back until the
// pointer actually moves, so a click never nudges the camera.
const DRAG_PX = 6;
let pending = null;
function forward(orig) {
  const ev = new PointerEvent('pointerdown', orig);
  ev.__fwd = true;
  canvas.dispatchEvent(ev);
}
canvas.addEventListener(
  'pointerdown',
  (e) => {
    if (e.__fwd) return;
    closePops();
    if (film) return e.stopImmediatePropagation();
    if (flyTween) {
      flyTween.kill();
      flyTween = null;
      controls.enabled = true;
    }
    if (pending && pending.id !== e.pointerId) {
      forward(pending.e);
      pending = null;
      return;
    }
    e.stopImmediatePropagation();
    pending = { e, id: e.pointerId, x: e.clientX, y: e.clientY };
  },
  { capture: true }
);
canvas.addEventListener(
  'pointermove',
  (e) => {
    if (pending && e.pointerId === pending.id && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > DRAG_PX) {
      forward(pending.e);
      pending = null;
      setAuto(false);
      canvas.classList.add('drag');
    }
  },
  { capture: true }
);
window.addEventListener('pointerup', (e) => {
  canvas.classList.remove('drag');
  if (!pending || e.pointerId !== pending.id) return;
  pending = null;
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  const hit = pick(e);
  if (hit && hit.person) selectPerson(hit.person);
  else if (hit && hit.building) selectBuilding(hit.building, hit.id);
  else deselect();
});
window.addEventListener('pointercancel', () => (pending = null));

// hover tooltip (mouse only, throttled)
const tooltip = $('#tooltip');
let hoverMain = 0;
let hoverMainT = 0;
let lastHover = 0;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons || film) return;
  const now = performance.now();
  if (now - lastHover < 70) return;
  lastHover = now;
  const hit = pick(e);
  hoverMainT = hit && hit.id === 'main' ? 1 : 0;
  if (hit) {
    const title = hit.person ? hit.person.data.name[lang] : BUILDINGS[hit.id][lang].title;
    const sub = hit.person ? `${ROLES[hit.person.data.role][lang]} · ${STATUS[hit.person.status()][lang]}` : BUILDINGS[hit.id][lang].sub;
    tooltip.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    tooltip.style.left = e.clientX + 'px';
    tooltip.style.top = e.clientY + 'px';
    tooltip.classList.add('show');
    canvas.classList.add('hot');
  } else {
    tooltip.classList.remove('show');
    canvas.classList.remove('hot');
  }
});
canvas.addEventListener('pointerleave', () => {
  tooltip.classList.remove('show');
  hoverMainT = 0;
});

// ---------------------------------------------------------------- info card
const card = $('#card');
const cardEls = Object.fromEntries(['kicker', 'title', 'sub', 'badge', 'meta', 'body', 'actions', 'source'].map((k) => [k, card.querySelector('.card-' + k)]));
let cardInfo = null;
function renderCard() {
  if (!cardInfo) return;
  const L = UI[lang];
  if (cardInfo.kind === 'person') {
    const p = cardInfo.person, d = p.data;
    cardEls.kicker.textContent = `${ROLES[d.role][lang]} · ${d.id}`;
    cardEls.title.textContent = d.name[lang];
    cardEls.sub.textContent = '';
    cardEls.badge.textContent = L.demo;
    cardEls.badge.hidden = false;
    cardEls.meta.innerHTML = `<div><dt>${L.role}</dt><dd>${ROLES[d.role][lang]}</dd></div><div><dt>${L.status}</dt><dd class="live-status">${STATUS[p.status()][lang]}</dd></div>`;
    cardEls.body.innerHTML = `<p>${d.bio[lang]}</p>`;
    cardEls.actions.innerHTML = `<div class="card-label">${L.actions}</div>` + ACTIONS.map((a) => `<button data-action="${a.id}">${a[lang]}</button>`).join('');
    cardEls.actions.hidden = false;
    cardEls.source.textContent = '';
  } else {
    const b = BUILDINGS[cardInfo.id][lang];
    cardEls.kicker.textContent = b.kicker;
    cardEls.title.textContent = b.title;
    cardEls.sub.textContent = b.sub;
    cardEls.badge.hidden = true;
    cardEls.meta.innerHTML = '';
    cardEls.body.innerHTML = b.body.map((t) => `<p>${t}</p>`).join('');
    cardEls.actions.hidden = true;
    cardEls.actions.innerHTML = '';
    cardEls.source.textContent = SOURCES[lang];
  }
  card.scrollTop = 0;
}
function showCard(info) {
  cardInfo = info || (sel.kind === 'person' ? { kind: 'person', person: sel.person } : { kind: 'building', id: sel.id });
  renderCard();
  card.classList.add('show');
  $('[data-act="guide"]').classList.toggle('on', cardInfo.kind === 'building' && cardInfo.id === 'platform');
}
function hideCard() {
  card.classList.remove('show');
  cardInfo = null;
  $('[data-act="guide"]').classList.remove('on');
}
card.querySelector('.card-close').addEventListener('click', () => deselect());
cardEls.actions.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn || !cardInfo || cardInfo.kind !== 'person') return;
  const p = cardInfo.person;
  p.play(btn.dataset.action);
  burst(p.root.position.clone().setY(0.03), 0.55 * PS);
});
setInterval(() => {
  if (cardInfo && cardInfo.kind === 'person') {
    const el = cardEls.meta.querySelector('.live-status');
    if (el) el.textContent = STATUS[cardInfo.person.status()][lang];
  }
}, 300);

// ---------------------------------------------------------------- toast
const toastEl = $('#toast');
let toastTimer = 0;
function toast(t, ms = 2400) {
  toastEl.textContent = Array.isArray(t) ? tr(t) : t;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}
const MY_NUM = (n) => String(n).replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[d]);

// ---------------------------------------------------------------- time of day
const time = { hour: 16.6, playing: true, speed: 22 };
{
  const sc = { dawn: 6.6, noon: 12, dusk: 17.5, night: 20.5 }[params.get('scene')];
  const h = Number(params.get('hour'));
  if (sc) time.hour = sc;
  if (params.has('hour') && h >= 0 && h <= 24) time.hour = h;
}
const hourEl = $('#hour'), nowEl = $('#now'), playEl = $('#play');
const hps = () => (time.speed / 100) ** 2 * 1.2; // game hours per real second
function setHour(h) {
  time.hour = ((h % 24) + 24) % 24;
}
function setPlaying(on) {
  time.playing = on;
  playEl.classList.toggle('paused', !on);
}
hourEl.addEventListener('input', () => setHour(Number(hourEl.value)));
playEl.addEventListener('click', () => setPlaying(!time.playing));
const speedEl = $('#speed');
const showSpeed = () => ($('#speedOut').textContent = Math.round(hps() * 3600) + '×');
speedEl.addEventListener('input', () => {
  time.speed = Number(speedEl.value);
  showSpeed();
});
showSpeed();
let shownHour = -1;
function showTime() {
  const m = Math.floor(time.hour * 60) % 1440;
  if (m === shownHour) return;
  shownHour = m;
  nowEl.textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  if (document.activeElement !== hourEl) hourEl.value = time.hour.toFixed(2);
  const h = time.hour;
  $$('.day button').forEach((b) => {
    const t = Number(b.dataset.hour);
    b.classList.toggle('on', Math.abs(((h - t + 36) % 24) - 12) > 12 - 0.6);
  });
}

// ---------------------------------------------------------------- weather
const wx = { kind: 'sun', rain: 0, rainT: 0, cover: 0.4, coverT: 0.4, base: 0.4, fog: 0, fogT: 0, wind: 0.3, bow: 0, bowT: 0, storm: false, wet: 0, flash: 0, bolt: 3 };
{
  const v = params.get('wx');
  if (v) queueMicrotask(() => setWeather(v));
}
function setWind(v) {
  wx.wind = v;
  W.WIND.k = v;
  for (const id of ['#wind', '#wind2']) {
    const el = $(id);
    el.value = Math.round(v * 100);
    el.nextElementSibling.textContent = el.value;
  }
}
function setWeather(k) {
  if (k === 'snow') return setSnow(snow.level ? 0 : 2);
  if (k === 'bow') {
    wx.bowT = wx.bowT ? 0 : 1;
    if (wx.bowT && wx.rainT > 0) setWeather('sun'), (wx.bowT = 1);
    if (wx.bowT) toast(['雨过天晴，彩虹出现了', 'A rainbow after the rain', 'မိုးတိတ်ပြီး သက်တံ ပေါ်လာသည်']);
    return labelWeather();
  }
  if (wx.kind === k && k !== 'sun') k = 'sun'; // a second press clears the sky
  wx.kind = k;
  wx.storm = k === 'storm';
  wx.rainT = { rain: 0.6, storm: 1, gust: 0.85 }[k] || 0;
  wx.coverT = { sun: wx.base, cloud: 0.85, fog: 0.5, rain: 0.95, storm: 1, gust: 1 }[k];
  wx.fogT = k === 'fog' ? 1 : 0;
  if (k === 'storm' && wx.wind < 0.6) setWind(0.65);
  if (k === 'gust') setWind(0.92);
  if (k === 'sun' && wx.wind > 0.6) setWind(0.3);
  if (k !== 'sun') wx.bowT = 0;
  if (wx.rainT) snow.shelter();
  labelWeather();
}
function labelWeather() {
  $$('[data-wx]').forEach((b) => {
    const k = b.dataset.wx;
    b.classList.toggle('on', k === 'bow' ? wx.bowT > 0 : k === 'snow' ? snow.level > 0 : k === wx.kind);
  });
  $('[data-pop="snow"]').classList.toggle('on', snow.level > 0);
  $$('[data-snow]').forEach((b) => b.classList.toggle('on', Number(b.dataset.snow) === snow.level));
}
for (const id of ['#wind', '#wind2']) $(id).addEventListener('input', (e) => setWind(Number(e.target.value) / 100));
$('#cover').addEventListener('input', (e) => {
  wx.base = Number(e.target.value) / 100;
  e.target.nextElementSibling.textContent = e.target.value;
  if (wx.kind === 'sun' || wx.kind === 'cloud') (wx.coverT = wx.base), (wx.kind = 'sun'), labelWeather();
});
$('#cover').nextElementSibling.textContent = $('#cover').value;
setWind(0.3);
function setSnow(level, quiet = false) {
  snow.setLevel(level);
  if (level && wx.rainT) setWeather('sun');
  if (level) wx.bowT = 0;
  labelWeather();
  if (!quiet)
    toast([
      ['雪停了，积雪会慢慢融化', 'The snow stops, and slowly melts away', 'နှင်းရပ်သွားပြီး တဖြည်းဖြည်း အရည်ပျော်မည်'],
      ['小雪飘落', 'Light snow begins to fall', 'နှင်းအနည်းငယ် ကျလာသည်'],
      ['中雪纷飞，塔前渐渐变白', 'Snow falls, and the terrace turns white', 'နှင်းကျ၍ ပစ္စယာ ဖြူလာသည်'],
      ['大雪纷飞', 'Heavy snow', 'နှင်းထူထပ်စွာ ကျနေသည်'],
    ][level]);
}

// ---------------------------------------------------------------- sound
let userMuted = false;
try {
  userMuted = localStorage.getItem('pagoda-mute') === '1';
} catch (e) { /* private mode */ }
const wake = () => {
  if (!userMuted && !amb.on) amb.start(), labelSound();
};
window.addEventListener('pointerdown', wake, { once: true });
window.addEventListener('keydown', wake, { once: true });
function labelSound() {
  $('[data-act="mute"]').classList.toggle('on', !amb.on);
  $('[data-pop="sound"]').classList.toggle('on', amb.on);
}
$('#volume').addEventListener('input', (e) => {
  amb.setVolume(Number(e.target.value) / 100);
  e.target.nextElementSibling.textContent = e.target.value;
  if (!amb.on && !userMuted) amb.start(), labelSound();
});
for (const k of MIX)
  $('#mix-' + k).addEventListener('input', (e) => {
    amb.setMix(k, Number(e.target.value) / 100);
    e.target.nextElementSibling.textContent = e.target.value;
  });
$$('#pop-sound .slide output').forEach((o) => (o.textContent = o.previousElementSibling.value));

// ---------------------------------------------------------------- offerings
const offerAt = () => {
  // the stretch of floor before the stupa that faces the camera
  const a = azNow();
  const p = new THREE.Vector3(C.x + Math.sin(a) * 9.4, 0, C.z + Math.cos(a) * 9.4);
  return p;
};
function nearest(list, to) {
  let best = null, bd = Infinity;
  for (const o of list) {
    box.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    const d = Math.hypot(c.x - to.x, c.z - to.z);
    if (d < bd) (bd = d), (best = { o, c, top: box.max.y });
  }
  return best;
}
const ACTS = {
  lamp() {
    const p = off.lamp();
    burst(p, 0.4);
    amb.ding(p.x, p.y, p.z);
    const n = off.lamps.filter((l) => l.own).length;
    toast([`点亮了第 ${n} 盏灯`, `Lamp ${n} lit`, `ဆီမီး ${MY_NUM(n)} စင်း ထွန်းပြီး`]);
  },
  bell() {
    const at = [C.x + 8, 1.2, C.z + 8];
    amb.bell(at);
    amb.chime(TOP.x, TOP.y, TOP.z, 9, 1.4);
    burst(new THREE.Vector3(C.x, 0.05, C.z), 9.5);
    toast(['钟声回荡，众人同喜：善哉，善哉，善哉', 'The bell rings out: sadhu, sadhu, sadhu', 'ခေါင်းလောင်းသံ ပျံ့လွင့်: သာဓု သာဓု သာဓု']);
  },
  fest() {
    const on = !off.fest;
    off.setFestival(on);
    $('[data-act="fest"]').classList.toggle('on', on);
    if (on && nightAt(time.hour) < 0.6) gsap.to(time, { hour: time.hour < 19.8 ? 19.8 : time.hour, duration: 2.5, ease: 'power1.inOut' });
    toast(on ? ['光明节：千盏油灯从塔下次第点亮', 'Festival of lights: lamp after lamp is lit', 'သီတင်းကျွတ် မီးထွန်းပွဲ: ဆီမီးများ တစ်စင်းပြီးတစ်စင်း ထွန်းလာသည်'] : ['油灯渐熄', 'The lamps go out', 'ဆီမီးများ ငြိမ်းသွားသည်']);
    if (on) amb.chime(TOP.x, TOP.y, TOP.z, 7, 1.2);
  },
  water() {
    const n = nearest(tagged.satellites.filter((o) => { box.setFromObject(o); return box.max.y - box.min.y < 2.2; }), controls.target);
    const at = new THREE.Vector3(n.c.x, n.top, n.c.z);
    off.pour(at);
    amb.pour(at.x, at.y, at.z);
    burst(new THREE.Vector3(n.c.x, 0.05, n.c.z), 0.8);
    toast(['在本命星宿角浇水祈福', 'Water poured over a planetary post', 'မွေးနေ့ ဂြိုဟ်ထောင့်တွင် ရေသပ္ပာယ်သည်']);
  },
  doves() {
    const t = controls.target;
    const at = new THREE.Vector3(THREE.MathUtils.clamp(t.x, -W.HX + 2, W.HX - 2), 0, THREE.MathUtils.clamp(t.z, -W.HZ + 2, W.HZ - 2));
    if (Math.hypot(at.x - C.x, at.z - C.z) < 8) at.copy(offerAt());
    off.release(at);
    amb.wings(at.x, 1, at.z);
    toast(['放生白鸽，愿众生自在', 'Doves set free', 'ချိုးဖြူများ လွှတ်ပေးသည်']);
  },
  mute() {
    if (amb.on) amb.toggle(), (userMuted = true);
    else (userMuted = false), amb.start();
    try {
      localStorage.setItem('pagoda-mute', userMuted ? '1' : '0');
    } catch (e) { /* private mode */ }
    labelSound();
  },
};
$$('[data-flower]').forEach((b) =>
  b.addEventListener('click', () => {
    const at = offerAt();
    off.flowers(b.dataset.flower, at);
    amb.ding(at.x, 0.5, at.z);
    const names = { jasmine: ['茉莉花', 'jasmine', 'စံပယ်ပန်း'], padauk: ['檀香紫檀花', 'padauk', 'ပိတောက်ပန်း'], rose: ['玫瑰', 'roses', 'နှင်းဆီပန်း'], lotus: ['莲花', 'lotus', 'ကြာပန်း'] }[b.dataset.flower];
    toast([`献上${names[0]}`, `An offering of ${names[1]}`, `${names[2]} ကပ်လှူသည်`]);
  })
);

// ---------------------------------------------------------------- views
let follow = null;
const leave = $('#leave');
function stopFollow() {
  if (!follow) return;
  follow = null;
  leave.hidden = true;
}
function viewOf(target, el, zoom, az = azNow()) {
  return { target, offset: dirOf(az, DEG(el)).multiplyScalar(DIST), zoom };
}
function look(id, el = 26, k = 0.6, which = 0) {
  const o = tagged[id][which];
  box.setFromObject(o);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const zoom = THREE.MathUtils.clamp((view.h * k) / Math.max(s.y, Math.max(s.x, s.z) * 0.9), 1.3, 4.6);
  // face the piece from the side away from the stupa
  const az = Math.atan2(c.x - C.x, c.z - C.z);
  return viewOf(c, el, zoom, az);
}
const VIEWS = {
  stupa: () => viewOf(TOP.clone().setY(plaza.main.height * 0.42), 17, 2.0, azNow()),
  hall: () => look('adoration', 22, 0.45, 2),
  pavilion: () => look('tazaung', 24, 0.5, 1),
  stairs: () => look('stairway', 26, 0.5, 0),
  lions: () => look('chinthe', 18, 0.32, 0),
  above: () => viewOf(home.target.clone(), 74, 1.05, azNow()),
  hill: () => viewOf(new THREE.Vector3(0, hill.bottom * 0.4, 0), 17, 1.0, azNow()),
};
function goView(name) {
  deselect(false);
  setAuto(false);
  stopFollow();
  $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
  if (name === 'monk') {
    follow = monks[Math.floor(Math.random() * monks.length)];
    leave.textContent = tr(['退出跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်']);
    leave.hidden = false;
    const w = follow.walker, a = w.angle + (w.speed / w.radius) * 1.4;
    flyTo(viewOf(new THREE.Vector3(w.center.x + Math.cos(a) * w.radius, 0.9, w.center.z + Math.sin(a) * w.radius), 24, 3.2, Math.PI / 2 - a + 0.45), 1.4);
    return;
  }
  flyTo(VIEWS[name](), 1.6);
}
leave.addEventListener('click', () => (film ? endFilm() : (stopFollow(), flyTo(homeView(), 1.4))));

// ---------------------------------------------------------------- film: a day at the pagoda in about a minute
let film = null;
let filmKeep = null;
function startFilm() {
  closePops();
  deselect(false);
  stopFollow();
  setAuto(false);
  filmKeep = { hour: time.hour, playing: time.playing, kind: wx.kind, fest: off.fest, snow: snow.level, view: captureView() };
  document.body.classList.add('film');
  leave.textContent = tr(['退出电影', 'Leave the film', 'ရုပ်ရှင်မှ ထွက်ရန်']);
  leave.hidden = false;
  setPlaying(false);
  if (snow.level) snow.setLevel(0);
  if (off.fest) off.setFestival(false);
  setWeather('sun');
  wx.bowT = 0;
  const tl = (film = gsap.timeline({ onComplete: endFilm }));
  const shot = (t, v, d) => tl.call(() => flyTo(typeof v === 'function' ? v() : v, d), null, t);
  const hours = (t, a, b, d) => tl.call(() => setHour(a), null, t).to(time, { hour: b, duration: d, ease: 'none' }, t);
  // 1. before dawn: the whole hill, slowly turning
  hours(0, 5.0, 7.0, 10);
  tl.call(() => {
    const v = homeView();
    v.offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.6);
    camera.position.copy(v.target).add(v.offset), controls.target.copy(v.target), (camera.zoom = 0.92), camera.updateProjectionMatrix();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
  }, null, 0);
  tl.call(() => amb.chime(TOP.x, TOP.y, TOP.z, 8, 1.3), null, 6);
  // 2. sunrise on the gold
  tl.call(() => (controls.autoRotate = false), null, 9.5);
  shot(10, () => viewOf(TOP.clone().setY(plaza.main.height * 0.5), 16, 1.9), 3);
  hours(10, 7.0, 9.5, 8);
  // 3. walking with a monk
  tl.call(() => goView('monk'), null, 18);
  hours(18, 9.5, 12, 8);
  // 4. noon from above, then a monsoon shower and a rainbow
  tl.call(() => (stopFollow(), (leave.hidden = false)), null, 26);
  shot(26, () => viewOf(home.target.clone(), 62, 1.0), 2.5);
  hours(26, 12, 14.5, 10);
  tl.call(() => setWeather('rain'), null, 27.5);
  tl.call(() => (setWeather('sun'), setWeather('bow')), null, 33.5);
  // 5. the afternoon: a pavilion, flowers falling before the stupa
  shot(36, () => look('tazaung', 22, 0.5, 1), 2.5);
  hours(36, 15, 17.4, 8);
  tl.call(() => off.flowers('padauk', offerAt()), null, 38);
  tl.call(() => off.flowers('jasmine', offerAt()), null, 39);
  // 6. dusk: the lamps are lit and the bell rings
  shot(44, () => viewOf(C.clone().setY(1), 28, 1.5), 3);
  hours(44, 17.4, 19.6, 8);
  tl.call(() => off.setFestival(true), null, 46);
  tl.call(() => ACTS.bell(), null, 48);
  // 7. night: pull back to the whole hill
  shot(52, homeView, 5);
  tl.call(() => ((controls.autoRotate = true), (controls.autoRotateSpeed = 0.6)), null, 54);
  hours(52, 19.6, 20.6, 8);
  tl.to({}, { duration: 0.1 }, 60);
}
function endFilm() {
  if (!film) return;
  film.kill();
  film = null;
  gsap.killTweensOf(time);
  document.body.classList.remove('film');
  leave.hidden = true;
  stopFollow();
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.45;
  const k = filmKeep;
  setHour(k.hour);
  setPlaying(k.playing);
  setWeather(k.kind);
  wx.bowT = 0;
  off.setFestival(k.fest);
  $('[data-act="fest"]').classList.toggle('on', k.fest);
  if (k.snow) snow.setLevel(k.snow);
  labelWeather();
  flyTo(k.view, 1.2);
  $('[data-act="cinema"]').classList.remove('on');
}

// ---------------------------------------------------------------- screenshot and export
async function shot(width) {
  const btns = $$('[data-act^="shot"]');
  btns.forEach((b) => (b.disabled = true));
  toast(['正在渲染…', 'Rendering…', 'ပုံဖော်နေသည်…'], 8000);
  await new Promise((r) => setTimeout(r, 60));
  const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
  const W2 = width, H2 = Math.round((width * buf.y) / buf.x);
  const ps0 = pixel.pixelSize;
  const ps = Math.max(2, Math.round((ps0 * W2) / buf.x / (width > 5000 ? 2 : 1.5)));
  renderer.setPixelRatio(1);
  renderer.setSize(W2, H2, false);
  pixel.setSize(W2, H2, ps);
  sky.u.uRes.value.set(pixel.lowW, pixel.lowH);
  sky.u.uDiscR.value = Math.max(5, Math.round(pixel.lowH * 0.035));
  snow.flakeMat.uniforms.uPx.value = pixel.lowH / (view.h / camera.zoom);
  frustum(W2, H2);
  pixel.uniforms.uDepthThresh.value = ((view.h / camera.zoom) / pixel.lowH) * 2.6;
  pixel.render();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  resize();
  btns.forEach((b) => (b.disabled = false));
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  download(blob, `shwedagon-${width > 5000 ? '8k' : '4k'}-${stamp}.png`);
  toast(['截图已保存', 'Image saved', 'ဓာတ်ပုံ သိမ်းပြီး']);
}
ACTS.shot = () => shot(3840);
ACTS.shot8k = () => shot(7680);
async function glb(kind) {
  const btn = $(`[data-glb="${kind}"]`);
  btn.disabled = true;
  toast(['正在导出模型…', 'Exporting the model…', 'မော်ဒယ် ထုတ်နေသည်…'], 8000);
  await new Promise((r) => setTimeout(r, 60));
  let roots, local = true;
  if (kind === 'main') roots = tagged.main.slice(0, 1);
  else if (kind === 'tazaung') roots = [tagged.tazaung[0]];
  else if (kind === 'chinthe') roots = [tagged.chinthe[0]];
  else if (kind === 'shrine') roots = [tagged.satellites[0]];
  else (roots = [world]), (local = false);
  try {
    const blob = await exportGLB(roots, { local });
    download(blob, `shwedagon-${kind}.glb`);
    toast(['模型已导出', 'Model saved', 'မော်ဒယ် သိမ်းပြီး']);
  } catch (e) {
    console.error(e);
    toast(['导出失败', 'Export failed', 'ထုတ်၍ မရပါ']);
  }
  btn.disabled = false;
}
$$('[data-glb]').forEach((b) => b.addEventListener('click', () => glb(b.dataset.glb)));

// ---------------------------------------------------------------- dock, pops, buttons
const dock = $('#dock');
function dockSlim() {
  dock.classList.toggle('slim', window.innerWidth > 640 && window.innerWidth < 1060);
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
  pop.hidden = false;
  btn.classList.add('open');
  document.body.classList.add('pop-open');
  const r = btn.getBoundingClientRect(), d = dock.getBoundingClientRect();
  const w = pop.offsetWidth;
  pop.style.left = THREE.MathUtils.clamp(r.left + r.width / 2 - w / 2, 12, window.innerWidth - w - 12) + 'px';
  pop.style.bottom = window.innerHeight - d.top + 10 + 'px';
  pop.style.maxHeight = d.top - 24 + 'px';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.pop) return openPop(b.dataset.pop, b);
  if (b.dataset.wx) return setWeather(b.dataset.wx);
  if (b.dataset.snow) return setSnow(Number(b.dataset.snow));
  if (b.dataset.view) return closePops(), goView(b.dataset.view);
  if (b.dataset.hour) return setHour(Number(b.dataset.hour)), showTime();
  if (b.dataset.tick) return setHour(Number(b.dataset.tick)), showTime();
  if (b.dataset.q) return setQuality(window.innerWidth <= 640 && b.classList.contains('on') ? QKEYS[(QKEYS.indexOf(quality) + 1) % QKEYS.length] : b.dataset.q);
  const a = b.dataset.act;
  if (!a) return;
  if (ACTS[a]) return ACTS[a]();
  if (a === 'rotate') {
    if (!controls.autoRotate) deselect(false), stopFollow();
    setAuto(!controls.autoRotate);
  } else if (a === 'cinema') film ? endFilm() : startFilm();
  else if (a === 'guide') {
    if (cardInfo && cardInfo.kind === 'building' && cardInfo.id === 'platform') deselect(false);
    else clearSelection(), showCard({ kind: 'building', id: 'platform' });
  } else if (a === 'full') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  } else if (a === 'home') {
    setAuto(false);
    stopFollow();
    deselect(false);
    $$('[data-view]').forEach((x) => x.classList.remove('on'));
    flyTo(homeView(), 1.4);
  }
});
$('#fold').addEventListener('click', () => (dock.classList.toggle('folded'), closePops()));
$('#lang').addEventListener('click', () => nextLang());
const setBare = (on) => (document.body.classList.toggle('bare', on), closePops());
$('#hide').addEventListener('click', () => setBare(true));
$('#show').addEventListener('click', () => setBare(false));
function setQuality(q) {
  quality = q;
  $$('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
  const s = QUALITY[q].shadow;
  if (sun.shadow.mapSize.x !== s) {
    sun.shadow.mapSize.set(s, s);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  try {
    localStorage.setItem('pagoda-q', q);
  } catch (e) { /* private mode */ }
  resize();
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return;
  const k = e.key.toLowerCase();
  const hours = { 1: 6.6, 2: 12, 3: 17.5, 4: 19.8 };
  if (hours[k]) setHour(hours[k]);
  else if (k === ' ') e.preventDefault(), setPlaying(!time.playing);
  else if (k === 'h') setBare(!document.body.classList.contains('bare'));
  else if (k === 'l') nextLang();
  else if (k === 'p') setQuality(QKEYS[(QKEYS.indexOf(quality) + 1) % QKEYS.length]);
  else if (k === 's') setSnow((snow.level + 1) % SNOW_LEVELS.length);
  else if (k === 'r') setAuto(false), rotateBy(-Math.PI / 2);
  else if (k === 'c') film ? endFilm() : startFilm();
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  else if (k === '0') deselect(false), stopFollow(), flyTo(homeView(), 1.4);
  else if (k === 'escape') film ? endFilm() : follow ? (stopFollow(), flyTo(homeView(), 1.4)) : (closePops(), deselect());
});
onLang(() => {
  renderCard();
  if (follow && !film) leave.textContent = tr(['退出跟随', 'Stop following', 'နောက်လိုက်ခြင်း ရပ်ရန်']);
  if (film) leave.textContent = tr(['退出电影', 'Leave the film', 'ရုပ်ရှင်မှ ထွက်ရန်']);
});

// ---------------------------------------------------------------- the light of the hour
const st = newState();
const COLD = new THREE.Color('#cfdcf5');
const COLD_GROUND = new THREE.Color('#a9b8d2');
const COLD_TINT = new THREE.Color('#f1f6ff');
const FOGC = new THREE.Color();
const MIST = new THREE.Color('#dfe4ea');
const tmpC = new THREE.Color();
function applyLight(t, dt) {
  stateAt(time.hour, st);
  const night = nightAt(time.hour);
  const cover = wx.cover, rainK = wx.rain, mood = snow.mood || 0;
  const dim = (1 - 0.6 * Math.pow(cover, 1.6)) * (1 - 0.35 * rainK) * (1 - 0.3 * wx.fog);
  sun.position.copy(st.sunDir).multiplyScalar(45);
  sun.color.copy(st.sunColor);
  sun.intensity = st.sunInt * dim * (1 - 0.32 * mood);
  hemi.color.copy(st.hemiSky);
  hemi.groundColor.copy(st.hemiGround);
  hemi.intensity = st.hemiInt * (1 + 0.25 * cover + (night > 0.5 ? 0.15 : 0.5) * mood) + wx.flash * 2.5;
  const mainSel = sel && sel.kind === 'building' && sel.id === 'main' ? 1 : 0;
  const glow = st.glow * (1 + 0.25 * cover * (1 - night));
  M.goldMain.emissiveIntensity = glow + Math.max(hoverMain, mainSel) * 0.45;
  M.goldBrick.emissiveIntensity = glow + Math.max(hoverMain, mainSel) * 0.45;
  M.gold.emissiveIntensity = glow * 0.7;
  M.lamp.emissiveIntensity = 0.15 + st.lamps * 1.6 + (off.fest ? night * 0.6 : 0);
  M.jewel.emissiveIntensity = st.jewel * (0.6 + 0.4 * Math.sin(t * 3.1) * Math.sin(t * 1.7));
  for (const l of floods) l.intensity = st.flood * 3.2;
  const tint = pixel.uniforms.uTint.value.copy(st.tint);
  pixel.uniforms.uSat.value = st.sat * (1 - 0.2 * rainK);
  if (mood) {
    hemi.color.lerp(COLD, 0.45 * mood);
    hemi.groundColor.lerp(COLD_GROUND, 0.5 * snow.cover);
    tint.lerp(COLD_TINT, 0.6 * mood);
  }
  if (wx.flash) tint.multiplyScalar(1 + wx.flash * 0.5);
  // the sky
  const u = sky.u, grey = Math.min(0.85, cover * 0.45 + rainK * 0.45 + mood * 0.5);
  const dark = 1 - 0.3 * rainK;
  u.uTop.value.copy(st.skyTop).multiplyScalar(dark);
  u.uMid.value.copy(st.skyMid).multiplyScalar(dark);
  u.uLow.value.copy(st.skyLow).multiplyScalar(dark);
  u.uGrey.value = grey;
  u.uStars.value = st.stars * (1 - Math.min(1, cover * 1.1 + rainK));
  u.uTime.value = t;
  u.uFlash.value = wx.flash * 0.7;
  u.uBow.value = wx.bow * (1 - night) * (1 - rainK);
  // sun and moon cross the top of the picture
  const sunK = THREE.MathUtils.clamp((time.hour - 5.9) / 12.6, 0, 1);
  const moonK = THREE.MathUtils.clamp((((time.hour - 18.6 + 24) % 24)) / 11.5, 0, 1);
  const vis = 1 - Math.min(1, Math.pow(cover, 2) * 1.1 + rainK);
  if (night < 0.5) u.uDisc.value.set(0.14 + 0.72 * sunK, 0.48 + 0.4 * Math.sin(Math.PI * sunK), (1 - night * 2) * vis * st.disc, 0);
  else u.uDisc.value.set(0.86 - 0.72 * moonK, 0.52 + 0.36 * Math.sin(Math.PI * moonK), 0, (night * 2 - 1) * vis);
  u.uSunCol.value.copy(st.sunColor);
  skyBg.copy(u.uLow.value);
  // fog: morning mist, or the grey veil of rain
  const f = Math.min(1, wx.fog + rainK * 0.45 + mood * 0.25);
  FOGC.copy(st.skyLow).lerp(MIST, 0.5 * (1 - night)).multiplyScalar(0.55 + 0.45 * (1 - night * 0.6));
  scene.fog.color.copy(tmpC.copy(FOGC).lerp(u.uMid.value, 0.25));
  scene.fog.near = 100 - 62 * f;
  scene.fog.far = 140 - 58 * f;
  return night;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const fpsEl = $('#fps');
let frames = 0, fpsT = 0;
const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  frames++;
  if ((fpsT += dt) > 0.5) (fpsEl.textContent = Math.round(frames / fpsT)), (frames = fpsT = 0);
  if (time.playing && !film) setHour(time.hour + dt * hps());
  showTime();
  // weather drifts toward what was asked for
  const ease = (a, b, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  wx.rain = ease(wx.rain, wx.rainT, 2.5);
  wx.cover = ease(wx.cover, wx.coverT, 3);
  wx.fog = ease(wx.fog, wx.fogT, 3);
  wx.bow = ease(wx.bow, wx.bowT, 2.5);
  wx.wet = ease(wx.wet, wx.rain > 0.15 ? 1 : 0, wx.rain > 0.15 ? 5 : 40);
  wet.value = wx.wet * (1 - snow.cover);
  if (wx.storm) {
    if ((wx.bolt -= dt) < 0) (wx.bolt = 3 + Math.random() * 8), (wx.flash = 1), amb.thunder(0.4 + Math.random() * 1.6, 0.6 + Math.random() * 0.4);
  }
  wx.flash = wx.flash > 0.02 ? wx.flash * Math.exp(-dt * 7) * (Math.random() < 0.08 ? 1.8 : 1) : 0;
  wx.flash = Math.min(wx.flash, 1);
  hoverMain += (hoverMainT - hoverMain) * (1 - Math.exp(-dt * 8));
  const artPx = pixel.lowH / (view.h / camera.zoom);
  snow.update(dt, artPx, wx.wind);
  rain.update(dt, wx.rain, wx.wind);
  const night = applyLight(t, dt);

  if (follow) {
    const p = follow.root.position;
    if (!flyTween) {
      // move the eye with the target, so the angle stays put
      const d = new THREE.Vector3(p.x, 0.9, p.z).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 3));
      controls.target.add(d);
      camera.position.add(d);
      // and swing round so the monk is always seen from outside the circle, never behind the stupa
      const w = follow.walker, want = dirOf(Math.PI / 2 - w.angle + 0.45, DEG(24)).multiplyScalar(DIST);
      const off = camera.position.clone().sub(controls.target).lerp(want, 1 - Math.exp(-dt * 1.5)).setLength(DIST);
      camera.position.copy(controls.target).add(off);
    }
  }
  controls.update(dt);
  pixel.uniforms.uDepthThresh.value = ((view.h / camera.zoom) / view.devH) * pixel.pixelSize * 2.6;

  for (const s of swayers) s(t);
  for (const p of people) p.update(t, dt);
  incense.update(dt);
  birds.update(t, dt);
  off.update(t, dt, night);
  const cd = camera.position.clone().sub(controls.target);
  clouds.update(dt, wx.cover, Math.min(1, wx.rain + snow.mood * 0.6), wx.wind, cd);
  updateFx(dt, t);
  plaza.main.orb.rotation.y = t * 0.8;
  for (const l of plaza.lamps) if (l.material === M.flame) l.scale.y = 0.85 + 0.3 * Math.abs(Math.sin(t * 9 + l.position.x * 7));

  if (amb.on) {
    const rgt = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    Object.assign(ear, { x: controls.target.x + cd.x * 0.25 / camera.zoom, y: controls.target.y + cd.y * 0.25 / camera.zoom, z: controls.target.z + cd.z * 0.25 / camera.zoom, rx: rgt.x, rz: rgt.z });
    amb.update(dt, { hour: time.hour, night, rain: wx.rain, wind: wx.wind, snow: snow.fall || 0, crowd: 1 - night * 0.6, top: [TOP.x, TOP.y, TOP.z], gongAt: [C.x + 8, 1.2, C.z + 8], ear });
  }
  pixel.render();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
new ResizeObserver(() => resize()).observe(canvas);
$$('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === quality));
setQuality(quality);
const snowParam = Number(params.get('snow'));
if (SNOW_LEVELS[snowParam] && snowParam > 0) setSnow(snowParam, true);
labelWeather();
labelSound();
setPlaying(params.get('pause') !== '1');
await step(100);
applyLight(0, 0);
requestAnimationFrame(frame);
requestAnimationFrame(() => $('#loading').classList.add('done'));

window.diorama = {
  renderer, scene, world, fx, pixel, snow, people, camera, controls, sun, M, wx, time, off, amb, sky, clouds, rain, baked, tagged,
  setHour, setWeather, setSnow, setWind, setQuality, goView, startFilm, endFilm, acts: ACTS, select: (p) => selectPerson(p),
};
