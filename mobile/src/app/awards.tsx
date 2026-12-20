import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useClub } from "../lib/club";
import { buildAwards, categories, dayShort, gapUnit, reignSummary, type CategoryId, type Race, type Standing } from "../lib/awards";
import type { Player } from "../lib/types";
import { Avatar, Chips, Empty, PageTitle, Screen, SectionHeader, Txt, text } from "../components/ui";
import { Glass, Reveal, Skeleton, Tilt } from "../components/depth";
import { colors, fonts, radius, space } from "../theme";

// The Awards race — the mobile twin of frontend/src/pages/Awards.tsx: every
// honour replayed match day by match day, who's on top, how long they've
// held it, and who's closing in.

const MEDALS = ["#e9c46a", "#c7cbd6", "#c08457"];

/** Each player keeps one colour across every race bar and reign strip. */
const LANE_COLOURS = ["#d8b56a", "#5b9bd5", "#2f9e8a", "#c23b6b", "#9b7fd4", "#e07b39", "#4fb3bf", "#b8c45a", "#d46fa8", "#7d8cff"];
const laneColour = (id: number) => LANE_COLOURS[id % LANE_COLOURS.length];

/** An icon per award, so the cabinet reads at a glance. */
const GLYPHS: Record<CategoryId, keyof typeof MaterialCommunityIcons.glyphMap> = {
  "golden-boot": "soccer",
  "top-rated": "star-four-points",
  potw: "crown",
  playmaker: "arrow-decision",
  talisman: "flash",
  "golden-glove": "boxing-glove",
  "brick-wall": "wall",
  "ironman": "shield-star",
  "serial-winner": "trophy",
  climber: "trending-up",
  "hat-tricks": "soccer",
  "hot-head": "card-account-details",
  flop: "thumb-down",
};

// ---- Hero -----------------------------------------------------------------

function Hero({ days, awards, changes, longest }: { days: number; awards: number; changes: number; longest: { name: string; award: string; length: number } | null }) {
  return (
    <Glass style={styles.hero}>
      <LinearGradient colors={["rgba(216,181,106,0.32)", "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.heroTrophy}>
        <MaterialCommunityIcons name="trophy" size={40} color={colors.ink} />
      </View>
      <Txt style={[text.eyebrow, styles.heroEyebrow]}>Noisers FC honours</Txt>
      <Txt style={styles.heroTitle} accessibilityRole="header">
        THE AWARDS RACE
      </Txt>
      <Txt style={[text.dim, styles.heroBody]}>Every honour, replayed match day by match day — who&apos;s on top, how long they&apos;ve held it, and who&apos;s closing in.</Txt>
      <View style={styles.heroStats}>
        <HeroStat label="Match days" value={days} />
        <HeroStat label="Lead changes" value={changes} />
        <HeroStat label="Awards" value={awards} />
      </View>
      {longest ? (
        <View style={styles.longest}>
          <MaterialCommunityIcons name="crown" size={14} color={colors.justice} />
          <Txt style={[text.small, styles.longestText]}>
            Longest reign: <Txt style={text.semi}>{longest.name}</Txt> · {longest.award} · {longest.length} match day{longest.length === 1 ? "" : "s"} and counting
          </Txt>
        </View>
      ) : null}
    </Glass>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.heroStat}>
      <Txt style={styles.heroStatValue}>{value}</Txt>
      <Txt style={styles.heroStatLabel}>{label}</Txt>
    </View>
  );
}

// ---- Cabinet --------------------------------------------------------------

/** Every award's current holder at a glance — tap one to watch its race. */
function Cabinet({ races, byId, active, onPick }: { races: Race[]; byId: Map<number, Player>; active: CategoryId; onPick: (id: CategoryId) => void }) {
  return (
    <>
      <SectionHeader title="Who holds what" />
      <View style={styles.cabinet}>
        {races.map((race, i) => {
          const frame = race.frames[race.frames.length - 1] ?? [];
          const leader = frame[0];
          const player = leader ? byId.get(leader.playerId) : undefined;
          const reign = race.reigns[race.reigns.length - 1];
          const held = reign && reign.endedBy === null ? reign.to - reign.from + 1 : 0;
          const selected = race.category.id === active;
          return (
            <Reveal key={race.category.id} index={i} style={styles.cabinetCell}>
              <Tilt onPress={() => onPick(race.category.id)} accessibilityLabel={`${race.category.award}, ${race.category.stat}. ${player ? `${player.name} leads with ${race.category.format(leader!.value)}` : "nobody yet"}`} max={10}>
                <Glass style={[styles.awardCard, selected && styles.awardCardOn]}>
                  <LinearGradient colors={["rgba(216,181,106,0.22)", "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View style={styles.awardTop}>
                    <View style={styles.awardGlyph}>
                      <MaterialCommunityIcons name={GLYPHS[race.category.id]} size={20} color={colors.justice} />
                    </View>
                    {held > 0 ? <Txt style={styles.awardHeld}>{held} md</Txt> : null}
                  </View>
                  <Txt style={styles.awardName} numberOfLines={2}>
                    {race.category.award}
                  </Txt>
                  <Txt style={styles.awardStat} numberOfLines={1}>
                    {race.category.stat}
                  </Txt>
                  {player && leader ? (
                    <View style={styles.awardHolder}>
                      <Avatar player={player} size={44} ring={MEDALS[0]} />
                      <View style={styles.flex}>
                        <Txt style={text.semi} numberOfLines={1}>
                          {player.name}
                        </Txt>
                        <Txt style={styles.awardMeta} numberOfLines={1}>
                          #{player.number}
                        </Txt>
                      </View>
                      <Txt style={styles.awardValue}>{race.category.format(leader.value)}</Txt>
                    </View>
                  ) : (
                    <Txt style={styles.awardEmpty}>Up for grabs — nobody&apos;s claimed it yet.</Txt>
                  )}
                </Glass>
              </Tilt>
            </Reveal>
          );
        })}
      </View>
    </>
  );
}

// ---- Podium ---------------------------------------------------------------

function Podium({ race, byId, lastDay }: { race: Race; byId: Map<number, Player>; lastDay: number }) {
  const frame = race.frames[lastDay] ?? [];
  const top = frame.slice(0, 3);
  if (!top.length) return <Txt style={[text.dim, styles.emptyRace]}>Nobody&apos;s on the board yet. The first to get one takes the crown.</Txt>;
  const gap = top[1] ? top[0].value - top[1].value : null;
  // 2nd, 1st, 3rd from left to right — the winner stands in the middle.
  const order = [1, 0, 2];
  const heights = [86, 66, 52];
  const sizes = [52, 40, 34];

  return (
    <View>
      <View style={styles.podium}>
        {order.map((place) => {
          const s = top[place];
          const p = s ? byId.get(s.playerId) : undefined;
          if (!s || !p) return <View key={place} style={styles.flex} />;
          return (
            <Pressable key={place} onPress={() => router.push(`/player/${p.id}`)} style={styles.podiumCol} accessibilityRole="button" accessibilityLabel={`${place + 1}. ${p.name}, ${race.category.format(s.value)}`}>
              <View style={styles.podiumPlayer}>
                {place === 0 ? <MaterialCommunityIcons name="crown" size={22} color="#e9c46a" style={styles.podiumCrown} /> : null}
                <Avatar player={p} size={sizes[place]} ring={MEDALS[place]} />
                <Txt style={styles.podiumName} numberOfLines={1}>
                  {p.name}
                </Txt>
                <Txt style={[styles.podiumValue, { color: MEDALS[place] }]}>{race.category.format(s.value)}</Txt>
              </View>
              <View style={[styles.podiumBlock, { height: heights[place], backgroundColor: MEDALS[place] }]}>
                <Txt style={styles.podiumPlace}>{place + 1}</Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Txt style={styles.podiumGap}>
        {gap === null
          ? "Out on their own — no challenger yet."
          : gap === 0
            ? "Dead level at the top — the next match day decides it."
            : `Leads by ${race.category.format(gap).replace("+", "")} ${gapUnit(race.category.unit, gap)}`}
      </Txt>
    </View>
  );
}

// ---- Race replay ----------------------------------------------------------

const SHOWN = 8;

/** Bar-chart race: the standings re-sort themselves match day by match day. */
function RaceReplay({ race, byId, days }: { race: Race; byId: Map<number, Player>; days: MatchDayEventLike[] }) {
  const last = days.length - 1;
  const [frame, setFrame] = useState(last);

  const standings = race.frames[frame] ?? [];
  const lanes = useMemo(() => {
    const ids = new Set<number>();
    for (const f of race.frames) for (const s of f.slice(0, SHOWN)) ids.add(s.playerId);
    return [...ids];
  }, [race]);
  const rankOf = new Map(standings.map((s, i) => [s.playerId, i]));
  const shown = standings.slice(0, SHOWN);
  const max = Math.max(...shown.map((s) => s.value), 0);
  const min = race.category.spread ? Math.min(...shown.map((s) => s.value)) : 0;
  const widthOf = (v: number) => {
    if (max <= 0) return 0;
    if (!race.category.spread) return Math.max(6, (v / max) * 100);
    const span = max - min || 1;
    return 35 + ((v - min) / span) * 65;
  };
  const prevLeader = frame > 0 ? race.frames[frame - 1]?.[0]?.playerId : undefined;
  const newLeader = frame > 0 && standings[0] && standings[0].playerId !== prevLeader;

  return (
    <Glass style={styles.replay}>
      <View style={styles.replayHead}>
        <View style={styles.flex}>
          <Txt style={text.eyebrow}>Race replay</Txt>
          <Txt style={styles.replayTitle} numberOfLines={1}>
            {days[frame]?.title}
            <Txt style={text.small}> {days[frame]?.date}</Txt>
          </Txt>
        </View>
      </View>
      <View style={styles.lanes}>
        {shown.length === 0 ? <Txt style={styles.lanesEmpty}>Nobody on the board after this match day.</Txt> : null}
        {lanes.map((id) => {
          const p = byId.get(id);
          const rank = rankOf.get(id);
          if (!p || rank === undefined || rank >= SHOWN) return null;
          const s = standings[rank];
          return (
            <View key={id} style={styles.lane}>
              <Txt style={styles.laneRank}>{rank + 1}</Txt>
              <Avatar player={p} size={36} ring={rank === 0 ? MEDALS[0] : undefined} />
              <View style={styles.laneBody}>
                <View style={[styles.laneBar, { width: `${widthOf(s.value)}%`, backgroundColor: laneColour(id) }]} />
                <Txt style={styles.laneName} numberOfLines={1}>
                  {p.name}
                </Txt>
                {rank === 0 && newLeader ? <Txt style={styles.laneNew}>New leader</Txt> : null}
              </View>
              <Txt style={styles.laneValue}>{race.category.format(s.value)}</Txt>
            </View>
          );
        })}
      </View>
      {last > 0 ? (
        <View style={styles.scrub}>
          <View style={styles.scrubTrack}>
            {days.map((d, i) => (
              <Pressable key={d.id} onPress={() => setFrame(i)} style={[styles.scrubTick, i <= frame && styles.scrubTickOn]} accessibilityRole="button" accessibilityLabel={`Jump to ${d.title}`} />
            ))}
          </View>
          <View style={styles.scrubLabels}>
            <Txt style={styles.scrubLabel}>{dayShort(days[0].title)}</Txt>
            <Txt style={styles.scrubLabel}>{dayShort(days[last].title)}</Txt>
          </View>
        </View>
      ) : null}
    </Glass>
  );
}

type MatchDayEventLike = { id: string; title: string; date: string };

// ---- Reigns ----------------------------------------------------------------

/** Who held first place, for how long, and who knocked them off. */
function Reigns({ race, byId, days }: { race: Race; byId: Map<number, Player>; days: MatchDayEventLike[] }) {
  if (!race.reigns.length) return null;
  const total = days.length;
  const summary = reignSummary(race);
  const firstDay = race.reigns[0].from;

  return (
    <>
      <SectionHeader title="Every reign at the top" />
      {/* The whole season as one strip, each segment a reign. */}
      <View style={styles.reignStrip}>
        {firstDay > 0 ? <View style={{ flexGrow: firstDay }} /> : null}
        {race.reigns.map((r, i) => {
          const p = byId.get(r.playerId);
          const len = r.to - r.from + 1;
          return (
            <View key={i} style={[styles.reignSeg, { flexGrow: len, backgroundColor: laneColour(r.playerId) }]} accessibilityLabel={`${p?.name ?? "Former player"}, ${len} match days on top`}>
              {p && len / total > 0.12 ? <Avatar player={p} size={32} /> : null}
            </View>
          );
        })}
      </View>
      <View style={styles.reignLabels}>
        <Txt style={styles.scrubLabel}>{dayShort(days[0].title)}</Txt>
        <Txt style={styles.scrubLabel}>{dayShort(days[total - 1].title)}</Txt>
      </View>

      <Txt style={[text.eyebrow, styles.spaced]}>Most time at No. 1</Txt>
      <View style={styles.reignList}>
        {summary.slice(0, 5).map((s) => {
          const p = byId.get(s.playerId);
          if (!p) return null;
          return (
            <View key={s.playerId} style={styles.reignRow}>
              <Avatar player={p} size={36} ring={laneColour(p.id)} />
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {p.name}
                </Txt>
                <Txt style={text.small}>Topped it {s.reigns === 1 ? "once" : `${s.reigns} times`}</Txt>
              </View>
              <View style={styles.reignDays}>
                <Txt style={styles.reignDayValue}>{s.days}</Txt>
                <Txt style={styles.reignDayLabel}>match day{s.days === 1 ? "" : "s"}</Txt>
              </View>
            </View>
          );
        })}
      </View>

      <Txt style={[text.eyebrow, styles.spaced]}>The timeline</Txt>
      <View style={styles.timeline}>
        {[...race.reigns].reverse().map((r, i) => {
          const p = byId.get(r.playerId);
          const taker = r.endedBy !== null ? byId.get(r.endedBy) : undefined;
          const len = r.to - r.from + 1;
          const current = r.endedBy === null;
          return (
            <View key={`${r.playerId}-${r.from}`} style={styles.timelineRow}>
              <View style={[styles.timelineDot, { backgroundColor: laneColour(r.playerId) }]} />
              <View style={styles.flex}>
                <Txt style={text.body}>
                  <Txt style={text.semi}>{p?.name ?? "Former player"}</Txt>
                  {current ? <Txt style={styles.holderPill}>Holder</Txt> : null}
                </Txt>
                <Txt style={text.small}>Took the top spot at {days[r.from]?.title} · {len} match day{len === 1 ? "" : "s"} on top</Txt>
                {!current ? (
                  <Txt style={styles.timelineLost}>
                    Fell at {days[r.to + 1]?.title ?? "the next match day"}
                    {taker ? ` — overtaken by ${taker.name}` : ""}
                  </Txt>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

// ---- Chasers ---------------------------------------------------------------

/**
 * Everyone behind the leader, from No. 2 down: how far each is behind No. 1,
 * and whether that gap shrank (closing in) or grew at the last match day.
 */
function Chasers({ race, byId }: { race: Race; byId: Map<number, Player> }) {
  const last = race.frames.length - 1;
  const now = race.frames[last] ?? [];
  const prevFrame = race.frames[last - 1] ?? [];
  const before = new Map(prevFrame.map((s, i) => [s.playerId, { rank: i, value: s.value }]));
  const rest = now.slice(1, 15);
  if (!rest.length) return null;
  const top = now[0].value;
  const prevTop = prevFrame[0]?.value ?? null;
  const decimal = race.category.spread || race.category.id === "climber";
  // Ratings are decimals: round so float noise doesn't read as a gap.
  const tidy = (v: number) => (decimal ? Math.round(v * 100) / 100 : v);
  const show = (v: number) => (decimal ? v.toFixed(2) : String(v));

  return (
    <>
      <SectionHeader title="Closing in" />
      <Txt style={[text.dim, styles.chaserIntro]}>Everyone chasing the leader, how far they are behind No. 1 — and whether they cut that gap at the last match day.</Txt>
      <View style={styles.chasers}>
        {rest.map((s: Standing, i) => {
          const p = byId.get(s.playerId);
          if (!p) return null;
          const rank = i + 1;
          const was = before.get(s.playerId);
          const move = was === undefined ? null : was.rank - rank;
          const gap = tidy(top - s.value);
          // A counting stat starts from zero, so a newcomer was the whole top value behind.
          const wasValue = was?.value ?? (race.category.spread ? null : 0);
          const closed = prevTop === null || wasValue === null ? 0 : tidy(prevTop - wasValue - gap);
          return (
            <Pressable key={s.playerId} onPress={() => router.push(`/player/${p.id}`)} style={styles.chaserRow} accessibilityRole="button" accessibilityLabel={`${rank + 1}. ${p.name}, ${show(gap)} behind`}>
              <Txt style={styles.chaserRank}>{rank + 1}</Txt>
              <Movement move={move} />
              <Avatar player={p} size={36} />
              <Txt style={[text.semi, styles.flex]} numberOfLines={1}>
                {p.name}
              </Txt>
              <View style={styles.chaserGap}>
                <Txt style={styles.chaserGapText}>{gap === 0 ? "Level with No. 1" : `${show(gap)} behind`}</Txt>
                {closed > 0 ? <Txt style={styles.closed}>Closed {show(closed)}</Txt> : null}
                {closed < 0 ? <Txt style={styles.lost}>Lost {show(-closed)}</Txt> : null}
              </View>
              <Txt style={styles.chaserValue}>{race.category.format(s.value)}</Txt>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function Movement({ move }: { move: number | null }) {
  if (move === null) return <Txt style={styles.newTag}>NEW</Txt>;
  if (move === 0) return <Txt style={styles.stillTag}>–</Txt>;
  const up = move > 0;
  return (
    <View style={styles.movement}>
      <Ionicons name={up ? "caret-up" : "caret-down"} size={10} color={up ? colors.win : colors.loss} />
      <Txt style={[styles.movementText, { color: up ? colors.win : colors.loss }]}>{Math.abs(move)}</Txt>
    </View>
  );
}

// ---- Weekly wall -----------------------------------------------------------

interface WeeklyPick {
  day: number;
  event: { id: string; title: string; date: string };
  playerId: number;
  /** One-line summary of their match day. */
  line: string;
}

/**
 * A weekly award's wall — the count per player, then every week's pick.
 * The flop gets the same treatment in red: a roll of shame.
 */
function WeeklyWall({ picks, byId, race, flop = false }: { picks: WeeklyPick[]; byId: Map<number, Player>; race: Race; flop?: boolean }) {
  if (!picks.length) return null;
  const counts = new Map<number, { playerId: number; wins: number; last: WeeklyPick; streak: number }>();
  let run = 0;
  picks.forEach((w, i) => {
    const prev = picks[i - 1];
    // One pick per week (per match day for the flop), so neighbours are back to back.
    run = prev && prev.playerId === w.playerId ? run + 1 : 1;
    const c = counts.get(w.playerId) ?? { playerId: w.playerId, wins: 0, last: w, streak: 0 };
    c.wins++;
    c.last = w;
    c.streak = Math.max(c.streak, run);
    counts.set(w.playerId, c);
  });
  // Same order as the award's race, so a tie keeps its holder on top.
  const place = new Map((race.frames[race.frames.length - 1] ?? []).map((st, i) => [st.playerId, i]));
  const table = [...counts.values()].sort((a, b) => (place.get(a.playerId) ?? 0) - (place.get(b.playerId) ?? 0));
  const latest = [...picks].reverse();
  const accent = flop ? colors.loss : colors.justice;

  return (
    <>
      <SectionHeader title={flop ? "Roll of shame" : "Roll of honour"} />
      <Txt style={[text.dim, styles.chaserIntro]}>
        {flop
          ? "Every match day has one — most games lost, then the worst goal difference, then the fewest goals and assists."
          : "The top-rated player of every week, with both match days added up — and how many times each has won it."}
      </Txt>
      <View style={styles.honourGrid}>
        {table.slice(0, 6).map((c, i) => {
          const p = byId.get(c.playerId);
          if (!p) return null;
          return (
            <Pressable key={c.playerId} onPress={() => router.push(`/player/${p.id}`)} style={styles.honourCard} accessibilityRole="button" accessibilityLabel={`${p.name}, ${c.wins} ${flop ? "flops" : "wins"}`}>
              <View>
                <Avatar player={p} size={60} ring={i === 0 ? (flop ? colors.loss : MEDALS[0]) : undefined} />
                {i === 0 && !flop ? <MaterialCommunityIcons name="crown" size={20} color="#e9c46a" style={styles.honourCrown} /> : null}
              </View>
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {p.name}
                </Txt>
                <View style={styles.stars}>
                  {Array.from({ length: Math.min(c.wins, 10) }, (_, k) => (
                    <MaterialCommunityIcons key={k} name={flop ? "thumb-down" : "star"} size={12} color={accent} />
                  ))}
                </View>
                <Txt style={text.small} numberOfLines={1}>
                  {flop ? "Last flopped" : "Last won"} {c.last.event.title}
                  {c.streak > 1 ? ` · ${c.streak} in a row` : ""}
                </Txt>
              </View>
              <Txt style={styles.honourCount}>×{c.wins}</Txt>
            </Pressable>
          );
        })}
      </View>

      <Txt style={[text.eyebrow, styles.spaced]}>Week by week</Txt>
      <View style={styles.weekStrip}>
        {latest.map((w, i) => {
          const p = byId.get(w.playerId);
          if (!p) return null;
          return (
            <Pressable key={w.event.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.weekCard} accessibilityRole="button" accessibilityLabel={`${w.event.title}: ${p.name}`}>
              <Avatar player={p} size={54} rounded={10} />
              {i === 0 ? (
                <View style={styles.latestTag}>
                  <Txt style={styles.latestTagText}>Latest</Txt>
                </View>
              ) : null}
              <View style={styles.weekBody}>
                <Txt style={styles.weekTitle} numberOfLines={1}>
                  {w.event.title}
                </Txt>
                <Txt style={styles.weekName} numberOfLines={1}>
                  {p.name}
                </Txt>
                <Txt style={styles.weekLine} numberOfLines={2}>
                  {w.line}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

// ---- Screen ----------------------------------------------------------------

export default function AwardsScreen() {
  const { players, events, settings, loading } = useClub();
  const data = useMemo(() => buildAwards(players, events, settings.ratingPositions), [players, events, settings.ratingPositions]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const [active, setActive] = useState<CategoryId>("golden-boot");

  const race = data.races.find((r) => r.category.id === active) ?? data.races[0];
  const lastDay = data.days.length - 1;

  const changes = data.races.reduce((n, r) => n + Math.max(0, r.reigns.length - 1), 0);
  const longest = data.races
    .map((r) => {
      const reign = r.reigns[r.reigns.length - 1];
      return reign && reign.endedBy === null ? { race: r, reign, length: reign.to - reign.from + 1 } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.length - a.length)[0];

  if (loading && players.length === 0) {
    return (
      <Screen topInset>
        <PageTitle eyebrow="Noisers FC honours" title="The Awards Race" />
        <Skeleton style={styles.heroSkeleton} />
      </Screen>
    );
  }

  if (data.days.length === 0) {
    return (
      <Screen topInset>
        <PageTitle eyebrow="Noisers FC honours" title="The Awards Race" />
        <Empty icon="trophy-outline">The race starts at the first match day. Every award fills in the moment a match day ends.</Empty>
      </Screen>
    );
  }

  return (
    <Screen topInset>
      <Hero
        days={data.days.length}
        awards={data.races.length}
        changes={changes}
        longest={longest ? { name: byId.get(longest.reign.playerId)?.name ?? "", award: longest.race.category.award, length: longest.length } : null}
      />

      <Reveal index={1}>
        <Cabinet races={data.races} byId={byId} active={active} onPick={setActive} />
      </Reveal>

      <View style={styles.switcher}>
        <Chips
          value={active}
          onChange={setActive}
          options={categories.map((c) => ({ value: c.id, label: c.award }))}
        />
      </View>

      <Reveal index={2}>
        <View style={styles.raceHead}>
          <View style={styles.raceGlyph}>
            <MaterialCommunityIcons name={GLYPHS[active]} size={28} color={colors.justice} />
          </View>
          <Txt style={styles.raceTitle} accessibilityRole="header">
            {race.category.award}
          </Txt>
          <Txt style={[text.dim, styles.raceBlurb]}>{race.category.blurb}</Txt>
        </View>
        <Podium race={race} byId={byId} lastDay={lastDay} />
      </Reveal>

      <Reveal index={3}>
        <View style={styles.spaced}>
          <RaceReplay race={race} byId={byId} days={data.days} />
        </View>
      </Reveal>

      <Reveal index={4}>
        <View style={styles.spaced}>
          <Reigns race={race} byId={byId} days={data.days} />
        </View>
      </Reveal>

      <Reveal index={5}>
        <View style={styles.spaced}>
          <Chasers race={race} byId={byId} />
        </View>
      </Reveal>

      <Reveal index={6}>
        <View style={styles.spaced}>
          <WeeklyWall
            picks={data.winners.map((w) => ({
              ...w,
              event: { id: w.event.id, title: w.event.title, date: w.event.date },
              line: `${w.goals}G · ${w.assists}A${w.cleanSheets ? ` · ${w.cleanSheets}CS` : ""} · ${w.games} game${w.games === 1 ? "" : "s"}`,
            }))}
            byId={byId}
            race={data.races.find((r) => r.category.id === "potw")!}
          />
        </View>
      </Reveal>

      <Reveal index={7}>
        <View style={styles.spaced}>
          <WeeklyWall
            flop
            picks={data.flops.map((f) => ({
              ...f,
              event: { id: f.event.id, title: f.event.title, date: f.event.date },
              line: `Lost ${f.losses}/${f.games} · ${f.gd > 0 ? "+" : f.gd < 0 ? "−" : ""}${Math.abs(f.gd)} GD · ${f.involvements} G/A`,
            }))}
            byId={byId}
            race={data.races.find((r) => r.category.id === "flop")!}
          />
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  spaced: { marginTop: space.xl },
  heroSkeleton: { height: 280, borderRadius: radius.lg },

  hero: { padding: space.lg, borderRadius: radius.xl, overflow: "hidden", marginBottom: space.xl },
  heroTrophy: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.justice, alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: space.md },
  heroEyebrow: { textAlign: "center", color: colors.justice, letterSpacing: 2 },
  heroTitle: { fontFamily: fonts.displayHeavy, fontSize: 34, lineHeight: 36, color: colors.paper, textAlign: "center", marginTop: space.sm, letterSpacing: 1 },
  heroBody: { textAlign: "center", marginTop: space.sm, lineHeight: 20 },
  heroStats: { flexDirection: "row", gap: space.sm, marginTop: space.lg },
  heroStat: { flex: 1, alignItems: "center", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: radius.md, paddingVertical: space.md },
  heroStatValue: { fontFamily: fonts.displayHeavy, fontSize: 28, lineHeight: 30, color: colors.paper },
  heroStatLabel: { fontSize: 10, letterSpacing: 1, textTransform: "uppercase", color: colors.mist, marginTop: 2 },
  longest: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.md, backgroundColor: "rgba(216,181,106,0.12)", borderRadius: radius.md, padding: space.sm },
  longestText: { flex: 1, lineHeight: 17 },

  cabinet: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  cabinetCell: { flexBasis: "47%", flexGrow: 1 },
  awardCard: { padding: space.lg, minHeight: 190, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.06)" },
  awardCardOn: { borderColor: "rgba(216,181,106,0.7)" },
  awardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  awardGlyph: { width: 40, height: 40, borderRadius: 14, backgroundColor: "rgba(216,181,106,0.15)", alignItems: "center", justifyContent: "center" },
  awardHeld: { fontSize: 10, color: colors.mist },
  awardName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.paper, marginTop: space.md },
  awardStat: { fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.mist, marginTop: 2 },
  awardHolder: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.md },
  awardMeta: { fontSize: 11, color: colors.mist },
  awardValue: { fontFamily: fonts.displayHeavy, fontSize: 26, color: colors.justice },
  awardEmpty: { marginTop: space.md, fontSize: 12, lineHeight: 17, color: colors.mist },

  switcher: { marginTop: space.xl },

  raceHead: { alignItems: "center", marginBottom: space.lg },
  raceGlyph: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(216,181,106,0.15)", borderWidth: 1, borderColor: "rgba(216,181,106,0.4)", alignItems: "center", justifyContent: "center" },
  raceTitle: { fontFamily: fonts.displayHeavy, fontSize: 34, lineHeight: 36, color: colors.paper, marginTop: space.md, textAlign: "center" },
  raceBlurb: { textAlign: "center", marginTop: space.sm, lineHeight: 19 },

  podium: { flexDirection: "row", alignItems: "flex-end", gap: space.sm },
  podiumCol: { flex: 1, alignItems: "center" },
  podiumPlayer: { alignItems: "center", marginBottom: space.sm },
  podiumCrown: { marginBottom: -2 },
  podiumName: { fontSize: 12, color: colors.paper, marginTop: 6, maxWidth: 90, textAlign: "center" },
  podiumValue: { fontFamily: fonts.displayHeavy, fontSize: 20, lineHeight: 22, marginTop: 2 },
  podiumBlock: { width: "100%", borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, alignItems: "center", paddingTop: space.sm },
  podiumPlace: { fontFamily: fonts.displayHeavy, fontSize: 30, color: "rgba(10,14,26,0.7)" },
  podiumGap: { textAlign: "center", marginTop: space.md, fontSize: 13, color: colors.paperDim },
  emptyRace: { textAlign: "center", marginVertical: space.xl },

  replay: { padding: space.lg, borderRadius: radius.lg },
  replayHead: { flexDirection: "row", alignItems: "center", marginBottom: space.md },
  replayTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: colors.paper, marginTop: 2 },
  lanes: { gap: space.sm, minHeight: 40 },
  lanesEmpty: { textAlign: "center", color: colors.mist, paddingVertical: space.md },
  lane: { flexDirection: "row", alignItems: "center", gap: space.sm, height: 44 },
  laneRank: { width: 16, textAlign: "right", fontFamily: fonts.display, fontSize: 17, color: colors.mist },
  laneBody: { flex: 1, height: 36, justifyContent: "center", borderRadius: 8, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.04)" },
  laneBar: { position: "absolute", left: 0, top: 0, bottom: 0, opacity: 0.35 },
  laneName: { fontSize: 13, fontFamily: fonts.bodySemi, color: colors.paper, marginLeft: space.sm },
  laneNew: { position: "absolute", top: 2, right: 8, fontSize: 9, fontFamily: fonts.bodyBold, color: colors.ink, backgroundColor: colors.justice, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1, overflow: "hidden" },
  laneValue: { width: 54, textAlign: "right", fontFamily: fonts.display, fontSize: 19, color: colors.paper },
  scrub: { marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.08)" },
  scrubTrack: { flexDirection: "row", gap: 3 },
  scrubTick: { flex: 1, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)" },
  scrubTickOn: { backgroundColor: colors.justice },
  scrubLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  scrubLabel: { fontSize: 10, color: colors.mist },

  reignStrip: { flexDirection: "row", height: 48, borderRadius: radius.md, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.04)" },
  reignSeg: { alignItems: "center", justifyContent: "center", borderRightWidth: 1, borderRightColor: "rgba(7,10,20,0.6)" },
  reignLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  reignList: { marginTop: space.sm, gap: space.sm },
  reignRow: { flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: "rgba(255,255,255,0.04)", borderRadius: radius.md, padding: space.md },
  reignDays: { alignItems: "flex-end" },
  reignDayValue: { fontFamily: fonts.display, fontSize: 22, color: colors.paper },
  reignDayLabel: { fontSize: 10, color: colors.mist },
  timeline: { marginTop: space.sm, gap: space.lg, borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.1)", paddingLeft: space.lg },
  timelineRow: { flexDirection: "row", gap: space.md },
  timelineDot: { position: "absolute", left: -space.lg - 5, top: 4, width: 9, height: 9, borderRadius: 5 },
  timelineLost: { fontSize: 12, color: colors.loss, marginTop: 3, lineHeight: 16 },
  holderPill: { marginLeft: 6, fontSize: 10, fontFamily: fonts.bodyBold, color: colors.win, backgroundColor: "rgba(47,158,138,0.2)", borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1, overflow: "hidden" },

  chaserIntro: { marginTop: -4, marginBottom: space.md, lineHeight: 19 },
  chasers: { borderRadius: radius.lg, overflow: "hidden" },
  chaserRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md, backgroundColor: "rgba(255,255,255,0.03)" },
  chaserRank: { width: 18, textAlign: "right", fontFamily: fonts.display, fontSize: 17, color: colors.mist },
  movement: { width: 22, alignItems: "center" },
  movementText: { fontSize: 10, fontFamily: fonts.bodyBold },
  newTag: { width: 22, textAlign: "center", fontSize: 9, fontFamily: fonts.bodyBold, color: colors.justice },
  stillTag: { width: 22, textAlign: "center", fontSize: 11, color: colors.mist },
  chaserGap: { alignItems: "flex-end" },
  chaserGapText: { fontSize: 11, color: colors.mist },
  closed: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.win },
  lost: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.loss },
  chaserValue: { width: 46, textAlign: "right", fontFamily: fonts.display, fontSize: 19, color: colors.paper },

  honourGrid: { gap: space.md },
  honourCard: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: "rgba(255,255,255,0.04)", borderWidth: 1, borderColor: "rgba(255,255,255,0.06)" },
  honourCrown: { position: "absolute", top: -8, left: "50%", marginLeft: -10 },
  stars: { flexDirection: "row", gap: 1, marginVertical: 3 },
  honourCount: { fontFamily: fonts.displayHeavy, fontSize: 30, color: colors.paper },

  weekStrip: { marginTop: space.sm, gap: space.sm },
  weekCard: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: "rgba(255,255,255,0.04)" },
  weekBody: { flex: 1, minWidth: 0 },
  weekTitle: { fontSize: 10, letterSpacing: 1, textTransform: "uppercase", color: colors.justice },
  weekName: { fontFamily: fonts.display, fontSize: 19, lineHeight: 21, color: colors.paper, marginTop: 2 },
  weekLine: { fontSize: 11, color: colors.paperDim, marginTop: 2, lineHeight: 15 },
  latestTag: { position: "absolute", top: -6, left: -4, backgroundColor: colors.justice, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  latestTagText: { fontSize: 9, fontFamily: fonts.bodyBold, color: colors.ink, letterSpacing: 0.5, textTransform: "uppercase" },
});
