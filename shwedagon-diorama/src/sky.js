// The sky behind the terrace (drawn first, at the back of the picture, in art pixels):
// a gradient for the hour, stars, a blocky sun or moon, a rainbow after rain and the flash
// of lightning. Also the blocky clouds that drift round the hill, and the rain.
import * as THREE from 'three';
import { rng } from './textures.js';

export class Sky {
  constructor(parent) {
    this.u = {
      uRes: { value: new THREE.Vector2(2, 2) },
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uLow: { value: new THREE.Color() },
      uStars: { value: 0 },
      uTime: { value: 0 },
      uDisc: { value: new THREE.Vector4(0.8, 0.8, 0, 0) }, // x, y (0..1), sun 0..1, moon 0..1
      uDiscR: { value: 14 },
      uSunCol: { value: new THREE.Color('#fff1c4') },
      uBow: { value: 0 },
      uFlash: { value: 0 },
      uGrey: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.99999, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec2 uRes; uniform vec3 uTop, uMid, uLow, uSunCol; uniform float uStars, uTime, uDiscR, uBow, uFlash, uGrey; uniform vec4 uDisc;
        float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main() {
          vec2 px = floor(gl_FragCoord.xy), uv = (px + 0.5) / uRes;
          vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.5, uv.y));
          c = mix(c, uTop, smoothstep(0.5, 1.0, uv.y));
          // a few soft horizontal bands, pixel-art style
          c *= 1.0 + 0.025 * (floor(uv.y * 14.0) / 14.0 - 0.5);
          // stars, twinkling
          float s = h21(px);
          if (s > 0.9965 && uStars > 0.01) c += vec3(0.9, 0.92, 1.0) * uStars * (0.4 + 0.6 * step(0.5, fract(s * 91.0 + uTime * (0.3 + s)))) * smoothstep(0.25, 0.6, uv.y);
          // the sun or the moon, a round block of art pixels with a halo
          vec2 d = px - uDisc.xy * uRes;
          float r = length(d);
          float halo = exp(-r / (uDiscR * 2.6));
          c += uSunCol * halo * 0.35 * uDisc.z;
          if (r < uDiscR) {
            vec3 sun = mix(uSunCol, vec3(1.0, 0.98, 0.9), 0.5);
            float crater = step(0.72, h21(floor(d / 3.0) + 7.0)) * 0.12;
            vec3 moon = vec3(0.92, 0.93, 0.98) * (1.0 - crater);
            c = mix(c, sun * 1.6, uDisc.z);
            c = mix(c, moon, uDisc.w);
          }
          c += vec3(0.75, 0.78, 0.9) * halo * 0.12 * uDisc.w;
          // the rainbow, opposite the sun, low in the sky
          vec2 q = (uv - vec2(0.5, -0.18)) * vec2(uRes.x / uRes.y, 1.0);
          float rr = (length(q) - 0.82) / 0.07;
          if (uBow > 0.01 && rr > 0.0 && rr < 1.0) {
            vec3 bow = clamp(abs(fract(rr * 0.85 + vec3(0.0, 0.66, 0.33)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
            c = mix(c, bow, uBow * 0.32 * sin(rr * 3.14159) * smoothstep(0.05, 0.35, uv.y));
          }
          c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.92, 0.95, 1.0), uGrey);
          c += vec3(0.75, 0.8, 1.0) * uFlash;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    parent.add(this.mesh);
  }
}

/** a few blocky clouds that drift round the hill */
export class Clouds {
  constructor(parent, span) {
    const r = rng(77);
    this.group = new THREE.Group();
    parent.add(this.group);
    this.mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
    this.list = [];
    this.span = span;
    for (let i = 0; i < 10; i++) {
      // a voxel cumulus: a long flat base, a smaller layer on it and a puff or two on top
      const g = new THREE.Group();
      const n = 4 + Math.floor(r() * 3);
      const L = n * 0.9;
      let y = 0;
      for (let layer = 0; layer < 3; layer++) {
        const span = L * [1, 0.62, 0.3][layer], cnt = Math.max(1, Math.round(n * [1, 0.6, 0.3][layer]));
        const h = [0.5, 0.55, 0.5][layer];
        for (let k = 0; k < cnt; k++) {
          const w = span / cnt + 0.3 + r() * 0.4, d = [1.6, 1.2, 0.8][layer] + r() * 0.5;
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat);
          b.position.set(-span / 2 + (k + 0.5) * (span / cnt) + (r() - 0.5) * 0.3 + (layer ? (r() - 0.5) * 0.6 : 0), y + h / 2, (r() - 0.5) * 0.4);
          g.add(b);
        }
        y += h * 0.92;
        if (layer === 1 && r() < 0.3) break;
      }
      const s = 0.8 + r() * 0.9;
      g.scale.setScalar(s);
      const low = i < 5;
      const c = { g, a: r() * Math.PI * 2, rad: span * (low ? 0.95 + r() * 0.35 : 0.75 + r() * 0.5), y: low ? -9 + r() * 5 : 7 + r() * 9, sp: (0.008 + r() * 0.01) * (r() < 0.5 ? 1 : -1), base: low ? 0.7 : 1 };
      this.list.push(c);
      this.group.add(g);
    }
  }
  /** cover 0..1: how cloudy; grey 0..1: rain clouds; cam: from the target toward the camera */
  update(dt, cover, grey, wind, cam) {
    this.mat.color.setScalar(1 - 0.5 * grey);
    const cl = Math.hypot(cam.x, cam.z) || 1;
    for (const [i, c] of this.list.entries()) {
      c.a += c.sp * dt * (0.6 + wind * 2.5);
      // high clouds stay out of the way on the camera's side of the hill
      const front = (Math.cos(c.a) * cam.x + Math.sin(c.a) * cam.z) / cl;
      const on = i < 3 + cover * 7 && (c.y < 0 || front < 0.3) ? 1 : 0;
      c.k = (c.k ?? on) + (on - (c.k ?? on)) * Math.min(1, dt * 0.8);
      c.g.visible = c.k > 0.02;
      c.g.position.set(Math.cos(c.a) * c.rad, c.y, Math.sin(c.a) * c.rad * 0.85);
      c.g.rotation.y = -c.a;
      c.g.scale.setScalar((0.8 + (i % 4) * 0.3) * c.base * Math.max(0.02, c.k));
    }
  }
}

/** rain: one art pixel wide streaks, slanted by the wind */
export class Rain {
  constructor(parent) {
    const N = (this.N = 5200);
    const r = rng(31);
    const pos = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2), rnd = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, rad = 24 * Math.sqrt(r());
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = r(), q = r();
      for (let k = 0; k < 2; k++) {
        pos.set([x, y, z], (i * 2 + k) * 3);
        end[i * 2 + k] = k;
        rnd[i * 2 + k] = q;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
    this.u = { uTime: { value: 0 }, uAlpha: { value: 0 }, uWind: { value: 0.3 }, uColor: { value: new THREE.Color('#c9d6e8') } };
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aEnd, aRnd; uniform float uTime, uWind;
        void main() {
          const float H = 26.0;
          float y = mod(position.y * H - uTime * (17.0 + aRnd * 6.0), H);
          vec3 p = vec3(position.x + (H - y) * uWind * 0.35, y - 7.0, position.z);
          p += vec3(uWind * 0.35, 1.0, 0.0) * aEnd * 0.55;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAlpha; void main() { gl_FragColor = vec4(uColor, uAlpha); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  update(dt, amount, wind) {
    this.u.uTime.value += dt;
    this.u.uWind.value = wind;
    this.u.uAlpha.value = Math.min(1, amount * 2) * 0.55;
    this.mesh.visible = amount > 0.01;
    this.mesh.geometry.setDrawRange(0, 2 * Math.round(this.N * Math.min(1, amount)));
  }
}
