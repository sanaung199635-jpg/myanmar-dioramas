// Rih Dil, the heart-shaped lake, in its basin on the hilltop: still water that is dark in the
// middle and green-brown at the edges with slow ripples and the sky in it, reeds along the shore,
// a gravel path all the way round with lamps and benches, a timber viewing pavilion at the tip of
// the heart where the stair arrives, a wooden pier, a three-language sign, and a small Chin church
// with a bell tower on the slope below. Returns the same shape as the old pagoda module, so the
// people, the pigeons and the views can use it.
import * as THREE from 'three';
import { G, Builder, std, chamferBox, box, cyl, T, rng } from './core.js';
import { PAGODA, LAKE, heartD, terrainY, occupyRot, occupy } from './layout.js';
import { kitMaterials, hipRoof, gableRoof, windowAt, Place } from './kit.js';
import { canvasTex, fitText } from './text.js';

/** a point on the contour heartD = off, along the ray at angle a from the heart's centre */
export function heartPoint(a, off = 0) {
  const dx = Math.cos(a), dz = Math.sin(a);
  let lo = 0, hi = LAKE.S * 1.5;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (heartD(LAKE.x + dx * m, LAKE.z + dz * m) < off) lo = m;
    else hi = m;
  }
  return new THREE.Vector3(LAKE.x + dx * lo, 0, LAKE.z + dz * lo);
}

function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.06, metalness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.uniforms.uLake = { value: new THREE.Vector3(LAKE.x, LAKE.z, LAKE.S) };
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vW;
uniform float uTime;
uniform vec3 uLake;
float heart(vec2 w) {
  vec2 p = vec2(abs(w.x - uLake.x) / uLake.z, 0.55 - (w.y - uLake.y) / uLake.z);
  float d;
  if (p.y + p.x > 1.0) d = length(p - vec2(0.25, 0.75)) - 0.353553;
  else {
    float m = 0.5 * max(p.x + p.y, 0.0);
    d = sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - vec2(m), p - vec2(m)))) * sign(p.x - p.y);
  }
  return d * uLake.z;
}
` +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  float hd = heart(vW.xz);
  if (hd > 1.4) discard;
  diffuseColor.rgb = mix(vec3(0.045, 0.12, 0.125), vec3(0.24, 0.31, 0.2), smoothstep(-16.0, 1.0, hd));`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
  {
    vec2 q = vW.xz * 0.4;
    float t = uTime;
    vec3 pn = vec3(sin(q.x * 1.7 + t * 0.9) + sin(q.y * 2.3 - t * 0.7 + q.x), 0.0, cos(q.y * 1.9 + t * 0.8) + sin(q.x * 2.1 + q.y * 0.7 + t * 0.6));
    normal = normalize(normal + (viewMatrix * vec4(pn.x * 0.012, 0.0, pn.z * 0.012, 0.0)).xyz);
  }`
        );
  };
  return m;
}

function signTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const c = cv.getContext('2d');
  c.fillStyle = '#3a2a1c';
  c.fillRect(0, 0, 1024, 384);
  c.strokeStyle = '#e8d6a8';
  c.lineWidth = 10;
  c.strokeRect(14, 14, 996, 356);
  fitText(c, 'RIH DIL', 40, 30, 944, 130, { color: '#fff4d6', weight: 800 });
  fitText(c, 'ရိဒ်ကန်', 40, 170, 944, 100, { color: '#f6e2a6', weight: 700 });
  fitText(c, '心形湖 · HEART LAKE', 120, 284, 784, 70, { color: '#f6e2a6', weight: 700 });
  return canvasTex(cv);
}

export function buildLake(scene) {
  const B = new Builder();
  const r = rng(77);
  const Y = PAGODA.h;
  const lights = [];
  // ---- the water: a grid over the heart's bounding box; the shader trims it to the heart
  const W = LAKE.S * 1.4, D = LAKE.S * 1.35;
  const geo = new THREE.PlaneGeometry(W, D, 1, 1).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(geo, waterMaterial());
  water.position.set(LAKE.x, LAKE.level, LAKE.z - LAKE.S * 0.02);
  water.receiveShadow = true;
  water.name = 'rih-dil';
  scene.add(water);
  for (let z = Math.floor(LAKE.z - D / 2); z < LAKE.z + D / 2; z++)
    for (let x = Math.floor(LAKE.x - W / 2); x < LAKE.x + W / 2; x++) if (heartD(x + 0.5, z + 0.5) < 1.5) occupy(x, z, x + 0.5, z + 0.5, 2);
  // ---- reeds and rushes along the shore
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2;
    const p = heartPoint(a, r.range(-1.6, 1.4));
    if (p.z > LAKE.z + LAKE.S * 0.4 && Math.abs(p.x - LAKE.x) < 6) continue; // keep the tip open for the view
    if (Math.abs(a) < 0.12) continue; // the pier
    const h = r.range(0.8, 1.9);
    B.add('reed', cyl(0.01, 0.05, h, 4), T(p.x + r.range(-0.4, 0.4), LAKE.level - 0.2, p.z + r.range(-0.4, 0.4), 0, r.range(-0.15, 0.15), r.range(-0.15, 0.15)), r.pick(['#6a7a3a', '#7a8a44', '#5a6a32', '#8a8a52']));
  }
  // lily pads in the shallows
  for (let i = 0; i < 120; i++) {
    const p = heartPoint(r() * Math.PI * 2, r.range(-7, -2.5));
    B.add('leaf', cyl(r.range(0.35, 0.6), r.range(0.35, 0.6), 0.03, 10), T(p.x, LAKE.level + 0.03, p.z), r.pick(['#3f6a2a', '#4a7a32', '#5a7a3a']));
    if (r.chance(0.15)) B.add('flower', new THREE.SphereGeometry(0.16, 8, 6), T(p.x + 0.2, LAKE.level + 0.12, p.z), r.pick(['#f2d2dc', '#fff6f0']));
  }
  // ---- the gravel path round the lake, with lamps and benches facing the water
  const ring = [];
  const N = 96;
  for (let i = 0; i < N; i++) {
    const a = -(i / N) * Math.PI * 2;
    const p = heartPoint(a, 7);
    p.y = Y + 0.2;
    ring.push(p);
  }
  for (let i = 0; i < N; i++) {
    const p = ring[i], q = ring[(i + 1) % N];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    B.add('gravel', box(2.4, 0.08, len + 0.4), T((p.x + q.x) / 2, Y - 0.02, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z)), '#b8ab90');
  }
  const benches = [];
  for (let i = 0; i < 14; i++) {
    const k = Math.floor((i / 14) * N + 3) % N;
    const p = ring[k], q = ring[(k + 1) % N];
    // the bench stands on the lake side of the path, facing the water
    const tx = q.x - p.x, tz = q.z - p.z, l = Math.hypot(tx, tz);
    let nx = -tz / l, nz = tx / l;
    if (heartD(p.x + nx * 3, p.z + nz * 3) > heartD(p.x, p.z)) (nx = -nx), (nz = -nz);
    const bx = p.x - nx * 2.2, bz = p.z - nz * 2.2;
    const yaw = Math.atan2(nx, nz);
    if (i % 2 === 0) {
      B.add('wood', box(1.8, 0.08, 0.5), T(bx, Y + 0.42, bz, yaw), '#7a5232');
      B.add('wood', box(1.8, 0.4, 0.06), T(bx - nx * 0.25, Y + 0.5, bz - nz * 0.25, yaw), '#7a5232');
      for (const s of [-0.75, 0.75]) B.add('metal', box(0.06, 0.42, 0.45), T(bx + Math.cos(yaw) * s, Y, bz - Math.sin(yaw) * s, yaw), '#3a3d40');
      benches.push({ x: bx, z: bz, face: yaw });
    } else {
      const lx = p.x - nx * 2.2, lz = p.z - nz * 2.2;
      B.add('metal', cyl(0.07, 0.1, 3.2, 8), T(lx, Y, lz), '#2f3236');
      B.add('bulb', new THREE.SphereGeometry(0.28, 12, 8), T(lx, Y + 3.4, lz), '#fff0cc', { glow: -2 });
      lights.push({ x: lx, z: lz, r: 9, c: '#ffd9a0', k: 'lamp', i: 0.8 });
    }
  }
  // ---- the viewing pavilion at the tip of the heart, where the stair comes up
  const tip = heartPoint(Math.PI / 2, 0);
  const pv = { x: LAKE.x, z: tip.z + 11 };
  {
    const P = new Place(B, T(pv.x, Y, pv.z));
    P.add('wood', box(10, 0.5, 8), 0, 0, 0, '#8a6040');
    for (const [a, b] of [[-4.4, -3.4], [4.4, -3.4], [-4.4, 3.4], [4.4, 3.4], [0, -3.4], [0, 3.4]]) P.add('wood', cyl(0.18, 0.2, 3.6, 8), a, 0.5, b, '#5a3a22');
    for (const s of [-1, 1]) P.add('wood', box(10, 0.8, 0.12), 0, 0.5, s * 3.9, '#6a4a2e');
    P.add('tin', hipRoof(11.6, 9.4, 2.4), 0, 4.1, 0, '#a2322a');
    P.add('tin', hipRoof(4.6, 3.6, 1.4), 0, 6.2, 0, '#b8423a');
    P.add('wood', box(11, 0.3, 0.3), 0, 3.95, 0, '#4a3020');
    occupyRot(pv.x, pv.z, 10, 0.6, 0);
    lights.push({ x: pv.x, z: pv.z, r: 10, c: '#ffcf8a', k: 'lamp', i: 0.9 });
  }
  // the sign beside the pavilion
  const signPos = new THREE.Vector3(pv.x + 9, Y, pv.z - 2);
  for (const s of [-1, 1]) B.add('wood', box(0.3, 3.2, 0.3), T(signPos.x + s * 2.4, Y, signPos.z), '#4a3020');
  B.add('wood', box(5.6, 2.3, 0.25), T(signPos.x, Y + 1.6, signPos.z), '#3a2a1c');
  // ---- the pier on the right-hand lobe
  {
    const a = 0; // +x
    const p0 = heartPoint(a, 6), p1 = heartPoint(a, -12);
    const len = Math.hypot(p1.x - p0.x, p1.z - p0.z), yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    const cx = (p0.x + p1.x) / 2, cz = (p0.z + p1.z) / 2;
    B.add('wood', box(2.2, 0.18, len), T(cx, LAKE.level + 0.55, cz, yaw), '#8a6a48');
    for (let t = 0; t <= len; t += 2.4)
      for (const s of [-1, 1]) {
        const x = p0.x + ((p1.x - p0.x) * t) / len + Math.cos(yaw) * s * 1.0, z = p0.z + ((p1.z - p0.z) * t) / len - Math.sin(yaw) * s * 1.0;
        B.add('wood', cyl(0.1, 0.1, 2.8, 6), T(x, LAKE.level - 2.2, z), '#5a4030');
      }
    // two rowing boats tied up
    for (const s of [-1, 1]) {
      const bx = p1.x + Math.cos(yaw) * s * 2.4 - Math.sin(yaw) * 3, bz = p1.z - Math.sin(yaw) * s * 2.4 - Math.cos(yaw) * 3;
      B.add('wood', new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.75, 0.45, 2.3), T(bx, LAKE.level + 0.3, bz, yaw), s > 0 ? '#3a6a8a' : '#a8422a');
    }
  }
  // ---- the small Chin church on the slope below the lake, on posts
  const church = { x: -82, z: -142 };
  {
    const { x: mx, z: mz } = church;
    const ys = [[-8, -5], [8, -5], [-8, 5], [8, 5], [0, 9]].map(([a, b]) => terrainY(mx + a, mz + b));
    const lo = Math.min(...ys), top = Math.max(...ys) + 1.2;
    const P = new Place(B, T(mx, 0, mz, 0.2));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) P.add('wood', cyl(0.2, 0.24, top - lo + 1.5, 8), -7.5 + i * 3, lo - 1.5, -4.5 + j * 3, '#4a3524');
    P.add('wood', box(17, 0.4, 11), 0, top, 0, '#7a5232');
    P.add('wall', chamferBox(15, 4.2, 9, 0.08), 0, top + 0.4, 0, '#f2efe8');
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) P.add('glass', box(1.0, 1.9, 0.08), -5.4 + k * 3.6, top + 1.6, s * 4.53, '#4a6a8a');
    P.add('tin', gableRoof(16.4, 10.4, 3.4), 0, top + 4.6, 0, '#b0302a');
    // the bell tower at the front (towards +x), with a cross
    P.add('wall', chamferBox(3.4, 9.5, 3.4, 0.08), 8.6, top + 0.4, 0, '#f2efe8');
    P.add('dark', box(1.4, 1.6, 3.5), 8.6, top + 7.2, 0, '#2a2a2a');
    P.add('dark', box(3.5, 1.6, 1.4), 8.6, top + 7.2, 0, '#2a2a2a');
    P.add('tin', new THREE.ConeGeometry(2.8, 3.4, 4).rotateY(Math.PI / 4), 8.6, top + 9.9 + 1.7, 0, '#b0302a');
    P.add('white', box(0.2, 2.0, 0.2), 8.6, top + 13.3, 0, '#f6f4ee');
    P.add('white', box(0.2, 0.2, 1.2), 8.6, top + 14.6, 0, '#f6f4ee');
    occupyRot(mx, mz, 19, 12, 0.2);
    lights.push({ x: mx, z: mz, r: 10, c: '#ffe0b0', k: 'lamp', i: 0.7 });
  }
  const kit = kitMaterials();
  const mats = {
    reed: std({ roughness: 0.9 }, { sway: 0.15 }),
    leaf: std({ roughness: 0.6 }, { snow: false }),
    flower: std({ roughness: 0.5 }, { snow: false }),
    gravel: std({ roughness: 0.95 }, { bump: 'ground', bumpK: 1.2, road: true }),
    wood: kit.wood,
    tin: kit.tin,
    metal: kit.metal,
    bulb: kit.bulb,
    glass: kit.glass,
    wall: kit.wall,
    dark: std({ roughness: 0.8 }, {}),
    white: std({ roughness: 0.4 }, {}),
  };
  const meshes = B.build(mats, scene);
  meshes.water = water;
  // the sign face
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 2.0), new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.6 }));
  sign.position.set(signPos.x, Y + 2.75, signPos.z + 0.14);
  scene.add(sign);
  return {
    meshes,
    lights,
    smoke: [],
    top: Y + 6,
    ring,
    y: Y + 0.2,
    benches,
    monastery: church,
    church,
    pavilion: pv,
    center: new THREE.Vector3(LAKE.x, Y + 14, LAKE.z),
    deck: new THREE.Vector3(pv.x, Y + 1.8, pv.z),
  };
}
