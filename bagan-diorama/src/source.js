// Where the river begins: a rocky bluff on the northern edge with a spring on top. The
// water spills over an upper lip onto a ledge and from there down into the Irrawaddy.
import * as THREE from 'three';
import { pal, Vox, meshVox, voxMat, fbm, hash2, G } from './voxel.js';
import { N, HALF, WATER, H, solid, smooth } from './terrain.js';

// local frame: s runs with the flow from the edge of the slab, e runs across it
const O = [1.2, -160], F = [-0.25, 0.968], A = [0.968, 0.25];
const TOP = 28, LEDGE = 16;
const toSE = (x, z) => [(x - O[0]) * F[0] + (z - O[1]) * F[1], (x - O[0]) * A[0] + (z - O[1]) * A[1]];
export const SOURCE = { x: O[0] + F[0] * 17, z: O[1] + F[1] * 17, top: TOP, f: F, a: A, o: O };

const n1 = (v, k) => fbm(v / 6, k, 47, 2) - 0.5;
/** what stands on a column: { rock: top of the stone, water: water level or 0 } */
function column(x, z) {
  const [s, e] = toSE(x, z), q = Math.abs(e);
  if (s > 24 || q > 40) return null;
  const lip1 = 8.5 + n1(e + 60, 1.3) * 5 + Math.round(Math.cos(e * 0.5)) * 0.6, lip2 = lip1 + 5 + n1(e + 90, 8.1) * 3;
  const w1 = 9.5 + n1(s + 40, 3.7) * 3, w2 = 11.5 + n1(s + 70, 5.1) * 4;
  if (q < w1 && s < lip1 && z > -156.5) return { rock: TOP - 1, water: TOP };
  if (q < w2 && s >= lip1 && s < lip2) return { rock: LEDGE - 1, water: LEDGE };
  // stone: full height behind the falls, stepping down in front and out to the sides
  const front = lip2 + 1.5 + n1(e * 0.8 + 20, 6.2) * 7 - Math.max(0, q - 14) * 0.16;
  const back = front - s;
  if (back <= 0) return null;
  const rough = (fbm(x / 5, z / 5, 23, 2) - 0.5) * 9 + (hash2(x >> 1, z >> 1, 24) - 0.5) * 2.4;
  let h = (TOP + 5 + rough) * Math.min(1, 0.3 + back / 10) * (1 - smooth(17, 38, q + rough * 0.4));
  if (q < w1 + 2 && s < lip1) h = Math.max(h, TOP + 2 + Math.round(hash2(x, z, 25) * 2)); // rim of the spring
  if (q < w2 && s >= lip2) h = Math.min(h, 7 + hash2(x >> 1, z >> 1, 26) * 4); // boulders at the foot of the falls
  return h < 1 ? null : { rock: Math.round(h), water: 0 };
}

export function buildSource(scene, u) {
  const P = (...a) => a.map((c) => pal(c));
  const stone = P('#9c8b74', '#8b7b66', '#b09f86'), deep = P('#776654', '#87745e'), moss = P('#7f9444', '#728a3e', '#98984a'), damp = P('#5e6a4a', '#776654');
  const X0 = -44, X1 = 46, Z1 = -132;
  const v = new Vox(X0, 0, -HALF, X1, 44, Z1);
  const at = new Map(), key = (x, z) => x * 1000 + z;
  const ground = G.uGround.value.image.data;
  for (let z = -HALF; z < Z1; z++)
    for (let x = X0; x < X1; x++) {
      const c = column(x + 0.5, z + 0.5), n = x + HALF + (z + HALF) * N;
      if (!c || Math.max(c.rock, c.water) <= H[n]) continue;
      at.set(key(x, z), c);
    }
  for (let z = -HALF; z < Z1; z++)
    for (let x = X0; x < X1; x++) {
      const c = at.get(key(x, z)), n = x + HALF + (z + HALF) * N;
      if (!c) continue;
      // no stone behind a curtain of water: the two faces would fight
      const open = c.water ? Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const o = at.get(key(x + a, z + b)); return o ? Math.max(o.water, o.rock) : WATER; })) : 99;
      for (let y = H[n]; y < Math.min(c.rock, open); y++) {
        const r = hash2((x + z) >> 1, y, 27), band = Math.floor(y / 3 + fbm(x / 14, z / 14, 28, 2) * 3) % 3;
        let k = band === 0 ? deep[r < 0.5 ? 0 : 1] : stone[Math.floor(r * 3)];
        if (c.water || y < WATER + 1) k = damp[r < 0.5 ? 0 : 1];
        else if (y === c.rock - 1 && hash2(x >> 1, z >> 1, 29) < 0.62) k = moss[Math.floor(r * 3)];
        v.set(x, y, z, k);
      }
      ground[n] = Math.max(c.rock, c.water);
      solid[n] = 1;
    }
  G.uGround.value.needsUpdate = true;
  const rock = new THREE.Mesh(meshVox(v, 1), voxMat(1));
  rock.castShadow = rock.receiveShadow = true;
  rock.name = 'spring rocks';
  scene.add(rock);

  // ---- water: a lid on every wet column and a curtain wherever the next one is lower
  const pos = [], side = [], idx = [];
  const quad = (f, ...p) => {
    const n = pos.length / 3;
    for (const q of p) pos.push(...q), side.push(f);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (let z = -HALF; z < Z1; z++)
    for (let x = X0; x < X1; x++) {
      const c = at.get(key(x, z));
      if (!c || !c.water) continue;
      const w = c.water;
      quad(0, [x, w, z + 1], [x + 1, w, z + 1], [x + 1, w, z], [x, w, z]);
      for (const [dx, dz, p, q] of [[0, 1, [x, z + 1], [x + 1, z + 1]], [0, -1, [x + 1, z], [x, z]], [1, 0, [x + 1, z + 1], [x + 1, z]], [-1, 0, [x, z], [x, z + 1]]]) {
        const o = at.get(key(x + dx, z + dz)), low = o ? Math.max(o.water, o.rock) : WATER;
        if (low < w) quad(1, [p[0], low, p[1]], [q[0], low, q[1]], [q[0], w, q[1]], [p[0], w, p[1]]);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#4d7f86', roughness: 0.25, metalness: 0.05 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uSnow: G.uSnow }, u);
    sh.vertexShader = 'attribute float aSide; varying vec3 vWPos; varying float vSide;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSide = aSide; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vWPos; varying float vSide; uniform float uTime, uSnow; uniform vec3 uSky, uGlint;
       float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
       float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
      ` +
      sh.fragmentShader
        .replace('#include <color_fragment>', /* glsl */ `
          vec3 cp = floor(vWPos * 2.0 + 0.01) / 2.0;
          vec2 o = cp.xz - vec2(${O[0].toFixed(2)}, ${O[1].toFixed(2)});
          float s = dot(o, vec2(${F[0]}, ${F[1]})), e = dot(o, vec2(${A[0]}, ${A[1]}));
          // the lids drift towards the lip, the curtains race downwards
          vec2 q = vSide > 0.5 ? vec2(e, cp.y * 0.17 + uTime * 2.6) : vec2(e * 0.8, uTime * 1.2 - s * 0.24);
          float s1 = wn(q * vec2(0.6, 1.0)), s2 = wn(q * vec2(1.5, 2.1) + 9.0);
          float streak = s1 * 0.55 + s2 * 0.45;
          float foam = smoothstep(0.4, 0.66, streak) * mix(0.45, 1.0, vSide);
          // white where it lands
          float land = cp.y > ${LEDGE.toFixed(1)} ? cp.y - ${LEDGE.toFixed(1)} : cp.y - ${WATER.toFixed(1)};
          foam = max(foam, vSide * (1.0 - smoothstep(0.5, 3.5, land + s2 * 1.5)));
          if (vSide < 0.5 && cp.y < ${(LEDGE + 1).toFixed(1)}) foam = max(foam, smoothstep(0.25, 0.6, s2));
          foam = floor(foam * 4.0 + 0.5) / 4.0;
          vec3 cool = mix(uSky, vec3(0.42, 0.72, 0.86) * max(uSky.g, 0.04) * 1.5, 0.65);
          vec3 deep = mix(diffuseColor.rgb, cool, 0.6) * (0.74 + s1 * 0.3);
          diffuseColor.rgb = mix(deep, vec3(0.82, 0.93, 1.0), 0.1 + foam * 0.76);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.9, 0.97), uSnow * 0.35);
          vec3 gl = cool * (0.1 + foam * 0.14) + uGlint * foam * (0.05 + 0.5 * step(0.95, wh(cp.xy + cp.z + floor(uTime * 5.0))));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gl;');
  };
  const water = new THREE.Mesh(geo, mat);
  water.receiveShadow = true;
  water.name = 'spring';
  scene.add(water);

  /** plants that were scattered here earlier now stand on the rocks; those in the water go */
  return function settle() {
    const m = new THREE.Matrix4();
    scene.traverse((o) => {
      if (!o.isInstancedMesh || o.name === 'people and animals' || o.name === 'footprints') return;
      let hit = false;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        const e = m.elements, c = at.get(key(Math.floor(e[12]), Math.floor(e[14])));
        if (!c) continue;
        if (c.water || o.name === 'lamps' || o.name === 'snow drifts') for (let k = 0; k < 11; k++) e[k] = 0;
        else if (e[13] < c.rock) e[13] = c.rock - 0.3;
        else continue;
        o.setMatrixAt(i, m);
        hit = true;
      }
      if (!hit) return;
      o.instanceMatrix.needsUpdate = true;
      if (o.boundingSphere) o.boundingSphere.radius += TOP; // raised plants must not be culled early
    });
  };
}
