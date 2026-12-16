// Trees and villages that grow in as you zoom in: a few thousand instanced trees around the
// point you look at, chosen by landscape (pine on high ground, palms in the dry zone and on
// the coast, broadleaf forest elsewhere), with small hamlets of roofs. They are re-scattered
// when the view moves, so detail is spent only where the camera is.
import * as THREE from 'three';
import { snowy } from './shared.js';

const noise = (x, z) => {
  // cheap value noise for forest patches
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const h = (a, b) => rand(a * 57.3 + b * 113.1);
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
};
const rand = (s) => {
  let x = Math.sin(s * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export function buildForest(scene, geo, cities, quality) {
  const N = { low: 2500, mid: 6000, high: 11000, ultra: 16000 }[quality] || 8000;
  const broadGeo = new THREE.IcosahedronGeometry(1, quality === 'high' || quality === 'ultra' ? 1 : 0).scale(1, 0.9, 1).translate(0, 1.5, 0);
  const pineGeo = new THREE.ConeGeometry(0.75, 2.6, 7).translate(0, 1.6, 0);
  const palmGeo = new THREE.ConeGeometry(1.1, 0.6, 7, 1, true).translate(0, 2.3, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.07, 0.11, 1.4, 5).translate(0, 0.7, 0);
  const hutGeo = new THREE.ConeGeometry(0.75, 0.6, 4).rotateY(Math.PI / 4).translate(0, 0.75, 0);
  const wallGeo = new THREE.BoxGeometry(0.9, 0.5, 0.9).translate(0, 0.25, 0);
  const leaf = snowy(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
  const bark = new THREE.MeshStandardMaterial({ color: '#4d3a2b', roughness: 1 });
  const roof = snowy(new THREE.MeshStandardMaterial({ color: '#8a4a32', roughness: 0.8 }));
  const wall = new THREE.MeshStandardMaterial({ color: '#d9cdb5', roughness: 0.9 });
  const mk = (g, m, n) => {
    const im = new THREE.InstancedMesh(g, m, n);
    im.castShadow = true;
    im.receiveShadow = true;
    im.count = 0;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  const broad = mk(broadGeo, leaf, N), pine = mk(pineGeo, leaf, N), palm = mk(palmGeo, leaf, N), trunk = mk(trunkGeo, bark, N * 3);
  const H = Math.round(N / 12);
  const huts = mk(hutGeo, roof, H), walls = mk(wallGeo, wall, H);
  for (const im of [broad, pine, palm]) im.setColorAt(0, new THREE.Color());
  const o = new THREE.Object3D(), col = new THREE.Color();
  let at = null, atR = 0;
  const dryIds = new Set([9, 12, 10]); // Mandalay, Magway, Sagaing: the dry zone below 500 m

  function scatter(cx, cz, R) {
    let nb = 0, np = 0, nm = 0, nt = 0, nh = 0;
    const s = R / 230; // tree size grows with the area shown, so they stay readable
    const tries = N * 2.2;
    for (let i = 0; i < tries && nb + np + nm < N; i++) {
      const a = rand(i * 1.37 + 0.1) * Math.PI * 2, r = Math.sqrt(rand(i * 2.71 + 0.3)) * R;
      // snap to a world grid so trees do not swim when the view moves
      const g = s * 1.6;
      const x = Math.round((cx + Math.cos(a) * r) / g) * g + (rand(i * 9.1) - 0.5) * g;
      const z = Math.round((cz + Math.sin(a) * r) / g) * g + (rand(i * 7.3) - 0.5) * g;
      const m = geo.mask(x, z);
      if (m[0] < 150 || m[1] < 140 || m[2] === 255 || m[2] === 0) continue; // Myanmar's land only: no sea, lakes or the cut-off edge
      const y = geo.heightAt(x, z);
      if (y < 0.05) continue;
      const metres = y / (8 / 1110);
      if (metres > 4200) continue; // above the tree line
      // keep clear of the city plinths and the rivers
      let skip = false;
      for (const c of cities) if (Math.hypot(c.pos.x - x, c.pos.z - z) < 17 * c.scaled.scale.x) skip = true;
      if (skip) continue;
      const reg = m[2];
      const hx = geo.heightAt(x + 1, z) - y, hz = geo.heightAt(x, z + 1) - y;
      const slope = Math.hypot(hx, hz);
      const seed = rand(x * 0.37 + z * 0.91);
      const dry = dryIds.has(reg) && metres < 500;
      const dryHere = dry && z > -470; // Sagaing's north is forest
      // forest grows in patches; hills and the wet south are denser, farmland is open
      const patch = noise(x * 0.045, z * 0.045) * 0.65 + noise(x * 0.17, z * 0.17) * 0.35;
      const want = dryHere ? 0.86 : metres < 60 ? 0.6 : metres < 400 ? 0.5 : 0.36;
      if (patch < want && seed > 0.08) continue;
      if (dryHere && seed > 0.45) continue;
      // hamlets: a few roofs together on gentle lowland
      if (slope < 0.35 && metres < 1400 && seed < 0.012 && nh < H - 4) {
        for (let k = 0; k < 4; k++) {
          const hx2 = x + (rand(i + k * 3.1) - 0.5) * s * 4, hz2 = z + (rand(i + k * 5.7) - 0.5) * s * 4;
          o.position.set(hx2, geo.heightAt(hx2, hz2), hz2);
          o.rotation.set(0, rand(i + k) * 3, 0);
          o.scale.setScalar(s * 0.9);
          o.updateMatrix();
          walls.setMatrixAt(nh, o.matrix);
          huts.setMatrixAt(nh, o.matrix);
          nh++;
        }
        continue;
      }
      const kind = metres > 1700 || (reg === 7 && metres > 1300) ? 'pine' : dryHere || (metres < 40 && [6, 14, 13].includes(reg) && seed < 0.5) ? 'palm' : 'broad';
      const k = 0.7 + rand(i * 3.3) * 0.6;
      o.position.set(x, y - 0.05, z);
      o.rotation.set(0, rand(i * 5.5) * 6.28, 0);
      o.scale.set(s * k, s * k * (kind === 'pine' ? 1.1 : 1), s * k);
      o.updateMatrix();
      const target = kind === 'pine' ? pine : kind === 'palm' ? palm : broad;
      const idx = kind === 'pine' ? np++ : kind === 'palm' ? nm++ : nb++;
      target.setMatrixAt(idx, o.matrix);
      if (kind === 'pine') col.setHSL(0.38 + seed * 0.04, 0.4, 0.045 + seed * 0.025);
      else if (kind === 'palm') col.setHSL(0.22 + seed * 0.05, 0.5, 0.08 + seed * 0.04);
      else col.setHSL(0.25 + seed * 0.08, 0.5 + seed * 0.1, 0.055 + seed * 0.04);
      target.setColorAt(idx, col);
      // trunks share one instanced mesh
      if (kind !== 'pine' || seed < 0.5) {
        o.scale.set(s * k, s * k * (kind === 'palm' ? 1.7 : 1), s * k);
        o.updateMatrix();
        trunk.setMatrixAt(nt++, o.matrix);
      }
    }
    broad.count = nb;
    pine.count = np;
    palm.count = nm;
    trunk.count = nt;
    huts.count = walls.count = nh;
    for (const im of [broad, pine, palm, trunk, huts, walls]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
  return {
    update(target, dist, visible) {
      const show = visible && dist < 900;
      for (const im of [broad, pine, palm, trunk, huts, walls]) im.visible = show;
      if (!show) return;
      const R = THREE.MathUtils.clamp(dist * 0.85, 45, 520);
      if (!at || Math.hypot(at.x - target.x, at.z - target.z) > R * 0.28 || Math.abs(Math.log(R / atR)) > 0.35) {
        at = target.clone();
        atR = R;
        scatter(target.x, target.z, R);
      }
    },
  };
}
