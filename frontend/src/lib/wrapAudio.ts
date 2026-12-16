// The wrap's sound: a stadium built out of Web Audio, so there is no audio
// file to ship or download.
//
// Three layers:
//   - a crowd murmur (filtered noise) that swells when a slide lands,
//   - a short whoosh between slides,
//   - a fanfare for the tier reveal.
//
// Browsers only allow sound after a user gesture, so the player turns it on
// with the sound button. Nothing here is essential — the wrap reads fine
// in silence.

type OscillatorTypeName = OscillatorType;

export class WrapAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private crowd: GainNode | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private enabled = false;

  /** True once the player has turned the sound on. */
  get on() {
    return this.enabled;
  }

  /** Turn the sound on or off. Returns whether it is now on. */
  async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.disable();
      return false;
    }
    await this.enable();
    return this.enabled;
  }

  /**
   * Resume a context the browser suspended because the player had not
   * interacted with the page yet. Safe to call as often as you like.
   */
  async resume(): Promise<void> {
    if (!this.ctx || this.ctx.state === "running") return;
    await this.ctx.resume().catch(() => undefined);
  }

  async enable(): Promise<void> {
    if (this.enabled) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      // Browsers refuse to start the context before the player has
      // interacted with the page. Keep the context anyway — throwing it
      // away here is what used to leave the wrap silent — and resume it
      // on the first tap.
      await this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
      return;
    }

    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.crowd = ctx.createGain();
    this.crowd.gain.value = 0.16;
    this.crowd.connect(this.master);

    // The crowd: brown-ish noise through a low band-pass, which reads as a
    // distant murmuring crowd rather than white noise.
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 4);
    noise.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 620;
    lowpass.Q.value = 0.6;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 340;
    bandpass.Q.value = 0.8;

    noise.connect(lowpass).connect(bandpass).connect(this.crowd);
    noise.start();
    this.crowdSource = noise;

    this.enabled = true;
    // Fade the whole thing in rather than switching it on.
    this.master.gain.setValueAtTime(0, ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.2);
  }

  disable(): void {
    this.enabled = false;
    // Tear the graph down now, not on a timer: a timer leaves the old
    // context alive for a moment, and a fast re-enable would build on the
    // context that is about to be closed.
    this.crowdSource?.stop();
    this.crowdSource?.disconnect();
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
    this.crowd = null;
    this.crowdSource = null;
  }

  /** A short swell, as if the crowd noticed something. */
  swell(amount = 1) {
    if (!this.enabled || !this.ctx || !this.crowd) return;
    const t = this.ctx.currentTime;
    const peak = Math.min(0.16 + 0.2 * amount, 0.5);
    this.crowd.gain.cancelScheduledValues(t);
    this.crowd.gain.setValueAtTime(this.crowd.gain.value, t);
    this.crowd.gain.linearRampToValueAtTime(peak, t + 0.35);
    this.crowd.gain.linearRampToValueAtTime(0.16, t + 2.2);
  }

  /** The sound of moving to the next slide. */
  whoosh() {
    this.tone(320, 0.26, 0.05, "sine", 520);
    this.noiseBurst(0.3, 0.03, 1800);
  }

  /** A short blip, for taps and counts. */
  blip(pitch = 660) {
    this.tone(pitch, 0.09, 0.05, "square");
  }

  /** The tier reveal: a rising fanfare. */
  fanfare() {
    if (!this.enabled || !this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.7, 0.075, "triangle", undefined, i * 0.11));
    this.noiseBurst(0.6, 0.05, 900);
    this.swell(1);
  }

  /** A low thud, for the last slide. */
  thud() {
    this.tone(110, 0.5, 0.09, "sine", 70);
    this.noiseBurst(0.4, 0.05, 420);
  }

  /** A stadium boo — the nemesis slide. */
  boo() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // A detuned pair sliding down, over a band of noise.
    this.tone(180, 0.9, 0.05, "sawtooth", 90, 0);
    this.tone(184, 0.9, 0.045, "sawtooth", 92, 0.02);
    this.noiseBurst(1.1, 0.05, 700);
    void t;
  }

  /** A rising cheer — the victory slide. */
  cheer() {
    if (!this.enabled || !this.ctx || !this.crowd) return;
    this.swell(1.6);
    this.tone(392, 0.9, 0.06, "triangle", 784);
    this.noiseBurst(0.9, 0.045, 1400);
  }

  /** A referee's whistle — two quick chirps. */
  whistle() {
    if (!this.enabled || !this.ctx) return;
    for (const at of [0, 0.16]) {
      this.tone(2450, 0.14, 0.05, "sine", 2750, at);
      this.tone(3150, 0.14, 0.035, "sine", 3400, at);
      this.noiseBurst(0.13, 0.02, 3000);
    }
  }

  /** A heavy drum hit — the duel slides. */
  hit() {
    this.tone(82, 0.6, 0.12, "sine", 48);
    this.noiseBurst(0.3, 0.06, 900);
  }

  /** A soft tick, for taps and toggles. */
  tick() {
    this.tone(1400, 0.05, 0.03, "square");
  }

  private tone(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorTypeName = "sine",
    slideTo?: number,
    at = 0,
  ) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseBurst(dur: number, gain: number, cutoff: number) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.5);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(cutoff * 0.25, 120), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  /** A loop of noise to feed through the filters. */
  private noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Brown noise — integrated white noise, which is lower and softer.
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }
}

/** One engine for the whole wrap, shared by the prompt and the slides. */
let shared: WrapAudio | null = null;

export function wrapAudio(): WrapAudio {
  shared ??= new WrapAudio();
  return shared;
}
