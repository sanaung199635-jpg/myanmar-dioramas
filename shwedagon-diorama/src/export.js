// Saves part of the diorama, or all of it, as a binary glTF that opens in Blender, Windows
// 3D Viewer, Godot or Unity. The original meshes are exported (not the merged copies that
// are drawn on screen), with plain metal / roughness / glow materials.
import * as THREE from 'three';

/** roots: objects to export; local: put a single piece at the origin. Returns a Blob. */
export async function exportGLB(roots, { local = false, name = 'MINI MYANMAR - SHWEDAGON' } = {}) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const out = new THREE.Scene();
  out.name = name;
  const mats = new Map();
  const matOf = (m) => {
    if (!mats.has(m)) {
      const o = new THREE.MeshStandardMaterial({
        name: m.name || '#' + (m.color ? m.color.getHexString() : 'ffffff'),
        color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
        roughness: m.roughness ?? 0.8,
        metalness: m.metalness ?? 0,
        flatShading: !!m.flatShading,
        side: m.side,
      });
      if (m.emissive) o.emissive.copy(m.emissive), (o.emissiveIntensity = Math.min(1, m.emissiveIntensity ?? 1));
      if (m.isMeshBasicMaterial) o.emissive.copy(m.color), (o.emissiveIntensity = 1);
      mats.set(m, o);
    }
    return mats.get(m);
  };
  const base = new THREE.Matrix4(), M = new THREE.Matrix4();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    if (local) base.copy(root.matrixWorld).invert();
    else base.identity();
    root.traverse((o) => {
      if (!o.isMesh || o.userData.baked || o.userData.person || o.userData.noExport) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      if (list.some((m) => !m.isMeshStandardMaterial && !m.isMeshBasicMaterial)) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      const n = o.isInstancedMesh ? o.count : 1;
      for (let i = 0; i < n; i++) {
        if (o.isInstancedMesh) o.getMatrixAt(i, M), M.premultiply(o.matrixWorld);
        else M.copy(o.matrixWorld);
        M.premultiply(base);
        const x = new THREE.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(matOf) : matOf(o.material));
        x.name = o.name;
        x.matrixAutoUpdate = false;
        x.matrix.copy(M);
        out.add(x);
      }
    });
  }
  const buf = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false });
  for (const m of mats.values()) m.dispose();
  return new Blob([buf], { type: 'model/gltf-binary' });
}
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
