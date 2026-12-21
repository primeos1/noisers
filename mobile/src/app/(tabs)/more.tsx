import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, Share, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../lib/auth";
import { useClub } from "../../lib/club";
import { apiFetch } from "../../lib/api";
import * as WebBrowser from "expo-web-browser";
import { API_URL, PRIVACY_URL, SITE_URL } from "../../lib/config";
import { CLUB_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_NUMBER, WHATSAPP_URL } from "../../lib/contact";
import { SignInForm } from "../../components/SignInForm";
import { confirm } from "../../components/form";
import { Button, Group, IconTile, PageTitle, Row, Screen, SectionHeader, Txt, text } from "../../components/ui";
import { Glass, Reveal, Tilt } from "../../components/depth";
import { colors, fonts, glass, radius, shadow, space } from "../../theme";

// The More tab — everything that isn't Home, Squad, Matches or Stats, gathered
// in one place like the web's "More" sheet: The Vale, the Awards race, the
// League, the Noisers blog, Highlights and the club itself.

type IconName = keyof typeof Ionicons.glyphMap;

const HUB: { label: string; blurb: string; href: Href; icon: IconName; tone: string }[] = [
  { label: "The Vale", blurb: "Weekly awards", href: "/vale", icon: "trophy", tone: colors.gold },
  { label: "Awards Race", blurb: "Every honour, replayed", href: "/awards", icon: "medal", tone: colors.justice },
  { label: "The League", blurb: "Fixtures, table & squads", href: "/league", icon: "shield", tone: colors.travel },
  { label: "Noisers", blurb: "The club blog", href: "/noisers", icon: "newspaper", tone: colors.win },
  { label: "Highlights", blurb: "Photos & clips", href: "/highlights", icon: "images", tone: colors.travel },
  { label: "The club", blurb: "Executives & staff", href: "/executives", icon: "people", tone: colors.justice },
];

const CONTACT: { label: string; detail: string; url: string; icon: IconName; tone: string }[] = [
  { label: "WhatsApp", detail: WHATSAPP_NUMBER, url: WHATSAPP_URL, icon: "logo-whatsapp", tone: "#25d366" },
  { label: "Email", detail: CLUB_EMAIL, url: `mailto:${CLUB_EMAIL}`, icon: "mail", tone: colors.paper },
  { label: "Instagram", detail: `@${INSTAGRAM_HANDLE}`, url: INSTAGRAM_URL, icon: "logo-instagram", tone: "#e1306c" },
];

/** Everyone's part of the More tab: the public pages, the join link and how to reach us. */
function MoreHub() {
  return (
    <>
      <View style={styles.hub}>
        {HUB.map((h, i) => (
          <Reveal key={h.label} index={i} style={styles.hubCell}>
            <Tilt onPress={() => router.push(h.href)} accessibilityLabel={`${h.label}, ${h.blurb}`} max={12}>
              <Glass style={styles.hubTile}>
                <LinearGradient colors={[`${h.tone}40`, "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.hubArrow}>
                  <Ionicons name="arrow-forward" size={13} color={h.tone} />
                </View>
                <IconTile name={h.icon} tone={h.tone} size={42} />
                <Txt style={styles.hubLabel}>{h.label}</Txt>
                <Txt style={text.small} numberOfLines={1}>
                  {h.blurb}
                </Txt>
              </Glass>
            </Tilt>
          </Reveal>
        ))}
      </View>

      <Reveal index={4}>
        <Glass style={styles.join}>
          <LinearGradient colors={["rgba(212,169,58,0.28)", "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Txt style={text.eyebrow}>Grow the squad</Txt>
          <Txt style={styles.joinTitle}>Bring a mate along</Txt>
          <Txt style={[text.dim, styles.joinBody]}>New players sign up with the squad passcode, pick a free shirt number and they{"'"}re in.</Txt>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button label="Sign someone up" variant="gold" icon="person-add" onPress={() => router.push("/join")} />
            </View>
            <Pressable
              onPress={() => Share.share({ message: `Join the Noisers FC squad: ${SITE_URL}/join` })}
              style={styles.shareButton}
              accessibilityRole="button"
              accessibilityLabel="Share the join link"
            >
              <Ionicons name="share-outline" size={20} color={colors.paper} />
            </Pressable>
          </View>
        </Glass>
      </Reveal>

      <Reveal index={5}>
        <SectionHeader title="Get in touch" />
        <View style={styles.contact}>
          {CONTACT.map((c) => (
            <Tilt key={c.label} onPress={() => Linking.openURL(c.url)} accessibilityLabel={`${c.label}: ${c.detail}`} containerStyle={styles.contactCell}>
              <Glass style={styles.contactTile}>
                <Ionicons name={c.icon} size={24} color={c.tone} />
                <Txt style={[text.semi, styles.contactLabel]}>{c.label}</Txt>
              </Glass>
            </Tilt>
          ))}
        </View>
      </Reveal>
    </>
  );
}

function PrivacyRow() {
  return (
    <Row onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => undefined)} chevron={false}>
      <Ionicons name="shield-checkmark-outline" size={18} color={colors.paperDim} />
      <Txt style={[text.body, styles.flex]}>Privacy policy</Txt>
    </Row>
  );
}

function SquadMember() {
  const { leave } = useAuth();
  return (
    <>
      <MoreHub />
      <SectionHeader title="Committee" />
      <Txt style={[text.dim, styles.committeeIntro]}>Sign in to run match days, manage the squad, fines and the club site.</Txt>
      <Glass style={styles.signIn}>
        <SignInForm />
      </Glass>
      <View style={styles.spacer} />
      <Group>
        <PrivacyRow />
        <Row onPress={() => router.push("/notifications")} chevron={false}>
          <Ionicons name="notifications-outline" size={18} color={colors.paperDim} />
          <Txt style={[text.body, styles.flex]}>Notifications</Txt>
        </Row>
        <Row
          onPress={() => confirm("Leave Noisers?", "You'll need the squad passcode to get back in.", "Leave", leave)}
          chevron={false}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.loss} />
          <Txt style={[text.body, styles.flex, { color: colors.loss }]}>Leave (forget the passcode)</Txt>
        </Row>
      </Group>
      {__DEV__ ? <Txt style={[text.small, styles.server]}>Server: {API_URL}</Txt> : null}
    </>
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

/** The committee home — the phone version of the web admin dashboard. */
function Dashboard() {
  const { user, signOut } = useAuth();
  const { cards, players, events, absences, refresh } = useClub();
  const out = absences.filter((a) => a.status === "active").length;
  const passcode = useSquadPasscode();
  const [showPasscode, setShowPasscode] = useState(false);

  const unpaid = cards.filter((c) => !c.paid);
  const recent = cards.slice(0, 5);
  const liveEvent = events.find((e) => e.status === "live");
  const firstName = user?.name?.split(" ")[0];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const sections: { label: string; href: Href; icon: IconName; meta: string }[] = [
    { label: "Match Day", href: "/admin/matchday", icon: "stopwatch-outline", meta: liveEvent ? "Live now" : "Start a session" },
    { label: "The League", href: "/admin/league", icon: "shield-outline", meta: "Entrants, draw & results" },
    { label: "Squad", href: "/admin/squad", icon: "shirt-outline", meta: `${players.length} players` },
    { label: "Matches", href: "/admin/matches", icon: "calendar-outline", meta: `${events.length} match days` },
    { label: "Cards & fines", href: "/admin/cards", icon: "albums-outline", meta: `${unpaid.length} unpaid` },
    { label: "Availability", href: "/admin/availability", icon: "medkit-outline", meta: out ? `${out} out now` : "Injuries, travel, suspensions" },
    { label: "Reports", href: "/admin/reports", icon: "stats-chart-outline", meta: "Season stats" },
    { label: "Home page", href: "/admin/home-content", icon: "home-outline", meta: "Public site copy & images" },
    { label: "The Vale", href: "/admin/vale", icon: "trophy-outline", meta: "Weekly awards" },
    { label: "Highlights", href: "/admin/highlights", icon: "images-outline", meta: "Photo & video gallery" },
    { label: "Executives", href: "/admin/executives", icon: "people-outline", meta: "Executives, staff, disciplinary" },
    { label: "Settings", href: "/admin/settings", icon: "settings-outline", meta: "Fines, match rules, ratings" },
  ];

  // The stat analyst's login runs Match Day and nothing else (the API
  // refuses every other write), so they get just that and a way out.
  if (user?.role === "analyst") {
    return (
      <>
        <PageTitle eyebrow="Noisers FC" title="More" />
        <SectionHeader title="Stat analyst" />
        <View style={[styles.hero, shadow.card]}>
          <LinearGradient colors={["rgba(47,158,138,0.25)", "rgba(19,26,43,0.4)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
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
            <Txt style={[text.body, styles.flex]}>Reload club data</Txt>
          </Row>
          <Row onPress={() => confirm("Sign out?", "You'll need your analyst login to record a match day again.", "Sign out", signOut)} chevron={false}>
            <Ionicons name="log-out-outline" size={18} color={colors.loss} />
            <Txt style={[text.body, styles.flex, { color: colors.loss }]}>Sign out</Txt>
          </Row>
        </Group>
        <Txt style={[text.small, styles.server]}>{`${user.name} · Stat analyst`}</Txt>
      </>
    );
  }

  return (
    <>
      <PageTitle eyebrow="Noisers FC" title="More" />
      <MoreHub />
      <SectionHeader title="Committee" />
      <View style={[styles.hero, shadow.card]}>
        <LinearGradient colors={["rgba(47,158,138,0.25)", "rgba(19,26,43,0.4)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Txt style={styles.heroDate}>{today}</Txt>
        <Txt style={styles.heroTitle} accessibilityRole="header">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </Txt>
        <Txt style={[text.dim, styles.heroSub]}>
          {liveEvent
            ? `${liveEvent.title} is live${liveEvent.venue ? ` at ${liveEvent.venue}` : ""}.`
            : `${players.length} players · ${events.length} match days · ${unpaid.length} unpaid cards`}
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
              <View style={styles.flex}>
                <Txt style={text.semi} numberOfLines={1}>
                  {c.playerId != null ? players.find((p) => p.id === c.playerId)?.name ?? "Unknown player" : "Unknown player"}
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

export default function MoreScreen() {
  const { status } = useAuth();
  const { refresh } = useClub();
  const signedIn = status === "signedIn";

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen onRefresh={refresh} topInset>
        {signedIn ? (
          <Dashboard />
        ) : (
          <>
            <PageTitle eyebrow="Noisers FC" title="More" />
            <SquadMember />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  spacer: { height: space.xl },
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

  hub: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginBottom: space.lg },
  hubCell: { flexBasis: "47%", flexGrow: 1 },
  hubTile: { padding: space.lg, minHeight: 140, justifyContent: "flex-end", gap: 2 },
  hubArrow: { position: "absolute", top: space.md, right: space.md, width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.06)", borderWidth: StyleSheet.hairlineWidth, borderColor: glass.edgeBright },
  hubLabel: { fontFamily: fonts.display, fontSize: 24, color: colors.paper, marginTop: space.md },
  join: { padding: space.lg, marginBottom: space.xl },
  joinTitle: { fontFamily: fonts.displayHeavy, fontSize: 30, lineHeight: 32, color: colors.paper, marginTop: 4 },
  joinBody: { marginTop: 6, lineHeight: 20 },
  shareButton: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: glass.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.edgeBright },
  contact: { flexDirection: "row", gap: space.md, marginBottom: space.xl },
  contactCell: { flex: 1 },
  contactTile: { alignItems: "center", paddingVertical: space.lg, gap: 6 },
  contactLabel: { fontSize: 13 },
  committeeIntro: { marginTop: -4, marginBottom: space.md, lineHeight: 20 },
  signIn: { padding: space.lg },
});
