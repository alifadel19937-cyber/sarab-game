// Synthesized Web Audio API sound effects + calm ambient desert music + dynamic storm wind

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

const CALM_SCALE = [
  293.66, // D4
  329.63, // E4
  349.23, // F4
  440.0,  // A4
  466.16, // Bb4
  523.25, // C5
  587.33, // D5
  659.25, // E5
];

const MELODY_PHRASES: (number | null)[][] = [
  [0, null, 3, null, 2, 1, null, 0, null, null, 3, null, 4, null, 3, null],
  [2, null, 3, null, 5, null, 3, null, 2, null, 1, null, 0, null, null, null],
  [3, null, 6, null, 5, null, 3, 2, null, 3, null, 1, null, 0, null, null],
];

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMuted = false;
  private chimeIndex = 0;
  private lastChimeTime = 0;

  // Ambient music
  private musicStarted = false;
  private musicMaster: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private musicTimer: number | null = null;
  private phraseIndex = 0;
  private stepIndex = 0;
  private isDucked = false;

  // Dynamic sandstorm wind rush
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.updateMusicGain();
    if (!muted && this.ctx && this.ctx.state === 'running' && !this.musicStarted) {
      this.startAmbientMusic();
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicDucked(ducked: boolean): void {
    this.isDucked = ducked;
    this.updateMusicGain();
  }

  private updateMusicGain(): void {
    if (!this.musicMaster || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = this.musicMuted ? 0 : this.isDucked ? 0.14 : 0.28;
    this.musicMaster.gain.cancelScheduledValues(now);
    this.musicMaster.gain.setTargetAtTime(target, now, 0.35);
  }

  public updateStormWind(danger: number): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted || danger <= 0.12) {
      this.windGain.gain.setTargetAtTime(0, now, 0.2);
      return;
    }
    const clamped = Math.min(1, Math.max(0, (danger - 0.12) / 0.88));
    this.windGain.gain.setTargetAtTime(clamped * 0.12, now, 0.18);
    this.windFilter.frequency.setTargetAtTime(220 + clamped * 540, now, 0.18);
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicStarted) {
      this.startAmbientMusic();
      this.startStormWindNode();
    }
    this.updateMusicGain();
  }

  private startStormWindNode(): void {
    if (!this.ctx || this.windGain) return;
    const ctx = this.ctx;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish rumble
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.windFilter = filter;
    this.windGain = gain;
  }

  private startAmbientMusic(): void {
    if (this.musicStarted || !this.ctx) return;
    this.musicStarted = true;

    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = this.musicMuted ? 0 : this.isDucked ? 0.14 : 0.28;
    master.connect(ctx.destination);
    this.musicMaster = master;

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.44;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1150;

    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(master);
    this.delayNode = delay;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 280;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.08;

    padFilter.connect(padGain);
    padGain.connect(master);

    [146.83, 220.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.7 : 0.25;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    const tick = () => {
      if (!this.ctx || !this.musicMaster) return;
      if (this.ctx.state === 'running' && !this.musicMuted) {
        const phrase = MELODY_PHRASES[this.phraseIndex];
        const noteIdx = phrase[this.stepIndex];
        if (noteIdx !== null) {
          this.playCalmPluck(CALM_SCALE[noteIdx], this.stepIndex === 0 ? 0.08 : 0.058);
        }
        if (this.stepIndex === 0) {
          this.playCalmPluck(CALM_SCALE[0] * 0.5, 0.07, 2.2);
        } else if (this.stepIndex === 8) {
          this.playCalmPluck(CALM_SCALE[3] * 0.5, 0.05, 1.8);
        }

        this.stepIndex += 1;
        if (this.stepIndex >= phrase.length) {
          this.stepIndex = 0;
          this.phraseIndex = (this.phraseIndex + 1) % MELODY_PHRASES.length;
        }
      }
    };

    tick();
    this.musicTimer = window.setInterval(tick, 560);
  }

  private playCalmPluck(freq: number, volume: number, decay = 1.65): void {
    if (!this.ctx || !this.musicMaster) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    sub.frequency.setValueAtTime(freq * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + decay * 0.7);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.032);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, now);

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);

    gain.connect(this.musicMaster);
    if (this.delayNode) {
      gain.connect(this.delayNode);
    }

    osc.start(now);
    sub.start(now);
    osc.stop(now + decay + 0.08);
    sub.stop(now + decay + 0.08);
  }

  private getSfxContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playClick(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playJump(isDouble = false): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isDouble ? 'sine' : 'triangle';
    const startFreq = isDouble ? 330 : 210;
    const endFreq = isDouble ? 620 : 410;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playLantern(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastChimeTime > 1.4) {
      this.chimeIndex = 0;
    } else {
      this.chimeIndex = (this.chimeIndex + 1) % PENTATONIC.length;
    }
    this.lastChimeTime = now;
    const freq = PENTATONIC[this.chimeIndex];

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    overtone.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.025, now);
    overtone.connect(overGain);
    overGain.connect(gain);

    gain.connect(ctx.destination);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.38);
    overtone.stop(now + 0.38);
  }

  public playNearMiss(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playMeteorWarning(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.55);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playMeteorImpact(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playRing(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.032;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playVictory(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public playPerfect(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);

    [440, 659.25].forEach((f, idx) => {
      const s = ctx.createOscillator();
      const sg = ctx.createGain();
      s.type = 'triangle';
      const t = now + idx * 0.04;
      s.frequency.setValueAtTime(f, t);
      sg.gain.setValueAtTime(0.06, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      s.connect(sg);
      sg.connect(ctx.destination);
      s.start(t);
      s.stop(t + 0.3);
    });
  }

  public playShieldPickup(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.28);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCrash(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.24);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.26);
    thudGain.gain.setValueAtTime(0.2, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.3);
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported vibration
    }
  }
}

export const gameAudio = new GameAudio();
