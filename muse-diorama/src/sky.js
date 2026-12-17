// The backdrop and the light of the day. The sky is drawn on the screen behind the slab:
// a smooth gradient, soft clouds, three layers of distant Shan mountains fading into haze,
// sun, moon, stars and a rainbow. The day is a list of looks keyed by hour.
import * as THREE from 'three';

const c = (h) => new THREE.Color(h);
const deg = Math.PI / 180;
// one look. az/el: where the light comes from (az 0 = from +z, the south)
const L = (o) => ({
  az: 0, el: 40, sun: c('#fff2dc'), sunI: 3.4, hs: c('#cfe4ff'), hg: c('#8f8a70'), hemiI: 1.1, env: 0.7,
  top: c('#3d86cf'), mid: c('#8fc1e6'), bot: c('#d9ecf5'), cloud: c('#ffffff'), ridge: c('#6f8fa6'), haze: c('#cfe0ea'),
  stars: 0, moon: 0, disc: 0, sx: 0.5, sy: 0.8, win: 0.04, lamp: 0, sign: 0.12, gold: 0, bloom: 0.18, exp: 1, mist: 0.12, tint: c('#ffffff'),
  ...o,
});
export const LOOKS = {
  night: L({ az: -40, el: 52, sun: c('#8aa8f0'), sunI: 0.55, hs: c('#2c4478'), hg: c('#16192a'), hemiI: 0.62, env: 0.14, top: c('#03060f'), mid: c('#0a1533'), bot: c('#1a2a52'), cloud: c('#26365c'), ridge: c('#0d1630'), haze: c('#1a2647'), stars: 1, moon: 1, win: 0.62, lamp: 1, sign: 1, gold: 1, bloom: 0.42, exp: 1.12, mist: 0.18, tint: c('#8ea4d6') }),
  late: L({ az: -40, el: 52, sun: c('#8aa8f0'), sunI: 0.5, hs: c('#283f70'), hg: c('#14172a'), hemiI: 0.58, env: 0.12, top: c('#02040c'), mid: c('#08112b'), bot: c('#152447'), cloud: c('#212f52'), ridge: c('#0b1329'), haze: c('#16213f'), stars: 1, moon: 1, win: 0.22, lamp: 1, sign: 0.45, gold: 1, bloom: 0.4, exp: 1.12, mist: 0.24, tint: c('#8094c8') }),
  predawn: L({ az: 95, el: 6, sun: c('#c8b2c8'), sunI: 0.9, hs: c('#6d7fb0'), hg: c('#3b3648'), hemiI: 0.85, env: 0.3, top: c('#22345f'), mid: c('#6b7aa5'), bot: c('#d6a7a0'), cloud: c('#a39ab8'), ridge: c('#3c4a6e'), haze: c('#a8a5bf'), stars: 0.35, moon: 0.4, disc: 0, sx: 0.8, sy: 0.4, win: 0.3, lamp: 0.8, sign: 0.4, gold: 0.6, bloom: 0.32, exp: 1.06, mist: 0.75, tint: c('#c6c3dc') }),
  sunrise: L({ az: 100, el: 12, sun: c('#ffbb7a'), sunI: 3.0, hs: c('#a9c4e8'), hg: c('#8a7462'), hemiI: 1.05, env: 0.5, top: c('#5b8fcf'), mid: c('#b6cde6'), bot: c('#ffd2a8'), cloud: c('#ffe2cc'), ridge: c('#7f8db0'), haze: c('#f1d9c9'), disc: 1, sx: 0.82, sy: 0.42, win: 0.12, lamp: 0.25, sign: 0.25, gold: 0.15, bloom: 0.3, exp: 1.02, mist: 0.55, tint: c('#fde7d3') }),
  morning: L({ az: 70, el: 34, sun: c('#fff0d8'), sunI: 3.5, top: c('#4a8fd4'), mid: c('#9ccaea'), bot: c('#e1f0f6'), ridge: c('#7896ad'), haze: c('#d9e8ee'), sx: 0.7, sy: 0.7, mist: 0.25 }),
  noon: L({ az: 10, el: 68, sun: c('#fff7e8'), sunI: 3.9, hs: c('#d0e6ff'), hg: c('#9a9278'), hemiI: 1.2, env: 0.75, top: c('#2f7fd0'), mid: c('#82bce8'), bot: c('#d3ebf7'), ridge: c('#7a99b2'), haze: c('#d6e7f0'), sx: 0.5, sy: 0.92, bloom: 0.16, exp: 0.97, mist: 0.08 }),
  golden: L({ az: -62, el: 16, sun: c('#ffae62'), sunI: 4.4, hs: c('#9aa6d6'), hg: c('#a8735a'), hemiI: 1.05, env: 0.55, top: c('#3c5a9e'), mid: c('#e3967a'), bot: c('#ffc38a'), cloud: c('#ffc49c'), ridge: c('#6a6a92'), haze: c('#f2bea0'), disc: 1, sx: 0.2, sy: 0.4, win: 0.1, lamp: 0, sign: 0.3, gold: 0.1, bloom: 0.3, exp: 1.0, mist: 0.2, tint: c('#ffe0c4') }),
  sunset: L({ az: -70, el: 4, sun: c('#ff8a4a'), sunI: 2.6, hs: c('#7b7fbf'), hg: c('#8a5a4f'), hemiI: 1.0, env: 0.42, top: c('#283c80'), mid: c('#c76d7c'), bot: c('#ff9a5e'), cloud: c('#ff9d7a'), ridge: c('#4c4a78'), haze: c('#e0978a'), disc: 1, sx: 0.16, sy: 0.3, win: 0.35, lamp: 0.55, sign: 0.65, gold: 0.55, bloom: 0.36, exp: 1.04, mist: 0.28, tint: c('#ffc6ad') }),
  blue: L({ az: -60, el: 30, sun: c('#a7b4ff'), sunI: 0.9, hs: c('#4d5ea8'), hg: c('#2a2638'), hemiI: 0.8, env: 0.24, top: c('#0d1946'), mid: c('#33407e'), bot: c('#8a6c9a'), cloud: c('#4e5288'), ridge: c('#232a55'), haze: c('#5c5a88'), stars: 0.45, win: 0.7, lamp: 1, sign: 1, gold: 1, bloom: 0.42, exp: 1.1, mist: 0.18, tint: c('#a9b2e0') }),
};
const KEYS = [
  [0, LOOKS.night], [2, LOOKS.late], [4.4, LOOKS.late], [5.5, LOOKS.predawn], [7, LOOKS.sunrise], [9, LOOKS.morning], [12, LOOKS.noon],
  [15, LOOKS.morning], [16.6, LOOKS.golden], [17.9, LOOKS.sunset], [19, LOOKS.blue], [20.5, LOOKS.night], [22, LOOKS.night], [24, LOOKS.night],
];
// the morning look is lit from the east; reuse it in the afternoon lit from the west
const AFTERNOON = { ...LOOKS.morning, az: -40, el: 40, sx: 0.32 };
KEYS[7][1] = AFTERNOON;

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

export function buildSky(scene) {
  const u = {
    uTop: { value: c('#000') }, uMid: { value: c('#000') }, uBot: { value: c('#000') }, uCloud: { value: c('#fff') }, uRidge: { value: c('#000') }, uHaze: { value: c('#000') },
    uGrey: { value: c('#8794a6') }, uFlash: { value: c('#000') },
    uStars: { value: 0 }, uMoon: { value: 0 }, uDisc: { value: 0 }, uOver: { value: 0 }, uTime: { value: 0 }, uAz: { value: 0 }, uSx: { value: 0.5 }, uSy: { value: 0.6 },
    uBow: { value: 0 }, uMist: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uTile: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv0; void main(){ vUv0 = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv0;
        uniform vec3 uTop, uMid, uBot, uCloud, uRidge, uHaze, uGrey, uFlash;
        uniform float uStars, uMoon, uDisc, uOver, uTime, uAz, uSx, uSy, uBow, uMist; uniform vec2 uRes; uniform vec4 uTile;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
        float ridge(float x, float seed, float amp){ return amp * (fb(vec2(x * 2.2 + seed, seed)) * 0.75 + abs(n(vec2(x * 7.0 + seed * 3.0, 1.0)) - 0.5) * 0.35); }
        void main(){
          vec2 vU = uTile.xy + vUv0 * uTile.zw;
          float asp = uRes.x / uRes.y;
          float disc = min(1.0, 0.35 + asp * 0.55);
          float y = vU.y;
          vec3 col = mix(uBot, uMid, smoothstep(0.08, 0.5, y));
          col = mix(col, uTop, smoothstep(0.45, 1.0, y));
          vec2 p = vec2(vU.x * asp + uAz * 0.7, y);
          // the sun, its glow and the warm band around it
          vec2 sp = vec2(uSx * asp, uSy);
          float sd = length(vec2(vU.x * asp, y) - sp);
          col += uBot * uDisc * (0.55 * exp(-sd * 3.0) + 0.25 * exp(-sd * 11.0));
          col = mix(col, vec3(2.6, 1.9, 1.15), uDisc * smoothstep(0.036 * disc, 0.031 * disc, sd) * (1.0 - uOver));
          // stars and the moon
          vec2 sc = floor(vec2(vU.x * asp + uAz * 0.7, y) * 320.0);
          float s = h(sc), tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 600.0);
          col += vec3(0.9, 0.94, 1.1) * step(0.9978, s) * tw * uStars * (1.0 - uOver) * smoothstep(0.3, 0.6, y);
          vec2 mv = (vec2(vU.x * asp, y) - vec2(0.24 * asp, asp < 1.0 ? 0.8 : 0.84)) / disc;
          float md = length(mv);
          float mare = fb(mv * 40.0 + 3.0);
          vec3 moon = vec3(1.15, 1.12, 1.02) * (0.78 + 0.22 * mare);
          col += vec3(0.12, 0.17, 0.32) * uMoon * exp(-md * 7.0) * (1.0 - uOver * 0.6);
          col = mix(col, moon, smoothstep(0.042, 0.038, md) * uMoon * (1.0 - uOver * 0.85));
          // soft clouds, lit from the sun side
          float cl = fb(vec2(p.x * 0.9 + uTime * 0.0035, p.y * 3.6));
          float cm = smoothstep(0.52, 0.78, cl + uOver * 0.35) * smoothstep(0.28, 0.5, y) * (1.0 - smoothstep(0.92, 1.0, y) * 0.5);
          float lit = 0.75 + 0.35 * smoothstep(0.4, 0.8, fb(vec2(p.x * 0.9 + 0.05 + uTime * 0.0035, p.y * 3.6 - 0.04)));
          col = mix(col, uCloud * lit, cm * 0.72);
          // three layers of distant mountains in the haze
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float base = 0.3 - fi * 0.075;
            float rx = vU.x * asp * (0.5 + fi * 0.25) + uAz * (0.25 + fi * 0.3) + fi * 7.3;
            float top = base + ridge(rx, fi * 13.1, 0.16 - fi * 0.03);
            float k = smoothstep(top + 0.002, top - 0.002, y);
            vec3 rc = mix(uRidge, uHaze, 0.62 - fi * 0.24);
            rc = mix(rc, uHaze, smoothstep(top - 0.02, top - 0.18, y) * 0.55); // valley haze
            col = mix(col, rc, k * (0.92 - uMist * 0.35));
          }
          // morning mist lying over the valley
          col = mix(col, uHaze, smoothstep(0.32, 0.02, y) * (0.35 + uMist * 0.5));
          // rainbow opposite the sun
          float rr = length(vec2((vU.x - (1.0 - uSx)) * asp, y + 0.3)) / max(0.95, asp * 0.6);
          float rk = (rr - 0.86) / 0.12;
          if (uBow > 0.001 && rk > 0.0 && rk < 1.0) {
            vec3 rb = clamp(abs(mod(rk * 4.6 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
            col = mix(col, rb * 1.1 + col * 0.35, uBow * 0.42 * sin(rk * 3.1416) * smoothstep(0.15, 0.4, y));
          }
          // overcast
          float lum = dot(col, vec3(0.3, 0.55, 0.15));
          vec3 grey = uGrey * (0.32 + lum * 0.9) * (0.9 + 0.2 * fb(p * 2.0 + uTime * 0.01));
          col = mix(col, grey, uOver * 0.85);
          col += uFlash * (0.35 + 0.65 * y);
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

/** a small environment for reflections in glass, chrome and gold */
export function makeEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 g = mix(vec3(0.32,0.3,0.26), vec3(0.95,0.9,0.82), smoothstep(-0.5, 0.02, y));
      g = mix(g, vec3(0.55,0.7,0.95), smoothstep(0.05, 0.9, y));
      gl_FragColor = vec4(g, 1.0); }`,
  })));
  const panel = (x, y, z, w, h, i, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(-24, 18, 26, 18, 12, 6, '#fff0d8');
  panel(30, 10, 12, 10, 14, 3, '#ffe2c0');
  panel(0, 38, 0, 26, 26, 1.8, '#e8f0ff');
  panel(-10, 6, -34, 22, 8, 2.4, '#ffd8a8');
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}
