// The season's fixtures: a triple round robin by the circle method, dealt
// over five Sundays, nine games a night. Ported from
// frontend/src/lib/league.ts and frontend/src/league/data.ts — the fixture
// order and numbering must match the web exactly, because the results are
// stored on the server by match number.

import { clubs } from "./clubs";
import type { ClubId, Fixture, MatchNight, NumberedGame, ScheduledGame } from "./types";

/**
 * A triple round robin by the circle method: every club meets every other
 * club home, away, then home again, three games a round, fifteen rounds.
 */
export function buildFixtures(ids: ClubId[] = clubs.map((c) => c.id)): Fixture[][] {
  const order = [...ids];
  const n = order.length;
  const first: Fixture[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: Fixture[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      // Alternate the fixed club's venue so nobody stays home all half.
      const swap = i === 0 ? r % 2 === 1 : (r + i) % 2 === 1;
      round.push(swap ? { home: b, away: a } : { home: a, away: b });
    }
    first.push(round);
    order.splice(1, 0, order.pop()!);
  }
  const second = first.map((round) => round.map((f) => ({ home: f.away, away: f.home })));
  return [...first, ...second, ...first];
}

/** Season one kicks off on Sunday 15 November 2026 at 9pm, Lagos time. */
export const KICK_OFF = new Date("2026-11-15T21:00:00+01:00");
export const GAME_MINUTES = 15;
export const CHANGEOVER_MINUTES = 5;
export const GAMES_PER_NIGHT = 9;

/** "9:20 PM" for a game starting `start` minutes after 9pm. */
export function clockTime(start: number) {
  const total = 21 * 60 + start;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Sundays 2-5 in playing order (home, away, round), as fairNights() dealt
 * them: laps in order, Bulwark meeting Islanders and Coastal (game 7) on 22 Nov and Sentinel on 29 Nov. Kept as a list so the page doesn't redo the search on every load;
 * rerun fairNights(rest of the pool, played Sundays) to regenerate.
 */
const FAIR_NIGHTS: [ClubId, ClubId, number][][] = [
  [["coastal", "castellers", 4], ["islanders", "bulwark", 4], ["sentinel", "citadel", 4], ["coastal", "islanders", 5], ["bulwark", "citadel", 5], ["sentinel", "castellers", 5], ["coastal", "bulwark", 6], ["citadel", "castellers", 6], ["sentinel", "islanders", 6]],
  [["citadel", "sentinel", 9], ["castellers", "coastal", 9], ["bulwark", "islanders", 9], ["sentinel", "coastal", 7], ["citadel", "islanders", 7], ["bulwark", "castellers", 7], ["citadel", "coastal", 8], ["sentinel", "bulwark", 8], ["castellers", "islanders", 8]],
  [["castellers", "sentinel", 10], ["islanders", "coastal", 10], ["citadel", "bulwark", 10], ["islanders", "castellers", 13], ["bulwark", "coastal", 11], ["sentinel", "citadel", 14], ["coastal", "castellers", 14], ["islanders", "citadel", 12], ["bulwark", "sentinel", 13]],
  [["islanders", "bulwark", 14], ["coastal", "sentinel", 12], ["castellers", "citadel", 11], ["coastal", "islanders", 15], ["sentinel", "castellers", 15], ["bulwark", "citadel", 15], ["islanders", "sentinel", 11], ["castellers", "bulwark", 12], ["coastal", "citadel", 13]],
];

/** Sundays already played with the original order; their fixture numbers (and results) stay put. */
const PLAYED_NIGHTS = 1;

/**
 * Lays the rounds out over Sundays: nine games a night, 15 minutes each with
 * a 5-minute changeover. Within a night, games are ordered so no club plays
 * two in a row.
 */
export function buildSchedule(rounds: Fixture[][] = buildFixtures()): MatchNight[] {
  const nights = buildRoundOrderSchedule(rounds);
  if (nights.length <= PLAYED_NIGHTS) return nights;
  const played = nights.slice(0, PLAYED_NIGHTS);
  const later = FAIR_NIGHTS.map((games, i) => ({
    date: new Date(Date.UTC(2026, 10, 15 + (PLAYED_NIGHTS + i) * 7)),
    games: games.map(([home, away, round], k) => ({ home, away, round, start: k * (GAME_MINUTES + CHANGEOVER_MINUTES) })),
  }));
  return [...played, ...later];
}

/** The original layout: rounds in order, nine games a night. */
function buildRoundOrderSchedule(rounds: Fixture[][]): MatchNight[] {
  const queue = rounds.flatMap((round, r) => round.map((f) => ({ ...f, round: r + 1 })));
  const nights: MatchNight[] = [];
  for (let n = 0; queue.length > 0; n++) {
    const date = new Date(Date.UTC(2026, 10, 15 + n * 7));
    const games: ScheduledGame[] = [];
    while (games.length < GAMES_PER_NIGHT && queue.length > 0) {
      const prev = games[games.length - 1];
      const round = queue[0].round;
      // Among the games left in this round, pick one that rests the last game's clubs.
      let pick = queue.findIndex(
        (g) => g.round === round && (!prev || ![prev.home, prev.away].some((id) => id === g.home || id === g.away)),
      );
      if (pick < 0) pick = 0;
      const [g] = queue.splice(pick, 1);
      games.push({ ...g, start: games.length * (GAME_MINUTES + CHANGEOVER_MINUTES) });
    }
    nights.push({ date, games });
  }
  return nights;
}

/* ------------------------------------------------------------- the season */

export const SEASON = buildSchedule().map((night, i) => ({ ...night, number: i + 1 }));

export const GAMES: NumberedGame[] = (() => {
  let no = 0;
  return SEASON.flatMap((night) => night.games.map((g) => ({ ...g, no: ++no, night: night.number })));
})();

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "Sun, 15 Nov" for a Sunday. Formatted by hand rather than with
 * toLocaleDateString, so it reads the same on every device regardless of
 * the locale and the Intl support the engine ships with.
 */
export function nightDate(night: number) {
  const date = SEASON[night - 1]?.date;
  if (!date) return "";
  const day = date.getUTCDate();
  return `${WEEKDAYS[date.getUTCDay()]}, ${day} ${MONTHS[date.getUTCMonth()]}`;
}
