export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = true;
    this._lastShot = 0;
    this._lastBoom = 0;
    this._nextMusic = 0;
    this.step = 0;
  }

  ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type, gain, slide = 0) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, gain) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  shoot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastShot < 0.045) return;
    this._lastShot = now;
    this.tone(940, 0.03, 'square', 0.018);
  }

  boom(big = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastBoom < 0.04) return;
    this._lastBoom = now;
    this.noise(big ? 0.18 : 0.07, big ? 0.08 : 0.04);
    this.tone(big ? 90 : 180, big ? 0.2 : 0.06, 'sawtooth', big ? 0.04 : 0.02, big ? -40 : -80);
  }

  geom(mult) {
    const f = 520 + Math.min(48, mult) * 18;
    this.tone(f, 0.045, 'square', 0.02);
  }

  hurt() {
    this.tone(220, 0.22, 'sawtooth', 0.05, -160);
    this.noise(0.15, 0.05);
  }

  super() {
    this.tone(180, 0.28, 'sawtooth', 0.04, 400);
    this.noise(0.12, 0.04);
  }

  gate() {
    this.tone(660, 0.08, 'square', 0.03, 220);
  }

  ui() {
    this.tone(740, 0.05, 'square', 0.02);
  }

  tickMusic(nowSec) {
    if (!this.musicOn || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (t < this._nextMusic) return;
    this._nextMusic = t + 0.17;
    const scale = [98, 116.5, 146.8, 174.6, 220];
    const f = scale[this.step % scale.length] * (this.step % 16 === 0 ? 0.5 : 1);
    this.tone(f, 0.14, 'sine', 0.012);
    if (this.step % 2 === 0) this.noise(0.018, 0.008);
    this.step += 1;
    void nowSec;
  }
}
