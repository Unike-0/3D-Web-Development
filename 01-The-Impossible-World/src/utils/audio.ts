/**
 * Lightweight procedural Web Audio ambience engine (off by default).
 * Phase 1 provides the foundation drone + subtle seal resonance pulse.
 * Full multi-scene soundscapes will be expanded in Phase 5.
 */
class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private lfo: OscillatorNode | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 1.4;

    // Deep resonant dusk chord (D1 + A1)
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 55;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 82.41;

    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.18;

    // Slow breathing filter modulation
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 65;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    oscA.connect(filter);
    oscB.connect(oscBGain);
    oscBGain.connect(filter);
    filter.connect(master);
    master.connect(ctx.destination);

    oscA.start();
    oscB.start();
    lfo.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.droneOscA = oscA;
    this.droneOscB = oscB;
    this.filter = filter;
    this.lfo = lfo;

    return ctx;
  }

  public async setEnabled(next: boolean): Promise<boolean> {
    if (next) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.16, now, 0.8);
      this.enabled = true;
      return true;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.35);
    }
    this.enabled = false;
    return false;
  }

  public triggerPulse(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chime = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(110, now);
    chime.frequency.exponentialRampToValueAtTime(55, now + 2.2);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    chime.connect(gain);
    gain.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 2.5);
  }

  public triggerBreak(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep resonant tectonic swell during the 0.6s build-up and shatter release
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(98, now + 0.58);
    sub.frequency.exponentialRampToValueAtTime(36, now + 2.7);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.55);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.85);

    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 2.9);

    // Warm harmonic shimmer rising as the orange core opens
    const shimmer = this.ctx.createOscillator();
    const shimmerGain = this.ctx.createGain();
    const shimmerFilter = this.ctx.createBiquadFilter();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(164.81, now + 0.45);
    shimmer.frequency.exponentialRampToValueAtTime(220, now + 1.5);
    shimmer.frequency.exponentialRampToValueAtTime(110, now + 2.8);

    shimmerFilter.type = 'lowpass';
    shimmerFilter.frequency.setValueAtTime(420, now + 0.45);
    shimmerFilter.frequency.exponentialRampToValueAtTime(1100, now + 1.1);
    shimmerFilter.frequency.exponentialRampToValueAtTime(220, now + 2.8);

    shimmerGain.gain.setValueAtTime(0.0001, now + 0.45);
    shimmerGain.gain.linearRampToValueAtTime(0.14, now + 0.85);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.85);

    shimmer.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(this.masterGain);
    shimmer.start(now + 0.45);
    shimmer.stop(now + 2.95);
  }

  public triggerDiscover(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 493.88]; // E4 -> B4 warm glass bell interval
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.08 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 1.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 1.5);
    });
  }

  public triggerReveal(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Luminous rising fifth chord as shards rebuild into the mirror sphere
    const chord = [110, 164.81, 220, 329.63];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      const delay = i * 0.18;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(0.08, now + delay + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 4.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 4.3);
    });
  }

  public dispose(): void {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      this.lfo?.stop();
      this.filter?.disconnect();
      this.masterGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
    this.enabled = false;
  }
}

export const ambience = new AmbienceEngine();
