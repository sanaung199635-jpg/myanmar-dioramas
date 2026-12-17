// GLB export. The scene's materials are standard ones with shader patches (snow, wetness,
// glow codes, sway) that no other program understands, so each mesh is copied as plain
// geometry (position, normal, vertex colour, uv where a texture is used) with a plain
// standard material. Instanced plants and vehicles stay instanced (EXT_mesh_gpu_instancing),
// which keeps the whole diorama small. Shader-only things (sky, water, particles, people)
// are left out; the river is replaced by a flat water sheet.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const KEEP = ['position', 'normal', 'color', 'uv'];
function cleanGeo(g, withUV) {
  const c = new THREE.BufferGeometry();
  for (const k of KEEP) {
    const a = g.attributes[k];
    if (!a || (k === 'uv' && !withUV)) continue;
    if (k === 'color' && !a.normalized) {
      // linear float colours as normalised bytes: a quarter of the size
      const n = a.count, b = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        b[i * 4] = Math.round(Math.min(1, a.getX(i)) * 255);
        b[i * 4 + 1] = Math.round(Math.min(1, a.getY(i)) * 255);
        b[i * 4 + 2] = Math.round(Math.min(1, a.getZ(i)) * 255);
        b[i * 4 + 3] = 255;
      }
      c.setAttribute('color', new THREE.BufferAttribute(b, 4, true));
      continue;
    }
    c.setAttribute(k, a.isInterleavedBufferAttribute ? a.clone() : a);
  }
  if (g.index) c.setIndex(g.index);
  return c;
}

export async function exportGLB(objects, name, { water = null } = {}) {
  const root = new THREE.Group();
  root.name = name;
  const mats = new Map();
  const clean = (m) => {
    if (mats.has(m)) return mats.get(m);
    const map = m.map && m.map.image ? m.map : null;
    const c = new THREE.MeshStandardMaterial({
      name: m.name || '',
      color: m.color ? m.color.clone() : 0xffffff,
      roughness: m.roughness ?? 0.8,
      metalness: m.metalness ?? 0,
      vertexColors: !!m.vertexColors,
      map,
      transparent: !!m.transparent,
      opacity: m.opacity ?? 1,
      side: m.side,
      alphaTest: m.alphaTest || 0,
    });
    mats.set(m, c);
    return c;
  };
  const shown = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  for (const obj of objects) {
    obj.updateWorldMatrix(true, true);
    obj.traverse((m) => {
      if (!m.isMesh || !shown(m) || m.isSkinnedMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mat || mat.isShaderMaterial || mat.isRawShaderMaterial || mat.isMeshBasicMaterial || m.userData.noExport) return;
      const geo = cleanGeo(m.geometry, !!(mat.map && mat.map.image));
      let out;
      if (m.isInstancedMesh) {
        out = new THREE.InstancedMesh(geo, clean(mat), m.count);
        out.instanceMatrix.copy(m.instanceMatrix);
        if (m.instanceColor) out.instanceColor = m.instanceColor.clone();
      } else out = new THREE.Mesh(geo, clean(mat));
      m.matrixWorld.decompose(out.position, out.quaternion, out.scale);
      out.name = m.name || m.parent?.name || 'part';
      root.add(out);
    });
  }
  if (water) {
    // the river surface: the shader sets its height, so flatten a copy at the current level
    const g = cleanGeo(water.mesh.geometry, false);
    const p = g.attributes.position.clone();
    for (let i = 0; i < p.count; i++) p.setY(i, water.level);
    g.setAttribute('position', p);
    g.computeVertexNormals();
    const w = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'river', color: '#6d6a4c', roughness: 0.15, metalness: 0 }));
    w.name = 'river';
    root.add(w);
  }
  const out = await new GLTFExporter().parseAsync(root, { binary: true });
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
