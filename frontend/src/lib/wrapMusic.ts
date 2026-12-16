// The wrap's music: a small generative soundtrack built live in the browser,
// so there is no audio file to ship, download or buffer.
//
// It is a night-match atmosphere rather than a hit single — a pulsing
// sub-bass, a shimmering synth pad and a sparse arpeggio — that changes
// key and intensity as the deck moves. Each slide has its own mood: the
// tier reveal is loud, the duels are tense, the quiet stat slides settle
// back down.
//
// Everything is scheduled on the Web Audio clock, so the beats stay in
// time with each other no matter what the main thread is doing.

type OscillatorTypeName = OscillatorType;

/** The moods a slide can ask for. */
export type Mood = "reveal" | "chill" | "tense" | "victory" | "ambient";

interface MoodSpec {
  /** Root note of the chord, as a frequency. */
  root: number;
  /** Chord intervals, in semitones, stacked on the root. */
  chord: number[];
  /** Arpeggio note intervals, in semitones, cycled through. */
  arp: number[];
  /** How loud the drum pulse is, 0 to 1. */
  drums: number;
  /** How fast the arpeggio runs, in notes per second. */
  tempo: number;
  /** How much shimmer the pad has, 0 to 1. */
  air: number;
}

const MOODS: Record<Mood, MoodSpec> = {
  reveal: { root: 110, chord: [0, 7, 12, 16], arp: [0, 7, 12, 19, 12, 7], drums: 0.9, tempo: 6, air: 0.9 },
  chill: { root: 98, chord: [0, 7, 15, 22], arp: [0, 12, 7, 15], drums: 0.55, tempo: 3.2, air: 0.55 },
  tense: { root: 87, chord: [0, 6, 10, 15], arp: [0, 6, 10, 13], drums: 0.85, tempo: 7.5, air: 0.3 },
  victory: { root: 123, chord: [0, 4, 7, 12], arp: [0, 4, 7, 12, 16, 12], drums: 1, tempo: 8, air: 0.8 },
  ambient: { root: 82, chord: [0, 7, 14], arp: [0, 14], drums: 0.3, tempo: 2, air: 1 },
};

const semitone = (root: number, n: number) => root * Math.pow(2, n / 12);

/** A soft-knee compressor, so the layers never clip when they stack up. */
function makeCompressor(ctx: AudioContext) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 24;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.25;
  return comp;
}

/** A long, decaying reverb built from noise — cheaper than a convolver. */
function makeReverb(ctx: AudioContext, seconds: number) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      // Exponentially decaying noise reads as a room.
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = buffer;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  const dry = ctx.createGain();
  dry.gain.value = 0.85;
  const input = ctx.createGain();
  input.connect(dry).connect(ctx.destination);
  input.connect(convolver).connect(wet).connect(ctx.destination);
  return input;
}

export class WrapMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private reverbIn: GainNode | null = null;
  private padOsc: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;
  private drumBus: GainNode | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private mood: Mood = "chill";
  private enabled = false;

  get on() {
    return this.enabled;
  }

  async enable(): Promise<void> {
    if (this.enabled) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      // Browsers refuse to start the context before the player has
      // interacted with the page. Keep it anyway, and resume it on the
      // first tap — throwing it away here is what used to leave the wrap
      // silent.
      await this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
      return;
    }

    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = makeCompressor(ctx);
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.9;
    this.musicBus.connect(this.master);

    this.reverbIn = makeReverb(ctx, 3.2);

    // The pad: three detuned saws through a slow low-pass.
    const spec = MOODS[this.mood];
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 900;
    padFilter.Q.value = 0.8;
    this.padGain.connect(padFilter);
    padFilter.connect(this.musicBus);
    padFilter.connect(this.reverbIn);

    this.padOsc = spec.chord.slice(0, 3).map((n, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = semitone(spec.root * 2, n);
      osc.detune.value = (i - 1) * 7;
      const g = ctx.createGain();
      g.gain.value = 0.16;
      osc.connect(g).connect(this.padGain!);
      osc.start();
      return osc;
    });

    // The sub: the pulse under everything.
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0;
    this.subOsc = ctx.createOscillator();
    this.subOsc.type = "sine";
    this.subOsc.frequency.value = spec.root / 2;
    this.subOsc.connect(this.subGain).connect(this.master);
    this.subOsc.start();

    // Drums.
    this.drumBus = ctx.createGain();
    this.drumBus.gain.value = 0;
    this.drumBus.connect(this.master);

    this.enabled = true;
    this.nextNoteTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);

    // Fade in over a couple of seconds.
    this.master.gain.setValueAtTime(0, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2.4);
  }

  disable(): void {
    this.enabled = false;
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setValueAtTime(this.master.gain.value, ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35);
    }
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    // Stop the voices now, so a fast re-enable builds a clean graph rather
    // than reusing one that is about to be closed.
    for (const osc of this.padOsc) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.padOsc = [];
    try {
      this.subOsc?.stop();
      this.subOsc?.disconnect();
    } catch {
      /* already stopped */
    }
    this.subOsc = null;
    this.padGain = null;
    this.subGain = null;
    this.drumBus = null;
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.reverbIn = null;
  }

  /**
   * Resume a context the browser suspended because the player had not
   * interacted with the page yet. Safe to call as often as you like.
   */
  async resume(): Promise<void> {
    if (!this.ctx || this.ctx.state === "running") return;
    await this.ctx.resume().catch(() => undefined);
  }

  /** Switch the soundtrack to a new mood, without a gap. */
  setMood(mood: Mood) {
    if (mood === this.mood) return;
    this.mood = mood;
    const ctx = this.ctx;
    if (!ctx || !this.padOsc.length) return;
    const spec = MOODS[mood];
    const t = ctx.currentTime;

    // Retune the pad and the sub to the new chord.
    spec.chord.slice(0, 3).forEach((n, i) => {
      const osc = this.padOsc[i];
      if (!osc) return;
      osc.frequency.cancelScheduledValues(t);
      osc.frequency.setValueAtTime(osc.frequency.value, t);
      osc.frequency.exponentialRampToValueAtTime(semitone(spec.root * 2, n), t + 1.1);
    });
    if (this.subOsc) {
      this.subOsc.frequency.cancelScheduledValues(t);
      this.subOsc.frequency.setValueAtTime(this.subOsc.frequency.value, t);
      this.subOsc.frequency.exponentialRampToValueAtTime(spec.root / 2, t + 1.1);
    }
  }

  /** A stab of extra brightness — used on the reveal and the win. */
  accent() {
    if (!this.enabled || !this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const spec = MOODS[this.mood];
    const t = ctx.currentTime;
    [0, 7, 12, 19].forEach((n, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = semitone(spec.root * 4, n);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.14, t + i * 0.04 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.04 + 0.7);
      osc.connect(g);
      g.connect(this.musicBus!);
      g.connect(this.reverbIn!);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.75);
    });
  }

  /** The scheduler — queues the next few notes of the arpeggio and drums. */
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || !this.musicBus) return;
    const spec = MOODS[this.mood];
    const beat = 1 / spec.tempo;

    while (this.nextNoteTime < ctx.currentTime + 0.2) {
      this.playStep(this.nextNoteTime, spec, this.step);
      this.nextNoteTime += beat;
      this.step = (this.step + 1) % 16;
    }

    // The pad swells slowly, and the drums sit at the mood's level.
    if (this.padGain) {
      const target = 0.1 + spec.air * 0.16;
      this.padGain.gain.setTargetAtTime(target, ctx.currentTime, 0.6);
    }
    if (this.drumBus) {
      this.drumBus.gain.setTargetAtTime(spec.drums * 0.5, ctx.currentTime, 0.4);
    }
    if (this.subGain) {
      this.subGain.gain.setTargetAtTime(0.2, ctx.currentTime, 0.5);
    }
  }

  private playStep(time: number, spec: MoodSpec, step: number) {
    // The arpeggio: a note every step, with a quiet echo on the off-beats.
    const arpNote = spec.arp[step % spec.arp.length];
    const oct = step % 8 === 4 ? 2 : 1;
    this.voice(semitone(spec.root * oct, arpNote), time, 0.09, "triangle", 0.11);

    // The kick on the downbeats.
    if (step % 8 === 0) this.kick(time, 0.55);
    if (step % 8 === 4) this.kick(time, 0.3);

    // A hat on the off-eights.
    if (step % 4 === 2) this.hat(time, 0.07);

    // The sub pulses with the kick.
    if (this.subGain && this.subOsc && step % 8 === 0) {
      const t = time;
      this.subGain.gain.cancelScheduledValues(t);
      this.subGain.gain.setValueAtTime(0.34, t);
      this.subGain.gain.exponentialRampToValueAtTime(0.14, t + 0.42);
    }
  }

  /** One synth note, sent to the bus and to the reverb. */
  private voice(freq: number, time: number, dur: number, type: OscillatorTypeName, gain: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 3200;
    osc.connect(filter).connect(g);
    g.connect(this.musicBus!);
    g.connect(this.reverbIn!);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  /** The kick drum: a pitch-dropping sine. */
  private kick(time: number, gain: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);
    osc.connect(g).connect(this.drumBus!);
    osc.start(time);
    osc.stop(time + 0.32);
  }

  /** The hi-hat: a short burst of high-passed noise. */
  private hat(time: number, gain: number) {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.drumBus!);
    src.start(time);
  }
}

let shared: WrapMusic | null = null;

/** One engine for the whole wrap, shared by the prompt and the slides. */
export function wrapMusic(): WrapMusic {
  shared ??= new WrapMusic();
  return shared;
}
