// Reads the baked marble figure (see tools/sculpt.mjs) into a geometry the voxel material understands.
import * as THREE from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

// face corners in the order the winding needs, per direction: +x -x +y -y +z -z
const CORNER = [
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]],
];
// skin, curls, band, lid crease, engraved line, robe, outer robe, hand and foot
const TINT = [[250, 246, 238], [226, 219, 205], [248, 244, 235], [214, 203, 186], [168, 152, 130], [243, 238, 227], [247, 243, 233], [250, 246, 238]];

export async function loadBuddha(name) {
  const r = await fetch(new URL(`../models/${name}.bin.gz`, import.meta.url));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  let raw = new Uint8Array(await r.arrayBuffer());
  // some servers unpack .gz on the way
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = gunzipSync(raw);
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), n = dv.getUint32(0, true);
  const P = (c, i) => dv.getInt16(4 + (c * n + i) * 2, true) / 16;
  const at = 4 + n * 6, dir = raw.subarray(at, at + n), size = raw.subarray(at + n, at + 2 * n);
  const nor = new Int8Array(raw.buffer, raw.byteOffset + at + 2 * n, 3 * n), ao = raw.subarray(at + 5 * n, at + 6 * n), mat = raw.subarray(at + 6 * n, at + 7 * n);
  const pos = new Float32Array(n * 12), no = new Int8Array(n * 12), col = new Uint8Array(n * 16), dat = new Uint8Array(n * 16), ind = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = P(0, i), y = P(1, i), z = P(2, i), s = size[i] / 16, c = CORNER[dir[i]], t = TINT[mat[i]];
    for (let k = 0; k < 4; k++) {
      const a = (i * 4 + k) * 3, b = (i * 4 + k) * 4;
      pos[a] = x + c[k][0] * s, pos[a + 1] = y + c[k][1] * s, pos[a + 2] = z + c[k][2] * s;
      no[a] = nor[i], no[a + 1] = nor[n + i], no[a + 2] = nor[2 * n + i];
      col[b] = t[0], col[b + 1] = t[1], col[b + 2] = t[2], col[b + 3] = ao[i];
      // only upward facets carry snow: a dusting on shoulders and lap, hardly any on the curls, none on the face
      dat[b + 3] = dir[i] !== 2 || ((mat[i] === 0 || mat[i] > 1) && y > 41 && mat[i] < 5) ? 0 : mat[i] === 1 ? 70 : 150;
    }
    const v = i * 4;
    ind.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(no, 3, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 4, true));
  g.setIndex(new THREE.BufferAttribute(ind, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
