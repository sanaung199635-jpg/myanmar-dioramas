// Backdrop and daylight. The slab floats in a deep sea-blue space: a gradient that warms at
// dawn and dusk, with stars and the Milky Way at night. The light follows Myanmar's sun:
// rising in the east (+x), crossing the south (+z), setting in the west.
import * as THREE from 'three';

const c = (h) => new THREE.Color(h);
const deg = Math.PI / 180;
const L = (o) => ({
  az: 0, el: 45, sun: c('#fff2dc'), sunI: 3.2, hs: c('#cfe4ff'), hg: c('#6f735e'), hemiI: 1.0,
  top: c('#0d3550'), mid: c('#1f5d7a'), bot: c('#7fb2c4'), glow: c('#ffffff'), glowI: 0,
  stars: 0, lights: 0, bloom: 0.16, exp: 1, ...o,
});
export const LOOKS = {
  night: L({ az: -30, el: 50, sun: c('#8aa8f0'), sunI: 1.0, hs: c('#5872b8'), hg: c('#242a42'), hemiI: 1.0, top: c('#02060d'), mid: c('#061426'), bot: c('#0c2238'), stars: 1, lights: 1, bloom: 0.55, exp: 1.15 }),
  predawn: L({ az: 95, el: 6, sun: c('#c8b2c8'), sunI: 0.8, hs: c('#6d7fb0'), hg: c('#3b3648'), hemiI: 0.75, top: c('#0b1a34'), mid: c('#2c3f68'), bot: c('#b48a8a'), glow: c('#ffb08a'), glowI: 0.4, stars: 0.35, lights: 0.75, bloom: 0.4, exp: 1.08 }),
  sunrise: L({ az: 100, el: 12, sun: c('#ffbb7a'), sunI: 2.8, hs: c('#a9c4e8'), hg: c('#8a7462'), hemiI: 0.95, top: c('#173f6b'), mid: c('#4f7fa6'), bot: c('#f0c09a'), glow: c('#ffcf9a'), glowI: 0.7, lights: 0.2, bloom: 0.28, exp: 1.02 }),
  morning: L({ az: 75, el: 36, sun: c('#fff0d8'), sunI: 3.3, top: c('#0f4266'), mid: c('#2d7398'), bot: c('#a6d0de') }),
  noon: L({ az: 15, el: 70, sun: c('#fff7e8'), sunI: 3.6, hs: c('#d0e6ff'), hg: c('#8a8670'), hemiI: 1.1, top: c('#0b3f63'), mid: c('#2a7aa3'), bot: c('#b9dce8'), bloom: 0.14, exp: 0.97 }),
  afternoon: L({ az: -45, el: 40, sun: c('#fff0d8'), sunI: 3.3, top: c('#0f4266'), mid: c('#2d7398'), bot: c('#a6d0de') }),
  golden: L({ az: -65, el: 15, sun: c('#ffae62'), sunI: 4.0, hs: c('#9aa6d6'), hg: c('#a8735a'), hemiI: 0.95, top: c('#16355e'), mid: c('#7a6a86'), bot: c('#ffc38a'), glow: c('#ffb070'), glowI: 0.8, lights: 0.05, bloom: 0.3 }),
  sunset: L({ az: -72, el: 3, sun: c('#ff8a4a'), sunI: 2.4, hs: c('#7b7fbf'), hg: c('#8a5a4f'), hemiI: 0.9, top: c('#101f45'), mid: c('#5c4a78'), bot: c('#ff9a5e'), glow: c('#ff8a50'), glowI: 1, lights: 0.55, bloom: 0.38, exp: 1.04 }),
  dusk: L({ az: -60, el: 25, sun: c('#a7b4ff'), sunI: 1.1, hs: c('#6274b8'), hg: c('#2e2a40'), hemiI: 0.95, top: c('#050f2a'), mid: c('#1a2a5a'), bot: c('#6a5a88'), glow: c('#c08aa0'), glowI: 0.35, stars: 0.4, lights: 1, bloom: 0.5, exp: 1.1 }),
};
const KEYS = [
  [0, LOOKS.night], [4.6, LOOKS.night], [5.5, LOOKS.predawn], [7, LOOKS.sunrise], [9, LOOKS.morning], [12, LOOKS.noon],
  [15, LOOKS.afternoon], [16.6, LOOKS.golden], [17.7, LOOKS.sunset], [18.6, LOOKS.dusk], [20, LOOKS.night], [24, LOOKS.night],
];
export const newState = () => {
  const o = {};
  for (const k in LOOKS.noon) o[k] = LOOKS.noon[k].isColor ? LOOKS.noon[k].clone() : LOOKS.noon[k];
  return o;
};
export function stateAt(hour, out) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (KEYS[i + 1][0] <= h && i < KEYS.length - 2) i++;
  const [ha, A] = KEYS[i], [hb, B] = KEYS[i + 1];
  let k = (h - ha) / (hb - ha);
  k = k * k * (3 - 2 * k);
  for (const key in A) {
    if (A[key].isColor) out[key].copy(A[key]).lerp(B[key], k);
    else out[key] = A[key] + (B[key] - A[key]) * k;
  }
  return out;
}
export const sunDir = (az, el, out) => out.set(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg));

const FS = /* glsl */ `
varying vec2 vU; uniform vec3 uTop, uMid, uBot, uGlow; uniform float uGlowI, uStars, uTime, uFlash, uCloud; uniform vec2 uRes, uSun; uniform vec4 uTile;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * n2(p); p *= 2.1; a *= .5; } return s; }
void main(){
  vec2 u = uTile.xy + vU * uTile.zw;
  float y = u.y;
  vec3 c = mix(uBot, uMid, smoothstep(0.0, 0.45, y));
  c = mix(c, uTop, smoothstep(0.4, 1.0, y));
  // a soft glow on the side of the low sun
  float g = exp(-pow(length((u - uSun) * vec2(1.6, 2.6)), 2.0) * 1.6);
  c += uGlow * g * uGlowI * 0.55;
  vec2 px = u * uRes;
  float asp = uRes.x / uRes.y;
  // stars and the Milky Way
  if (uStars > 0.01) {
    vec2 q = vec2(u.x * asp, u.y);
    float band = exp(-pow((q.y - 0.55 - (q.x - asp * 0.5) * 0.45) * 3.2, 2.0));
    float dust = fbm(q * 6.0) * fbm(q * 13.0 + 3.0);
    c += vec3(0.55, 0.6, 0.85) * band * dust * 0.32 * uStars;
    c -= vec3(0.06, 0.05, 0.04) * band * smoothstep(0.35, 0.6, fbm(q * 9.0 + 7.0)) * uStars;
    vec2 cell = floor(px / 3.0);
    float s = h(cell);
    float tw = 0.65 + 0.35 * sin(uTime * (1.0 + s * 4.0) + s * 40.0);
    float star = step(0.9965 - band * 0.004, s) * tw;
    c += vec3(0.9, 0.93, 1.0) * star * uStars * smoothstep(0.1, 0.5, y) * (1.0 - uCloud * 0.8);
  }
  // high thin cloud banks when the weather is grey
  c = mix(c, mix(c, vec3(dot(c, vec3(0.33))) * 1.15, 0.6), uCloud * smoothstep(0.2, 0.7, fbm(vec2(u.x * asp * 2.0 + uTime * 0.004, y * 5.0))));
  c += vec3(0.6, 0.65, 0.9) * uFlash * 0.25;
  c += (h(px + fract(uTime)) - 0.5) / 200.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export function buildBackdrop() {
  const u = {
    uTop: { value: c('#000') }, uMid: { value: c('#000') }, uBot: { value: c('#000') }, uGlow: { value: c('#fff') }, uGlowI: { value: 0 },
    uStars: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uSun: { value: new THREE.Vector2(0.8, 0.3) },
    uTile: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: FS, uniforms: u, depthWrite: false, depthTest: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, u };
}
