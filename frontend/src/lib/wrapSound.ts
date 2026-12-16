// The wrap's sound, as one thing.
//
// There are two engines — the stadium effects (lib/wrapAudio.ts) and the
// soundtrack (lib/wrapMusic.ts) — and they used to be toggled separately,
// which let them drift out of step: one on, one off. This is the single
// switch that keeps them together.
//
// The wrap starts with the sound ON. Browsers will not let an AudioContext
// run before the player has interacted with the page, so the context is
// built immediately but stays suspended; the first tap on the wrap resumes
// it. Nothing is ever muted behind the player's back.

import { wrapAudio } from "./wrapAudio";
import { wrapMusic, type Mood } from "./wrapMusic";

export interface WrapSound {
  /** True when the sound is switched on. */
  readonly on: boolean;
  /** Build the audio graph, ready for the player's first tap. */
  start(): Promise<void>;
  /** Turn it on or off. Returns whether it is now on. */
  toggle(): Promise<boolean>;
  /** Resume a context the browser suspended before the first tap. */
  resume(): Promise<void>;
  /** Switch the soundtrack's mood. */
  mood(mood: Mood): void;
  /** A stab of extra brightness — the reveal and the win. */
  accent(): void;
}

class SoundController implements WrapSound {
  private state = true;

  get on() {
    return this.state;
  }

  /**
   * Start the sound up. The engines are built straight away so the first
   * tap only has to resume the context, not build a graph from scratch.
   */
  async start(): Promise<void> {
    if (!this.state) return;
    await wrapAudio().enable();
    await wrapMusic().enable();
  }

  async toggle(): Promise<boolean> {
    if (this.state) {
      this.state = false;
      wrapAudio().disable();
      wrapMusic().disable();
      this.broadcast();
      return false;
    }
    this.state = true;
    await wrapAudio().enable();
    await wrapMusic().enable();
    this.broadcast();
    return true;
  }

  /** Tell the prompt and the deck that the switch has moved. */
  private broadcast() {
    window.dispatchEvent(new Event("noisers-wrap-sound"));
  }

  async resume(): Promise<void> {
    if (!this.state) return;
    await wrapAudio().resume();
    await wrapMusic().resume();
  }

  mood(mood: Mood) {
    if (!this.state) return;
    wrapMusic().setMood(mood);
  }

  accent() {
    if (!this.state) return;
    wrapMusic().accent();
  }
}

let shared: SoundController | null = null;

/** One sound switch for the whole wrap. */
export function wrapSound(): WrapSound {
  shared ??= new SoundController();
  return shared;
}
