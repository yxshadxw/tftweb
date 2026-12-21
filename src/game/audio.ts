// Procedural Web Audio API synthesizer — zero external audio dependencies.

class TftAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicVoices: OscillatorNode[] = [];
  private musicGains: GainNode[] = [];
  private musicBar = 0;
  private musicBeat = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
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

  public buy(): void {
    this.playTone(580, 880, 0.11, 'triangle', 0.12);
    this.playTone(880, 1180, 0.14, 'sine', 0.08, 0.05);
  }

  public sell(): void {
    this.playTone(980, 1320, 0.09, 'sine', 0.1);
    this.playTone(1320, 1660, 0.14, 'triangle', 0.08, 0.06);
  }

  public reroll(): void {
    this.playTone(260, 420, 0.07, 'square', 0.04);
    this.playTone(340, 520, 0.08, 'triangle', 0.07, 0.04);
    this.playTone(460, 620, 0.09, 'triangle', 0.06, 0.08);
  }

  public levelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.28, 'triangle', 0.1, i * 0.06);
    });
  }

  public merge(star: 2 | 3): void {
    const notes = star === 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.005, star === 3 ? 0.45 : 0.32, 'triangle', 0.11, i * 0.055);
      this.playTone(n * 2, n * 2, 0.2, 'sine', 0.04, i * 0.055);
    });
  }

  public place(): void {
    this.playTone(180, 110, 0.08, 'triangle', 0.12);
  }

  public equip(): void {
    this.playTone(520, 760, 0.12, 'triangle', 0.11);
    this.playTone(1040, 1280, 0.16, 'sine', 0.07, 0.04);
  }

  public orbPickup(): void {
    this.playTone(720, 1080, 0.12, 'sine', 0.1);
    this.playTone(1080, 1520, 0.18, 'triangle', 0.08, 0.05);
  }

  public attackMelee(): void {
    const pitch = 0.92 + Math.random() * 0.16;
    this.playTone(210 * pitch, 80 * pitch, 0.07, 'sawtooth', 0.035);
  }

  public attackRanged(): void {
    const pitch = 0.92 + Math.random() * 0.16;
    this.playTone(620 * pitch, 290 * pitch, 0.08, 'triangle', 0.035);
  }

  public spellCast(): void {
    this.playTone(340, 680, 0.2, 'sine', 0.08);
    this.playTone(520, 220, 0.24, 'triangle', 0.06, 0.05);
  }

  public roundStart(): void {
    this.playTone(220, 220, 0.2, 'sawtooth', 0.05);
    this.playTone(330, 330, 0.25, 'triangle', 0.08, 0.12);
    this.playTone(440, 440, 0.35, 'triangle', 0.08, 0.24);
  }

  public roundWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, n, 0.3, 'triangle', 0.09, i * 0.08));
  }

  public roundLoss(): void {
    const notes = [311.13, 277.18, 220];
    notes.forEach((n, i) => this.playTone(n, n * 0.96, 0.32, 'sawtooth', 0.055, i * 0.12));
  }

  public carouselPick(): void {
    this.playTone(493.88, 739.99, 0.22, 'triangle', 0.11);
    this.playTone(987.77, 1174.66, 0.28, 'sine', 0.08, 0.08);
  }
}

export const audio = new TftAudioEngine();
