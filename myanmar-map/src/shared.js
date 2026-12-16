// Uniforms shared by every material of the map, so weather, time and the admin view
// change everything at once.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 }, // 0 day .. 1 night
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
  uSunCol: { value: new THREE.Color('#fff4e0') },
  uSkyCol: { value: new THREE.Color('#8fc1e6') },
  uHorizon: { value: new THREE.Color('#d9ecf5') },
  uAmbient: { value: new THREE.Color('#5a6a80') },
  tField: { value: null }, // weather field: r cloud, g rain, b snow cover, a fog
  tField2: { value: null }, // r snowfall, g wet ground
  uBox: { value: new THREE.Vector4() }, // grid extents x0, z0, x1, z1
  uSnowAll: { value: 0 }, // national snow 0..1 (fantasy mode)
  uSnowFront: { value: -2000 }, // z of the advancing snow front (north = -z)
  uWet: { value: 0 },
  uAdmin: { value: 0 }, // admin colouring 0..1
  uHover: { value: 0 }, // hovered region id
  uSel: { value: 0 }, // selected region id
  uTide: { value: 0 },
  uFlash: { value: 0 }, // lightning
  uScale: { value: 1 }, // landmark scale (miniature 1, geographic ~0.4)
  uCam: { value: new THREE.Vector3() },
  uCamDist: { value: 2000 },
  uLand: { value: 1 }, // 0 when the map is hidden behind a city scene
};

// GLSL helpers shared by several materials
export const FIELD = /* glsl */ `
uniform sampler2D tField, tField2; uniform vec4 uBox; uniform float uSnowAll, uSnowFront, uTime;
vec2 boxUv(vec3 w){ return vec2((w.x - uBox.x) / (uBox.z - uBox.x), (w.z - uBox.y) / (uBox.w - uBox.y)); }
vec4 fieldAt(vec3 w){ return texture2D(tField, boxUv(w)); }
vec4 field2At(vec3 w){ return texture2D(tField2, boxUv(w)); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.03; a *= .5; } return s; }
// snow cover at a point: the weather field plus the national snow front sweeping south
float snowAt(vec3 w){
  float front = smoothstep(uSnowFront + 40.0, uSnowFront - 60.0, w.z + (fbm(w.xz * 0.01) - 0.5) * 120.0);
  // weather snow settles fully only on high ground: about 1500 m and up; lowlands get a dusting
  float alt = smoothstep(1.0, 11.0, w.y);
  return max(fieldAt(w).b * mix(0.4, 1.0, alt), uSnowAll * front);
}`;

/** add snow on the tops of a standard material (landmarks, trees) */
export function snowy(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.tField = U.tField;
    s.uniforms.tField2 = U.tField2;
    s.uniforms.uBox = U.uBox;
    s.uniforms.uSnowAll = U.uSnowAll;
    s.uniforms.uSnowFront = U.uSnowFront;
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSW; varying vec3 vSN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 sw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          sw = instanceMatrix * sw;
        #endif
        vSW = (modelMatrix * sw).xyz;
        vSN = normalize(mat3(modelMatrix) * objectNormal);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSW; varying vec3 vSN;\n' + FIELD)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sn = snowAt(vSW) * smoothstep(0.35, 0.8, vSN.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 1.0), sn * 0.92);`);
  };
  mat.customProgramCacheKey = () => 'snowy';
  return mat;
}
