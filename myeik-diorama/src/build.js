// Placing many copies of one voxel model: instanced meshes, and cells of them that switch
// between a detailed and a coarse model by distance.
import * as THREE from 'three';

/** place a list of { x, y, z, r, s, sy, c } as one instanced mesh */
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export function instanced(scene, geo, mat, list, { cast = true, receive = true, name = '', layer = 0 } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((o, i) => {
    Q.setFromAxisAngle(UP, o.r || 0);
    const s = o.s || 1;
    m.setMatrixAt(i, M4.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(s, o.sy || s, s)));
    if (o.c) m.setColorAt(i, o.c.isColor ? o.c : new THREE.Color(o.c));
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.name = name;
  m.layers.set(layer);
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}
/** keep detail only where the camera can see it: cells of instances with two geometries */
export function lodCells(scene, hi, lo, matHi, matLo, list, lod, name, size = 80) {
  const cells = new Map();
  for (const t of list) {
    const k = `${Math.floor(t.x / size)},${Math.floor(t.z / size)}`;
    cells.has(k) ? cells.get(k).push(t) : cells.set(k, [t]);
  }
  for (const l of cells.values()) {
    const a = instanced(scene, hi, matHi, l, { name }), b = instanced(scene, lo, matLo, l, { name });
    a.visible = false;
    lod.push({ hi: a, lo: b, c: a.boundingSphere.center.clone(), r: a.boundingSphere.radius });
  }
}
export function place(scene, geo, mat, x, y, z, name, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  scene.add(m);
  return m;
}
