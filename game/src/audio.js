// Sunset Strikers — every sound is synthesized with WebAudio, no audio files.
// The bank stays silent until the first user gesture unlocks the audio context,
// and every method guards itself so a blocked context can never break the game.

export class SoundBank {
  constructor() {
    this.context = null;
    this.unlocked = false;
  }

  /** Call from any user gesture (click, keydown) to allow sound. */
  unlock() {
    if (this.unlocked) return;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.unlocked = true;
    } catch {
      this.context = null;
    }
  }

  resume() {
    if (this.context && this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }
  }

  // A short low thump for a kick or a pass.
  kick(power = 1) {
    this.blip({
      type: 'sine',
      from: 150 + 60 * power,
      to: 55,
      seconds: 0.12,
      gain: 0.25 + 0.2 * power,
    });
  }

  // Two-tone referee whistle: one blast for kickoff, three for full time.
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const at = i * 0.28;
      this.tone({ freq: 2350, at, seconds: 0.2, gain: 0.12 });
      this.tone({ freq: 2480, at: at + 0.02, seconds: 0.18, gain: 0.06 });
    }
  }

  // A rising cheer swell for a goal: filtered noise plus a happy arpeggio.
  cheer() {
    this.noise({ seconds: 1.4, gain: 0.16, from: 900, to: 2400 });
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      this.tone({ freq, at: 0.08 * i, seconds: 0.22, gain: 0.1 });
    });
  }

  // A soft click for menu buttons and the restart.
  click() {
    this.blip({ type: 'triangle', from: 700, to: 500, seconds: 0.06, gain: 0.12 });
  }

  tone({ freq, at = 0, seconds = 0.15, gain = 0.1 }) {
    const ctx = this.context;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t0);
      amp.gain.setValueAtTime(0, t0);
      amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch {
      // Sound is garnish; never let it break the match.
    }
  }

  blip({ type = 'sine', from = 200, to = 80, seconds = 0.1, gain = 0.2 }) {
    const ctx = this.context;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch {
      // Sound is garnish; never let it break the match.
    }
  }

  noise({ seconds = 1, gain = 0.12, from = 800, to = 2000 }) {
    const ctx = this.context;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime;
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(from, t0);
      filter.frequency.linearRampToValueAtTime(to, t0 + seconds);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      source.connect(filter).connect(amp).connect(ctx.destination);
      source.start(t0);
    } catch {
      // Sound is garnish; never let it break the match.
    }
  }
}
