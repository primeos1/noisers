// A player's "wrap" — their season told as a short sequence of full-bleed
// slides, in the spirit of a streaming service's year in review.
//
// Nothing is stored and nothing is asked of the player: the tier comes from
// their rating and the archetype from their stats, so every number here is
// derived from the squad, match days and cards the portal has already loaded.

import type { Player } from "./clubData";
import { formatNaira, type CardRecord } from "./cards";
import type { MatchDayEvent } from "./matchDay";
import { cardCounts, playerGameLog } from "./portal";
import { playerInsights } from "./insights";

export type TierId = "bronze" | "silver" | "gold";

export interface Tier {
  id: TierId;
  /** "Gold" */
  label: string;
  /** The word that goes with it: "Gold Star", "Silver Starter", "Bronze Prospect". */
  status: string;
  /** The tier's one-line verdict, shown on the reveal. */
  verdict: string;
  /** The deep colour of the wrap's field. */
  field: string;
  /** The metal itself, for foil text and stamp borders. */
  metal: string;
  /** The highlight in the metal. */
  bright: string;
  /** Dark ink for text set on the bright metal. */
  ink: string;
  /** The card foil colours, matching the app's trading card. */
  foil: [string, string, string, string, string];
}

// The thresholds mirror the trading card's foil in the mobile app
// (mobile/src/components/PlayerCard.tsx), so a player's tier reads the same
// on the phone and on the web.
const TIERS: Record<TierId, Tier> = {
  bronze: {
    id: "bronze",
    label: "Bronze",
    status: "Prospect",
    verdict: "The season is young. So are you. That is not an insult yet.",
    field: "#2a1509",
    metal: "#b4703f",
    bright: "#f2c4a0",
    ink: "#22120a",
    foil: ["#f2c4a0", "#b4703f", "#5e3519", "#d99a6c", "#8a5130"],
  },
  silver: {
    id: "silver",
    label: "Silver",
    status: "Starter",
    verdict: "Solid. Reliable. The team would notice if you stopped turning up.",
    field: "#141b28",
    metal: "#a9b2c6",
    bright: "#f4f6fb",
    ink: "#141922",
    foil: ["#f4f6fb", "#a9b2c6", "#59627a", "#dfe4ee", "#8a93a6"],
  },
  gold: {
    id: "gold",
    label: "Gold",
    status: "Star",
    verdict: "The good stuff. People argue about who is best. It is you.",
    field: "#2c1c05",
    metal: "#d4a93a",
    bright: "#f7e3a1",
    ink: "#241705",
    foil: ["#fbe9a8", "#d4a93a", "#7d5a1e", "#f0cd6c", "#a8841f"],
  },
};

export function tierOf(rating: number): Tier {
  if (rating >= 7.5) return TIERS.gold;
  if (rating >= 6.5) return TIERS.silver;
  return TIERS.bronze;
}

// ---- Archetype -------------------------------------------------------------

export interface Archetype {
  id: string;
  /** "The Finisher" */
  title: string;
  /** A line about this player, in their numbers. */
  line: string;
  /** The accent the archetype's slide and chip use. */
  accent: string;
}

const ARCHETYPES: Record<string, Omit<Archetype, "line">> = {
  magnet: { id: "magnet", title: "The Card Magnet", accent: "#c23b6b" },
  finisher: { id: "finisher", title: "The Finisher", accent: "#e0653f" },
  playmaker: { id: "playmaker", title: "The Playmaker", accent: "#5b9bd5" },
  wall: { id: "wall", title: "The Wall", accent: "#2f9e8a" },
  maestro: { id: "maestro", title: "The Maestro", accent: "#d8b56a" },
  engine: { id: "engine", title: "The Engine", accent: "#a8841f" },
  spark: { id: "spark", title: "The Spark", accent: "#f2d27a" },
  rock: { id: "rock", title: "The Rock", accent: "#8a93a6" },
  regular: { id: "regular", title: "The Professional", accent: "#c7cbd6" },
};

/**
 * The player's archetype, worked out from the numbers they actually have:
 * goals, assists, clean sheets, cards, how long they have played and where
 * they sit in the squad's ratings. The first rule that fits wins.
 *
 * Each archetype has several lines and picks one by a stable hash of the
 * player's id, so two strikers don't read the same sentence but the same
 * player always gets the same one.
 */
export function archetypeOf(player: Player, squad: Player[], events: MatchDayEvent[], cards: CardRecord[]): Archetype {
  const goals = player.goals;
  const assists = player.assists;
  const apps = player.appearances;
  const perGame = apps > 0 ? apps : 1;
  const booked = cardCounts(cards, player.id).cards.length || player.yellowCards + player.redCards;
  const insights = playerInsights(player, squad, events);
  const rate = squad.length ? squad.reduce((s, p) => s + p.appearances, 0) / squad.length : 0;

  let key = "regular";
  let lines: string[] = [];

  if (booked >= 3) {
    key = "magnet";
    lines = [
      `The referee's pocket found you ${booked} times. You have a recurring relationship with the yellow card.`,
      `${booked} cards. At this point the referee checks the pocket before he checks the score.`,
      `You have been booked ${booked} times. Your shirt number is on the referee's list of names.`,
    ];
  } else if (goals >= 3 && goals / perGame >= 0.45) {
    key = "finisher";
    lines = [
      `You scored every ${(perGame / goals).toFixed(1)} games you played. The box was yours. The defence was anybody's.`,
      `${goals} goals in ${apps} games. The other team kept adjusting for you and kept adjusting wrong.`,
      `You have scored more than one in every ${(perGame / goals).toFixed(1)} games. Opponents started leaving space just to breathe.`,
    ];
  } else if (assists >= 3 && assists / perGame >= 0.4) {
    key = "playmaker";
    lines = [
      `You set up ${assists} goals for someone else. Somebody had to do it.`,
      `${assists} assists. You scored fewer and made more. That is the whole job, done properly.`,
      `You have handed ${assists} goals to teammates on a plate. They remembered you when they were picking the player of the week.`,
    ];
  } else if ((player.saves > 0 && player.saves / perGame >= 0.6) || (apps > 0 && player.cleanSheets / perGame >= 0.4)) {
    key = "wall";
    lines = [
      `${player.cleanSheets} clean sheet${player.cleanSheets === 1 ? "" : "s"} and ${player.saves} save${player.saves === 1 ? "" : "s"}. Teams ran into you and stopped.`,
      `Teams kept shooting at you. You kept making them regret it.`,
      `${player.cleanSheets} clean sheets. The opposition's plan was working right up until it wasn't.`,
    ];
  } else if (insights.rank.rating <= 3 && squad.length > 3 && goals + assists < perGame * 0.5) {
    key = "maestro";
    lines = [
      `${ordinal(insights.rank.rating)} in the squad on rating, without needing the goals to do it. The invisible work still shows on the sheet.`,
      `You are ${ordinal(insights.rank.rating)} in the squad and it is not close. The team knows exactly what it would lose without you.`,
      `${ordinal(insights.rank.rating)} highest rated in a squad of ${squad.length}. You did it by making everyone around you better.`,
    ];
  } else if (apps >= 8 && goals + assists <= perGame * 0.35) {
    key = "engine";
    lines = [
      `${apps} games, and you turned up to all of them. The engine does not stop, and it does not ask for credit.`,
      `${apps} match days in a row, roughly. You are the reason the coach never had to worry about the middle.`,
      `${apps} games. You have never once looked like you would rather be somewhere else.`,
    ];
  } else if (insights.earliestGoal !== null && insights.earliestGoal <= 5) {
    key = "spark";
    lines = [
      `Your earliest goal came in the ${insights.earliestGoal}th minute. You were up before the ball was properly settled.`,
      `${insights.earliestGoal} minutes in and you had already scored. The keeper was still settling.`,
      `Your earliest goal: minute ${insights.earliestGoal}. You do not wait for the game to grow into you.`,
    ];
  } else if (player.position === "GK" || player.position === "DEF") {
    key = "rock";
    lines = [
      "You held the back line together and let everyone else do the running about.",
      "Defence is mostly being in the right place at the boring moment. You are very good at the boring moment.",
      "You do the job nobody posts about, and the scoreline would collapse without it.",
    ];
  } else if (apps >= rate && rate > 0) {
    key = "regular";
    lines = [
      `You played ${apps} games — above the squad average of ${rate.toFixed(1)}. You are always there, which is underrated and should not be.`,
      `${apps} match days. You have made yourself a fixture, and fixtures win seasons.`,
      `You showed up ${apps} times. Nobody has to wonder if you will be there.`,
    ];
  } else {
    key = "regular";
    lines = [
      `${apps} match day${apps === 1 ? "" : "s"} in the shirt. Every one of them counted.`,
      `${apps} games so far. The season is young and the shirt is yours.`,
      `${apps} match days. Small sample size, but so far so good.`,
    ];
  }

  return { ...ARCHETYPES[key], line: pick(lines, player.id) };
}

/** A stable choice from a list, so the same player always gets the same line. */
function pick(lines: string[], seed: number): string {
  if (lines.length === 0) return "";
  let h = seed;
  for (let i = 0; i < lines.length; i++) h = (h * 31 + i) >>> 0;
  return lines[h % lines.length];
}

/** "1st", "2nd", "3rd" — the club's own style. */
function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

// ---- The wrap --------------------------------------------------------------

export interface WrapStats {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  saves: number;
  yellows: number;
  reds: number;
  rating: number;
  peakRating: number;
  ratingDelta: number;
  ratingJourney: number[];
  rank: number;
  squadSize: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number | null;
  unbeatenRun: number;
  winRun: number;
  longestWinRun: number;
  scoringRun: number;
  bookingFreeGames: number;
  bestDay: { title: string; goals: number; assists: number } | null;
  earliestGoal: number | null;
  connection: { name: string; count: number } | null;
  bestPartner: { name: string; games: number; wins: number } | null;
  fines: { outstanding: number; paid: number; count: number };
  badges: { id: string; title: string; description: string; earned: boolean }[];
  earnedBadges: number;
  totalBadges: number;
  milestones: { label: string; target: number; current: number }[];
}

export interface Wrap {
  player: Player;
  tier: Tier;
  archetype: Archetype;
  stats: WrapStats;
  /** The sentences that sit under the big numbers. */
  lines: {
    tier: string;
    appearances: string;
    scoring: string;
    journey: string;
    form: string;
    rank: string;
    chemistry: string;
    discipline: string;
    badges: string;
  };
  /** The comparison bar on the rank slide: the squad's five best, by rating. */
  ladder: { name: string; rating: number; mine: boolean }[];
}

/** Every number on the wrap, derived from the data the portal already holds. */
export function buildWrap(player: Player, squad: Player[], events: MatchDayEvent[], cards: CardRecord[]): Wrap {
  const tier = tierOf(player.rating);
  const archetype = archetypeOf(player, squad, events, cards);
  const insights = playerInsights(player, squad, events);
  const log = playerGameLog(events, player.id);
  const finished = log.filter((g) => g.result !== null);
  const fines = cardCounts(cards, player.id);

  const wins = finished.filter((g) => g.result === "W").length;
  const draws = finished.filter((g) => g.result === "D").length;
  const losses = finished.filter((g) => g.result === "L").length;

  const journey = insights.ratingJourney;
  const first = journey[0] ?? player.rating;
  const delta = Math.round((player.rating - first) * 100) / 100;

  const ladder = [...squad]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5)
    .map((p) => ({ name: p.name, rating: p.rating, mine: p.id === player.id }));

  const squadAverage = squad.length ? squad.reduce((s, p) => s + p.appearances, 0) / squad.length : 0;
  const apps = player.appearances;
  const goals = player.goals;

  const lines = {
    tier:
      player.appearances > 0
        ? `A rating of ${player.rating.toFixed(2)} puts you here. Nobody argued with it.`
        : `You have not been rated yet — this is the tier you start from. It can only go up.`,
    appearances:
      apps === 0
        ? "No match days yet. The season starts with one, and you are on the list."
        : squadAverage > 0 && apps > squadAverage
          ? `You played ${apps} games — ${(apps - squadAverage).toFixed(1)} more than the squad average. You were in the car park before the last person left.`
          : `You played ${apps} match day${apps === 1 ? "" : "s"} this season. The grass knows your boots.`,
    scoring:
      goals > 0
        ? `One every ${(apps / goals).toFixed(1)} games you played. The keeper had a bad season and you made sure of it.`
        : player.assists > 0
          ? `No goals of your own, but ${player.assists} goal${player.assists === 1 ? "" : "s"} you set up for someone else. Quietly devastating.`
          : "The goals are still coming. The shirt is yours either way.",
    journey:
      delta > 0
        ? `Up ${delta.toFixed(2)} since your first rated match day. Peak ${insights.peakRating.toFixed(2)}. Look at you.`
        : delta < 0
          ? `Down ${Math.abs(delta).toFixed(2)} since your first rated match day. Peak ${insights.peakRating.toFixed(2)}. The bounce is part of the story.`
          : `Holding steady at ${player.rating.toFixed(2)}. Peak ${insights.peakRating.toFixed(2)}. Boring is a strategy.`,
    form:
      finished.length === 0
        ? "No finished games yet, so there is no form to read."
        : wins === finished.length
          ? `You won all ${finished.length} games you finished. Take the L.`
          : losses === finished.length
            ? `You lost all ${finished.length} games you finished. The shirt is still yours.`
            : `You won ${Math.round((wins / finished.length) * 100)}% of the ${finished.length} games you finished. The rest were a coin toss with extra steps.`,
    rank:
      insights.rank.rating === 1
        ? `Highest rated in a squad of ${squad.length}. Nobody is above you. Enjoy it while it lasts.`
        : `${insights.rank.rating} of ${squad.length} in the squad by rating. Somebody is reading this and taking notes.`,
    chemistry: insights.connection
      ? `You and ${insights.connection.player.name.split(" ")[0]} linked up ${insights.connection.count} time${insights.connection.count === 1 ? "" : "s"}. That is a proper understanding.`
      : insights.bestPartner
        ? `${insights.bestPartner.player.name.split(" ")[0]} is your best teammate — you won ${Math.round((insights.bestPartner.wins / insights.bestPartner.games) * 100)}% together. Keep it up.`
        : "No goal links yet. The chemistry is still loading.",
    discipline: fines.cards.length
      ? `${fines.cards.length} card${fines.cards.length === 1 ? "" : "s"} this season. ${fines.outstanding > 0 ? `${formatNaira(fines.outstanding)} still owed — the committee has your number.` : "Every fine paid. A rare and beautiful thing."}`
      : "Not a single card. The referees had nothing on you all season.",
    badges: `${insights.badges.filter((b) => b.earned).length} of ${insights.badges.length} unlocked. The rest are still out there, being difficult.`,
  };

  return {
    player,
    tier,
    archetype,
    stats: {
      appearances: apps,
      goals,
      assists: player.assists,
      cleanSheets: player.cleanSheets,
      saves: player.saves,
      yellows: fines.yellow,
      reds: fines.red,
      rating: player.rating,
      peakRating: insights.peakRating,
      ratingDelta: delta,
      ratingJourney: journey,
      rank: insights.rank.rating,
      squadSize: squad.length,
      wins,
      draws,
      losses,
      winRate: insights.winRate,
      unbeatenRun: insights.unbeatenRun,
      winRun: insights.winRun,
      longestWinRun: insights.longestWinRun,
      scoringRun: insights.scoringRun,
      bookingFreeGames: insights.bookingFreeGames,
      bestDay: insights.bestDay ? { title: insights.bestDay.event.title, goals: insights.bestDay.goals, assists: insights.bestDay.assists } : null,
      earliestGoal: insights.earliestGoal,
      connection: insights.connection ? { name: insights.connection.player.name, count: insights.connection.count } : null,
      bestPartner: insights.bestPartner ? { name: insights.bestPartner.player.name, games: insights.bestPartner.games, wins: insights.bestPartner.wins } : null,
      fines: { outstanding: fines.outstanding, paid: fines.paid, count: fines.cards.length },
      badges: insights.badges,
      earnedBadges: insights.badges.filter((b) => b.earned).length,
      totalBadges: insights.badges.length,
      milestones: insights.milestones,
    },
    lines,
    ladder,
  };
}

/** The sentence shared when a player sends their wrap on. */
export function wrapShareText(wrap: Wrap) {
  const s = wrap.stats;
  const bits = [`${wrap.tier.label} ${wrap.tier.status}.`];
  if (s.appearances > 0) bits.push(`${s.appearances} games, ${s.goals} goals, ${s.assists} assists.`);
  bits.push(`${wrap.archetype.title}.`);
  return `${wrap.player.name} — ${bits.join(" ")}`;
}
