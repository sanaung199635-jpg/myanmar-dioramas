// Sound, all synthesised: a slow original melody on a plucked harp-like voice over a soft
// drone (Burmese-style pentatonic), plus wind, sea and rain that follow the weather and zoom.
export class Sound {
  constructor() {
    this.on = false;
    this.ctx = null;
    this.vol = +(localStorage.getItem('mm-map-vol') ?? 0.6);
    this.next = 0;
    this.step = 0;
  }
  init() {
    if (this.ctx) return;
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = C.createGain();
    this.master.gain.value = 0;
    this.master.connect(C.destination);
    this.music = C.createGain();
    this.music.gain.value = 0.55;
    const rev = C.createConvolver();
    const len = C.sampleRate * 2.6, ir = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.4;
    }
    rev.buffer = ir;
    const wet = C.createGain();
    wet.gain.value = 0.35;
    this.music.connect(this.master);
    this.music.connect(rev).connect(wet).connect(this.master);
    // noise beds: wind, surf, rain
    const nb = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), nd = nb.getChannelData(0);
    let b = 0;
    for (let i = 0; i < nd.length; i++) {
      b = 0.985 * b + 0.015 * (Math.random() * 2 - 1);
      nd[i] = b * 6;
    }
    const bed = (freq, q, type = 'lowpass') => {
      const s = C.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      const f = C.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = C.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.master);
      s.start();
      return g;
    };
    this.wind = bed(500, 0.6);
    this.surf = bed(300, 0.8);
    const rb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), rd = rb.getChannelData(0);
    for (let i = 0; i < rd.length; i++) rd[i] = Math.random() * 2 - 1;
    const rs = C.createBufferSource();
    rs.buffer = rb;
    rs.loop = true;
    const rf = C.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.value = 1800;
    this.rain = C.createGain();
    this.rain.gain.value = 0;
    rs.connect(rf).connect(this.rain).connect(this.master);
    rs.start();
    // drone
    this.drone = C.createGain();
    this.drone.gain.value = 0.05;
    for (const f of [110, 164.8]) {
      const o = C.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(this.drone);
      o.start();
    }
    this.drone.connect(this.music);
  }
  toggle() {
    this.init();
    this.on = !this.on;
    this.ctx.resume();
    this.master.gain.setTargetAtTime(this.on ? this.vol : 0, this.ctx.currentTime, 0.4);
    return this.on;
  }
  setVolume(v) {
    this.vol = v;
    localStorage.setItem('mm-map-vol', v);
    if (this.on) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2);
  }
  pluck(freq, when, gain = 0.18) {
    const C = this.ctx;
    const o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), f = C.createBiquadFilter();
    o.type = 'triangle';
    o2.type = 'sine';
    o.frequency.value = freq;
    o2.frequency.value = freq * 2.003;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 8, when);
    f.frequency.exponentialRampToValueAtTime(freq * 1.5, when + 1.2);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, when + 2.2);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(this.music);
    o.start(when);
    o2.start(when);
    o.stop(when + 2.4);
    o2.stop(when + 2.4);
  }
  thunder() {
    if (!this.on) return;
    const C = this.ctx, t = C.currentTime + 0.3 + Math.random();
    const s = C.createBufferSource();
    const b = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), d = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) {
      v = 0.99 * v + 0.01 * (Math.random() * 2 - 1);
      d[i] = v * 10 * (1 - i / d.length) ** 2;
    }
    s.buffer = b;
    const g = C.createGain();
    g.gain.value = 0.7;
    s.connect(g).connect(this.master);
    s.start(t);
  }
  update(dt, { night, rain, wind, sea }) {
    if (!this.on || !this.ctx) return;
    const C = this.ctx, now = C.currentTime;
    this.wind.gain.setTargetAtTime(0.04 + wind * 0.1, now, 0.6);
    this.surf.gain.setTargetAtTime(sea * 0.12, now, 0.6);
    this.rain.gain.setTargetAtTime(rain * 0.12, now, 0.6);
    // the melody: D pentatonic, phrases of eight, slower at night
    if (this.next < now + 0.2) {
      const scale = [146.8, 164.8, 185, 220, 246.9, 293.7, 329.6, 370, 440, 493.9];
      const phrase = [5, 4, 2, 4, 5, 7, 6, 5, 3, 2, 0, 2, 3, 4, 2, 1];
      const k = phrase[this.step % phrase.length] + (Math.floor(this.step / 16) % 2 ? 1 : 0);
      const beat = night > 0.5 ? 0.75 : 0.55;
      const t = Math.max(now, this.next);
      if (this.step % 8 !== 7) this.pluck(scale[Math.min(9, k)], t, 0.14);
      if (this.step % 4 === 0) this.pluck(scale[k % 5] / 2, t, 0.08);
      this.next = t + beat * (this.step % 8 === 3 ? 1.5 : 1);
      this.step++;
    }
  }
}
