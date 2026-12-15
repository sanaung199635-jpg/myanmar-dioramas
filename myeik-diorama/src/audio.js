// Synthesised spatial ambience (Web Audio, no files): surf on the beaches and the lap of the harbour,
// sea wind, gulls, the putter of long-tail engines, voices in the fish market, rain and thunder,
// the hush and the bubbles under water, insects in the forest at night, the crackle of a campfire on
// the resort beach. Located sounds are panned and faded by their distance from the camera's ear,
// and each family of sounds has its own volume.
export const MIX = ['sea', 'nature', 'port', 'weather'];
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { gull: 2, cricket: 0, frog: 3, lap: 1, voice: 1, engine: 0.5, crackle: 0, bubble: 1, bird: 2, bell: 30 };
    this.mix = Object.fromEntries(MIX.map((k) => [k, 1]));
    this.ear = { x: 0, y: 60, z: 0, rx: 1, rz: 0 };
  }
  init() {
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.out = A.createGain();
    this.out.gain.value = 0;
    // everything goes through one low-pass, which closes when the ear is under water
    this.muffle = A.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;
    this.out.connect(this.muffle).connect(A.destination);
    const len = A.sampleRate * 2.2;
    const ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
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
      const g = A.createGain(), p = A.createStereoPanner();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(p).connect(this.bus[bus]);
      s.start(0, Math.random() * 3);
      return { f, g, p };
    };
    this.surf = loop('lowpass', 520, 0.5, 'sea'); // the long breath of the swell on the sand
    this.hiss2 = loop('bandpass', 2400, 0.4, 'sea'); // the fizz of the foam
    this.deep = loop('lowpass', 160, 0.6, 'sea'); // the hum heard under water
    this.wind = loop('bandpass', 300, 0.7, 'nature');
    this.fronds = loop('highpass', 3000, 0.2, 'nature');
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
    this.hushed = loop('lowpass', 260, 0.4, 'weather');
    this.crowd = loop('bandpass', 700, 1.2, 'port'); // a murmur of voices round the market
  }
  /** call from a user gesture */
  start() {
    if (!this.ctx) this.init();
    this.on = true;
    this.ctx.resume?.();
    this.out.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.6);
  }
  toggle() {
    if (this.on) {
      this.on = false;
      this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    } else this.start();
    return this.on;
  }
  setMix(k, v) {
    this.mix[k] = v;
    if (this.ctx) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  setVolume(v) {
    this.vol = v;
    if (this.ctx && this.on) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  /** loudness and pan of a source at (x, y, z) for the current ear */
  hear(x, y, z, reach = 60) {
    const e = this.ear, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, y - e.y, dz);
    return { g: 1 / (1 + (d / reach) ** 2), pan: Math.max(-1, Math.min(1, (dx * e.rx + dz * e.rz) / (d + 6))) };
  }
  tone(freq, dur, vol, { type = 'sine', to = freq, at = 0, attack = 0.005, pan = 0, rev = true, bus = 'nature' } = {}) {
    if (!this.on || vol < 0.0005) return;
    const A = this.ctx, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.bus[bus]);
    if (rev) p.connect(this.rev);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'sea', pan = 0, q = 0.6) {
    if (!this.on || vol < 0.0005) return;
    const A = this.ctx, t = A.currentTime + at, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), p = A.createStereoPanner();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.3, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.bus[bus]);
    s.start(t, Math.random() * 3);
    s.stop(t + dur + 0.05);
  }
  /** a splash: a click of water and a hiss of spray */
  plash(x, z, v = 0.3) {
    const h = this.hear(x, 0, z, 40);
    this.hiss(1400, 0.5, v * 0.5 * h.g, 'bandpass', 0, 'sea', h.pan);
    this.tone(420 + Math.random() * 200, 0.12, v * 0.2 * h.g, { to: 900, pan: h.pan, bus: 'sea' });
  }
  thunder(far = 0.5) {
    const d = 0.3 + far * 1.4;
    this.hiss(90, 4.5, 0.5 * (1.2 - far * 0.6), 'lowpass', d, 'weather', Math.random() - 0.5);
    this.hiss(260, 1.2, 0.25 * (1 - far * 0.7), 'lowpass', d, 'weather');
  }
  /** a dolphin's clicks and whistle */
  dolphin(x, z) {
    const h = this.hear(x, 0, z, 50);
    for (let i = 0; i < 6; i++) this.tone(3200, 0.02, 0.05 * h.g, { at: i * 0.05, pan: h.pan, bus: 'sea', type: 'square' });
    this.tone(5200, 0.6, 0.04 * h.g, { to: 8200, at: 0.35, pan: h.pan, bus: 'sea' });
  }
  /** the pearl: a clear little chime */
  chime() {
    for (const [f, a] of [[1568, 0], [2093, 0.12], [2637, 0.24]]) this.tone(f, 1.4, 0.05, { at: a, bus: 'nature' });
  }
  /** st: { hour, night, rain, wind, snow, wave, under, ear, surf: [x, z], market: [x, y, z], fire: [x, y, z], boats: [{x, z, speed}] } */
  update(dt, st) {
    if (!this.on) return;
    Object.assign(this.ear, st.ear);
    const t = this.ctx.currentTime, e = this.ear, U = st.under;
    const set = (l, v, pan) => {
      l.g.gain.setTargetAtTime(v, t, 0.4);
      if (pan !== undefined) l.p.pan.setTargetAtTime(pan, t, 0.3);
    };
    this.muffle.frequency.setTargetAtTime(U ? 520 : 18000, t, 0.25);
    const swell = 0.5 + 0.5 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 1);
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    const close = 1 / (1 + (Math.max(0, e.y) / 70) ** 2);
    const s = this.hear(st.surf[0], 0, st.surf[1], 40);
    set(this.surf, (0.05 + 0.09 * swell) * (0.4 + st.wave) * (0.4 + s.g) * (U ? 0.2 : 1), s.pan);
    this.surf.f.frequency.setTargetAtTime(300 + 400 * swell, t, 0.4);
    set(this.hiss2, 0.025 * swell * swell * (0.3 + st.wave) * s.g * (U ? 0 : 1), s.pan);
    set(this.deep, U ? 0.2 : 0);
    set(this.wind, (0.02 + 0.06 * gust) * (0.3 + st.wind * 0.9) * (1.3 - close * 0.5) * (U ? 0 : 1));
    this.wind.f.frequency.setTargetAtTime(230 + 240 * gust + st.wind * 120, t, 0.5);
    set(this.fronds, (0.004 + 0.02 * gust * gust) * st.wind * (0.3 + close) * (U ? 0 : 1));
    set(this.rain, st.rain * (0.04 + 0.07 * close));
    set(this.rainLow, st.rain * 0.12);
    set(this.hushed, st.snow * (0.07 + st.wind * 0.05));
    const m = this.hear(...st.market, 26), busy = st.hour > 5 && st.hour < 13 ? 1 : st.hour > 16 && st.hour < 21 ? 0.4 : 0.05;
    set(this.crowd, 0.05 * m.g * busy * (1 - st.rain * 0.6) * (U ? 0 : 1), m.pan);
    const N = this.next, any = () => Math.random() * 1.6 - 0.8;
    for (const k in N) N[k] -= dt;
    if (N.gull <= 0) {
      // two or three cries, falling
      N.gull = 2 + Math.random() * 6;
      if (st.night < 0.5 && st.rain < 0.5 && !U) {
        const p = any(), v = 0.02 + 0.03 * close, f = 1500 + Math.random() * 500;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(f, 0.28, v, { type: 'sawtooth', to: f * 0.62, at: i * 0.32, attack: 0.03, pan: p });
      }
    }
    if (N.bird <= 0) {
      N.bird = 1 + Math.random() * 4;
      if (st.hour > 5 && st.hour < 9 && st.rain < 0.3 && !U) {
        const b = 2100 + Math.random() * 1900, p = any(), v = 0.01 + 0.02 * close;
        for (let i = 0; i < 3; i++) this.tone(b * (1 + Math.random() * 0.15), 0.1, v, { to: b * (0.8 + Math.random() * 0.6), at: i * 0.14, pan: p });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.35 + Math.random() * 0.7;
      if (st.night > 0.4 && st.rain < 0.3 && st.snow < 0.3 && !U) {
        const p = any(), f = Math.random() < 0.7 ? 4300 : 3400;
        for (let i = 0; i < 4; i++) this.tone(f, 0.04, 0.006 + 0.012 * close, { type: 'triangle', at: i * 0.06, pan: p, rev: false });
      }
    }
    if (N.frog <= 0) {
      N.frog = 1.4 + Math.random() * 4;
      if ((st.night > 0.4 || st.rain > 0.5) && st.snow < 0.2 && !U) {
        const f = 120 + Math.random() * 70, p = any();
        for (let i = 0; i < 3; i++) this.tone(f, 0.13, 0.02 * close, { type: 'square', to: f * 0.8, at: i * 0.2, attack: 0.02, pan: p });
      }
    }
    if (N.lap <= 0) {
      N.lap = 0.6 + Math.random() * 1.8;
      const h = this.hear(...st.market, 40);
      this.hiss(520 + Math.random() * 300, 0.5, 0.04 * h.g * (U ? 0.3 : 1), 'bandpass', 0, 'sea', h.pan);
    }
    if (N.voice <= 0) {
      // a call from a stall: a short rising and falling phrase
      N.voice = 0.8 + Math.random() * 2;
      if (busy > 0.3 && m.g > 0.05 && !U) {
        const f = 180 + Math.random() * 160, p = m.pan + (Math.random() - 0.5) * 0.4;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(f * (1 + (Math.random() - 0.3) * 0.3), 0.16, 0.03 * m.g, { type: 'triangle', to: f * 1.1, at: i * 0.18, attack: 0.03, pan: p, bus: 'port' });
      }
    }
    if (N.engine <= 0) {
      // the nearest boat under way putters
      N.engine = 0.32;
      let best = null, g = 0;
      for (const b of st.boats) if (Math.abs(b.speed) > 0.6) {
        const h = this.hear(b.x, 1, b.z, 22);
        if (h.g > g) (g = h.g), (best = h);
      }
      if (best && g > 0.03) for (let i = 0; i < 4; i++) this.tone(62 + Math.random() * 8, 0.06, 0.08 * g * (U ? 1.6 : 1), { type: 'square', at: i * 0.08, rev: false, pan: best.pan, bus: 'port' });
    }
    if (N.crackle <= 0) {
      N.crackle = 0.08 + Math.random() * 0.3;
      const h = this.hear(...st.fire, 16);
      if (st.night > 0.3 && st.rain < 0.3 && h.g > 0.05 && !U) this.hiss(2400 + Math.random() * 3000, 0.04, 0.05 * h.g, 'highpass', 0, 'nature', h.pan);
    }
    if (N.bubble <= 0) {
      N.bubble = 0.3 + Math.random() * 1.4;
      if (U) for (let i = 0; i < 1 + Math.floor(Math.random() * 4); i++) this.tone(300 + Math.random() * 500, 0.08, 0.04, { to: 900 + Math.random() * 500, at: i * 0.09, bus: 'sea', rev: false, pan: any() });
    }
  }
}
