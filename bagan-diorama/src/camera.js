// One perspective camera for everything. A pose is { target, az, el, h, fov }: h is the
// world height visible at the target, so a long lens (14 degrees) gives the isometric
// miniature look and the same numbers blend smoothly into a walking or basket view.
import * as THREE from 'three';
import { groundY, isSolid, HALF } from './terrain.js';

const V = THREE.Vector3;
const deg = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
export const ISO = Math.atan(1 / Math.SQRT2); // 35.264 degrees
export const LENS = 14;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const distOf = (p) => p.h / (2 * Math.tan((p.fov * deg) / 2));
/** the lens widens a little close up */
const lensFor = (h) => LENS + (1 - clamp((Math.log(h) - Math.log(24)) / (Math.log(120) - Math.log(24)), 0, 1)) * 16;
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
    this.home = { target: new V(0, 28, 0), az: 45 * deg, el: ISO, h: 330, fov: LENS };
    this.cur = clone(this.home);
    this.goalH = this.home.h;
    this.vAz = this.vEl = 0;
    this.mode = 'orbit';
    this.auto = false;
    this.fly = null;
    this.subject = null; // fn() -> { pos, yaw } for the follow modes
    this.eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }; // walk and aerial modes
    this.keys = new Set();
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
    const p = this.cur, c = this.camera, d = distOf(p);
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
    p.fov = lensFor(p.h);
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
  /** first-person: walk over the plain, or stand in a balloon basket */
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
    if (m === 'aerial') {
      const s = this.subject(), e = this.eye;
      e.x = s.pos.x + Math.sin(e.yaw) * 3.1;
      e.y = s.pos.y - 3.6;
      e.z = s.pos.z + Math.cos(e.yaw) * 3.1;
    }
    let pose = null;
    if (m === 'follow') pose = this.followPose();
    else if (m === 'walk' || m === 'aerial') pose = this.eyePose();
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
      c.fov += (lensFor(c.h) - c.fov) * Math.min(1, dt * 4);
      const t = c.target;
      t.set(clamp(t.x, -HALF, HALF), clamp(t.y, 0, 150), clamp(t.z, -HALF, HALF));
      c.el = clamp(c.el, 3 * deg, 88 * deg);
      c.az = wrap(c.az);
    }
    if (m !== 'walk' && m !== 'aerial' && !this.fly) {
      // never dive below the ground
      const c = this.cur, d = distOf(c);
      const x = c.target.x + Math.sin(c.az) * Math.cos(c.el) * d, z = c.target.z + Math.cos(c.az) * Math.cos(c.el) * d;
      if (Math.abs(x) < HALF && Math.abs(z) < HALF) {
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
    const sp = (K.has('shift') ? 17 : 8) * dt, n = Math.hypot(f, r) || 1;
    const dx = ((Math.sin(e.yaw) * f - Math.cos(e.yaw) * r) / n) * sp, dz = ((Math.cos(e.yaw) * f + Math.sin(e.yaw) * r) / n) * sp;
    const hit = (x, z) => [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([a, b]) => isSolid(x + a, z + b));
    if ((f || r) && !hit(e.x + dx, e.z)) e.x += dx;
    if ((f || r) && !hit(e.x, e.z + dz)) e.z += dz;
    if (f || r) e.bob += sp;
    const y = groundY(e.x, e.z) + 3.3 + Math.sin(e.bob * 1.7) * 0.07;
    e.y = e.y ? e.y + (y - e.y) * Math.min(1, dt * 8) : y;
  }
  pan(right, up) {
    const m = this.camera.matrixWorld;
    this.cur.target.addScaledVector(new V().setFromMatrixColumn(m, 0), right).addScaledVector(new V().setFromMatrixColumn(m, 1), up);
  }
  zoom(f) {
    if (this.mode === 'film' || this.mode === 'walk' || this.mode === 'aerial') return;
    this.goalH = clamp(this.goalH * f, 9, this.home.h * 1.7);
  }

  // ---------------------------------------------------------------- input
  bind() {
    const cv = this.canvas, ptr = new Map();
    let moved = 0, pinch = 0, mid = null, timer = 0;
    const size = () => [cv.clientWidth || 1, cv.clientHeight || 1];
    const look = (dx, dy) => {
      if (this.fly) return;
      if (this.mode === 'walk' || this.mode === 'aerial') {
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
  [-79, 17.5, -58,   -79, 20, -10,   46, 5.5],  // low along the western road, brick pagodas on both sides
  [-79, 18, -14,     -92, 24, 34,    46, 5.5],
  [-77, 18.5, 34,    -52, 22, 82,    46, 5],
  [-58, 19, 79,      -14, 16, 76,    44, 5],    // the monks come towards us
  [-26, 19, 84,      14, 17, 77,     42, 5],    // the horse carriage passes
  [2, 21, 92,        0, 30, 40,      42, 5],    // Ananda through its southern gate
  [3, 27, 72,        0, 44, 20,      44, 5],
  [30, 50, 64,       0, 62, 0,       42, 5],
  [52, 80, 34,       0, 82, 0,       36, 5],    // up the golden spire
  [40, 106, -30,     0, 92, 0,       38, 5.5],
  [-26, 128, -72,    6, 70, 10,      44, 6],
  [70, 138, 110,     -10, 40, -14,   44, 7],    // balloon height
  [206, 176, 206,    -8, 24, -8,     40, 0],    // the whole city at sunset
];
const FILM = (() => {
  const t = [0];
  for (const s of SHOTS) t.push(t[t.length - 1] + s[7]);
  return { t, len: t[SHOTS.length - 1] };
})();
export const FILM_LEN = FILM.len;
/** shape-preserving cubic through all keys: eases through each one without stopping */
export function filmPose(time) {
  if (time > FILM.len + 4) return null;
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
  if (Math.abs(eye.x) < HALF && Math.abs(eye.z) < HALF) eye.y = Math.max(eye.y, groundY(eye.x, eye.z) + 3.2);
  return poseFrom(eye, new V(v[3], v[4], v[5]), v[6]);
}
