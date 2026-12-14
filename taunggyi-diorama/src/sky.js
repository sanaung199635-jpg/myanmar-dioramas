// Screen-space sky (gradient, pixel clouds, stars, sun and moon) and the four times of day.
import * as THREE from 'three';

const c = (h) => new THREE.Color(h);
const deg = Math.PI / 180;
// az: light azimuth in degrees (0 = from +z, the temple front; camera sits at 45), el: elevation
export const TIMES = {
  dawn: {
    az: 108, el: 19, sun: c('#ffc79a'), sunI: 2.9, hs: c('#b9d3ef'), hg: c('#9a8a80'), hemiI: 1.35, env: 0.5,
    top: c('#6fa6d8'), mid: c('#bcd6ea'), bot: c('#fbdcc4'), cloud: c('#ffe9dc'), mist: c('#e9eef6'), tint: c('#eef2fa'), sx: 0.84,
    lamp: 0.16, win: 0.35, temple: 0.5, flood: 0, glow: 0.12, stars: 0, moon: 0, disc: 1, mistBase: 0.62, bloom: 0.3, exp: 1.02, flies: 0,
  },
  day: {
    az: -14, el: 50, sun: c('#fff0d6'), sunI: 3.7, hs: c('#cfe4ff'), hg: c('#a39a80'), hemiI: 1.25, env: 0.62,
    top: c('#3f8fd6'), mid: c('#8cc3ec'), bot: c('#d9eefa'), cloud: c('#ffffff'), mist: c('#f4f9ff'), tint: c('#ffffff'), sx: 0.5,
    lamp: 0, win: 0.08, temple: 0.35, flood: 0, glow: 0, stars: 0, moon: 0, disc: 0, mistBase: 0.24, bloom: 0.2, exp: 0.98, flies: 0,
  },
  dusk: {
    az: -24, el: 23, sun: c('#ff9d55'), sunI: 4.6, hs: c('#8f93cc'), hg: c('#a86f52'), hemiI: 1.2, env: 0.62,
    top: c('#34478f'), mid: c('#dd7d78'), bot: c('#ffa668'), cloud: c('#ffb98a'), mist: c('#ffdcc8'), tint: c('#ffd9c0'), sx: 0.16,
    lamp: 0.3, win: 0.6, temple: 0.7, flood: 0.1, glow: 0.4, stars: 0, moon: 0, disc: 1, mistBase: 0.42, bloom: 0.32, exp: 1, flies: 0.15,
  },
  night: {
    az: -52, el: 47, sun: c('#8fb2ff'), sunI: 0.85, hs: c('#33508f'), hg: c('#1d2238'), hemiI: 0.85, env: 0.16,
    top: c('#040818'), mid: c('#0d1a42'), bot: c('#22386e'), cloud: c('#2b3c6e'), mist: c('#5a70a8'), tint: c('#8fa5d6'), sx: 0.1,
    lamp: 0.95, win: 1.35, temple: 1.5, flood: 0.62, glow: 1.75, stars: 1, moon: 1, disc: 0, mistBase: 0.36, bloom: 0.42, exp: 1.1, flies: 1,
  },
};
export function cloneTime(p) {
  const o = {};
  for (const k in p) o[k] = p[k].isColor ? p[k].clone() : p[k];
  return o;
}
/** exponential glide towards a preset */
export function glide(cur, to, k) {
  for (const key in to) {
    if (to[key].isColor) cur[key].lerp(to[key], k);
    else cur[key] += (to[key] - cur[key]) * k;
  }
}
export const sunDir = (az, el, out) => out.set(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg));

export function buildSky(scene) {
  const u = {
    uTop: { value: c('#000') }, uMid: { value: c('#000') }, uBot: { value: c('#000') }, uCloud: { value: c('#fff') }, uGrey: { value: c('#8794a6') }, uFlash: { value: c('#000') },
    uStars: { value: 0 }, uMoon: { value: 0 }, uDisc: { value: 0 }, uOver: { value: 0 }, uTime: { value: 0 }, uAz: { value: 0 }, uSx: { value: 0.16 }, uRes: { value: new THREE.Vector2(1, 1) },
  };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU;
        uniform vec3 uTop, uMid, uBot, uCloud, uGrey, uFlash; uniform float uStars, uMoon, uDisc, uOver, uTime, uAz, uSx; uniform vec2 uRes;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fb(vec2 p){ return n(p)*.5 + n(p*2.03)*.27 + n(p*4.1)*.15 + n(p*8.3)*.08; }
        void main(){
          float asp = uRes.x / uRes.y;
          float disc = min(1.0, 0.35 + asp * 0.55);             // smaller sun and moon on phones
          vec2 cell = vec2(uRes.y / 190.0);                    // pixel-art grid
          vec2 q = (floor(vU * uRes / cell) + 0.5) * cell / uRes;
          float y = vU.y;
          vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.46, y));
          col = mix(col, uTop, smoothstep(0.4, 1.0, y));
          vec2 p = vec2(q.x * asp + uAz * 0.6, q.y);
          // soft glow and disc of the low sun
          vec2 sp = vec2(uSx * asp, 0.6);
          float sd = length(vec2(q.x * asp, q.y) - sp);
          col += uBot * uDisc * (0.5 * exp(-sd * 3.2));
          col = mix(col, vec3(2.2, 1.55, 0.95), uDisc * step(sd, 0.046 * disc) * (1.0 - uOver));
          // banded pixel clouds
          float cl = fb(vec2(p.x * 1.6 + uTime * 0.004, p.y * 6.5));
          float band = smoothstep(0.5, 0.68, cl - 0.3 * smoothstep(0.62, 1.0, q.y)) * smoothstep(0.05, 0.3, q.y); // thin out towards the top, with no straight edge
          band = floor(band * 5.0 + 0.5) / 5.0;
          col = mix(col, uCloud, band * (0.42 + uOver * 0.2));
          // stars and a faint milky way
          vec2 sc = floor(vec2(vU.x * asp + uAz * 0.6, vU.y) * 250.0);
          float s = h(sc);
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 600.0);
          float st = step(0.9976, s) * tw * (h(sc + 9.0) * 0.8 + 0.3);
          float mw = smoothstep(0.35, 0.0, abs(p.x * 0.5 + p.y * 0.8 - 1.1 - 0.15 * n(p * 4.0)));
          st += step(0.99, s) * mw * 0.4 * tw;
          col += vec3(0.85, 0.92, 1.1) * st * uStars * (1.0 - uOver) * smoothstep(0.05, 0.4, y);
          col += vec3(0.05, 0.06, 0.12) * mw * fb(p * 5.0) * uStars * (1.0 - uOver);
          // moon with craters
          vec2 mv = vec2(q.x * asp, q.y) - vec2(0.27 * asp, asp < 1.0 ? 0.76 : 0.84);
          mv /= disc;
          float md = length(mv);
          float cr = step(length(mv - vec2(0.018, 0.012)), 0.014) + step(length(mv + vec2(0.02, 0.004)), 0.011) + step(length(mv - vec2(-0.004, -0.03)), 0.009);
          vec3 moon = vec3(1.12, 1.1, 0.98) * (1.0 - 0.24 * min(cr, 1.0)) * (0.85 + 0.15 * smoothstep(0.06, -0.05, mv.x + mv.y));
          col += vec3(0.16, 0.22, 0.4) * uMoon * exp(-md * 6.0) * (1.0 - uOver * 0.6);
          col = mix(col, moon, step(md, 0.05) * uMoon * (1.0 - uOver * 0.8));
          // overcast: blue-grey wash that keeps the time of day's brightness
          float lum = dot(col, vec3(0.3, 0.55, 0.15));
          vec3 grey = uGrey * (0.3 + lum * 0.95) * (0.9 + 0.2 * fb(p * 2.5 + uTime * 0.01));
          col = mix(col, grey, uOver * 0.82);
          col += uFlash * (0.35 + 0.65 * y);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1000;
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
