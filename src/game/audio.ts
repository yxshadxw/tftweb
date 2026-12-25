// Procedural Web Audio API synthesizer — zero external audio dependencies.

class TftAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicVoices: OscillatorNode[] = [];
  private musicGains: GainNode[] = [];
  private musicBar = 0;
  private musicBeat = 0;

  private silenced = false;

  /** Runs `work` without any of its sounds; the music goes on. */
  public silently(work: () => void): void {
    const before = this.silenced;
    this.silenced = true;
    try {
      work();
    } finally {
      this.silenced = before;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.silenced) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopMusic();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Original ambient loop composed for this project; no game audio assets are bundled.
  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.musicTimer !== null) return;
    const pad = [
      [146.83, 220, 293.66],
      [116.54, 174.61, 233.08],
      [174.61, 261.63, 349.23],
      [130.81, 196, 261.63],
    ];
    this.musicVoices = [];
    this.musicGains = [];
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 1 ? 'triangle' : 'sine';
      osc.frequency.value = pad[0][i];
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.setTargetAtTime(i === 1 ? 0.012 : 0.018, ctx.currentTime, 1.4);
      this.musicVoices.push(osc);
      this.musicGains.push(gain);
    }
    this.musicBar = 0;
    this.musicBeat = 0;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.muted) return;
      const chord = pad[this.musicBar % pad.length];
      if (this.musicBeat === 0) {
        chord.forEach((freq, i) => {
          this.musicVoices[i]?.frequency.setTargetAtTime(freq, this.ctx!.currentTime, 0.7);
        });
        this.playTone(chord[0] / 2, chord[0] / 2, 1.1, 'sine', 0.014);
        this.musicBar++;
      }
      if (this.musicBeat % 2 === 0) {
        const note = chord[(this.musicBeat / 2 + this.musicBar) % chord.length] * 2;
        this.playTone(note, note * 1.004, 0.42, 'sine', 0.012);
      }
      this.musicBeat = (this.musicBeat + 1) % 8;
    }, 620);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    const now = this.ctx?.currentTime ?? 0;
    this.musicGains.forEach((gain) => gain.gain.setTargetAtTime(0.0001, now, 0.12));
    this.musicVoices.forEach((osc) => {
      try { osc.stop(now + 0.6); } catch { /* already stopped */ }
    });
    this.musicVoices = [];
    this.musicGains = [];
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Short filtered-noise transient layered under tonal cues (coin clinks, whooshes, sparkles). */
  private playNoise(duration: number, volume: number, delay = 0, highpass = 1200): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public buy(): void {
    this.playTone(580, 880, 0.11, 'triangle', 0.12);
    this.playTone(880, 1180, 0.14, 'sine', 0.08, 0.05);
    // Coin clink layer.
    this.playTone(1568, 1568, 0.1, 'square', 0.035, 0.02);
    this.playTone(2093, 2093, 0.12, 'sine', 0.04, 0.07);
    this.playNoise(0.06, 0.03, 0.02, 3200);
  }

  public sell(): void {
    this.playTone(980, 1320, 0.09, 'sine', 0.1);
    this.playTone(1320, 1660, 0.14, 'triangle', 0.08, 0.06);
    this.playTone(1480, 1976, 0.12, 'square', 0.03, 0.02);
    this.playNoise(0.08, 0.025, 0.0, 2600);
  }

  public reroll(): void {
    this.playTone(260, 420, 0.07, 'square', 0.04);
    this.playTone(340, 520, 0.08, 'triangle', 0.07, 0.04);
    this.playTone(460, 620, 0.09, 'triangle', 0.06, 0.08);
    this.playTone(580, 760, 0.09, 'triangle', 0.05, 0.12);
    this.playNoise(0.16, 0.045, 0.02, 1800);
  }

  public levelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.28, 'triangle', 0.1, i * 0.06);
      this.playTone(n * 2, n * 2, 0.16, 'sine', 0.035, i * 0.06 + 0.02);
    });
    this.playNoise(0.35, 0.03, 0.1, 4000);
  }

  public merge(star: 2 | 3 | 4): void {
    const notes = star >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98] : [440, 554.37, 659.25, 880];
    // Rising star-up arpeggio with octave shimmer, sub thump and sparkle tail.
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.005, star >= 3 ? 0.5 : 0.34, 'triangle', 0.12, i * 0.05);
      this.playTone(n * 2, n * 2, 0.22, 'sine', 0.05, i * 0.05 + 0.01);
    });
    if (star >= 3) {
      [1046.5, 1318.5, 1567.98, 2093].forEach((n, i) => {
        this.playTone(n * 2, n * 2, 0.28, 'sine', 0.035, 0.32 + i * 0.05);
      });
      this.playTone(110, 55, 0.45, 'sine', 0.16, 0.0);
      this.playNoise(0.5, 0.05, 0.05, 3500);
    } else {
      this.playTone(146.83, 73.42, 0.3, 'sine', 0.12, 0.0);
      this.playNoise(0.3, 0.035, 0.03, 3000);
    }
  }

  public place(): void {
    this.playTone(180, 110, 0.08, 'triangle', 0.12);
    this.playNoise(0.04, 0.025, 0.0, 700);
  }

  public equip(): void {
    this.playTone(520, 760, 0.12, 'triangle', 0.11);
    this.playTone(1040, 1280, 0.16, 'sine', 0.07, 0.04);
    this.playTone(1560, 1560, 0.12, 'triangle', 0.04, 0.08);
    this.playNoise(0.08, 0.03, 0.02, 2800);
  }

  public orbPickup(): void {
    this.playTone(720, 1080, 0.12, 'sine', 0.1);
    this.playTone(1080, 1520, 0.18, 'triangle', 0.08, 0.05);
    this.playTone(1620, 1620, 0.14, 'sine', 0.045, 0.1);
    this.playNoise(0.1, 0.03, 0.0, 3600);
  }

  public attackMelee(): void {
    const pitch = 0.92 + Math.random() * 0.16;
    this.playTone(210 * pitch, 80 * pitch, 0.07, 'sawtooth', 0.035);
  }

  public attackRanged(): void {
    const pitch = 0.92 + Math.random() * 0.16;
    this.playTone(620 * pitch, 290 * pitch, 0.08, 'triangle', 0.035);
  }

  public spellCast(kind?: string): void {
    switch (kind) {
      case 'arrow_volley':
        for (let i = 0; i < 3; i++) this.playTone(880 + i * 140, 420, 0.12, 'triangle', 0.055, i * 0.035);
        this.playNoise(0.12, 0.04, 0.02, 2400);
        return;
      case 'shadow_strike':
        this.playTone(520, 130, 0.16, 'sawtooth', 0.06);
        this.playNoise(0.16, 0.05, 0.0, 1800);
        this.playTone(1100, 330, 0.2, 'sine', 0.04, 0.04);
        return;
      case 'arcane_nova':
        this.playTone(260, 620, 0.28, 'sine', 0.07);
        this.playTone(390, 930, 0.32, 'triangle', 0.055, 0.04);
        this.playTone(780, 1860, 0.24, 'sine', 0.035, 0.08);
        return;
      case 'fire_pillar':
        this.playTone(140, 420, 0.3, 'sawtooth', 0.065);
        this.playTone(210, 700, 0.26, 'triangle', 0.05, 0.03);
        this.playNoise(0.32, 0.055, 0.02, 900);
        return;
      case 'heal_bloom':
        [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.playTone(n, n * 1.01, 0.24, 'sine', 0.06, i * 0.05));
        this.playNoise(0.2, 0.02, 0.04, 4200);
        return;
      case 'sun_spear':
        this.playTone(660, 1320, 0.18, 'triangle', 0.065);
        this.playTone(990, 1980, 0.2, 'sine', 0.04, 0.04);
        this.playNoise(0.14, 0.03, 0.0, 3400);
        return;
      case 'meteor_crash':
        this.playTone(170, 48, 0.42, 'sawtooth', 0.085);
        this.playTone(90, 42, 0.5, 'sine', 0.12, 0.02);
        this.playNoise(0.42, 0.07, 0.0, 420);
        return;
      case 'shield_slam':
        this.playTone(160, 70, 0.16, 'square', 0.06);
        this.playTone(320, 180, 0.14, 'triangle', 0.05, 0.02);
        this.playNoise(0.14, 0.045, 0.0, 700);
        return;
      default:
        this.playTone(340, 680, 0.2, 'sine', 0.08);
        this.playTone(520, 220, 0.24, 'triangle', 0.06, 0.05);
    }
  }

  /** Artifact anvil / chest / Gwen's scissors / Scuttle Party cues. */
  public artifactAnvil(): void {
    this.playTone(1240, 620, 0.16, 'square', 0.06);
    this.playTone(620, 310, 0.22, 'triangle', 0.08, 0.035);
    this.playTone(1860, 1860, 0.24, 'sine', 0.035, 0.09);
    this.playNoise(0.2, 0.06, 0.0, 2000);
    this.playNoise(0.1, 0.03, 0.14, 4200);
  }

  public chestOpen(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.playTone(n, n * 1.01, 0.3, 'triangle', 0.085, i * 0.055));
    this.playTone(261.63, 130.81, 0.4, 'sine', 0.09, 0.0);
    this.playNoise(0.36, 0.035, 0.04, 3600);
  }

  public scissor(): void {
    for (let i = 0; i < 2; i++) {
      this.playNoise(0.055, 0.07, i * 0.13, 5200);
      this.playTone(2300 - i * 200, 1200, 0.06, 'square', 0.045, i * 0.13);
    }
  }

  public crab(): void {
    for (let i = 0; i < 4; i++) {
      this.playTone(220 + (i % 2) * 90, 150, 0.07, 'square', 0.045, i * 0.09);
      this.playNoise(0.05, 0.03, i * 0.09, 1400);
    }
    this.playTone(120, 240, 0.26, 'triangle', 0.06, 0.1);
  }

  public roundStart(): void {
    this.playTone(220, 220, 0.2, 'sawtooth', 0.05);
    this.playTone(330, 330, 0.25, 'triangle', 0.08, 0.12);
    this.playTone(440, 440, 0.35, 'triangle', 0.08, 0.24);
  }

  public roundWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.32, 'triangle', 0.09, i * 0.08);
      this.playTone(n * 0.5, n * 0.5, 0.3, 'sine', 0.055, i * 0.08);
    });
    this.playTone(1318.5, 1318.5, 0.5, 'sine', 0.05, 0.32);
    this.playNoise(0.4, 0.025, 0.2, 4200);
  }

  public roundLoss(): void {
    const notes = [311.13, 277.18, 220, 164.81];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.34, 'sawtooth', 0.05, i * 0.13);
      this.playTone(n * 0.5, n * 0.48, 0.36, 'triangle', 0.07, i * 0.13);
    });
    this.playTone(82.41, 60, 0.6, 'sine', 0.13, 0.3);
  }

  public carouselPick(): void {
    this.playTone(493.88, 739.99, 0.22, 'triangle', 0.11);
    this.playTone(987.77, 1174.66, 0.28, 'sine', 0.08, 0.08);
    this.playTone(1318.5, 1975.5, 0.24, 'sine', 0.05, 0.14);
    this.playNoise(0.22, 0.04, 0.0, 1500);
  }

  /** Prismatic Tour trait quest complete: rising arpeggio, prismatic sparkle cascade and a soft gong. */
  public questComplete(): void {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.004, 0.42, 'triangle', 0.11, i * 0.065);
      this.playTone(n * 2, n * 2, 0.3, 'sine', 0.04, i * 0.065 + 0.02);
    });
    [1318.5, 1567.98, 2093, 2637].forEach((n, i) => {
      this.playTone(n, n, 0.34, 'sine', 0.045, 0.48 + i * 0.06);
    });
    this.playTone(130.81, 65.41, 0.9, 'sine', 0.16, 0.0);
    this.playTone(392, 392, 0.9, 'triangle', 0.06, 0.0);
    this.playNoise(0.7, 0.05, 0.1, 3800);
  }
}

export const audio = new TftAudioEngine();
