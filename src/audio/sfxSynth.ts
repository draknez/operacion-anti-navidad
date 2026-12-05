class SfxSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private stepIndex = 0;
  private urgency = 0; // 0..1 based on escape distance / boss rage

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
    } else {
      this.ensureCtx();
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setUrgency(u: number): void {
    this.urgency = Math.max(0, Math.min(1, u));
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainVal = 0.12,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);

    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private noise(duration: number, gainVal = 0.12, highpass = 400): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;

    const gain = ctx.createGain();
    const t0 = ctx.currentTime;
    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
  }

  public playSnowball(size: 'S' | 'M' | 'L'): void {
    if (size === 'S') {
      this.noise(0.06, 0.08, 1200);
      this.tone(520, 240, 0.07, 'triangle', 0.09);
    } else if (size === 'M') {
      this.noise(0.09, 0.12, 800);
      this.tone(380, 150, 0.11, 'square', 0.11);
    } else {
      this.noise(0.16, 0.18, 300);
      this.tone(240, 75, 0.18, 'sawtooth', 0.15);
    }
  }

  public playCarrot(): void {
    this.tone(880, 340, 0.065, 'square', 0.09);
    this.tone(1040, 420, 0.065, 'square', 0.08, 0.045);
  }

  public playSnowmanLaunch(): void {
    this.tone(210, 420, 0.12, 'triangle', 0.13);
    this.noise(0.1, 0.09, 600);
  }

  public playFrostExplosion(): void {
    this.noise(0.26, 0.2, 220);
    this.tone(160, 42, 0.25, 'sawtooth', 0.16);
    this.tone(1200, 1800, 0.09, 'sine', 0.08, 0.04);
  }

  public playShovelSwing(): void {
    this.noise(0.11, 0.14, 950);
    this.tone(310, 620, 0.09, 'triangle', 0.12);
  }

  public playReflect(): void {
    this.tone(740, 1480, 0.09, 'square', 0.15);
    this.tone(1100, 2200, 0.11, 'triangle', 0.12, 0.04);
  }

  public playHitEnemy(): void {
    this.tone(290, 120, 0.06, 'square', 0.1);
    this.noise(0.04, 0.08, 1100);
  }

  public playGiftBreak(): void {
    this.noise(0.12, 0.14, 700);
    this.tone(520, 780, 0.07, 'square', 0.1);
    this.tone(780, 1040, 0.08, 'square', 0.09, 0.05);
  }

  public playReindeerDown(): void {
    this.tone(620, 180, 0.28, 'sawtooth', 0.15);
    this.noise(0.18, 0.14, 400);
  }

  public playPlayerHurt(): void {
    this.noise(0.18, 0.2, 180);
    this.tone(190, 65, 0.22, 'sawtooth', 0.18);
  }

  public playSlowed(): void {
    this.tone(660, 440, 0.1, 'sine', 0.11);
    this.tone(440, 290, 0.12, 'sine', 0.11, 0.09);
  }

  public playPickup(): void {
    this.tone(523, 659, 0.07, 'square', 0.11);
    this.tone(659, 784, 0.07, 'square', 0.11, 0.06);
    this.tone(784, 1046, 0.11, 'square', 0.12, 0.12);
  }

  public playLaserWarn(): void {
    this.tone(880, 960, 0.08, 'square', 0.09);
    this.tone(880, 960, 0.08, 'square', 0.09, 0.11);
  }

  public playLaserFire(): void {
    this.tone(920, 180, 0.35, 'sawtooth', 0.17);
    this.noise(0.28, 0.14, 500);
  }

  public playDodge(): void {
    this.noise(0.12, 0.1, 1400);
    this.tone(360, 720, 0.12, 'sine', 0.1);
  }

  public startMusic(): void {
    if (this.muted || this.bgmTimer !== null) return;
    this.ensureCtx();
    this.stepIndex = 0;

    // Minor-key twisted "Carol of the Bells" / high-speed arcade chase motif (E minor)
    const leadNotes = [
      392.0, 369.99, 392.0, 329.63, // G4 F#4 G4 E4
      392.0, 369.99, 392.0, 329.63,
      493.88, 440.0, 493.88, 392.0, // B4 A4 B4 G4
      587.33, 523.25, 493.88, 440.0,// D5 C5 B4 A4
    ];
    const bassNotes = [
      82.41, 82.41, 98.0, 82.41,    // E2
      123.47, 123.47, 110.0, 98.0,  // B2 / A2 / G2
      130.81, 130.81, 123.47, 110.0,// C3 / B2
      98.0, 110.0, 123.47, 146.83,  // turnaround
    ];

    const tick = () => {
      if (this.muted) {
        this.bgmTimer = null;
        return;
      }
      const ctx = this.ensureCtx();
      if (ctx && ctx.state === 'running') {
        const i = this.stepIndex % leadNotes.length;
        const lead = leadNotes[i];
        const bass = bassNotes[i];

        this.tone(lead, lead * 0.995, 0.11, 'square', 0.038);
        this.tone(bass, bass, 0.13, 'triangle', 0.065);

        if (this.stepIndex % 2 === 1) {
          this.noise(0.03, 0.025, 3200); // crisp hi-hat
        }
        this.stepIndex++;
      }

      // Speed up tempo from 155ms per 8th-note down to 112ms when Santa is escaping!
      const interval = Math.round(155 - this.urgency * 43);
      this.bgmTimer = window.setTimeout(tick, interval);
    };

    tick();
  }

  public stopMusic(): void {
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const sfx = new SfxSynth();
