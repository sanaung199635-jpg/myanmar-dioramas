// Synthesised spatial ambience (Web Audio, no files): the rush of the two rivers and the roar of the
// N'Mai rapids, the waterfalls, wind in the pines, birds at dawn, cicadas by day, crickets and
// frogs at night, hornbills calling, the murmur of the market, motorbikes, a temple bell, rain and
// thunder. The Manau music is made here too, note by note: the great drums on every step, gongs,
// cymbals and a bamboo pipe, all of it original. The train: its horn, its engine, the clack of its
// wheels and the station's chime. Located sounds are panned and faded by their distance from the
// camera's ear, and each family of sounds has its own volume.
export const MIX = ['river', 'nature', 'town', 'music', 'weather'];
export class Ambience {
  constructor() {
    this.on = false;
    this.vol = 0.7;
    this.next = { cricket: 0, frog: 3, bird: 2, cicada: 1, hornbill: 12, voice: 1, engine: 0.5, bell: 25, clack: 0, beat: 0 };
    this.mix = Object.fromEntries(MIX.map((k) => [k, 1]));
    this.ear = { x: 0, y: 60, z: 0, rx: 1, rz: 0 };
    this.step = 0;
  }
  init() {
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.out = A.createGain();
    this.out.gain.value = 0;
    this.out.connect(A.destination);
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
    this.flow = loop('lowpass', 700, 0.5, 'river'); // the broad rush of the river
    this.rapid = loop('bandpass', 1600, 0.5, 'river'); // white water in the gorge
    this.fall = loop('bandpass', 900, 0.4, 'river'); // the waterfalls
    this.wind = loop('bandpass', 300, 0.7, 'nature');
    this.pines = loop('highpass', 2600, 0.2, 'nature');
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
    this.hushed = loop('lowpass', 260, 0.4, 'weather');
    this.crowd = loop('bandpass', 700, 1.2, 'town');
    this.motor = loop('lowpass', 120, 2, 'town'); // the train's diesel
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
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'river', pan = 0, q = 0.6) {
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
  plash(x, z, v = 0.3) {
    const h = this.hear(x, 0, z, 40);
    this.hiss(1400, 0.5, v * 0.5 * h.g, 'bandpass', 0, 'river', h.pan);
    this.tone(420 + Math.random() * 200, 0.12, v * 0.2 * h.g, { to: 900, pan: h.pan, bus: 'river' });
  }
  thunder(far = 0.5) {
    const d = 0.3 + far * 1.4;
    this.hiss(90, 4.5, 0.5 * (1.2 - far * 0.6), 'lowpass', d, 'weather', Math.random() - 0.5);
    this.hiss(260, 1.2, 0.25 * (1 - far * 0.7), 'lowpass', d, 'weather');
  }
  /** a clear little chime: a stone picked up, a jade found */
  chime(high = 1) {
    for (const [f, a] of [[1568, 0], [2093, 0.12], [2637, 0.24]]) this.tone(f * high, 1.4, 0.05, { at: a, bus: 'nature' });
  }
  /** a pebble knocked against another */
  click() {
    this.tone(1800 + Math.random() * 600, 0.05, 0.05, { type: 'triangle', to: 1200, bus: 'nature', rev: false });
    this.tone(2600, 0.04, 0.03, { at: 0.07, type: 'triangle', bus: 'nature', rev: false });
  }
  /** a diesel horn: two notes held together */
  horn(x, y, z) {
    const h = this.hear(x, y, z, 120);
    for (const f of [311, 370, 466]) this.tone(f, 1.3, 0.04 * h.g, { type: 'sawtooth', attack: 0.06, pan: h.pan, bus: 'town' });
  }
  /** the station's chime before an announcement, and a voice that reads it */
  announce(x, z) {
    const h = this.hear(x, 4, z, 60);
    [659, 523, 784, 659].forEach((f, i) => this.tone(f, 0.9, 0.05 * h.g, { at: i * 0.36, pan: h.pan, bus: 'town' }));
    for (let i = 0; i < 9; i++) this.tone(170 + Math.random() * 90, 0.17, 0.025 * h.g, { type: 'triangle', at: 1.8 + i * 0.2 + (i > 4 ? 0.3 : 0), to: 200 + Math.random() * 60, attack: 0.03, pan: h.pan, bus: 'town' });
  }
  /** an elephant's call */
  trumpet(x, z) {
    const h = this.hear(x, 3, z, 70);
    this.tone(520, 0.9, 0.07 * h.g, { type: 'sawtooth', to: 760, attack: 0.08, pan: h.pan });
    this.tone(260, 0.9, 0.04 * h.g, { type: 'square', to: 380, attack: 0.08, pan: h.pan });
  }
  // ---------------------------------------------------------------- the Manau music
  drum(v, pan) {
    this.tone(62, 0.55, 0.22 * v, { to: 44, pan, bus: 'music', attack: 0.002 });
    this.tone(124, 0.18, 0.06 * v, { to: 80, pan, bus: 'music', attack: 0.002 });
    this.hiss(300, 0.12, 0.05 * v, 'lowpass', 0, 'music', pan);
  }
  gong(v, pan, f = 196) {
    // a bossed gong: a low note, its inharmonic partners, a slow beat between them
    for (const [m, a] of [[1, 0.06], [1.48, 0.025], [2.76, 0.015], [1.01, 0.04]]) this.tone(f * m, 2.6, a * v, { pan, bus: 'music', attack: 0.004 });
  }
  cymbal(v, pan) {
    this.hiss(7000, 0.35, 0.04 * v, 'highpass', 0, 'music', pan, 0.4);
  }
  pipe(f, dur, v, pan, at = 0) {
    this.tone(f, dur, 0.035 * v, { type: 'triangle', at, attack: 0.04, pan, bus: 'music' });
    this.tone(f * 2, dur, 0.008 * v, { at, attack: 0.04, pan, bus: 'music' });
  }
  /** one step of the dance: called on every beat */
  beat(st) {
    const m = this.hear(...st.manau, 70), v = m.g * (st.fest ? 1.3 : 0.8), pan = m.pan, k = this.step++;
    if (v < 0.01) return;
    this.drum(v, pan);
    if (k % 2 === 1) this.cymbal(v, pan);
    if (k % 4 === 0) this.gong(v, pan, 196);
    if (k % 8 === 6) this.gong(v * 0.8, pan, 262);
    // a pentatonic tune on the pipe, eight steps long, made for this scene
    const tune = [392, 440, 523, 440, 392, 330, 392, 294, 330, 392, 440, 392, 330, 294, 262, 294];
    const n = tune[k % 16];
    if (k % 2 === 0) this.pipe(n, 0.8, v, pan);
  }
  /** st: { hour, night, rain, wind, snow, ear, river: { d, rapid }, falls: [[x,y,z]], market, pagoda, manau, dance, beat, fest, train: {x,y,z,v,on}, cars } */
  update(dt, st) {
    if (!this.on) return;
    Object.assign(this.ear, st.ear);
    const t = this.ctx.currentTime, e = this.ear;
    const set = (l, v, pan) => {
      l.g.gain.setTargetAtTime(v, t, 0.4);
      if (pan !== undefined) l.p.pan.setTargetAtTime(pan, t, 0.3);
    };
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    const close = 1 / (1 + (Math.max(0, e.y) / 70) ** 2);
    // the rivers: loud near the water, louder still by the rapids; more water in the rain
    const rv = st.river, near = 1 / (1 + (rv.d / 22) ** 2), wet = 1 + st.rain * 0.6;
    set(this.flow, (0.03 + 0.1 * near) * wet * (0.5 + st.flow * 0.5), rv.pan);
    this.flow.f.frequency.setTargetAtTime(500 + 300 * st.flow, t, 0.5);
    set(this.rapid, 0.06 * near * rv.rapid * wet * (0.5 + st.flow * 0.5), rv.pan);
    let fg = 0, fp = 0;
    for (const f of st.falls) {
      const h = this.hear(...f, 30);
      if (h.g > fg) (fg = h.g), (fp = h.pan);
    }
    set(this.fall, 0.08 * fg * wet * (1 - st.ice * 0.7), fp);
    set(this.wind, (0.02 + 0.06 * gust) * (0.3 + st.wind * 0.9) * (1.3 - close * 0.5));
    this.wind.f.frequency.setTargetAtTime(230 + 240 * gust + st.wind * 120, t, 0.5);
    set(this.pines, (0.004 + 0.02 * gust * gust) * st.wind * (0.3 + close));
    set(this.rain, st.rain * (0.04 + 0.07 * close));
    set(this.rainLow, st.rain * 0.12);
    set(this.hushed, st.snow * (0.07 + st.wind * 0.05));
    const m = this.hear(...st.market, 26), busy = st.hour > 5 && st.hour < 13 ? 1 : st.hour > 16 && st.hour < 22 ? 0.6 : 0.05;
    set(this.crowd, 0.05 * m.g * busy * (1 - st.rain * 0.6), m.pan);
    const tr = st.train, th = this.hear(tr.x, tr.y, tr.z, 40);
    set(this.motor, tr.on ? (0.03 + Math.min(1, tr.v / 5) * 0.08) * th.g : 0, th.pan);
    this.motor.f.frequency.setTargetAtTime(90 + tr.v * 18, t, 0.3);
    const N = this.next, any = () => Math.random() * 1.6 - 0.8;
    for (const k in N) N[k] -= dt;
    // the clack of the wheels over the rail joints
    if (tr.on && tr.v > 0.5 && N.clack <= 0) {
      N.clack = 7.5 / tr.v;
      for (let i = 0; i < 2; i++) this.tone(180, 0.05, 0.05 * th.g, { type: 'square', at: i * 0.11, to: 120, rev: false, pan: th.pan, bus: 'town' });
    }
    if (N.bird <= 0) {
      N.bird = 0.6 + Math.random() * 3;
      const dawn = st.hour > 5 && st.hour < 9.5 ? 1 : st.hour > 9.5 && st.hour < 17.5 ? 0.3 : 0;
      if (dawn && Math.random() < dawn && st.rain < 0.4) {
        const b = 2100 + Math.random() * 1900, p = any(), v = 0.012 + 0.02 * close;
        for (let i = 0; i < 3; i++) this.tone(b * (1 + Math.random() * 0.15), 0.1, v, { to: b * (0.8 + Math.random() * 0.6), at: i * 0.14, pan: p });
      }
    }
    if (N.cicada <= 0) {
      N.cicada = 4 + Math.random() * 6;
      if (st.hour > 9 && st.hour < 17.5 && st.rain < 0.3 && st.snow < 0.2) {
        const p = any(), v = 0.006 + 0.008 * close;
        for (let i = 0; i < 26; i++) this.tone(5200 + Math.sin(i) * 200, 0.08, v * Math.sin((i / 26) * Math.PI), { type: 'sawtooth', at: i * 0.08, pan: p, rev: false });
      }
    }
    if (N.hornbill <= 0) {
      N.hornbill = 14 + Math.random() * 20;
      if (st.night < 0.4 && st.rain < 0.3) {
        const p = any();
        for (let i = 0; i < 3; i++) this.tone(330, 0.22, 0.03, { type: 'square', to: 260, at: i * 0.45, attack: 0.02, pan: p });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.35 + Math.random() * 0.7;
      if (st.night > 0.4 && st.rain < 0.3 && st.snow < 0.3) {
        const p = any(), f = Math.random() < 0.7 ? 4300 : 3400;
        for (let i = 0; i < 4; i++) this.tone(f, 0.04, 0.006 + 0.012 * close, { type: 'triangle', at: i * 0.06, pan: p, rev: false });
      }
    }
    if (N.frog <= 0) {
      N.frog = 1.4 + Math.random() * 4;
      if ((st.night > 0.4 || st.rain > 0.5) && st.snow < 0.2) {
        const f = 120 + Math.random() * 70, p = any();
        for (let i = 0; i < 3; i++) this.tone(f, 0.13, 0.02 * close, { type: 'square', to: f * 0.8, at: i * 0.2, attack: 0.02, pan: p });
      }
    }
    if (N.voice <= 0) {
      N.voice = 0.8 + Math.random() * 2;
      if (busy > 0.3 && m.g > 0.05) {
        const f = 180 + Math.random() * 160, p = m.pan + (Math.random() - 0.5) * 0.4;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(f * (1 + (Math.random() - 0.3) * 0.3), 0.16, 0.03 * m.g, { type: 'triangle', to: f * 1.1, at: i * 0.18, attack: 0.03, pan: p, bus: 'town' });
      }
    }
    if (N.engine <= 0) {
      // the nearest motorbike or boat engine putters
      N.engine = 0.3;
      let best = null, g = 0;
      for (const b of st.engines) {
        const h = this.hear(b.x, 1, b.z, 18);
        if (h.g > g) (g = h.g), (best = h);
      }
      if (best && g > 0.03) for (let i = 0; i < 4; i++) this.tone(70 + Math.random() * 10, 0.05, 0.06 * g, { type: 'square', at: i * 0.07, rev: false, pan: best.pan, bus: 'town' });
    }
    if (N.bell <= 0) {
      N.bell = 30 + Math.random() * 40;
      const h = this.hear(...st.pagoda, 60);
      if (h.g > 0.03) for (let i = 0; i < 3; i++) this.tone(880, 2.4, 0.03 * h.g, { at: i * 1.4, pan: h.pan, bus: 'town' }), this.tone(1320, 1.6, 0.012 * h.g, { at: i * 1.4, pan: h.pan, bus: 'town' });
    }
    // the dance: a beat for every step
    if (st.dance && st.beat !== this.lastBeat) {
      if (this.lastBeat !== undefined && Math.floor(st.beat * 2) !== Math.floor(this.lastBeat * 2)) this.beat(st);
      this.lastBeat = st.beat;
    }
  }
}
