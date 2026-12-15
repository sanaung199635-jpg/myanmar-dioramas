// Synthesised ambience (Web Audio, no files): highland wind, birds, crickets, rain and thunder,
// temple bells and gong, balloon burners, festival drums and firework booms.
// Four buses (nature, temple, fest, weather) can be mixed; a master volume sits on top.
export const MIX = ['nature', 'temple', 'fest', 'weather'];

export class Ambience {
  constructor() {
    this.on = false;
    this.volume = 0.7;
    this.mix = { nature: 1, temple: 1, fest: 1, weather: 1 };
    this.st = { night: 0, rain: 0, wind: 1, snow: 0, fest: 0 };
    this.next = { bird: 0, bell: 2, gong: 8, cricket: 0, drum: 0 };
    this.beat = 0;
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
    this.bus = {};
    this.wet = {};
    this.rev = A.createConvolver();
    this.rev.buffer = ir;
    const wet = A.createGain();
    wet.gain.value = 0.35;
    this.rev.connect(wet).connect(this.out);
    for (const k of MIX) {
      const g = (this.bus[k] = A.createGain());
      g.gain.value = this.mix[k];
      g.connect(this.out);
      const w = (this.wet[k] = A.createGain());
      w.gain.value = this.mix[k];
      w.connect(this.rev);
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
    this.wind = loop('bandpass', 320, 0.7, 'nature');
    this.rain = loop('highpass', 1800, 0.3, 'weather');
    this.rainLow = loop('lowpass', 420, 0.3, 'weather');
  }
  /** start or stop; returns whether it is now playing */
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
    if (!this.ctx) return;
    this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
    this.wet[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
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
    if (rev) p.connect(this.wet[bus]);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  hiss(freq, dur, vol, type = 'lowpass', at = 0, bus = 'fest', attack = 0.02) {
    const A = this.ctx, t = A.currentTime + at;
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bus[bus]);
    g.connect(this.wet[bus]);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }
  burner() {
    if (this.on) this.hiss(700, 1.6, 0.16, 'bandpass');
  }
  boom() {
    if (!this.on) return;
    this.tone(120, 0.9, 0.4, { to: 34, bus: 'fest' });
    this.hiss(900, 1.1, 0.2);
    for (let i = 0; i < 9; i++) this.hiss(4200, 0.07, 0.05, 'highpass', 0.35 + Math.random() * 0.9);
  }
  /** the big temple bell, struck three times */
  bell() {
    if (!this.on) return;
    for (let k = 0; k < 3; k++)
      for (const [m, v] of [[1, 0.24], [2.4, 0.11], [3.1, 0.07], [4.9, 0.04], [6.7, 0.02]]) this.tone(196 * m, 7 / Math.sqrt(m), v, { attack: 0.008, at: k * 1.9 });
  }
  /** a rolling clap of thunder, after the flash */
  thunder(delay = 0.6, power = 1) {
    if (!this.on) return;
    this.hiss(160, 3.6 * power, 0.32 * power, 'lowpass', delay, 'weather', 0.06);
    this.hiss(70, 4.4, 0.4 * power, 'lowpass', delay + 0.1, 'weather', 0.3);
    this.tone(55, 2.4, 0.18 * power, { to: 30, at: delay, attack: 0.05, bus: 'weather' });
  }
  /** a sky lantern lifting off: a soft paper whoosh and a small chime */
  lantern() {
    if (!this.on) return;
    this.hiss(1200, 1.4, 0.06, 'bandpass', 0, 'fest', 0.3);
    this.tone(1760, 1.8, 0.025, { at: 0.2, pan: Math.random() - 0.5 });
  }
  update(dt, st) {
    this.st = st;
    if (!this.on) return;
    const t = this.ctx.currentTime;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    this.wind.g.gain.setTargetAtTime(0.05 + 0.09 * gust * (0.5 + st.wind * 0.6), t, 0.4);
    this.wind.f.frequency.setTargetAtTime(240 + 260 * gust + st.snow * 160, t, 0.5);
    this.rain.g.gain.setTargetAtTime(st.rain * 0.09, t, 0.5);
    this.rainLow.g.gain.setTargetAtTime(st.rain * 0.12, t, 0.5);
    const N = this.next;
    for (const k in N) N[k] -= dt;
    const pan = () => Math.random() * 1.6 - 0.8;
    if (N.bird <= 0) {
      N.bird = 0.8 + Math.random() * 3.5;
      if (st.night < 0.5 && st.rain < 0.3 && st.snow < 0.4) {
        const b = 2100 + Math.random() * 1900, p = pan(), c = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < c; i++) this.tone(b * (1 + Math.random() * 0.15), 0.1, 0.035, { to: b * (0.8 + Math.random() * 0.6), at: i * 0.14, pan: p, bus: 'nature' });
      }
    }
    if (N.cricket <= 0) {
      N.cricket = 0.5 + Math.random() * 0.8;
      if (st.night > 0.5 && st.rain < 0.3 && st.snow < 0.3) {
        const p = pan();
        for (let i = 0; i < 4; i++) this.tone(4300, 0.04, 0.014, { type: 'triangle', at: i * 0.06, pan: p, rev: false, bus: 'nature' });
      }
    }
    if (N.bell <= 0) {
      // little hti bells stirred by the wind
      N.bell = 1.2 + Math.random() * 4;
      const p = pan();
      for (let i = 0; i < 3; i++) this.tone([1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)], 1.6, 0.022, { at: i * (0.1 + Math.random() * 0.2), pan: p });
    }
    if (N.gong <= 0) {
      N.gong = 22 + Math.random() * 16;
      for (const [m, v] of [[1, 0.2], [2.02, 0.1], [2.76, 0.07], [4.1, 0.04], [5.4, 0.025]]) this.tone(132 * m, 6.5 / Math.sqrt(m), v, { attack: 0.012 });
    }
    if (N.drum <= 0) {
      N.drum = 0.23;
      if (st.fest > 0.4) {
        // Shan long drum, small gongs and cymbals in a rolling 16-step pattern
        const s = this.beat++ % 16;
        if ('x..x..x.x..x.xx.'[s] === 'x') this.tone(150, 0.32, 0.22, { to: 62, bus: 'fest' });
        if ('..x...x...x...x.'[s] === 'x') this.hiss(6500, 0.12, 0.045, 'highpass');
        if (s % 4 === 0) this.tone([294, 330, 392, 440][(this.beat >> 4) % 4], 0.9, 0.06, { type: 'triangle', bus: 'fest' });
      }
    }
  }
}
