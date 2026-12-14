// The moat. Three parts work together:
//  - a small GPU wave simulation (rings from clicks, oars, rain, lamps spread and bounce),
//  - a mirrored render of the scene, so walls, bridges, lanterns and spires really reflect,
//  - a surface shader: jade to teal by depth, current, sun glitter, frost, thin ice.
import * as THREE from 'three';
import { G, WAVE } from './voxel.js';
import { WATER, M0, M1, GARDEN, POND, BRIDGE } from './terrain.js';

const RES = 512, DROPS = 14;

export class Moat {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    // ---------------------------------------------------------------- wave simulation
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.b = new THREE.WebGLRenderTarget(RES, RES, opt);
    this.queue = [];
    this.simU = {
      tH: { value: null }, uRain: { value: 0 }, uSeed: { value: 0 }, uIce: { value: 0 },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.simU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform sampler2D tH; uniform float uRain, uSeed, uIce; uniform vec4 uDrop[${DROPS}];
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec2 w = (vU - 0.5) * ${WAVE.toFixed(1)}, px = vec2(${(1 / RES).toFixed(8)}, 0.0);
          float r = max(abs(w.x), abs(w.y));
          if (r < ${M0.toFixed(1)} || r > ${M1.toFixed(1)}) { gl_FragColor = vec4(0.0); return; }
          vec2 c = texture2D(tH, vU).rg;
          float e = texture2D(tH, vU + px.xy).r, f = texture2D(tH, vU - px.xy).r, n = texture2D(tH, vU + px.yx).r, s = texture2D(tH, vU - px.yx).r;
          float lap = e + f + n + s - 4.0 * c.r;
          float v = (c.r - c.g) * 0.985;
          float H = (c.r + v + lap * 0.075) * 0.9965;
          for (int i = 0; i < ${DROPS}; i++) {
            float d = length(w - uDrop[i].xy) / uDrop[i].z;
            H -= uDrop[i].w * exp(-d * d * 3.0);
          }
          if (uRain > 0.01) {
            vec2 g = floor(vU * 150.0);
            if (h(g) < uRain * 0.0016) H -= 0.34 * exp(-dot(fract(vU * 150.0) - 0.5, fract(vU * 150.0) - 0.5) * 16.0);
          }
          H *= 1.0 - uIce * smoothstep(5.0, 0.0, min(r - ${M0.toFixed(1)}, ${M1.toFixed(1)} - r)) * 0.4;
          gl_FragColor = vec4(clamp(H, -1.5, 1.5), c.r, 0.0, 1.0);
        }`,
    }));
    quad.frustumCulled = false;
    this.sim = new THREE.Scene();
    this.sim.add(quad);
    this.cam = new THREE.Camera();
    this.acc = 0;

    // ---------------------------------------------------------------- mirrored view
    this.mirror = new THREE.PerspectiveCamera();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.scale = 0.5;
    this.frame = 0;
    this.every = 1;

    // ---------------------------------------------------------------- surface
    this.u = {
      uSky: { value: new THREE.Color() }, uGlint: { value: new THREE.Color() }, uDeep: { value: new THREE.Color('#07665f') }, uMid: { value: new THREE.Color('#12a283') }, uShoal: { value: new THREE.Color('#58c99b') },
      uLit: { value: 1 }, tRefl: { value: this.rt.texture }, uMirror: { value: new THREE.Matrix4() }, uHas: { value: 1 }, uMistW: { value: 0 }, uSunV: { value: new THREE.Vector3() },
    };
    const pos = [], idx = [];
    const rect = (x0, z0, x1, z1, y) => {
      const n = pos.length / 3;
      pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    rect(-M1, M0, M1, M1, WATER), rect(-M1, -M1, M1, -M0, WATER), rect(-M1, -M0, -M0, M0, WATER), rect(M0, -M0, M1, M0, WATER);
    const moatVerts = pos.length / 3;
    for (let i = -7; i < 7; i++) {
      const w = Math.sqrt(Math.max(0, POND.r ** 2 - (i + 0.5) ** 2));
      rect(GARDEN.x - Math.ceil(w), GARDEN.z + i, GARDEN.x + Math.ceil(w), GARDEN.z + i + 1, POND.y);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aPond', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => (i < moatVerts ? 0 : 1)), 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#2f9a86', roughness: 0.1, metalness: 0.0, transparent: true });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow, uWet: G.uWet, uWind: G.uWind, uLight: G.uLight, uLampPow: G.uLampPow, uWave: G.uWave, uFlash: G.uFlash }, this.u);
      sh.vertexShader = 'attribute float aPond; varying vec3 vWPos; varying vec4 vMir; varying float vPond; uniform mat4 uMirror;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPond = aPond; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vMir = uMirror * vec4(vWPos, 1.0);');
      sh.fragmentShader = /* glsl */ `
        varying vec3 vWPos; varying vec4 vMir; varying float vPond;
        uniform float uTime, uSnow, uWet, uLampPow, uLit, uHas, uMistW, uFlash; uniform vec2 uWind; uniform vec3 uSky, uGlint, uDeep, uMid, uShoal, uSunV;
        uniform sampler2D uWave, tRefl, uLight;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
        float swell(vec2 p){
          float g = 0.55 + length(uWind) * 0.55;
          return (wn(p * 0.16 + uWind * uTime * 0.12) * 0.55 + wn(p * 0.42 - uWind.yx * uTime * 0.2 + 4.0) * 0.28 + wn(p * 1.05 + vec2(uTime * 0.5, -uTime * 0.36)) * 0.15) * g;
        }
        vec3 gWater;\n` +
        sh.fragmentShader
          .replace('#include <color_fragment>', /* glsl */ `
            // everything is sampled on a half-voxel lattice, so ripples stay pixel art
            vec2 cp = (floor(vWPos.xz * 2.0) + 0.5) / 2.0;
            float r = max(abs(cp.x), abs(cp.y));
            float bank = mix(min(r - ${M0.toFixed(1)}, ${M1.toFixed(1)} - r), 3.0, vPond);
            vec2 wu = cp / ${WAVE.toFixed(1)} + 0.5;
            float px = ${(1 / RES).toFixed(8)}, moat = 1.0 - vPond;
            float wv = texture2D(uWave, wu).r * moat;
            vec2 grad = vec2(texture2D(uWave, wu + vec2(px, 0.0)).r - texture2D(uWave, wu - vec2(px, 0.0)).r, texture2D(uWave, wu + vec2(0.0, px)).r - texture2D(uWave, wu - vec2(0.0, px)).r) * moat * 1.5;
            float s0 = swell(cp);
            grad += (vec2(swell(cp + vec2(0.6, 0.0)), swell(cp + vec2(0.0, 0.6))) - s0) * 0.5;
            // thin ice grows in from the banks while the middle keeps flowing
            float iceN = wn(cp * 0.45) * 0.6 + wh(floor(cp * 2.0)) * 0.4;
            float ice = smoothstep(0.45, 0.9, uSnow) * step(bank + iceN * 3.0, mix(-1.0, 5.4, uSnow)) * moat;
            grad *= 1.0 - ice * 0.9;
            vec3 wN = normalize(vec3(-grad.x, 1.0, -grad.y));
            // depth: jade shoals, teal channel
            float dep = smoothstep(0.5, 10.5, bank + (s0 - 0.4) * 2.4);
            vec3 body = mix(uShoal, uMid, smoothstep(0.0, 0.42, dep));
            body = mix(body, uDeep, smoothstep(0.35, 1.0, dep));
            body *= 0.86 + s0 * 0.42 + wv * 0.9;
            vec3 V = normalize(cameraPosition - vWPos);
            float fres = 0.12 + 0.88 * pow(1.0 - max(dot(wN, V), 0.0), 3.6);
            vec2 uvm = vMir.xy / vMir.w + grad * 0.075;
            vec4 rf = texture2D(tRefl, clamp(uvm, 0.002, 0.998)) * uHas;
            vec3 sky = uSky * (0.75 + s0 * 0.5);
            vec3 refl = mix(sky, min(rf.rgb, vec3(8.0)), rf.a);
            refl = mix(refl, refl * vec3(0.5, 1.05, 0.92), 0.65); // seen through jade
            float k = clamp(fres + 0.14, 0.0, 0.88) * (1.0 - ice * 0.75) * (1.0 - uWet * 0.25);
            gWater = refl * k;
            gWater += body * dot(uSky, vec3(0.333)) * 0.42; // its own colour, whatever the light
            // sparkle where the sun or the moon looks back
            vec3 Hv = normalize(V + uSunV);
            float spec = pow(max(dot(wN, Hv), 0.0), 220.0), tw = step(0.82, wh(cp + floor(uTime * 2.4 + wh(cp) * 7.0)));
            gWater += uGlint * (spec * 2.2 + tw * smoothstep(0.52, 0.75, s0) * 0.5) * (1.0 - ice);
            gWater += uGlint * smoothstep(0.05, 0.4, abs(wv)) * 0.16 + uSky * max(wv, 0.0) * 0.5;
            // lamps on the bank warm the surface
            vec3 lm = texture2D(uLight, vWPos.xz / 380.0 + 0.5).rgb;
            gWater += (body * 0.5 + 0.06) * lm * uLampPow * 0.35;
            // rings left by rain, drawn on top of the simulated ones
            vec2 rc = floor(vWPos.xz / 2.2); float rt = fract(uTime * 1.4 + wh(rc)); vec2 ro = (rc + 0.5 + (vec2(wh(rc + 3.0), wh(rc + 5.0)) - 0.5) * 0.6) * 2.2;
            gWater += (uSky * 0.55 + 0.03) * uMistW * (1.0 - rt) * smoothstep(0.2, 0.0, abs(length(vWPos.xz - ro) - rt * 1.1));
            gWater += uSky * uFlash * 0.6;
            vec3 iceC = mix(vec3(0.62, 0.78, 0.86), vec3(0.88, 0.95, 1.0), iceN);
            // the lip of foam where water meets stone
            float lip = smoothstep(0.75, 0.1, bank) * step(0.35, wn(cp * 1.3 + uTime * 0.25)) * moat;
            body = mix(body, vec3(0.75, 0.88, 0.82), lip * 0.4);
            diffuseColor.rgb = mix(body * (1.0 - k * 0.55), iceC, ice * 0.8);
            diffuseColor.a = mix(mix(0.62, 0.9, dep), 0.94, ice);`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.16, 0.5, ice);')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gWater;');
    };
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'moat';
    this.mesh.layers.set(1); // never mirrored in itself
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** a ring: world x, z, size, strength (positive pushes the surface down) */
  drop(x, z, size = 1.2, k = 0.5) {
    if (this.queue.length < 90) this.queue.push([x, z, size, k]);
  }
  resize(w, h) {
    const s = this.scale;
    this.rt.setSize(Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s)));
  }

  simulate(dt, rain, ice) {
    const r = this.renderer;
    this.acc = Math.min(this.acc + dt, 0.05);
    const u = this.simU;
    u.uRain.value = rain;
    u.uIce.value = ice;
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      u.uSeed.value = Math.random();
      for (let i = 0; i < DROPS; i++) {
        const d = this.queue.shift();
        d ? u.uDrop.value[i].set(...d) : u.uDrop.value[i].set(0, 0, 1, 0);
      }
      u.tH.value = this.a.texture;
      r.setRenderTarget(this.b);
      r.render(this.sim, this.cam);
      [this.a, this.b] = [this.b, this.a];
    }
    r.setRenderTarget(null);
    G.uWave.value = this.a.texture;
  }

  /** draws the world upside down below the water line */
  reflect(camera) {
    this.u.uHas.value = this.every ? 1 : 0;
    if (!this.every || this.frame++ % this.every) return;
    const m = this.mirror, r = this.renderer;
    const p = camera.position, dir = camera.getWorldDirection(this.dir || (this.dir = new THREE.Vector3()));
    const t = (this.tgt || (this.tgt = new THREE.Vector3())).copy(p).add(dir);
    m.position.set(p.x, 2 * WATER - p.y, p.z);
    m.up.set(0, -1, 0).applyAxisAngle(dir, 0);
    m.up.set(0, -1, 0);
    m.lookAt(t.x, 2 * WATER - t.y, t.z);
    m.near = camera.near;
    m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    // the matrix that carries a surface point to its place in the mirrored picture
    this.u.uMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // oblique near plane: nothing below the surface may show
    const plane = (this.plane || (this.plane = new THREE.Plane())).set(new THREE.Vector3(0, 1, 0), -WATER + 0.02).applyMatrix4(m.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = m.projectionMatrix, e = P.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(2 / c.dot(q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z + 1;
    e[14] = c.w;
    m.projectionMatrixInverse.copy(P).invert();
    const need = r.shadowMap.needsUpdate, old = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha();
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, m);
    r.setRenderTarget(old);
    r.setClearColor(col, al);
    r.shadowMap.needsUpdate = need;
  }
}
