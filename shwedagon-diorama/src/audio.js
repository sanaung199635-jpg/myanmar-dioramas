// Synthesised ambience (Web Audio, no files): the hti's little bells in the wind, the low hum
// of chanting at dawn and dusk, crows and mynas by day, crickets at night, rain on stone,
// thunder, the great bronze bell, doves' wings, water poured at the planetary posts and the
// murmur of the crowd. Located sounds are panned and faded by distance from the camera.
export const MIX = ['temple', 'chant', 'nature', 'weather', 'people'];
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { bird: 0, crow: 4, cricket: 0, hti: 1, chant: 2, gong: 30 };
    this.mix = Object.fromEntries(MIX.map((k) => [k, 1]));
    this.ear = { x: 0, y: 40, z: 0, rx: 1, rz: 0 };
  }
  init() {
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.out = A.createGain();
    this.out.gain.value = 0;
    this.out.connect(A.destination);
    // an open terrace: a short, bright reverb
    const len = A.sampleRate * 2.2;
    const ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.rev = A.createConvolver();
    this.rev.buffer = ir;
    const wet = A.createGain();
    wet.gain.value = 0.3;
    this.rev.connect(wet).connect(this.out);
    this.bus = {};
    for (const k of MIX) {
      const g = (this.bus[k] = A.createGain());
      g.gain.value = this.mix[k];
      g.connect(this.out);
    }
    const n = A.createBuffer(1, A.sampleRate * 4, A.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    const loop = (type, freq, q, bus) => {
      const s = A.createBufferSource();
      s.buffer = n;
      s.loop = true;
      const f = A.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = A.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.bus[bus]);
      s.start(0, Math.random() * 3);
      return { f, g };
    };
    this.wind = loop('bandpass', 320, 0.7, 'weather');
    this.leaves = loop('highpass', 3000, 0.2, 'nature');
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
    this.hushed = loop('lowpass', 260, 0.4, 'weather');
    this.crowd = loop('bandpass', 520, 1.6, 'people');
  }
  /** call from a user gesture */
  start() {
    if (!this.ctx) this.init();
    this.on = true;
    this.ctx.resume();
    this.level();
  }
  toggle() {
    if (!this.on) this.start();
    else (this.on = false), this.level();
    return this.on;
  }
  setMix(k, v) {
    this.mix[k] = v;
    if (this.ctx) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  setVolume(v) {
    this.vol = v;
    if (this.ctx) this.level();
  }
  level() {
    this.out.gain.setTargetAtTime(this.on ? this.vol * 0.9 : 0, this.ctx.currentTime, 0.25);
  }
  hear(x, y, z, reach = 40) {
    const e = this.ear, dx = x - e.x, dy = y - e.y, dz = z - e.z;
    const d = Math.hypot(dx, dy, dz);
    return { g: 1 / (1 + (d / reach) ** 2), pan: Math.max(-0.9, Math.min(0.9, ((dx * e.rx + dz * e.rz) / (d + 8)) * 1.1)) };
  }
  tone(freq, dur, vol, { type = 'sine', to = freq, at = 0, attack = 0.005, pan = 0, rev = true, bus = 'temple' } = {}) {
    const A = this.ctx, t = A.currentTime + at;
    const o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.bus[bus]);
    if (rev && this.mix[bus] > 0.02) p.connect(this.rev);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'temple', pan = 0, q = 1) {
    const A = this.ctx, t = A.currentTime + at;
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), p = A.createStereoPanner();
    s.buffer = this.noise;
    p.pan.value = pan;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(p).connect(this.bus[bus]);
    if (this.mix[bus] > 0.02) p.connect(this.rev);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }
  /** the great bronze bell, struck with a wooden beam */
  bell([x, y, z], soft = 1) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 90), v = 0.55 * (0.45 + 0.55 * h.g) * soft;
    for (const [m, k, d] of [[0.5, 0.6, 12], [0.503, 0.4, 11], [1, 1, 9], [1.004, 0.5, 8], [1.19, 0.45, 7], [1.5, 0.3, 6], [2.01, 0.4, 4.5], [2.76, 0.2, 3], [4.07, 0.1, 1.8]]) this.tone(110 * m, d, v * k * 0.36, { attack: 0.006, pan: h.pan });
    this.hiss(500, 0.12, v * 0.35, 'lowpass');
  }
  /** a gust through the hti: a shimmer of little bells high above */
  chime(x, y, z, n = 5, v = 1) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 60);
    for (let i = 0; i < n; i++) this.tone([1760, 2093, 2349, 2637, 3136, 3520][Math.floor(Math.random() * 6)], 1.4 + Math.random(), 0.022 * v * (0.3 + h.g), { at: i * (0.06 + Math.random() * 0.16), pan: h.pan + (Math.random() - 0.5) * 0.4 });
  }
  pour(x, y, z) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 30);
    this.hiss(1400, 1.4, 0.08 * h.g, 'bandpass', 0, 'people', h.pan, 0.6);
    for (let i = 0; i < 6; i++) this.tone(500 + Math.random() * 500, 0.12, 0.04 * h.g, { to: 250, at: 0.2 + i * 0.18, pan: h.pan, bus: 'people' });
  }
  wings(x, y, z, n = 14) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 40);
    for (let i = 0; i < n; i++) this.hiss(1100 + Math.random() * 500, 0.07, 0.12 * h.g, 'bandpass', i * 0.07 + Math.random() * 0.04, 'nature', h.pan);
  }
  thunder(delay, v = 1) {
    if (!this.on) return;
    this.hiss(140, 3.5, 0.5 * v, 'lowpass', delay, 'weather'), this.hiss(70, 4.5, 0.55 * v, 'lowpass', delay + 0.15, 'weather'), this.hiss(900, 0.3, 0.12 * v, 'bandpass', delay, 'weather');
  }
  /** a soft "ding" for a small offering */
  ding(x, y, z) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 40);
    this.tone(1318, 2.2, 0.06 * (0.4 + h.g), { pan: h.pan }), this.tone(1976, 1.4, 0.03 * (0.4 + h.g), { pan: h.pan, at: 0.01 });
  }
  /** st: { hour, night, rain, wind, snow, crowd, top: [x, y, z], ear } */
  update(dt, st) {
    if (!this.on) return;
    Object.assign(this.ear, st.ear);
    const t = this.ctx.currentTime;
    const set = (l, v) => l.g.gain.setTargetAtTime(v, t, 0.4);
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    const hush = 1 - st.snow * 0.5;
    set(this.wind, (0.02 + 0.06 * gust) * (0.25 + st.wind * 0.9));
    this.wind.f.frequency.setTargetAtTime(230 + 240 * gust + st.wind * 120, t, 0.5);
    set(this.leaves, (0.004 + 0.02 * gust * gust) * st.wind * hush);
    set(this.rain, st.rain * 0.09);
    set(this.rainLow, st.rain * 0.13);
    set(this.hushed, st.snow * (0.07 + st.wind * 0.05));
    set(this.crowd, st.crowd * 0.025 * (1 - st.rain * 0.6) * hush);
    const N = this.next, any = () => Math.random() * 1.6 - 0.8;
    for (const k in N) N[k] -= dt;
    const day = st.hour > 5.6 && st.hour < 18.4;
    if (N.bird <= 0) {
      N.bird = 0.6 + Math.random() * (st.hour < 9 ? 1.5 : 4);
      if (day && st.rain < 0.3 && st.snow < 0.4) {
        // mynas and bulbuls: short bright phrases
        const b = 1700 + Math.random() * 1700, p = any(), c = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < c; i++) this.tone(b * (1 + Math.random() * 0.2), 0.09, 0.02, { to: b * (0.75 + Math.random() * 0.6), at: i * 0.13, pan: p, bus: 'nature' });
      }
    }
    if (N.crow <= 0) {
      N.crow = 5 + Math.random() * 12;
      if (day && st.rain < 0.5) {
        const p = any();
        for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) this.tone(620, 0.22, 0.03, { type: 'sawtooth', to: 480, at: i * 0.32, attack: 0.02, pan: p, rev: false, bus: 'nature' });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.35 + Math.random() * 0.7;
      if (st.night > 0.4 && st.rain < 0.3 && st.snow < 0.3) {
        const p = any(), f = Math.random() < 0.7 ? 4300 : 3400;
        for (let i = 0; i < 4; i++) this.tone(f, 0.04, 0.012, { type: 'triangle', at: i * 0.06, pan: p, rev: false, bus: 'nature' });
      }
    }
    if (N.hti <= 0) {
      N.hti = (1.2 + Math.random() * 4) / (0.3 + st.wind);
      this.chime(...st.top, 2 + Math.floor(st.wind * 6), 0.6 + st.wind);
    }
    if (N.chant <= 0) {
      // the hum of voices reciting the parittas, mornings and evenings
      N.chant = 4.2;
      const on = (st.hour > 4.8 && st.hour < 8) || (st.hour > 17.4 && st.hour < 21.5);
      if (on) for (const [f, k] of [[110, 1], [165, 0.55], [220, 0.3], [111, 0.8]]) this.tone(f * [1, 1, 1.122, 0.944][Math.floor(Math.random() * 4)], 4.4, 0.045 * k, { type: 'triangle', attack: 1.2, pan: any() * 0.4, bus: 'chant' });
    }
    if (N.gong <= 0) {
      // now and then someone strikes a bell on the terrace
      N.gong = 25 + Math.random() * 40;
      if (st.rain < 0.5) this.bell(st.gongAt, 0.45);
    }
  }
}
