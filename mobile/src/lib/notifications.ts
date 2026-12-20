import { useEffect, useRef, useState } from "react";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { getItem, setItem } from "./storage";
import { cardCounts, formatNaira, playerGameLog } from "./derive";
import type { Card, MatchDayEvent, Player } from "./types";

// Notifications for the squad:
//   • a nudge every six hours while you owe a fine,
//   • a pop after every match day with your accolades and how you're doing.
//
// Everything is scheduled locally on the phone — no push server — so the
// reminders fire whether or not the app is open.

const PERMISSION_KEY = "noisers_notifications";
/** How often the fine reminder comes round. */
const FINE_INTERVAL_MS = 6 * 60 * 60 * 1000;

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
      // Only ask on a first run, when the player has chosen a shirt.
      if (!current.granted && !current.canAskAgain === false) {
        const stored = await getItem(PERMISSION_KEY);
        if (stored === "asked") {
          // Already asked before and the answer was no — don't nag.
        } else if (current.canAskAgain) {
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

function fineSummary(cards: Card[], playerId: number) {
  const counts = cardCounts(cards, playerId);
  return counts.outstanding;
}

/**
 * A short line about how the player is doing: their last few results and
 * their weekly numbers, so the notification says something useful.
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
 * Schedules the reminders for the selected player: the six-hourly fine nudge
 * (only while money is outstanding) and a pop after each match day ends.
 *
 * Returns the ids of the scheduled notifications so they can be replaced.
 */
export async function schedulePlayerNotifications(
  player: Player | null,
  cards: Card[],
  events: MatchDayEvent[],
): Promise<string[]> {
  if (!player) return [];
  const ids: string[] = [];

  const permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted) return ids;

  // Cancel the old ones before scheduling fresh ones, so the reminders
  // never stack up as the player's fines change.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const mine = scheduled.filter((n) => n.content.data?.kind === "fine" || n.content.data?.kind === "matchday");
  await Promise.all(mine.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));

  // ---- The six-hourly fine reminder ----
  const outstanding = fineSummary(cards, player.id);
  if (outstanding > 0) {
    const body = `You still owe ${formatNaira(outstanding)}. Settle up at the next match day.`;
    for (let i = 1; i <= 6; i++) {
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
  }

  // ---- The pop after every match day ----
  for (const event of events) {
    if (event.status !== "ended") continue;
    // Six hours after the match day ended, once the awards are in.
    const when = Date.parse(event.createdAt ?? event.date);
    if (Number.isNaN(when)) continue;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${event.title} is done`,
        body: formLine(player, events),
        data: { kind: "matchday", playerId: player.id, eventId: event.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 6 * 60 * 60,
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
 * Keeps the reminders in step with the player's fines and the club's match
 * days: reschedules whenever the player, their cards or the match days change.
 */
export function useNotificationScheduler(player: Player | null, cards: Card[], events: MatchDayEvent[], enabled: boolean) {
  const [ready, setReady] = useState(false);
  const lastKey = useRef("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const permissions = await Notifications.getPermissionsAsync();
      if (!cancelled) setReady(permissions.granted);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !ready) return;
    // A key of everything that changes what the reminders say, so the
    // schedule is only rebuilt when it really has to be.
    const outstanding = player ? cardCounts(cards, player.id).outstanding : 0;
    const key = `${player?.id ?? 0}:${outstanding}:${events.length}:${events.filter((e) => e.status === "ended").length}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    schedulePlayerNotifications(player, cards, events).catch(() => undefined);
  }, [enabled, ready, player, cards, events]);
}

/** Opens the right screen when a notification is tapped. */
export function useNotificationTaps() {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { kind?: string; playerId?: number } | undefined;
      if (data?.kind === "fine" && data.playerId) {
        router.push(`/player/${data.playerId}`);
        return;
      }
      if (data?.kind === "matchday") {
        router.push("/vale");
      }
    });
    return () => sub.remove();
  }, []);
}
