// Synthesised spatial ambience (Web Audio, no files): wind in the pines and bamboo, dawn birds,
// night insects, stream and waterfall, rain and thunder, the breath of snow, the bronze bell,
// the wooden fish of the evening chant, bare feet on stone, and the village waking up.
// Every located sound is panned and faded by its distance from the camera's ear, and each
// family of sounds has its own volume.
export const MIX = ['temple', 'water', 'forest', 'weather', 'village'];
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { bird: 0, bell: 2, cricket: 0, frog: 3, fish: 1, village: 2, creak: 2, chant: 0 };
    this.mix = Object.fromEntries(MIX.map((k) => [k, 1]));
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
    // one fader for each family
    this.bus = {};
    for (const k of MIX) {
      const g = (this.bus[k] = A.createGain());
      g.gain.value = this.mix[k];
      g.connect(this.out);
      g.connect((this.bus[k].send = A.createGain())), this.bus[k].send.connect(this.rev);
      this.bus[k].send.gain.value = 0;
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
      const g = A.createGain(), p = A.createStereoPanner();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(p).connect(this.bus[bus]);
      s.start(0, Math.random() * 3);
      return { f, g, p };
    };
    this.wind = loop('bandpass', 320, 0.7, 'forest');
    this.pines = loop('bandpass', 900, 0.5, 'forest'); // the long sigh of needles
    this.leaves = loop('highpass', 3200, 0.2, 'forest'); // dry bamboo leaves
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
    this.hushed = loop('lowpass', 260, 0.4, 'weather'); // the muffled breath of snowfall
    this.river = loop('bandpass', 720, 0.5, 'water');
    this.fall = loop('lowpass', 900, 0.3, 'water');
    this.fallHi = loop('highpass', 2400, 0.2, 'water');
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
  /** loudness and stereo position of a point in the world */
  hear(x, y, z, reach = 60) {
    const e = this.ear, dx = x - e.x, dy = y - e.y, dz = z - e.z;
    const d = Math.hypot(dx, dy, dz);
    return { g: 1 / (1 + (d / reach) ** 2), pan: Math.max(-0.9, Math.min(0.9, ((dx * e.rx + dz * e.rz) / (d + 12)) * 1.1)) };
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
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'temple', pan = 0) {
    const A = this.ctx, t = A.currentTime + at;
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), p = A.createStereoPanner();
    s.buffer = this.noise;
    p.pan.value = pan;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(p).connect(this.bus[bus]);
    if (this.mix[bus] > 0.02) p.connect(this.rev);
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
  thunder(d = 0) {
    if (!this.on) return;
    const at = 0.25 + d * 1.6, v = 0.8 - d * 0.4;
    this.hiss(1400, 0.5, v * 0.4, 'lowpass', at, 'weather');
    this.hiss(220, 3.4, v, 'lowpass', at + 0.08, 'weather');
    this.hiss(110, 5.5, v * 0.9, 'lowpass', at + 0.5, 'weather');
  }
  plash(x, z, v = 0.2) {
    if (!this.on) return;
    const h = this.hear(x, 8, z, 70);
    this.tone(620 + Math.random() * 200, 0.16, v * h.g, { to: 260, pan: h.pan, bus: 'water' }), this.tone(980, 0.1, v * 0.5 * h.g, { to: 420, at: 0.07, pan: h.pan, bus: 'water' });
  }
  /** a bare foot on stone, earth or snow */
  foot(x, y, z, snow) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 15);
    if (h.g < 0.06) return;
    if (snow > 0.35) this.hiss(1500, 0.16, 0.09 * h.g, 'bandpass', 0, 'temple', h.pan);
    else this.tone(105 + Math.random() * 30, 0.08, 0.1 * h.g, { to: 60, pan: h.pan, rev: false }), this.hiss(900, 0.06, 0.035 * h.g, 'bandpass', 0, 'temple', h.pan);
  }
  wings(x, y, z, n = 10) {
    if (!this.on) return;
    const h = this.hear(x, y, z, 70);
    for (let i = 0; i < n; i++) this.hiss(1100 + Math.random() * 500, 0.07, 0.1 * h.g, 'bandpass', i * 0.085 + Math.random() * 0.04, 'forest', h.pan);
  }
  /** the hollow wooden fish that keeps time for the chant */
  knock(at, v, pan) {
    this.tone(430, 0.13, v, { to: 360, at, pan }), this.tone(868, 0.06, v * 0.5, { at, pan }), this.hiss(1300, 0.03, v * 0.4, 'bandpass', at, 'temple', pan);
  }
  /** st: { hour, night, rain, wind, snow, flow, water: [x, z], falls: [[x, y, z]], hall: [x, y, z], village: [x, y, z], ear } */
  update(dt, st) {
    if (!this.on) return;
    Object.assign(this.ear, st.ear);
    const t = this.ctx.currentTime, e = this.ear;
    const set = (l, v, pan) => {
      l.g.gain.setTargetAtTime(v, t, 0.4);
      if (pan !== undefined) l.p.pan.setTargetAtTime(pan, t, 0.3);
    };
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    const close = 1 / (1 + (Math.max(0, e.y - st.floor) / 60) ** 2); // ground sounds fade as the camera climbs
    const hush = 1 - st.snow * 0.5;
    set(this.wind, (0.025 + 0.06 * gust) * (0.35 + st.wind * 0.75) * (1.3 - close * 0.5));
    this.wind.f.frequency.setTargetAtTime(230 + 240 * gust + st.wind * 90, t, 0.5);
    set(this.pines, (0.012 + 0.035 * gust) * (0.3 + st.wind) * (0.4 + close * 0.6) * hush);
    this.pines.f.frequency.setTargetAtTime(700 + 500 * gust, t, 0.8);
    set(this.leaves, (0.005 + 0.02 * gust * gust) * st.wind * (0.3 + close) * hush);
    set(this.rain, st.rain * (0.04 + 0.07 * close));
    set(this.rainLow, st.rain * 0.12);
    set(this.hushed, st.snow * (0.07 + st.wind * 0.05));
    const r = this.hear(st.water[0], 11, st.water[1], 26);
    set(this.river, (0.07 + 0.025 * gust) * r.g * (1 + st.flow * 0.6), r.pan);
    let g = 0, pan = 0;
    for (const f of st.falls) {
      const h = this.hear(...f, 42);
      (g += h.g), (pan += h.pan * h.g);
    }
    set(this.fall, 0.26 * g * (1 + st.flow * 0.7) * (1 - st.ice * 0.4), pan / (g || 1));
    set(this.fallHi, 0.028 * g * g * (1 + st.flow), pan / (g || 1));

    const N = this.next, any = () => Math.random() * 1.6 - 0.8;
    for (const k in N) N[k] -= dt;
    const dawn = st.hour > 4.8 && st.hour < 9 ? 1 : st.hour < 17.8 && st.hour >= 9 ? 0.35 : 0;
    if (N.bird <= 0) {
      N.bird = (0.5 + Math.random() * 2.6) / (dawn + 0.2);
      if (dawn && st.rain < 0.3 && st.snow < 0.4) {
        const b = 2100 + Math.random() * 1900, p = any(), c = 2 + Math.floor(Math.random() * 4), v = 0.014 + 0.03 * close;
        for (let i = 0; i < c; i++) this.tone(b * (1 + Math.random() * 0.15), 0.1, v, { to: b * (0.8 + Math.random() * 0.6), at: i * 0.14, pan: p, bus: 'forest' });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.35 + Math.random() * 0.7;
      if (st.night > 0.4 && st.rain < 0.3 && st.snow < 0.3) {
        const p = any(), f = Math.random() < 0.7 ? 4300 : 3400;
        for (let i = 0; i < 4; i++) this.tone(f, 0.04, 0.006 + 0.014 * close, { type: 'triangle', at: i * 0.06, pan: p, rev: false, bus: 'forest' });
      }
    }
    if (N.bell <= 0) {
      // little bells on the crown of the stupa, stirred by the wind
      N.bell = (1.6 + Math.random() * 5) / (0.4 + st.wind);
      const h = this.hear(st.hall[0], 124, st.hall[2], 60);
      for (let i = 0; i < 3; i++) this.tone([1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)], 1.6, 0.026 * (0.1 + h.g), { at: i * (0.1 + Math.random() * 0.2), pan: h.pan });
    }
    if (N.fish <= 0) {
      // morning and evening service: four slow knocks, and a low hum of voices
      N.fish = 4.4;
      const h = this.hear(...st.hall, 46), on = (st.hour > 4.8 && st.hour < 7.6) || (st.hour > 17.4 && st.hour < 21.5) || st.chant;
      if (on && h.g > 0.04) {
        for (let i = 0; i < 4; i++) this.knock(i * 1.1, 0.17 * h.g, h.pan);
        for (const [f, k] of [[98, 1], [147, 0.6], [196, 0.35], [99.2, 0.8]]) this.tone(f * [1, 1, 1.122, 1][Math.floor(Math.random() * 4)], 4.6, 0.05 * k * h.g, { type: 'triangle', attack: 1.3, pan: h.pan });
      }
    }
    if (N.village <= 0) {
      // a cock at dawn, pots and a dog by day, nothing at night
      N.village = 2.5 + Math.random() * 6;
      const h = this.hear(...st.village, 46), v = h.g * 0.12;
      if (v > 0.006 && st.night < 0.5) {
        if (st.hour < 7.5) for (const [a, f, d] of [[0, 620, 0.16], [0.2, 760, 0.18], [0.42, 900, 0.62]]) this.tone(f, d, v * 0.7, { type: 'sawtooth', to: f * (a > 0.4 ? 0.72 : 1.1), at: a, attack: 0.03, pan: h.pan, bus: 'village' });
        else if (Math.random() < 0.5) for (let i = 0; i < 3; i++) this.tone(900 + Math.random() * 700, 0.2, v * 0.5, { at: i * 0.24 + Math.random() * 0.1, pan: h.pan, bus: 'village' });
        else for (let i = 0; i < 2; i++) this.tone(330, 0.13, v, { type: 'sawtooth', to: 190, at: i * 0.28, attack: 0.01, pan: h.pan, bus: 'village' });
      }
    }
    if (N.creak <= 0) {
      // bamboo stems knock and creak against each other
      N.creak = (2 + Math.random() * 6) / (0.4 + st.wind);
      const v = 0.04 * close * st.wind, p = any();
      if (v > 0.004) this.tone(240 + Math.random() * 160, 0.12, v, { to: 200, pan: p, bus: 'forest' }), this.tone(520, 0.4, v * 0.16, { type: 'sawtooth', to: 430, attack: 0.1, at: 0.15, pan: p, bus: 'forest' });
    }
    if (N.frog <= 0) {
      N.frog = 1.4 + Math.random() * 4;
      if ((st.night > 0.4 || st.rain > 0.5) && st.snow < 0.2) {
        const h = this.hear(104, 11, 14, 34), f = 120 + Math.random() * 70;
        for (let i = 0; i < 3; i++) this.tone(f, 0.13, 0.06 * h.g, { type: 'square', to: f * 0.8, at: i * 0.2, attack: 0.02, pan: h.pan, bus: 'water' });
      }
    }
  }
}
