export class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private musicVolume: number = 0.45;
  private sfxVolume: number = 0.75;
  private musicPlaying: boolean = false;
  private musicTimer: number | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private stepIndex: number = 0;

  constructor(initialMusicVol = 0.45, initialSfxVol = 0.75) {
    this.musicVolume = initialMusicVol;
    this.sfxVolume = initialSfxVol;
  }

  public isSoundOn(): boolean {
    return this.musicVolume > 0 || this.sfxVolume > 0;
  }

  public getVolumes(): { music: number; sfx: number } {
    return { music: this.musicVolume, sfx: this.sfxVolume };
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.musicGain) {
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, now, 0.05);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.cancelScheduledValues(now);
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.85, now, 0.04);
      }
    }

    if (this.musicVolume <= 0.001) {
      this.stopMusic();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.45;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.85;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startMusic(): void {
    this.unlock();
    if (this.musicVolume <= 0.001 || !this.ctx || !this.musicGain || this.musicPlaying) return;
    this.musicPlaying = true;

    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, now);
    filter.Q.setValueAtTime(1.1, now);

    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.001, now);
    padGain.gain.exponentialRampToValueAtTime(0.26, now + 1.4);

    filter.connect(padGain);
    padGain.connect(this.musicGain);
    this.padGain = padGain;

    // Minimalist deep-space D minor ambient chord pad
    const freqs = [73.42, 110.0, 146.83, 220.0];
    this.padOscs = freqs.map((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.detune.setValueAtTime(idx === 1 ? -5 : idx === 2 ? 6 : 0, now);
      osc.connect(filter);
      osc.start(now);
      return osc;
    });

    const arpNotes = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 261.63];
    this.stepIndex = 0;

    const tick = () => {
      if (!this.musicPlaying || this.musicVolume <= 0.001 || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;

      const t = this.ctx.currentTime;
      const note = arpNotes[this.stepIndex % arpNotes.length];
      this.stepIndex++;

      const osc = this.ctx.createOscillator();
      const noteFilter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note, t);

      noteFilter.type = 'lowpass';
      noteFilter.frequency.setValueAtTime(840, t);

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.09, t + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

      osc.connect(noteFilter);
      noteFilter.connect(env);
      env.connect(this.musicGain);

      osc.start(t);
      osc.stop(t + 0.6);
    };

    this.musicTimer = window.setInterval(tick, 440);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    if (this.ctx && this.padGain) {
      const now = this.ctx.currentTime;
      try {
        this.padGain.gain.cancelScheduledValues(now);
        this.padGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore
      }
    }

    const oscsToStop = this.padOscs;
    this.padOscs = [];
    this.padGain = null;

    if (oscsToStop.length > 0 && this.ctx) {
      const stopAt = this.ctx.currentTime + 0.35;
      oscsToStop.forEach((osc) => {
        try {
          osc.stop(stopAt);
        } catch {
          // Ignore
        }
      });
    }
  }

  public setMusicDucked(ducked: boolean): void {
    if (!this.ctx || !this.musicGain || this.musicVolume <= 0.001) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime((ducked ? 0.16 : 0.45) * this.musicVolume, now, 0.14);
  }

  private canPlaySfx(): boolean {
    return this.sfxVolume > 0.001 && this.ctx !== null && this.sfxGain !== null;
  }

  public playUiClick(): void {
    this.unlock();
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;

    const osc = this.ctx!.createOscillator();
    const env = this.ctx!.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.05);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playStart(): void {
    this.unlock();
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const notes = [440, 554.37, 659.25, 880];

    notes.forEach((freq, i) => {
      const t = now + i * 0.05;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.17, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playCrystalCollect(isRare: boolean): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;

    const baseFreqs = isRare ? [659.25, 880, 1174.66] : [587.33, 880];
    baseFreqs.forEach((freq, idx) => {
      const t = now + idx * 0.04;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = isRare ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.13);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(isRare ? 0.2 : 0.17, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playPowerUp(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const notes = [392, 523.25, 659.25, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.04;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.18, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playLaser(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const env = this.ctx!.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.075);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.09, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playShieldBlock(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const env = this.ctx!.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.24);

    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playEnemyDestroy(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const env = this.ctx!.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.2);

    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.2, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playBossWarning(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    [0, 0.28].forEach((offset) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, t);
      osc.frequency.linearRampToValueAtTime(195, t + 0.2);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.22, t + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playVictory(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.08;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.2, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playGraze(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;

    const osc = this.ctx!.createOscillator();
    const env = this.ctx!.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.065);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.07, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playExplosion(): void {
    if (!this.canPlaySfx()) return;
    const now = this.ctx!.currentTime;

    const subOsc = this.ctx!.createOscillator();
    const subEnv = this.ctx!.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(145, now);
    subOsc.frequency.exponentialRampToValueAtTime(30, now + 0.55);

    const subFilter = this.ctx!.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(340, now);
    subFilter.frequency.exponentialRampToValueAtTime(55, now + 0.55);

    subEnv.gain.setValueAtTime(0.001, now);
    subEnv.gain.linearRampToValueAtTime(0.45, now + 0.015);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    subOsc.connect(subFilter);
    subFilter.connect(subEnv);
    subEnv.connect(this.sfxGain!);
    subOsc.start(now);
    subOsc.stop(now + 0.68);

    const bufferSize = Math.floor(this.ctx!.sampleRate * 0.5);
    const buffer = this.ctx!.createBuffer(1, bufferSize, this.ctx!.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = this.ctx!.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx!.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(1200, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(140, now + 0.45);

    const noiseEnv = this.ctx!.createGain();
    noiseEnv.gain.setValueAtTime(0.36, now);
    noiseEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseEnv);
    noiseEnv.connect(this.sfxGain!);
    noise.start(now);
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
