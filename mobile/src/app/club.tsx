import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/auth";
import { useClub } from "../lib/club";
import { apiFetch } from "../lib/api";
import * as WebBrowser from "expo-web-browser";
import { API_URL, PRIVACY_URL } from "../lib/config";
import { formatNaira, outstandingFines, participantName, plural, scoreOf, sortEvents } from "../lib/derive";
import { confirm } from "../components/form";
import { Avatar, Bar, Button, Group, IconTile, PageTitle, RefCard, Row, Screen, SectionHeader, Txt, text } from "../components/ui";
import { Glass } from "../components/depth";
import { colors, fonts, glass, radius, shadow, space } from "../theme";

// The committee dashboard — the phone version of the web admin. It lives
// outside the tab bar now (the tab is "More"), so the public pages live in
// More and the committee tools live here.

type IconName = keyof typeof Ionicons.glyphMap;

function PrivacyRow() {
  return (
    <Row onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => undefined)} chevron={false}>
      <Ionicons name="shield-checkmark-outline" size={18} color={colors.paperDim} />
      <Txt style={[text.body, { flex: 1 }]}>Privacy policy</Txt>
    </Row>
  );
}

/** The squad passcode, so staff can read it out to players. */
function useSquadPasscode() {
  const [passcode, setPasscode] = useState<string | null>(null);
  useEffect(() => {
    apiFetch<{ passcode: string }>("/settings/passcode")
      .then((res) => setPasscode(res.passcode))
      .catch(() => setPasscode(null));
  }, []);
  return passcode;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** The stat analyst's login runs Match Day and nothing else (the API
 *  refuses every other write), so they get just that and a way out. */
function Analyst() {
  const { user, signOut } = useAuth();
  const { events, refresh } = useClub();
  const liveEvent = events.find((e) => e.status === "live");
  const firstName = user?.name?.split(" ")[0];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <PageTitle eyebrow="Noisers FC" title="Committee" />
      <SectionHeader title="Stat analyst" />
      <View style={[styles.hero, shadow.card]}>
        <Txt style={styles.heroDate}>{today}</Txt>
        <Txt style={styles.heroTitle} accessibilityRole="header">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </Txt>
        <Txt style={[text.dim, styles.heroSub]}>
          {liveEvent
            ? `${liveEvent.title} is live${liveEvent.venue ? ` at ${liveEvent.venue}` : ""}.`
            : "Pick who's here, arrange the teams and record the stats."}
        </Txt>
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              label={liveEvent ? "Resume" : "Match day"}
              icon={liveEvent ? "radio-button-on" : "play"}
              onPress={() => router.push("/admin/matchday")}
            />
          </View>
        </View>
      </View>
      <Group title="Account">
        <PrivacyRow />
        <Row onPress={refresh} chevron={false}>
          <Ionicons name="refresh" size={18} color={colors.paperDim} />
          <Txt style={[text.body, { flex: 1 }]}>Reload club data</Txt>
        </Row>
        <Row onPress={() => confirm("Sign out?", "You'll need your analyst login to record a match day again.", "Sign out", signOut)} chevron={false}>
          <Ionicons name="log-out-outline" size={18} color={colors.loss} />
          <Txt style={[text.body, { flex: 1, color: colors.loss }]}>Sign out</Txt>
        </Row>
      </Group>
      <Txt style={[text.small, styles.server]}>{`${user?.name ?? ""} · Stat analyst`}</Txt>
    </>
  );
}

function Dashboard() {
  const { user, signOut } = useAuth();
  const { cards, players, events, absences, refresh } = useClub();
  const out = absences.filter((a) => a.status === "active").length;
  const passcode = useSquadPasscode();
  const [showPasscode, setShowPasscode] = useState(false);

  const unpaid = cards.filter((c) => !c.paid);
  const recent = cards.slice(0, 5);
  const liveEvent = events.find((e) => e.status === "live");
  const newest = sortEvents(events);
  const lastEvent = newest[0];
  const lastGame = newest.find((e) => e.games.length > 0)?.games.at(-1);
  const scorers = [...players]
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals)
    .slice(0, 5);
  const firstName = user?.name?.split(" ")[0];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const sections: { label: string; href: Href; icon: IconName; meta: string }[] = [
    { label: "Match Day", href: "/admin/matchday", icon: "stopwatch-outline", meta: liveEvent ? "Live now" : "Start a session" },
    { label: "The League", href: "/admin/league", icon: "shield-outline", meta: "Entrants, draw & results" },
    { label: "Squad", href: "/admin/squad", icon: "shirt-outline", meta: plural(players.length, "player") },
    { label: "Matches", href: "/admin/matches", icon: "calendar-outline", meta: plural(events.length, "match day") },
    { label: "Cards & fines", href: "/admin/cards", icon: "albums-outline", meta: `${unpaid.length} unpaid` },
    { label: "Availability", href: "/admin/availability", icon: "medkit-outline", meta: out ? `${out} out now` : "Injuries, travel, suspensions" },
    { label: "Reports", href: "/admin/reports", icon: "stats-chart-outline", meta: "Season stats" },
    { label: "Home page", href: "/admin/home-content", icon: "home-outline", meta: "Public site copy & images" },
    { label: "The Vale", href: "/admin/vale", icon: "trophy-outline", meta: "Weekly awards" },
    { label: "Highlights", href: "/admin/highlights", icon: "images-outline", meta: "Photo & video gallery" },
    { label: "Executives", href: "/admin/executives", icon: "people-outline", meta: "Executives, staff, disciplinary" },
    { label: "Settings", href: "/admin/settings", icon: "settings-outline", meta: "Fines, match rules, ratings" },
  ];

  return (
    <>
      <PageTitle eyebrow="Noisers FC" title="Committee" />
      <View style={[styles.hero, shadow.card]}>
        <Txt style={styles.heroDate}>{today}</Txt>
        <Txt style={styles.heroTitle} accessibilityRole="header">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </Txt>
        <Txt style={[text.dim, styles.heroSub]}>
          {liveEvent
            ? `${liveEvent.title} is live${liveEvent.venue ? ` at ${liveEvent.venue}` : ""}.`
            : `${plural(players.length, "player")} · ${plural(events.length, "match day")} · ${plural(unpaid.length, "unpaid card")}`}
        </Txt>
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              label={liveEvent ? "Resume" : "Match day"}
              icon={liveEvent ? "radio-button-on" : "play"}
              onPress={() => router.push("/admin/matchday")}
            />
          </View>
          <View style={styles.flex}>
            <Button label="Log a card" variant="secondary" icon="add" onPress={() => router.push("/admin/new-card")} />
          </View>
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile label="Match days" value={String(events.length)} hint={lastEvent ? `Last: ${lastEvent.title}` : "None recorded yet"} />
        <Tile
          label="Last result"
          value={lastGame ? `${scoreOf(lastGame, 0)}–${scoreOf(lastGame, 1)}` : "–"}
          hint={lastGame ? `${lastGame.teams[0].name} vs ${lastGame.teams[1].name}` : "No games yet"}
        />
        <Tile
          label="Top scorer"
          value={scorers[0]?.name ?? "–"}
          hint={scorers[0] ? `${plural(scorers[0].goals, "goal")} · #${scorers[0].number}` : undefined}
        />
        <Tile
          label="Unpaid fines"
          value={formatNaira(outstandingFines(cards))}
          hint={plural(unpaid.length, "unpaid card")}
          tone={unpaid.length ? colors.loss : colors.win}
        />
      </View>

      <Group title="Committee tools">
        {sections.map((s) => (
          <Row key={s.label} onPress={() => router.push(s.href)} accessibilityLabel={`${s.label}, ${s.meta}`}>
            <IconTile name={s.icon} tone={s.label === "Match Day" && liveEvent ? colors.loss : colors.paper} />
            <View style={styles.flex}>
              <Txt style={text.semi}>{s.label}</Txt>
              <Txt style={[text.small, s.label === "Match Day" && liveEvent ? { color: colors.loss } : null]} numberOfLines={1}>
                {s.meta}
              </Txt>
            </View>
          </Row>
        ))}
      </Group>

      <Group title="Recent cards" aside={recent.length ? undefined : "None yet"}>
        {recent.length === 0 ? (
          <Row>
            <Txt style={text.small}>No cards have been logged.</Txt>
          </Row>
        ) : (
          recent.map((c) => (
            <Row key={c.id} onPress={() => router.push("/admin/cards")}>
              <RefCard type={c.type} size="md" />
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {c.playerId != null ? participantName(players, [], c.playerId) : "Unknown player"}
                </Txt>
                <Txt style={text.small} numberOfLines={1}>
                  {[c.reason, c.occurredOn].filter(Boolean).join(", ")}
                </Txt>
              </View>
              <Txt style={[text.small, { color: c.paid ? colors.win : colors.loss }]}>{c.paid ? "Paid" : "Unpaid"}</Txt>
            </Row>
          ))
        )}
      </Group>

      <Group title="Top scorers" aside={scorers.length ? undefined : "No goals yet"}>
        {scorers.length === 0 ? (
          <Row>
            <Txt style={text.small}>Goals show up here once a match day game finishes.</Txt>
          </Row>
        ) : (
          scorers.map((p, i) => (
            <Row key={p.id} onPress={() => router.push(`/player/${p.id}`)}>
              <Txt style={styles.rank}>{i + 1}</Txt>
              <Avatar player={p} size={36} />
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {p.name}
                </Txt>
                <View style={styles.bar}>
                  <Bar value={p.goals} max={scorers[0].goals} />
                </View>
              </View>
              <Txt style={styles.goals}>{p.goals}</Txt>
            </Row>
          ))
        )}
      </Group>

      <Group title="Squad passcode" aside={user?.role === "admin" ? "Change it in Settings" : undefined}>
        <Row
          onPress={passcode ? () => setShowPasscode((s) => !s) : undefined}
          chevron={false}
          accessibilityLabel={showPasscode ? `Passcode ${passcode}` : "Show squad passcode"}
        >
          <Ionicons name="key-outline" size={18} color={colors.paperDim} />
          <Txt style={[text.semi, styles.flex]} selectable={showPasscode}>
            {passcode === null ? "Unavailable" : showPasscode ? passcode : "••••••••"}
          </Txt>
          {passcode ? <Txt style={text.small}>{showPasscode ? "Hide" : "Show"}</Txt> : null}
        </Row>
      </Group>

      <Group title="Account">
        <PrivacyRow />
        <Row onPress={refresh} chevron={false}>
          <Ionicons name="refresh" size={18} color={colors.paperDim} />
          <Txt style={[text.body, styles.flex]}>Reload club data</Txt>
        </Row>
        <Row
          onPress={() => confirm("Sign out?", "You'll stay in the app if this phone has the squad passcode.", "Sign out", signOut)}
          chevron={false}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.loss} />
          <Txt style={[text.body, styles.flex, { color: colors.loss }]}>Sign out</Txt>
        </Row>
      </Group>
      <Txt style={[text.small, styles.server]}>
        {user ? `${user.name} · ${user.role === "admin" ? "Admin" : "Committee"}` : ""}
        {__DEV__ ? `${user ? " · " : ""}Server: ${API_URL}` : ""}
      </Txt>
    </>
  );
}

function Tile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <View style={styles.tile}>
      <Txt style={styles.tileLabel}>{label}</Txt>
      <Txt style={[styles.tileValue, tone ? { color: tone } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      {hint ? (
        <Txt style={text.small} numberOfLines={2}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export default function ClubScreen() {
  const { status, user } = useAuth();
  const { refresh } = useClub();
  const signedIn = status === "signedIn";

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen onRefresh={refresh} topInset>
        {signedIn ? (
          user?.role === "analyst" ? (
            <Analyst />
          ) : (
            <Dashboard />
          )
        ) : (
          <>
            <PageTitle eyebrow="Noisers FC" title="Committee" />
            <Glass style={styles.locked}>
              <Ionicons name="lock-closed-outline" size={26} color={colors.mist} />
              <Txt style={[text.dim, styles.lockedBody]}>
                The committee tools are for signed-in committee members. Sign in from the More tab.
              </Txt>
              <Button label="Go to More" icon="arrow-forward" onPress={() => router.push("/more")} />
            </Glass>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  server: { marginTop: space.lg, textAlign: "center" },
  actions: { flexDirection: "row", gap: space.md, marginTop: space.lg },

  hero: {
    backgroundColor: glass.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.edgeBright,
    padding: space.lg,
    paddingTop: space.xl,
    marginBottom: space.lg,
    overflow: "hidden",
  },
  heroDate: { fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: colors.paperDim },
  heroTitle: { marginTop: 6, fontFamily: fonts.displayHeavy, fontSize: 38, lineHeight: 40, color: colors.paper },
  heroSub: { marginTop: 6, lineHeight: 20 },

  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginBottom: space.xl },
  tile: { flexBasis: "46%", flexGrow: 1, backgroundColor: glass.surface, borderRadius: radius.lg, padding: space.lg, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.edge },
  tileLabel: { fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.mist },
  tileValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.paper, marginTop: 4 },

  locked: { padding: space.lg, alignItems: "center", gap: space.md },
  lockedBody: { textAlign: "center", lineHeight: 20 },

  rank: { width: 16, textAlign: "center", fontFamily: fonts.display, fontSize: 18, color: colors.mist },
  bar: { marginTop: 6 },
  goals: { fontFamily: fonts.display, fontSize: 24, color: colors.paper, fontVariant: ["tabular-nums"] },
});
