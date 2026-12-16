// Synthesised spatial ambience (Web Audio, no files): plain wind and leaves, dawn birds,
// night insects, rain, snow breeze, river, temple bell, hooves, wooden wheels, balloon
// burners. Every located sound is panned and faded by its distance from the camera's ear.
// Four buses (nature, temple, travel, weather) can be mixed separately.
export const MIX = ['nature', 'temple', 'travel', 'weather'];
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { bird: 0, bell: 2, gong: 14, cricket: 0 };
    this.ear = { x: 0, y: 60, z: 0, rx: 1, rz: 0 };
    this.mix = Object.fromEntries(MIX.map((k) => [k, 1]));
  }
  init() {
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.out = A.createGain();
    this.out.gain.value = 0;
    this.out.connect(A.destination);
    // small synthetic hall
    const len = A.sampleRate * 2.6;
    const ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    this.rev = A.createConvolver();
    this.rev.buffer = ir;
    const wet = A.createGain();
    wet.gain.value = 0.35;
    this.rev.connect(wet).connect(this.out);
    // each bus has a dry path and its own send into the hall, so a muted bus is muted everywhere
    this.bus = {};
    for (const k of MIX) {
      const g = A.createGain(), w = A.createGain();
      g.gain.value = w.gain.value = this.mix[k];
      g.connect(this.out);
      w.connect(this.rev);
      this.bus[k] = { g, w };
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
      s.connect(f).connect(g).connect(this.bus[bus].g);
      s.start(0, Math.random() * 3);
      return { f, g };
    };
    this.wind = loop('bandpass', 320, 0.7, 'nature');
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
    this.leaves = loop('highpass', 3200, 0.2, 'nature');
    this.river = loop('bandpass', 620, 0.5, 'nature');
    this.fall = loop('bandpass', 950, 0.35, 'nature'); // the falls: hiss over a low roar
    this.roar = loop('lowpass', 240, 0.3, 'nature');
    this.hushed = loop('lowpass', 260, 0.4, 'weather'); // the muffled breath of snowfall
    this.fire = loop('bandpass', 480, 0.6, 'travel');
    this.grit = loop('bandpass', 1500, 0.5, 'weather');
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
  setOn(on) {
    if (on) this.start();
    else if (this.on) (this.on = false), this.level();
  }
  setMix(k, v) {
    this.mix[k] = v;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.bus[k].g.gain.setTargetAtTime(v, t, 0.15);
    this.bus[k].w.gain.setTargetAtTime(v, t, 0.15);
  }
  setVolume(v) {
    this.vol = v;
    if (this.ctx) this.level();
  }
  level() {
    this.out.gain.setTargetAtTime(this.on ? this.vol * 0.9 : 0, this.ctx.currentTime, 0.25);
  }
  /** loudness and stereo position of a point in the world */
  hear(x, y, z, reach = 60) {
    const e = this.ear, dx = x - e.x, dy = y - e.y, dz = z - e.z;
    const d = Math.hypot(dx, dy, dz);
    return { g: 1 / (1 + (d / reach) ** 2), pan: Math.max(-0.9, Math.min(0.9, ((dx * e.rx + dz * e.rz) / (d + 12)) * 1.1)) };
  }
  tone(freq, dur, vol, { type = 'sine', to = freq, at = 0, attack = 0.005, pan = 0, rev = true, bus = 'nature' } = {}) {
    const A = this.ctx, t = A.currentTime + at;
    const o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.bus[bus].g);
    if (rev) p.connect(this.bus[bus].w);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'nature') {
    const A = this.ctx, t = A.currentTime + at;
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bus[bus].g);
    g.connect(this.bus[bus].w);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }
  /** the great bronze bell of Ananda: a hammer knock, a low strike tone and slow partials */
  bell(force = false) {
    if (!this.on) return;
    const h = this.hear(0, 40, 0, 150), v = (force ? 0.5 : 0.3) * (0.35 + 0.65 * h.g);
    for (const [m, k, d] of [[0.5, 0.5, 9], [1, 1, 7.5], [1.19, 0.5, 6], [1.5, 0.35, 5], [2.01, 0.45, 4.2], [2.76, 0.22, 2.8], [4.07, 0.12, 1.7], [5.4, 0.07, 1]]) this.tone(174 * m, d, v * k * 0.42, { attack: 0.006, pan: h.pan, bus: 'temple' });
    this.hiss(900, 0.07, v * 0.3, 'lowpass', 0, 'temple');
  }
  knock(x, y, z, kind) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 34);
    if (h.g < 0.03) return;
    if (kind === 'horse') this.tone(190 + Math.random() * 60, 0.07, 0.22 * h.g, { to: 80, pan: h.pan, bus: 'travel' }), this.hiss(1500, 0.03, 0.1 * h.g, 'bandpass', 0, 'travel');
    else this.tone(90 + Math.random() * 20, 0.1, 0.16 * h.g, { to: 50, pan: h.pan, bus: 'travel' });
    // an axle creaks now and then
    if (Math.random() < 0.16) this.tone(kind === 'horse' ? 420 : 250, 0.28, 0.02 * h.g, { type: 'sawtooth', to: (kind === 'horse' ? 520 : 330) + Math.random() * 60, attack: 0.08, pan: h.pan, bus: 'travel' });
  }
  burner(x, y, z) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 48);
    if (h.g > 0.04) this.hiss(620, 1.5, 0.3 * h.g, 'bandpass', 0, 'travel');
  }
  /** st: { hour, night, rain, wind, snow, sand, river: [x, z], fall: [x, y, z], burn, ear } */
  update(dt, st) {
    if (!this.on) return;
    Object.assign(this.ear, st.ear);
    const t = this.ctx.currentTime, e = this.ear;
    const set = (l, v) => l.g.gain.setTargetAtTime(v, t, 0.4);
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    const close = 1 / (1 + (e.y / 70) ** 2); // ground sounds fade as the camera climbs
    set(this.wind, (0.03 + 0.07 * gust) * (0.35 + st.wind * 0.75) * (1.3 - close * 0.5));
    this.wind.f.frequency.setTargetAtTime(230 + 240 * gust + st.wind * 90, t, 0.5);
    set(this.leaves, (0.006 + 0.02 * gust) * st.wind * (0.3 + close));
    set(this.rain, st.rain * (0.04 + 0.07 * close));
    set(this.rainLow, st.rain * 0.12);
    set(this.hushed, st.snow * 0.1);
    set(this.grit, st.sand * 0.12 * (0.6 + gust));
    set(this.river, 0.16 * this.hear(st.river[0], 6, st.river[1], 42).g);
    const fall = this.hear(...st.fall, 58).g;
    set(this.fall, 0.2 * fall);
    set(this.roar, 0.34 * fall);
    set(this.fire, 0.3 * st.burn);
    const N = this.next;
    for (const k in N) N[k] -= dt;
    const pan = () => Math.random() * 1.6 - 0.8;
    const dawn = st.hour > 4.8 && st.hour < 9 ? 1 : st.hour < 17.8 && st.hour >= 9 ? 0.35 : 0;
    if (N.bird <= 0) {
      N.bird = (0.5 + Math.random() * 2.6) / (dawn + 0.2);
      if (dawn && st.rain < 0.3 && st.snow < 0.4 && st.sand < 0.3) {
        const b = 2100 + Math.random() * 1900, p = pan(), c = 2 + Math.floor(Math.random() * 4), v = 0.014 + 0.03 * close;
        for (let i = 0; i < c; i++) this.tone(b * (1 + Math.random() * 0.15), 0.1, v, { to: b * (0.8 + Math.random() * 0.6), at: i * 0.14, pan: p });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.35 + Math.random() * 0.7;
      if (st.night > 0.4 && st.rain < 0.3 && st.snow < 0.3) {
        const p = pan(), f = Math.random() < 0.7 ? 4300 : 3400;
        for (let i = 0; i < 4; i++) this.tone(f, 0.04, 0.006 + 0.014 * close, { type: 'triangle', at: i * 0.06, pan: p, rev: false });
      }
    }
    if (N.bell <= 0) {
      // little hti bells on the spire, stirred by the wind
      N.bell = (1.6 + Math.random() * 5) / (0.4 + st.wind);
      const h = this.hear(0, 90, 0, 80);
      for (let i = 0; i < 3; i++) this.tone([1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)], 1.6, 0.03 * (0.2 + h.g), { at: i * (0.1 + Math.random() * 0.2), pan: h.pan, bus: 'temple' });
    }
    if (N.gong <= 0) {
      N.gong = 38 + Math.random() * 30;
      this.bell();
    }
  }
}
