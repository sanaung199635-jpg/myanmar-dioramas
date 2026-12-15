// Merge the still parts of the diorama into one mesh per material, so a frame takes a few
// dozen draw calls instead of thousands. The original meshes stay in the scene on a layer
// the camera never draws, so clicks still find the building they belong to.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PICK_LAYER = 3;

/** a clean copy with only position / normal / uv, in the space of `into` */
function prep(mesh, into) {
  let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  g.morphAttributes = {};
  g.applyMatrix4(into);
  return g;
}

/**
 * root: the group to bake. A subtree whose root has userData.live keeps moving: its own
 * meshes are merged together inside it. userData.keep leaves a subtree completely alone.
 */
export function bake(root) {
  root.updateMatrixWorld(true);
  const owners = new Map(); // owner -> Map(key -> { mat, cast, receive, geos: [] })
  const originals = [];
  const visit = (o, owner) => {
    if (o.userData.keep) return;
    if (o !== root && o.userData.live) owner = o;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry.attributes.position) {
      if (!owners.has(owner)) owners.set(owner, new Map());
      const groups = owners.get(owner), key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, list: [] });
      groups.get(key).list.push(o);
      originals.push(o);
    }
    for (const c of o.children) visit(c, owner);
  };
  visit(root, root);
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4();
  let made = 0;
  for (const [owner, groups] of owners) {
    inv.copy(owner.matrixWorld).invert();
    for (const g of groups.values()) {
      const geo = mergeGeometries(g.list.map((o) => prep(o, m.multiplyMatrices(inv, o.matrixWorld))), false);
      if (!geo) continue;
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, g.mat);
      mesh.castShadow = g.cast;
      mesh.receiveShadow = g.receive;
      mesh.matrixAutoUpdate = false;
      mesh.userData.baked = true;
      owner.add(mesh);
      made++;
    }
  }
  // the originals: invisible to every camera, still there for the ray caster
  for (const o of originals) o.layers.set(PICK_LAYER), (o.castShadow = false), (o.receiveShadow = false);
  return { merged: originals.length, meshes: made };
}
