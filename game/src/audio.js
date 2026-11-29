// audio.js — synthesized sound effects, no audio files.
// One job: tiny WebAudio blips. Everything is guarded: no gesture or no
// audio device must never break the game.

export class AudioSys {
  constructor() {
    this.ctx = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch { /* no audio available */ }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  }

  noise(dur, vol) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch { /* ignore */ }
  }

  play(name) {
    this.ensure();
    if (!this.ctx || this.ctx.state === 'suspended') {
      if (this.ctx) this.ctx.resume().catch(() => {});
      return;
    }
    if (name === 'click') this.tone(660, 0.06, 'square', 0.06);
    else if (name === 'snap') { this.noise(0.12, 0.25); this.tone(180, 0.12, 'sawtooth', 0.1, 60); }
    else if (name === 'impact') this.tone(90, 0.1, 'sine', 0.14, 45);
    else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.12), i * 110));
    else if (name === 'lose') [330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'sawtooth', 0.07), i * 140));
  }
}
