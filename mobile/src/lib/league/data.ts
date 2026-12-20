// The league data the screen works from: the season's numbered games, the
// standings built from the results, and the small helpers the web keeps in
// frontend/src/league/data.ts. The fetching and polling live in the screen.

import { clubs } from "./clubs";
import { GAMES, SEASON } from "./schedule";
import type { ClubId, LeagueData, LeagueGoal, LeagueResult, StandingRow } from "./types";

export const clubById = new Map(clubs.map((c) => [c.id, c]));

export function standings(results: LeagueResult[]): StandingRow[] {
  const rows = new Map<ClubId, StandingRow>(clubs.map((c) => [c.id, { club: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const r of results) {
    if (r.status !== "final") continue;
    const g = GAMES[r.matchNo - 1];
    if (!g) continue;
    const home = rows.get(g.home)!;
    const away = rows.get(g.away)!;
    home.p++; away.p++;
    home.gf += r.homeScore; home.ga += r.awayScore;
    away.gf += r.awayScore; away.ga += r.homeScore;
    if (r.homeScore > r.awayScore) { home.w++; home.pts += 3; away.l++; }
    else if (r.homeScore < r.awayScore) { away.w++; away.pts += 3; home.l++; }
    else { home.d++; away.d++; home.pts++; away.pts++; }
  }
  return [...rows.values()].sort(
    (a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.club.localeCompare(b.club),
  );
}

export function resultsByNo(results: LeagueResult[] | undefined) {
  return new Map((results ?? []).map((r) => [r.matchNo, r]));
}

export function topScorers(goals: LeagueGoal[], count = 5) {
  const tally = new Map<number, number>();
  for (const g of goals) if (!g.ownGoal && g.playerId) tally.set(g.playerId, (tally.get(g.playerId) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, count);
}

/** The Sunday to open on: the live one, else the next not yet finished. */
export function defaultNight(data: LeagueData | null) {
  if (data?.liveNight) return data.liveNight;
  const done = new Set((data?.results ?? []).filter((r) => r.status === "final").map((r) => r.matchNo));
  const next = GAMES.find((g) => !done.has(g.no));
  return next?.night ?? 1;
}

export { GAMES, SEASON };
