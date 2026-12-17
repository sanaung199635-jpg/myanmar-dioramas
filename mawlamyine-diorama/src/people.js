// People: one instanced mesh, skinned on the GPU. Each person has 16 bones whose matrices
// (and six clothing colours) are written every frame into a float texture; the vertex shader
// fetches its own bones by instance id. Walking advances the gait by the distance covered,
// so feet never slide. Behaviours: walking the pavements, the bridge walkways and the night
// market, monks climbing the pilgrim stair, pilgrims circling the stupa and kneeling to pray,
// vendors cooking, customers sitting and drinking tea, riders on motorbikes and tuk-tuks,
// dancers and water-splashers at the festival. Umbrellas and raincoats come out in the rain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, rng, clamp, lerp } from './core.js';
import { ROADS, KERB, RB, MARKET, STAIR, stairY, PAGODA, THAI_Z, BLOCKS, occAt, inBlock, terrainY } from './layout.js';
import { bridgeY } from './bridge.js';
import { BRIDGE } from './layout.js';

const NB = 16, NC = 6, TW = NB * 4 + NC;
const B_ = { pelvis: 0, torso: 1, head: 2, uaL: 3, faL: 4, uaR: 5, faR: 6, thL: 7, shL: 8, ftL: 9, thR: 10, shR: 11, ftR: 12, skirt: 13, prop: 14, hat: 15 };
const SLOT = { skin: 0, shirt: 1, lower: 2, hair: 3, shoe: 4, prop: 5 };

// ---------------------------------------------------------------- the body, in bone space
function part(geo, bone, slot) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count;
  g.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(n).fill(bone), 1));
  g.setAttribute('aSlot', new THREE.BufferAttribute(new Float32Array(n).fill(slot), 1));
  return g;
}
const capsule = (r, len, seg = 7) => {
  const g = new THREE.CapsuleGeometry(r, len, 3, seg);
  g.translate(0, -len / 2 - r * 0.6, 0);
  return g;
};
function bodyGeometry() {
  const P = [];
  // pelvis
  {
    const g = new THREE.SphereGeometry(0.15, 10, 8);
    g.scale(1.15, 0.75, 0.85);
    P.push(part(g, B_.pelvis, SLOT.lower));
  }
  // torso: a tapered shape from waist to shoulders, slightly flattened front to back
  {
    const g = new THREE.LatheGeometry([[0.0, 0.0], [0.14, 0.0], [0.15, 0.12], [0.16, 0.3], [0.19, 0.44], [0.17, 0.52], [0.06, 0.56], [0.0, 0.56]].map(([a, b]) => new THREE.Vector2(a, b)), 10);
    g.scale(1.05, 1, 0.66);
    P.push(part(g, B_.torso, SLOT.shirt));
    const neck = new THREE.CylinderGeometry(0.045, 0.05, 0.1, 7);
    neck.translate(0, 0.6, 0);
    P.push(part(neck, B_.torso, SLOT.skin));
  }
  // head: skull, jaw, nose, hair cap
  {
    const g = new THREE.SphereGeometry(0.105, 12, 10);
    g.scale(0.92, 1.08, 1.0);
    g.translate(0, 0.11, 0.0);
    P.push(part(g, B_.head, SLOT.skin));
    const nose = new THREE.ConeGeometry(0.018, 0.04, 4);
    nose.rotateX(Math.PI / 2);
    nose.translate(0, 0.1, 0.105);
    P.push(part(nose, B_.head, SLOT.skin));
    const hair = new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    hair.scale(0.95, 1.05, 1.05);
    hair.rotateX(-0.25);
    hair.translate(0, 0.125, -0.01);
    P.push(part(hair, B_.head, SLOT.hair));
  }
  // arms: sleeve on the upper arm, skin on the forearm and hand
  for (const [ua, fa] of [[B_.uaL, B_.faL], [B_.uaR, B_.faR]]) {
    P.push(part(capsule(0.05, 0.2), ua, SLOT.shirt));
    P.push(part(capsule(0.04, 0.18), fa, SLOT.skin));
    const hand = new THREE.SphereGeometry(0.045, 7, 5);
    hand.scale(0.8, 1.2, 0.6);
    hand.translate(0, -0.3, 0);
    P.push(part(hand, fa, SLOT.skin));
  }
  // legs and feet
  for (const [th, sh, ft] of [[B_.thL, B_.shL, B_.ftL], [B_.thR, B_.shR, B_.ftR]]) {
    P.push(part(capsule(0.07, 0.3), th, SLOT.lower));
    P.push(part(capsule(0.055, 0.3), sh, SLOT.lower));
    const foot = new THREE.BoxGeometry(0.09, 0.06, 0.22);
    foot.translate(0, -0.03, 0.05);
    P.push(part(foot, ft, SLOT.shoe));
  }
  // longyi: a skirt from the waist to the ankles
  {
    const g = new THREE.CylinderGeometry(0.17, 0.2, 0.84, 12, 3, true);
    g.translate(0, -0.42, 0);
    P.push(part(g, B_.skirt, SLOT.lower));
    const end = new THREE.CircleGeometry(0.2, 12);
    end.rotateX(Math.PI / 2);
    end.translate(0, -0.84, 0);
    P.push(part(end, B_.skirt, SLOT.lower));
  }
  // the prop: an umbrella (canopy + stick); scaled to nothing when not carried
  {
    const c = new THREE.ConeGeometry(0.55, 0.22, 10, 1, true);
    c.translate(0, 0.86, 0);
    P.push(part(c, B_.prop, SLOT.prop));
    const s = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4);
    s.translate(0, 0.42, 0);
    P.push(part(s, B_.prop, SLOT.shoe));
  }
  // hat: a conical straw hat
  {
    const c = new THREE.ConeGeometry(0.22, 0.12, 12, 1, true);
    c.translate(0, 0.25, 0);
    P.push(part(c, B_.hat, SLOT.prop));
  }
  const g = mergeGeometries(P);
  g.computeBoundingSphere();
  return g;
}

function skinPatch(sh, tex) {
  sh.uniforms.tBones = { value: tex };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      uniform highp sampler2D tBones;
      attribute float aBone; attribute float aSlot;
      varying vec3 vPCol;
      mat4 tkBone(int b){ int c = b * 4; int row = gl_InstanceID;
        return mat4(texelFetch(tBones, ivec2(c, row), 0), texelFetch(tBones, ivec2(c + 1, row), 0), texelFetch(tBones, ivec2(c + 2, row), 0), texelFetch(tBones, ivec2(c + 3, row), 0)); }`)
    .replace('#include <beginnormal_vertex>', `mat4 tkB = tkBone(int(aBone + 0.5));
      vec3 objectNormal = normalize(mat3(tkB) * normal + vec3(0.0, 1e-5, 0.0));
      vPCol = texelFetch(tBones, ivec2(${NB * 4} + int(aSlot + 0.5), gl_InstanceID), 0).rgb;
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(tangent.xyz);
      #endif`)
    .replace('#include <begin_vertex>', `vec3 transformed = (tkB * vec4(position, 1.0)).xyz;`);
}

// ---------------------------------------------------------------- outfits
const SKIN = ['#c99a74', '#b8865e', '#d8ad86', '#a8744c', '#e0b894', '#9a6a46'];
const HAIR = ['#141110', '#1d1814', '#2a221c', '#3a2c22', '#141414', '#5a5a5a'];
const SHIRT = ['#f4f1ea', '#e8e4da', '#2a4a7a', '#c23a3a', '#3a7a5a', '#e0b04a', '#7a4a8a', '#f0a0b0', '#2a2a2a', '#9ac0e0', '#d87a3a', '#ffffff', '#5a6a7a'];
const LONGYI = ['#3a4a6a', '#5a3a4a', '#2a5a4a', '#6a2a2a', '#4a3a2a', '#7a5a8a', '#a8423a', '#2a3a5a', '#c87a2a', '#3a6a7a'];
const PANTS = ['#2a3040', '#3a3a3a', '#4a5a7a', '#6a5a4a', '#20242a', '#8a7a62'];
const SHOES = ['#2a2420', '#5a4030', '#8a6a4a', '#1a1a1a', '#c9c2b2'];
const UMB = ['#c23a3a', '#2a5a9a', '#3a8a5a', '#e0b04a', '#7a3a8a', '#f0f0f0', '#1a1a1a', '#e86a9a'];
const RAIN = ['#e8d24a', '#4ab0d8', '#e86a3a', '#9ad04a', '#f0f0f0'];

export function buildPeople(scene, { stalls = [], pagoda = null, max = 330 } = {}) {
  const r = rng(717);
  const N = max;
  const data = new Float32Array(TW * N * 4);
  const tex = new THREE.DataTexture(data, TW, N, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  const geo = bodyGeometry();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  mat.onBeforeCompile = (sh) => {
    skinPatch(sh, tex);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPCol;');
  };
  mat.customProgramCacheKey = () => 'tk-people';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    skinPatch(sh, tex);
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '').replace('vec3 transformed = (tkB', 'mat4 tkB = tkBone(int(aBone + 0.5));\nvec3 transformed = (tkB');
    if (!sh.vertexShader.includes('mat4 tkB = tkBone')) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'mat4 tkB = tkBone(int(aBone + 0.5));\nvec3 transformed = (tkB * vec4(position, 1.0)).xyz;');
  };
  depth.customProgramCacheKey = () => 'tk-people-depth';
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'people';
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, new THREE.Matrix4());
  scene.add(mesh);

  // ---------------------------------------------------------------- paths
  const paths = [];
  const yKerb = () => KERB;
  // pavements: kerb height on the blocks and the riverside promenade, the ground elsewhere
  const yWalk = (x, z) => (inBlock(x, z) || (z > 134 && z < 153 && x > MARKET.x0 - 6 && x < MARKET.x1 + 6) ? KERB : Math.max(0, terrainY(x, z)));
  const line = (pts, yf, o = {}) => {
    const p = pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + p[i].distanceTo(p[i - 1]));
    paths.push({ p, L, len: L.at(-1), yf, loop: !!o.loop, kind: o.kind || 'walk', weight: o.weight ?? 1 });
  };
  for (const rd of ROADS) {
    if (rd.kind === 'bridge') continue;
    const [[ax, az], [bx, bz]] = rd.pts;
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    for (const s of [-1, 1]) {
      const off = rd.w / 2 + 1.7;
      // break the pavement where it meets the roundabout
      let seg = [];
      for (let t = 0; t <= len; t += 4) {
        const x = ax + ux * t + uz * off * s, z = az + uz * t - ux * off * s;
        const blocked = Math.hypot(x - RB.x, z - RB.z) < RB.outer + 4 || occAt(x, z) === 1;
        if (blocked) {
          if (seg.length > 3) line(seg, yWalk, { weight: seg.length / 20 });
          seg = [];
        } else seg.push([x, z]);
      }
      if (seg.length > 3) line(seg, yWalk, { weight: seg.length / 20 });
    }
  }
  const RW = BRIDGE.w / 2 + 1.3;
  for (const s of [-1, 1]) line([[BRIDGE.x + s * RW, BRIDGE.z0 - 4], [BRIDGE.x + s * RW, BRIDGE.z1 + 4]], (x, z) => bridgeY(z) + (z > BRIDGE.z0 && z < BRIDGE.z1 ? 0.34 : 0), { weight: 4, kind: 'bridge' });
  for (const dz of [-1.3, 1.3]) line([[MARKET.x0 + 2, MARKET.z + dz], [MARKET.x1 - 2, MARKET.z + dz]], yKerb, { weight: 6, kind: 'market' });
  for (const dx of [-1.6, 1.6]) {
    const pts = [];
    for (let z = STAIR.z0 + 2; z > STAIR.z1 - 1; z -= 2) pts.push([STAIR.x + dx, z]);
    line(pts, (x, z) => stairY(z) + 0.05, { weight: 0, kind: 'stair' });
  }
  const ringPath = pagoda ? paths.length : -1;
  if (pagoda) line(pagoda.ring.map((v) => [v.x, v.z]).concat([[pagoda.ring[0].x, pagoda.ring[0].z]]), () => pagoda.y, { loop: true, weight: 0, kind: 'ring' });
  const walkPaths = paths.filter((p) => p.weight > 0);
  const totalW = walkPaths.reduce((s, p) => s + p.weight, 0);
  const pickPath = () => {
    let k = r() * totalW;
    for (const p of walkPaths) if ((k -= p.weight) <= 0) return p;
    return walkPaths[0];
  };
  const at = (path, d, out) => {
    d = clamp(d, 0, path.len);
    let i = 1;
    while (i < path.L.length - 1 && path.L[i] < d) i++;
    const a = path.p[i - 1], b = path.p[i], t = (d - path.L[i - 1]) / Math.max(1e-6, path.L[i] - path.L[i - 1]);
    out.set(lerp(a.x, b.x, t), 0, lerp(a.z, b.z, t));
    out.y = path.yf(out.x, out.z);
    return Math.atan2(b.x - a.x, b.z - a.z);
  };

  // ---------------------------------------------------------------- agents
  const agents = [];
  const C = (h) => new THREE.Color(h).convertSRGBToLinear();
  function outfit(kind) {
    const o = { skin: C(r.pick(SKIN)), hair: C(r.pick(HAIR)), shoe: C(r.pick(SHOES)), prop: C(r.pick(UMB)), longyi: r.chance(0.55), hat: r.chance(0.08), female: r.chance(0.5) };
    o.shirt = C(r.pick(SHIRT));
    o.lower = C(o.longyi ? r.pick(LONGYI) : r.pick(PANTS));
    o.rain = C(r.pick(RAIN));
    o.h = r.range(0.92, 1.06) * (o.female ? 0.95 : 1);
    if (kind === 'monk') {
      const robe = C(r.chance(0.85) ? '#7a2418' : '#a8402a');
      Object.assign(o, { shirt: robe, lower: robe, hair: o.skin.clone().multiplyScalar(0.8), longyi: true, hat: false, female: false, monk: true });
    }
    if (kind === 'nun') {
      const robe = C('#e8a0a8');
      Object.assign(o, { shirt: robe, lower: C('#b8603a'), hair: o.skin.clone().multiplyScalar(0.85), longyi: true, hat: false, female: true, monk: true });
    }
    if (kind === 'vendor') o.hat = r.chance(0.25);
    return o;
  }
  function add(kind, o = {}) {
    if (agents.length >= N) return null;
    const a = { id: agents.length, kind, pos: new THREE.Vector3(), yaw: 0, phase: r() * 6.28, speed: 0, look: outfit(o.outfit || kind), t: r() * 10, visible: true, ...o };
    a.umbrella = r.chance(0.7);
    agents.push(a);
    return a;
  }
  const W = Math.round(110 * 1);
  for (let i = 0; i < W; i++) {
    const p = pickPath();
    add('walk', { path: p, d: r() * p.len, dir: r.chance(0.5) ? 1 : -1, v: r.range(1.05, 1.45), lane: r.range(-0.6, 0.6), pause: 0, night: p.kind === 'market' && r.chance(0.6) });
  }
  // extra night-market crowd
  const marketPaths = paths.filter((p) => p.kind === 'market');
  for (let i = 0; i < 26; i++) {
    const p = r.pick(marketPaths);
    add('walk', { path: p, d: r() * p.len, dir: r.chance(0.5) ? 1 : -1, v: r.range(0.75, 1.1), lane: r.range(-0.8, 0.8), pause: 0, night: true });
  }
  // monks on the stair, in single file, both ways
  const stairPaths = paths.filter((p) => p.kind === 'stair');
  for (let i = 0; i < 12; i++) {
    const p = stairPaths[i % 2];
    add('walk', { path: p, d: (i / 12) * p.len, dir: i % 2 ? 1 : -1, v: r.range(0.6, 0.8), lane: 0, pause: 0, outfit: i % 5 === 4 ? 'nun' : 'monk', climb: true, monk: true });
  }
  // pilgrims circling the stupa, and some kneeling to pray
  if (pagoda) {
    const ring = paths[ringPath];
    for (let i = 0; i < 12; i++) add('walk', { path: ring, d: r() * ring.len, dir: 1, v: r.range(0.55, 0.8), lane: r.range(-1.5, 1.5), pause: 0, outfit: i % 4 === 0 ? 'monk' : 'walk', loop: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, rr = 15.8 + r.range(-0.5, 0.5);
      const x = PAGODA.x + Math.cos(a) * rr, z = PAGODA.z + Math.sin(a) * rr;
      add('pray', { home: new THREE.Vector3(x, pagoda.y, z), face: Math.atan2(PAGODA.x - x, PAGODA.z - z) });
    }
  }
  // vendors cooking behind their stalls; customers on the stools
  stalls.forEach((s, i) => {
    if (i % 2 === 0) add('cook', { home: new THREE.Vector3(s.vendor.x, s.y, s.vendor.z), face: s.yaw, night: true, food: s.food, outfit: 'vendor' });
    if (i % 3 === 0) add('sit', { home: new THREE.Vector3(s.seat.x, s.y, s.seat.z), face: s.yaw + Math.PI, night: true, h: 0.45 });
  });
  // tea drinkers in front of the teahouses
  const teaSpots = [];
  for (const b of BLOCKS) {
    if (b.use === 'mall') continue;
    teaSpots.push([b.x0 + 30 + r() * 40, b.z1 - 1.9, Math.PI / 2]);
  }
  for (const [x, z, f] of teaSpots) for (let k = 0; k < 2; k++) add('sit', { home: new THREE.Vector3(x + k * 1.2, KERB, z), face: f + k * Math.PI, h: 0.45 });
  const firstFree = agents.length;

  // ---------------------------------------------------------------- posing
  const M = Array.from({ length: NB }, () => new THREE.Matrix4());
  const tmp = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), ts = new THREE.Vector3(1, 1, 1);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function local(m, parent, x, y, z, rx, ry, rz, s = 1) {
    tmp.compose(tv.set(x, y, z), tq.setFromEuler(te.set(rx, ry, rz, 'YXZ')), ts.set(s, s, s));
    m.multiplyMatrices(parent, tmp);
  }
  const root = new THREE.Matrix4();
  /** pose: { bob, lean, twist, thL, thR, shL, shR, ftL, ftR, uaL, uaR, faL, faR, abL, abR, head, hipY, skirt, prop, hat, sit } */
  function writePose(a, P, rain) {
    const k = a.look.h;
    root.compose(a.pos, tq.setFromAxisAngle(tv.set(0, 1, 0), a.yaw), ts.set(k, k, k));
    local(M[B_.pelvis], root, 0, P.hipY + (P.bob || 0), 0, 0, 0, P.roll || 0);
    local(M[B_.torso], M[B_.pelvis], 0, 0.06, 0, P.lean || 0, P.twist || 0, 0);
    local(M[B_.head], M[B_.torso], 0, 0.62, 0, P.head || 0, P.headY || 0, 0);
    local(M[B_.uaL], M[B_.torso], 0.2, 0.5, 0, P.uaL, 0, -(P.abL ?? 0.12));
    local(M[B_.faL], M[B_.uaL], 0, -0.3, 0, P.faL, 0, 0);
    local(M[B_.uaR], M[B_.torso], -0.2, 0.5, 0, P.uaR, 0, P.abR ?? 0.12);
    local(M[B_.faR], M[B_.uaR], 0, -0.3, 0, P.faR, 0, 0);
    local(M[B_.thL], M[B_.pelvis], 0.095, -0.02, 0, P.thL, 0, 0);
    local(M[B_.shL], M[B_.thL], 0, -0.42, 0, P.shL, 0, 0);
    local(M[B_.ftL], M[B_.shL], 0, -0.4, 0, P.ftL || 0, 0, 0);
    local(M[B_.thR], M[B_.pelvis], -0.095, -0.02, 0, P.thR, 0, 0);
    local(M[B_.shR], M[B_.thR], 0, -0.42, 0, P.shR, 0, 0);
    local(M[B_.ftR], M[B_.shR], 0, -0.4, 0, P.ftR || 0, 0, 0);
    if (a.look.longyi && !P.noSkirt) local(M[B_.skirt], M[B_.pelvis], 0, 0.05, 0, (P.thL + P.thR) * 0.25, 0, 0, 1);
    else M[B_.skirt].copy(ZERO);
    if (P.prop) local(M[B_.prop], M[B_.faR], 0, -0.3, 0, -P.faR - P.uaR - (P.lean || 0), 0, -(P.abR ?? 0.12), 1);
    else M[B_.prop].copy(ZERO);
    if (a.look.hat && !rain) local(M[B_.hat], M[B_.head], 0, 0.06, 0, 0, 0, 0);
    else M[B_.hat].copy(ZERO);
    const o = a.id * TW * 4;
    for (let b = 0; b < NB; b++) data.set(M[b].elements, o + b * 16);
    const L = a.look;
    const shirt = rain && !L.monk && a.kind === 'walk' && !P.prop ? L.rain : L.shirt;
    const cols = [L.skin, shirt, L.lower, L.hair, L.shoe, L.prop];
    for (let c = 0; c < NC; c++) {
      const q = o + (NB * 4 + c) * 4;
      data[q] = cols[c].r;
      data[q + 1] = cols[c].g;
      data[q + 2] = cols[c].b;
      data[q + 3] = 1;
    }
  }
  function hide(id) {
    const o = id * TW * 4;
    for (let b = 0; b < NB; b++) data.set(ZERO.elements, o + b * 16);
  }
  /** the walking gait for phase p (radians), speed factor s */
  function gait(p, s, climb) {
    const sw = Math.sin(p), cw = Math.cos(p);
    const amp = 0.42 * s;
    const kneeL = 0.12 + Math.max(0, Math.sin(p + 1.9)) * (0.85 + (climb ? 0.5 : 0)) * s;
    const kneeR = 0.12 + Math.max(0, Math.sin(p + 1.9 + Math.PI)) * (0.85 + (climb ? 0.5 : 0)) * s;
    return {
      hipY: 0.92 + (climb ? -0.03 : 0),
      bob: -Math.abs(cw) * 0.035 * s + 0.015,
      roll: sw * 0.035,
      twist: sw * 0.12 * s,
      lean: 0.05 + (climb ? 0.18 : 0),
      thL: -amp * sw - (climb ? 0.25 : 0),
      thR: amp * sw - (climb ? 0.25 : 0),
      shL: kneeL,
      shR: kneeR,
      ftL: -0.15 * Math.sin(p - 0.6) * s,
      ftR: 0.15 * Math.sin(p - 0.6) * s,
      uaL: 0.38 * sw * s,
      uaR: -0.38 * sw * s,
      faL: -0.25 - Math.max(0, -sw) * 0.3 * s,
      faR: -0.25 - Math.max(0, sw) * 0.3 * s,
      head: 0.04,
    };
  }
  const STRIDE = 1.45; // metres per full gait cycle (two steps)
  const tp = new THREE.Vector3();
  let rainK = 0, festival = 0;
  const near = new Map(); // coarse grid for queries
  const riders = []; // { id, get: () => ({pos, yaw, kind}) }

  function update(dt, { rain = 0, night = 0, market = 0, fest = 0 } = {}) {
    rainK = rain;
    festival = fest;
    const T = G.uTime.value;
    near.clear();
    for (const a of agents) {
      if (a.ride) continue;
      if (a.hidden) {
        a.visible = false;
        hide(a.id);
        continue;
      }
      const showNight = a.night ? market > 0.5 : true;
      if (!showNight || (a.night && a.kind === 'walk' && market < 0.5)) {
        a.visible = false;
        hide(a.id);
        continue;
      }
      a.visible = true;
      let P;
      const raining = rain > 0.25 && a.kind === 'walk' && a.umbrella && !a.monk;
      if (a.kind === 'walk') {
        if (a.pause > 0) {
          a.pause -= dt;
          a.speed = Math.max(0, a.speed - dt * 2);
        } else {
          a.speed = Math.min(a.v * (raining ? 1.15 : 1), a.speed + dt * 1.5);
          if (!a.climb && !a.loop && r() < dt * 0.02) a.pause = r.range(1.5, 6);
        }
        a.d += a.dir * a.speed * dt;
        const path = a.path;
        if (a.loop || path.loop) {
          if (a.d > path.len) a.d -= path.len;
          if (a.d < 0) a.d += path.len;
        } else if (a.d > path.len || a.d < 0) {
          a.d = clamp(a.d, 0, path.len);
          a.dir *= -1;
        }
        const yaw = at(path, a.d, tp) + (a.dir < 0 ? Math.PI : 0);
        // walk on the right of the path, a little to the side
        tp.x += Math.cos(yaw) * a.lane * -1;
        tp.z += -Math.sin(yaw) * a.lane * -1;
        a.pos.copy(tp);
        a.pos.y = path.yf(tp.x, tp.z);
        let dy = yaw - a.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        a.yaw += dy * Math.min(1, dt * 6);
        a.phase += (a.speed * dt) / STRIDE * Math.PI * 2;
        const s = clamp(a.speed / 1.3, 0, 1.15);
        P = s > 0.03 ? gait(a.phase, s, a.climb) : stand(T + a.id);
        if (raining) Object.assign(P, { prop: 1, uaR: -0.55, faR: -1.2, abR: 0.25 });
      } else if (a.kind === 'cook') {
        a.pos.copy(a.home);
        a.yaw = a.face;
        P = stand(T + a.id);
        const st = T * 3 + a.id;
        Object.assign(P, { uaR: -0.75 + Math.sin(st) * 0.12, faR: -0.9 + Math.cos(st) * 0.25, abR: 0.1 + Math.sin(st) * 0.1, uaL: -0.55, faL: -0.8, lean: 0.12, head: 0.3 });
      } else if (a.kind === 'sit') {
        a.pos.copy(a.home);
        a.yaw = a.face;
        const drink = Math.max(0, Math.sin(T * 0.6 + a.id * 1.7)) ** 6;
        P = { hipY: 0.48, thL: -1.5, thR: -1.45, shL: 1.5, shR: 1.45, ftL: 0, ftR: 0, uaL: -0.4, faL: -0.9, uaR: -0.4 - drink * 0.9, faR: -1.0 - drink * 1.3, lean: 0.08, head: -drink * 0.25 + 0.05, noSkirt: false };
      } else if (a.kind === 'pray') {
        a.pos.copy(a.home);
        a.yaw = a.face;
        const bow = Math.max(0, Math.sin(T * 0.4 + a.id)) ** 4;
        P = { hipY: 0.55, thL: -0.1, thR: -0.1, shL: 1.55, shR: 1.55, ftL: 0.3, ftR: 0.3, uaL: -1.15, faL: -1.5, abL: -0.25, uaR: -1.15, faR: -1.5, abR: -0.25, lean: 0.15 + bow * 0.9, head: 0.1 + bow * 0.3 };
      } else if (a.kind === 'dance') {
        a.pos.copy(a.home);
        const b = T * 2.4 + a.id;
        a.yaw = a.face + Math.sin(b * 0.25) * 0.5;
        P = gait(b, 0.4, false);
        Object.assign(P, { uaL: -1.6 + Math.sin(b) * 0.4, faL: -0.6 + Math.cos(b * 2) * 0.4, abL: 0.6, uaR: -1.6 - Math.sin(b) * 0.4, faR: -0.6 - Math.cos(b * 2) * 0.4, abR: 0.6, roll: Math.sin(b) * 0.1, bob: Math.abs(Math.sin(b)) * 0.05 });
      } else if (a.kind === 'splash') {
        a.pos.copy(a.home);
        a.yaw = a.face;
        const c = (T * 0.8 + a.id * 0.37) % 1;
        const throwK = c < 0.25 ? c / 0.25 : c < 0.35 ? 1 - (c - 0.25) / 0.1 : 0;
        P = stand(T + a.id);
        Object.assign(P, { uaR: -0.4 - throwK * 1.6, faR: -0.6 + throwK * 0.4, uaL: -0.4 - throwK * 1.5, faL: -0.6 + throwK * 0.4, lean: 0.1 - throwK * 0.15, prop: 0 });
        a.throwing = c < 0.3 && c > 0.22;
      }
      writePose(a, P, rain > 0.25);
      const key = (Math.floor(a.pos.x / 8) * 1000 + Math.floor(a.pos.z / 8)) | 0;
      if (!near.has(key)) near.set(key, []);
      near.get(key).push(a);
    }
    // riders on vehicles
    for (const rd of riders) {
      const a = agents[rd.id];
      const v = rd.get();
      if (!v) {
        hide(a.id);
        continue;
      }
      a.pos.copy(v.pos);
      a.yaw = v.yaw;
      const b = T * 2 + a.id;
      const P = { hipY: v.seat, thL: -1.25, thR: -1.25, shL: 1.0, shR: 1.0, ftL: 0.2, ftR: 0.2, uaL: -0.8, faL: -0.5, abL: 0.2, uaR: -0.8, faR: -0.5, abR: 0.2, lean: 0.18 + Math.sin(b) * 0.01, head: -0.05, noSkirt: true };
      if (v.passenger) Object.assign(P, { uaL: 0.1, faL: -0.4, uaR: 0.1, faR: -0.4, lean: 0.02 });
      writePose(a, P, false);
    }
    tex.needsUpdate = true;
  }
  function stand(t) {
    const br = Math.sin(t * 1.3) * 0.015;
    return { hipY: 0.92, thL: 0.02, thR: -0.02, shL: 0.05, shR: 0.05, ftL: 0, ftR: 0, uaL: 0.05 + br, faL: -0.2, uaR: 0.05 - br, faR: -0.2, lean: 0.03 + br, head: 0.05 + Math.sin(t * 0.3) * 0.1, headY: Math.sin(t * 0.21) * 0.4, bob: br };
  }
  /** riders: a vehicle supplies a getter; returns the agent id or -1 */
  function addRider(get, passenger = false) {
    const a = add('ride', { ride: true, outfit: 'walk' });
    if (!a) return -1;
    riders.push({ id: a.id, get: () => {
      const v = get();
      return v && { ...v, passenger };
    } });
    return a.id;
  }
  /** festival actors: dancers on the stage, splashers along the street */
  function festivalActors(stage, street) {
    const ids = [];
    stage.forEach(([x, y, z, f]) => {
      const a = add('dance', { home: new THREE.Vector3(x, y, z), face: f, fest: true, hidden: true });
      if (a) ids.push(a.id);
    });
    street.forEach(([x, y, z, f]) => {
      const a = add('splash', { home: new THREE.Vector3(x, y, z), face: f, fest: true, hidden: true });
      if (a) ids.push(a.id);
    });
    return ids;
  }
  function setFestival(on) {
    for (const a of agents) if (a.fest) a.hidden = !on;
  }
  // people near a point (for drivers to yield, and for bumping)
  function query(x, z, rad) {
    const out = [];
    const k0 = Math.floor((x - rad) / 8), k1 = Math.floor((x + rad) / 8), j0 = Math.floor((z - rad) / 8), j1 = Math.floor((z + rad) / 8);
    for (let i = k0; i <= k1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = near.get((i * 1000 + j) | 0);
        if (l) for (const a of l) if (Math.hypot(a.pos.x - x, a.pos.z - z) < rad) out.push(a);
      }
    return out;
  }
  // hide the unused rows
  for (let i = agents.length; i < N; i++) hide(i);
  const visibleCount = () => agents.filter((a) => a.visible).length;
  return { mesh, agents, update, addRider, festivalActors, setFestival, query, paths, visibleCount, hide, get count() { return agents.length; } };
}
