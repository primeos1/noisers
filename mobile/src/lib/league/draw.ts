// The Noisers League live draw. Everything here is a pure function of
// (seed, entrants), so every device that has the same two shows the same
// pick at the same moment, and anyone can re-run it to check.
//
// Ported from frontend/src/league/draw.ts. The one change: SHA-256 comes
// from expo-crypto, because Hermes has no crypto.subtle.

import * as Crypto from "expo-crypto";
import type { ClubId, Entrant, Position } from "./types";

export type { Entrant, Position };

export const CLUB_ORDER: ClubId[] = ["bulwark", "citadel", "islanders", "sentinel", "castellers", "coastal"];
const POT_SIZE = CLUB_ORDER.length;

export const TEAMMATE_NAMES = new Set(["kingjery", "kingjerry", "osemiles", "ebenezer", "scottie", "scotty"]);
const normalizedName = (player: Entrant) => player.name.toLowerCase().replace(/[^a-z0-9]/g, "");
const firstName = (player: Entrant) => player.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "");
const isLockedTeammate = (player: Entrant) => TEAMMATE_NAMES.has(normalizedName(player));

// Permanent league transfers, applied after the seeded draw and teammate rule.
export const PERMANENT_CLUBS: Readonly<Partial<Record<string, ClubId>>> = {
  obetayo: "sentinel",
  shubby: "coastal",
  george: "islanders",
  gozie: "coastal",
};

// Squad changes made after the draw, by player id. The draw itself (pots,
// picks and the reveal) is left as it was sealed, so it still verifies.
/** Players added to a club after the sealed draw. */
export const POST_DRAW_CLUBS: Readonly<Record<number, ClubId>> = {
  68: "coastal", // Abbey
  47: "citadel", // CP Odogwu
};
export const POST_DRAW_FIRST_NAMES: Readonly<Record<string, ClubId>> = {
  nene: "citadel",
  pato: "castellers",
  adrian: "islanders",
  ojay: "castellers",
};
const isPostDrawAddition = (player: Entrant) =>
  player.id in POST_DRAW_CLUBS || firstName(player) in POST_DRAW_FIRST_NAMES;
/** Joined after the draw; the server sends their details with the entrants. */
export const LATE_SIGNINGS: Readonly<Record<number, ClubId>> = {
  70: "castellers", // Buchi
};
/** League role changes, e.g. an outfield player moving into goal. */
export const LEAGUE_POSITIONS: Readonly<Record<number, Position>> = {
  50: "GK", // Shubby
};

/** A club rating as the squad pages show it: 7.46. */
export const fmt = (rating: number) => rating.toFixed(2);

/* ------------------------------------------------------------------ hashing */

/**
 * SHA-256 as 64 lowercase hex characters — the same string the web's
 * crypto.subtle produces, so a draw sealed on the site verifies here.
 */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
  return digest.toLowerCase();
}

/** sfc32: small, fast and identical on every JS engine. */
function sfc32(a: number, b: number, c: number, d: number) {
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export async function seededRandom(seed: string) {
  const hex = await sha256Hex(`noisers-draw:${seed}`);
  const word = (i: number) => parseInt(hex.slice(i * 8, i * 8 + 8), 16);
  const rand = sfc32(word(0), word(1), word(2), word(3));
  for (let i = 0; i < 15; i++) rand(); // warm up
  return rand;
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* --------------------------------------------------------------------- pots */

export interface Pot {
  index: number;
  label: string;
  keepers: boolean;
  players: Entrant[];
  low: number;
  high: number;
}

const byRating = (a: Entrant, b: Entrant) => b.rating - a.rating || a.name.localeCompare(b.name) || a.id - b.id;

/**
 * Outfield players by rating into pots of six, keepers in a pot of their
 * own drawn last. Keepers beyond six go into the outfield pots by rating.
 */
export function buildPots(entrants: Entrant[]): Pot[] {
  const keepers = entrants.filter((p) => p.position === "GK").sort(byRating);
  const outfield = [...entrants.filter((p) => p.position !== "GK"), ...keepers.slice(POT_SIZE)].sort(byRating);
  const gk = keepers.slice(0, POT_SIZE);

  const groups: { players: Entrant[]; keepers: boolean }[] = [];
  for (let i = 0; i < outfield.length; i += POT_SIZE) groups.push({ players: outfield.slice(i, i + POT_SIZE), keepers: false });
  if (gk.length) groups.push({ players: gk, keepers: true });

  return groups.map((g, i) => ({
    index: i,
    label: g.keepers ? "Keepers' pot" : `Pot ${i + 1}`,
    keepers: g.keepers,
    players: g.players,
    low: Math.min(...g.players.map((p) => p.rating)),
    high: Math.max(...g.players.map((p) => p.rating)),
  }));
}

/* --------------------------------------------------------------------- draw */

export interface Pick {
  /** 0-based across the whole draw. */
  n: number;
  round: number;
  /** 0-based within the round. */
  slot: number;
  club: ClubId;
  player: Entrant;
}

export interface Round {
  pot: Pot;
  /** The clubs that get a player from this pot, in the order they pick. */
  order: ClubId[];
}

export interface DrawResult {
  rounds: Round[];
  picks: Pick[];
  squads: Record<ClubId, Entrant[]>;
}

/**
 * Each round: shuffle who picks when, then each club draws a random player
 * still in the pot. When a pot is short, the clubs with the fewest players
 * so far go first. The league's fixed teammate group is then kept together,
 * exchanging places with other players where possible to retain squad sizes.
 */
export async function runDraw(seed: string, entrants: Entrant[]): Promise<DrawResult> {
  const rand = await seededRandom(seed);
  // Post-draw additions are included in the API roster but must not perturb
  // the sealed draw or reassign any existing player.
  const drawn = entrants.filter((e) => !(e.id in LATE_SIGNINGS) && !isPostDrawAddition(e));
  const pots = buildPots([...drawn].sort((a, b) => a.id - b.id));
  const squads = Object.fromEntries(CLUB_ORDER.map((c) => [c, [] as Entrant[]])) as Record<ClubId, Entrant[]>;
  const rounds: Round[] = [];
  const picks: Pick[] = [];

  for (const pot of pots) {
    const shuffled = shuffle(CLUB_ORDER, rand);
    // Stable sort: the shuffle decides ties.
    const order = [...shuffled].sort((a, b) => squads[a].length - squads[b].length).slice(0, pot.players.length);
    const pool = [...pot.players];
    order.forEach((club, slot) => {
      const [player] = pool.splice(Math.floor(rand() * pool.length), 1);
      squads[club].push(player);
      picks.push({ n: picks.length, round: rounds.length, slot, club, player });
    });
    rounds.push({ pot, order });
  }

  const teammates = picks.filter((pick) => isLockedTeammate(pick.player));
  if (teammates.length > 1) {
    // Keep their first drawn club. Prefer exchanging players in the same role
    // so the keeper allocation survives whenever the group allows it.
    const club = teammates[0].club;
    for (const teammate of teammates) {
      if (teammate.club === club) continue;
      const candidates = picks.filter((pick) => pick.club === club && !isLockedTeammate(pick.player));
      const replacement = candidates.find((pick) => (pick.player.position === "GK") === (teammate.player.position === "GK")) ?? candidates[0];
      if (replacement) replacement.club = teammate.club;
      teammate.club = club;
    }
  }

  for (const pick of picks) {
    const permanentClub = PERMANENT_CLUBS[normalizedName(pick.player)];
    if (permanentClub) pick.club = permanentClub;
  }

  // The live reveal, final squads and verification all consume these picks.
  for (const id of CLUB_ORDER) squads[id] = [];
  for (const pick of picks) {
    squads[pick.club].push(pick.player);
    rounds[pick.round].order[pick.slot] = pick.club;
  }

  // Changes since the draw shape the squads, not the draw's own record.
  const withRole = (player: Entrant) => (LEAGUE_POSITIONS[player.id] ? { ...player, position: LEAGUE_POSITIONS[player.id]! } : player);
  for (const id of CLUB_ORDER) squads[id] = squads[id].map(withRole);
  // Add the requested players after the sealed draw, leaving every drawn
  // player in the same club.
  for (const player of entrants) {
    const club = POST_DRAW_CLUBS[player.id] ?? POST_DRAW_FIRST_NAMES[firstName(player)];
    if (club && !squads[club].some((member) => member.id === player.id)) squads[club].push(withRole(player));
  }
  for (const player of [...entrants].sort((a, b) => a.id - b.id)) {
    const club = LATE_SIGNINGS[player.id];
    if (club && !squads[club].some((member) => member.id === player.id)) squads[club].push(withRole(player));
  }
  return { rounds, picks, squads };
}

/* ------------------------------------------------------------------- verify */

export async function verifyDraw(seed: string, fingerprint: string, entrants: Entrant[], expected?: DrawResult) {
  const hash = await sha256Hex(seed.trim());
  const hashMatches = hash === fingerprint.trim().toLowerCase();
  const rerun = await runDraw(seed.trim(), entrants);
  const picksMatch =
    !expected ||
    (rerun.picks.length === expected.picks.length &&
      rerun.picks.every((p, i) => p.club === expected.picks[i].club && p.player.id === expected.picks[i].player.id));
  return { hash, hashMatches, picksMatch, picks: rerun.picks.length };
}
