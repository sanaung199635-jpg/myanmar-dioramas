// GLB export for the voxel meshes. The scene's material reads custom attributes (aCol: colour
// and baked AO, aData: metal / glow), which no other program understands, so every mesh is
// rewritten as plain geometry with vertex colours and two standard materials: paint and gold.
// Voxel faces are flat, so no normals are stored: glTF viewers then shade the faces flat,
// which is exactly right, and the file is less than half the size. Colours are stored as bytes.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const PAINT = new THREE.MeshStandardMaterial({ name: 'paint', vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true });
const GOLD = new THREE.MeshStandardMaterial({ name: 'gold', vertexColors: true, roughness: 0.35, metalness: 0.85, flatShading: true });
const tc = new THREE.Color();

/** plain geometry for one voxel geometry, optionally moved by a matrix */
function plain(src, matrix) {
  const P = src.attributes.position, C = src.attributes.aCol, D = src.attributes.aData;
  const n = P.count;
  const pos = new Float32Array(n * 3), col = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = P.getX(i);
    pos[i * 3 + 1] = P.getY(i);
    pos[i * 3 + 2] = P.getZ(i);
    const ao = C ? 0.55 + 0.45 * C.getW(i) : 1;
    if (C) tc.setRGB(C.getX(i) * ao, C.getY(i) * ao, C.getZ(i) * ao, THREE.SRGBColorSpace);
    else tc.setRGB(1, 1, 1);
    col[i * 4] = Math.round(tc.r * 255);
    col[i * 4 + 1] = Math.round(tc.g * 255);
    col[i * 4 + 2] = Math.round(tc.b * 255);
    col[i * 4 + 3] = 255;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  if (matrix) g.applyMatrix4(matrix);
  // split the triangles into painted and gilded ones
  const idx = src.index ? src.index.array : Array.from({ length: n }, (_, i) => i);
  const paint = [], gold = [];
  for (let i = 0; i < idx.length; i += 3) {
    const metal = D ? D.getX(idx[i]) > 0.5 : false;
    (metal ? gold : paint).push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute([...paint, ...gold], 1) : new THREE.Uint16BufferAttribute([...paint, ...gold], 1));
  if (paint.length) g.addGroup(0, paint.length, 0);
  if (gold.length) g.addGroup(paint.length, gold.length, 1);
  return g;
}

function merge(geos) {
  if (geos.length === 1) return geos[0];
  // merge by hand: keep the paint / gold split
  let nv = 0;
  for (const g of geos) nv += g.attributes.position.count;
  const pos = new Float32Array(nv * 3), col = new Uint8Array(nv * 4);
  const paint = [], gold = [];
  let off = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, off * 3);
    col.set(g.attributes.color.array, off * 4);
    const ix = g.index.array;
    for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) (gr.materialIndex ? gold : paint).push(ix[i] + off);
    off += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  m.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute([...paint, ...gold], 1) : new THREE.Uint16BufferAttribute([...paint, ...gold], 1));
  if (paint.length) m.addGroup(0, paint.length, 0);
  if (gold.length) m.addGroup(paint.length, gold.length, 1);
  return m;
}

/**
 * items: [{ obj, name, matrix? }] where obj is a Mesh or InstancedMesh with voxel attributes.
 * matrix (optional) replaces the object's world matrix, e.g. to centre a single piece.
 */
export async function exportVox(items) {
  const root = new THREE.Group();
  root.name = 'taunggyi';
  const m = new THREE.Matrix4(), w = new THREE.Matrix4();
  for (const { obj, name, matrix, only } of items) {
    if (!obj.geometry?.attributes.aCol) continue;
    obj.updateWorldMatrix(true, false);
    const base = matrix || obj.matrixWorld;
    let geo;
    if (obj.isInstancedMesh) {
      const parts = [];
      for (let i = 0; i < obj.count; i++) {
        if (only && !only.includes(i)) continue;
        obj.getMatrixAt(i, m);
        if (m.elements[0] === 0 && m.elements[5] === 0) continue; // hidden instance
        parts.push(plain(obj.geometry, w.multiplyMatrices(base, m)));
      }
      if (!parts.length) continue;
      geo = merge(parts);
    } else geo = plain(obj.geometry, base);
    const mesh = new THREE.Mesh(geo, [PAINT, GOLD]);
    mesh.name = name || obj.name || 'part';
    root.add(mesh);
  }
  const out = await new GLTFExporter().parseAsync(root, { binary: true });
  root.traverse((o) => o.geometry?.dispose());
  return new Blob([out], { type: 'model/gltf-binary' });
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
