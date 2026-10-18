export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.settings = { volume: 0.55, music: 0.3 };
    this.musicTimer = 0;
    this.notes = [110, 130.81, 164.81, 146.83, 110, 98, 130.81, 82.41];
    this.note = 0;
  }
  get settings() {
    return this._settings;
  }
  set settings(value) {
    this._settings = value;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(value.volume, this.ctx.currentTime, 0.03);
  }
  unlock() {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (!this.master) {
        this.master = this.ctx.createGain();
        this.master.gain.value = this.settings.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {}
  }
  tone(freq, duration = 0.12, type = 'sine', gain = 0.15, slide = 0, music = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      now = c.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), now + duration);
    g.gain.setValueAtTime(Math.max(0.0001, gain * (music ? this.settings.music : 1)), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    o.connect(g);
    g.connect(this.master || c.destination);
    o.start(now);
    o.stop(now + duration);
  }
  play(name) {
    switch (name) {
      case 'rail':
        this.tone(190, 0.14, 'sawtooth', 0.12, 35);
        break;
      case 'plasma':
        this.tone(500, 0.12, 'square', 0.055, 120);
        break;
      case 'missile':
      case 'guided':
        this.tone(80, 0.4, 'sawtooth', 0.2, 23);
        break;
      case 'superrail':
        this.tone(680, 0.25, 'sawtooth', 0.13, 50);
        break;
      case 'tractor':
        this.tone(170, 0.09, 'sine', 0.09, 260);
        break;
      case 'pickup':
        this.tone(660, 0.15, 'sine', 0.15, 1100);
        break;
      case 'damage':
        this.tone(100, 0.2, 'triangle', 0.22, 30);
        break;
      case 'kill':
        this.tone(180, 0.2, 'sawtooth', 0.08, 28);
        break;
      case 'portal':
        this.tone(220, 0.8, 'sine', 0.2, 880);
        break;
      case 'empty':
        this.tone(65, 0.04, 'square', 0.06);
        break;
      case 'enemy':
        this.tone(280, 0.15, 'triangle', 0.08, 80);
        break;
    }
  }
  update(dt, active) {
    if (!active || !this.settings.music) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 1.5;
      const n = this.notes[this.note++ % this.notes.length];
      this.tone(n, 2.5, 'sine', 0.14, 0, true);
      this.tone(n * 2, 1.7, 'triangle', 0.025, 0, true);
    }
  }
}
