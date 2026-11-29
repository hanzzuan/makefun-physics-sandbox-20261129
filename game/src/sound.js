// Tiny synthesized sound for Tumbleworks — WebAudio only, no audio files.
// Every sound is an oscillator shaped by a gain envelope, made on the spot.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Create the audio context on first user gesture; browsers require one. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.25;
  }

  /** One short tone: frequency slide, envelope, done. */
  tone(freqFrom, freqTo, duration, type = 'sine', volume = 1) {
    if (this.muted || !this.ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5 * volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  /** A soft thud when a part lands hard. */
  thud(strength = 0.5) {
    this.tone(140, 55, 0.14, 'sine', Math.min(1, 0.3 + strength));
  }

  /** A woody click when a beam or block is placed. */
  place() {
    this.tone(520, 340, 0.07, 'triangle', 0.7);
  }

  /** A bright pop when a joint is pinned. */
  pin() {
    this.tone(880, 1320, 0.09, 'sine', 0.8);
  }

  /** A rising chime when the shake test scores. */
  chime() {
    this.tone(660, 660, 0.12, 'sine', 0.7);
    setTimeout(() => this.tone(880, 880, 0.12, 'sine', 0.7), 110);
    setTimeout(() => this.tone(1320, 1320, 0.2, 'sine', 0.8), 220);
  }

  /** A low groan when a tower comes down. */
  crash() {
    this.tone(220, 40, 0.5, 'sawtooth', 0.5);
    this.tone(110, 45, 0.4, 'triangle', 0.6);
  }
}
