export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private coinPitchStep = 0;
  private lastCoinTime = 0;

  // Procedural Synthwave music sequencer state
  private musicPlaying = false;
  private musicTimerId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private tempoScale = 1.0;

  // Optional user-imported audio track
  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customTrackName: string | null = null;

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.55;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext(true);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
    if (this.customAudioEl) {
      this.customAudioEl.muted = muted;
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setCustomMusicFile(file: File): string {
    this.stopMusic();
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.src = '';
    }

    const url = URL.createObjectURL(file);
    this.customAudioUrl = url;
    this.customTrackName = file.name.replace(/\.[^/.]+$/, '');

    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = 0.52;
    audio.muted = this.muted;
    this.customAudioEl = audio;
    return this.customTrackName;
  }

  public clearCustomMusic(): void {
    this.stopMusic();
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.src = '';
      this.customAudioEl = null;
    }
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
      this.customAudioUrl = null;
    }
    this.customTrackName = null;
  }

  public getCustomTrackName(): string | null {
    return this.customTrackName;
  }

  public setMusicTempoScale(scale: number): void {
    this.tempoScale = Math.max(0.95, Math.min(1.25, scale));
  }

  public startMusic(): void {
    this.musicPlaying = true;
    if (this.customAudioEl) {
      this.customAudioEl.currentTime = 0;
      this.customAudioEl.muted = this.muted;
      void this.customAudioEl.play().catch(() => {
        // Ignore autoplay promise rejection if triggered without gesture
      });
      return;
    }

    const ctx = this.ensureContext(true);
    if (!ctx) return;

    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.05;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
    }
    this.musicTimerId = window.setInterval(() => this.scheduleMusicSteps(), 40);
  }

  public pauseMusic(): void {
    this.musicPlaying = false;
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  public resumeMusic(): void {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    if (this.customAudioEl) {
      this.customAudioEl.muted = this.muted;
      void this.customAudioEl.play().catch(() => {});
      return;
    }
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.nextStepTime = ctx.currentTime + 0.04;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
    }
    this.musicTimerId = window.setInterval(() => this.scheduleMusicSteps(), 40);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.currentTime = 0;
    }
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicSteps(): void {
    if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
    const lookahead = 0.14;
    const stepDuration = 60 / (130 * this.tempoScale) / 4; // 16th note

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.triggerSynthwaveStep(this.stepIndex, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  private triggerSynthwaveStep(step: number, time: number, stepDur: number): void {
    const ctx = this.ctx;
    const dest = this.musicGain;
    if (!ctx || !dest) return;

    // 4-bar chord progression (16 steps per bar): Am -> F -> C -> G
    const bar = Math.floor(step / 16);
    const bassRoots = [110.0, 87.31, 130.81, 98.0]; // A2, F2, C3, G2
    const rootFreq = bassRoots[bar];

    // Driving 8th/16th Synthwave bassline
    if (step % 2 === 0) {
      const bassOsc = ctx.createOscillator();
      const bassFilter = ctx.createBiquadFilter();
      const bassGain = ctx.createGain();

      const octaveBounce = step % 4 === 2 ? 2.0 : 1.0;
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(rootFreq * octaveBounce, time);

      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(520, time);
      bassFilter.frequency.exponentialRampToValueAtTime(190, time + stepDur * 1.6);

      bassGain.gain.setValueAtTime(0.14, time);
      bassGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.75);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(dest);
      bassOsc.start(time);
      bassOsc.stop(time + stepDur * 1.8);
    }

    // Punchy four-on-the-floor kick
    if (step % 4 === 0) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(125, time);
      kickOsc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

      kickGain.gain.setValueAtTime(0.26, time);
      kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

      kickOsc.connect(kickGain);
      kickGain.connect(dest);
      kickOsc.start(time);
      kickOsc.stop(time + 0.15);
    }

    // Crisp off-beat hi-hat pulse
    if (step % 4 === 2) {
      const hatLen = Math.floor(ctx.sampleRate * 0.045);
      const hatBuf = ctx.createBuffer(1, hatLen, ctx.sampleRate);
      const ch = hatBuf.getChannelData(0);
      for (let i = 0; i < hatLen; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / hatLen);
      }
      const hatSrc = ctx.createBufferSource();
      hatSrc.buffer = hatBuf;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;

      const hatGain = ctx.createGain();
      hatGain.gain.setValueAtTime(0.06, time);
      hatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

      hatSrc.connect(hp);
      hp.connect(hatGain);
      hatGain.connect(dest);
      hatSrc.start(time);
    }

    // Cyberpunk neon arpeggio pluck
    const arpPatterns = [
      [440, 523.25, 659.25, 880], // Am
      [349.23, 440, 523.25, 698.46], // F
      [523.25, 659.25, 783.99, 1046.5], // C
      [392.0, 493.88, 587.33, 783.99], // G
    ];
    const arpNotes = arpPatterns[bar];
    const note = arpNotes[(step + Math.floor(step / 4)) % arpNotes.length];

    if (step % 2 === 1) {
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(note, time);

      arpGain.gain.setValueAtTime(0.055, time);
      arpGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.4);

      arpOsc.connect(arpGain);
      arpGain.connect(dest);
      arpOsc.start(time);
      arpOsc.stop(time + stepDur * 1.45);
    }
  }

  public playLaneSwitch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSlide(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.15);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (now - this.lastCoinTime < 0.45) {
      this.coinPitchStep = Math.min(8, this.coinPitchStep + 1);
    } else {
      this.coinPitchStep = 0;
    }
    this.lastCoinTime = now;

    const baseFreq = 880 * Math.pow(1.06, this.coinPitchStep);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.33, now + 0.045);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playPowerUp(kind: 'magnet' | 'shield'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const notes = kind === 'magnet' ? [440, 554.37, 659.25, 880] : [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playNearMiss(multiplier: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const pitchScale = 1 + Math.min(multiplier, 8) * 0.07;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(320 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(760 * pitchScale, now + 0.18);

    osc2.frequency.setValueAtTime(640 * pitchScale, now);
    osc2.frequency.exponentialRampToValueAtTime(1180 * pitchScale, now + 0.18);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.23);
    osc2.stop(now + 0.23);
  }

  public playTrainHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const freqs = [155.56, 196.0];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 0.28);

      filter.type = 'lowpass';
      filter.frequency.value = 650;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.31);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.26);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.26);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.42);
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.45);

    const bufferSize = Math.floor(ctx.sampleRate * 0.32);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public dispose(): void {
    this.clearCustomMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
