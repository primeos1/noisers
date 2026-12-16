// The player's league season.
//
// The league runs on its own site (league.noisersfc.com) with its own
// schedule, its own sealed draw and its own ratings — none of which the
// club portal holds. This reads the same public endpoint the league site
// polls, works the squads out from the sealed draw, and says how a player
// and their club did, plus what they won.
//
// Nothing here is stored. If the league can't be reached, or the player is
// not in it, the wrap simply has no league cards.

import { runDraw, type DrawResult } from "../league/draw";
import { GAMES, standings, type LeagueData, type StandingRow } from "../league/data";
import { AWARDS, leagueStats, race, type LeagueStats } from "../league/stats";
import { clubs, type ClubId } from "./league";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

/** What the player did in the league, for themselves. */
export interface LeaguePlayerCard {
  club: ClubId;
  clubName: string;
  clubShort: string;
  /** The club's colours, so the slide can wear them. */
  primary: string;
  secondary: string;
  glow: string;
  on: string;
  apps: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  saves: number;
  yellows: number;
  reds: number;
  hatTricks: number;
  /** Sundays they were Player of the Night. */
  nights: number;
  /** The league-only rating, from 6.00. */
  rating: number;
  /** The club's record in the games they played. */
  won: number;
  drawn: number;
  lost: number;
}

/** How the player's club did. */
export interface LeagueTeamCard {
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  champion: boolean;
}

/** Something won: an award, or the league itself. */
export interface LeagueHonour {
  award: string;
  stat: string;
  detail: string;
}

export interface LeagueWrap {
  player: LeaguePlayerCard;
  team: LeagueTeamCard;
  honours: LeagueHonour[];
  /** True once every game of the league season has been played. */
  seasonOver: boolean;
}

/** The whole league season, shared by every player on the site. */
export interface LeagueSeason {
  stats: LeagueStats;
  table: StandingRow[];
  champion: ClubId | null;
  seasonOver: boolean;
}

/** The league as the site sees it: the draw, the results and the table. */
async function load(): Promise<LeagueSeason | null> {
  try {
    const res = await fetch(`${API_URL}/league`, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!res.ok) return null;
    const { data } = (await res.json()) as { data: LeagueData };
    // The squads only exist once the draw has been revealed.
    if (!data.draw?.revealed || !data.draw.seed) return null;
    const draw: DrawResult = await runDraw(data.draw.seed, data.entrants);
    const stats = leagueStats(draw, data);
    const table = standings(data.results);
    const seasonOver = GAMES.every((g) => data.results.some((r) => r.matchNo === g.no && r.status === "final"));
    return { stats, table, champion: seasonOver ? (table[0]?.club ?? null) : null, seasonOver };
  } catch {
    // The league is down, or the request was blocked. No league cards.
    return null;
  }
}

let cached: Promise<LeagueSeason | null> | null = null;

/**
 * The league season, fetched once and kept for the life of the page — the
 * wrap, the prompt and the portal all read the same answer.
 */
export function leagueSeason(): Promise<LeagueSeason | null> {
  if (!cached) {
    cached = load().catch(() => null);
  }
  return cached;
}

/**
 * A player's league season: their club, their numbers, their club's
 * table position, and anything they won. Null when they are not in the
 * league.
 */
export function leagueWrapFor(season: LeagueSeason | null, playerId: number): LeagueWrap | null {
  if (!season) return null;
  const line = season.stats.byId.get(playerId);
  if (!line) return null;
  const club = clubs.find((c) => c.id === line.club);
  const row = season.table.find((r) => r.club === line.club);
  if (!club || !row) return null;
  const position = season.table.findIndex((r) => r.club === line.club) + 1;

  const honours: LeagueHonour[] = [];
  // Nothing is won until every game has been played.
  if (season.seasonOver) {
    if (season.champion === line.club) {
      honours.push({ award: "League Champions", stat: "table", detail: "Top of the table after all 45 games." });
    }
    for (const def of AWARDS) {
      const winner = race(season.stats, def, 1)[0];
      if (winner?.player.id === playerId) {
        honours.push({ award: def.award, stat: def.stat, detail: def.blurb });
      }
    }
  }

  return {
    player: {
      club: line.club,
      clubName: club.name,
      clubShort: club.short,
      primary: club.colours.primary,
      secondary: club.colours.secondary,
      glow: club.colours.glow,
      on: club.colours.on,
      apps: line.apps,
      goals: line.goals,
      assists: line.assists,
      cleanSheets: line.cleanSheets,
      saves: line.saves,
      yellows: line.yellows,
      reds: line.reds,
      hatTricks: line.hatTricks,
      nights: line.nights,
      rating: line.rating.rating,
      won: line.won,
      drawn: line.drawn,
      lost: line.lost,
    },
    team: {
      position,
      played: row.p,
      won: row.w,
      drawn: row.d,
      lost: row.l,
      gf: row.gf,
      ga: row.ga,
      pts: row.pts,
      champion: season.champion === line.club,
    },
    honours,
    seasonOver: season.seasonOver,
  };
}
