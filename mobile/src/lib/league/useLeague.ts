// The league state, polled: every 3s around the moment the draw seed is
// revealed, every 10s while a match day is on, otherwise every minute —
// the same rhythm the web league uses (frontend/src/league/data.ts).

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, errorMessage } from "../api";
import type { LeagueData } from "./types";

export function useLeague() {
  const [data, setData] = useState<LeagueData | null>(null);
  const [error, setError] = useState("");
  const offset = useRef(0);
  // The latest data, for the poll's own timing decisions, without re-running
  // the poll every time the data changes.
  const latest = useRef<LeagueData | null>(null);
  const loading = useRef(false);

  const fetchOnce = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const sent = Date.now();
    try {
      const res = await apiFetch<{ data: LeagueData }>("/league");
      const received = Date.now();
      // Server clock minus ours, assuming the reply took half the round trip.
      offset.current = Date.parse(res.data.serverTime) - (sent + received) / 2;
      latest.current = res.data;
      setData(res.data);
      setError("");
    } catch (e) {
      setError(errorMessage(e, "The league couldn't load."));
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      await fetchOnce();
      if (!alive) return;
      const current = latest.current;
      const waitingForSeed =
        current?.draw && !current.draw.revealed && Date.parse(current.draw.startsAt) - (Date.now() + offset.current) < 20_000;
      const live = current?.liveNight != null || current?.results.some((r) => r.status === "live");
      const ms = waitingForSeed ? 3000 : live ? 10_000 : 60_000;
      timer = setTimeout(poll, ms);
    };

    void poll();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [fetchOnce]);

  return { data, error, reload: fetchOnce };
}
