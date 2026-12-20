// The native Noisers League: the clubs, the fixtures, the table, the
// leaders and the drawn squads — all worked out from the same public API the
// web league uses, so the two always agree.
//
// The Predictor and the Fantasy Noisers League stay on the web: they need
// their own sign-in and are separate apps.

import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/auth";
import { openLeaguePage } from "../lib/leagueLinks";
import { clubs, clubById } from "../lib/league/clubs";
import { GAMES, defaultNight, resultsByNo, standings, topScorers } from "../lib/league/data";
import { ClubBadge, Shirt } from "../lib/league/ClubBadge";
import { CLUB_ORDER, fmt, runDraw, type DrawResult, type Entrant } from "../lib/league/draw";
import { fmtChange } from "../lib/league/rating";
import { leagueStats, type LeagueStats } from "../lib/league/stats";
import { SEASON, clockTime, nightDate } from "../lib/league/schedule";
import { useLeague } from "../lib/league/useLeague";
import type { ClubId, LeagueData, LeagueGoal } from "../lib/league/types";
import {
  Bar,
  Chips,
  Empty,
  ErrorBanner,
  Figures,
  Group,
  Loading,
  PageTitle,
  Pill,
  Row,
  Screen,
  SectionHeader,
  Txt,
  text,
} from "../components/ui";
import { Glass, Reveal } from "../components/depth";
import { colors, fonts, space } from "../theme";

/* ------------------------------------------------------------------ helpers */

type LeaderKind = "goals" | "rating" | "assists" | "saves" | "cleanSheets" | "cards";

const LEADER_TABS: { value: LeaderKind; label: string }[] = [
  { value: "goals", label: "Goals" },
  { value: "rating", label: "Rating" },
  { value: "assists", label: "Assists" },
  { value: "saves", label: "Saves" },
  { value: "cleanSheets", label: "Clean sheets" },
  { value: "cards", label: "Cards" },
];

const LEADER_EMPTY: Record<LeaderKind, string> = {
  goals: "No goals yet.",
  assists: "No assists yet.",
  saves: "No saves yet.",
  cleanSheets: "No clean sheets yet. Keepers and defenders get one when their club doesn't concede.",
  cards: "No cards yet.",
  rating: "No ratings yet. Everyone starts the league on 6.00 and moves once their first game finishes.",
};

function useDraw(seed: string | null | undefined, entrants: Entrant[] | null) {
  const [result, setResult] = useState<{ key: string; draw: DrawResult } | null>(null);
  const key = seed && entrants ? `${seed}|${entrants.map((e) => e.id).join(",")}` : "";
  useEffect(() => {
    if (!key || !seed || !entrants) return;
    let alive = true;
    void runDraw(seed, entrants).then((draw) => {
      if (alive) setResult({ key, draw });
    });
    return () => {
      alive = false;
    };
  }, [key, seed, entrants]);
  return result?.key === key ? result.draw : null;
}

/* ------------------------------------------------------------------- clubs */

function ClubsSection({ stats }: { stats: LeagueStats | null }) {
  const ratings = stats?.lines;
  const ratingOf = (p: Entrant) => ratings?.find((l) => l.player.id === p.id)?.rating.rating ?? p.rating;

  return (
    <>
      <SectionHeader title="The clubs" />
      <Txt style={[text.dim, styles.lede]}>Six kits, six names. Squads are filled by the draw.</Txt>
      {clubs.map((club, i) => {
        const squad = stats ? stats.lines.filter((l) => l.club === club.id).map((l) => l.player) : [];
        const avg = squad.length ? fmt(squad.reduce((s, p) => s + ratingOf(p), 0) / squad.length) : null;
        return (
          <Reveal key={club.id} index={i}>
            <Glass style={styles.clubCard}>
              <LinearGradient
                colors={[`${club.colours.primary}66`, "transparent"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.clubHead}>
                <Shirt id={club.id} size={56} />
                <View style={styles.flex}>
                  <Txt style={styles.clubName}>{club.name}</Txt>
                  <Txt style={[text.small, styles.clubMeta]}>
                    {club.short} · {club.kit} · {club.idea}
                  </Txt>
                  <Txt style={[text.small, styles.motto]}>{club.motto}</Txt>
                </View>
              </View>
              {avg ? (
                <Txt style={[text.small, styles.clubSquad]}>
                  Squad of {squad.length}, average league rating {avg}
                </Txt>
              ) : (
                <Txt style={[text.small, styles.clubSquad]}>Squad decided at the draw.</Txt>
              )}
              <Txt style={[text.small, styles.prose]}>{club.meaning}</Txt>
              <Txt style={[text.small, styles.prose]}>{club.fits}</Txt>
            </Glass>
          </Reveal>
        );
      })}
    </>
  );
}

/* ---------------------------------------------------------------- fixtures */

function FixturesSection({ data }: { data: LeagueData }) {
  const [night, setNight] = useState<number | null>(null);
  const shown = night ?? defaultNight(data);
  const results = resultsByNo(data.results);
  const names = useMemo(() => new Map(data.entrants.map((e) => [e.id, e.name])), [data.entrants]);

  return (
    <>
      <SectionHeader title="Fixtures" />
      <Txt style={[text.dim, styles.lede]}>Nine games a Sunday, 15 minutes each, kicking off every 20 minutes from 9 PM.</Txt>
      <Chips
        options={SEASON.map((n) => ({ value: String(n.number), label: `Sunday ${n.number}`, tone: data.liveNight === n.number ? colors.loss : undefined }))}
        value={String(shown)}
        onChange={(v) => setNight(Number(v))}
      />
      {SEASON.map((n) =>
        n.number === shown ? (
          <Group key={n.number} title={`Sunday ${n.number}`} aside={nightDate(n.number)}>
            {GAMES.filter((g) => g.night === shown).map((g) => {
              const r = results.get(g.no);
              const goals = data.goals.filter((x) => x.matchNo === g.no);
              const scorers = (side: "home" | "away") =>
                goals
                  .filter((x) => x.side === side)
                  .map((x) => `${x.playerId ? (names.get(x.playerId) ?? "Unknown") : "Unknown"}${x.ownGoal ? " (og)" : ""}`)
                  .join(", ");
              const live = r?.status === "live";
              return (
                <View key={g.no} style={[styles.fixture, live ? styles.fixtureLive : null]}>
                  <View style={styles.fixtureHead}>
                    <Txt style={[text.small, styles.fixtureTime]}>{clockTime(g.start)}</Txt>
                    {live ? <Pill label="Live" tone={colors.loss} solid /> : null}
                    {r?.status === "final" ? <Txt style={[text.small, styles.ft]}>FT</Txt> : null}
                  </View>
                  <View style={styles.fixtureSides}>
                    <View style={styles.fixtureSide}>
                      <ClubBadge id={g.home} size={26} />
                      <Txt style={[text.small, styles.fixtureName]} numberOfLines={1}>
                        {clubById.get(g.home)?.name}
                      </Txt>
                    </View>
                    <Txt style={styles.score}>
                      {r && r.status !== "scheduled" ? `${r.homeScore} – ${r.awayScore}` : "vs"}
                    </Txt>
                    <View style={[styles.fixtureSide, styles.fixtureSideAway]}>
                      <Txt style={[text.small, styles.fixtureName, styles.fixtureNameRight]} numberOfLines={1}>
                        {clubById.get(g.away)?.name}
                      </Txt>
                      <ClubBadge id={g.away} size={26} />
                    </View>
                  </View>
                  {goals.length > 0 ? (
                    <View style={styles.scorers}>
                      <Txt style={[text.small, styles.scorerLine]} numberOfLines={1}>
                        {scorers("home")}
                      </Txt>
                      <Txt style={[text.small, styles.scorerLine, styles.scorerLineRight]} numberOfLines={1}>
                        {scorers("away")}
                      </Txt>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Group>
        ) : null,
      )}
    </>
  );
}

/* ------------------------------------------------------------------ table */

function TableSection({ data }: { data: LeagueData }) {
  const rows = standings(data.results);
  const leader = rows[0];
  return (
    <>
      <SectionHeader title="League table" />
      <Glass style={styles.table}>
        <View style={[styles.tableRow, styles.tableHead]}>
          <Txt style={[text.eyebrow, styles.colPos]}>#</Txt>
          <Txt style={[text.eyebrow, styles.colClub]}>Club</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>P</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>W</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>D</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>L</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>GF</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>GA</Txt>
          <Txt style={[text.eyebrow, styles.colNum]}>GD</Txt>
          <Txt style={[text.eyebrow, styles.colNum, styles.colPts]}>Pts</Txt>
        </View>
        {rows.map((r, i) => {
          const gd = r.gf - r.ga;
          const top = i === 0 && leader.pts > 0;
          return (
            <View key={r.club} style={[styles.tableRow, top ? styles.tableTop : null]}>
              <Txt style={[styles.cell, styles.colPos, top ? styles.cellGold : null]}>{i + 1}</Txt>
              <View style={styles.colClub}>
                <ClubBadge id={r.club} size={20} showText={false} />
                <Txt style={[styles.cell, styles.clubNameCell]} numberOfLines={1}>
                  {clubById.get(r.club)?.name}
                </Txt>
              </View>
              <Txt style={[styles.cell, styles.colNum]}>{r.p}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{r.w}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{r.d}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{r.l}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{r.gf}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{r.ga}</Txt>
              <Txt style={[styles.cell, styles.colNum]}>{gd > 0 ? `+${gd}` : gd}</Txt>
              <Txt style={[styles.cell, styles.colNum, styles.colPts, top ? styles.cellGold : null]}>{r.pts}</Txt>
            </View>
          );
        })}
      </Glass>
      <Txt style={[text.small, styles.note]}>Win 3, draw 1. Games count once they finish.</Txt>
    </>
  );
}

/* ---------------------------------------------------------------- leaders */

function LeadersSection({ data, stats }: { data: LeagueData; stats: LeagueStats | null }) {
  const [kind, setKind] = useState<LeaderKind>("goals");
  const names = useMemo(() => new Map(data.entrants.map((e) => [e.id, e.name])), [data.entrants]);

  const leaders = useMemo(() => {
    if (kind === "rating") {
      return (stats?.lines ?? [])
        .filter((l) => l.rating.nights.length > 0)
        .sort((a, b) => b.rating.rating - a.rating.rating || a.player.name.localeCompare(b.player.name))
        .slice(0, 5)
        .map((l) => ({ id: l.player.id, value: fmt(l.rating.rating), note: fmtChange(l.rating.change) || undefined }));
    }
    if (kind === "cards") {
      const tally = new Map<number, { y: number; r: number }>();
      for (const r of data.results) {
        for (const c of r.events?.cards ?? []) {
          const t = tally.get(c.playerId) ?? { y: 0, r: 0 };
          if (c.type === "red") t.r++;
          else t.y++;
          tally.set(c.playerId, t);
        }
      }
      return [...tally.entries()]
        .map(([id, t]) => ({ id, value: t.y + t.r, note: [t.y && `${t.y} yellow`, t.r && `${t.r} red`].filter(Boolean).join(", "), weight: t.r * 3 + t.y }))
        .sort((a, b) => b.weight - a.weight || b.value - a.value)
        .slice(0, 5);
    }
    if (!stats) {
      return kind === "goals"
        ? topScorers(data.goals).map(([id, value]) => ({ id, value, note: undefined }))
        : [];
    }
    return stats.lines
      .map((l) => ({ id: l.player.id, value: l[kind as Exclude<LeaderKind, "cards" | "rating">], tiebreak: l.goals + l.assists }))
      .filter((l) => l.value > 0)
      .sort((a, b) => b.value - a.value || b.tiebreak - a.tiebreak || (names.get(a.id) ?? "").localeCompare(names.get(b.id) ?? ""))
      .slice(0, 5)
      .map((l) => ({ id: l.id, value: l.value, note: undefined }));
  }, [kind, data, stats, names]);

  const max = Math.max(...leaders.map((l) => Number(l.value) || 0), 1);

  return (
    <>
      <SectionHeader title="Leaders" />
      <Chips options={LEADER_TABS} value={kind} onChange={setKind} />
      {leaders.length === 0 ? (
        <Empty icon="podium-outline">{LEADER_EMPTY[kind]}</Empty>
      ) : (
        <Glass style={styles.leaders}>
          {leaders.map((l, i) => (
            <View key={l.id} style={[styles.leaderRow, i > 0 ? styles.leaderDivider : null]}>
              <Txt style={styles.leaderRank}>{i + 1}</Txt>
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {names.get(l.id) ?? "Unknown"}
                </Txt>
                {l.note ? (
                  <Txt style={[text.small, styles.leaderNote]}>{l.note}</Txt>
                ) : (
                  <View style={styles.leaderBar}>
                    <Bar value={Number(l.value) || 0} max={max} tone={colors.gold} />
                  </View>
                )}
              </View>
              <Txt style={styles.leaderValue}>{l.value}</Txt>
            </View>
          ))}
        </Glass>
      )}
    </>
  );
}

/* ----------------------------------------------------------------- squads */

function SquadsSection({ draw, stats }: { draw: DrawResult | null; stats: LeagueStats | null }) {
  const [club, setClub] = useState<ClubId | "all">("all");
  if (!draw) {
    return (
      <>
        <SectionHeader title="Squads" />
        <Empty icon="people-outline">The squads are decided at the draw. They appear here once the draw has played.</Empty>
      </>
    );
  }
  const clubsToShow = club === "all" ? CLUB_ORDER : [club];
  return (
    <>
      <SectionHeader title="Squads" />
      <Chips
        options={[{ value: "all", label: "All" }, ...clubs.map((c) => ({ value: c.id, label: c.short, tone: c.colours.glow }))]}
        value={club}
        onChange={setClub}
      />
      {clubsToShow.map((id) => {
        const clubInfo = clubById.get(id)!;
        const squad = [...(draw.squads[id] ?? [])].sort((a, b) => {
          const la = stats?.lines.find((l) => l.player.id === a.id);
          const lb = stats?.lines.find((l) => l.player.id === b.id);
          return (lb?.rating.rating ?? lb?.player.rating ?? 0) - (la?.rating.rating ?? la?.player.rating ?? 0);
        });
        return (
          <Glass key={id} style={styles.squad}>
            <View style={styles.squadHead}>
              <ClubBadge id={id} size={28} />
              <Txt style={styles.squadName}>{clubInfo.name}</Txt>
              <Txt style={[text.small, styles.squadCount]}>{squad.length} players</Txt>
            </View>
            {squad.map((p) => {
              const line = stats?.lines.find((l) => l.player.id === p.id);
              const rating = line?.rating.rating ?? p.rating;
              return (
                <View key={p.id} style={styles.squadRow}>
                  <Txt style={styles.squadPos}>{p.position}</Txt>
                  <Txt style={[text.body, styles.flex]} numberOfLines={1}>
                    {p.name}
                  </Txt>
                  <Txt style={styles.squadStat}>{line?.goals ?? 0} G</Txt>
                  <Txt style={styles.squadStat}>{line?.assists ?? 0} A</Txt>
                  <Txt style={styles.squadRating}>{fmt(rating)}</Txt>
                </View>
              );
            })}
          </Glass>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------- web extras */

function WebExtras({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <SectionHeader title="More from the league" />
      <Group title="Opens in your browser">
        <Row onPress={() => void openLeaguePage("play")}>
          <Ionicons name="football-outline" size={20} color={colors.gold} />
          <View style={styles.flex}>
            <Txt style={text.semi}>Predictor & leaderboard</Txt>
            <Txt style={text.small}>Make your picks and climb the table.</Txt>
          </View>
        </Row>
        <Row onPress={() => void openLeaguePage("fantasy")}>
          <Ionicons name="sparkles-outline" size={20} color={colors.travel} />
          <View style={styles.flex}>
            <Txt style={text.semi}>Fantasy Noisers League</Txt>
            <Txt style={text.small}>Build a side and compete on prices.</Txt>
          </View>
        </Row>
      </Group>
      {!signedIn ? (
        <Txt style={[text.small, styles.note]}>
          Sign in with the player name and four digit PIN you use for League predictions.
        </Txt>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ screen */

export default function LeagueScreen() {
  const { hasAccess } = useAuth();
  const { data, error, reload } = useLeague();

  const entrants = data?.entrants ?? null;
  const draw = useDraw(data?.draw?.revealed ? data.draw.seed : null, entrants);
  const stats = useMemo(() => (draw && data ? leagueStats(draw, data) : null), [draw, data]);

  const goals: LeagueGoal[] = data?.goals ?? [];

  return (
    <Screen onRefresh={reload}>
      <PageTitle eyebrow="Noisers FC" title="The League" sub="Season one. Six clubs, five Sundays, 45 games." />

      <ErrorBanner message={error} onRetry={() => void reload()} />

      {!data ? (
        <Loading label="Loading the league…" />
      ) : (
        <>
          <View style={styles.figures}>
            <Figures
              items={[
                { label: "Clubs", value: String(clubs.length) },
                { label: "Players", value: String(entrants?.length ?? 0) },
                { label: "Games", value: String(GAMES.length) },
                { label: "Scored", value: String(goals.filter((g) => !g.ownGoal).length) },
              ]}
            />
          </View>

          <ClubsSection stats={stats} />
          <FixturesSection data={data} />
          <TableSection data={data} />
          <LeadersSection data={data} stats={stats} />
          <SquadsSection draw={draw} stats={stats} />
          <WebExtras signedIn={hasAccess} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  figures: { marginBottom: space.xl },
  lede: { marginTop: -4, marginBottom: space.lg, lineHeight: 20 },
  note: { marginTop: space.md, marginBottom: space.lg, color: colors.mist, lineHeight: 18 },

  clubCard: { padding: space.lg, marginBottom: space.md },
  clubHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  clubName: { fontFamily: fonts.display, fontSize: 26, color: colors.paper },
  clubMeta: { marginTop: 2 },
  motto: { marginTop: 4, color: colors.paperDim, fontStyle: "italic" },
  clubSquad: { marginTop: space.md, color: colors.gold },
  prose: { marginTop: space.sm, lineHeight: 18, color: colors.mist },

  fixture: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: 6 },
  fixtureLive: { backgroundColor: "rgba(194,59,107,0.10)" },
  fixtureHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  fixtureTime: { color: colors.mist, fontVariant: ["tabular-nums"] },
  ft: { color: colors.mist, letterSpacing: 1 },
  fixtureSides: { flexDirection: "row", alignItems: "center", gap: space.sm },
  fixtureSide: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  fixtureSideAway: { justifyContent: "flex-end" },
  fixtureName: { flexShrink: 1 },
  fixtureNameRight: { textAlign: "right" },
  score: { fontFamily: fonts.displayHeavy, fontSize: 20, color: colors.paper, minWidth: 54, textAlign: "center" },
  scorers: { flexDirection: "row", gap: space.sm },
  scorerLine: { flex: 1, color: colors.mist },
  scorerLineRight: { textAlign: "right" },

  table: { paddingVertical: space.sm, marginBottom: space.md },
  tableRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.md, paddingVertical: 7 },
  tableHead: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(255,255,255,0.08)", paddingBottom: space.sm },
  tableTop: { backgroundColor: "rgba(212,169,58,0.10)" },
  colPos: { width: 20 },
  colClub: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 },
  colNum: { width: 24, textAlign: "center" },
  colPts: { width: 30 },
  cell: { fontFamily: fonts.display, fontSize: 16, color: colors.paper, textAlign: "center", fontVariant: ["tabular-nums"] },
  clubNameCell: { flex: 1, textAlign: "left", fontSize: 15 },
  cellGold: { color: colors.gold },

  leaders: { paddingVertical: space.sm },
  leaderRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  leaderDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.06)" },
  leaderRank: { width: 18, fontFamily: fonts.display, fontSize: 18, color: colors.mist },
  leaderNote: { marginTop: 2, color: colors.gold },
  leaderBar: { marginTop: 6 },
  leaderValue: { fontFamily: fonts.displayHeavy, fontSize: 22, color: colors.paper, fontVariant: ["tabular-nums"] },

  squad: { paddingVertical: space.sm, marginBottom: space.md },
  squadHead: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  squadName: { fontFamily: fonts.display, fontSize: 22, color: colors.paper, flex: 1 },
  squadCount: { color: colors.mist },
  squadRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, paddingVertical: 6 },
  squadPos: { width: 30, fontFamily: fonts.display, fontSize: 13, color: colors.mist, letterSpacing: 1 },
  squadStat: { fontFamily: fonts.display, fontSize: 15, color: colors.paperDim, width: 30, textAlign: "right" },
  squadRating: { fontFamily: fonts.displayHeavy, fontSize: 18, color: colors.gold, width: 38, textAlign: "right", fontVariant: ["tabular-nums"] },
});
