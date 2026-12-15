// One perspective camera for everything. A pose is { target, az, el, h, fov }: h is the
// world height visible at the target, so a long lens (14 degrees) gives the isometric
// miniature look and the same numbers blend smoothly into a walking view.
import * as THREE from 'three';
import { groundY, terrainY, isSolid, SEA, LO, HI, MID } from './terrain.js';
import { G } from './voxel.js';

const V = THREE.Vector3;
const deg = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
export const ISO = Math.atan(1 / Math.SQRT2); // 35.264 degrees
export const LENS = 14;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const distOf = (p) => p.h / (2 * Math.tan((p.fov * deg) / 2));
/** the lens widens a little close up */
const lensFor = (h) => LENS + (1 - clamp((Math.log(h) - Math.log(24)) / (Math.log(120) - Math.log(24)), 0, 1)) * 16;
/** does the ground stand at this point? */
function masonry(x, y, z) {
  if (x < LO || x > HI || z < LO || z > HI) return false;
  return y < groundY(x, z) + 0.6;
}
const clone = (p) => ({ ...p, target: p.target.clone() });

/** pose from an eye point and a point it looks at */
export function poseFrom(eye, look, fov) {
  const o = eye.clone().sub(look), d = o.length();
  return { target: look.clone(), az: Math.atan2(o.x, o.z), el: Math.asin(clamp(o.y / d, -1, 1)), h: 2 * d * Math.tan((fov * deg) / 2), fov };
}

export class Rig {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;
    this.home = { target: new V(MID, 0, MID), az: 45 * deg, el: ISO, h: 420, fov: LENS };
    this.cur = clone(this.home);
    this.goalH = this.home.h;
    this.vAz = this.vEl = 0;
    this.mode = 'orbit';
    this.auto = false;
    this.fly = null;
    this.subject = null; // fn() -> { pos, yaw } for the follow modes
    this.eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }; // walk and lookout modes
    this.keys = new Set();
    this.blocked = () => false; // closed doors, set from outside
    this.onClick = this.onHover = this.onDouble = this.onGrab = () => {};
    this.bind();
  }
  get dist() {
    return distOf(this.cur);
  }
  get busy() {
    return !!this.fly;
  }
  apply() {
    const p = this.cur, c = this.camera;
    let d = distOf(p);
    if (this.mode === 'follow') {
      // slide the camera in front of walls that would come between it and its subject
      const t = p.target, ux = Math.sin(p.az) * Math.cos(p.el), uy = Math.sin(p.el), uz = Math.cos(p.az) * Math.cos(p.el);
      let free = d, inside = true;
      for (let s = 1; s < d; s += 1) {
        const hit = masonry(t.x + ux * s, t.y + uy * s, t.z + uz * s);
        if (!hit) inside = false;
        else if (!inside) {
          free = Math.max(7, s - 1.5);
          break;
        }
      }
      const want = free / d;
      this.pull += (want - this.pull) * (want < this.pull ? 0.14 : 0.03);
      d *= this.pull;
    } else this.pull = 1;
    c.position.set(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el)).multiplyScalar(d).add(p.target);
    c.up.set(0, 1, 0);
    c.lookAt(p.target);
    c.fov = p.fov;
    c.near = Math.max(0.35, d - 420);
    c.far = d + 640;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  /** to: pose, or a function returning a moving pose */
  flyTo(to, dur = 1.8) {
    this.fly = { t: 0, dur, from: clone(this.cur), to: typeof to === 'function' ? to : () => to };
    this.vAz = this.vEl = 0;
  }
  orbit(to, dur) {
    this.mode = 'orbit';
    this.subject = null;
    const p = { ...clone(this.cur), ...to };
    this.lens = to.fov || null; // a wide lens for rooms and courts inside the walls
    p.fov = this.lens || lensFor(p.h);
    this.goalH = p.h;
    this.flyTo(p, dur);
  }
  /** third-person: the target sticks to a moving thing */
  follow(subject, { h, el, az, fov = 26, chase = false }, dur = 2.2) {
    this.mode = 'follow';
    this.subject = subject;
    this.chase = chase;
    this.offAz = az ?? 0;
    this.goalH = h;
    this.fol = { el, fov };
    this.hold = { az: chase ? 0 : az === undefined ? this.cur.az : az, el };
    this.flyTo(() => this.followPose(), dur);
  }
  followPose() {
    const s = this.subject();
    if (this.chase) {
      const want = s.yaw + Math.PI;
      this.cy = this.cy === undefined || this.fly?.t === 0 ? want : this.cy + wrap(want - this.cy) * 0.03;
    }
    return { target: s.pos, az: this.chase ? this.cy + this.offAz + this.hold.az : this.hold.az, el: this.hold.el, h: this.goalH, fov: this.fol.fov };
  }
  /** first-person: walk through the forest, or stand on the summit */
  first(mode, eye, subject = null, dur = 3) {
    this.mode = mode;
    this.subject = subject;
    Object.assign(this.eye, { pitch: 0, yaw: 0, vy: 0, bob: 0 }, eye);
    this.flyTo(() => this.eyePose(), dur);
  }
  eyePose() {
    const e = this.eye, D = 4, fov = this.camera.aspect < 1 ? 74 : 60;
    const dir = new V(Math.sin(e.yaw) * Math.cos(e.pitch), Math.sin(e.pitch), Math.cos(e.yaw) * Math.cos(e.pitch));
    return { target: new V(e.x, e.y, e.z).addScaledVector(dir, D), az: wrap(e.yaw + Math.PI), el: -e.pitch, h: 2 * D * Math.tan((fov * deg) / 2), fov };
  }
  /** film: t in seconds -> pose (or null when finished) */
  film(fn, done) {
    this.mode = 'film';
    this.reel = { t: 0, fn, done };
    this.flyTo(() => fn(0), 2.6);
  }

  step(dt) {
    const m = this.mode;
    if (m === 'walk') this.walk(dt);
    if (m === 'dive') this.swim(dt);
    let pose = null;
    if (m === 'follow') pose = this.followPose();
    else if (m === 'walk' || m === 'lookout' || m === 'dive') pose = this.eyePose();
    else if (m === 'film') {
      if (!this.fly) this.reel.t += dt;
      pose = this.reel.fn(this.reel.t);
      if (!pose) {
        const d = this.reel.done;
        this.mode = 'orbit';
        this.goalH = this.cur.h;
        d?.();
        pose = null;
      }
    }
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      const a = f.from, b = pose || f.to();
      const c = this.cur;
      // distance and height blend geometrically, so long zooms feel even
      c.target.lerpVectors(a.target, b.target, k);
      c.az = a.az + wrap(b.az - a.az) * k;
      c.el = a.el + (b.el - a.el) * k;
      c.fov = a.fov * Math.pow(b.fov / a.fov, k);
      c.h = a.h * Math.pow(b.h / a.h, k);
      if (f.t >= 1) this.fly = null;
    } else if (pose) {
      const c = this.cur;
      c.target.copy(pose.target);
      c.az = pose.az;
      c.el = pose.el;
      c.fov = pose.fov;
      c.h = m === 'follow' ? c.h + (pose.h - c.h) * Math.min(1, dt * 7) : pose.h;
    } else {
      const c = this.cur;
      if (this.auto && !this.drag) c.az += dt * 0.075;
      c.az += this.vAz * dt;
      c.el += this.vEl * dt;
      const damp = Math.exp(-dt * (this.drag ? 30 : 6));
      this.vAz *= damp;
      this.vEl *= damp;
      const h0 = c.h;
      c.h += (this.goalH - c.h) * Math.min(1, dt * 9);
      if (this.zoomAt && Math.abs(h0 - c.h) > 1e-4) this.pan(this.zoomAt.x * this.camera.aspect * (h0 - c.h) * 0.5, this.zoomAt.y * (h0 - c.h) * 0.5);
      if (c.h > 75) this.lens = null;
      c.fov += ((this.lens || lensFor(c.h)) - c.fov) * Math.min(1, dt * 4);
      const t = c.target;
      t.set(clamp(t.x, LO, HI), clamp(t.y, -150, 110), clamp(t.z, LO, HI));
      c.el = clamp(c.el, 3 * deg, 88 * deg);
      c.az = wrap(c.az);
    }
    if (m !== 'walk' && m !== 'lookout' && m !== 'dive' && !this.fly) {
      // never dive below the ground
      const c = this.cur, d = distOf(c);
      const x = c.target.x + Math.sin(c.az) * Math.cos(c.el) * d, z = c.target.z + Math.cos(c.az) * Math.cos(c.el) * d;
      if (x > LO && x < HI && z > LO && z < HI) {
        const low = groundY(x, z) + 1.6, y = c.target.y + Math.sin(c.el) * d;
        if (y < low) c.el = Math.asin(clamp((low - c.target.y) / d, -1, 1));
      }
    }
    this.apply();
  }
  walk(dt) {
    const e = this.eye, K = this.keys;
    const f = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
    const r = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
    const sp = (K.has('shift') ? 15 : 7) * dt, n = Math.hypot(f, r) || 1;
    const dx = ((Math.sin(e.yaw) * f - Math.cos(e.yaw) * r) / n) * sp, dz = ((Math.cos(e.yaw) * f + Math.sin(e.yaw) * r) / n) * sp;
    const hit = (x, z) => [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([a, b]) => isSolid(x + a, z + b) || groundY(x + a, z + b) - groundY(e.x, e.z) > 2.6 || groundY(x, z) < G.uSea.value + 0.15 || this.blocked(x + a, z + b));
    if ((f || r) && !hit(e.x + dx, e.z)) e.x += dx;
    if ((f || r) && !hit(e.x, e.z + dz)) e.z += dz;
    if (f || r) e.bob += sp;
    const y = groundY(e.x, e.z) + 3.3 + Math.sin(e.bob * 1.7) * 0.07;
    e.y = e.y ? e.y + (y - e.y) * Math.min(1, dt * 8) : y;
  }
  /** swimming: forward along the gaze, up and down with space and shift; a stick and two buttons on phones */
  swim(dt) {
    const e = this.eye, K = this.keys, j = this.stick || { x: 0, y: 0 };
    const f = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0) - j.y;
    const r = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0) + j.x;
    const u = (K.has(' ') || this.rise ? 1 : 0) - (K.has('shift') || this.sink ? 1 : 0);
    const sp = 9 * dt, cp = Math.cos(e.pitch);
    e.vx = (e.vx || 0) * Math.exp(-dt * 3) + (Math.sin(e.yaw) * cp * f - Math.cos(e.yaw) * r) * sp * 3 * dt * 2;
    e.vz = (e.vz || 0) * Math.exp(-dt * 3) + (Math.cos(e.yaw) * cp * f + Math.sin(e.yaw) * r) * sp * 3 * dt * 2;
    e.vy = (e.vy || 0) * Math.exp(-dt * 3) + (Math.sin(e.pitch) * f + u) * sp * 3 * dt * 2;
    const x = clamp(e.x + e.vx * 20 * dt * 3, LO + 1.5, HI - 1.5), z = clamp(e.z + e.vz * 20 * dt * 3, LO + 1.5, HI - 1.5);
    const floor = (X, Z) => terrainY(X, Z) + 1.4;
    if (e.y > floor(x, z) - 0.5 && !isSolid(x, z)) (e.x = x), (e.z = z);
    e.y = clamp(e.y + e.vy * 20 * dt * 3, floor(e.x, e.z), G.uSea.value - 0.9);
    e.bob += dt;
  }
  pan(right, up) {
    const m = this.camera.matrixWorld;
    this.cur.target.addScaledVector(new V().setFromMatrixColumn(m, 0), right).addScaledVector(new V().setFromMatrixColumn(m, 1), up);
  }
  zoom(f) {
    if (this.mode === 'film' || this.mode === 'walk' || this.mode === 'lookout' || this.mode === 'dive') return;
    this.goalH = clamp(this.goalH * f, 9, this.home.h * 1.7);
  }

  // ---------------------------------------------------------------- input
  bind() {
    const cv = this.canvas, ptr = new Map();
    let moved = 0, pinch = 0, mid = null, timer = 0;
    const size = () => [cv.clientWidth || 1, cv.clientHeight || 1];
    const look = (dx, dy) => {
      if (this.fly) return;
      if (this.mode === 'walk' || this.mode === 'lookout' || this.mode === 'dive') {
        this.eye.yaw -= dx * 0.0042;
        this.eye.pitch = clamp(this.eye.pitch + dy * 0.0036, -1.3, 1.1);
      } else if (this.mode === 'follow') {
        this.hold.az -= dx * 0.0055;
        this.hold.el = clamp(this.hold.el + dy * 0.0045, -20 * deg, 86 * deg);
      } else if (this.mode === 'orbit') {
        this.cur.az -= dx * 0.0055;
        this.cur.el += dy * 0.0045;
        this.vAz = this.vAz * 0.6 - dx * 0.0055 * 14;
        this.vEl = this.vEl * 0.6 + dy * 0.0045 * 14;
      }
    };
    const shift = (dx, dy) => {
      if (this.mode !== 'orbit' || this.fly) return;
      const k = this.cur.h / size()[1];
      this.pan(-dx * k, dy * k);
    };
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      moved = ptr.size === 1 ? 0 : 99;
      pinch = 0;
      mid = null;
      this.drag = true;
      this.btn = e.button;
      cv.classList.add('drag');
      this.onGrab();
    });
    window.addEventListener('pointermove', (e) => {
      const p = ptr.get(e.pointerId);
      if (!p) {
        if (e.target === cv && e.pointerType === 'mouse') this.onHover(e.clientX, e.clientY);
        return;
      }
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      moved += Math.hypot(dx, dy);
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (moved > 7 && this.mode === 'film') this.onGrab(true);
      if (ptr.size === 1) this.btn === 2 || this.btn === 1 || e.shiftKey && this.mode === 'orbit' ? shift(dx, dy) : look(dx, dy);
      else if (ptr.size === 2) {
        const [a, b] = [...ptr.values()], [w, h] = size();
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (pinch) {
          this.zoomAt = { x: (c[0] / w) * 2 - 1, y: 1 - (c[1] / h) * 2 };
          this.zoom(pinch / d);
        }
        if (mid) shift(c[0] - mid[0], c[1] - mid[1]);
        pinch = d;
        mid = c;
      }
    });
    const up = (e) => {
      if (!ptr.delete(e.pointerId)) return;
      pinch = 0;
      mid = null;
      if (ptr.size) return;
      this.drag = false;
      cv.classList.remove('drag');
      if (e.type !== 'pointerup' || moved > 7 || this.btn !== 0) return;
      // wait a moment: a second tap means "back to the overview"
      const now = performance.now();
      clearTimeout(timer);
      if (now - (this.tap || 0) < 320) {
        this.tap = 0;
        return this.onDouble();
      }
      this.tap = now;
      const [x, y] = [e.clientX, e.clientY];
      timer = setTimeout(() => this.onClick(x, y), 240);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.fly) return;
      const [w, h] = size();
      this.zoomAt = { x: (e.clientX / w) * 2 - 1, y: 1 - (e.clientY / h) * 2 };
      this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0016));
    }, { passive: false });
  }
}

// ---------------------------------------------------------------- the film
// eye x y z · looks at x y z · lens · seconds to the next key
// prettier-ignore
const SHOTS = [
  // 1 dawn over the Andaman sea: low and far out, then in towards the town
  [196, 26, 176,       40, 2, 40,        40, 5],
  [128, 14, 110,       40, 4, 36,        42, 5],
  // 2 the harbour wakes: boats putter out, the market fills, the pagoda on its hill
  [86, 9, 76,          40, 4, 38,        44, 4],
  [78, 12, 0,          36, 4, 40,        46, 4],
  [20, 16, -30,        -34, 14, -18,     44, 3.5],
  // 3 the red and white lighthouse on its rock, the forest island behind
  [-80, 26, -98,       -126, 36, -128,   42, 4],
  [-150, 40, -86,      -126, 34, -128,   42, 4],
  [-104, 30, -60,      -40, 6, -30,      44, 4],
  // 4 the pearl farm, then down under the rafts to the oysters
  [-40, 12, 90,        -4, 0, 118,       44, 4],
  [-36, 7, 100,        -10, -6, 118,     46, 3.5],
  [-22, -6, 104,       -12, -11, 114,    54, 4],
  // 5 the coral reef: fish, turtles, anemones
  [86, -2, 46,         108, -4, 20,      54, 4],
  [78, 9, 24,          106, -4, 4,       50, 3],
  [100, 10, -40,       112, -4, -4,      50, 3],
  // 6 the old wreck in the deep, the whale shark passing
  [60, -6, 64,         80, -16, 82,      54, 4],
  [58, -4, 98,         80, -14, 84,      52, 5],
  // 7 dolphins at the surface
  [52, 5, 76,          70, 0, 96,        46, 4],
  [94, 7, 112,         70, 1, 96,        44, 4],
  // 8 sunset on the white-sand island
  [60, 34, -70,        8, 4, -112,       40, 5.5],
  [-46, 34, -72,       8, 4, -116,       40, 5.5],
  // 9 night: the sea begins to glow, the lighthouse sweeps, and up and away
  [62, 30, -40,        30, 0, 20,        44, 4.5],
  [150, 70, 150,       0, 0, 0,          42, 4.5],
  [300, 220, 300,      0, -10, 0,        36, 0],
];
const FILM = (() => {
  const t = [0];
  for (const s of SHOTS) t.push(t[t.length - 1] + s[7]);
  return { t, len: t[SHOTS.length - 1] };
})();
export const FILM_LEN = FILM.len;
/** seconds at which the acts begin that change the light */
export const CUES = { port: FILM.t[2], light: FILM.t[5], pearl: FILM.t[8], reef: FILM.t[11], wreck: FILM.t[14], dolphins: FILM.t[16], dusk: FILM.t[18], night: FILM.t[20] };
/** shape-preserving cubic through all keys: eases through each one without stopping */
export function filmPose(time) {
  if (time > FILM.len + 4) return null;
  const { eye, at, fov } = filmEye(time);
  return poseFrom(eye, at, fov);
}
export function filmEye(time) {
  const T = Math.min(time, FILM.len - 1e-3);
  let i = 0;
  while (FILM.t[i + 1] <= T) i++;
  const n = SHOTS.length - 1, S = (k) => SHOTS[clamp(k, 0, n)], at = (k) => FILM.t[clamp(k, 0, n)];
  const h = at(i + 1) - at(i), u = (T - at(i)) / h;
  const v = [];
  for (let c = 0; c < 7; c++) {
    const m = (k) => (k <= 0 || k >= n ? 0 : (S(k + 1)[c] - S(k - 1)[c]) / (at(k + 1) - at(k - 1)));
    const u2 = u * u, u3 = u2 * u;
    v.push((2 * u3 - 3 * u2 + 1) * S(i)[c] + (u3 - 2 * u2 + u) * h * m(i) + (-2 * u3 + 3 * u2) * S(i + 1)[c] + (u3 - u2) * h * m(i + 1));
  }
  const eye = new V(v[0], v[1], v[2]);
  if (eye.x > LO && eye.x < HI && eye.z > LO && eye.z < HI) eye.y = Math.max(eye.y, terrainY(eye.x, eye.z) + 2.2);
  return { eye, at: new V(v[3], v[4], v[5]), fov: v[6] };
}
