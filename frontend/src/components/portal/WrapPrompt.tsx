// The prompt that greets a player the moment they claim their shirt.
//
// It answers one question — "what tier am I?" — with the reveal, names the
// archetype, and then opens the full wrap. Shown over a dimmed page, the
// way a share sheet rises.
//
// The card is built like a trading card: the player cut out of the frame,
// the tier stamped over them, and the numbers along the bottom. Sound is
// off until the player asks for it.

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { buildWrap, type Wrap } from "../../lib/wrap";
import { wrapAudio } from "../../lib/wrapAudio";
import { wrapSound } from "../../lib/wrapSound";
import type { Player } from "../../lib/clubData";
import type { MatchDayEvent } from "../../lib/matchDay";
import type { CardRecord } from "../../lib/cards";

export default function WrapPrompt({
  player,
  squad,
  events,
  cards,
  onOpen,
  onClose,
}: {
  player: Player;
  squad: Player[];
  events: MatchDayEvent[];
  cards: CardRecord[];
  onOpen: () => void;
  onClose: () => void;
}) {
  const wrap = useMemo(() => buildWrap(player, squad, events, cards), [player, squad, events, cards]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <PromptBody wrap={wrap} onOpen={onOpen} onClose={onClose} />,
    document.body,
  );
}

function PromptBody({ wrap, onOpen, onClose }: { wrap: Wrap; onOpen: () => void; onClose: () => void }) {
  const { player, tier, archetype, stats, relations } = wrap;
  const first = player.name.split(" ")[0];
  const [soundOn, setSoundOn] = useState(true);
  const audio = useMemo(() => wrapAudio(), []);
  const sound = useMemo(() => wrapSound(), []);

  // The switch is shared with the deck, so read it back rather than
  // keeping a second copy of the state.
  useEffect(() => {
    const sync = () => setSoundOn(sound.on);
    sync();
    window.addEventListener("noisers-wrap-sound", sync);
    return () => window.removeEventListener("noisers-wrap-sound", sync);
  }, [sound]);

  // The sound is on from the start. The browser holds the audio context
  // until the player interacts, so the first tap resumes it.
  useEffect(() => {
    void sound.start();
  }, [sound]);

  useEffect(() => {
    const resume = () => {
      void sound.resume();
    };
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, [sound]);

  const style = {
    "--wrap-metal": tier.metal,
    "--wrap-bright": tier.bright,
    "--wrap-ink": tier.ink,
  } as CSSProperties;

  const sparks = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        s: 2 + (i % 3) * 1.4,
        left: `${(i * 9.7 + 4) % 94}%`,
        dx: `${((i % 5) - 2) * 12}px`,
        d: `${(i % 6) * 0.8}s`,
      })),
    [],
  );

  async function toggleSound() {
    const on = await sound.toggle();
    setSoundOn(on);
    if (on) {
      sound.mood("reveal");
      sound.accent();
      audio.blip(880);
    }
  }

  return (
    <div
      className="wrap-stage wrap-prompt"
      style={style}
      role="dialog"
      aria-modal="true"
      aria-label={`${player.name}'s tier reveal`}
    >
      <div className="wrap-pitch" />
      <div className="wrap-turf" />
      <div className="wrap-sweep" />
      <div
        className="wrap-field"
        style={{ background: `radial-gradient(90% 60% at 50% 0%, ${tier.field} 0%, transparent 72%)` }}
      />
      <div className="wrap-vignette" aria-hidden="true" />

      {sparks.map((sp, i) => (
        <span
          key={i}
          className="wrap-spark"
          style={{ left: sp.left, "--s": `${sp.s}px`, "--dx": sp.dx, "--d": sp.d } as CSSProperties}
        />
      ))}

      <div className="wrap-panel" data-state="current">
        <div className="wrap-panel-inner wrap-prompt-inner">
          <p className="wrap-kicker justify-center">
            <span>Noisers FC</span>
            <i />
            <span>Your card</span>
          </p>

          {/* The card itself: the player cut out, the tier stamped over. */}
          <div className="wrap-prompt-card">
            <div className="wrap-prompt-foil" aria-hidden="true" />
            <div className="wrap-prompt-photo">
              <img src={player.photo} alt="" />
            </div>
            <span className="wrap-prompt-number">{player.number}</span>
            <span className="wrap-stamp wrap-stamp-in wrap-prompt-stamp">{tier.label}</span>
          </div>

          <h2 className="wrap-prompt-name">
            {first}
            <span>{player.name.slice(first.length).trim()}</span>
          </h2>

          <p className="wrap-line text-center text-base sm:text-lg">{tier.verdict}</p>

          <p className="wrap-prompt-archetype" style={{ color: archetype.accent }}>
            {archetype.title}
          </p>

          <div className="wrap-prompt-stats">
            <span>
              <b>{stats.appearances}</b> games
            </span>
            <span>
              <b>{stats.goals}</b> goals
            </span>
            <span>
              <b>{stats.assists}</b> assists
            </span>
          </div>

          {/* The two people who defined the season, named up front. */}
          {relations.bestMate || relations.nemesis ? (
            <div className="wrap-prompt-links">
              {relations.bestMate ? (
                <span>
                  <i>Best mate</i>
                  {relations.bestMate.player.name.split(" ")[0]}
                </span>
              ) : null}
              {relations.nemesis ? (
                <span>
                  <i>Nemesis</i>
                  {relations.nemesis.player.name.split(" ")[0]}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="wrap-prompt-actions">
            <button type="button" className="wrap-share" onClick={onOpen}>
              Show me my wrap
            </button>
            <button type="button" className="wrap-chip" onClick={onClose}>
              Later
            </button>
            <button
              type="button"
              className="wrap-chip"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
              style={soundOn ? { color: tier.bright, borderColor: `${tier.metal}66` } : undefined}
            >
              {soundOn ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18.5 5.5a9 9 0 0 1 0 13" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
