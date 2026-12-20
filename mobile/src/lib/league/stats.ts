// League-only player numbers and awards, worked out from the league's own
// results and goals. Nothing here reads or writes Noisers match days or
// ratings. `rating` is the league-only rating (rating.ts), which starts
// everyone on 6.00; the draw rating stays on player.rating.
//
// Ported from frontend/src/league/stats.ts.

import { GAMES, standings } from "./data";
import type { DrawResult, Entrant } from "./draw";
import { leagueRatings, type LeagueRating } from "./rating";
import type { ClubId, LeagueData } from "./types";

export interface MatchLine {
  no: number;
  night: number;
  opp: ClubId;
  home: boolean;
  status: "scheduled" | "live" | "final";
  appeared: boolean;
  for: number;
  against: number;
  goals: number;
  assists: number;
  ownGoals: number;
}

export interface PlayerLine {
  player: Entrant;
  club: ClubId;
  /** Finished games of their club; we don't track line-ups, so the whole squad counts. */
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals: number;
  assists: number;
  ownGoals: number;
  /** Defenders and keepers: finished games their club didn't concede. */
  cleanSheets: number;
  saves: number;
  /** Finished games they're down as having played (the whole squad for games before line-ups were kept). */
  apps: number;
  yellows: number;
  reds: number;
  hatTricks: number;
  /** Sundays they were Player of the Night. */
  nights: number;
  /** League-only rating, from 6.00. */
  rating: LeagueRating;
  matches: MatchLine[];
}

export interface NightWinner {
  night: number;
  /** The drawn player behind it; null when they aren't in a league squad. */
  line: PlayerLine | null;
  /** Their name, which the goals know even when the draw doesn't. */
  name: string;
  goals: number;
  assists: number;
}

export interface LeagueStats {
  lines: PlayerLine[];
  byId: Map<number, PlayerLine>;
  nightWinners: NightWinner[];
  /** Every game finished: the awards are decided. */
  seasonOver: boolean;
  started: boolean;
}

export function leagueStats(draw: DrawResult, data: LeagueData): LeagueStats {
  const results = new Map(data.results.map((r) => [r.matchNo, r]));
  const lines: PlayerLine[] = [];
  const byId = new Map<number, PlayerLine>();
  const ratings = leagueRatings(draw, data);
  // Every entrant the league knows about, drawn or not — a guest who turns
  // out for a league side has a name even though they have no squad.
  const names = new Map<number, string>(data.entrants.map((e) => [e.id, e.name]));

  for (const [club, squad] of Object.entries(draw.squads) as [ClubId, Entrant[]][]) {
    for (const player of squad) {
      const line: PlayerLine = { player, club, played: 0, won: 0, drawn: 0, lost: 0, goals: 0, assists: 0, ownGoals: 0, cleanSheets: 0, saves: 0, apps: 0, yellows: 0, reds: 0, hatTricks: 0, nights: 0, rating: ratings.get(player.id)!, matches: [] };
      for (const g of GAMES) {
        if (g.home !== club && g.away !== club) continue;
        const home = g.home === club;
        const r = results.get(g.no);
        const m: MatchLine = {
          no: g.no,
          night: g.night,
          opp: home ? g.away : g.home,
          home,
          status: r?.status ?? "scheduled",
          appeared: (r?.status ?? "scheduled") === "final" && (!r?.events || r.events.appeared.includes(player.id)),
          for: r ? (home ? r.homeScore : r.awayScore) : 0,
          against: r ? (home ? r.awayScore : r.homeScore) : 0,
          goals: 0,
          assists: 0,
          ownGoals: 0,
        };
        if (player.position === "GK" && m.status !== "scheduled") line.saves += r?.saves?.[player.id] ?? 0;
        for (const c of r?.events?.cards ?? []) {
          if (c.playerId !== player.id) continue;
          if (c.type === "red") line.reds++;
          else line.yellows++;
        }
        if (m.appeared) line.apps++;
        line.matches.push(m);
        if (m.status === "final") {
          line.played++;
          if (m.for > m.against) line.won++;
          else if (m.for < m.against) line.lost++;
          else line.drawn++;
          if (m.against === 0 && ["GK", "DEF"].includes(player.position) && r?.events?.appeared.includes(player.id)) line.cleanSheets++;
        }
      }
      lines.push(line);
      byId.set(player.id, line);
    }
  }

  for (const goal of data.goals) {
    const scorer = goal.playerId != null ? byId.get(goal.playerId) : undefined;
    const m = scorer?.matches.find((x) => x.no === goal.matchNo);
    if (scorer && m) {
      if (goal.ownGoal) { scorer.ownGoals++; m.ownGoals++; }
      else { scorer.goals++; m.goals++; }
    }
    const assister = goal.assistPlayerId != null ? byId.get(goal.assistPlayerId) : undefined;
    const am = assister?.matches.find((x) => x.no === goal.matchNo);
    if (assister && am && !goal.ownGoal) { assister.assists++; am.assists++; }
  }
  for (const l of lines) l.hatTricks = l.matches.filter((m) => m.goals >= 3).length;

  // Player of the Night: once every game that Sunday is finished, the most
  // goals + assists that night; ties go to goals, then wins that night.
  // Every scorer counts, not only the drawn entrants — a guest who turns out
  // for a league side can still be the night's best player.
  const nightWinners: NightWinner[] = [];
  for (let night = 1; night <= 5; night++) {
    const games = GAMES.filter((g) => g.night === night);
    if (!games.every((g) => results.get(g.no)?.status === "final")) continue;

    const tally = new Map<number, { goals: number; assists: number; wins: number }>();
    const add = (pid: number | null, key: "goals" | "assists") => {
      if (pid == null) return;
      const t = tally.get(pid) ?? { goals: 0, assists: 0, wins: 0 };
      t[key]++;
      tally.set(pid, t);
    };
    for (const g of games) {
      for (const goal of data.goals) {
        if (goal.matchNo !== g.no || goal.ownGoal) continue;
        add(goal.playerId, "goals");
        add(goal.assistPlayerId, "assists");
      }
      for (const l of lines) {
        const m = l.matches.find((x) => x.no === g.no);
        if (!m || m.for <= m.against) continue;
        const t = tally.get(l.player.id);
        if (t) t.wins++;
      }
    }

    let best: (NightWinner & { pid: number; wins: number }) | null = null;
    for (const [pid, t] of tally) {
      const better =
        !best ||
        t.goals + t.assists > best.goals + best.assists ||
        (t.goals + t.assists === best.goals + best.assists &&
          (t.goals > best.goals || (t.goals === best.goals && t.wins > best.wins)));
      if (!better) continue;
      const line = byId.get(pid) ?? null;
      best = { night, pid, line, name: line?.player.name ?? names.get(pid) ?? "A guest", goals: t.goals, assists: t.assists, wins: t.wins };
    }
    if (best) {
      if (best.line) best.line.nights++;
      nightWinners.push({ night: best.night, line: best.line, name: best.name, goals: best.goals, assists: best.assists });
    }
  }

  return {
    lines,
    byId,
    nightWinners,
    seasonOver: GAMES.every((g) => results.get(g.no)?.status === "final"),
    started: data.results.some((r) => r.status !== "scheduled"),
  };
}

/* ----------------------------------------------------------------- awards */

export interface AwardDef {
  id: string;
  award: string;
  stat: string;
  blurb: string;
  value: (l: PlayerLine) => number;
  /** Who can win it. */
  eligible?: (l: PlayerLine) => boolean;
  /** How the value is shown; whole numbers by default. */
  format?: (v: number) => string;
}

export const AWARDS: AwardDef[] = [
  { id: "golden-boot", award: "Golden Boot", stat: "goals", blurb: "The league's top scorer.", value: (l) => l.goals },
  { id: "playmaker", award: "Playmaker", stat: "assists", blurb: "Most goals set up for someone else.", value: (l) => l.assists },
  { id: "talisman", award: "Talisman", stat: "goals + assists", blurb: "Most goals scored or set up.", value: (l) => l.goals + l.assists },
  { id: "golden-glove", award: "Golden Glove", stat: "saves", blurb: "The safest pair of hands between the sticks.", value: (l) => l.saves, eligible: (l) => l.player.position === "GK" },
  { id: "brick-wall", award: "Brick Wall", stat: "clean sheets", blurb: "The defender who kept the door shut.", value: (l) => l.cleanSheets, eligible: (l) => l.player.position === "DEF" },
  { id: "potn", award: "Player of the Night", stat: "nights", blurb: "Most Sundays as the night's best player.", value: (l) => l.nights },
  { id: "top-rated", award: "Top Rated", stat: "league rating", blurb: "The highest league rating. Everyone started on 6.00.", value: (l) => l.rating.rating, eligible: (l) => l.rating.nights.length > 0, format: (v) => v.toFixed(2) },
  { id: "wrong-end", award: "Wrong End", stat: "own goals", blurb: "Scored for the other lot. Most own goals.", value: (l) => l.ownGoals },
];

/** The top few for an award, best first; empty until someone has a number. */
export function race(stats: LeagueStats, def: AwardDef, count = 4) {
  return stats.lines
    .filter((l) => (def.eligible ? def.eligible(l) : true) && def.value(l) > 0)
    .sort((a, b) => def.value(b) - def.value(a) || b.goals + b.assists - (a.goals + a.assists) || a.player.name.localeCompare(b.player.name))
    .slice(0, count);
}

export function champions(data: LeagueData) {
  return standings(data.results)[0];
}
