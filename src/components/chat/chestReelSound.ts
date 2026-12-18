import type { LegendaryTier } from '../../utils/legendaryName';

const MUTE_KEY = 'sn-legendary-reel-muted';
const MASTER_GAIN = 0.25;
const POST_COMP_GAIN = 0.5;
const TICK_MIN_GAP_MS = 55;

type AudioCtxCtor = typeof AudioContext;

function getAudioContextCtor(): AudioCtxCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioCtxCtor; webkitAudioContext?: AudioCtxCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export function readReelMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeReelMuted(muted: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    }
  } catch {
    // Storage unavailable (private/sandbox context).
  }
}

interface ActiveVoice {
  stop: (when?: number) => void;
}

class ChestReelSoundEngine {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private postGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = readReelMuted();
  private lastTickAt = 0;
  private activeVoices = new Set<ActiveVoice>();
  private decelSwellPlayed = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      try {
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = MASTER_GAIN;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        const post = ctx.createGain();
        post.gain.value = POST_COMP_GAIN;
        master.connect(comp);
        comp.connect(post);
        post.connect(ctx.destination);
        this.ctx = ctx;
        this.bus = master;
        this.postGain = post;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private track(node: AudioScheduledSourceNode): void {
    const voice: ActiveVoice = {
      stop: (when?: number) => {
        try {
          node.stop(when);
        } catch {
          // Already stopped.
        }
      },
    };
    this.activeVoices.add(voice);
    node.onended = () => {
      this.activeVoices.delete(voice);
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    writeReelMuted(muted);
    if (muted) {
      this.cutAudio();
    } else if (this.postGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.postGain.gain.cancelScheduledValues(now);
      this.postGain.gain.setValueAtTime(POST_COMP_GAIN, now);
    }
  }

  public unlock(): void {
    if (this.muted) return;
    this.ensureContext();
  }

  public resetCycle(): void {
    this.decelSwellPlayed = false;
    this.lastTickAt = 0;
  }

  public cutAudio(): void {
    const ctx = this.ctx;
    if (!ctx || !this.postGain) return;
    const now = ctx.currentTime;
    try {
      this.postGain.gain.cancelScheduledValues(now);
      this.postGain.gain.setValueAtTime(Math.max(0.0001, this.postGain.gain.value), now);
      this.postGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    } catch {
      // Ignore audio param race.
    }
    const stopAt = now + 0.07;
    for (const voice of this.activeVoices) {
      voice.stop(stopAt);
    }
    this.activeVoices.clear();
    if (!this.muted) {
      setTimeout(() => {
        if (!this.muted && this.postGain && this.ctx) {
          const t = this.ctx.currentTime;
          this.postGain.gain.cancelScheduledValues(t);
          this.postGain.gain.setValueAtTime(POST_COMP_GAIN, t);
        }
      }, 90);
    }
  }

  public playCharge(durationMs: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.25, durationMs / 1000);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + dur);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.exponentialRampToValueAtTime(0.32, now + dur * 0.85);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.06);
    osc.connect(oscGain);
    oscGain.connect(this.bus);
    this.track(osc);
    osc.start(now);
    osc.stop(now + dur + 0.08);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(1950, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.exponentialRampToValueAtTime(0.22, now + dur * 0.9);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.05);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.bus);
    this.track(noise);
    noise.start(now);
    noise.stop(now + dur + 0.07);

    // Subtle crystalline core harmonic shimmer rising into pressurization peak.
    const shimmer = ctx.createOscillator();
    const shGain = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(740, now);
    shimmer.frequency.exponentialRampToValueAtTime(1480, now + dur);
    shGain.gain.setValueAtTime(0.001, now);
    shGain.gain.exponentialRampToValueAtTime(0.048, now + dur * 0.9);
    shGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
    shimmer.connect(shGain);
    shGain.connect(this.bus);
    this.track(shimmer);
    shimmer.start(now);
    shimmer.stop(now + dur + 0.06);
  }

  public playUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;

    // Mechanical latch snap.
    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(980, now);
    snap.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    sGain.gain.setValueAtTime(0.26, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    snap.connect(sGain);
    sGain.connect(this.bus);
    this.track(snap);
    snap.start(now);
    snap.stop(now + 0.085);

    // Lid lift air whoosh.
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.getNoiseBuffer(ctx);
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.Q.value = 1.5;
    wf.frequency.setValueAtTime(420, now + 0.03);
    wf.frequency.exponentialRampToValueAtTime(2200, now + 0.28);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.001, now + 0.03);
    wGain.gain.exponentialRampToValueAtTime(0.24, now + 0.14);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    whoosh.connect(wf);
    wf.connect(wGain);
    wGain.connect(this.bus);
    this.track(whoosh);
    whoosh.start(now + 0.03);
    whoosh.stop(now + 0.36);

    // Crisp crystalline diamond-seal chime on vault unlatch.
    this.playTone(ctx, 'sine', 1567.98, now + 0.015, 0.28, 0.14);
    this.playTone(ctx, 'sine', 2349.32, now + 0.035, 0.24, 0.085);
  }

  public playTick(velocityNorm: number, vibrate = false): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastTickAt < TICK_MIN_GAP_MS) return;
    this.lastTickAt = nowMs;

    if (vibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(4);
      } catch {
        // Ignore haptic refusal.
      }
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;
    // Pitch rises gently as the reel slows into its final tiles.
    const slowness = 1 - Math.max(0, Math.min(1, velocityNorm));
    const freq = 540 + slowness * 420;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.028);
    gain.gain.setValueAtTime(0.2 + slowness * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.bus);
    this.track(osc);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  public playDecelSwell(durationMs: number): void {
    if (this.decelSwellPlayed) return;
    this.decelSwellPlayed = true;
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.5, Math.min(2.2, durationMs / 1000));
    const notes = [220, 277.18, 329.63];

    for (const freq of notes) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + dur * 0.85);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.08);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bus);
      this.track(osc);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    }
  }

  public playTierHit(tier: LegendaryTier): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;

    if (tier === 'uncommon') {
      this.playTone(ctx, 'triangle', 523.25, now, 0.42, 0.24);
      this.playTone(ctx, 'sine', 659.25, now + 0.06, 0.48, 0.2);
      return;
    }

    if (tier === 'rare') {
      this.playTone(ctx, 'triangle', 440, now, 0.55, 0.24);
      this.playTone(ctx, 'sine', 554.37, now + 0.055, 0.65, 0.22);
      this.playTone(ctx, 'sine', 880, now + 0.11, 0.72, 0.18);
      return;
    }

    if (tier === 'epic') {
      // Sub-drop + sawtooth triad + high bell.
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.42);
      subG.gain.setValueAtTime(0.42, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      sub.connect(subG);
      subG.connect(this.bus);
      this.track(sub);
      sub.start(now);
      sub.stop(now + 0.5);

      const chord = [293.66, 369.99, 440, 587.33];
      for (const freq of chord) {
        const osc = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2400, now);
        filt.frequency.exponentialRampToValueAtTime(680, now + 0.95);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.bus);
        this.track(osc);
        osc.start(now);
        osc.stop(now + 1.05);
      }
      this.playTone(ctx, 'sine', 1174.66, now + 0.08, 0.9, 0.19);
      this.playTone(ctx, 'sine', 1760, now + 0.16, 0.85, 0.12);
      return;
    }

    // Divine: deep sub-bass (72 -> 30 Hz) + 7-voice chord + 10-bell cascade.
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(72, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.85);
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(subG);
    subG.connect(this.bus);
    this.track(sub);
    sub.start(now);
    sub.stop(now + 1.0);

    const chord = [130.81, 196.0, 261.63, 329.63, 392.0, 493.88, 587.33];
    for (let i = 0; i < chord.length; i++) {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(chord[i], now + i * 0.014);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(3200, now);
      filt.frequency.exponentialRampToValueAtTime(900, now + 1.6);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.11, now + 0.04 + i * 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.bus);
      this.track(osc);
      osc.start(now + i * 0.01);
      osc.stop(now + 1.85);
    }

    const bells = [783.99, 987.77, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 1975.53, 2093, 2637.02];
    for (let i = 0; i < bells.length; i++) {
      this.playTone(ctx, 'sine', bells[i], now + 0.1 + i * 0.075, 0.72, 0.12 - i * 0.006);
    }
  }

  public playStampThud(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.bus);
    this.track(osc);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    start: number,
    dur: number,
    peak: number,
  ): void {
    if (!this.bus) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, peak), start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(g);
    g.connect(this.bus);
    this.track(osc);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

export const chestReelSound = new ChestReelSoundEngine();
