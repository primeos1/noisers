// The prompt that greets a player the moment they claim their shirt.
//
// It answers one question — "what tier am I?" — with the reveal, names the
// archetype, and then opens the full wrap. Shown over a dimmed page, the
// way a share sheet rises.

import { useEffect, useMemo, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { buildWrap, type Wrap } from "../../lib/wrap";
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
  const { player, tier, archetype, stats } = wrap;
  const first = player.name.split(" ")[0];

  const style = {
    "--wrap-metal": tier.metal,
    "--wrap-bright": tier.bright,
    "--wrap-ink": tier.ink,
  } as CSSProperties;

  const sparks = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        s: 2 + (i % 3) * 1.4,
        left: `${(i * 9.7 + 4) % 94}%`,
        dx: `${((i % 5) - 2) * 12}px`,
        d: `${(i % 6) * 0.8}s`,
      })),
    [],
  );

  return (
    <div
      className="wrap-stage"
      style={style}
      role="dialog"
      aria-modal="true"
      aria-label={`${player.name}'s tier reveal`}
    >
      <div className="wrap-pitch" />
      <div className="wrap-turf" />
      <div
        className="wrap-field"
        style={{ background: `radial-gradient(90% 60% at 50% 0%, ${tier.field} 0%, transparent 72%)` }}
      />

      {sparks.map((sp, i) => (
        <span
          key={i}
          className="wrap-spark"
          style={{ left: sp.left, "--s": `${sp.s}px`, "--dx": sp.dx, "--d": sp.d } as CSSProperties}
        />
      ))}

      <div className="wrap-panel" data-state="current">
        <div className="wrap-panel-inner items-center text-center">
          <p className="wrap-line text-sm" style={{ color: "var(--wrap-bright)" }}>
            That is your shirt
          </p>

          <div className="wrap-face h-40 w-40 shrink-0 rounded-full sm:h-52 sm:w-52">
            <img src={player.photo} alt="" className="h-full w-full object-cover" />
          </div>

          <h2 className="wrap-head text-4xl sm:text-5xl">
            {first}, you are
          </h2>

          <span className="wrap-stamp wrap-stamp-in inline-block w-fit px-4 py-2 text-2xl sm:text-3xl">{tier.label}</span>

          <p className="wrap-line text-center text-base sm:text-lg">{tier.verdict}</p>

          <p className="wrap-line text-center text-base sm:text-lg">{archetype.line}</p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-sm text-mist">
            <span>
              <b className="font-display text-xl font-bold text-paper">{stats.appearances}</b> games
            </span>
            <span>
              <b className="font-display text-xl font-bold text-paper">{stats.goals}</b> goals
            </span>
            <span>
              <b className="font-display text-xl font-bold text-paper">{stats.assists}</b> assists
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <button type="button" className="wrap-share" onClick={onOpen}>
              Show me my wrap
            </button>
            <button type="button" className="wrap-chip" onClick={onClose}>
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
