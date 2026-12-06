// Sounds: tiny WebAudio bleeps, no audio files. Silent until the first gesture.
export class Sound {
  constructor() {
    this.muted = false;
    this.context = null;
  }

  /** Create the audio context on first use (browsers require a gesture first). */
  ensure() {
    if (this.context || this.muted) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
    } catch {
      this.context = null;
    }
  }

  tone(frequency, seconds, type = 'sine', volume = 0.08, when = 0) {
    if (this.muted || !this.context) return;
    try {
      const start = this.context.currentTime + when;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  /** A tile picked. */
  pick() {
    this.ensure();
    this.tone(520, 0.07, 'triangle', 0.05);
  }

  /** A word accepted: a little rising arpeggio. */
  accept() {
    this.ensure();
    this.tone(523, 0.09, 'triangle', 0.08);
    this.tone(659, 0.09, 'triangle', 0.08, 0.07);
    this.tone(784, 0.14, 'triangle', 0.09, 0.14);
  }

  /** A word rejected: a low buzz. */
  reject() {
    this.ensure();
    this.tone(140, 0.16, 'sawtooth', 0.05);
  }

  /** A round's target reached. */
  target() {
    this.ensure();
    this.tone(880, 0.12, 'sine', 0.09);
    this.tone(1174, 0.2, 'sine', 0.09, 0.1);
  }

  /** A round ends. */
  roundEnd() {
    this.ensure();
    this.tone(392, 0.15, 'sine', 0.08);
    this.tone(311, 0.25, 'sine', 0.08, 0.12);
  }
}
