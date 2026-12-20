import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import * as Notifications from "expo-notifications";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "../lib/auth";
import { useClub } from "../lib/club";
import { getPushToken, registerPushToken, unregisterPushToken } from "../lib/push";
import { Button, Group, Row, Screen, SectionHeader, Txt, text } from "../components/ui";
import { Intro } from "../components/form";
import { colors, space } from "../theme";

/**
 * What the app tells this phone about, and how to turn it off.
 *
 * iOS asks for permission once; after that the settings here decide what
 * comes through. Nothing is sent until the phone has been registered with
 * the club, which happens when the player picks their profile.
 */
export default function NotificationSettingsScreen() {
  const { status, squadPasscode } = useAuth();
  const { players, myShirt } = useClub();
  const me = players.find((p) => p.id === myShirt) ?? null;

  const [granted, setGranted] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const permissions = await Notifications.getPermissionsAsync();
      setGranted(permissions.granted);
      const token = await getPushToken();
      setRegistered(!!token);
    })().catch(() => undefined);
  }, []);

  async function ask() {
    setBusy(true);
    try {
      const asked = await Notifications.requestPermissionsAsync();
      setGranted(asked.granted);
      if (asked.granted) {
        await registerPushToken({ playerId: me?.id ?? null, passcode: squadPasscode, signedIn: status === "signedIn" });
        setRegistered(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      await unregisterPushToken();
      setRegistered(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Intro>What Noisers FC sends this phone: a nudge the day before a match day, one six hours before kick-off, every goal and card as it happens, and the news from the club.</Intro>

      <SectionHeader title="Permission" />
      <Group>
        <Row onPress={ask} chevron={false}>
          <Ionicons name={granted ? "checkmark-circle" : "notifications-outline"} size={18} color={granted ? colors.win : colors.paperDim} />
          <Txt style={[text.body, styles.flex]}>
            {granted ? "Notifications are on" : "Turn notifications on"}
          </Txt>
        </Row>
        <Row onPress={turnOff} chevron={false}>
          <Ionicons name="notifications-off-outline" size={18} color={colors.paperDim} />
          <Txt style={[text.body, styles.flex]}>
            {registered ? "Stop sending to this phone" : "This phone isn't registered"}
          </Txt>
        </Row>
      </Group>

      <View style={styles.gap} />
      <SectionHeader title="What you'll get" />
      <Group>
        {[
          "A nudge the day before a match day — are you in?",
          "One more, six hours before kick-off.",
          "Every goal, as it is scored.",
          "Every card, with the fine it carries.",
          "When a match day ends and the awards are up.",
          "When a squad member is out injured or travelling.",
        ].map((line) => (
          <Row key={line} chevron={false}>
            <Ionicons name="ellipse" size={8} color={colors.gold} />
            <Txt style={[text.body, styles.flex]}>{line}</Txt>
          </Row>
        ))}
      </Group>

      <View style={styles.gap} />
      <Txt style={text.small}>
        {Platform.OS === "ios"
          ? "iOS settings live in Settings › Notifications › Noisers FC — you can turn each kind off there."
          : "Notification settings live in your phone's settings."}
      </Txt>

      <View style={styles.gap} />
      <Button label="Back" variant="secondary" busy={busy} onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { height: space.lg },
});
