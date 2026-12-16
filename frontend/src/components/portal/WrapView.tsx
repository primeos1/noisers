// The player's Wrap — a full-bleed deck of slides, told one at a time.
//
// There is no scrolling. You tap (or press an arrow key) and the next slide
// comes in from the right; the previous one goes back to the left. Every
// slide is one fact about the player, told with a big number and a line of
// copy. The colours come from the player's tier (see lib/wrap.ts), so the
// whole thing wears the same metal as their trading card.
//
// The deck opens on a title card, runs through the season — the tier, the
// archetype, the numbers — and finishes on the two people who defined it:
// the best team-mate and the nemesis. Those last two slides are duels, and
// they carry the weight of the whole thing.
//
// A tap on the right half moves forward, a tap on the left half goes back,
// and the bottom bar has the same controls for anyone who would rather not
// guess. Sound is optional and off until the player turns it on.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useReducedMotion } from "../../lib/useReducedMotion";
import { useCountUp } from "../../lib/useCountUp";
import { wrapAudio } from "../../lib/wrapAudio";
import { wrapMusic, type Mood } from "../../lib/wrapMusic";
import { ordinal } from "../../lib/insights";
import { wrapShareText, type Wrap } from "../../lib/wrap";

/** Result chips in a row, for the form slide. */
function Run({ results }: { results: ("W" | "D" | "L")[] }) {
  const tone = { W: "bg-win text-ink", D: "bg-draw text-ink", L: "bg-loss text-paper" };
  return (
    <div className="wrap-run">
      {results.map((r, i) => (
        <span key={i} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg font-display font-extrabold ${tone[r]}`}>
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
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10 sm:w-32">
            <span
              className="block h-full rounded-full transition-[width] duration-700"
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

/** A big number that counts up when its slide arrives. */
function Figure({ value, decimals = 0, label, suffix }: { value: number; decimals?: number; label?: string; suffix?: string }) {
  const reduced = useReducedMotion();
  const shown = useCountUp(value, true, 900, reduced);
  return (
    <div className="flex items-end gap-3">
      <span className="wrap-figure text-7xl leading-none sm:text-8xl">
        {shown.toFixed(decimals)}
        {suffix ? <span className="text-4xl">{suffix}</span> : null}
      </span>
      {label ? <span className="pb-2 text-sm text-mist">{label}</span> : null}
    </div>
  );
}

/**
 * The duel card — two players, face to face, with the numbers between them.
 * Used for both the best team-mate and the nemesis, so the two slides read
 * as the same kind of fight: one won, one lost.
 */
function Duel({
  mine,
  theirs,
  minePhoto,
  theirsPhoto,
  mineName,
  theirsName,
  mineLabel,
  theirsLabel,
  verdict,
  tone,
}: {
  mine: string;
  theirs: string;
  minePhoto: string;
  theirsPhoto: string;
  mineName: string;
  theirsName: string;
  mineLabel: string;
  theirsLabel: string;
  verdict: string;
  tone: "win" | "loss";
}) {
  return (
    <div className="wrap-duel" data-tone={tone}>
      <div className="wrap-duel-side" data-side="mine">
        <div className="wrap-duel-photo">
          <img src={minePhoto} alt="" />
        </div>
        <p className="wrap-duel-name">{mineName}</p>
        <p className="wrap-duel-label">{mineLabel}</p>
        <p className="wrap-duel-score">{mine}</p>
      </div>

      <div className="wrap-duel-vs" aria-hidden="true">
        <span className="wrap-duel-line" />
        <b>VS</b>
        <span className="wrap-duel-line" />
      </div>

      <div className="wrap-duel-side" data-side="theirs">
        <div className="wrap-duel-photo">
          <img src={theirsPhoto} alt="" />
        </div>
        <p className="wrap-duel-name">{theirsName}</p>
        <p className="wrap-duel-label">{theirsLabel}</p>
        <p className="wrap-duel-score">{theirs}</p>
      </div>

      <p className="wrap-duel-verdict">{verdict}</p>
    </div>
  );
}

/**
 * The partnership card — two players, side by side, with the numbers
 * between them. Used for the best team-mate: the win rate is the score.
 */
function Partnership({
  minePhoto,
  theirsPhoto,
  mineName,
  theirsName,
  mineLabel,
  theirsLabel,
  mineScore,
  theirsScore,
  verdict,
}: {
  minePhoto: string;
  theirsPhoto: string;
  mineName: string;
  theirsName: string;
  mineLabel: string;
  theirsLabel: string;
  mineScore: string;
  theirsScore: string;
  verdict: string;
}) {
  return (
    <div className="wrap-duel wrap-partner" data-tone="win">
      <div className="wrap-duel-side" data-side="mine">
        <div className="wrap-duel-photo">
          <img src={minePhoto} alt="" />
        </div>
        <p className="wrap-duel-name">{mineName}</p>
        <p className="wrap-duel-label">{mineLabel}</p>
        <p className="wrap-duel-score">{mineScore}</p>
      </div>

      <div className="wrap-duel-vs" aria-hidden="true">
        <span className="wrap-duel-line" />
        <b>+</b>
        <span className="wrap-duel-line" />
      </div>

      <div className="wrap-duel-side" data-side="theirs">
        <div className="wrap-duel-photo">
          <img src={theirsPhoto} alt="" />
        </div>
        <p className="wrap-duel-name">{theirsName}</p>
        <p className="wrap-duel-label">{theirsLabel}</p>
        <p className="wrap-duel-score">{theirsScore}</p>
      </div>

      <p className="wrap-duel-verdict">{verdict}</p>
    </div>
  );
}

export default function WrapView({ wrap, onClose }: { wrap: Wrap; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const { player, tier, archetype, stats, lines, relations } = wrap;
  const audio = useMemo(() => wrapAudio(), []);
  const music = useMemo(() => wrapMusic(), []);
  // The prompt may already have the sound on — the engines are shared, so
  // the deck picks up wherever the prompt left off.
  const [soundOn, setSoundOn] = useState(() => wrapAudio().on && wrapMusic().on);
  const closeRef = useRef(onClose);
  // The slide count is only known once the slides are built, but `go` needs
  // it — so it is read from a ref rather than closing over the array.
  const slideCount = useRef(0);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  const go = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(next, slideCount.current - 1));
      if (clamped === index) return;
      setDirection(next > index ? 1 : -1);
      setIndex(clamped);
      audio.whoosh();
    },
    [index, audio],
  );

  // Arrow keys move between slides; Escape closes the wrap.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        go(index + 1);
      }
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

  const slides = useMemo(() => {
    const first = player.name.split(" ")[0];
    const short = player.name.split(" ")[0];
    const mate = relations.bestMate;
    const nemesis = relations.nemesis;

    return [
      {
        id: "intro",
        mood: "reveal" as Mood,
        sfx: "fanfare" as const,
        node: (
          <div className="wrap-intro">
            <p className="wrap-kicker">
              <span>Noisers FC</span>
              <i />
              <span>The 2026 Wrap</span>
            </p>

            <h2 className="wrap-intro-name">
              {first}
              <span className="wrap-intro-surname">{player.name.slice(first.length).trim()}</span>
            </h2>

            <div className="wrap-intro-photo">
              <img src={player.photo} alt="" />
              <span className="wrap-intro-number">{player.number}</span>
            </div>

            <p className="wrap-intro-line">
              {stats.appearances} games · {stats.goals} goals · {stats.assists} assists
            </p>

            <p className="wrap-intro-tap">Tap to begin</p>
          </div>
        ),
      },
      {
        id: "tier",
        mood: "reveal" as Mood,
        sfx: "fanfare" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 01</span>
              <i />
              <span>Your tier</span>
            </p>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              {first}, you are
            </h2>
            <span className="wrap-stamp wrap-stamp-in inline-block w-fit px-4 py-2 text-2xl sm:text-3xl">{tier.label}</span>
            <p className="wrap-line">{tier.verdict}</p>
            <div className="flex items-end gap-3">
              <span className="wrap-figure text-7xl leading-none sm:text-8xl">{player.rating.toFixed(2)}</span>
              <span className="pb-2 text-sm text-mist">rating</span>
            </div>
            <p className="wrap-line text-sm">{lines.tier}</p>
          </>
        ),
      },
      {
        id: "archetype",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 02</span>
              <i />
              <span>Your archetype</span>
            </p>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              You are
              <br />
              <span style={{ color: archetype.accent }}>{archetype.title}</span>
            </h2>
            <p className="wrap-line text-base sm:text-lg">{archetype.line}</p>
            <div className="wrap-face h-44 w-full sm:h-64">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
              <span className="wrap-number absolute -right-1 bottom-0 text-[7rem] leading-none opacity-70 mix-blend-overlay">{player.number}</span>
            </div>
          </>
        ),
      },
      {
        id: "apps",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 03</span>
              <i />
              <span>Turn up</span>
            </p>
            <Figure value={stats.appearances} label="match days" />
            <p className="wrap-line">{lines.appearances}</p>
            <div className="wrap-face h-44 w-full sm:h-60">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
          </>
        ),
      },
      {
        id: "scoring",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 04</span>
              <i />
              <span>Output</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.goals > 0 ? "You put the ball in the net." : "You made the goals that mattered."}
            </h2>
            <div className="flex items-end gap-8">
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl">{stats.goals}</span>
                <span className="mt-1 block text-sm text-mist">goals</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl" style={{ opacity: 0.6 }}>
                  {stats.assists}
                </span>
                <span className="mt-1 block text-sm text-mist">assists</span>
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
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 05</span>
              <i />
              <span>The climb</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.ratingDelta > 0 ? "You got better." : stats.ratingDelta < 0 ? "The season took its toll." : "You held your level."}
            </h2>
            <div className="flex items-end gap-3">
              <span className="wrap-figure text-7xl leading-none sm:text-8xl">
                {stats.ratingDelta > 0 ? "+" : ""}
                {stats.ratingDelta.toFixed(2)}
              </span>
              <span className="pb-2 text-sm text-mist">since your first rated day</span>
            </div>
            <Sparkline points={stats.ratingJourney} />
            <p className="wrap-line">{lines.journey}</p>
          </>
        ),
      },
      {
        id: "form",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 06</span>
              <i />
              <span>Form</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              {stats.winRate !== null && stats.winRate >= 0.6
                ? "You won more than you lost."
                : stats.winRate !== null && stats.winRate >= 0.4
                  ? "You were in it."
                  : "The wins came harder."}
            </h2>
            <div className="flex items-end gap-8">
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl">{stats.wins}</span>
                <span className="mt-1 block text-sm text-mist">won</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.draws}
                </span>
                <span className="mt-1 block text-sm text-mist">drawn</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.losses}
                </span>
                <span className="mt-1 block text-sm text-mist">lost</span>
              </div>
            </div>
            <Run results={Array.from({ length: Math.min(stats.wins + stats.draws + stats.losses, 12) }, (_, i) => (i < stats.wins ? "W" : i < stats.wins + stats.draws ? "D" : "L"))} />
            <p className="wrap-line">{lines.form}</p>
          </>
        ),
      },
      {
        id: "rank",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 07</span>
              <i />
              <span>The ladder</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              You were <span style={{ color: "var(--wrap-bright)" }}>{ordinal(stats.rank)}</span> in the squad.
            </h2>
            <p className="wrap-line">{lines.rank}</p>
            <Ladder ladder={wrap.ladder} />
          </>
        ),
      },
      {
        id: "discipline",
        mood: "chill" as Mood,
        sfx: "whistle" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 08</span>
              <i />
              <span>The referee</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">{stats.fines.count === 0 ? "Clean record." : "The cards."}</h2>
            <div className="flex items-end gap-8">
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl">{stats.yellows}</span>
                <span className="mt-1 block text-sm text-mist">yellows</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.reds}
                </span>
                <span className="mt-1 block text-sm text-mist">reds</span>
              </div>
              <div>
                <span className="wrap-figure block text-7xl leading-none sm:text-8xl" style={{ opacity: 0.55 }}>
                  {stats.bookingFreeGames}
                </span>
                <span className="mt-1 block text-sm text-mist">card-free games</span>
              </div>
            </div>
            <p className="wrap-line">{lines.discipline}</p>
          </>
        ),
      },
      {
        id: "badges",
        mood: "chill" as Mood,
        sfx: "blip" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>Card 09</span>
              <i />
              <span>Achievements</span>
            </p>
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
        // The best team-mate: the partnership slide.
        id: "mate",
        mood: "victory" as Mood,
        sfx: "cheer" as const,
        node: mate ? (
          <>
            <p className="wrap-kicker">
              <span>Card 10</span>
              <i />
              <span>Your best team-mate</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              You two were <span style={{ color: "var(--wrap-bright)" }}>unbeatable</span>.
            </h2>
            <Partnership
              minePhoto={player.photo}
              theirsPhoto={mate.player.photo}
              mineName={player.name}
              theirsName={mate.player.name}
              mineLabel={`${mate.wins} wins together`}
              theirsLabel={`${mate.draws} drawn · ${mate.losses} lost`}
              mineScore={`${Math.round((mate.wins / mate.games) * 100)}%`}
              theirsScore={`${mate.games} games`}
              verdict={`${mate.games} games side by side. You won ${mate.wins} of them together — a ${Math.round((mate.wins / mate.games) * 100)}% partnership, the best in the club.`}
            />
            <p className="wrap-line">{lines.mate}</p>
          </>
        ) : (
          <>
            <p className="wrap-kicker">
              <span>Card 10</span>
              <i />
              <span>Your best team-mate</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">Nobody to pair with yet.</h2>
            <p className="wrap-line">{lines.mate}</p>
            <div className="wrap-face h-44 w-full sm:h-64">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
          </>
        ),
      },
      {
        // The nemesis: the duel slide.
        id: "nemesis",
        mood: "tense" as Mood,
        sfx: "boo" as const,
        node: nemesis ? (
          <>
            <p className="wrap-kicker">
              <span>Card 11</span>
              <i />
              <span>Your nemesis</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">
              This one got under your skin.
            </h2>
            <Duel
              mine={`${nemesis.wins}`}
              theirs={`${nemesis.losses}`}
              minePhoto={player.photo}
              theirsPhoto={nemesis.player.photo}
              mineName={player.name}
              theirsName={nemesis.player.name}
              mineLabel={`${nemesis.wins} wins against them`}
              theirsLabel={`${nemesis.losses} times they beat you`}
              verdict={`${nemesis.games} times you met ${nemesis.player.name.split(" ")[0]} across the halfway line. They took ${nemesis.losses} off you. Next season is a different story.`}
              tone="loss"
            />
            <p className="wrap-line">{lines.nemesis}</p>
          </>
        ) : (
          <>
            <p className="wrap-kicker">
              <span>Card 11</span>
              <i />
              <span>Your nemesis</span>
            </p>
            <h2 className="wrap-head text-4xl sm:text-5xl">You have no nemesis. Lucky.</h2>
            <p className="wrap-line">{lines.nemesis}</p>
            <div className="wrap-face h-44 w-full sm:h-64">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
          </>
        ),
      },
      {
        id: "end",
        mood: "victory" as Mood,
        sfx: "fanfare" as const,
        node: (
          <>
            <p className="wrap-kicker">
              <span>The last card</span>
              <i />
              <span>That was your season</span>
            </p>
            <h2 className="wrap-head text-5xl sm:text-6xl">
              {short}, that was your season.
            </h2>
            <div className="wrap-face h-48 w-full sm:h-72">
              <img src={player.photo} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="wrap-stamp px-3 py-1.5 text-sm">
                {tier.label} {tier.status}
              </span>
              <span
                className="wrap-stamp px-3 py-1.5 text-sm"
                style={{ color: archetype.accent, borderColor: `${archetype.accent}66`, background: `${archetype.accent}1f` }}
              >
                {archetype.title}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="button" className="wrap-share" onClick={() => share(wrap)}>
                Share my wrap
              </button>
              <Link to={`/portal/players/${player.id}`} onClick={() => closeRef.current()} className="wrap-chip">
                Open my profile
              </Link>
            </div>
          </>
        ),
      },
    ] satisfies { id: string; mood: Mood; sfx: string; node: ReactNode }[];
  }, [player, tier, archetype, stats, lines, relations, wrap]);

  useEffect(() => {
    slideCount.current = slides.length;
  }, [slides.length]);

  // The soundtrack follows the slide: the duels get tense, the ending gets
  // loud, and the quiet number slides settle back down.
  useEffect(() => {
    if (!soundOn) return;
    music.setMood(slides[index]?.mood ?? "chill");
  }, [index, slides, soundOn, music]);

  // The sfx for the slide that just landed.
  const landed = useRef(-1);
  useEffect(() => {
    if (!soundOn || landed.current === index) return;
    landed.current = index;
    const sfx = slides[index]?.sfx;
    if (sfx === "fanfare") {
      audio.fanfare();
      music.accent();
    } else if (sfx === "cheer") {
      audio.cheer();
      music.accent();
    } else if (sfx === "boo") {
      audio.boo();
    } else if (sfx === "whistle") {
      audio.whistle();
    } else if (sfx === "blip") {
      audio.blip(720);
    }
  }, [index, slides, soundOn, audio, music]);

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
  } as CSSProperties;

  async function toggleSound() {
    if (soundOn) {
      audio.disable();
      music.disable();
      setSoundOn(false);
      return;
    }
    await audio.toggle();
    await music.enable();
    const on = audio.on && music.on;
    setSoundOn(on);
    if (on) {
      music.setMood(slides[index]?.mood ?? "chill");
      music.accent();
      audio.blip(880);
    }
  }

  return createPortal(
    <div className="wrap-stage" style={style} role="dialog" aria-modal="true" aria-label={`${player.name}'s Noisers Wrap`}>
      <div className="wrap-pitch" />
      <div className="wrap-turf" />
      <div className="wrap-sweep" />
      <div className="wrap-field" style={{ background: `radial-gradient(85% 55% at 50% 0%, ${tier.field} 0%, transparent 70%)` }} />
      {/* A soft vignette, so the type always sits on a darker plate. */}
      <div className="wrap-vignette" aria-hidden="true" />

      {/* Progress: one bar per slide, filled as you go. */}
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
              style={{ left: sp.left, "--s": `${sp.s}px`, "--dx": sp.dx, "--d": sp.d } as CSSProperties}
            />
          ))
        : null}

      {/* The slides. Only one is on screen at a time. */}
      <div className="wrap-deck">
        {slides.map((s, i) => (
          <div
            key={s.id}
            className="wrap-panel"
            data-state={i === index ? "current" : i < index ? "past" : "future"}
            data-dir={direction}
            data-slide={s.id}
            aria-hidden={i !== index}
            inert={i !== index}
          >
            {/* The match-day photo behind the slide, blurred back so the
                type stays readable. */}
            {s.id !== "intro" && wrap.backdrops[s.id as keyof Wrap["backdrops"]] ? (
              <div className="wrap-backdrop" aria-hidden="true">
                <img src={wrap.backdrops[s.id as keyof Wrap["backdrops"]]} alt="" />
              </div>
            ) : null}
            <div className="wrap-panel-inner">{s.node}</div>
          </div>
        ))}
      </div>

      {/* Tap left to go back, right to move on. */}
      <div className="wrap-tap">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous slide">
          <span className="sr-only">Previous slide</span>
        </button>
        <button type="button" onClick={() => go(index + 1)} disabled={index === slides.length - 1} aria-label="Next slide">
          <span className="sr-only">Next slide</span>
        </button>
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
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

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
    </div>,
    document.body,
  );
}

/** Send the wrap on, or copy the summary if the device can't share. */
async function share(wrap: Wrap) {
  const text = wrapShareText(wrap);
  const url = `${window.location.origin}/wrap/${wrap.player.id}`;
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
