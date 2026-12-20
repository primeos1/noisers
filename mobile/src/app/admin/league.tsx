import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch, errorMessage } from "../../lib/api";
import { useClub } from "../../lib/club";
import { openLeaguePage } from "../../lib/leagueLinks";
import type { Player } from "../../lib/types";
import { Button, Empty, ErrorBanner, Group, PageTitle, Row, Screen, Segmented, Txt, text } from "../../components/ui";
import { colors, fonts, glass, radius, space } from "../../theme";

type Tab = "players" | "draw" | "matchday" | "play";
type LeagueData = {
  entrantIds: number[]; keeperIds: number[];
  entrants: { id: number; name: string; position: string; rating: number }[];
  draw: { hash: string; startsAt: string; revealed: boolean; seed: string | null } | null;
  liveNight: number | null;
  results: { matchNo: number; status: "scheduled" | "live" | "final"; homeScore: number; awayScore: number }[];
  goals: { id: number; matchNo: number; side: "home" | "away"; playerId: number | null; ownGoal: boolean }[];
};
type LeaguePlayers = { id: number; name: string; joined: boolean }[];
const tabOptions = [
  { value: "players", label: "Players" }, { value: "draw", label: "Draw" },
  { value: "matchday", label: "Match day" }, { value: "play", label: "Play" },
] as const;

export default function AdminLeagueScreen() {
  const { players } = useClub();
  const [tab, setTab] = useState<Tab>("players");
  const [data, setData] = useState<LeagueData | null>(null);
  const [playPlayers, setPlayPlayers] = useState<LeaguePlayers>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [keepers, setKeepers] = useState<Set<number>>(new Set());
  const [night, setNight] = useState(1);
  const [query, setQuery] = useState("");
  const [startsAt, setStartsAt] = useState(() => new Date(Date.now() + 3_600_000).toISOString().slice(0, 16));
  const [goalPicker, setGoalPicker] = useState<{ matchNo: number; side: "home" | "away" } | null>(null);

  const load = useCallback(async () => {
    try {
      const [league, game] = await Promise.all([
        apiFetch<{ data: LeagueData }>("/league"),
        apiFetch<{ data: { players: LeaguePlayers } }>("/league/game"),
      ]);
      setData(league.data);
      setPicked(new Set(league.data.entrantIds));
      setKeepers(new Set(league.data.keeperIds));
      setNight(league.data.liveNight ?? 1);
      setPlayPlayers(game.data.players);
      setError("");
    } catch (e) { setError(errorMessage(e, "The League couldn't load.")); }
  }, []);

  useEffect(() => { const initial = setTimeout(() => void load(), 0); return () => clearTimeout(initial); }, [load]);

  async function act(path: string, method: string, body?: unknown) {
    setBusy(true); setError("");
    try {
      const result = await apiFetch<{ data: LeagueData }>(path, { method, body });
      if (result?.data) {
        setData(result.data);
        setPicked(new Set(result.data.entrantIds));
        setKeepers(new Set(result.data.keeperIds));
      }
      return true;
    } catch (e) { setError(errorMessage(e, "That change couldn't be saved.")); return false; }
    finally { setBusy(false); }
  }

  async function resetPin(p: { id: number; name: string }) {
    Alert.alert("Reset player PIN?", `${p.name} will choose a new four digit PIN next time they sign in. Their predictions stay.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Reset PIN", style: "destructive", onPress: () => {
        void apiFetch(`/league/game/pins/${p.id}`, { method: "DELETE" }).then(() => {
          setPlayPlayers((list) => list.map((item) => item.id === p.id ? { ...item, joined: false } : item));
        }).catch((e) => setError(errorMessage(e, "Couldn't reset the PIN.")));
      } },
    ]);
  }

  const active = data?.entrants ?? [];
  const roster = useMemo(() => [...players].sort((a, b) => a.name.localeCompare(b.name)), [players]);
  const shown = roster.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const results = new Map((data?.results ?? []).map((r) => [r.matchNo, r]));

  function toggleId(setter: (fn: (previous: Set<number>) => Set<number>) => void, id: number) {
    setter((previous) => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function addGoal(matchNo: number, side: "home" | "away") {
    setGoalPicker({ matchNo, side });
  }

  return (
    <Screen onRefresh={load} topInset>
      <PageTitle eyebrow="Committee" title="The League" right={<Pressable onPress={() => void openLeaguePage()} accessibilityRole="button" style={styles.open}><Ionicons name="open-outline" size={18} color={colors.paper} /></Pressable>} />
      <Segmented<Tab> options={[...tabOptions]} value={tab} onChange={setTab} />
      <ErrorBanner message={error} onRetry={load} />
      {!data ? <Empty>Loading League…</Empty> : null}

      {data && tab === "players" ? <>
        <View style={styles.summary}>
          <Summary label="In the league" value={String(picked.size)} />
          <Summary label="Keepers" value={String(roster.filter((p) => picked.has(p.id) && (p.position === "GK" || keepers.has(p.id))).length)} />
          <Summary label="Teams" value="6" />
        </View>
        {data.draw ? <Txt style={[text.small, styles.note]}>Entrants are locked while this draw is sealed. Cancel an unrevealed draw to change the list.</Txt> : <View style={styles.actions}>
          <Button label="Select all" variant="secondary" onPress={() => setPicked(new Set(roster.map((p) => p.id)))} />
          <Button label="Clear" variant="secondary" onPress={() => setPicked(new Set())} />
        </View>}
        {!data.draw ? <TextInput value={query} onChangeText={setQuery} placeholder="Search the squad" placeholderTextColor={colors.mist} style={styles.input} /> : null}
        <Group title="League entrants" aside={`${picked.size} selected`}>
          {shown.map((p) => <EntrantRow key={p.id} player={p} picked={picked.has(p.id)} keeper={p.position === "GK" || keepers.has(p.id)} locked={!!data.draw} onToggle={() => toggleId(setPicked, p.id)} onKeeper={() => toggleId(setKeepers, p.id)} />)}
        </Group>
        {!data.draw ? <Button label="Save entrants" busy={busy} onPress={() => void act("/league/entrants", "PUT", { player_ids: [...picked], keeper_ids: [...keepers] })} /> : null}
      </> : null}

      {data && tab === "draw" ? <>
        {data.draw ? <>
          <Group title="Sealed draw">
            <Row><Txt style={[text.dim, styles.flex]}>Status</Txt><Txt style={text.semi}>{data.draw.revealed ? "Teams locked" : "Sealed"}</Txt></Row>
            <Row><Txt style={[text.dim, styles.flex]}>Starts</Txt><Txt style={text.semi}>{new Date(data.draw.startsAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Txt></Row>
            <Row><Txt style={[text.dim, styles.flex]}>Players</Txt><Txt style={text.semi}>{data.entrants.length}</Txt></Row>
            <Row chevron={false}><Txt style={styles.hash}>{data.draw.hash}</Txt></Row>
            {data.draw.seed ? <Row chevron={false}><Txt style={styles.hash}>Seed · {data.draw.seed}</Txt></Row> : null}
          </Group>
          <View style={styles.actions}>
            <Button label="Watch the draw" variant="secondary" icon="play" onPress={() => void openLeaguePage("#draw")} />
            {!data.draw.revealed ? <Button label="Cancel draw" variant="danger" busy={busy} onPress={() => Alert.alert("Cancel the draw?", "You can then change the entrants and seal a new draw.", [{ text: "Keep it", style: "cancel" }, { text: "Cancel draw", style: "destructive", onPress: () => void act("/league/draw", "DELETE") }])} /> : null}
          </View>
        </> : <>
          <Group title="Seal the draw">
            <Txt style={[text.dim, styles.note]}>This freezes the selected entrants and creates the public draw fingerprint. At least six players must be selected.</Txt>
            <Txt style={text.small}>Draw starts (ISO date and time)</Txt>
            <TextInput value={startsAt} onChangeText={setStartsAt} placeholder="YYYY-MM-DDTHH:mm" placeholderTextColor={colors.mist} style={styles.input} />
            <Button label="Seal the draw" busy={busy} disabled={picked.size < 6 || !startsAt} onPress={() => void act("/league/draw", "POST", { starts_at: new Date(startsAt).toISOString(), speed: 1 })} />
          </Group>
        </>}
      </> : null}

      {data && tab === "matchday" ? <>
        <View style={styles.nights}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => setNight(n)} style={[styles.night, night === n ? styles.nightActive : null]}><Txt style={night === n ? styles.nightTextActive : styles.nightText}>Sunday {n}</Txt></Pressable>)}</View>
        <Group title={`Sunday ${night}`} aside={data.liveNight === night ? "Live" : data.liveNight ? `Sunday ${data.liveNight} live` : "Not live"}>
          {data.liveNight === night ? <Button label="End match day" variant="secondary" busy={busy} onPress={() => void act("/league/matchday", "PUT", { night: null })} /> : <Button label={data.liveNight ? `Start Sunday ${night}` : "Start match day"} busy={busy} onPress={() => void act("/league/matchday", "PUT", { night })} />}
        </Group>
        <Txt style={[text.small, styles.note]}>Match numbers follow the public fixture list. Record goals as they happen; finishing a game locks it and adds the result to the table.</Txt>
        {Array.from({ length: 9 }, (_, i) => night * 9 - 8 + i).map((no) => {
          const result = results.get(no);
          const goals = data.goals.filter((g) => g.matchNo === no);
          const status = result?.status ?? "scheduled";
          return <Group key={no} title={`Game ${no}`} aside={status === "live" ? "Live" : status === "final" ? "Full time" : "Scheduled"}>
            <View style={styles.scoreRow}>
              <Button label="Home goal" variant="secondary" disabled={status === "final" || active.length === 0} onPress={() => addGoal(no, "home")} />
              <Txt style={styles.score}>{result?.homeScore ?? 0} – {result?.awayScore ?? 0}</Txt>
              <Button label="Away goal" variant="secondary" disabled={status === "final" || active.length === 0} onPress={() => addGoal(no, "away")} />
            </View>
            {goals.map((g) => <Row key={g.id} onPress={() => Alert.alert("Remove goal?", "This will update the score.", [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => void act(`/league/goals/${g.id}`, "DELETE") }])}><Txt style={[text.dim, styles.flex]}>{g.side === "home" ? "Home" : "Away"} · {active.find((p) => p.id === g.playerId)?.name ?? "Goal"}</Txt><Ionicons name="close-circle-outline" size={19} color={colors.loss} /></Row>)}
            {goalPicker?.matchNo === no ? <Group title={`Choose ${goalPicker.side} scorer`}>
              {active.map((p) => <Row key={p.id} onPress={() => { const selection = goalPicker; setGoalPicker(null); void act(`/league/matches/${no}/goals`, "POST", { side: selection.side, player_id: p.id }); }}><Txt style={[text.body, styles.flex]}>{p.name}</Txt><Txt style={text.small}>Select</Txt></Row>)}
              <Row onPress={() => setGoalPicker(null)}><Txt style={{ color: colors.loss }}>Cancel</Txt></Row>
            </Group> : null}
            <View style={styles.actions}>
              {status === "scheduled" ? <Button label="Kick off" variant="secondary" busy={busy} onPress={() => void act(`/league/matches/${no}`, "PUT", { status: "live" })} /> : null}
              {status === "live" ? <Button label="Finish game" busy={busy} onPress={() => void act(`/league/matches/${no}`, "PUT", { status: "final" })} /> : null}
              {status === "final" ? <Button label="Reset result" variant="danger" busy={busy} onPress={() => Alert.alert("Reset this result?", "The goals will be deleted and the fixture reopened.", [{ text: "Cancel", style: "cancel" }, { text: "Reset", style: "destructive", onPress: () => void act(`/league/matches/${no}`, "PUT", { status: "scheduled" }) }])} /> : null}
            </View>
          </Group>;
        })}
      </> : null}

      {data && tab === "play" ? <Group title="Predictor & fantasy PINs" aside="Player name + 4 digit PIN">
        <Txt style={[text.dim, styles.note]}>Reset a forgotten PIN. Their predictions are kept, and they choose a new PIN next time they sign in.</Txt>
        {playPlayers.filter((p) => p.joined).length === 0 ? <Empty>Nobody has signed up yet.</Empty> : playPlayers.filter((p) => p.joined).map((p) => <Row key={p.id} onPress={() => resetPin(p)}><Txt style={[text.semi, styles.flex]}>{p.name}</Txt><Txt style={[text.small, { color: colors.loss }]}>Reset PIN</Txt></Row>)}
      </Group> : null}
    </Screen>
  );
}

function EntrantRow({ player, picked, keeper, locked, onToggle, onKeeper }: { player: Player; picked: boolean; keeper: boolean; locked: boolean; onToggle: () => void; onKeeper: () => void }) {
  return <Row onPress={locked ? undefined : onToggle} chevron={false}>
    <Ionicons name={picked ? "checkbox" : "square-outline"} size={21} color={picked ? colors.goldBright : colors.mist} />
    <View style={styles.flex}><Txt style={text.semi} numberOfLines={1}>{player.name}</Txt><Txt style={text.small}>{keeper ? "League keeper" : player.position} · {player.rating.toFixed(2)}</Txt></View>
    {picked && player.position !== "GK" ? <Pressable onPress={onKeeper} disabled={locked} accessibilityRole="button" accessibilityLabel={`${keeper ? "Remove" : "Set"} league keeper ${player.name}`} style={[styles.keeper, keeper ? styles.keeperOn : null]}><Txt style={keeper ? styles.keeperTextOn : styles.keeperText}>GK</Txt></Pressable> : null}
  </Row>;
}

function Summary({ label, value }: { label: string; value: string }) {
  return <View style={styles.summaryCell}><Txt style={text.small}>{label}</Txt><Txt style={styles.summaryValue}>{value}</Txt></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  open: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 21, backgroundColor: glass.raised },
  summary: { flexDirection: "row", gap: space.sm, marginTop: space.lg },
  summaryCell: { flex: 1, gap: 4, borderRadius: radius.md, padding: space.md, backgroundColor: glass.surface },
  summaryValue: { fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.paper },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginVertical: space.md },
  note: { marginVertical: space.sm, lineHeight: 20 },
  input: { color: colors.paper, backgroundColor: colors.inkRaised, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.edgeBright, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, marginVertical: space.sm },
  hash: { flex: 1, color: colors.paperDim, fontSize: 12 },
  nights: { flexDirection: "row", gap: 6, marginTop: space.lg, marginBottom: space.md },
  night: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.md, backgroundColor: glass.surface },
  nightActive: { backgroundColor: colors.paper },
  nightText: { color: colors.paperDim, fontSize: 12 },
  nightTextActive: { color: colors.ink, fontFamily: fonts.bodyBold, fontSize: 12 },
  scoreRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  score: { fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.paper, fontVariant: ["tabular-nums"] },
  keeper: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: glass.edgeBright },
  keeperOn: { backgroundColor: colors.goldBright, borderColor: colors.goldBright },
  keeperText: { color: colors.paperDim, fontFamily: fonts.bodyBold, fontSize: 12 },
  keeperTextOn: { color: colors.ink, fontFamily: fonts.bodyBold, fontSize: 12 },
});
