// The Thanlwin, wide and tidal at its mouth: a moving surface that follows the channel, with flow, ripples from clicks and
// rain, foam along the banks and round the bridge piers, a planar reflection of the town
// (the whole scene mirrored about the water and rendered at a lower resolution), the riverbed
// showing through where it is shallow, floating leaves, rocks and morning mist.
// The level can be dry, normal or rainy; flow speed and clarity are adjustable.
import * as THREE from 'three';
import { G, Builder, std, rng, clamp, lerp, T } from './core.js';
import { riverZ, RIVER, terrainY, BRIDGE, HALF, CHANNEL } from './layout.js';
import { PIERS as BPIERS } from './bridge.js';

const NX = 300, NZ = 44, HALFW = RIVER.bank - 1;

export function buildWater(scene, renderer) {
  const U = {
    uTime: G.uTime,
    uLevel: { value: RIVER.levels.normal },
    uFlow: { value: 1 },
    uClear: { value: 0.45 }, // 0 muddy .. 1 clear
    uRain: { value: 0 },
    uSnow: G.uSnow,
    uRefl: { value: null },
    uReflOn: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color(1, 1, 1) },
    uSky: { value: new THREE.Color('#9cc3e0') },
    uSkyLo: { value: new THREE.Color('#d9e4ea') },
    uDeep: { value: new THREE.Color('#465a55') }, // the Thanlwin's mouth: silty, but slate-green in deep water
    uShallow: { value: new THREE.Color('#988862') },
    uNight: { value: 0 },
    uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -100, 0)) },
    uPiers: { value: [] },
    uCam: { value: new THREE.Vector3() },
    uMist: { value: 0 },
  };
  // the surface: columns along x, rows across the channel; depth below the surface is an attribute
  const geo = new THREE.PlaneGeometry(1, 1, NX, NZ);
  geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position;
  const bed = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const u = P.getX(i) + 0.5, v = P.getZ(i) * 2; // u 0..1, v -1..1
    const x = -HALF + u * HALF * 2, z = riverZ(x) + v * HALFW;
    P.setXYZ(i, x, 0, z);
    bed[i] = terrainY(x, z);
  }
  geo.setAttribute('aBed', new THREE.BufferAttribute(bed, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  // foam round the bridge piers (one point per pier) and round Gaungse Kyun
  const PIERS = BPIERS.map((z) => new THREE.Vector2(BRIDGE.x + 2, z));
  U.uPiers.value = PIERS.slice(0, 12);
  while (U.uPiers.value.length < 12) U.uPiers.value.push(new THREE.Vector2(9999, 9999));
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute float aBed;
      uniform float uLevel;
      varying vec3 vW; varying float vDepth; varying vec4 vClip;
      void main(){
        vec3 p = position; p.y = uLevel;
        vW = p; vDepth = uLevel - aBed;
        vClip = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_Position = vClip;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLevel, uFlow, uClear, uRain, uReflOn, uNight, uMist, uSnow;
      uniform sampler2D uRefl; uniform vec2 uRes;
      uniform vec3 uSunDir, uSunCol, uSky, uSkyLo, uDeep, uShallow, uCam;
      uniform vec4 uRip[8]; uniform vec2 uPiers[12];
      varying vec3 vW; varying float vDepth;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p){ return n(p) * 0.5 + n(p * 2.1 + 3.7) * 0.28 + n(p * 4.3 - 1.3) * 0.14 + n(p * 8.7) * 0.08; }
      // surface height: two flow layers stretched along the current, plus ripples
      float surf(vec2 p){
        float t = uTime * uFlow;
        float a = fb(vec2(p.x * 0.09 - t * 0.35, p.y * 0.22));
        float b = fb(vec2(p.x * 0.21 - t * 0.6, p.y * 0.35 + 4.0));
        float s = a * 0.55 + b * 0.35;
        // click ripples: expanding rings that fade
        for (int i = 0; i < 8; i++){
          vec4 r = uRip[i]; float age = uTime - r.z;
          if (age < 0.0 || age > 6.0) continue;
          float d = length(p - r.xy), rad = age * 4.2;
          s += sin((d - rad) * 2.6) * exp(-abs(d - rad) * 0.9) * exp(-age * 0.7) * r.w * 1.4;
        }
        // rain: a ripple in each cell, each on its own clock
        if (uRain > 0.01){
          vec2 c = floor(p * 0.9), f = fract(p * 0.9) - 0.5;
          float k = h(c), ph = fract(uTime * (0.7 + k) + k * 7.0);
          vec2 o = vec2(h(c + 3.1), h(c + 7.7)) - 0.5;
          float d = length(f - o * 0.5);
          s += sin((d - ph * 0.5) * 40.0) * exp(-d * 9.0) * (1.0 - ph) * uRain * step(k, uRain * 0.9) * 0.6;
        }
        return s;
      }
      void main(){
        vec2 p = vW.xz;
        float e = 0.25;
        float s0 = surf(p);
        vec3 nrm = normalize(vec3(-(surf(p + vec2(e, 0)) - s0) / e * 0.55, 1.0, -(surf(p + vec2(0, e)) - s0) / e * 0.55));
        vec3 V = normalize(uCam);
        // water body colour: from the bed showing through to murky green-brown
        float depth = max(vDepth, 0.0);
        float turb = mix(0.9, 0.22, uClear);
        float tr = exp(-depth * turb);
        vec3 body = mix(uDeep, uShallow, smoothstep(0.0, 1.0, tr)) * (0.55 + 0.45 * uSunCol.g) * (1.0 - uNight * 0.75);
        // reflection: the mirrored town, or the sky if reflections are off
        vec2 suv = gl_FragCoord.xy / uRes + nrm.xz * 0.035;
        vec3 sky = mix(uSkyLo, uSky, 0.55) * (1.0 - uNight * 0.6);
        vec4 rs = texture2D(uRefl, suv);
        vec3 refl = uReflOn > 0.5 ? mix(sky, rs.rgb, rs.a) : sky;
        float fres = 0.18 + 0.55 * pow(1.0 - max(dot(nrm, V), 0.0), 3.0);
        vec3 col = mix(body, refl, clamp(fres * 0.85 + 0.04, 0.0, 0.7) + uNight * 0.25);
        // sun glints
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(nrm, H), 0.0), 220.0) * 3.5 + pow(max(dot(nrm, H), 0.0), 30.0) * 0.12;
        col += uSunCol * spec * (1.0 - uNight);
        // foam: along the banks where it is shallow, and streaming from the piers
        float foam = smoothstep(0.55, 0.05, depth) * smoothstep(0.35, 0.75, fb(p * 0.7 - vec2(uTime * uFlow * 0.8, 0.0)));
        for (int i = 0; i < 12; i++){
          vec2 d = p - uPiers[i];
          float wake = exp(-abs(d.y) * 1.1) * smoothstep(-1.5, 0.0, d.x) * exp(-max(d.x, 0.0) * 0.12);
          float ring = smoothstep(2.2, 1.2, length(d));
          foam += (wake * smoothstep(0.45, 0.8, fb(vec2(d.x * 0.8 - uTime * uFlow * 2.0, d.y * 1.5))) + ring * 0.6) * (0.4 + 0.6 * uFlow);
        }
        col = mix(col, vec3(0.88, 0.87, 0.82) * (0.35 + 0.65 * uSunCol.g) * (1.0 - uNight * 0.7), clamp(foam, 0.0, 0.85));
        // snow: thin ice at the edges
        col = mix(col, vec3(0.85, 0.9, 0.95), uSnow * smoothstep(0.6, 0.0, depth) * 0.7);
        float alpha = clamp(1.0 - tr * 0.85 + fres * 0.5 + foam * 0.5, 0.0, 1.0);
        alpha *= smoothstep(-0.05, 0.12, vDepth);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'river';
  // the creek round Bilu Island: a strip of the same water, parented to the river (identity transform)
  {
    const z0 = riverZ(CHANNEL.x) + HALFW - 0.6, z1 = HALF - 0.05;
    const cg = new THREE.PlaneGeometry(CHANNEL.bank * 2, z1 - z0, 12, 30);
    cg.rotateX(-Math.PI / 2);
    const Q = cg.attributes.position, cb = new Float32Array(Q.count);
    for (let i = 0; i < Q.count; i++) {
      const x = Q.getX(i) + CHANNEL.x, z = Q.getZ(i) + (z0 + z1) / 2;
      Q.setXYZ(i, x, 0, z);
      cb[i] = terrainY(x, z);
    }
    cg.setAttribute('aBed', new THREE.BufferAttribute(cb, 1));
    cg.computeBoundingSphere();
    const ch = new THREE.Mesh(cg, mat);
    ch.name = 'river-creek';
    ch.renderOrder = 2;
    ch.frustumCulled = false;
    mesh.add(ch);
  }
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  scene.add(mesh);

  // ---- the cut faces where the river leaves the slab: a section of water in glass
  const ends = new THREE.Group();
  const endMat = new THREE.MeshStandardMaterial({ color: '#3f5a52', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.72 });
  function endFace(x) {
    const pts = [];
    const z0 = riverZ(x);
    for (let i = 0; i <= 40; i++) {
      const z = z0 - HALFW + (i / 40) * HALFW * 2;
      pts.push([z, terrainY(x, z)]);
    }
    return { x, pts };
  }
  const endData = [endFace(-HALF + 0.05), endFace(HALF - 0.05)];
  // the creek leaves through the far face: a section in the z plane, stored as (x, y) with a flag
  {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const x = CHANNEL.x - CHANNEL.bank + (i / 30) * CHANNEL.bank * 2;
      pts.push([x, terrainY(x, HALF - 0.05)]);
    }
    endData.push({ x: null, zf: HALF - 0.05, pts });
  }
  function rebuildEnds(level) {
    ends.clear();
    for (const { x, pts } of endData) {
      const shape = new THREE.Shape();
      const sub = pts.filter(([, y]) => y < level);
      if (sub.length < 2) continue;
      shape.moveTo(sub[0][0], level);
      for (const [z, y] of sub) shape.lineTo(z, y);
      shape.lineTo(sub[sub.length - 1][0], level);
      const g = new THREE.ShapeGeometry(shape);
      // shape is in (z, y): put it in the x plane
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) x === null ? p.setXYZ(i, p.getX(i), p.getY(i), endData[2].zf) : p.setXYZ(i, x, p.getY(i), p.getX(i));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, endMat);
      m.material.side = THREE.DoubleSide;
      ends.add(m);
    }
  }
  rebuildEnds(U.uLevel.value);
  scene.add(ends);

  // ---- rocks along the bed and banks; they show when the river is low
  const B = new Builder();
  const r = rng(77);
  const rock = new THREE.IcosahedronGeometry(1, 1);
  {
    const q = rock.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(q, i);
      v.multiplyScalar(0.8 + r() * 0.35);
      q.setXYZ(i, v.x, v.y * 0.6, v.z);
    }
    rock.computeVertexNormals();
  }
  for (let i = 0; i < 160; i++) {
    const x = r.range(-HALF + 4, HALF - 4);
    if (Math.abs(x - BRIDGE.x) < 14) continue;
    const off = r.range(RIVER.bank - 22, RIVER.bank - 4) * (r.chance(0.5) ? 1 : -1);
    const z = riverZ(x) + off, y = terrainY(x, z);
    const s = r.range(0.4, 1.6);
    B.add('rock', rock, T(x, y + s * 0.15, z, r() * 6, r() * 0.4, 0, s * r.range(0.8, 1.5), s, s), r.pick(['#7c7568', '#8a8274', '#6a655c', '#948b7b']));
  }
  const rockMesh = B.build({ rock: std({ roughness: 0.75 }, { bump: 'stone', bumpK: 1.4, wet: true }) }, scene);

  // ---- floating leaves and blossoms that drift with the current
  const NL = 60;
  const leafGeo = new THREE.PlaneGeometry(0.55, 0.3);
  leafGeo.rotateX(-Math.PI / 2);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), NL);
  const leafState = [];
  const cols = ['#5d7a2a', '#8a6a1a', '#a0522d', '#c9a227', '#6b8e23', '#f2b8c6'];
  for (let i = 0; i < NL; i++) {
    leafState.push({ x: r.range(-HALF, HALF), v: r.range(-0.6, 0.6), rot: r() * 6, spin: r.range(-0.5, 0.5), sp: r.range(0.7, 1.3) });
    leaves.setColorAt(i, new THREE.Color(r.pick(cols)));
  }
  leaves.frustumCulled = false;
  scene.add(leaves);

  // ---- mist over the water
  const mistMat = new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, uMist: U.uMist, uCol: { value: new THREE.Color('#dfe6ea') } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uMist; uniform vec3 uCol; varying vec3 vW;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vW.xz * 0.025 + vec2(uTime * 0.012, 0.0);
        float m = n(p) * 0.6 + n(p * 2.3 + 5.0) * 0.4;
        float edge = 1.0 - smoothstep(0.55, 1.0, abs(vW.z - MISTZ) / 62.0);
        // the estuary is wide: the light evening haze stays off it, only fog and rain lay sheets on the water
        gl_FragColor = vec4(uCol, smoothstep(0.4, 0.9, m) * uMist * 0.32 * edge * smoothstep(0.18, 0.45, uMist));
      }`,
  });
  const mist = new THREE.Group();
  for (const [x0, x1] of [[-300, -100], [-100, 100], [100, 300]]) {
    for (const dy of [1.2, 3.0]) {
      const cx = (x0 + x1) / 2, cz = riverZ(cx);
      const m = mistMat.clone();
      m.uniforms = { uTime: G.uTime, uMist: U.uMist, uCol: mistMat.uniforms.uCol };
      m.fragmentShader = mistMat.fragmentShader.replace('MISTZ', cz.toFixed(1));
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 128), m);
      pl.rotation.x = -Math.PI / 2;
      pl.position.set(cx, dy, cz);
      pl.renderOrder = 3;
      mist.add(pl);
    }
  }
  scene.add(mist);

  // ---- the planar reflection
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  U.uRefl.value = rt.texture;
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  let scale = 0.5;
  const hide = [];
  function reflect(camera, pipe) {
    camera.getWorldDirection(U.uCam.value).negate();
    if (!(scale > 0) || !mesh.visible) {
      U.uReflOn.value = 0;
      return;
    }
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(4, Math.round(size.x * scale)), h = Math.max(4, Math.round(size.y * scale));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    U.uRes.value.set(size.x, size.y);
    const L = U.uLevel.value;
    // mirror the whole scene about the water plane; three flips the winding per object
    const sp = scene.position.y, ss = scene.scale.y;
    scene.position.y = 2 * L;
    scene.scale.y = -1;
    scene.updateMatrixWorld(true);
    clip.constant = L + 0.05;
    const oldClip = renderer.clippingPlanes;
    renderer.clippingPlanes = [clip];
    mesh.visible = false;
    mist.visible = false;
    leaves.visible = false;
    ends.visible = false;
    for (const o of hide) o.visible = false;
    const autoShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    G.uMirror.value.set(1, L);
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    const sky = scene.getObjectByName('sky');
    if (sky) sky.visible = false;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    G.uMirror.value.set(0, L);
    if (sky) sky.visible = true;
    renderer.setClearColor(cc, ca);
    renderer.shadowMap.autoUpdate = autoShadow;
    for (const o of hide) o.visible = true;
    mesh.visible = mist.visible = leaves.visible = ends.visible = true;
    renderer.clippingPlanes = oldClip;
    scene.position.y = sp;
    scene.scale.y = ss;
    scene.updateMatrixWorld(true);
    U.uReflOn.value = 1;
  }

  // ---- clicks: ripples
  let ri = 0;
  function ripple(x, z, k = 1) {
    U.uRip.value[ri++ % 8].set(x, z, G.uTime.value, k);
  }
  // ---- level: eases towards the target; depth attribute is level-independent (bed height)
  let target = U.uLevel.value;
  function setLevel(name) {
    target = typeof name === 'number' ? name : RIVER.levels[name] ?? RIVER.levels.normal;
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), Pp = new THREE.Vector3(), E = new THREE.Euler();
  let lastEnds = U.uLevel.value;
  function update(dt, cur) {
    const L = U.uLevel.value;
    if (Math.abs(target - L) > 0.001) {
      U.uLevel.value = L + clamp(target - L, -dt * 0.35, dt * 0.35);
      if (Math.abs(U.uLevel.value - lastEnds) > 0.1 || Math.abs(target - U.uLevel.value) < 0.002) {
        rebuildEnds(U.uLevel.value);
        lastEnds = U.uLevel.value;
      }
    }
    if (cur) {
      U.uSunDir.value.copy(cur.sunDir || U.uSunDir.value);
      U.uSunCol.value.copy(cur.sun).multiplyScalar(Math.min(1.4, cur.sunI / 2.2));
      U.uSky.value.copy(cur.top);
      U.uSkyLo.value.copy(cur.bot);
      U.uNight.value = clamp(1 - cur.sunI / 1.2, 0, 1) * 0.8;
      endMat.color.set('#3f5a52').multiplyScalar(0.35 + 0.65 * (1 - U.uNight.value));
    }
    // drift the leaves: faster in the middle, slower near the banks, a little wander
    const flow = U.uFlow.value;
    for (let i = 0; i < NL; i++) {
      const s = leafState[i];
      s.x += dt * flow * s.sp * (2.2 - Math.abs(s.v) * 1.8);
      s.v += Math.sin(G.uTime.value * 0.3 + i) * dt * 0.02;
      s.v = clamp(s.v, -0.75, 0.75);
      s.rot += s.spin * dt;
      if (s.x > HALF - 1) (s.x = -HALF + 1), (s.v = r.range(-0.6, 0.6));
      const z = riverZ(s.x) + s.v * 18;
      const depth = U.uLevel.value - terrainY(s.x, z);
      Pp.set(s.x, U.uLevel.value + 0.03 + Math.sin(G.uTime.value * 1.7 + i) * 0.02, z);
      Q.setFromEuler(E.set(0, s.rot, 0));
      M.compose(Pp, Q, depth > 0.05 ? S : Pp.set(0, -999, 0) && S);
      leaves.setMatrixAt(i, M);
    }
    leaves.instanceMatrix.needsUpdate = true;
  }
  function setQuality(q) {
    scale = q.refl;
  }
  /** height of the water at a point, or -Infinity where it is dry */
  function waterAt(x, z) {
    const L = U.uLevel.value;
    return terrainY(x, z) < L && (Math.abs(z - riverZ(x)) < HALFW || (Math.abs(x - CHANNEL.x) < CHANNEL.bank && z > riverZ(x))) ? L : -Infinity;
  }
  return { mesh, U, ripple, setLevel, update, reflect, setQuality, waterAt, hide, mist, leaves, rocks: rockMesh, levels: RIVER.levels, get level() { return U.uLevel.value; }, get target() { return target; } };
}
