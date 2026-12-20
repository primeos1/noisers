import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { apiFetch } from "./api";
import { getItem, setItem } from "./storage";

// Push notifications on iOS: the club can reach this phone even when the
// app is closed. The phone's Expo push token is registered with the API,
// which sends the match day nudges, goals, cards and the rest through
// Expo's push service.
//
// The token can change (a reinstall, a restore), so it's re-registered
// whenever the app starts.

const TOKEN_KEY = "noisers_push_token";

/**
 * This phone's Expo push token, or null when there isn't one yet.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    const token = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId,
    });
    return token.data;
  } catch {
    // No push setup on this phone — no token, no push. The app still works.
    return null;
  }
}

/**
 * Tell the club this phone's push token, so it can send notifications to it.
 *
 * The player id ties the phone to a person; the passcode is what lets a
 * player prove they are who they say they are (players have no accounts).
 */
export async function registerPushToken(options: {
  playerId?: number | null;
  passcode?: string | null;
  signedIn?: boolean;
}): Promise<void> {
  if (Platform.OS !== "ios") return;

  const token = await getPushToken();
  if (!token) return;

  // The same token, already registered — nothing to do.
  const stored = await getItem(TOKEN_KEY);
  if (stored === token) return;

  try {
    await apiFetch("/device-token", {
      method: "POST",
      body: {
        token,
        player_id: options.playerId ?? null,
        passcode: options.signedIn ? undefined : options.passcode ?? undefined,
        platform: "ios",
        app_version: Constants.expoConfig?.version ?? null,
      },
    });
    await setItem(TOKEN_KEY, token);
  } catch {
    // Offline, or the passcode no longer matches — try again next launch.
  }
}

/**
 * Stop the club sending to this phone — after a sign-out or a profile delete.
 */
export async function unregisterPushToken(): Promise<void> {
  const token = await getItem(TOKEN_KEY);
  if (!token) return;
  try {
    await apiFetch("/device-token", { method: "DELETE", body: { token } });
  } catch {
    // Best-effort: if it fails, the server drops the token when Expo says
    // the device is no longer registered.
  }
  await setItem(TOKEN_KEY, null);
}
