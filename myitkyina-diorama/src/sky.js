// The 24-hour cycle: keyframed light and colour, the arc of sun and moon, and the sky
// itself (gradient, pixel clouds, stars, milky way, meteors, sun and moon).
import * as THREE from 'three';
import { G } from './voxel.js';

const c = (h) => new THREE.Color(h);
const deg = Math.PI / 180;
// prettier-ignore
const night = {
  sun: c('#8fb0ff'), sunI: 1.0, hs: c('#33508f'), hg: c('#1d2238'), hemiI: 0.9, env: 0.15,
  top: c('#050a1e'), mid: c('#0f1d47'), bot: c('#243a70'), cloud: c('#2b3c6e'), mist: c('#4c639c'), tint: c('#8fa5d6'), glint: c('#4a68ac'), water: c('#1a2c55'),
  lamp: 0.95, win: 1.35, temple: 1.5, flood: 0.6, glow: 1.3, stars: 0.75, moon: 0.9, disc: 0, haze: 0.34, shaft: 0.25, bloom: 0.4, exp: 1.08, flies: 0.5,
};
// hour -> look. Colours between two keys are blended linearly.
const KEYS = [
  [0, { ...night, stars: 1, moon: 1, flood: 0.5, win: 0.7, lamp: 0.8, flies: 1, top: c('#030716'), mid: c('#0a1538'), bot: c('#1a2d5e') }],
  [4.2, { ...night, stars: 1, moon: 0.8, flood: 0.45, win: 0.5, lamp: 0.75, flies: 0.8 }],
  [5.2, { ...night, sun: c('#b8a6e0'), sunI: 0.35, hs: c('#7d7fc4'), hg: c('#5c4a5c'), hemiI: 1.35, env: 0.26,
    top: c('#39438c'), mid: c('#8f7cb8'), bot: c('#e0a3ac'), cloud: c('#c9a0c0'), mist: c('#b7a6d2'), tint: c('#cbb8dc'), glint: c('#c88fae'), water: c('#7a6fa8'),
    lamp: 0.65, win: 0.8, temple: 1.1, flood: 0.3, glow: 0.9, stars: 0.35, moon: 0.3, haze: 1.0, shaft: 0.2, bloom: 0.32, exp: 1.04, flies: 0.25 }],
  [5.8, { ...night, sun: c('#ffb08a'), sunI: 1.9, hs: c('#a99fd6'), hg: c('#8a6a62'), hemiI: 1.4, env: 0.4,
    top: c('#5670b4'), mid: c('#c796b4'), bot: c('#ffb892'), cloud: c('#ffc0a8'), mist: c('#f0c0b4'), tint: c('#f0cdc4'), glint: c('#ffae7a'), water: c('#c08f9a'),
    lamp: 0.35, win: 0.5, temple: 0.8, flood: 0.1, glow: 0.55, stars: 0, moon: 0, disc: 0.5, haze: 0.95, shaft: 0.8, bloom: 0.3, exp: 1.02, flies: 0 }],
  [6.5, { ...night, sun: c('#ffd2a0'), sunI: 4.0, hs: c('#bcc8ee'), hg: c('#a89078'), hemiI: 1.18, env: 0.56,
    top: c('#6a9fd0'), mid: c('#d9c8cc'), bot: c('#ffdcae'), cloud: c('#fff0dc'), mist: c('#fff0da'), tint: c('#fff0de'), glint: c('#ffd590'), water: c('#a9b0a8'),
    lamp: 0.1, win: 0.25, temple: 0.6, flood: 0, glow: 0.3, stars: 0, moon: 0, disc: 1, haze: 0.74, shaft: 1, bloom: 0.24, exp: 0.94, flies: 0 }],
  [8.5, { ...night, sun: c('#ffe2b8'), sunI: 4.0, hs: c('#c6dcf6'), hg: c('#a8906c'), hemiI: 1.2, env: 0.6,
    top: c('#4f95d2'), mid: c('#a8cfe8'), bot: c('#f4e6cc'), cloud: c('#fffaf0'), mist: c('#fff0d4'), tint: c('#fff8ec'), glint: c('#fff0c8'), water: c('#7fb0c0'),
    lamp: 0, win: 0.1, temple: 0.4, flood: 0, glow: 0.05, stars: 0, moon: 0, disc: 0.2, haze: 0.36, shaft: 0.7, bloom: 0.16, exp: 0.88, flies: 0 }],
  [12, { ...night, sun: c('#fff1d8'), sunI: 3.9, hs: c('#cfe4ff'), hg: c('#b39c76'), hemiI: 1.25, env: 0.62,
    top: c('#3a8ad4'), mid: c('#86c0ec'), bot: c('#dceefa'), cloud: c('#ffffff'), mist: c('#f6f4ea'), tint: c('#ffffff'), glint: c('#ffffff'), water: c('#5fa4bc'),
    lamp: 0, win: 0.06, temple: 0.35, flood: 0, glow: 0, stars: 0, moon: 0, disc: 0, haze: 0.2, shaft: 0.3, bloom: 0.14, exp: 0.84, flies: 0 }],
  [15.5, { ...night, sun: c('#ffe6bc'), sunI: 4.0, hs: c('#c8dcf4'), hg: c('#b0926a'), hemiI: 1.2, env: 0.6,
    top: c('#4790d0'), mid: c('#a4cbe4'), bot: c('#f2e2c4'), cloud: c('#fff8ea'), mist: c('#fbe8c8'), tint: c('#fff6e6'), glint: c('#ffeab8'), water: c('#78aab8'),
    lamp: 0, win: 0.1, temple: 0.4, flood: 0, glow: 0.05, stars: 0, moon: 0, disc: 0.2, haze: 0.28, shaft: 0.6, bloom: 0.16, exp: 0.88, flies: 0 }],
  [17.5, { ...night, sun: c('#ff9a4e'), sunI: 4.4, hs: c('#9a93c8'), hg: c('#a86f4c'), hemiI: 1.3, env: 0.6,
    top: c('#3f5596'), mid: c('#dd8a6c'), bot: c('#ffb060'), cloud: c('#ffbc86'), mist: c('#ffc78c'), tint: c('#ffd9b4'), glint: c('#ff9c3c'), water: c('#c4835a'),
    lamp: 0.22, win: 0.5, temple: 0.75, flood: 0.08, glow: 0.4, stars: 0, moon: 0, disc: 1, haze: 0.62, shaft: 1, bloom: 0.28, exp: 0.95, flies: 0.05 }],
  [18.2, { ...night, sun: c('#ff7a48'), sunI: 2.0, hs: c('#7a74b4'), hg: c('#7a5058'), hemiI: 1.25, env: 0.42,
    top: c('#27316f'), mid: c('#a05a82'), bot: c('#f08a5c'), cloud: c('#d8809a'), mist: c('#cf92a4'), tint: c('#d8a6b4'), glint: c('#f07a4c'), water: c('#7d5a80'),
    lamp: 0.7, win: 1, temple: 1.2, flood: 0.35, glow: 0.9, stars: 0.12, moon: 0.1, disc: 0.5, haze: 0.5, shaft: 0.6, bloom: 0.38, exp: 1.04, flies: 0.3 }],
  [19, { ...night }],
  [22.5, { ...night, stars: 1, moon: 1, win: 0.95, flies: 0.9 }],
  [24, null],
];
KEYS[KEYS.length - 1][1] = KEYS[0][1];

export function newLook() {
  const o = {};
  for (const k in night) o[k] = night[k].isColor ? night[k].clone() : night[k];
  return o;
}
/** look at a given hour, written into out */
export function lookAtHour(h, out) {
  h = ((h % 24) + 24) % 24;
  let i = 0;
  while (KEYS[i + 1][0] <= h) i++;
  const [a, A] = KEYS[i], [b, D] = KEYS[i + 1];
  const t = (h - a) / (b - a);
  for (const k in out) {
    if (out[k].isColor) out[k].lerpColors(A[k], D[k], t);
    else out[k] = A[k] + (D[k] - A[k]) * t;
  }
  return out;
}
/** direction of the key light: the sun from 05:20 to 18:40, the moon otherwise.
 *  Returns how strongly it shines, so the hand-over between the two is never visible. */
export function keyLight(h, out) {
  const day = h > 5.3 && h < 18.7;
  let az, el, k;
  if (day) {
    const u = (h - 6) / 12;
    az = 72 - 148 * u;
    el = 11 + 41 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
    k = Math.min(1, (h - 5.3) / 0.35, (18.7 - h) / 0.35);
  } else {
    const n = h > 12 ? h - 18.7 : h + 5.3; // hours since moonrise, 0..10.6
    az = 64 - 12 * n;
    el = 30 + 24 * Math.sin((Math.PI * n) / 10.6);
    k = Math.min(1, n / 0.35, (10.6 - n) / 0.35);
  }
  const ca = Math.cos(el * deg);
  out.set(Math.sin(az * deg) * ca, Math.sin(el * deg), Math.cos(az * deg) * ca);
  return k;
}

export function buildSky(scene) {
  const u = {
    uTop: { value: c('#000') }, uMid: { value: c('#000') }, uBot: { value: c('#000') }, uCloud: { value: c('#fff') }, uGrey: { value: c('#8794a6') }, uSand: { value: 0 },
    uStars: { value: 0 }, uMoon: { value: 0 }, uDisc: { value: 0 }, uOver: { value: 0 }, uCl: { value: 0 }, uTime: { value: 0 }, uAz: { value: 0 }, uSx: { value: 0.16 }, uRes: { value: new THREE.Vector2(1, 1) },
    uPersp: { value: 0 }, uInv: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uMeteor: { value: 0 }, uUnder: G.uUnder, uFlash: G.uFlash, uDeepC: G.uDeepC, uWaterL: G.uWaterL,
  };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU;
        uniform vec3 uTop, uMid, uBot, uCloud, uGrey, uSun; uniform float uStars, uMoon, uDisc, uOver, uCl, uTime, uAz, uSx, uPersp, uMeteor, uSand, uUnder, uFlash, uWaterL; uniform vec3 uDeepC; uniform vec2 uRes; uniform mat4 uInv;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fb(vec2 p){ return n(p)*.5 + n(p*2.03)*.27 + n(p*4.1)*.15 + n(p*8.3)*.08; }
        void main(){
          float asp = uRes.x / uRes.y;
          float disc = min(1.0, 0.35 + asp * 0.55);
          vec2 cell = vec2(uRes.y / 200.0);
          vec2 q = (floor(vU * uRes / cell) + 0.5) * cell / uRes;
          // close-up cameras look into a real sky dome, the diorama view gets a studio backdrop
          vec4 w4 = uInv * vec4(q * 2.0 - 1.0, 1.0, 1.0);
          vec3 dir = normalize(w4.xyz / w4.w - cameraPosition);
          vec2 dome = vec2(abs(atan(dir.x, dir.z)) * 0.8 + 0.3, 0.14 + asin(clamp(dir.y, -1.0, 1.0)) * 0.95);
          float y = mix(vU.y, clamp(dome.y, 0.0, 1.0), uPersp);
          vec2 p = mix(vec2(q.x * asp + uAz * 0.6, q.y), dome, uPersp);
          vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.46, y));
          col = mix(col, uTop, smoothstep(0.4, 1.0, y));
          float sdA = length(vec2(q.x * asp, q.y) - vec2(uSx * asp, 0.62));
          float sdB = acos(clamp(dot(dir, normalize(uSun)), -1.0, 1.0)) * 0.8;
          float sd = mix(sdA, sdB, step(0.5, uPersp));
          col += uBot * uDisc * 0.5 * exp(-sd * 3.2) * (1.0 - uOver * 0.7);
          col = mix(col, vec3(2.2, 1.5, 0.86), smoothstep(0.22, 0.6, uDisc) * step(sd, 0.046 * disc) * (1.0 - uOver) * (1.0 - uSand * 0.5));
          // banded pixel clouds
          float cl = fb(vec2(p.x * 1.6 + uTime * 0.004, p.y * 6.5));
          cl -= 0.3 * (1.0 - smoothstep(0.04, 0.3, q.y)) + 0.26 * smoothstep(0.55, 1.0, q.y); // thins out by shape, not by a fade line
          float band = smoothstep(0.52 - uCl * 0.14, 0.7 - uCl * 0.1, cl);
          band = floor(band * 5.0 + 0.5) / 5.0;
          col = mix(col, uCloud, band * (0.36 + uCl * 0.3));
          // stars, milky way, meteors
          vec2 sc = floor(mix(vec2(vU.x * asp + uAz * 0.6, vU.y), dome, uPersp) * 260.0);
          float s = h(sc);
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 600.0);
          float st = step(0.9974, s) * tw * (h(sc + 9.0) * 0.8 + 0.3);
          float mw = smoothstep(0.35, 0.0, abs(p.x * 0.5 + p.y * 0.8 - 1.1 - 0.15 * n(p * 4.0)));
          st += step(0.99, s) * mw * 0.4 * tw;
          float clear = uStars * (1.0 - uOver) * (1.0 - band * 0.8);
          col += vec3(0.85, 0.92, 1.1) * st * clear * smoothstep(0.05, 0.4, y);
          col += vec3(0.05, 0.06, 0.12) * mw * fb(p * 5.0) * clear;
          for (int i = 0; i < 2; i++) {
            float T = uTime / (7.0 + float(i) * 4.0) + float(i) * 0.37, k = floor(T), f = fract(T) * 9.0;
            if (f > 1.0) continue;
            vec2 a = vec2(h(vec2(k, 3.0 + float(i))) * asp, 0.62 + 0.34 * h(vec2(k, 7.0)));
            vec2 dr = normalize(vec2(h(vec2(k, 5.0)) > 0.5 ? 1.0 : -1.0, -0.42));
            vec2 o = vec2(q.x * asp, q.y) - a - dr * f * 0.42;
            float al = -dot(o, dr), ac = abs(dot(o, vec2(-dr.y, dr.x)));
            col += vec3(1.3, 1.35, 1.5) * step(ac, 0.0032) * step(0.0, al) * smoothstep(0.2, 0.0, al) * sin(f * 3.14) * uMeteor * clear;
          }
          // moon with craters (backdrop view only)
          vec2 mv = vec2(q.x * asp, q.y) - vec2(0.27 * asp, asp < 1.0 ? 0.76 : 0.84);
          mv /= disc;
          float md = length(mv) + uPersp * 9.0;
          float cr = step(length(mv - vec2(0.018, 0.012)), 0.014) + step(length(mv + vec2(0.02, 0.004)), 0.011) + step(length(mv - vec2(-0.004, -0.03)), 0.009);
          vec3 moon = vec3(1.12, 1.1, 0.98) * (1.0 - 0.24 * min(cr, 1.0)) * (0.85 + 0.15 * smoothstep(0.06, -0.05, mv.x + mv.y));
          col += vec3(0.16, 0.22, 0.4) * uMoon * exp(-md * 6.0) * (1.0 - uOver * 0.6);
          col = mix(col, moon, step(md, 0.05) * uMoon * (1.0 - uOver * 0.8));
          // overcast keeps the hour's brightness; dust turns everything ochre
          float lum = dot(col, vec3(0.3, 0.55, 0.15));
          vec3 grey = uGrey * (0.3 + lum * 0.95) * (0.9 + 0.2 * fb(p * 2.5 + uTime * 0.01));
          col = mix(col, grey, uOver * 0.82);
          col = mix(col, vec3(0.78, 0.52, 0.28) * (0.14 + lum * 0.9) * (0.85 + 0.3 * fb(vec2(p.x * 2.0 - uTime * 0.12, p.y * 5.0))), uSand * 0.8);
          col += vec3(0.75, 0.8, 1.0) * uFlash * 0.7;
          // seen from under the sea, the sky is the deep blue of the water itself
          col = mix(col, uDeepC * (0.55 + uWaterL * 0.6) + vec3(0.0, 0.03, 0.05), uUnder);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1000;
  m.name = 'sky';
  scene.add(m);
  return u;
}

/** small studio environment for gold reflections: warm horizon, cool zenith, soft key lights */
export function makeEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 g = mix(vec3(0.5,0.36,0.24), vec3(1.25,0.98,0.72), smoothstep(-0.7, 0.05, y));
      g = mix(g, vec3(0.62,0.74,0.98), smoothstep(0.1, 0.85, y));
      gl_FragColor = vec4(g, 1.0); }`,
  })));
  const panel = (x, y, z, w, h, i, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(-24, 18, 26, 16, 12, 9, '#ffe2b0');
  panel(30, 12, 12, 10, 16, 4, '#ffd9a8');
  panel(0, 36, 0, 22, 22, 2.4, '#dfeaff');
  panel(-10, 8, -34, 20, 10, 3, '#ffc98a');
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
