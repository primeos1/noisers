// The player's Wrap — a full-bleed, swipeable year in review.
//
// Each slide is one fact about the player, told with a big number and a
// line of copy. The colours come from the player's tier (see lib/wrap.ts),
// so the whole thing wears the same metal as their trading card. The
// slides scroll vertically, tap left/right to move between them, and the
// last one offers a share.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useReducedMotion } from "../../lib/useReducedMotion";
import { ordinal } from "../../lib/insights";
import { wrapShareText, type Wrap } from "../../lib/wrap";

type Slide = { id: string; node: ReactNode };

/** Result chips in a row, for the form slide. */
function Run({ results }: { results: ("W" | "D" | "L")[] }) {
  const tone = { W: "bg-win text-ink", D: "bg-draw text-ink", L: "bg-loss text-paper" };
  return (
    <div className="wrap-run">
      {results.map((r, i) => (
        <span key={i} className={`inline-flex h-8 w-8 items-center justify-center rounded-lg font-display font-extrabold ${tone[r]}`}>
          {r}
        </span>
      ))}
    </div>
  );
}

/** The squad's best five by rating, with the player marked. */
function Ladder({ ladder }: { ladder: Wrap["ladder"] }) {
  const max = Math.max(...ladder.map((l) => l.rating), 1);
  return (
    <div className="wrap-ladder">
      {ladder.map((l, i) => (
        <div key={l.name} className="wrap-rung" data-mine={l.mine}>
          <b>{i + 1}</b>
          <span className={`min-w-0 flex-1 truncate text-sm ${l.mine ? "font-semibold text-paper" : "text-paper-dim"}`}>{l.name}</span>
          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10 sm:w-36">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.max((l.rating / max) * 100, 6)}%`,
                background: l.mine ? "var(--wrap-metal)" : "rgb(255 255 255 / 0.35)",
              }}
            />
          </span>
          <span className={`w-12 text-right font-display text-lg font-bold tabular-nums ${l.mine ? "text-paper" : "text-paper-dim"}`}>
            {l.rating.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The rating line across the season. */
function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((v, i) => `${(i / (points.length - 1)) * 100},${30 - ((v - min) / span) * 26}`);
  const last = coords[coords.length - 1].split(",");
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-20 w-full" aria-hidden="true">
      <polyline points={coords.join(" ")} fill="none" stroke="var(--wrap-metal)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r={2.4} fill="var(--wrap-bright)" />
    </svg>
  );
}

export default function WrapView({ wrap, onClose }: { wrap: Wrap; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { player, tier, archetype, stats, lines } = wrap;
  // Held in a ref so the slides don't rebuild every time the parent
  // re-renders with a new arrow function.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  const slides = useMemo<Slide[]>(() => {
    const first = player.name.split(" ")[0];
    return [
      {
        id: "tier",
        node: (
          <>
            <p className="wrap-line text-sm" style={{ color: "var(--wrap-bright)" }}>
              Your Noisers Wrap
            </p>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              {first}, you are
              <br />
              <span className="wrap-stamp wrap-stamp-in inline-block px-4 py-2 text-2xl sm:text-3xl">{tier.label}</span>
            </h2>
            <p className="wrap-line">{lines.tier}</p>
            <div className="flex items-end gap-3">
              <span className="wrap-figure text-7xl sm:text-8xl">{player.rating.toFixed(2)}</span>
              <span className="pb-2 text-sm text-mist">rating</span>
            </div>
          </>
        ),
      },
      {
        id: "archetype",
        node: (
          <>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              You are
              <br />
              <span style={{ color: archetype.accent }}>{archetype.title}</span>
            </h2>
            <p className="wrap-line text-base sm:text-lg">{archetype.line}</p>
            <div className="wrap-face h-52 w-full sm:h-72">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
              <span className="wrap-number absolute -right-1 bottom-0 text-[7rem] leading-none opacity-70 mix-blend-overlay">{player.number}</span>
            </div>
          </>
        ),
      },
      {
        id: "apps",
        node: (
          <>
            <p className="wrap-line text-sm">Games played</p>
            <div className="flex items-end gap-3">
              <span className="wrap-figure text-8xl sm:text-9xl">{stats.appearances}</span>
              <span className="pb-3 text-sm text-mist">match days</span>
            </div>
            <p className="wrap-line">{lines.appearances}</p>
            <div className="wrap-face h-52 w-full sm:h-64">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
          </>
        ),
      },
      {
        id: "scoring",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.goals > 0 ? "You put the ball in the net." : "You made the goals that mattered."}
            </h2>
            <div className="flex items-end gap-6">
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl">{stats.goals}</span>
                <span className="text-sm text-mist">goals</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl">{stats.assists}</span>
                <span className="text-sm text-mist">assists</span>
              </div>
            </div>
            <p className="wrap-line">{lines.scoring}</p>
            {stats.bestDay ? (
              <p className="wrap-line">
                Best day: <span className="font-semibold text-paper">{stats.bestDay.title}</span> — {stats.bestDay.goals}G {stats.bestDay.assists}A
              </p>
            ) : null}
          </>
        ),
      },
      {
        id: "journey",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.ratingDelta > 0 ? "You got better." : stats.ratingDelta < 0 ? "The season took its toll." : "You held your level."}
            </h2>
            <div className="flex items-end gap-3">
              <span className="wrap-figure text-7xl sm:text-8xl">
                {stats.ratingDelta > 0 ? "+" : ""}
                {stats.ratingDelta.toFixed(2)}
              </span>
              <span className="pb-3 text-sm text-mist">since your first rated day</span>
            </div>
            <Sparkline points={stats.ratingJourney} />
            <p className="wrap-line">{lines.journey}</p>
          </>
        ),
      },
      {
        id: "form",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.winRate !== null && stats.winRate >= 0.6
                ? "You won more than you lost."
                : stats.winRate !== null && stats.winRate >= 0.4
                  ? "You were in it."
                  : "The wins came harder."}
            </h2>
            <div className="flex items-end gap-6">
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl">{stats.wins}</span>
                <span className="text-sm text-mist">won</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.draws}
                </span>
                <span className="text-sm text-mist">drawn</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.losses}
                </span>
                <span className="text-sm text-mist">lost</span>
              </div>
            </div>
            <Run results={Array.from({ length: Math.min(stats.wins + stats.draws + stats.losses, 12) }, (_, i) => (i < stats.wins ? "W" : i < stats.wins + stats.draws ? "D" : "L"))} />
            <p className="wrap-line">{lines.form}</p>
          </>
        ),
      },
      {
        id: "rank",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              You were <span style={{ color: "var(--wrap-bright)" }}>{ordinal(stats.rank)}</span> in the squad.
            </h2>
            <p className="wrap-line">{lines.rank}</p>
            <Ladder ladder={wrap.ladder} />
          </>
        ),
      },
      {
        id: "chemistry",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">The people you played with.</h2>
            <p className="wrap-line">{lines.chemistry}</p>
            {stats.earliestGoal !== null ? (
              <p className="wrap-line">
                Your earliest goal came in the <span className="font-semibold text-paper">{stats.earliestGoal}th minute</span>. You did not wait around.
              </p>
            ) : null}
            <div className="wrap-face h-48 w-full sm:h-56">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
          </>
        ),
      },
      {
        id: "discipline",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.fines.count === 0 ? "Clean record." : "The cards."}
            </h2>
            <div className="flex items-end gap-6">
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl">{stats.yellows}</span>
                <span className="text-sm text-mist">yellows</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.reds}
                </span>
                <span className="text-sm text-mist">reds</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.bookingFreeGames}
                </span>
                <span className="text-sm text-mist">card-free games</span>
              </div>
            </div>
            <p className="wrap-line">{lines.discipline}</p>
          </>
        ),
      },
      {
        id: "badges",
        node: (
          <>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.earnedBadges} of {stats.totalBadges} unlocked.
            </h2>
            <p className="wrap-line">{lines.badges}</p>
            <div className="wrap-badges">
              {stats.badges.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-xl p-2.5 ring-1 ${b.earned ? "bg-white/[0.07] ring-white/15" : "bg-transparent ring-white/10 opacity-45"}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${b.earned ? "bg-paper text-ink" : "bg-white/10 text-mist"}`}
                      aria-hidden="true"
                    >
                      {b.earned ? "★" : "?"}
                    </span>
                    <span className="truncate text-xs font-semibold text-paper">{b.title}</span>
                  </div>
                  <p className="mt-1 text-[0.65rem] leading-snug text-mist">{b.description}</p>
                </div>
              ))}
            </div>
          </>
        ),
      },
      {
        id: "end",
        node: (
          <>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              {first}, that was your season.
            </h2>
            <div className="wrap-face h-56 w-full sm:h-80">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="wrap-stamp px-3 py-1.5 text-sm">
                {tier.label} {tier.status}
              </span>
              <span className="wrap-stamp px-3 py-1.5 text-sm" style={{ color: archetype.accent, borderColor: `${archetype.accent}66`, background: `${archetype.accent}1f` }}>
                {archetype.title}
              </span>
            </div>
            <p className="wrap-line">{lines.badges}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="button" className="wrap-share" onClick={() => share(wrap)}>
                Share my wrap
              </button>
              <Link
                to={`/portal/players/${player.id}`}
                onClick={() => closeRef.current()}
                className="wrap-chip"
              >
                Open my profile
              </Link>
            </div>
          </>
        ),
      },
    ];
  }, [wrap, player, tier, archetype, stats, lines]);

  const go = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(next, slides.length - 1));
      setIndex(clamped);
      const el = scrollRef.current?.children[clamped] as HTMLElement | undefined;
      el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    },
    [slides.length, reduced],
  );

  // Track which slide is in view. Slides have different heights, so this
  // watches how much of each one is visible rather than the scroll offset.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        // The slide covering the most of the viewport is the current one.
        let best = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            best = Number((entry.target as HTMLElement).dataset.index ?? 0);
          }
        }
        if (best >= 0 && bestRatio > 0.4) setIndex(best);
      },
      { root, threshold: [0.4, 0.6, 0.9] },
    );
    for (const child of Array.from(root.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [slides.length]);

  // Arrow keys move between slides; Escape closes the wrap.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  // Lock the page behind the wrap.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const sparks = useMemo(
    () =>
      Array.from({ length: reduced ? 0 : 14 }, (_, i) => ({
        s: 2 + (i % 3) * 1.6,
        left: `${(i * 7.3) % 96}%`,
        dx: `${((i % 5) - 2) * 14}px`,
        d: `${(i % 7) * 0.9}s`,
      })),
    [reduced],
  );

  const style = {
    "--wrap-metal": tier.metal,
    "--wrap-bright": tier.bright,
    "--wrap-ink": tier.ink,
    "--wrap-field": tier.field,
    "--foil-1": tier.foil[0],
    "--foil-2": tier.foil[1],
    "--foil-3": tier.foil[2],
    "--foil-4": tier.foil[3],
  } as React.CSSProperties;

  return createPortal(
    <div className="wrap-stage" style={style} role="dialog" aria-modal="true" aria-label={`${player.name}'s Noisers Wrap`}>
      <div className="wrap-pitch" />
      <div className="wrap-turf" />
      <div className="wrap-sweep" />
      <div
        className="wrap-field"
        style={{ background: `radial-gradient(85% 55% at 50% 0%, ${tier.field} 0%, transparent 70%)` }}
      />

      {/* Progress: one bar per slide. */}
      <div className="wrap-track" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.id}>
            <i style={{ width: i < index ? "100%" : i === index ? "55%" : "0%" }} />
          </span>
        ))}
      </div>

      {/* Gold dust, only on the tier reveal. */}
      {index === 0
        ? sparks.map((sp, i) => (
            <span
              key={i}
              className="wrap-spark"
              style={{ left: sp.left, "--s": `${sp.s}px`, "--dx": sp.dx, "--d": sp.d } as React.CSSProperties}
            />
          ))
        : null}

      <div ref={scrollRef} className="wrap-slides">
        {slides.map((s, i) => (
          <section key={s.id} className="wrap-slide" data-index={i}>
            {s.node}
          </section>
        ))}
      </div>

      <div className="wrap-bar">
        <button type="button" className="wrap-chip" onClick={() => closeRef.current()}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="wrap-chip"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label="Previous slide"
            style={{ opacity: index === 0 ? 0.35 : 1 }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="px-1 text-xs tabular-nums text-mist">
            {index + 1} / {slides.length}
          </span>
          <button
            type="button"
            className="wrap-chip"
            onClick={() => go(index + 1)}
            disabled={index === slides.length - 1}
            aria-label="Next slide"
            style={{ opacity: index === slides.length - 1 ? 0.35 : 1 }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <button type="button" className="wrap-chip" onClick={() => share(wrap)}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.6" y1="10.5" x2="15.4" y2="6.5" />
            <line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
          </svg>
          Share
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** Send the wrap on, or copy the summary if the device can't share. */
async function share(wrap: Wrap) {
  const text = wrapShareText(wrap);
  const url = `${window.location.origin}/portal/players/${wrap.player.id}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: `${wrap.player.name}'s Noisers Wrap`, text, url });
      return;
    } catch {
      // The player dismissed the share sheet — fall through to the clipboard.
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
  } catch {
    // Clipboard blocked too — nothing more we can do.
  }
}
