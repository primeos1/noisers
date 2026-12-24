import { useEffect, useRef, useState } from "react";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { getItem, setItem } from "./storage";
import { cardCounts, formatNaira, playerGameLog } from "./derive";
import { registerPushToken, unregisterPushToken } from "./push";
import type { Card, MatchDayEvent, Player } from "./types";

// Notifications for the squad:
//   • a nudge every six hours while you owe a fine,
//   • a pop when a match day ends, with your accolades and how you're doing.
//
// Everything is scheduled locally on the phone — no push server — so the
// reminders fire whether or not the app is open.

const PERMISSION_KEY = "noisers_notifications";
/** The match days we've already announced, so none is announced twice. */
const SEEN_EVENTS_KEY = "noisers_notified_events";
/** How often the fine reminder comes round. */
const FINE_INTERVAL_MS = 6 * 60 * 60 * 1000;
/** How many fine reminders to line up ahead of time. */
const FINE_REMINDERS = 6;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Whether the user has allowed notifications — asked for once, then remembered. */
export function useNotificationPermission() {
  const [granted, setGranted] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const current = await Notifications.getPermissionsAsync();
      let ok = current.granted;
      // Only ask once. After a refusal `canAskAgain` is false, so we stop
      // asking rather than nagging on every launch.
      if (!current.granted && current.canAskAgain) {
        const stored = await getItem(PERMISSION_KEY);
        if (stored !== "asked") {
          const asked = await Notifications.requestPermissionsAsync();
          ok = asked.granted;
          await setItem(PERMISSION_KEY, asked.granted ? "granted" : "asked");
        }
      }
      if (cancelled) return;
      setGranted(ok);
      setChecked(true);
    })().catch(() => {
      if (!cancelled) setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { granted, checked };
}

/**
 * A short line about how the player is doing: their last few results and
 * their season numbers, so the notification says something useful.
 */
function formLine(player: Player, events: MatchDayEvent[]) {
  const log = playerGameLog(events, player.id).filter((g) => g.result).slice(0, 5);
  if (!log.length) return "No results yet — turn up for the next match day.";
  const wins = log.filter((g) => g.result === "W").length;
  const draws = log.filter((g) => g.result === "D").length;
  const losses = log.filter((g) => g.result === "L").length;
  return `Last ${log.length}: ${wins}W ${draws}D ${losses}L · ${player.goals} goals, ${player.assists} assists · rating ${player.rating.toFixed(2)}.`;
}

/**
 * Lines up the six-hourly fine reminder while money is outstanding.
 * Returns the ids of the scheduled notifications.
 */
async function scheduleFineReminders(player: Player, cards: Card[]): Promise<string[]> {
  const counts = cardCounts(cards, player.id);
  if (counts.outstanding <= 0) return [];
  const body = `You still owe ${formatNaira(counts.outstanding)}. Settle up at the next match day.`;
  const ids: string[] = [];
  for (let i = 1; i <= FINE_REMINDERS; i++) {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Fine outstanding",
        body,
        data: { kind: "fine", playerId: player.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: (FINE_INTERVAL_MS / 1000) * i,
        repeats: false,
      },
    });
    ids.push(id);
  }
  return ids;
}

/** Cancels every reminder this app scheduled. */
export async function cancelPlayerNotifications() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const mine = scheduled.filter((n) => n.content.data?.kind === "fine" || n.content.data?.kind === "matchday");
  await Promise.all(mine.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

/**
 * Announces any match day that has ended since we last looked, then keeps
 * the six-hourly fine reminder in step with what the player owes.
 *
 * A match day is announced once and once only: the ids of the days already
 * announced are kept on the phone, so opening the app a week later doesn't
 * fire a week of notifications.
 */
export function useNotificationScheduler(player: Player | null, cards: Card[], events: MatchDayEvent[], enabled: boolean) {
  const [ready, setReady] = useState(false);
  const seenRef = useRef<Set<string> | null>(null);
  const fineKey = useRef("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [permissions, stored] = await Promise.all([
        Notifications.getPermissionsAsync(),
        getItem(SEEN_EVENTS_KEY),
      ]);
      if (cancelled) return;
      const seen = new Set(stored ? stored.split(",").filter(Boolean) : []);
      seenRef.current = seen;

      // Anything already ended before we first looked is old news. Mark every
      // ended day seen without announcing it, so a player opening the app a
      // week later isn't hit with a week of notifications at once.
      for (const event of events) {
        if (event.status === "ended") seen.add(event.id);
      }
      await setItem(SEEN_EVENTS_KEY, [...seen].join(",")).catch(() => undefined);
      if (cancelled) return;

      setReady(permissions.granted);
    })().catch(() => {
      if (!cancelled) {
        seenRef.current = new Set();
        setReady(false);
      }
    });
    return () => {
      cancelled = true;
    };
    // Only on mount: seeding the seen set is a one-time job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!enabled || !ready) return;

    // ---- The six-hourly fine reminder ----
    const outstanding = player ? cardCounts(cards, player.id).outstanding : 0;
    const key = `${player?.id ?? 0}:${outstanding}`;
    if (key !== fineKey.current) {
      fineKey.current = key;
      (async () => {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        const old = scheduled.filter((n) => n.content.data?.kind === "fine");
        await Promise.all(old.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
        if (player) await scheduleFineReminders(player, cards).catch(() => undefined);
      })().catch(() => undefined);
    }

    // ---- The pop when a match day ends ----
    if (!player) return;
    const seen = seenRef.current;
    if (!seen) return;
    const ended = events.filter((e) => e.status === "ended");
    const fresh = ended.filter((e) => !seen.has(e.id));
    if (!fresh.length) return;

    (async () => {
      for (const event of fresh) {
        seen.add(event.id);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${event.title} is done`,
            body: formLine(player, events),
            data: { kind: "matchday", playerId: player.id, eventId: event.id },
          },
          // Fire it straight away — the match day has just ended.
          trigger: null,
        }).catch(() => undefined);
      }
      await setItem(SEEN_EVENTS_KEY, [...seen].join(","));
    })().catch(() => undefined);
  }, [enabled, ready, player, cards, events]);
}

/**
 * Registers this phone with the club so it can send push notifications —
 * the match day nudges, every goal, every card and the rest.
 *
 * The token is registered once the player has allowed notifications and
 * picked who they are, so the club can address them by name.
 */
export function usePushRegistration(options: {
  playerId: number | null;
  passcode: string | null;
  signedIn: boolean;
  enabled: boolean;
  permissionChecked: boolean;
}) {
  const { playerId, passcode, signedIn, enabled, permissionChecked } = options;

  useEffect(() => {
    if (!permissionChecked) return;
    if (!enabled) {
      unregisterPushToken().catch(() => undefined);
      return;
    }
    // A player needs to be known before the club can address them.
    if (!signedIn && (!playerId || !passcode)) return;

    registerPushToken({ playerId, passcode, signedIn }).catch(() => undefined);
  }, [enabled, permissionChecked, playerId, passcode, signedIn]);
}

/** Opens the right screen when a notification is tapped. */
export function useNotificationTaps() {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { kind?: string; playerId?: number; type?: string; matchDayId?: string } | undefined;
      if (data?.kind === "fine" && data.playerId) {
        router.push(`/player/${data.playerId}`);
        return;
      }
      if (data?.kind === "matchday") {
        router.push("/vale");
        return;
      }

      // Push from the club: goals, cards and match day news open the screen
      // they belong to.
      if (data?.type === "matchday_started" || data?.type === "matchday_tomorrow" || data?.type === "matchday_tonight") {
        if (data.matchDayId) router.push(`/match/${data.matchDayId}`);
        else router.push("/(tabs)/matches");
        return;
      }
      if (data?.type === "matchday_ended") {
        router.push("/vale");
        return;
      }
      if (data?.type === "goal" || data?.type === "card") {
        router.push("/(tabs)/matches");
        return;
      }
      if (data?.type === "player_absent") {
        router.push("/(tabs)/squad");
        return;
      }
      if (data?.type === "fnl_deadline") {
        router.push("/league");
        return;
      }
    });
    return () => sub.remove();
  }, []);
}
