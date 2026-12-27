let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

class SfxEngine {
  enabled = true;

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    freqEnd?: number
  ) {
    if (!this.enabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Crisp Teenage Engineering mechanical key click */
  click() {
    this.tone(920, 0.032, 'triangle', 0.06, 0, 320);
  }

  /** Warm vinyl needle drop */
  needleDrop() {
    this.tone(110, 0.12, 'sine', 0.14, 0, 48);
    this.tone(1800, 0.025, 'triangle', 0.025, 0.04, 600);
  }

  /** Metallic brass coin clink */
  coin() {
    this.tone(1568, 0.12, 'sine', 0.09, 0);
    this.tone(2093, 0.2, 'sine', 0.08, 0.07);
  }

  /** Card flip cardstock snap */
  flip() {
    this.tone(420, 0.09, 'triangle', 0.07, 0, 740);
  }

  /** Challenge alert bell */
  challenge() {
    this.tone(880, 0.16, 'triangle', 0.1, 0);
    this.tone(1174.66, 0.24, 'triangle', 0.1, 0.09);
  }

  /** Countdown urgent tick (last 3 seconds) */
  tick() {
    this.tone(660, 0.045, 'square', 0.035, 0);
  }

  /** Warm city-pop success chord */
  success() {
    const notes = [523.25, 659.25, 783.99, 987.77];
    notes.forEach((n, i) => this.tone(n, 0.35, 'triangle', 0.075, i * 0.065));
  }

  /** Subtle fail drop */
  fail() {
    this.tone(310, 0.22, 'sawtooth', 0.05, 0, 175);
    this.tone(220, 0.3, 'sawtooth', 0.05, 0.14, 110);
  }

  /** Victory fanfare */
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51];
    notes.forEach((n, i) => this.tone(n, 0.42, 'triangle', 0.09, i * 0.095));
  }

  /** Lootbox seal break dramatic rumble + shimmer */
  crateOpen() {
    this.tone(110, 0.35, 'sawtooth', 0.08, 0, 260);
    this.tone(220, 0.4, 'triangle', 0.09, 0.08, 520);
    this.tone(880, 0.25, 'sine', 0.07, 0.16, 1320);
  }

  /** Crisp roulette slot tick (pitch rises slightly with excitement) */
  rouletteTick(pitchFactor = 1) {
    this.tone(540 * pitchFactor, 0.028, 'triangle', 0.055, 0, 240);
  }

  /** Rarity-scaled grand lootbox drop reveal! */
  lootReveal(rarity: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common') {
    if (rarity === 'mythic') {
      // Colossal celestial chord explosion
      const notes = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      notes.forEach((n, i) => this.tone(n, 0.85, 'triangle', 0.11, i * 0.055));
      this.tone(130.81, 0.9, 'sine', 0.13, 0);
      return;
    }
    if (rarity === 'legendary') {
      const notes = [329.63, 493.88, 659.25, 830.61, 987.77, 1318.51];
      notes.forEach((n, i) => this.tone(n, 0.65, 'triangle', 0.1, i * 0.065));
      return;
    }
    if (rarity === 'epic') {
      const notes = [392.0, 523.25, 659.25, 987.77];
      notes.forEach((n, i) => this.tone(n, 0.5, 'triangle', 0.09, i * 0.07));
      return;
    }
    if (rarity === 'rare') {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => this.tone(n, 0.4, 'sine', 0.08, i * 0.07));
      return;
    }
    this.success();
  }
}

export const sfx = new SfxEngine();
