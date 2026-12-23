// Procedural WebAudio: a puttering kart engine that follows speed, a
// gamelan-flavoured plucked loop (pentatonic metallophone + low gong),
// and one-shot effects for drifts, boosts, items and the finish fanfare.
// Everything starts on the first user gesture; M mutes.

export const audio = {
  ctx: null, master: null, muted: false,
  engineOsc: null, engineOsc2: null, engineGain: null, engineFilter: null,
  musicTimer: 0, musicStep: 0,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch from speed.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineOsc2.frequency.value = 31;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  },

  engine(speedRatio, racing, drifting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 58 + speedRatio * 175 + (drifting ? 14 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(520 + speedRatio * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedRatio * 0.05 : 0, t, 0.09);
  },

  tone(freq, dur, { type = 'triangle', vol = 0.16, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  },

  noise(dur, { vol = 0.2, from = 900, to = 240, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  },

  click() { this.tone(880, 0.07, { type: 'square', vol: 0.06 }); },
  countBeep(final) {
    this.tone(final ? 1046 : 523, final ? 0.42 : 0.16, { type: 'square', vol: 0.14 });
  },
  pickup() {
    this.tone(784, 0.1, { vol: 0.14 });
    this.tone(1175, 0.14, { vol: 0.14, delay: 0.07 });
  },
  useItem(key) {
    if (key === 'boost' || key === 'star') this.noise(0.55, { vol: 0.22, from: 500, to: 2600 });
    else if (key === 'rocket') { this.noise(0.7, { vol: 0.2, from: 1600, to: 300 }); this.tone(1200, 0.5, { type: 'sawtooth', vol: 0.05, slideTo: 300 }); }
    else if (key === 'shield') this.tone(659, 0.3, { vol: 0.12, slideTo: 988 });
    else if (key === 'oil') this.tone(300, 0.25, { vol: 0.12, slideTo: 140 });
  },
  driftBoost(tier) { this.noise(0.4, { vol: 0.16 + tier * 0.05, from: 700, to: 2400 }); },
  bump() { this.noise(0.12, { vol: 0.18, from: 320, to: 120 }); this.tone(90, 0.14, { type: 'sine', vol: 0.22, slideTo: 55 }); },
  explosion() { this.noise(0.55, { vol: 0.32, from: 1100, to: 90 }); this.tone(70, 0.5, { type: 'sine', vol: 0.3, slideTo: 38 }); },
  spin() { this.tone(900, 0.55, { type: 'square', vol: 0.07, slideTo: 220 }); },
  shieldBreak() { this.tone(1568, 0.2, { type: 'square', vol: 0.1, slideTo: 784 }); },
  lap(final) {
    this.tone(659, 0.12, { vol: 0.13 });
    this.tone(final ? 1319 : 988, 0.22, { vol: 0.13, delay: 0.1 });
  },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, { type: 'triangle', vol: 0.17, delay: i * 0.14 }));
    this.tone(131, 1.4, { type: 'sine', vol: 0.16, delay: 0.1 });   // gong
  },

  // Gamelan-flavoured loop: metallophone plucks over a slow gong cycle.
  music(dt, playing) {
    if (!this.ctx || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
    const pattern = [4, -1, 5, 4, 2, -1, 3, 2, 4, -1, 5, 7, 5, 4, 3, -1,
                     2, -1, 3, 2, 0, -1, 2, 3, 4, -1, 3, 2, 1, -1, 2, -1];
    const step = this.musicStep % pattern.length;
    const note = pattern[step];
    if (note >= 0) {
      this.tone(scale[note], 0.5, { type: 'triangle', vol: 0.045 });
      this.tone(scale[note] * 2.76, 0.18, { type: 'sine', vol: 0.012 });  // inharmonic shimmer
    }
    if (step % 16 === 0) this.tone(130.8, 1.6, { type: 'sine', vol: 0.07 });
    if (step % 4 === 2) this.tone(196, 0.3, { type: 'sine', vol: 0.035 });
    this.musicStep++;
  },
};
