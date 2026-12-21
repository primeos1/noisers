import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DarkTheme, router, SplashScreen, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  BigShouldersDisplay_600SemiBold,
  BigShouldersDisplay_700Bold,
  BigShouldersDisplay_900Black,
} from "@expo-google-fonts/big-shoulders-display";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { AuthProvider, useAuth } from "../lib/auth";
import { ClubProvider, useClub } from "../lib/club";
import { AnimatedSplash, SplashDoneProvider } from "../components/AnimatedSplash";
import { Avatar, Button, ErrorBanner, Loading, PageTitle, Screen, Txt, text } from "../components/ui";
import { colors, fonts } from "../theme";

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.paper,
    background: colors.ink,
    card: colors.ink,
    text: colors.paper,
    border: colors.inkLine,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BigShouldersDisplay_600SemiBold,
    BigShouldersDisplay_700Bold,
    BigShouldersDisplay_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Carry on with system fonts if the font files fail, rather than hang on the splash.
  const fontsReady = loaded || !!error;
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  // The animated loading screen's first frame matches the native splash, so
  // hand over as soon as it can draw (it needs the fonts).
  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
    <ThemeProvider value={theme}>
      <AuthProvider>
        <ClubProvider>
          <StatusBar style="light" />
          <SplashDoneProvider done={splashDone}>
            <RootNavigator />
          </SplashDoneProvider>
          {splashDone ? null : <SplashGate onDone={finishSplash} />}
        </ClubProvider>
      </AuthProvider>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Holds the loading screen until the session is restored and, for anyone
 *  already let in, the first load of club data has landed. */
function SplashGate({ onDone }: { onDone: () => void }) {
  const { status, hasAccess } = useAuth();
  const { loading } = useClub();
  const ready = status !== "restoring" && (!hasAccess || !loading);
  return <AnimatedSplash ready={ready} onDone={onDone} />;
}

const ios = Platform.OS === "ios";

/** Transparent header for screens whose hero runs under the status bar. */
const heroHeader = { title: "", headerTransparent: true, headerBlurEffect: undefined, headerStyle: { backgroundColor: "transparent" } } as const;

function RootNavigator() {
  const { status, hasAccess } = useAuth();
  const { players, myShirt, loading, error, refresh, setMyShirt } = useClub();

  if (status === "restoring") return null;
  if (hasAccess && loading) return <Screen><Loading label="Loading the squad…" /></Screen>;
  if (hasAccess && !players.some((player) => player.id === myShirt && player.active)) {
    return <ProfileSelectionGate players={players.filter((player) => player.active)} error={error} refresh={refresh} select={setMyShirt} />;
  }

  return (
    <Stack
      screenOptions={{
        // A frosted glass bar on iOS that content scrolls under; solid ink elsewhere.
        headerTransparent: ios,
        headerBlurEffect: ios ? "systemChromeMaterialDark" : undefined,
        headerStyle: { backgroundColor: ios ? "transparent" : colors.ink },
        headerTintColor: colors.paper,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 22 },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.ink },
      }}
    >
      {/* Squad passcode or committee sign-in, as on the web portal. */}
      <Stack.Protected guard={hasAccess}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* Full-bleed heroes: the back button floats over the photo. */}
        <Stack.Screen name="player/[id]" options={heroHeader} />
        <Stack.Screen name="wrap/[id]" options={{ title: "Your wrap" }} />
        <Stack.Screen name="match/[id]" options={heroHeader} />
        <Stack.Screen name="profile" options={{ title: "Edit profile", presentation: "modal" }} />
        <Stack.Screen name="vale" options={heroHeader} />
        <Stack.Screen name="awards" options={{ title: "The Awards Race" }} />
        <Stack.Screen name="club" options={{ title: "Committee" }} />
        <Stack.Screen name="noisers/index" options={heroHeader} />
        <Stack.Screen name="noisers/[id]" options={heroHeader} />
        <Stack.Screen name="highlights" options={heroHeader} />
        <Stack.Screen name="executives" options={heroHeader} />
        <Stack.Screen name="league" options={{ title: "The League" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Protected guard={status === "signedIn"}>
          {/* Committee tools — the same sections as the web admin. */}
          <Stack.Screen name="admin/matchday" options={{ title: "Match Day" }} />
          <Stack.Screen name="admin/league" options={{ title: "League" }} />
          <Stack.Screen name="admin/squad" options={{ title: "Squad" }} />
          <Stack.Screen name="admin/player" options={{ title: "Player", presentation: "modal" }} />
          <Stack.Screen name="admin/matches" options={{ title: "Matches" }} />
          <Stack.Screen name="admin/cards" options={{ title: "Cards & fines" }} />
          <Stack.Screen name="admin/new-card" options={{ title: "Log a card", presentation: "modal" }} />
          <Stack.Screen name="admin/card-payment" options={{ title: "Record payment", presentation: "modal" }} />
          <Stack.Screen name="admin/reports" options={{ title: "Reports" }} />
          <Stack.Screen name="admin/home-content" options={{ title: "Home page" }} />
          <Stack.Screen name="admin/vale" options={{ title: "The Vale" }} />
          <Stack.Screen name="admin/highlights" options={{ title: "Highlights" }} />
          <Stack.Screen name="admin/settings" options={{ title: "Settings" }} />
          <Stack.Screen name="admin/match-record" options={{ title: "Match record", presentation: "modal" }} />
          <Stack.Screen name="admin/availability" options={{ title: "Availability" }} />
          <Stack.Screen name="admin/absence" options={{ title: "Absence", presentation: "modal" }} />
          <Stack.Screen name="admin/executives" options={{ title: "Executives" }} />
          <Stack.Screen name="admin/executive" options={{ title: "Executive", presentation: "modal" }} />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={!hasAccess}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
      </Stack.Protected>
      {/* The /join form, reachable from the front door and from inside the app. */}
      <Stack.Screen name="join" options={{ title: "Join the squad", presentation: "modal" }} />
    </Stack>
  );
}

/** Blocks every authenticated route until this device has a selected player. */
function ProfileSelectionGate({
  players,
  error,
  refresh,
  select,
}: {
  players: ReturnType<typeof useClub>["players"];
  error: string;
  refresh: () => Promise<void>;
  select: (playerId: number | null) => void;
}) {
  return (
    <Screen onRefresh={refresh}>
      <PageTitle eyebrow="One quick setup" title="Pick your profile" sub="Choose your player to unlock the app and make your stats, cards and notifications personal to you." />
      <ErrorBanner message={error} onRetry={refresh} />
      {players.length === 0 ? (
        <View style={styles.profileEmpty}>
          <Txt style={text.dim}>There are no active player profiles yet. Join the squad to create yours.</Txt>
          <Button label="Join the squad" icon="people" onPress={() => router.push("/join")} />
        </View>
      ) : (
        <View style={styles.profileList}>
          {players.map((player) => (
            <Pressable key={player.id} onPress={() => select(player.id)} accessibilityRole="button" accessibilityLabel={`Choose ${player.name}, number ${player.number}`} style={({ pressed }) => [styles.profileChoice, pressed ? styles.profilePressed : null]}>
              <Avatar player={player} size={48} ring={colors.gold} />
              <View style={styles.profileText}>
                <Txt style={text.semi} numberOfLines={1}>{player.name}</Txt>
                <Txt style={text.small}>#{player.number} · {player.position}</Txt>
              </View>
              <Txt style={styles.profileArrow}>Choose ›</Txt>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink },
  profileEmpty: { gap: 16, marginTop: 24 },
  profileList: { gap: 10, marginTop: 16, marginBottom: 32 },
  profileChoice: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: "rgba(20,23,42,0.82)", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.16)" },
  profilePressed: { opacity: 0.75 },
  profileText: { flex: 1, minWidth: 0 },
  profileArrow: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.goldBright },
});
