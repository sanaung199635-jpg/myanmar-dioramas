// Synthesised sound, no files. Every source is made from oscillators and filtered noise.
// Positional sources (HRTF panners) sit where they are in the town: the pagoda's bells and
// chanting on the hill, the night market's crowd and music, the river and the waterfall,
// the festival stage. The listener follows the camera, so zooming in brings them closer.
// Six buses can be mixed: city, nature, temple, weather, music, engine; a master sits on top.
// The festival and night market tunes are original pentatonic patterns.
export const MIX = ['city', 'nature', 'temple', 'weather', 'music', 'engine'];

const PENTA = [0, 2, 4, 7, 9]; // a major pentatonic scale, like much Shan and Burmese folk music
// which bus each place feeds
const ANCHOR_BUS = { pagoda: 'temple', market: 'city', river: 'nature', fall: 'nature', stage: 'music' };
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Ambience {
  constructor() {
    this.on = false;
    this.volume = 0.7;
    this.mix = { city: 0.8, nature: 1, temple: 1, weather: 1, music: 0.8, engine: 0.9 };
    this.next = { bird: 1, bell: 3, gong: 14, horn: 4, cricket: 0, chant: 0 };
    this.beat = 0;
    this.step = 0;
  }
  init() {
    const A = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.out = A.createGain();
    this.out.gain.value = 0;
    const comp = A.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.out.connect(comp).connect(A.destination);
    // a small synthetic reverb shared by everything
    const len = A.sampleRate * 2.2;
    const ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.rev = A.createConvolver();
    this.rev.buffer = ir;
    const wet = A.createGain();
    wet.gain.value = 0.28;
    this.rev.connect(wet).connect(this.out);
    this.bus = {};
    for (const k of MIX) {
      const g = (this.bus[k] = A.createGain());
      g.gain.value = this.mix[k];
      g.connect(this.out);
      g.connect(this.rev);
    }
    const n = A.createBuffer(1, A.sampleRate * 4, A.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    // positional anchors
    this.anchors = {};
    this.loops = {};
    const loop = (type, freq, q, bus, at) => {
      const s = A.createBufferSource();
      s.buffer = n;
      s.loop = true;
      const f = A.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = A.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g);
      g.connect(at ? this.anchor(at, bus) : this.bus[bus]);
      s.start(0, Math.random() * 3);
      return { f, g };
    };
    this.wind = loop('bandpass', 380, 0.6, 'weather');
    this.rain = loop('highpass', 1900, 0.3, 'weather');
    this.rainLow = loop('lowpass', 500, 0.4, 'weather');
    this.traffic = loop('lowpass', 180, 0.5, 'city');
    this.crowd = loop('bandpass', 900, 1.4, 'city', 'market');
    this.river = loop('lowpass', 700, 0.6, 'nature', 'river');
    this.fall = loop('bandpass', 1300, 0.4, 'nature', 'fall');
    // chatter: the crowd noise is wobbled by a slow random gain
    const lfo = A.createOscillator();
    lfo.frequency.value = 3.3;
    const lg = A.createGain();
    lg.gain.value = 0.25;
    lfo.connect(lg).connect(this.crowd.g.gain);
    lfo.start();
    // a held drone for monks chanting at the pagoda
    this.chant = this.drone([98, 147, 196], 'temple', 'pagoda');
    // tuk-tuk engine
    const eo = A.createOscillator();
    eo.type = 'sawtooth';
    eo.frequency.value = 40;
    const ef = A.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 260;
    const eg = A.createGain();
    eg.gain.value = 0;
    eo.connect(ef).connect(eg).connect(this.bus.engine);
    eo.start();
    this.engine = { o: eo, f: ef, g: eg };
  }
  /** a positional anchor (panner) feeding a bus */
  anchor(name, bus) {
    if (this.anchors[name]) return this.anchors[name].p;
    const A = this.ctx;
    const p = new PannerNode(A, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 25, maxDistance: 2000, rolloffFactor: 1.2 });
    p.connect(this.bus[bus || ANCHOR_BUS[name] || 'city']);
    this.anchors[name] = { p };
    return p;
  }
  /** put anchors in the world (x, y, z) and send each to its bus */
  place(spots) {
    if (!this.ctx) this.init();
    for (const [name, [x, y, z]] of Object.entries(spots)) {
      const p = this.anchor(name);
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    }
  }
  drone(freqs, bus, at) {
    const A = this.ctx;
    const g = A.createGain();
    g.gain.value = 0;
    const f = A.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700;
    for (const fr of freqs) {
      for (const det of [-4, 4]) {
        const o = A.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = fr;
        o.detune.value = det;
        o.connect(f);
        o.start();
      }
    }
    f.connect(g);
    g.connect(at ? this.anchor(at, bus) : this.bus[bus]);
    return g;
  }
  setOn(on) {
    if (!this.ctx) this.init();
    this.on = on;
    this.ctx.resume();
    this.out.gain.setTargetAtTime(on ? this.volume * 0.8 : 0, this.ctx.currentTime, 0.4);
    return on;
  }
  toggle() {
    return this.setOn(!this.on);
  }
  setVolume(v) {
    this.volume = v;
    if (this.ctx && this.on) this.out.gain.setTargetAtTime(v * 0.8, this.ctx.currentTime, 0.1);
  }
  setMix(k, v) {
    this.mix[k] = v;
    if (this.ctx) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  /** the listener stands at p and looks along f */
  listen(p, f) {
    if (!this.ctx) return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, t, 0.1);
      L.positionY.setTargetAtTime(p.y, t, 0.1);
      L.positionZ.setTargetAtTime(p.z, t, 0.1);
      L.forwardX.value = f.x;
      L.forwardY.value = f.y;
      L.forwardZ.value = f.z;
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }
  // ---- one-shots
  tone(f, dur, { type = 'sine', vol = 0.2, bus = 'temple', at = null, attack = 0.005, when = 0, partials = null, bend = 0 } = {}) {
    const A = this.ctx, t = A.currentTime + when;
    const g = A.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(at ? this.anchor(at) : this.bus[bus]);
    for (const [m, a] of partials || [[1, 1]]) {
      const o = A.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f * m, t);
      if (bend) o.frequency.exponentialRampToValueAtTime(f * m * bend, t + dur);
      const og = A.createGain();
      og.gain.value = a;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
  burst(dur, { freq = 800, q = 0.7, type = 'lowpass', vol = 0.3, bus = 'weather', at = null, when = 0, sweep = 0 } = {}) {
    const A = this.ctx, t = A.currentTime + when;
    const s = A.createBufferSource();
    s.buffer = this.noise;
    const f = A.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    f.Q.value = q;
    const g = A.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(at ? this.anchor(at) : this.bus[bus]);
    s.start(t, Math.random() * 3);
    s.stop(t + dur + 0.05);
  }
  bell(at = 'pagoda', base = 620 + Math.random() * 300) {
    if (!this.on) return;
    // small hti bells: bright inharmonic partials
    this.tone(base, 2.6, { vol: 0.08, at, partials: [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.1]] });
  }
  gong(at = 'pagoda') {
    if (!this.on) return;
    this.tone(82, 6, { vol: 0.3, at, partials: [[1, 1], [1.48, 0.5], [2.1, 0.4], [2.9, 0.2]], bend: 0.97, attack: 0.02 });
  }
  thunder(delay = 0.5, k = 1) {
    if (!this.on) return;
    this.burst(4 + k * 2, { freq: 160 + 120 * k, vol: 0.55 * k, when: delay, sweep: 0.4 });
    this.burst(0.6, { freq: 1800, type: 'bandpass', vol: 0.22 * k, when: delay });
  }
  horn(at = null) {
    if (!this.on) return;
    const f = 360 + Math.random() * 160;
    this.tone(f, 0.28, { type: 'square', vol: 0.03, bus: 'city', at, partials: [[1, 1], [1.26, 0.7]], attack: 0.01 });
    if (Math.random() < 0.5) this.tone(f, 0.22, { type: 'square', vol: 0.03, bus: 'city', at, partials: [[1, 1], [1.26, 0.7]], when: 0.36 });
  }
  splash() {
    if (!this.on) return;
    this.burst(0.5, { freq: 2600, type: 'bandpass', q: 0.6, vol: 0.25, at: 'river' });
  }
  bird() {
    const f = 2200 + Math.random() * 2200, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.15), 0.09, { type: 'sine', vol: 0.025, bus: 'nature', when: i * 0.12, bend: 1.3 + Math.random() * 0.3 });
  }
  // ---- music: festival (drums, gongs, a bamboo xylophone) and a softer night market tune
  music(dt, fest, market) {
    const tempo = fest > 0.05 ? this.tempo || 120 : 92;
    const level = Math.max(fest, market * 0.5);
    if (level < 0.03) return;
    this.beat += (dt * tempo) / 60 * 2; // eighth notes
    while (this.beat >= 1) {
      this.beat -= 1;
      const s = this.step++ % 32;
      const at = fest > 0.05 ? 'stage' : 'market';
      const v = level;
      // melody: an original pentatonic line, phrase by phrase
      const phrase = [0, 2, 4, 2, 3, 4, 3, 1, 0, 1, 2, 4, 3, 2, 1, 0];
      if (s % 2 === 0) {
        const deg_ = phrase[(s / 2 + Math.floor(this.step / 32) * 3) % 16];
        const oct = s % 8 === 6 ? 12 : 0;
        const note = 67 + PENTA[deg_] + oct;
        this.tone(midi(note), 0.5, { type: 'triangle', vol: 0.07 * v, at, partials: [[1, 1], [3.9, 0.15], [9.8, 0.05]] });
      }
      if (fest > 0.05) {
        // long drum (oo-zi) and cymbals
        if (s % 4 === 0) this.tone(70, 0.35, { vol: 0.35 * v, at, bend: 0.6, attack: 0.002 });
        if (s % 8 === 3 || s % 8 === 6) this.tone(140, 0.2, { vol: 0.16 * v, at, bend: 0.7, attack: 0.002 });
        if (s % 2 === 1) this.burst(0.08, { freq: 7000, type: 'highpass', vol: 0.06 * v, at });
        if (s === 0) this.tone(196, 1.6, { vol: 0.08 * v, at, partials: [[1, 1], [2.4, 0.4], [3.8, 0.2]] });
      } else if (s % 8 === 0) this.tone(98, 0.4, { vol: 0.06 * v, at, bend: 0.8 });
    }
  }
  /** st: { night, rain, wind, storm, fest, market, drive, speed, day } */
  update(dt, st) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime, set = (p, v, r = 0.5) => p.setTargetAtTime(v, t, r);
    set(this.wind.g.gain, 0.04 + st.wind * 0.12);
    set(this.wind.f.frequency, 280 + st.wind * 420);
    set(this.rain.g.gain, st.rain * 0.16);
    set(this.rainLow.g.gain, st.rain * 0.22 + st.storm * 0.15);
    set(this.traffic.g.gain, 0.06 * (1 - st.night * 0.6));
    set(this.crowd.g.gain, 0.08 + st.market * 0.32 + st.fest * 0.2);
    set(this.river.g.gain, 0.26 + st.flow * 0.2);
    set(this.fall.g.gain, 0.22);
    set(this.chant.gain, st.chant * 0.012);
    set(this.engine.g.gain, st.drive ? 0.05 + Math.abs(st.speed) * 0.006 : 0, 0.15);
    set(this.engine.o.frequency, 34 + Math.abs(st.speed) * 5.5, 0.15);
    set(this.engine.f.frequency, 220 + Math.abs(st.speed) * 40, 0.15);
    const N = this.next;
    for (const k in N) N[k] -= dt;
    if (N.bird < 0) {
      N.bird = 1.2 + Math.random() * 4;
      if (st.night < 0.4 && st.rain < 0.4) this.bird();
    }
    if (N.cricket < 0) {
      N.cricket = 0.35 + Math.random() * 0.4;
      if (st.night > 0.5 && st.rain < 0.3) for (let i = 0; i < 3; i++) this.tone(4300 + Math.random() * 300, 0.04, { vol: 0.012, bus: 'nature', when: i * 0.06 });
    }
    if (N.bell < 0) {
      N.bell = 1.5 + Math.random() * 3.5;
      this.bell('pagoda');
    }
    if (N.gong < 0) {
      N.gong = 25 + Math.random() * 30;
      this.gong();
    }
    if (N.horn < 0) {
      N.horn = 3 + Math.random() * 9;
      this.horn();
    }
    this.music(dt, st.fest, st.market);
  }
}
