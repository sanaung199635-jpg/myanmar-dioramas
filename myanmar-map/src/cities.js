// The cities on the country map: landmark models at their real coordinates, with two levels
// of detail (a merged far model, the animated near model), plinths, night lights of all
// towns, hover rings and the pick targets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDERS } from './landmarks.js';
import { GLOW, M } from './kit.js';
import { U } from './shared.js';
import { project } from './geo.js';
import { readMinis, miniMesh } from './minis.js';

const TILE = 20; // width of a voxel miniature on its plinth (radius 15)

/** keep only what flies in a hand-built landmark (balloons): the miniature replaces the rest */
function keepFlyers(built) {
  const g = built.group;
  const snap = () => {
    const m = new Map();
    g.traverse((o) => o !== g && m.set(o, o.position.clone()));
    return m;
  };
  built.update?.(3, 0.016, 0);
  const a = snap();
  built.update?.(40, 0.016, 0);
  const b = snap();
  const keep = new Set();
  for (const [o, p] of a) if (!p.equals(b.get(o)) && Math.min(p.y, b.get(o).y) > 1.5) keep.add(o);
  g.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    let p = o, k = false;
    while (p && p !== g) (k ||= keep.has(p)), (p = p.parent);
    o.visible = k;
  });
  // the hand-built balloons were sized for the old landmark; the miniature's temples are smaller
  for (const o of keep) o.scale.multiplyScalar(0.7);
  return keep.size;
}

const NEAR = 240; // camera distance below which the animated model is shown

/** the average land colour around a point, so a city tile matches the ground it stands on */
let albedoCtx = null;
function groundColour(geo, x, z) {
  if (!albedoCtx) {
    const bm = geo.albedoBitmap, c = document.createElement('canvas');
    c.width = bm.width;
    c.height = bm.height;
    albedoCtx = c.getContext('2d', { willReadFrequently: true });
    albedoCtx.drawImage(bm, 0, 0);
  }
  const W = albedoCtx.canvas.width, H = albedoCtx.canvas.height;
  const u = (x - geo.x0) / (geo.x1 - geo.x0), t = (z - geo.z0) / (geo.z1 - geo.z0);
  // the bitmap was decoded flipped (south row first)
  const px = Math.round(u * W), py = Math.round((1 - t) * H);
  const d = albedoCtx.getImageData(Math.max(0, px - 12), Math.max(0, py - 12), 24, 24).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i];
    g += d[i + 1];
    b += d[i + 2];
    n++;
  }
  return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

function plinthMesh(radius, top, bottom, colour) {
  const seg = 64, pts = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const r = radius * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7));
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const shape = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.3, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bottom - 0.12, 0); // the bevel adds 0.12 on top: the top face lands at y = top
  // the top takes the colour of the surrounding land, a little lighter, like a town clearing
  const topCol = (colour || new THREE.Color('#7f8c63')).clone().lerp(new THREE.Color('#b8ad8c'), 0.28);
  const mats = [
    new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: '#8a7b62', roughness: 1 }),
  ];
  const m = new THREE.Mesh(g, mats);
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

/** merge the static meshes of a model into one mesh per material: the far level of detail */
function farModel(detail) {
  detail.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(detail.matrixWorld).invert();
  const buckets = new Map();
  const out = new THREE.Group();
  detail.traverse((o) => {
    if (!o.isMesh || o.name === 'reef' || o.parent?.name === 'reef') return;
    if (o.isInstancedMesh) {
      // seen from afar a detailed repeated shape (a stupa has over a thousand triangles) is
      // drawn as a simple cone of the same size: hundreds of them cost almost nothing
      const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      let geom = o.geometry;
      if (tris > 150) {
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, h = bb.max.y - bb.min.y;
        geom = new THREE.ConeGeometry(r, h, 8, 1).translate((bb.max.x + bb.min.x) / 2, bb.min.y + h / 2, (bb.max.z + bb.min.z) / 2);
      }
      const c = new THREE.InstancedMesh(geom, o.material, o.count);
      c.instanceMatrix = o.instanceMatrix;
      c.instanceColor = o.instanceColor;
      c.matrixAutoUpdate = false;
      c.matrix.multiplyMatrices(inv, o.matrixWorld);
      c.castShadow = true;
      out.add(c);
      return;
    }
    if (Array.isArray(o.material)) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  for (const [mat, list] of buckets) {
    const m = new THREE.Mesh(mergeGeometries(list), mat);
    m.castShadow = m.receiveShadow = true;
    out.add(m);
    list.forEach((g) => g.dispose());
  }
  return out;
}

const LIGHT_VS = /* glsl */ `
attribute float aSize, aSeed; attribute vec3 aCol; varying vec3 vC; varying float vA;
uniform float uNight, uTime, uScaleK;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.75 + 0.25 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 50.0);
  vA = uNight * tw;
  vC = aCol;
  gl_PointSize = clamp(aSize * uScaleK / -mv.z, 1.2, 14.0) * step(0.02, uNight);
}`;
const LIGHT_FS = /* glsl */ `
varying vec3 vC; varying float vA;
void main(){ vec2 p = gl_PointCoord - 0.5; float d = dot(p, p); if (d > 0.25) discard;
  float a = exp(-d * 18.0) * vA; gl_FragColor = vec4(vC * a * 2.2, a); }`;

function lightField(geo, cities) {
  const P = [], S = [], C = [], E = [];
  const warm = [new THREE.Color('#ffc36b'), new THREE.Color('#ffe2a8'), new THREE.Color('#fff4dc'), new THREE.Color('#ffb057')];
  const add = (x, z, n, r, k = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = r * Math.sqrt(-Math.log(1 - Math.random() * 0.98)) * 0.5;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!geo.isLand(px, pz)) continue;
      P.push(px, geo.surfaceAt(px, pz) + 0.35, pz);
      S.push((1.5 + Math.random() * 2.5) * k);
      const c = warm[(Math.random() * 4) | 0];
      C.push(c.r, c.g, c.b);
      E.push(Math.random());
    }
  };
  for (const c of cities) add(c.pos.x, c.pos.z, c.rank === 1 ? 900 : 420, c.rank === 1 ? 26 : 16, 1.2);
  for (const t of geo.towns) {
    const p = project(t.c[0], t.c[1]);
    if (cities.some((c) => c.pos.distanceTo(p) < 22)) continue;
    add(p.x, p.z, Math.min(260, 25 + Math.sqrt(t.p) / 5), 3 + Math.min(12, Math.sqrt(t.p) / 120));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(E, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uNight: U.uNight, uTime: U.uTime, uScaleK: { value: 600 } },
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return pts;
}

export function buildCities(scene, geo) {
  const group = new THREE.Group();
  scene.add(group);
  const cities = geo.cities.map((d) => ({ ...d, pos: project(d.lon, d.lat) }));
  // the Myitsone confluence is a separate place, at the meeting point of the two rivers
  const ms = geo.myitsone;
  const extras = [{ id: 'myitsone', builder: 'myitsone', pos: project(ms[0], ms[1]), lon: ms[0], lat: ms[1] }];
  const ringGeo = new THREE.TorusGeometry(1, 0.05, 8, 96).rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false });
  const pickGeo = new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const picks = [];
  const minis = geo.minisBitmap ? readMinis(geo.minisBitmap, geo.minisMeta) : null;
  for (const c of [...cities, ...extras]) {
    const root = new THREE.Group();
    const onSea = c.id === 'myeik';
    // a plinth levels the ground under the model
    const rad = 15;
    const hs = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 6.283;
      for (const r of [0, rad * 0.35, rad * 0.7, rad]) hs.push(geo.surfaceAt(c.pos.x + Math.cos(a) * r, c.pos.z + Math.sin(a) * r));
    }
    hs.sort((a, b) => a - b);
    const lo = hs[0], mid = hs[Math.floor(hs.length * 0.9)]; // the land under a city is levelled (terrain.js padCities)
    // the plinth sits nearly flush with the ground; on a hillside the slope shows as a low terrace
    const top = onSea ? 0.02 : c.id === 'myitsone' ? geo.surfaceAt(c.pos.x, c.pos.z) + 0.2 : mid + 0.22;
    root.position.set(c.pos.x, top, c.pos.z);
    c.ground = top;
    const scaled = new THREE.Group();
    root.add(scaled);
    if (!onSea && c.id !== 'myitsone') {
      const pl = plinthMesh(rad, 0, Math.min(-0.6, lo - top - 0.6), groundColour(geo, c.pos.x, c.pos.z));
      scaled.add(pl);
      c.plinth = pl;
    }
    if (c.id === 'rih') {
      // the heart-shaped lake, from its OpenStreetMap outline, drawn seven times larger on the plinth
      const lk = geo.lakes.find((l) => l.id === 'rih');
      const pts = lk.rings[0].map(([lon, lat]) => project(lon, lat));
      const cen = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
      const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2((p.x - cen.x) * 7 + (cen.x - c.pos.x), -((p.z - cen.z) * 7 + (cen.z - c.pos.z)))));
      const water = new THREE.Mesh(new THREE.ShapeGeometry(shape, 4).rotateX(-Math.PI / 2), M.water);
      water.position.y = 0.06;
      water.receiveShadow = true;
      const shore = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shape.getPoints(64).map((v) => v.clone().multiplyScalar(1.12))), 4).rotateX(-Math.PI / 2), Object.assign(M.sand.clone(), { side: THREE.DoubleSide }));
      shore.position.y = 0.035;
      scaled.add(shore, water);
    }
    const built = BUILDERS[c.builder || c.id]();
    built.group.position.y = 0.02;
    scaled.add(built.group);
    c.detail = built.group;
    c.update = built.update;
    c.reef = built.reef;
    if (minis?.cities[c.id]) {
      // a finished city: its own scene in voxels; at sea the slab sinks to its water line
      keepFlyers(built);
      c.reef = null;
      const near = miniMesh(minis, c.id, TILE), far = miniMesh(minis, c.id, TILE, minis.n / 2);
      const lift = onSea ? -near.userData.groundY : 0;
      near.position.y = lift - 0.02;
      far.position.y = lift;
      // a diorama built turned on its slab (Mawlamyine has the river, i.e. the west, in front) is turned back to the compass
      if (c.miniYaw) near.rotation.y = far.rotation.y = (c.miniYaw * Math.PI) / 180;
      built.group.add(near);
      c.far = far;
      c.mini = near;
    } else {
      built.update?.(6, 0.016, 0);
      c.far = farModel(built.group);
      c.far.position.y = 0.02;
    }
    scaled.add(c.far);
    c.scaled = scaled;
    if (c.id !== 'myitsone') {
      const ring = new THREE.Mesh(ringGeo, ringMat.clone());
      ring.scale.setScalar(rad + 1.2);
      ring.position.y = 0.3;
      ring.renderOrder = 6;
      scaled.add(ring);
      c.ring = ring;
      const pick = new THREE.Mesh(pickGeo, pickMat);
      pick.scale.set(rad + 2, 22, rad + 2);
      pick.userData.city = c;
      scaled.add(pick);
      picks.push(pick);
    }
    group.add(root);
    c.root = root;
  }
  const lights = lightField(geo, cities);
  group.add(lights);
  return {
    group, cities, extras, picks, lights,
    byId: (id) => cities.find((c) => c.id === id),
    update(t, dt, camera, target, night, hover) {
      const s = U.uScale.value;
      // full detail for the city being looked at, plus any the camera is right over
      let focus = null, best = Infinity;
      for (const c of [...cities, ...extras]) {
        const d = Math.hypot(c.root.position.x - target.x, c.root.position.z - target.z);
        if (d < best) (best = d), (focus = c);
      }
      for (const c of [...cities, ...extras]) {
        c.scaled.scale.setScalar(s);
        const d = camera.position.distanceTo(c.root.position);
        const near = d < (c === focus ? NEAR : NEAR * 0.5);
        c.detail.visible = near;
        c.far.visible = !near;
        if (near) c.update?.(t, dt, night);
        if (c.reef) c.reef.visible = near;
        if (c.ring) {
          const on = hover === c ? 1 : c.selected ? 0.55 : 0;
          c.ring.material.opacity += (on * (0.75 + 0.25 * Math.sin(t * 4)) - c.ring.material.opacity) * Math.min(1, dt * 8);
          c.ring.visible = c.ring.material.opacity > 0.01;
        }
      }
      for (const [m, k] of GLOW) m.emissiveIntensity = k * night;
      lights.material.uniforms.uScaleK.value = innerHeight * 0.9;
    },
  };
}
