// Light landmark models for the country map, one per city. They stand on the map at the
// city's real coordinates; the finished city scenes (iframes) replace them close up.
// Each builder returns { group, update(t, dt, night) }. Origin = the landmark, y = 0 the plinth top.
import * as THREE from 'three';
import { M, box, cyl, sphere, stupa, terraceStupa, pyatthat, trees, blocks, boat, crowd, balloon, mesh, lathe } from './kit.js';

const R = (a, b) => a + Math.random() * (b - a);
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r, i));
const scatter = (n, r0, r1, y = 0, avoid = null) => {
  const out = [];
  while (out.length < n) {
    const a = Math.random() * 6.283, r = R(r0, r1);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoid && avoid(x, z)) continue;
    out.push([x, y, z]);
  }
  return out;
};
const town = (n, r0, r1, hmin = 0.6, hmax = 1.8, avoid = null) =>
  scatter(n, r0, r1, 0, avoid).map(([x, , z]) => [x, z, R(0.6, 1.2), R(hmin, hmax), R(0.6, 1.2), Math.round(Math.random() * 2) * 0.785]);

function water(shape, y = 0.05) {
  const g = new THREE.ShapeGeometry(shape, 12);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, M.water);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}
const strip = (len, w, y = 0.04, ry = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w).rotateX(-Math.PI / 2), M.water);
  m.position.y = y;
  m.rotation.y = ry;
  return m;
};
function bobbing(list, amp = 0.05) {
  return (t) => list.forEach((o, i) => (o.position.y = o.userData.y0 + Math.sin(t * 1.3 + i) * amp));
}

export const BUILDERS = {
  yangon() {
    const g = new THREE.Group();
    // terrace on Singuttara hill, the great stupa, a ring of small stupas
    g.add(cyl(4.4, 5.2, 1.4, M.stone), box(7, 0.4, 7, M.paving, 0, 1.4));
    const big = stupa(11);
    big.position.y = 1.8;
    g.add(big);
    ring(12, 3.1, (x, z) => {
      const s = stupa(1.4);
      s.position.set(x, 1.8, z);
      g.add(s);
    });
    ring(4, 4.6, (x, z, i) => {
      const p = pyatthat(4, 1.4, 1.2);
      p.position.set(x, 1.8, z);
      g.add(p, box(1.4, 0.8, 1.4, M.roofRed, x, 1.8, z));
    });
    // red-roofed monasteries, the city, the river port
    g.add(blocks(town(70, 8, 17, 0.8, 3.4, (x, z) => z > 9), M.building));
    g.add(blocks(town(14, 9, 16, 2.5, 5.5, (x, z) => z > 8 || x < 0), M.glass));
    g.add(strip(16, 3.2, 0.05, 0.25).translateZ(12.5));
    const ships = [];
    for (let i = 0; i < 4; i++) {
      const b = boat(i % 2 ? 3.4 : 2, i % 2 ? M.hullDark : M.hull);
      b.position.set(-14 + i * 8, 0.04, 12 + (i % 2) * 1.1);
      b.rotation.y = 0.25 + Math.PI * (i % 2);
      b.userData.y0 = 0.04;
      ships.push(b);
      g.add(b);
    }
    // a gantry crane at the port
    g.add(box(0.3, 3.2, 0.3, M.red, 10, 0, 10), box(0.3, 3.2, 0.3, M.red, 11.6, 0, 10), box(3.6, 0.3, 0.4, M.red, 10.8, 3.2, 10.6));
    g.add(trees(scatter(40, 5.5, 9, 0), 'broad', 0.9));
    const monks = crowd(24, '#c2561d');
    g.add(monks);
    return {
      group: g,
      update(t) {
        ships.forEach((s, i) => {
          s.position.x = ((-18 + i * 9 + t * (i % 2 ? 0.25 : -0.35)) % 40 + 40) % 40 - 20;
          s.position.z = 12 + (i % 2) * 1.1 + Math.sin(t + i) * 0.05 + (s.position.x * 0.25);
        });
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * 6.283 + t * 0.05;
          monks.userData.set(i, Math.cos(a) * 2.4, 1.8, Math.sin(a) * 2.4, 1.2);
        }
        monks.userData.done();
      },
    };
  },

  mandalay() {
    const g = new THREE.Group();
    const S = 8; // half side of the walled city
    // the moat, then the red walls with bastions and gates
    const moatShape = new THREE.Shape([[-S - 2, -S - 2], [S + 2, -S - 2], [S + 2, S + 2], [-S - 2, S + 2]].map(([x, z]) => new THREE.Vector2(x, z)));
    moatShape.holes.push(new THREE.Path([[-S - 0.6, -S - 0.6], [-S - 0.6, S + 0.6], [S + 0.6, S + 0.6], [S + 0.6, -S - 0.6]].map(([x, z]) => new THREE.Vector2(x, z))));
    const moat = water(moatShape, 0.06);
    moat.material = M.moat;
    g.add(moat);
    for (const [x, z, w, d] of [[0, -S, 2 * S, 0.5], [0, S, 2 * S, 0.5], [-S, 0, 0.5, 2 * S], [S, 0, 0.5, 2 * S]]) g.add(box(w, 1, d, M.brick, x, 0, z));
    for (let i = -3; i <= 3; i++)
      for (const [x, z] of [[i * 2.2, -S], [i * 2.2, S], [-S, i * 2.2], [S, i * 2.2]]) {
        const p = pyatthat(2, 0.7, 0.6, M.roofDark);
        p.position.set(x, 1, z);
        g.add(p);
      }
    // the palace: platform, halls and the seven-tiered spire over the throne
    g.add(box(8, 0.4, 6, M.paving, 0, 0), box(6, 0.9, 1.6, M.roofRed, 0, 0.4, 0.8), box(4, 0.8, 1.2, M.roofRed, -1.6, 0.4, -1.4));
    const spire = pyatthat(7, 2.2, 1.3, M.roofRed);
    spire.position.set(0, 1.3, -0.2);
    g.add(spire);
    g.add(trees(scatter(50, 2.5, 7.2, 0, (x, z) => Math.abs(x) < 4.2 && Math.abs(z) < 3.4), 'broad', 0.8));
    g.add(blocks(town(50, 12, 18, 0.6, 1.6), M.building));
    // Mandalay Hill to the north-east with its stupa
    const hill = lathe([[5, 0], [4.2, 1.5], [2.8, 3.4], [1.2, 4.8], [0, 5.2]], M.leaf2);
    hill.position.set(4, 0, -S - 7);
    g.add(hill);
    const hs = stupa(1.6);
    hs.position.set(4, 5.1, -S - 7);
    g.add(hs);
    // river lanterns drifting on the moat at night
    const lanterns = [];
    for (let i = 0; i < 26; i++) {
      const l = mesh(new THREE.SphereGeometry(0.12, 6, 4), M.lamp);
      l.castShadow = false;
      lanterns.push(l);
      g.add(l);
    }
    return {
      group: g,
      update(t, dt, night) {
        lanterns.forEach((l, i) => {
          const u = (((i / lanterns.length) + t * 0.004) % 1) * 4;
          const side = Math.floor(u), f = u - side, a = -S - 1.3 + f * (2 * S + 2.6);
          const pos = [[a, -S - 1.3], [S + 1.3, a], [-a, S + 1.3], [-S - 1.3, -a]][side];
          l.position.set(pos[0], 0.14, pos[1]);
          l.visible = night > 0.4;
        });
      },
    };
  },

  naypyidaw() {
    const g = new THREE.Group();
    // the seated white Buddha on a lotus throne, under a pavilion roof
    g.add(cyl(3.4, 3.8, 0.6, M.stone), lathe([[3.1, 0], [3.2, 0.25], [2.6, 0.6], [2.4, 0.9], [0, 0.9]], M.marble).translateY(0.6));
    const fig = new THREE.Group();
    fig.add(mesh(new THREE.SphereGeometry(1, 24, 16).scale(2.1, 0.75, 1.5), M.marble, 0, 0.7, 0)); // folded legs
    fig.add(mesh(new THREE.CapsuleGeometry(0.95, 1.3, 6, 16).scale(1, 1, 0.8), M.marble, 0, 2.3, -0.2)); // body
    fig.add(mesh(new THREE.SphereGeometry(0.62, 20, 16), M.marble, 0, 3.75, -0.15)); // head
    fig.add(mesh(new THREE.ConeGeometry(0.28, 0.5, 14), M.marble, 0, 4.45, -0.15)); // ushnisha
    fig.add(mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 10), M.marble, 0.95, 1.55, 0.35).rotateZ(0.4));
    fig.add(mesh(new THREE.CapsuleGeometry(0.28, 1.0, 4, 10), M.marble, -0.95, 1.55, 0.35).rotateZ(-0.4));
    fig.position.y = 1.5;
    fig.scale.setScalar(1.35);
    g.add(fig);
    // 720 small white stupas in rows before the Buddha
    const n = 720, cols = 36;
    const im = new THREE.InstancedMesh(stupa(1, M.white, 10).geometry, M.white, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const side = c < cols / 2 ? -1 : 1;
      o.position.set(side * (3.6 + (c % (cols / 2)) * 0.42), 0, 4.2 + r * 0.55);
      o.scale.setScalar(0.42);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.castShadow = true;
    g.add(im);
    // lotus lake, wide avenue, the parliament with its gold tiered roofs
    const lake = water(new THREE.Shape(Array.from({ length: 24 }, (_, i) => new THREE.Vector2(Math.cos(i / 3.82) * 3.4 - 9, Math.sin(i / 3.82) * 2.4 - 2))));
    g.add(lake);
    g.add(box(1.6, 0.06, 30, M.paving, 9.5, 0, 2));
    for (let i = 0; i < 5; i++) {
      const p = pyatthat(3, 1.6, 1, M.goldDark);
      p.position.set(13.5, 0.8, -6 + i * 2.6);
      g.add(p, box(1.8, 0.8, 2, M.white, 13.5, 0, -6 + i * 2.6));
    }
    g.add(trees(scatter(60, 6, 14, 0, (x, z) => (x > 8 && x < 11) || (z > 3.5 && Math.abs(x) < 12)), 'broad', 0.8));
    const doves = [];
    for (let i = 0; i < 18; i++) {
      const d = mesh(new THREE.ConeGeometry(0.08, 0.3, 4).rotateZ(Math.PI / 2), M.white);
      d.castShadow = false;
      doves.push(d);
      g.add(d);
    }
    return {
      group: g,
      update(t) {
        doves.forEach((d, i) => {
          const a = t * 0.6 + i * 0.35;
          d.position.set(Math.cos(a) * (5 + (i % 3)), 6 + Math.sin(a * 2) * 0.6 + (i % 4) * 0.4, Math.sin(a) * (5 + (i % 3)));
          d.rotation.y = -a;
        });
      },
    };
  },

  taunggyi() {
    const g = new THREE.Group();
    // the white-and-gold temple on its ridge, pine woods, the town below
    g.add(lathe([[7, 0], [6, 1], [4.4, 2.2], [2.6, 3], [0, 3.2]], M.leaf2));
    const t1 = terraceStupa(6, M.white, M.gold);
    t1.position.y = 3.1;
    g.add(t1);
    ring(4, 2.2, (x, z) => {
      const s = stupa(1.2, M.gold);
      s.position.set(x, 3.1, z);
      g.add(s);
    });
    g.add(trees(scatter(80, 3, 10, 0).map(([x, , z]) => [x, Math.max(0, 3.1 - Math.hypot(x, z) * 0.45), z]), 'pine', 0.8));
    g.add(blocks(town(46, 9, 15, 0.6, 1.4), M.building));
    // fire balloons rising from the festival ground and drifting away
    const bal = [];
    for (let i = 0; i < 9; i++) {
      const b = balloon(R(0.7, 1.1));
      b.userData.ph = i / 9;
      bal.push(b);
      g.add(b);
    }
    return {
      group: g,
      update(t) {
        bal.forEach((b, i) => {
          const u = (b.userData.ph + t * 0.012) % 1;
          b.position.set(8 + u * 10 + Math.sin(i * 3.1) * 3, 1 + u * 22, 6 + Math.cos(i * 2.3) * 4 - u * 6);
          b.scale.setScalar(Math.min(1, u * 8) * (1 - Math.max(0, u - 0.9) * 10));
        });
      },
    };
  },

  bagan() {
    const g = new THREE.Group();
    // Ananda: a white cruciform temple with a gold spire
    g.add(box(4.8, 1.2, 4.8, M.white), box(3.6, 0.8, 3.6, M.white, 0, 1.2), box(2.4, 0.6, 2.4, M.white, 0, 2));
    for (const ry of [0, 1.571]) g.add(box(7, 0.9, 1.6, M.white, 0, 0, 0, ry));
    const sp = stupa(4.5, M.gold);
    sp.position.y = 2.5;
    g.add(sp);
    // the plain of brick temples (instanced, two kinds)
    const pts = scatter(140, 5, 22, 0, (x, z) => z < -12 && x > -6);
    const n = pts.length;
    const im = new THREE.InstancedMesh(stupa(1, M.brickOld, 12).geometry, M.brickOld, n);
    const sq = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), M.brick, n);
    const o = new THREE.Object3D();
    pts.forEach(([x, , z], i) => {
      const s = R(0.8, 2.6) * (Math.random() < 0.08 ? 1.8 : 1);
      o.position.set(x, s * 0.35, z);
      o.scale.setScalar(s);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      o.position.y = 0;
      o.scale.set(s * 0.62, s * 0.36, s * 0.62);
      o.updateMatrix();
      sq.setMatrixAt(i, o.matrix);
    });
    im.castShadow = sq.castShadow = true;
    g.add(im, sq);
    g.add(trees(scatter(80, 4, 22, 0), 'palm', 0.8));
    // the Ayeyarwady along the west
    // the Ayeyarwady itself runs past on the terrain
    const bal = [];
    for (let i = 0; i < 14; i++) {
      const b = balloon(R(0.9, 1.2));
      b.userData.ph = i / 14;
      bal.push(b);
      g.add(b);
    }
    return {
      group: g,
      update(t) {
        bal.forEach((b, i) => {
          const u = (b.userData.ph + t * 0.006) % 1;
          b.position.set(-12 + u * 26, 3 + Math.sin(u * 3.14) * 9 + (i % 3), -6 + (i % 5) * 3.4 + Math.sin(t * 0.2 + i) * 0.6);
        });
      },
    };
  },

  muse() {
    const g = new THREE.Group();
    // the border gate on the trade road, white elephant monument, warehouses and containers
    g.add(box(1.6, 0.05, 30, M.paving, 0, 0, 0, 0.5));
    const gate = new THREE.Group();
    gate.add(box(0.9, 3.4, 0.9, M.white, -2.4, 0), box(0.9, 3.4, 0.9, M.white, 2.4, 0), box(6, 1, 1.1, M.white, 0, 3.4));
    const gr = pyatthat(3, 1.6, 0.9, M.goldDark);
    gr.position.y = 4.4;
    gate.add(gr);
    gate.position.set(-3, 0, -6);
    gate.rotation.y = 0.5;
    g.add(gate);
    const el = new THREE.Group();
    el.add(mesh(new THREE.SphereGeometry(1, 20, 14).scale(1.7, 1.1, 1), M.white, 0, 2.1, 0));
    el.add(mesh(new THREE.SphereGeometry(0.75, 16, 12), M.white, 1.7, 2.7, 0));
    el.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.7, 8), M.white, 2.35, 1.8, 0).rotateZ(-0.25));
    for (const [x, z] of [[-1, -0.5], [-1, 0.5], [1, -0.5], [1, 0.5]]) el.add(cyl(0.32, 0.32, 1.4, M.white, x, 0, z, 10));
    for (const s of [-1, 1]) el.add(mesh(new THREE.CircleGeometry(0.7, 14), M.white, 1.5, 2.8, s * 0.72).rotateY(s > 0 ? 0 : Math.PI));
    el.add(cyl(1.8, 2, 0.7, M.goldDark));
    el.position.set(4, 0, 2);
    el.rotation.y = -0.6;
    g.add(el);
    for (let i = 0; i < 6; i++) g.add(box(3.4, 1.3, 1.8, M.roofTin, -10 + (i % 3) * 4, 0, 6 + Math.floor(i / 3) * 3));
    const cont = [M.red, M.blue, M.green, M.yellow, M.orange];
    for (let i = 0; i < 30; i++) g.add(box(1.2, 0.5, 0.5, cont[i % 5], 6 + (i % 5) * 1.3, Math.floor(i / 10) * 0.5, 7 + (Math.floor(i / 5) % 2) * 0.6));
    g.add(blocks(town(50, 9, 16, 0.6, 2.2, (x, z) => z > 4 && x < 12), M.building2));
    const trucks = [];
    for (let i = 0; i < 6; i++) {
      const tr = new THREE.Group();
      tr.add(box(0.9, 0.6, 0.5, i % 2 ? M.red : M.blue, -0.3, 0.1), box(0.4, 0.5, 0.5, M.white, 0.45, 0.1));
      trucks.push(tr);
      g.add(tr);
    }
    return {
      group: g,
      update(t) {
        trucks.forEach((tr, i) => {
          const dir = i % 2 ? 1 : -1, u = ((t * 0.04 * dir + i / 6) % 1 + 1) % 1;
          const d = (u - 0.5) * 28;
          tr.position.set(Math.sin(0.5) * d + (dir > 0 ? 0.35 : -0.35), 0, Math.cos(0.5) * d);
          tr.rotation.y = 0.5 + (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        });
      },
    };
  },

  lashio() {
    const g = new THREE.Group();
    g.add(lathe([[6, 0], [5, 1.2], [3.2, 2.2], [0, 2.5]], M.leaf2));
    const s = stupa(6.5, M.gold);
    s.position.y = 2.4;
    g.add(s);
    // the Shan monastery hall with tiered roofs
    g.add(box(4, 1, 2.4, M.woodLight, -4.2, 1.6), box(4.4, 0.25, 2.8, M.roofDark, -4.2, 2.6));
    const r = pyatthat(5, 1.8, 0.8, M.roofDark);
    r.position.set(-4.2, 2.8, 0);
    g.add(r);
    g.add(trees(scatter(110, 3, 13, 0).map(([x, , z]) => [x, Math.max(0, 2.4 - Math.hypot(x, z) * 0.4), z]), 'pine', 0.85));
    g.add(blocks(town(36, 9, 15, 0.6, 1.4, (x, z) => x < 0), M.building));
    // a waterfall on the hill to the east
    const fall = mesh(new THREE.PlaneGeometry(1.2, 4), new THREE.MeshBasicMaterial({ color: '#e8f4f8', transparent: true, opacity: 0.8 }), 9, 2, -2, -1.2);
    fall.castShadow = false;
    g.add(fall, box(1.6, 4.2, 1.4, M.stone, 9.5, 0, -2.4));
    return { group: g, update(t) { fall.material.opacity = 0.65 + Math.sin(t * 9) * 0.08; } };
  },

  tachileik() {
    const g = new THREE.Group();
    // the Golden Triangle roundabout and its three-legged gold monument
    g.add(cyl(3.2, 3.2, 0.12, M.grass), cyl(4.6, 4.6, 0.06, M.paving));
    const legs = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283;
      const leg = mesh(new THREE.CylinderGeometry(0.12, 0.3, 6.2, 8).translate(0, 3.1, 0), M.gold);
      leg.position.set(Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1);
      leg.rotation.set(Math.sin(a) * -0.17, 0, Math.cos(a) * 0.17);
      legs.add(leg);
    }
    const top = stupa(2.4, M.gold);
    top.position.y = 5.8;
    legs.add(top, sphere(0.55, M.gold, 0, 3.5, 0));
    g.add(legs);
    // shophouses, the hill pagoda, the Sai river and the Friendship Bridge
    g.add(blocks(town(70, 6, 16, 0.7, 2.6, (x, z) => z > 7), M.building));
    g.add(strip(22, 2.4, 0.05).translateZ(9.5));
    g.add(box(1.4, 0.35, 4, M.white, -3, 0.25, 9.5));
    for (const s of [-1, 1]) g.add(box(1.8, 1.6, 0.4, M.white, -3, 0.2, 9.5 + s * 2));
    const hp = terraceStupa(3.2, M.white, M.gold);
    hp.position.set(-6, 3.8, -10);
    g.add(lathe([[5, 0], [3.5, 2], [1.6, 3.6], [0, 3.9]], M.leaf2).translateX(-6).translateZ(-10), hp);
    const tuks = [];
    for (let i = 0; i < 8; i++) {
      const tk = box(0.5, 0.4, 0.3, i % 2 ? M.red : M.blue);
      tuks.push(tk);
      g.add(tk);
    }
    return {
      group: g,
      update(t) {
        tuks.forEach((k, i) => {
          const a = -t * 0.5 + i * 0.785;
          k.position.set(Math.cos(a) * 3.9, 0.06, Math.sin(a) * 3.9);
          k.rotation.y = -a;
        });
      },
    };
  },

  myawaddy() {
    const g = new THREE.Group();
    // the Moei river running north-south, the Friendship Bridge across it
    g.add(strip(4, 28, 0.05).translateX(3));
    g.add(box(8, 0.3, 1.3, M.white, 3, 0.7, 0));
    for (const x of [0.2, 3, 5.8]) g.add(box(0.5, 0.75, 0.9, M.stone, x, 0, 0));
    const arch = mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 24, Math.PI), M.white, 3, 0.9, 0);
    g.add(arch);
    for (const x of [-1, 7]) g.add(box(0.5, 2.6, 0.5, M.goldDark, x, 0, -0.9), box(0.5, 2.6, 0.5, M.goldDark, x, 0, 0.9));
    const lights = [];
    for (let i = 0; i < 10; i++) {
      const l = sphere(0.09, M.lamp, -1 + i * 0.9, 1.4, 0.75);
      l.castShadow = false;
      lights.push(l);
      g.add(l);
    }
    g.add(blocks(town(60, 5, 15, 0.6, 1.8, (x, z) => x > -1), M.building));
    g.add(trees(scatter(50, 6, 16, 0, (x, z) => x < 6 && x > 0), 'broad', 0.8));
    const boats = [];
    for (let i = 0; i < 4; i++) {
      const b = boat(1.3, M.woodLight, M.wood);
      b.rotation.y = Math.PI / 2;
      boats.push(b);
      g.add(b);
    }
    const cars = [];
    for (let i = 0; i < 6; i++) {
      const c = box(0.45, 0.25, 0.25, [M.red, M.white, M.blue][i % 3]);
      cars.push(c);
      g.add(c);
    }
    return {
      group: g,
      update(t, dt, night) {
        lights.forEach((l) => (l.visible = night > 0.3));
        boats.forEach((b, i) => b.position.set(3 + (i % 2 ? 0.8 : -0.8), 0.06, ((t * 0.3 + i * 10) % 40) - 20));
        cars.forEach((c, i) => c.position.set(((t * 0.8 + i * 1.6) % 9) - 1.5, 0.95, i % 2 ? 0.3 : -0.3));
      },
    };
  },

  mawlamyine() {
    const g = new THREE.Group();
    // St Matthew's: brick nave and clock tower with a working clock
    const ch = new THREE.Group();
    ch.add(box(2, 1.6, 4, M.brick, 0, 0, 0));
    const roof = mesh(new THREE.CylinderGeometry(0.01, 1.25, 1, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 2.2).translate(0, 2.1, 0), M.roofDark);
    ch.add(roof, box(1.3, 4.2, 1.3, M.brick, 0, 0, -2.4));
    ch.add(mesh(new THREE.ConeGeometry(0.95, 2, 4).rotateY(Math.PI / 4).translate(0, 5.2, -2.4), M.roofDark));
    const face = mesh(new THREE.CircleGeometry(0.45, 24), M.white, 0, 3.5, -1.74);
    face.rotation.y = 0;
    const hh = box(0.06, 0.28, 0.02, M.roofDark, 0, 3.5, -1.72), mm = box(0.04, 0.4, 0.02, M.roofDark, 0, 3.5, -1.71);
    hh.geometry = hh.geometry.clone();
    ch.add(face, hh, mm);
    ch.position.set(-2, 0, 5);
    ch.rotation.y = Math.PI;
    g.add(ch);
    // the pagoda ridge behind the town
    g.add(mesh(new THREE.CylinderGeometry(1.5, 3.4, 3, 12, 1).scale(5, 1, 1), M.leaf2, 0, 0, -8));
    for (let i = 0; i < 5; i++) {
      const s = stupa(i === 2 ? 3.2 : 1.8, M.gold);
      s.position.set(-8 + i * 4, 3, -8);
      g.add(s);
    }
    g.add(blocks(town(60, 4, 14, 0.6, 1.8, (x, z) => x > 6 || z < -5), M.building));
    // the Thanlwin estuary on the west with boats
    g.add(strip(6, 19, 0.05).translateX(10));
    const boats = [];
    for (let i = 0; i < 5; i++) {
      const b = boat(i ? 1.6 : 2.6, i ? M.hull : M.hullDark);
      b.rotation.y = Math.PI / 2;
      boats.push(b);
      g.add(b);
    }
    return {
      group: g,
      update(t) {
        const d = new Date();
        const hrs = (d.getHours() % 12) + d.getMinutes() / 60, mins = d.getMinutes() + d.getSeconds() / 60;
        hh.rotation.z = -(hrs / 12) * 6.283;
        mm.rotation.z = -(mins / 60) * 6.283;
        boats.forEach((b, i) => b.position.set(9 + (i % 3) * 1.2, 0.06, ((t * (0.3 + i * 0.05) + i * 8) % 40) - 20));
      },
    };
  },

  myeik() {
    const g = new THREE.Group();
    // islands of the archipelago with beaches, the harbour town on the mainland edge
    const isl = (x, z, r, h) => {
      g.add(lathe([[r * 1.12, -0.6], [r * 1.08, 0.05], [r, 0.12], [r * 0.7, h * 0.6], [0, h]], M.leaf).translateX(x).translateZ(z));
      g.add(cyl(r * 1.15, r * 1.25, 0.14, M.sand, x, -0.06, z));
    };
    [[-6, -4, 2.2, 2.2], [-11, 3, 3, 3], [-4, 7, 1.6, 1.5], [-14, -7, 1.8, 1.8], [-8, 11, 2.4, 2.4], [-17, 2, 1.3, 1.2]].forEach((a) => isl(...a));
    g.add(blocks(town(50, 3, 9, 0.5, 1.4, (x, z) => x < 2), M.building));
    // stilt houses over the water and the pearl farm rafts
    for (let i = 0; i < 10; i++) {
      const x = 1 - (i % 5) * 1.3, z = 9 + Math.floor(i / 5) * 1.5;
      g.add(box(0.9, 0.6, 0.8, M.woodLight, x, 0.5, z), box(1.1, 0.15, 1, M.roofTin, x, 1.1, z));
      for (const [dx, dz] of [[-0.35, -0.3], [0.35, 0.3]]) g.add(box(0.06, 0.5, 0.06, M.wood, x + dx, 0, z + dz));
    }
    for (let i = 0; i < 24; i++) g.add(box(0.9, 0.08, 0.9, M.woodLight, -2 - (i % 6) * 1.1, 0.04, -10 - Math.floor(i / 6) * 1.1));
    const boats = [];
    for (let i = 0; i < 7; i++) {
      const b = boat(1.5, i % 2 ? M.blue : M.hull, M.wood);
      boats.push(b);
      g.add(b);
    }
    // dolphins leaping, and under the sea a reef with turtles
    const dol = [];
    for (let i = 0; i < 4; i++) {
      const d = mesh(new THREE.CapsuleGeometry(0.16, 0.7, 4, 8).rotateZ(Math.PI / 2), M.dolphin);
      d.add(mesh(new THREE.ConeGeometry(0.12, 0.25, 4), M.dolphin, 0, 0.18, 0));
      dol.push(d);
      g.add(d);
    }
    const reef = new THREE.Group();
    const cor = [M.coral, M.coral2, M.coral3];
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.283, r = R(1, 9);
      const c = mesh(i % 2 ? new THREE.IcosahedronGeometry(R(0.25, 0.55), 0) : new THREE.ConeGeometry(R(0.1, 0.25), R(0.5, 1.4), 5), cor[i % 3], Math.cos(a) * r, 0, Math.sin(a) * r);
      reef.add(c);
    }
    const turtles = [];
    for (let i = 0; i < 5; i++) {
      const tt = new THREE.Group();
      tt.add(mesh(new THREE.SphereGeometry(0.4, 14, 8).scale(1, 0.35, 1.3), M.turtle), sphere(0.13, M.turtle, 0, 0, 0.6));
      for (const [x, z] of [[0.4, 0.3], [-0.4, 0.3], [0.3, -0.4], [-0.3, -0.4]]) tt.add(mesh(new THREE.BoxGeometry(0.4, 0.04, 0.15), M.turtle, x, 0, z));
      turtles.push(tt);
      reef.add(tt);
    }
    const fish = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.2, 4).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd24a' }), 80);
    reef.add(fish);
    reef.position.set(-9, -1.2, -1);
    reef.name = 'reef';
    g.add(reef);
    const o = new THREE.Object3D();
    return {
      group: g, reef,
      update(t) {
        boats.forEach((b, i) => {
          const a = t * 0.05 + i * 0.9;
          b.position.set(-8 + Math.cos(a) * (6 + i % 3 * 2), 0.04, Math.sin(a) * (6 + (i % 3) * 2));
          b.rotation.y = -a - Math.PI / 2;
        });
        dol.forEach((d, i) => {
          const u = (t * 0.35 + i * 0.27) % 1.6;
          const x = -12 + i * 1.2 + u * 3, y = u < 1 ? Math.sin(u * Math.PI) * 1.3 - 0.2 : -0.6;
          d.position.set(x, y, -12 + i * 0.6);
          d.rotation.z = u < 1 ? Math.cos(u * Math.PI) * 0.9 : 0;
        });
        turtles.forEach((tt, i) => {
          const a = t * 0.08 + i * 1.3;
          tt.position.set(Math.cos(a) * (4 + i), 0.5 + Math.sin(t + i) * 0.2, Math.sin(a) * (4 + i));
          tt.rotation.y = -a;
        });
        for (let i = 0; i < 80; i++) {
          const a = t * 0.4 + (i % 8) * 0.8 + Math.floor(i / 8) * 0.07;
          o.position.set(Math.cos(a) * (3 + (i % 8) * 0.4), 0.6 + (i % 5) * 0.15, Math.sin(a) * (3 + (i % 8) * 0.4));
          o.rotation.y = -a + Math.PI;
          o.updateMatrix();
          fish.setMatrixAt(i, o.matrix);
        }
        fish.instanceMatrix.needsUpdate = true;
      },
    };
  },

  rih() {
    const g = new THREE.Group();
    // the lake itself is drawn by cities.js from its OpenStreetMap outline; here: the shore
    for (let i = 0; i < 6; i++) {
      const a = 0.3 + i * 0.55, r = 6;
      g.add(box(0.8, 0.6, 0.7, M.woodLight, Math.cos(a) * r, 0, Math.sin(a) * r + 1), box(1, 0.4, 0.9, M.roofRed, Math.cos(a) * r, 0.6, Math.sin(a) * r + 1));
    }
    g.add(box(1.6, 0.12, 0.8, M.wood, -2.6, 1.1, -2.2), box(0.1, 1.1, 0.1, M.wood, -3.2, 0, -2.4), box(0.1, 1.1, 0.1, M.wood, -2, 0, -2.4));
    g.add(trees(scatter(110, 7.5, 13, 0), 'pine', 0.8));
    // heart lanterns floating over the water at night
    const hs = new THREE.Shape();
    hs.moveTo(0, -0.3);
    hs.bezierCurveTo(-0.5, 0.05, -0.3, 0.45, 0, 0.22);
    hs.bezierCurveTo(0.3, 0.45, 0.5, 0.05, 0, -0.3);
    const hg = new THREE.ShapeGeometry(hs, 8);
    const hearts = [];
    for (let i = 0; i < 14; i++) {
      const h = new THREE.Mesh(hg, M.heart);
      hearts.push(h);
      g.add(h);
    }
    return {
      group: g,
      update(t, dt, night) {
        hearts.forEach((h, i) => {
          const a = t * 0.05 + i * 0.45;
          h.position.set(Math.cos(a) * (1.5 + (i % 3) * 0.8), 0.5 + ((t * 0.08 + i * 0.13) % 1) * 3 * night, Math.sin(a) * (1.5 + (i % 3) * 0.8) - 0.6);
          h.lookAt(h.position.x, h.position.y, h.position.z + 1);
          h.visible = night > 0.25;
        });
      },
    };
  },

  myitkyina() {
    const g = new THREE.Group();
    // the Manau ground: painted posts, and dancers circling in long lines
    g.add(cyl(4.2, 4.2, 0.08, M.paving));
    for (let i = 0; i < 6; i++) {
      const p = box(0.35, 4.4 + (i % 2) * 0.6, 0.12, M.manau, -1.2 + i * 0.48, 0, -1.2);
      g.add(p);
    }
    g.add(box(3.2, 0.25, 0.25, M.manau, 0, 4.4, -1.2), box(3.2, 0.25, 0.25, M.manau, 0, 3.6, -1.2));
    const dancers = crowd(60, '#b8262e');
    g.add(dancers);
    // the town, the jade market stalls and the railway station
    g.add(blocks(town(60, 6, 15, 0.6, 1.6, (x, z) => x > 8), M.building));
    for (let i = 0; i < 12; i++) g.add(box(1, 0.5, 0.8, M.jade, -9 + (i % 4) * 1.2, 0, 6 + Math.floor(i / 4) * 1.1));
    g.add(box(5, 0.9, 1.4, M.brick, -9, 0, -7), box(5.4, 0.3, 1.8, M.roofRed, -9, 0.9, -7));
    // the Ayeyarwady along the east side of town
    g.add(strip(3.4, 20, 0.05, -0.15).translateX(11));
    g.add(trees(scatter(50, 8, 15, 0, (x, z) => x > 9), 'broad', 0.8));
    return {
      group: g,
      update(t) {
        for (let i = 0; i < 60; i++) {
          const line = i % 3, k = Math.floor(i / 3);
          const a = t * 0.16 + k * 0.32 + line * 0.1;
          const r = 2.2 + line * 0.55 + Math.sin(a * 3) * 0.25;
          dancers.userData.set(i, Math.cos(a) * r, 0.08 + Math.abs(Math.sin(t * 4 + i)) * 0.05, Math.sin(a) * r + 0.6, 1.1);
        }
        dancers.userData.done();
      },
    };
  },

  // the confluence of the Mali and N'Mai: a small marker monument where the rivers meet
  myitsone() {
    const g = new THREE.Group();
    g.add(cyl(1.4, 1.6, 0.4, M.stone), terraceStupa(2.4, M.white, M.gold).translateY(0.4));
    return { group: g };
  },
};
