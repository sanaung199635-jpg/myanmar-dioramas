// Voxel miniatures of the nine finished city dioramas, for the national map.
// Each one is the city's own scene seen from above (tools/capture_minis.mjs, tools/build_minis.py):
// a grid of voxel columns with the scene's colours, its lamps for the night, and the earth layers
// of its slab down the sides.
import * as THREE from 'three';
import { U, snowy } from './shared.js';

/** read the atlas into bytes once: one row of N x N tiles per city, colour | glow | height */
export function readMinis(bitmap, meta) {
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bitmap, 0, 0);
  return { ...meta, w: c.width, px: x.getImageData(0, 0, c.width, c.height).data };
}

let MAT = null;
function material() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  snowy(MAT);
  const snow = MAT.onBeforeCompile;
  MAT.onBeforeCompile = (s, r) => {
    snow(s, r);
    s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow; varying vec3 vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uNight * 2.2;');
  };
  return MAT;
}

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const LUT = Float32Array.from({ length: 256 }, (_, i) => toLin(i / 255));

/**
 * one miniature as a mesh: `size` world units wide, `n` columns a side (the atlas size, or a
 * divisor of it for the far level of detail). y = 0 is the bottom of the slab.
 */
export function miniMesh(minis, id, size, n = minis.n) {
  const info = minis.cities[id];
  const N = minis.n, f = N / n, W = minis.w, px = minis.px, row = info.row * N;
  const at = (tile, i, j) => ((row + i) * W + tile * N + j) * 4;
  // columns at this resolution: the tallest source column of each block, with its colours
  const K = new Uint8Array(n * n), C = new Float32Array(n * n * 3), G = new Float32Array(n * n * 3);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let best = -1, bi = 0, bj = 0;
      for (let a = 0; a < f; a++)
        for (let b = 0; b < f; b++) {
          const k = px[at(2, i * f + a, j * f + b)];
          if (k > best) (best = k), (bi = i * f + a), (bj = j * f + b);
        }
      const q = i * n + j;
      K[q] = Math.round(best / f);
      if (best > 0 && K[q] === 0) K[q] = 1;
      const c = at(0, bi, bj), g = at(1, bi, bj);
      for (let e = 0; e < 3; e++) {
        C[q * 3 + e] = LUT[px[c + e]];
        G[q * 3 + e] = LUT[px[g + e]];
      }
    }
  const ground = info.ground / f;
  const strata = info.strata.map((h) => new THREE.Color(h)); // THREE.Color converts sRGB to linear
  const s = size / n, x0 = -size / 2;
  const pos = [], nor = [], col = [], glo = [], idx = [];
  const quad = (p, nm, c0, c1, g) => {
    const v = pos.length / 3;
    for (let k = 0; k < 4; k++) {
      pos.push(...p[k]);
      nor.push(...nm);
      const c = k < 2 ? c0 : c1;
      col.push(c[0], c[1], c[2]);
      glo.push(g[0], g[1], g[2]);
    }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };
  const NO = [0, 0, 0];
  const DIRS = [
    [0, 1, [1, 0, 0]],
    [0, -1, [-1, 0, 0]],
    [1, 0, [0, 0, 1]],
    [-1, 0, [0, 0, -1]],
  ];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const q = i * n + j, k = K[q];
      if (!k) continue;
      const c = [C[q * 3], C[q * 3 + 1], C[q * 3 + 2]], g = [G[q * 3], G[q * 3 + 1], G[q * 3 + 2]];
      const xa = x0 + j * s, xb = xa + s, za = x0 + i * s, zb = za + s, y = k * s;
      quad([[xa, y, za], [xa, y, zb], [xb, y, zb], [xb, y, za]], [0, 1, 0], c, c, g);
      for (const [di, dj, nm] of DIRS) {
        const ni = i + di, nj = j + dj;
        const edge = ni < 0 || nj < 0 || ni >= n || nj >= n || !K[ni * n + nj];
        const kn = edge ? 0 : K[ni * n + nj];
        if (kn >= k) continue;
        // the wall's corners, counter-clockwise seen from outside
        const wall = (y0, y1) => {
          if (dj === 1) return [[xb, y1, zb], [xb, y0, zb], [xb, y0, za], [xb, y1, za]];
          if (dj === -1) return [[xa, y1, za], [xa, y0, za], [xa, y0, zb], [xa, y1, zb]];
          if (di === 1) return [[xa, y1, zb], [xa, y0, zb], [xb, y0, zb], [xb, y1, zb]];
          return [[xb, y1, za], [xb, y0, za], [xa, y0, za], [xa, y1, za]];
        };
        // shade by facing a little, and darker toward the foot of a wall
        const sh = nm[0] ? 0.86 : 0.74;
        const lo = Math.max(kn, edge ? ground : 0);
        if (k > lo) {
          const foot = Math.max(0.55, 1 - (k - lo) * 0.04);
          quad(wall(lo * s, k * s), nm, c.map((v) => v * sh), c.map((v) => v * sh * foot), g.map((v) => v * 0.5));
        }
        // the earth layers down the outside of the slab
        if (edge)
          for (let L = Math.min(k, Math.ceil(ground)) - 1; L >= kn; L--) {
            const t = strata[Math.min(strata.length - 1, Math.floor(L * f))];
            const sc = [t.r * sh, t.g * sh, t.b * sh];
            quad(wall(L * s, (L + 1) * s), nm, sc, sc, NO);
          }
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glo, 3));
  geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, material());
  m.castShadow = m.receiveShadow = true;
  m.name = `mini-${id}`;
  m.userData.groundY = ground * s; // the scene's ground level above the slab bottom
  return m;
}
