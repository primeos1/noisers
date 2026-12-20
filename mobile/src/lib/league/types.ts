// The shapes the league is made of, shared by the schedule, the draw, the
// stats and the screen. Mirrors frontend/src/league/data.ts and
// frontend/src/lib/league.ts, without the kit images.

export type ClubId = "bulwark" | "citadel" | "islanders" | "sentinel" | "castellers" | "coastal";

export type Idea = "Protection" | "Community" | "Place";

export interface ClubColours {
  /** Shirt colour. */
  primary: string;
  /** Trim, and the ring around the badge. */
  secondary: string;
  /** The colour the club's glow uses — brighter than the shirt. */
  glow: string;
  /** The text colour that reads on the shirt. */
  on: string;
  /** The second shirt colour, for striped kits. */
  stripe?: string;
}

export interface Club {
  id: ClubId;
  name: string;
  /** Three letters for tight rows and crests. */
  short: string;
  kit: string;
  motto: string;
  idea: Idea;
  meaning: string;
  fits: string;
  colours: ClubColours;
}

/* --------------------------------------------------------------- fixtures */

export interface Fixture {
  home: ClubId;
  away: ClubId;
}

export interface ScheduledGame extends Fixture {
  round: number;
  /** Minutes after 9pm. */
  start: number;
}

export interface MatchNight {
  /** Midnight UTC of the Sunday, for date labels. */
  date: Date;
  games: ScheduledGame[];
}

export interface NumberedGame extends ScheduledGame {
  /** 1-45, the key results are stored under. */
  no: number;
  night: number;
}

/* ------------------------------------------------------------------ draw */

export type Position = "GK" | "DEF" | "MID" | "FWD";

export interface Entrant {
  id: number;
  name: string;
  position: Position;
  /** Club rating, 4.0 to 9.5. Shown ×10 as an overall (OVR) like 74. */
  rating: number;
  photoUrl?: string | null;
}

/* ---------------------------------------------------------------- ratings */

export interface RatingWeights {
  /** Per position; penalties already negative. */
  positions: Record<Position, Record<string, number>>;
  max_swing: number;
}

export interface RatingNight {
  night: number;
  before: number;
  after: number;
}

export interface LeagueRating {
  rating: number;
  /** How far the last Sunday they played moved it. */
  change: number;
  /** One entry per Sunday they played a finished game. */
  nights: RatingNight[];
}

/* ------------------------------------------------------------------ data */

export type MatchStatus = "scheduled" | "live" | "final";

export interface LeagueResult {
  matchNo: number;
  status: MatchStatus;
  saves?: Record<string, number>;
  /** Who played, cards and penalties; set when the game was recorded on the Match Day screen. */
  events?: {
    appeared: number[];
    cards: { playerId: number; type: "yellow" | "red" }[];
    penaltyMisses: number[];
    penaltySaves: Record<string, number>;
  } | null;
  homeScore: number;
  awayScore: number;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface LeagueGoal {
  id: number;
  matchNo: number;
  side: "home" | "away";
  playerId: number | null;
  assistPlayerId: number | null;
  ownGoal: boolean;
}

export interface LeagueData {
  entrantIds: number[];
  /** Players who keep goal in the league, whatever their squad position. */
  keeperIds: number[];
  entrants: Entrant[];
  draw: { hash: string; startsAt: string; speed: number; revealed: boolean; seed: string | null } | null;
  liveNight: number | null;
  results: LeagueResult[];
  goals: LeagueGoal[];
  /** The club's rating weights, for the league-only rating. */
  ratingWeights?: RatingWeights;
  serverTime: string;
}

/* ------------------------------------------------------------- standings */

export interface StandingRow {
  club: ClubId;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}
