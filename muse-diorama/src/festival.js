// Thingyan, the water festival: a pavilion stage (mandat) on the plaza by the roundabout,
// splashing platforms with hoses and water barrels along Border Avenue, bunting and yellow
// padauk flowers across the street, dancers on the stage and splashers along the road.
// Three acts on the stage, each with its own costumes, lights and music pattern.
import * as THREE from 'three';
import { G, Builder, chamferBox, box, cyl, T, rng } from './core.js';
import { RB, KERB, occupyRot } from './layout.js';
import { kitMaterials, hipRoof, signBoard, Place } from './kit.js';

export const ACTS = [
  { name: ['传统舞蹈', 'Traditional dance', 'ရိုးရာအက', 'ระบำพื้นเมือง'], cols: ['#e86a9a', '#3a9a5a', '#f2c230'], light: '#ffb070', tempo: 96 },
  { name: ['长鼓队', 'Long-drum troupe', 'အိုးစည်ဗုံမောင်း', 'กลองยาว'], cols: ['#c8302a', '#f4f1ea', '#e0a02a'], light: '#ff6a3a', tempo: 120 },
  { name: ['流行歌舞', 'Pop show', 'ခေတ်ပေါ်သီချင်း', 'โชว์เพลงป๊อป'], cols: ['#3a6ae8', '#e83ad8', '#3ae8c8'], light: '#8a6aff', tempo: 128 },
];

export function buildFestival(scene, atlas) {
  const B = new Builder();
  const r = rng(413);
  const kit = kitMaterials(atlas.texture());
  const group = new THREE.Group();
  group.name = 'festival';
  group.visible = false;
  scene.add(group);
  // ---- the stage on the south-east plaza of the roundabout, facing it
  const sx = RB.x + 30, sz = RB.z + 30, yaw = Math.atan2(RB.x - sx, RB.z - sz);
  const P = new Place(B, T(sx, KERB, sz, yaw));
  P.add('wood', chamferBox(14, 1.3, 9, 0.1), 0, 0, 0, '#7a5232');
  P.add('trim', box(14.2, 0.2, 9.2), 0, 1.3, 0, '#d9a744');
  for (let i = 0; i < 6; i++) P.add('wood', box(1.6, 0.25, 0.9), -1.5 + (i % 3) * 1.5, 0.0 + (i < 3 ? 0.3 : 0.7), 5 - (i < 3 ? 0.4 : 0.9), '#6a4a2e'); // steps
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.add('red', chamferBox(0.45, 6.5, 0.45, 0.08), a * 6.6, 1.3, b * 4.2, '#a8261e');
  for (let t = 0; t < 4; t++) P.add('tile', hipRoof(16 - t * 3.4, 11 - t * 2.4, 1.4), 0, 7.8 + t * 1.25, 0, t % 2 ? '#b8322a' : '#9c2a22');
  P.add('gold', cyl(0.03, 0.4, 2.8, 10), 0, 12.8, 0, '#e2b24a');
  // backdrop with the festival name
  const rect = atlas.add([['သင်္ကြန်ပွဲတော်', '#fff2c4', 800, 1.3], ['THINGYAN · 泼水节 · สงกรานต์', '#fff2c4', 700, 0.9]], { bg: '#8a1c1c', bg2: '#5a0f0f', border: '#f0c86a' });
  signBoard(P, 0, 5.0, -4.0, 11, 2.4, rect);
  P.add('cloth', box(12.6, 4.6, 0.08), 0, 1.3, -4.25, '#e0b02a');
  // padauk flowers along the eaves
  for (let i = 0; i < 40; i++) P.add('flower', new THREE.IcosahedronGeometry(0.22, 0), -7 + (i / 39) * 14, 7.6 - Math.sin((i / 39) * Math.PI) * 0.5, 4.5, i % 3 ? '#f2c230' : '#e8a020');
  // stage lights on a truss
  const lamps = [];
  for (let i = 0; i < 6; i++) {
    const lx = -5 + i * 2;
    P.add('metal', cyl(0.18, 0.24, 0.5, 8), lx, 7.1, 3.9, '#2a2a2a');
    P.add('bulb', new THREE.SphereGeometry(0.2, 8, 6), lx, 7.0, 4.1, '#ffffff', { glow: -1 });
    lamps.push(lx);
  }
  occupyRot(sx, sz, 14, 9, yaw);
  // ---- splash platforms with hoses along Border Avenue (x = 0, z 10..120), both sides
  const splashers = [];
  const pads = [];
  for (const side of [-1, 1]) {
    for (let z = 22; z < 118; z += 24) {
      const px = side * 11.2, pz = z;
      const Q = new Place(B, T(px, KERB, pz, side > 0 ? -Math.PI / 2 : Math.PI / 2));
      Q.add('wood', box(6, 1.2, 3), 0, 0, 0, '#8a6a48');
      Q.add('cloth', new THREE.ConeGeometry(4.2, 1.2, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 0.6), 0, 4.4, 0, r.pick(['#e83a3a', '#3a8ae8', '#f2c230', '#3ab85a']));
      for (const a of [-1, 1]) for (const b of [-1, 1]) Q.add('metal', cyl(0.05, 0.05, 3.2, 6), a * 2.9, 1.2, b * 1.4, '#c9ccd0');
      // barrels and a hose
      for (let i = 0; i < 3; i++) Q.add('plastic', cyl(0.4, 0.4, 0.95, 12), -2.2 + i * 0.9, 1.2, -1.0, r.pick(['#2a6ad8', '#e8e4da', '#d8302a']));
      pads.push([px, pz]);
      // two splashers on each platform, facing the road
      for (const k of [-1, 1]) splashers.push([px - side * 0.6, KERB + 1.2, pz + k * 1.4, side > 0 ? -Math.PI / 2 : Math.PI / 2]);
    }
  }
  // splashers on the pavement too
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, z = 14 + i * 10.5;
    splashers.push([side * 9.2, KERB, z, side > 0 ? -Math.PI / 2 : Math.PI / 2]);
  }
  // bunting across the avenue: strings of small triangular flags
  for (let z = 16; z < 124; z += 9) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector3(-10 + t * 20, 7.5 - Math.sin(t * Math.PI) * 1.1, z));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    B.add('wire', new THREE.TubeGeometry(c, 16, 0.02, 3), new THREE.Matrix4(), '#202020');
    for (let i = 1; i < 16; i++) {
      const p = c.getPoint(i / 16);
      B.add('cloth', new THREE.ConeGeometry(0.22, 0.5, 3).rotateX(Math.PI), T(p.x, p.y - 0.25, p.z), ['#e83a3a', '#f2c230', '#3a8ae8', '#3ab85a', '#f4f1ea'][i % 5]);
    }
  }
  const mats = {
    wood: kit.wood,
    trim: kit.trim,
    red: kit.paintMetal,
    tile: kit.tile,
    gold: kit.gold,
    sign: kit.sign,
    paintMetal: kit.paintMetal,
    cloth: kit.cloth,
    flower: kit.plastic,
    metal: kit.metal,
    bulb: kit.bulb,
    plastic: kit.plastic,
    wire: kit.wire,
  };
  const meshes = B.build(mats, group);
  atlas.texture().needsUpdate = true;
  // the stage's coloured light pool (a big soft disc on the plaza)
  const gcv = document.createElement('canvas');
  gcv.width = gcv.height = 128;
  const gc = gcv.getContext('2d'), gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  gg.addColorStop(0, 'rgba(255,255,255,1)');
  gg.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  gg.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = gg;
  gc.fillRect(0, 0, 128, 128);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb070', map: new THREE.CanvasTexture(gcv), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(sx + Math.sin(yaw) * 6, KERB + 1.35, sz + Math.cos(yaw) * 6);
  glow.renderOrder = 3;
  group.add(glow);
  // dancers stand on the stage in two rows
  const stage = [];
  for (let i = 0; i < 6; i++) {
    const lx = -4 + (i % 3) * 4, lz = i < 3 ? 1.2 : -1.6;
    const x = sx + Math.cos(yaw) * lx + Math.sin(yaw) * lz, z = sz - Math.sin(yaw) * lx + Math.cos(yaw) * lz;
    stage.push([x, KERB + 1.3, z, yaw]);
  }
  let act = 0;
  const api = {
    group,
    meshes,
    stage,
    splashers,
    pads,
    center: new THREE.Vector3(sx, KERB + 4, sz),
    yaw,
    acts: ACTS,
    get act() {
      return act;
    },
    nextAct() {
      act = (act + 1) % ACTS.length;
      glow.material.color.set(ACTS[act].light);
      return act;
    },
    update(dt, on, night) {
      group.visible = on > 0.01;
      const k = Math.sin(G.uTime.value * (ACTS[act].tempo / 60) * Math.PI) * 0.5 + 0.5;
      glow.material.opacity = on * (0.12 + night * 0.25) * (0.7 + k * 0.3);
    },
    /** is the point on the stage (for clicks) */
    onStage(x, z) {
      const dx = x - sx, dz = z - sz;
      const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw), lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      return Math.abs(lx) < 7.5 && Math.abs(lz) < 5;
    },
    /** is the point on the festival street */
    onStreet(x, z) {
      return Math.abs(x) < 12 && z > 8 && z < 126;
    },
  };
  return api;
}
