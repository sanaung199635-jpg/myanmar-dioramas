// A top-down light map: every lamp, window, glowing balloon and firework is one soft
// sprite. The voxel material reads it, so hundreds of warm pools cost two texture taps
// instead of hundreds of point lights. Alpha carries the balloons' soft ground shadows.
import * as THREE from 'three';
import { G, LIGHT_RANGE } from './voxel.js';

const MAX = 420;
export class LightMap {
  constructor(renderer, statics) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(384, 384, { type: THREE.HalfFloatType, depthBuffer: false });
    G.uLight.value = this.rt.texture;
    const quad = new THREE.PlaneGeometry(2, 2);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    geo.setAttribute('aP', this.pos);
    geo.setAttribute('aC', this.col);
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec3 aP; attribute vec4 aC; varying vec2 vU; varying vec4 vC;
        void main(){ vU = position.xy; vC = aC; gl_Position = vec4((aP.xy + position.xy * aP.z) / ${(LIGHT_RANGE / 2).toFixed(1)}, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC;
        void main(){ float d = length(vU); float f = max(0.0, 1.0 - d); f = f * f * (1.0 + 1.5 * f); gl_FragColor = vec4(vC.rgb * f, vC.a * smoothstep(1.0, 0.35, d)); }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(mesh);
    this.cam = new THREE.Camera();
    this.n = 0;
    for (const [x, z, r, s, cr, cg, cb] of statics) this.add(x, z, r, cr * s, cg * s, cb * s, 0);
    this.base = this.n;
  }
  begin() {
    this.n = this.base;
  }
  add(x, z, r, cr, cg, cb, shadow) {
    if (this.n >= MAX) return;
    this.pos.setXYZ(this.n, x, z, r);
    this.col.setXYZW(this.n, cr, cg, cb, shadow);
    this.n++;
  }
  render() {
    this.geo.instanceCount = this.n;
    this.pos.needsUpdate = this.col.needsUpdate = true;
    const r = this.renderer;
    const old = r.getRenderTarget();
    const c = r.getClearColor(new THREE.Color());
    const a = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(old);
    r.setClearColor(c, a);
  }
}
