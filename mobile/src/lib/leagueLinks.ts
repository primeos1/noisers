import * as WebBrowser from "expo-web-browser";
import { SITE_URL } from "./config";

/** The league is a separate web app, so keep its full interactive experience on mobile. */
export function openLeaguePage(path = "") {
  const site = new URL(SITE_URL);
  const isLocal = site.hostname === "localhost" || site.hostname === "127.0.0.1";
  const host = isLocal ? "league.localhost" : `league.${site.hostname.replace(/^www\./, "")}`;
  const base = `${site.protocol}//${host}${isLocal && site.port ? `:${site.port}` : ""}`;
  return WebBrowser.openBrowserAsync(`${base}/${path.replace(/^\//, "")}`).catch(() => undefined);
}

export function openLeagueAdmin() {
  return WebBrowser.openBrowserAsync(`${SITE_URL}/admin/league`).catch(() => undefined);
}
