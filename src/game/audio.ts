import type { PersistedSettings, SimEvent, ThemeId } from './types';

export type Mood = 'title' | ThemeId | 'finale';

interface MoodDef {
  bpm: number;
  chords: number[][];
  bells: number[];
  density: number;
  padWave: OscillatorType;
  padCutoff: number;
  bellWave: OscillatorType;
  pulse: number;
  detune: number;
}

const MOODS: Record<Mood, MoodDef> = {
  title: {
    bpm: 62,
    chords: [
      [38, 50, 57, 60, 64, 65],
      [34, 46, 53, 57, 62, 65],
      [41, 53, 57, 60, 64, 67],
      [36, 48, 55, 62, 64, 69],
    ],
    bells: [74, 77, 79, 81, 84, 86, 89, 91],
    density: 4,
    padWave: 'sawtooth',
    padCutoff: 640,
    bellWave: 'sine',
    pulse: 0.18,
    detune: 5,
  },
  archive: {
    bpm: 65,
    chords: [
      [38, 50, 57, 60, 64, 65],
      [34, 46, 53, 57, 62, 65],
      [41, 53, 57, 60, 64, 67],
      [36, 48, 55, 62, 64, 69],
    ],
    bells: [74, 77, 79, 81, 84, 86, 89, 91, 93],
    density: 5,
    padWave: 'sawtooth',
    padCutoff: 680,
    bellWave: 'sine',
    pulse: 0,
    detune: 6,
  },
  foundry: {
    bpm: 72,
    chords: [
      [45, 52, 57, 59, 64, 67],
      [41, 53, 57, 60, 64, 67],
      [50, 57, 60, 64, 65, 69],
      [40, 52, 59, 62, 64, 67],
    ],
    bells: [69, 72, 76, 79, 81, 84, 86, 88, 91],
    density: 4,
    padWave: 'sawtooth',
    padCutoff: 780,
    bellWave: 'triangle',
    pulse: 0.5,
    detune: 8,
  },
  meridian: {
    bpm: 70,
    chords: [
      [49, 56, 61, 63, 68, 73],
      [45, 52, 57, 61, 64, 68],
      [42, 49, 54, 57, 61, 64],
      [47, 54, 59, 63, 66, 68],
    ],
    bells: [73, 76, 78, 80, 83, 85, 88, 90, 92],
    density: 6,
    padWave: 'triangle',
    padCutoff: 1700,
    bellWave: 'sine',
    pulse: 0,
    detune: 4,
  },
  aperture: {
    bpm: 58,
    chords: [
      [36, 48, 55, 59, 62, 64],
      [45, 52, 55, 59, 60, 64],
      [41, 53, 57, 60, 64, 67],
      [43, 50, 55, 59, 64, 69],
    ],
    bells: [72, 74, 76, 79, 81, 84, 86, 88, 91, 93],
    density: 4,
    padWave: 'sawtooth',
    padCutoff: 1180,
    bellWave: 'sine',
    pulse: 0,
    detune: 7,
  },
  finale: {
    bpm: 60,
    chords: [
      [38, 50, 57, 61, 64, 66],
      [47, 54, 57, 62, 66, 69],
      [43, 50, 55, 59, 62, 66],
      [45, 52, 57, 61, 64, 66],
    ],
    bells: [74, 76, 78, 81, 83, 86, 88, 90, 93, 95],
    density: 6,
    padWave: 'sawtooth',
    padCutoff: 1050,
    bellWave: 'sine',
    pulse: 0.22,
    detune: 7,
  },
};

const CHANNEL_PITCH = [74, 76, 81, 86];

function mtof(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Entirely procedural soundtrack and sound effects built on WebAudio.
 * No sample files: pads, bells and impacts are synthesised at run time.
 */
export class Soundscape {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicVol!: GainNode;
  private musicSum!: GainNode;
  private sfxVol!: GainNode;
  private convolver!: ConvolverNode;
  private noise: AudioBuffer | null = null;

  private mood: Mood = 'title';
  private moodBus: GainNode | null = null;
  private moodSend: GainNode | null = null;
  private bar = 0;
  private nextBarTime = 0;
  private timer: number | null = null;
  private duckValue = 1;
  private lastStep = 0;
  private lastPush = 0;
  private settings: PersistedSettings;

  constructor(settings: PersistedSettings) {
    this.settings = { ...settings };
  }

  /** Must be called from a user gesture the first time. Safe to call repeatedly. */
  unlock(): void {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(ctx.destination);

      this.musicVol = ctx.createGain();
      this.musicVol.gain.value = 1;
      this.musicVol.connect(this.master);

      this.musicSum = ctx.createGain();
      this.musicSum.gain.value = 1;
      this.musicSum.connect(this.musicVol);

      this.sfxVol = ctx.createGain();
      this.sfxVol.gain.value = 1;
      this.sfxVol.connect(this.master);

      this.convolver = ctx.createConvolver();
      this.convolver.buffer = this.makeImpulse(ctx, 2.9, 2.4);
      const wet = ctx.createGain();
      wet.gain.value = 0.9;
      this.convolver.connect(wet).connect(this.musicSum);

      this.noise = this.makeNoise(ctx, 2);
      this.applyVolumes(true);
      this.startMoodBus();
      this.nextBarTime = ctx.currentTime + 0.16;
      this.bar = 0;
      this.timer = window.setInterval(() => this.schedule(), 110);
      this.schedule();
    } catch {
      /* Audio is an enhancement; the game runs silently if WebAudio fails. */
    }
  }

  applySettings(settings: PersistedSettings): void {
    this.settings = { ...settings };
    if (this.ctx) this.applyVolumes(false);
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (!this.ctx) return;
    this.fadeMoodBus(0.7);
    this.startMoodBus();
    this.bar = 0;
    this.nextBarTime = this.ctx.currentTime + 0.12;
  }

  /** 1 = normal music level, lower values duck under pause overlays. */
  duck(value: number): void {
    this.duckValue = clamp01(value);
    if (this.ctx) this.applyVolumes(false);
  }

  private applyVolumes(immediate: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : 0.9;
    const music = Math.pow(clamp01(this.settings.music), 1.5) * 0.86 * this.duckValue;
    const sfx = Math.pow(clamp01(this.settings.sfx), 1.5) * 1.05;
    if (immediate) {
      this.master.gain.value = master;
      this.musicVol.gain.value = music;
      this.sfxVol.gain.value = sfx;
    } else {
      this.master.gain.setTargetAtTime(master, t, 0.04);
      this.musicVol.gain.setTargetAtTime(music, t, 0.12);
      this.sfxVol.gain.setTargetAtTime(sfx, t, 0.04);
    }
  }

  // ------------------------------------------------------------- synthesis

  private makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        lp = lp * 0.58 + white * 0.42;
        data[i] = lp * Math.pow(1 - t, decay) * (i < 220 ? i / 220 : 1);
      }
    }
    return buf;
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private startMoodBus(): void {
    if (!this.ctx) return;
    const bus = this.ctx.createGain();
    bus.gain.value = 0.0001;
    bus.gain.setTargetAtTime(1, this.ctx.currentTime, 0.35);
    bus.connect(this.musicSum);
    const send = this.ctx.createGain();
    send.gain.value = 0.42;
    bus.connect(send).connect(this.convolver);
    this.moodBus = bus;
    this.moodSend = send;
  }

  private fadeMoodBus(seconds: number): void {
    if (!this.ctx) return;
    const bus = this.moodBus;
    const send = this.moodSend;
    if (bus) {
      const t = this.ctx.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setTargetAtTime(0.0001, t, seconds / 4);
      window.setTimeout(() => {
        try {
          bus.disconnect();
          send?.disconnect();
        } catch {
          /* already gone */
        }
      }, seconds * 1500 + 900);
    }
    this.moodBus = null;
    this.moodSend = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    const bus = this.moodBus;
    if (!ctx || !bus) return;
    if (ctx.state !== 'running') return;
    const def = MOODS[this.mood];
    const barDur = (8 * 60) / def.bpm;
    if (this.nextBarTime < ctx.currentTime - 1.5) this.nextBarTime = ctx.currentTime + 0.1;
    let guard = 0;
    while (this.nextBarTime < ctx.currentTime + 0.7 && guard < 4) {
      this.scheduleBar(def, this.bar, this.nextBarTime, barDur, bus);
      this.nextBarTime += barDur;
      this.bar++;
      guard++;
    }
  }

  private scheduleBar(def: MoodDef, bar: number, start: number, barDur: number, bus: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const chord = def.chords[bar % def.chords.length];
    const beat = 60 / def.bpm;
    const end = start + barDur;

    // Low foundation.
    this.padVoice(mtof(chord[0]), start, barDur + 1.4, 0.062, 'sine', Math.min(320, def.padCutoff), 0, bus, 0.35);
    // Warm chord.
    for (let i = 1; i < chord.length; i++) {
      const gain = 0.03 * (i === chord.length - 1 ? 0.72 : 1);
      this.padVoice(mtof(chord[i]), start, barDur + 1.5, gain, def.padWave, def.padCutoff + i * 40, i * 0.07, bus, 0.55);
    }

    // An occasional high halo tone.
    if (bar % 2 === 1) {
      const top = chord[chord.length - 1] + 12;
      this.padVoice(mtof(top), start + beat * 2, beat * 4, 0.014, 'sine', 3200, 0.4, bus, 0.9);
    }

    // Sparse glass bells wandering through the chord's mood scale.
    const chosen = new Set<number>();
    const count = def.density + (bar % 3 === 0 ? 1 : 0);
    for (let n = 0; n < count; n++) {
      const slot = Math.floor(Math.random() * 15);
      if (chosen.has(slot)) continue;
      chosen.add(slot);
      const t = start + slot * (beat / 2) + (Math.random() - 0.5) * 0.025;
      const note = def.bells[Math.floor(Math.random() * def.bells.length)];
      const vel = 0.05 + Math.random() * 0.04;
      this.bell(mtof(note), t, 1.6 + Math.random() * 2.2, vel, def.bellWave, bus, 1.15);
    }

    // Mechanical pulse for tense or processional moods.
    if (def.pulse > 0) {
      for (let b = 0; b < 8; b++) {
        const v = def.pulse * (b % 2 === 0 ? 0.055 : 0.028);
        this.thump(start + b * beat, v, b % 4 === 0);
      }
    }
    void end;
  }

  private padVoice(
    freq: number,
    start: number,
    dur: number,
    gain: number,
    wave: OscillatorType,
    cutoff: number,
    delay: number,
    bus: GainNode,
    reverb = 0.5,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = start + delay;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + 1.5);
    env.gain.setValueAtTime(gain, t + Math.max(1.6, dur - 1.8));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.4;
    const detunes = [-5, 6];
    for (const d of detunes) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq;
      osc.detune.value = d;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.1);
    }
    filter.connect(env);
    env.connect(bus);
    void reverb;
  }

  private bell(
    freq: number,
    time: number,
    dur: number,
    gain: number,
    wave: OscillatorType,
    bus: AudioNode,
    reverb = 0.6,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const partials: Array<[number, number, number]> = [
      [1, 1, 1],
      [2.01, 0.28, 0.62],
      [3.02, 0.09, 0.4],
    ];
    for (const [ratio, amp, dscale] of partials) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq * ratio;
      const g = ctx.createGain();
      const t = time;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dscale);
      osc.connect(g).connect(bus);
      osc.start(t);
      osc.stop(t + dur * dscale + 0.05);
    }
  }

  private thump(time: number, gain: number, accent: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 92 : 76, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(g).connect(this.moodBus ?? this.musicSum);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  // ------------------------------------------------------------------- SFX

  private tone(
    freq: number,
    dur: number,
    opts: {
      type?: OscillatorType;
      gain?: number;
      slideTo?: number;
      delay?: number;
      attack?: number;
      curve?: 'exp' | 'lin';
    } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { type = 'sine', gain = 0.1, slideTo, delay = 0, attack = 0.006, curve = 'exp' } = opts;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo !== undefined) {
      if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      else osc.frequency.linearRampToValueAtTime(Math.max(20, slideTo), t + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.sfxVol);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private noiseBurst(
    dur: number,
    opts: {
      type?: BiquadFilterType;
      freq?: number;
      sweepTo?: number;
      q?: number;
      gain?: number;
      delay?: number;
      attack?: number;
    } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const { type = 'bandpass', freq = 900, sweepTo, q = 0.8, gain = 0.08, delay = 0, attack = 0.004 } = opts;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (sweepTo !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.sfxVol);
    src.start(t, Math.random() * 0.8, dur + 0.05);
  }

  private sfxBell(freq: number, gain: number, dur: number, delay = 0, wave: OscillatorType = 'sine'): void {
    if (!this.ctx) return;
    this.bell(freq, this.ctx.currentTime + delay, dur, gain, wave, this.sfxVol, 0);
    // Touch of airy sparkle.
    this.tone(freq * 2, dur * 0.4, { type: 'sine', gain: gain * 0.16, delay });
  }

  private now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private pitchFor(channel: number): number {
    return mtof(CHANNEL_PITCH[Math.abs(channel) % CHANNEL_PITCH.length]);
  }

  playUi(kind: 'move' | 'click' = 'click'): void {
    this.unlock();
    if (kind === 'move') this.tone(680, 0.05, { type: 'sine', gain: 0.025, slideTo: 740 });
    else {
      this.tone(520, 0.09, { type: 'triangle', gain: 0.06, slideTo: 660 });
      this.tone(1040, 0.12, { type: 'sine', gain: 0.025, delay: 0.03 });
    }
  }

  handleEvents(events: SimEvent[]): void {
    if (!this.ctx) return;
    for (const e of events) {
      switch (e.type) {
        case 'jump':
          this.tone(300, 0.14, { type: 'triangle', gain: 0.075, slideTo: 590 });
          this.noiseBurst(0.09, { freq: 1500, gain: 0.03, q: 0.6 });
          break;
        case 'land': {
          const force = 'force' in e ? e.force : 0.4;
          this.tone(120, 0.13, { type: 'sine', gain: 0.07 + force * 0.07, slideTo: 52 });
          this.noiseBurst(0.07, { type: 'lowpass', freq: 520, gain: 0.035 + force * 0.03 });
          break;
        }
        case 'step': {
          const t = this.now();
          if (t - this.lastStep > 0.07) {
            this.lastStep = t;
            this.noiseBurst(0.028, { type: 'lowpass', freq: 620, gain: 0.022 });
          }
          break;
        }
        case 'plateOn':
          this.sfxBell(this.pitchFor(e.channel), 0.085, 1.0);
          this.sfxBell(this.pitchFor(e.channel) * 1.5, 0.03, 0.7, 0.02);
          break;
        case 'plateOff':
          this.tone(this.pitchFor(e.channel) * 0.72, 0.16, { type: 'sine', gain: 0.035, slideTo: 240 });
          break;
        case 'relayOn':
          this.sfxBell(this.pitchFor(e.channel), 0.075, 0.8);
          this.sfxBell(this.pitchFor(e.channel) * 2, 0.04, 0.55, 0.085);
          break;
        case 'relayOff':
          this.sfxBell(this.pitchFor(e.channel) * 0.75, 0.03, 0.4);
          break;
        case 'gateOpen': {
          const f = this.pitchFor(e.channel);
          this.noiseBurst(0.5, { freq: 420, sweepTo: 2800, gain: 0.055, q: 0.7 });
          this.tone(f * 0.5, 0.4, { type: 'sine', gain: 0.05, slideTo: f, attack: 0.05 });
          this.sfxBell(f, 0.04, 0.9, 0.08);
          break;
        }
        case 'gateClose':
          this.noiseBurst(0.35, { freq: 1900, sweepTo: 360, gain: 0.04, q: 0.7 });
          this.tone(this.pitchFor(e.channel) * 0.5, 0.3, { type: 'sine', gain: 0.035, slideTo: 130 });
          break;
        case 'channel':
          if (e.active) this.tone(this.pitchFor(e.channel) * 0.5, 0.55, { type: 'sine', gain: 0.024, attack: 0.12 });
          break;
        case 'fold':
          this.noiseBurst(0.42, { freq: 500, sweepTo: 3400, gain: 0.06, q: 0.9 });
          this.tone(196, 0.5, { type: 'sine', gain: 0.09, slideTo: 784, attack: 0.07 });
          this.sfxBell(587.33, 0.055, 1.0, 0.16);
          this.sfxBell(880, 0.035, 1.1, 0.25);
          break;
        case 'clear':
          this.noiseBurst(0.5, { freq: 3200, sweepTo: 260, gain: 0.06, q: 0.7 });
          this.tone(620, 0.45, { type: 'triangle', gain: 0.05, slideTo: 140 });
          break;
        case 'death': {
          const voidDeath = e.cause === 'void';
          this.noiseBurst(0.28, { type: 'lowpass', freq: 1400, sweepTo: 160, gain: 0.11 });
          this.tone(voidDeath ? 260 : 200, 0.42, { type: 'sawtooth', gain: 0.06, slideTo: 58 });
          this.tone(92, 0.3, { type: 'sine', gain: 0.12, slideTo: 40 });
          break;
        }
        case 'respawn':
          if (e.cause === 'fold') {
            this.noiseBurst(0.24, { freq: 2200, sweepTo: 700, gain: 0.028, q: 0.6 });
            this.tone(392, 0.2, { type: 'sine', gain: 0.03, slideTo: 523.25 });
          } else if (e.cause === 'death') {
            this.tone(261.63, 0.32, { type: 'sine', gain: 0.045, slideTo: 392, attack: 0.06 });
            this.sfxBell(523.25, 0.028, 0.7, 0.08);
          } else {
            this.tone(440, 0.18, { type: 'sine', gain: 0.03, slideTo: 660 });
          }
          break;
        case 'echoSettle':
          this.sfxBell(1174.66, 0.04, 1.5);
          this.sfxBell(1760, 0.022, 1.7, 0.06);
          break;
        case 'push': {
          const t = this.now();
          if (t - this.lastPush > 0.07) {
            this.lastPush = t;
            this.noiseBurst(0.07, { freq: 240, gain: 0.03, q: 0.9 });
            this.tone(74, 0.07, { type: 'sine', gain: 0.03 });
          }
          break;
        }
        case 'complete':
          this.completeJingle();
          break;
        default:
          break;
      }
    }
  }

  private completeJingle(): void {
    const notes = [293.66, 440, 587.33, 739.99, 880, 1174.66];
    notes.forEach((f, i) => {
      this.sfxBell(f, 0.06, 2.2, i * 0.09, 'sine');
      this.tone(f * 0.5, 1.2, { type: 'sine', gain: 0.035, delay: i * 0.09, attack: 0.04 });
    });
    this.noiseBurst(1.2, { freq: 3000, sweepTo: 7500, gain: 0.028, q: 0.8, attack: 0.2 });
  }

  playNewBest(): void {
    if (!this.ctx) return;
    [880, 1108.73, 1318.51].forEach((f, i) => this.sfxBell(f, 0.045, 1.1, 0.12 + i * 0.09));
  }
}
