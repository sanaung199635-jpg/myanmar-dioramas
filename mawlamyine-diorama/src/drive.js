// The player's tuk-tuk: W/S or arrows to drive, A/D to steer, Space to brake, F for the
// lamps, C to change camera, Esc to get out. On a phone: a steering wheel to drag and two
// pedals. It bumps into buildings, trees, people, other vehicles and stops at the river bank
// (the bridge is the only way across). Autopilot tours follow fixed routes round the town.
import * as THREE from 'three';
import { G, Builder, std, clamp } from './core.js';
import { occAt, inBlock, KERB, terrainY, HALF, RIVER, riverZ, BRIDGE, THAI_Z, CHANNEL, MARKET } from './layout.js';
import { onBridge, bridgeY } from './bridge.js';
import { vehicleBody, TYPES, buildRoute, sampleRoute, ROUTES } from './traffic.js';

export const TOURS = {
  city: { route: ROUTES.cross, loop: false, hour: null, name: ['城市环游', 'City loop', 'မြို့ပတ်ခရီး'] },
  market: { route: [[-250, -10], [-250, 128], [-125, 128], [0, 128], [0, -10]], loop: false, hour: 19, name: ['夜市之旅', 'Night market', 'ညဈေးခရီး'] },
  sunset: { route: [[125, -100], [0, -100], { hill: true }], loop: false, hour: 17.4, name: ['山顶日落', 'Hilltop sunset', 'တောင်ထိပ် နေဝင်ချိန်'] },
  bridge: { route: [[0, 128], [-125, 128], [BRIDGE.x, 128], [BRIDGE.x, THAI_Z], [-250, THAI_Z], [-250.5, THAI_Z + 0.2], [BRIDGE.x, THAI_Z], [BRIDGE.x, 128], [-125, 128], [0, 128]], loop: false, hour: null, name: ['跨江过桥', 'Over the bridge', 'တံတားဖြတ်ခရီး'] },
  // the film's act IV: starts close to the bridge so it is on the deck within the act
  cross: { route: [[-166, 128], [BRIDGE.x, 128], [BRIDGE.x, THAI_Z], [-120, THAI_Z]], loop: false, hour: null, name: ['过江', 'Crossing', 'မြစ်ကူး'] },
  night: { route: ROUTES.ring, loop: false, hour: 21, name: ['夜游全城', 'Night cruise', 'ညမြို့ပတ်'] },
};

export function buildDrive(scene, { traffic, people, water }) {
  const B = new Builder();
  vehicleBody(B, 'tuk');
  const mat = std({ roughness: 0.35, metalness: 0.25 }, { glow: true, paint: true });
  const g = new THREE.Group();
  g.name = 'player';
  const body = B.build({ v: mat }, g).v;
  // paint the shell a festive cream and red (no instance colour: bake it)
  const col = body.geometry.attributes.color, pa = body.geometry.attributes.aPaint;
  const c1 = new THREE.Color('#d8312a').convertSRGBToLinear();
  for (let i = 0; i < col.count; i++) if (pa.getX(i) > 0.5) col.setXYZ(i, c1.r, c1.g, c1.b);
  // wheels
  const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.7 });
  const wheels = TYPES.tuk.wheels.map(([x, y, z, r, w]) => {
    const m = new THREE.Mesh(wheelGeo, wheelMat);
    m.position.set(x, y, z);
    m.scale.set(w, r, r);
    m.castShadow = true;
    g.add(m);
    return m;
  });
  // headlamp beam (a soft cone) shown when the lamps are on
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 5.8), new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 0.7;
  beam.visible = false;
  g.add(beam);
  body.castShadow = true;
  g.visible = false;
  scene.add(g);

  const st = { on: false, pos: new THREE.Vector3(0, 0, 110), yaw: Math.PI, v: 0, steer: 0, lamps: false, cam: 0, auto: null, bump: 0 };
  const keys = {};
  const touch = { steer: 0, gas: 0, brake: 0 };
  let driverId = -1;
  if (people) driverId = people.addRider(() => (st.on ? { pos: st.driverPos, yaw: st.yaw, seat: TYPES.tuk.seat * 0.95 } : null));
  st.driverPos = new THREE.Vector3();
  traffic?.setPlayer(null);

  const onKey = (e, down) => {
    if (!st.on) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      keys[k] = down;
      e.preventDefault();
      if (down && st.auto) st.auto = null; // taking the wheel ends the tour
    }
    if (!down) return;
    if (k === 'f') toggleLamps();
    if (k === 'c') st.cam = (st.cam + 1) % 4;
    if (k === 'escape') api.exit();
  };
  addEventListener('keydown', (e) => onKey(e, true));
  addEventListener('keyup', (e) => onKey(e, false));

  function toggleLamps() {
    st.lamps = !st.lamps;
    beam.visible = st.lamps;
    return st.lamps;
  }
  /** is the point blocked for the tuk-tuk? */
  function blocked(x, z) {
    if (Math.abs(x) > HALF - 3 || Math.abs(z) > HALF - 3) return 'edge';
    if (onBridge(x, z, 0.8)) return null;
    const o = occAt(x, z);
    if (o === 1 || o === 3) return 'wall';
    if (water && water.waterAt(x, z) > -Infinity) return 'water';
    if (Math.abs(z - riverZ(x)) < RIVER.bank - 6) return 'water';
    if (Math.abs(x - CHANNEL.x) < CHANNEL.bank - 4 && z > riverZ(x)) return 'water';
    // steep slopes
    const h0 = terrainY(x, z), h1 = terrainY(x + 1, z), h2 = terrainY(x, z + 1);
    if (Math.hypot(h1 - h0, h2 - h0) > 0.6) return 'slope';
    return null;
  }
  const promenade = (x, z) => z > 135.4 && z < 152 && x > MARKET.x0 - 5 && x < MARKET.x1 + 5;
  const yAt = (x, z) => (onBridge(x, z) ? bridgeY(z) : inBlock(x, z, -0.3) || promenade(x, z) ? KERB : Math.max(0, terrainY(x, z)));
  const tmp = new THREE.Vector3();
  let route = null, dRoute = 0;
  function update(dt) {
    if (!st.on) return;
    dt = Math.min(dt, 0.05);
    let throttle = 0, steer = 0, brake = 0;
    if (st.auto) {
      // follow the tour route; slow for anything in front
      const want = 6.5 * (st.auto.slow ? 0.6 : 1);
      const ahead = traffic ? traffic.query(st.pos.x + Math.sin(st.yaw) * 5, st.pos.z + Math.cos(st.yaw) * 5, 3) : [];
      const near = people ? people.query(st.pos.x + Math.sin(st.yaw) * 3, st.pos.z + Math.cos(st.yaw) * 3, 1.6).filter((a) => !a.ride) : [];
      const target = ahead.length || near.length ? 0 : want;
      st.v += clamp(target - st.v, -6 * dt, 2.5 * dt);
      dRoute += st.v * dt;
      if (dRoute >= route.len - 1) {
        st.v = 0;
        st.auto.done?.();
        st.auto = null;
      } else {
        const y = sampleRoute(route, dRoute, tmp);
        st.pos.copy(tmp);
        st.yaw = y;
      }
    } else {
      throttle = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + touch.gas - touch.brake * (st.v < 0.3 ? 1 : 0);
      steer = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0) + touch.steer;
      brake = keys[' '] || touch.brake > 0.5 ? 1 : 0;
      const max = throttle >= 0 ? 11 : -4;
      if (brake) st.v -= Math.sign(st.v) * Math.min(Math.abs(st.v), 14 * dt);
      else if (throttle) st.v += clamp(throttle * 5.5 * dt, -8 * dt, 8 * dt), (st.v = clamp(st.v, -4, max));
      else st.v -= Math.sign(st.v) * Math.min(Math.abs(st.v), 2.2 * dt);
      st.steer += (clamp(steer, -1, 1) - st.steer) * Math.min(1, dt * 5);
      // a bicycle model with a 2.0 wheelbase; steering gets lighter with speed
      const turn = (st.v / 2.0) * Math.tan(st.steer * 0.55 * (1 - Math.min(0.5, Math.abs(st.v) / 22)));
      const ny = st.yaw + turn * dt;
      const nx = st.pos.x + Math.sin(ny) * st.v * dt, nz = st.pos.z + Math.cos(ny) * st.v * dt;
      // test the front corners (or the back when reversing)
      const dir = st.v >= 0 ? 1 : -1;
      const fx = nx + Math.sin(ny) * 1.5 * dir, fz = nz + Math.cos(ny) * 1.5 * dir;
      const sx = Math.cos(ny) * 0.7, sz = -Math.sin(ny) * 0.7;
      let hit = blocked(fx, fz) || blocked(fx + sx, fz + sz) || blocked(fx - sx, fz - sz);
      if (!hit && traffic && traffic.query(fx, fz, 1.1).length) hit = 'car';
      if (!hit && people && people.query(fx, fz, 0.9).some((a) => !a.ride && Math.abs(a.pos.y - st.pos.y) < 1.5)) hit = 'person';
      if (hit) {
        if (Math.abs(st.v) > 3) st.bump = 0.35;
        st.v = hit === 'person' ? 0 : -st.v * 0.25;
        api.onBump?.(hit);
      } else {
        st.yaw = ny;
        st.pos.x = nx;
        st.pos.z = nz;
      }
      const y = yAt(st.pos.x, st.pos.z);
      st.pos.y += (y - st.pos.y) * Math.min(1, dt * 12);
    }
    st.bump = Math.max(0, st.bump - dt);
    g.position.copy(st.pos);
    const ahead = yAt(st.pos.x + Math.sin(st.yaw) * 1.2, st.pos.z + Math.cos(st.yaw) * 1.2);
    g.rotation.set(-Math.atan2(ahead - st.pos.y, 1.2) + Math.sin(st.bump * 40) * st.bump * 0.1, st.yaw, -st.steer * Math.min(1, Math.abs(st.v) / 8) * 0.06, 'YXZ');
    for (const w of wheels) w.rotation.x += (st.v * dt) / 0.28;
    wheels[0].rotation.y = st.steer * 0.5;
    st.driverPos.set(0, 0, 0.55).applyEuler(g.rotation).add(st.pos);
  }
  const api = {
    group: g,
    state: st,
    touch,
    tours: TOURS,
    get active() {
      return st.on;
    },
    enter(at) {
      st.on = true;
      g.visible = true;
      if (at) {
        st.pos.copy(at.pos);
        st.yaw = at.yaw;
      }
      st.v = 0;
      traffic?.setPlayer({ pos: st.pos });
    },
    exit() {
      st.on = false;
      st.auto = null;
      g.visible = false;
      traffic?.setPlayer(null);
      api.onExit?.();
    },
    tour(name, done) {
      const T = TOURS[name];
      route = buildRoute(T.route, { loop: false, lane: name === 'sunset' ? 2.0 : 3.0 });
      dRoute = 0;
      const y = sampleRoute(route, 0, tmp);
      api.enter({ pos: new THREE.Vector3(tmp.x, yAt(tmp.x, tmp.z), tmp.z), yaw: y });
      st.auto = { name, done };
      return T;
    },
    toggleLamps,
    lights() {
      if (!st.on || !st.lamps) return [];
      return [{ x: st.pos.x + Math.sin(st.yaw) * 6, z: st.pos.z + Math.cos(st.yaw) * 6, r: 6, c: '#fff2d0', i: 1.4, k: 'head' }];
    },
    update,
    /** camera placement for the current mode: returns { pos, look, fov } */
    camera(out, look) {
      const f = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
      if (st.cam === 0) out.copy(st.pos).addScaledVector(f, -7.5).add(new THREE.Vector3(0, 3.6, 0)), look.copy(st.pos).addScaledVector(f, 4).add(new THREE.Vector3(0, 1.2, 0));
      else if (st.cam === 1) out.copy(st.driverPos).add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(f, 0.15), look.copy(out).addScaledVector(f, 10).add(new THREE.Vector3(0, -0.6, 0));
      else if (st.cam === 2) out.copy(st.pos).add(new THREE.Vector3(0, 26, 0)).addScaledVector(f, -14), look.copy(st.pos).addScaledVector(f, 3);
      else {
        const a = G.uTime.value * 0.25;
        out.copy(st.pos).add(new THREE.Vector3(Math.sin(a) * 9, 4, Math.cos(a) * 9));
        look.copy(st.pos).add(new THREE.Vector3(0, 1, 0));
      }
      return st.cam === 1 ? 70 : 55;
    },
  };
  return api;
}
