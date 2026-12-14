// Saves the sandbox as a binary glTF. Voxel colours and baked occlusion become vertex
// colours; gilt and glowing voxels get their own metallic / emissive materials, so the
// file opens correctly in Blender, Windows 3D Viewer, Godot, Unity and friends.
import * as THREE from 'three';

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, ...o });
const lin = new Float32Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function convert(geo, mats) {
  const col = geo.attributes.aCol.array, dat = geo.attributes.aData.array, n = geo.attributes.position.count;
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const ao = 0.5 + 0.5 * (col[i * 4 + 3] / 255);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(lin[col[i * 4 + k]] * ao * 255);
    out[i * 4 + 3] = 255;
  }
  const src = geo.index.array, parts = [[], [], []];
  for (let i = 0; i < src.length; i += 3) {
    const v = src[i] * 4;
    parts[dat[v + 1] > 90 ? 2 : dat[v] > 90 ? 1 : 0].push(src[i], src[i + 1], src[i + 2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position);
  g.setAttribute('color', new THREE.BufferAttribute(out, 4, true));
  const idx = parts.flat();
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  const used = [];
  let o = 0;
  parts.forEach((p, i) => {
    if (!p.length) return;
    g.addGroup(o, p.length, used.length);
    used.push(mats[i]);
    o += p.length;
  });
  if (used.length === 1) g.clearGroups();
  return [g, used.length === 1 ? used[0] : used];
}
/** all boxes of the crowd in one mesh */
function bakeBoxes(inst) {
  const box = new THREE.BoxGeometry(1, 1, 1), bp = box.attributes.position.array, bi = box.index.array;
  const n = inst.count, pos = new Float32Array(n * 72), col = new Uint8Array(n * 96), idx = new Uint32Array(n * 36);
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  let k = 0;
  for (let i = 0; i < n; i++) {
    inst.getMatrixAt(i, m);
    if (Math.abs(m.determinant()) < 1e-7) continue;
    for (let j = 0; j < 24; j++) {
      v.set(bp[j * 3], bp[j * 3 + 1], bp[j * 3 + 2]).applyMatrix4(m).toArray(pos, (k * 24 + j) * 3);
      for (let c = 0; c < 3; c++) col[(k * 24 + j) * 4 + c] = Math.round(inst.instanceColor.array[i * 3 + c] * 255);
      col[(k * 24 + j) * 4 + 3] = 255;
    }
    for (let j = 0; j < 36; j++) idx[k * 36 + j] = bi[j] + k * 24;
    k++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, k * 72), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, k * 96), 4, true));
  g.setIndex(new THREE.BufferAttribute(idx.slice(0, k * 36), 1));
  return g;
}

/** roots: objects to export; skip: names to leave out. Returns a Blob. */
export async function exportGLB(roots, { skip = [] } = {}) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const mats = [std({ name: 'stone' }), std({ name: 'gold', metalness: 0.9, roughness: 0.32 }), std({ name: 'glow', emissive: '#ffb45a', emissiveIntensity: 0.6 })];
  const cache = new Map(), out = new THREE.Scene(), temp = [], tints = new Map();
  out.name = 'MINI MYANMAR - MANDALAY';
  const geoOf = (g) => {
    if (!cache.has(g)) cache.set(g, convert(g, mats));
    return cache.get(g);
  };
  // repeated instances share their geometry; per-instance shades are rounded to a few steps
  const tinted = (m, c) => {
    if (!c) return m;
    const q = [c.r, c.g, c.b].map((x) => Math.min(1, Math.round(x * 12) / 12));
    const one = (b) => {
      const k = b.name + q.join();
      if (!tints.has(k)) {
        const t = b.clone();
        t.color.setRGB(...q);
        tints.set(k, t);
      }
      return tints.get(k);
    };
    return Array.isArray(m) ? m.map(one) : one(m);
  };
  const add = (geo, mat, matrix, name) => {
    const x = new THREE.Mesh(geo, mat);
    x.name = name;
    x.matrixAutoUpdate = false;
    x.matrix.copy(matrix);
    out.add(x);
  };
  const M = new THREE.Matrix4(), C = new THREE.Color();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || skip.includes(o.name)) return;
      const g = o.geometry;
      if (o.isInstancedMesh && o.name === 'people and animals') {
        const b = bakeBoxes(o);
        temp.push(b);
        return void add(b, mats[0], o.matrixWorld, o.name);
      }
      if (!g.attributes.aCol) {
        // plain parts: the gilt frame and the river
        if (!o.material.isMeshStandardMaterial || !o.visible) return;
        const m = new THREE.MeshStandardMaterial({ name: o.name || 'frame', color: o.material.color, metalness: o.material.metalness, roughness: o.material.roughness });
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', g.attributes.position);
        pg.setAttribute('normal', g.attributes.normal);
        pg.setIndex(g.index);
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          if (o.isInstancedMesh) o.getMatrixAt(i, M), M.premultiply(o.matrixWorld);
          else M.copy(o.matrixWorld);
          add(pg, m, M, o.name);
        }
        return;
      }
      const [geo, mat] = geoOf(g);
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, M);
          M.premultiply(o.matrixWorld);
          if (o.instanceColor) o.getColorAt(i, C);
          add(geo, tinted(mat, o.instanceColor && C), M, o.name);
        }
      } else add(geo, mat, o.matrixWorld, o.name);
    });
  }
  const buf = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false });
  for (const [g] of cache.values()) g.dispose();
  for (const g of temp) g.dispose();
  return new Blob([buf], { type: 'model/gltf-binary' });
}
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
