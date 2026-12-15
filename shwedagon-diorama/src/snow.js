// Snow: GPU-animated flakes, gradual accumulation on every upward-facing surface
// (with a top-down depth map so nothing piles up under a roof), soft drifts along
// the terrace edge, a trodden circumambulation path, and a matching winter mood.
import * as THREE from 'three';
import { rng } from './textures.js';
import { PAGODA } from './world.js';

/** level 0 = off … 3 = heavy.  cover = how much of each surface ends up white */
export const SNOW_LEVELS = [
  { flakes: 0, cover: 0, rise: 1 },
  { flakes: 0.28, cover: 0.45, rise: 9 },
  { flakes: 0.6, cover: 0.78, rise: 10 },
  { flakes: 1, cover: 1, rise: 11 },
];
const MELT = 9; // seconds (time constant)

const SPAN = 34; // world size covered by the shelter map
const TOP = 22;

const uniforms = {
  uSnow: { value: 0 },
  uSnowTime: { value: 0 },
  uShelter: { value: null },
  uShelterOn: { value: 0 },
  uWet: { value: 0 },
};
/** 0..1: rain darkens and polishes whatever faces the sky */
export const wet = uniforms.uWet;

const VERT_HEAD = /* glsl */ `
  varying vec3 vSnowPos;
`;
const VERT_BODY = /* glsl */ `
  vec4 snowP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    snowP = instanceMatrix * snowP;
  #endif
  vSnowPos = (modelMatrix * snowP).xyz;
`;
const FRAG_HEAD = /* glsl */ `
  varying vec3 vSnowPos;
  uniform float uSnow;
  uniform float uSnowTime;
  uniform float uSnowAmount;
  uniform vec2 uSnowSlope;
  uniform float uShelterOn;
  uniform float uWet;
  uniform sampler2D uShelter;
  float snHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float snNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(snHash(i), snHash(i + vec3(1, 0, 0)), f.x), mix(snHash(i + vec3(0, 1, 0)), snHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(snHash(i + vec3(0, 0, 1)), snHash(i + vec3(1, 0, 1)), f.x), mix(snHash(i + vec3(0, 1, 1)), snHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  // 1 = open sky above, 0 = something overhead
  float snOpen(vec3 p, vec2 o) {
    vec2 uv = (p.xz + o) / ${SPAN.toFixed(1)} + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
    float topY = ${TOP.toFixed(1)} - texture2D(uShelter, vec2(uv.x, 1.0 - uv.y)).x * ${(TOP + 4).toFixed(1)};
    return step(topY, p.y + 0.16);
  }
`;
const FRAG_BODY = /* glsl */ `
  if (uWet > 0.002) {
    float upw = inverseTransformDirection(normal, viewMatrix).y;
    float w = uWet * smoothstep(0.3, 0.8, upw) * (uShelterOn > 0.5 ? snOpen(vSnowPos, vec2(0.0)) : 1.0);
    diffuseColor.rgb *= 1.0 - 0.32 * w;
    roughnessFactor = mix(roughnessFactor, 0.18, w * 0.85);
  }
  if (uSnow > 0.002) {
    float up = inverseTransformDirection(normal, viewMatrix).y;
    vec3 cell = floor(vSnowPos * 11.0) + 0.5;                 // blocky, pixel-art sized patches
    float open = 1.0;
    if (uShelterOn > 0.5) {
      vec2 j = (vec2(snHash(cell + 7.1), snHash(cell + 3.7)) - 0.5) * 0.5; // wind blows a little under the eaves
      open = 0.5 * snOpen(vSnowPos, j) + 0.5 * snOpen(vSnowPos, -j);
    }
    float grain = 0.62 * snNoise(vSnowPos * 1.7) + 0.38 * snHash(cell);
    float cover = uSnow * uSnowAmount * open;
    // monks keep the circumambulation path half clear
    float rr = length(vSnowPos.xz - vec2(${PAGODA.x.toFixed(2)}, ${PAGODA.z.toFixed(2)}));
    float path = (1.0 - smoothstep(0.35, 0.6, abs(rr - 8.75))) * (1.0 - step(0.06, abs(vSnowPos.y)));
    cover *= 1.0 - 0.5 * path;
    float s = smoothstep(0.0, 0.16, cover * 1.2 - grain) * smoothstep(uSnowSlope.x, uSnowSlope.y, up);
    s = min(s, smoothstep(0.0, 0.12, cover));
    float tw = step(0.9965, snHash(cell + floor(uSnowTime * 1.6 + snHash(cell) * 9.0)));
    vec3 snowCol = mix(vec3(0.80, 0.87, 0.98), vec3(0.92, 0.96, 1.0), smoothstep(0.15, 0.85, grain)) + tw * 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, s);
    roughnessFactor = mix(roughnessFactor, 1.0, s);
    metalnessFactor *= 1.0 - s;
    totalEmissiveRadiance *= 1.0 - s;
  }
`;

/** teach a MeshStandardMaterial to collect snow (polished gold sheds it on slopes) */
export function snowy(material, amount = 1) {
  if (!material.isMeshStandardMaterial || material.userData.snowy) return;
  material.userData.snowy = true;
  const uAmount = { value: amount };
  const uSlope = { value: material.metalness > 0.3 ? new THREE.Vector2(0.34, 0.62) : new THREE.Vector2(0.14, 0.42) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uSnowAmount: uAmount, uSnowSlope: uSlope });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_BODY);
  };
  material.customProgramCacheKey = () => 'snowy';
}

export class Snow {
  /** skip: materials that stay clear (lamps, jewels, flames) · movers: objects that must not cast shelter */
  constructor({ renderer, scene, world, fx, people, birds, skip, spots }) {
    Object.assign(this, { renderer, scene, world, fx });
    this.movers = [...people.map((p) => p.root), ...birds];
    this.level = 0;
    this.fall = 0; // 0..1 how hard it is snowing right now
    this.cover = 0; // 0..1 how much has settled
    this.applied = -1;

    const skipSet = new Set(skip);
    for (const p of people) p.root.traverse((o) => o.isMesh && !skipSet.has(o.material) && snowy(o.material, 0.62));
    for (const b of birds) b.traverse((o) => o.isMesh && skipSet.add(o.material));
    world.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!skipSet.has(m)) snowy(m, 1);
    });

    this.buildFlakes();
    this.buildDrifts(spots);
  }

  buildFlakes() {
    const N = (this.N = 5200);
    const r = rng(1234);
    const seed = new Float32Array(N * 3);
    const rnd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2;
      const rad = 23 * Math.pow(r(), 0.6);
      seed.set([Math.cos(a) * rad, r(), Math.sin(a) * rad], i * 3);
      rnd.set([r(), r(), r(), r()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
    this.flakeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uPx: { value: 10 }, uAlpha: { value: 0 }, uWind: { value: 0.3 }, uColor: { value: new THREE.Color('#ffffff') } },
      vertexShader: /* glsl */ `
        attribute vec4 aRnd;
        uniform float uTime;
        uniform float uPx;
        uniform float uWind;
        void main() {
          const float H = 22.0;
          float y = mod(position.y * H - uTime * (1.1 + aRnd.x * 1.3), H);
          vec3 p = vec3(position.x, y - 5.0, position.z);
          p.x += sin(uTime * (0.5 + aRnd.y) + aRnd.z * 6.28) * 0.45 + (H - y) * (0.03 + uWind * 0.25);
          p.z += cos(uTime * (0.4 + aRnd.z) + aRnd.y * 6.28) * 0.4 - (H - y) * 0.05;
          float edge = smoothstep(0.0, 2.5, y) * smoothstep(0.0, 2.5, H - y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = edge < 0.25 ? 0.0 : max(1.0, floor((0.05 + aRnd.w * aRnd.w * 0.07) * uPx + 0.5));
          if (edge < 0.25) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uAlpha;
        void main() { gl_FragColor = vec4(uColor, uAlpha); }`,
    });
    this.flakes = new THREE.Points(g, this.flakeMat);
    this.flakes.frustumCulled = false;
    this.flakes.visible = false;
    this.fx.add(this.flakes);
  }

  buildDrifts(spots) {
    const mat = new THREE.MeshStandardMaterial({ color: '#f0f5fd', roughness: 1 });
    this.drifts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), mat, spots.length);
    this.drifts.castShadow = this.drifts.receiveShadow = true;
    this.drifts.frustumCulled = false;
    this.drifts.visible = false;
    this.spots = spots;
    this.world.add(this.drifts);
  }

  /** height map of the static scene seen from above, so roofs keep the floor below them clear */
  buildShelter() {
    const size = 1024;
    const rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    const cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, TOP + 4);
    cam.position.set(0, TOP, 0);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, 0);
    const hide = [this.fx, this.drifts, ...this.movers, ...(this.hideAlso || [])];
    const was = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const r = this.renderer;
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(rt);
    r.render(this.scene, cam);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = auto;
    hide.forEach((o, i) => (o.visible = was[i]));
    uniforms.uShelter.value = rt.depthTexture;
    uniforms.uShelterOn.value = 1;
  }

  setLevel(n) {
    this.level = n;
    this.shelter();
  }
  /** the roofs-from-above map, made once, the first time snow or rain needs it */
  shelter() {
    if (!uniforms.uShelter.value) this.buildShelter();
  }

  update(dt, artPxPerUnit, wind = 0.3) {
    const L = SNOW_LEVELS[this.level];
    this.fall += (L.flakes - this.fall) * (1 - Math.exp(-dt / 1.4));
    if (!this.level && this.fall < 0.004) this.fall = 0;
    const tau = L.cover > this.cover ? L.rise : MELT;
    this.cover += (L.cover - this.cover) * (1 - Math.exp(-dt / tau));
    if (!this.level && this.cover < 0.02) this.cover = Math.max(0, this.cover - dt * 0.02);

    uniforms.uSnow.value = this.cover;
    uniforms.uSnowTime.value = (uniforms.uSnowTime.value + dt) % 1000;
    const u = this.flakeMat.uniforms;
    u.uTime.value += dt;
    u.uPx.value = artPxPerUnit;
    u.uAlpha.value = Math.min(1, this.fall * 5) * 0.95;
    u.uWind.value = wind;
    this.flakes.visible = this.fall > 0;
    this.flakes.geometry.setDrawRange(0, Math.round(this.N * Math.max(this.fall, 0.05)));

    if (Math.abs(this.cover - this.applied) > 0.004 || (this.cover === 0 && this.applied !== 0)) this.layDrifts();

    // the winter mood: a greyer sky and cooler light while it snows and while snow lies
    this.mood = Math.max(Math.min(1, this.fall * 2.5), this.cover * 0.45);
  }

  layDrifts() {
    this.applied = this.cover;
    const k = THREE.MathUtils.smoothstep(this.cover, 0.25, 1);
    this.drifts.visible = k > 0.01;
    if (!this.drifts.visible) return;
    const d = new THREE.Object3D();
    this.spots.forEach((s, i) => {
      // only the top of a wide, flat dome shows, so the rim melts into the ground
      const h = s.s * (s.bank ? 0.6 : 0.42) * k + 0.001;
      d.position.set(s.x, s.y - h * (s.bank ? 0.3 : 0.62), s.z);
      d.rotation.set(0, s.ry, 0);
      d.scale.set(s.s * (0.55 + 0.45 * k), h, s.s * s.l * (0.55 + 0.45 * k));
      d.updateMatrix();
      this.drifts.setMatrixAt(i, d.matrix);
    });
    this.drifts.instanceMatrix.needsUpdate = true;
  }
}
