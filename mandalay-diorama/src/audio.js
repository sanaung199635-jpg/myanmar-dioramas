// Synthesised spatial ambience (Web Audio, no files): plain wind and leaves, dawn birds,
// night insects, rain and thunder, snow breeze, lapping water, the great bronze bell, hooves,
// wooden wheels, heavy gates, and a soft court melody on the Burmese harp with drum and bells.
// Every located sound is panned and faded by its distance from the camera's ear.
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { bird: 0, bell: 2, cricket: 0, frog: 3 };
    this.music = 0;
    this.beat = 0;
    this.note = 4;
    this.ear = { x: 0, y: 60, z: 0, rx: 1, rz: 0 };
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
    const n = A.createBuffer(1, A.sampleRate * 4, A.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    const loop = (type, freq, q) => {
      const s = A.createBufferSource();
      s.buffer = n;
      s.loop = true;
      const f = A.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = A.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.out);
      s.start(0, Math.random() * 3);
      return { f, g };
    };
    this.wind = loop('bandpass', 320, 0.7);
    this.rain = loop('highpass', 1800, 0.3);
    this.rainLow = loop('lowpass', 420, 0.3);
    this.leaves = loop('highpass', 3200, 0.2);
    this.river = loop('bandpass', 620, 0.5);
    this.hushed = loop('lowpass', 260, 0.4); // the muffled breath of snowfall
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
  tone(freq, dur, vol, { type = 'sine', to = freq, at = 0, attack = 0.005, pan = 0, rev = true } = {}) {
    const A = this.ctx, t = A.currentTime + at;
    const o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.out);
    if (rev) p.connect(this.rev);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, vol, type = 'lowpass', at = 0) {
    const A = this.ctx, t = A.currentTime + at;
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    g.connect(this.rev);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }
  /** the great bronze bell: a hammer knock, a low strike tone and slow beating partials */
  bell([x, y, z]) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 170), v = 0.55 * (0.4 + 0.6 * h.g);
    for (const [m, k, d] of [[0.5, 0.6, 13], [0.503, 0.4, 12], [1, 1, 10], [1.004, 0.5, 9], [1.19, 0.5, 8], [1.5, 0.35, 6.5], [2.01, 0.42, 5], [2.76, 0.2, 3.2], [4.07, 0.1, 1.9], [5.4, 0.06, 1.1]]) this.tone(138 * m, d, v * k * 0.36, { attack: 0.006, pan: h.pan });
    this.hiss(700, 0.09, v * 0.3, 'lowpass');
  }
  /** heavy teak leaves turning on iron pins */
  gate(x, y, z) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 80);
    if (h.g < 0.02) return;
    for (let i = 0; i < 7; i++) this.tone(74 + Math.random() * 46, 0.5, 0.07 * h.g, { type: 'sawtooth', to: 60 + Math.random() * 60, at: i * 0.62 + Math.random() * 0.2, attack: 0.12, pan: h.pan });
    this.hiss(180, 4.2, 0.22 * h.g, 'lowpass');
    this.tone(58, 0.7, 0.4 * h.g, { to: 34, at: 4.8, pan: h.pan });
  }
  thunder(d = 0) {
    if (!this.on) return;
    const at = 0.25 + d * 1.6, v = 0.8 - d * 0.4;
    this.hiss(1400, 0.5, v * 0.4, 'lowpass', at);
    this.hiss(220, 3.4, v, 'lowpass', at + 0.08);
    this.hiss(110, 5.5, v * 0.9, 'lowpass', at + 0.5);
  }
  plash(x, z, v = 0.2) {
    if (!this.on) return;
    const h = this.hear(x, 8, z, 70);
    this.tone(620 + Math.random() * 200, 0.16, v * h.g, { to: 260, pan: h.pan }), this.tone(980, 0.1, v * 0.5 * h.g, { to: 420, at: 0.07, pan: h.pan });
  }
  trumpet(x, y, z) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 110);
    for (const [f, k] of [[330, 1], [336, 0.8], [662, 0.4], [990, 0.2]]) this.tone(f, 1.3, 0.12 * k * (0.2 + h.g), { type: 'sawtooth', to: f * 1.5, attack: 0.16, pan: h.pan });
  }
  /** plucked string of the saung gauk */
  pluck(f, at, v, pan = -0.12) {
    this.tone(f, 1.7, v, { type: 'triangle', at, pan }), this.tone(f * 2, 0.8, v * 0.36, { at, pan }), this.tone(f * 3.01, 0.35, v * 0.14, { at, pan });
  }
  /** slow court music in a Burmese heptatonic mode, made up as it goes along */
  play(dt) {
    this.beat -= dt;
    if (this.beat > 0) return;
    const S = [220, 246.9, 277.2, 311.1, 329.6, 370, 407, 440, 493.9, 554.4, 622.2, 659.3, 740, 814, 880], T = 0.58, v = 0.11 * this.music;
    this.beat += T * 4;
    this.bar = (this.bar || 0) + 1;
    const home = [4, 4, 7, 2][this.bar % 4];
    for (let i = 0; i < 4; i++) {
      // melody leans back to the home note of the bar
      const step = [-1, 1, 1, 2, -2, 0][Math.floor(Math.random() * 6)] + (i === 3 ? Math.sign(home - this.note) : 0);
      this.note = Math.max(1, Math.min(13, this.note + step));
      if (i && Math.random() < 0.18) continue;
      const t = i * T;
      this.pluck(S[this.note], t, v);
      if (Math.random() < 0.4) this.pluck(S[Math.min(14, this.note + 1)], t + T * 0.5, v * 0.6), this.pluck(S[this.note], t + T * 0.75, v * 0.5);
    }
    this.pluck(S[home % 7] / 2, 0, v * 1.2, 0.15), this.pluck(S[(home + 4) % 7] / 2, T * 2, v * 0.9, 0.15);
    // si and wa: small bell and clapper keep the time
    this.tone(2640, 1.1, v * 0.22, { pan: 0.3 }), this.hiss(2600, 0.05, v * 0.5, 'bandpass', T * 2);
    // tuned drums
    for (const [t, f, k] of [[0, 98, 1], [1.5, 147, 0.5], [2, 131, 0.7], [3, 98, 0.8], [3.5, 165, 0.5]]) if (k > 0.6 || Math.random() < 0.6) this.tone(f, 0.34, v * 1.5 * k, { to: f * 0.72, at: t * T, pan: 0.2 });
    // the reed pipe hums along every other bar
    if (this.bar % 2) this.tone(S[home] , T * 3.4, v * 0.2, { type: 'sawtooth', to: S[home] * 1.004, attack: 0.5, pan: -0.3 });
  }
  knock(x, y, z, kind) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 34);
    if (h.g < 0.03) return;
    if (kind === 'horse') this.tone(190 + Math.random() * 60, 0.07, 0.22 * h.g, { to: 80, pan: h.pan }), this.hiss(1500, 0.03, 0.1 * h.g, 'bandpass');
    else this.tone(90 + Math.random() * 20, 0.1, 0.16 * h.g, { to: 50, pan: h.pan });
    // an axle creaks now and then
    if (Math.random() < 0.16) this.tone(kind === 'horse' ? 420 : 250, 0.28, 0.02 * h.g, { type: 'sawtooth', to: (kind === 'horse' ? 520 : 330) + Math.random() * 60, attack: 0.08, pan: h.pan });
  }
  /** st: { hour, night, rain, wind, snow, water: [x, z], fest, ear } */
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
    set(this.river, (0.05 + 0.03 * gust) * this.hear(st.water[0], 7, st.water[1], 34).g);
    this.music += ((st.fest > 0.4 ? 1 : 0) - this.music) * Math.min(1, dt * 0.8);
    if (this.music > 0.05) this.play(dt);
    const N = this.next;
    for (const k in N) N[k] -= dt;
    const pan = () => Math.random() * 1.6 - 0.8;
    const dawn = st.hour > 4.8 && st.hour < 9 ? 1 : st.hour < 17.8 && st.hour >= 9 ? 0.35 : 0;
    if (N.bird <= 0) {
      N.bird = (0.5 + Math.random() * 2.6) / (dawn + 0.2);
      if (dawn && st.rain < 0.3 && st.snow < 0.4) {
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
      const h = this.hear(0, 88, -5, 80);
      for (let i = 0; i < 3; i++) this.tone([1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)], 1.6, 0.03 * (0.2 + h.g), { at: i * (0.1 + Math.random() * 0.2), pan: h.pan });
    }
    if (N.frog <= 0) {
      // bullfrogs among the lotus, louder when it is wet
      N.frog = 1.4 + Math.random() * 4;
      if ((st.night > 0.4 || st.rain > 0.5) && st.snow < 0.2) {
        const p = pan(), f = 120 + Math.random() * 70;
        for (let i = 0; i < 3; i++) this.tone(f, 0.13, 0.05 * close, { type: 'square', to: f * 0.8, at: i * 0.2, attack: 0.02, pan: p });
      }
    }
  }
}
