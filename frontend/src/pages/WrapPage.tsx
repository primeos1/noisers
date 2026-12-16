// The public face of a player's Wrap — the page a shared link opens.
//
// Anyone can look at it, so it lives outside the portal's sign-in: the
// squad, match days and cards are all public reads.

import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useSquad } from "../lib/SquadContext";
import { useCards } from "../lib/CardsContext";
import { useMatchDay } from "../lib/MatchDayContext";
import { buildWrap } from "../lib/wrap";
import WrapView from "../components/portal/WrapView";
import { useSeo } from "../lib/useSeo";

export default function WrapPage() {
  const { id } = useParams<{ id: string }>();
  const { players, loading } = useSquad();
  const { cards } = useCards();
  const { events } = useMatchDay();

  const playerId = Number(id);
  const player = players.find((p) => p.id === playerId);

  const wrap = useMemo(
    () => (player ? buildWrap(player, players, events, cards) : null),
    [player, players, events, cards],
  );

  useSeo(
    useMemo(
      () =>
        player
          ? {
              title: `${player.name}'s Noisers Wrap | Noisers FC`,
              description: `${player.name}'s season at Noisers FC: ${player.appearances} games, ${player.goals} goals, ${player.assists} assists, rated ${player.rating.toFixed(2)}.`,
              image: player.photo,
            }
          : null,
      [player],
    ),
  );

  if (!player) {
    return (
      <main className="grid min-h-dvh place-items-center bg-ink px-5 text-center">
        <div>
          <p className="font-display text-3xl font-extrabold text-paper">
            {loading ? "Loading the wrap…" : "We couldn't find that wrap."}
          </p>
          <Link to="/squad" className="mt-4 inline-block text-sm text-paper-dim underline underline-offset-4">
            Back to the squad
          </Link>
        </div>
      </main>
    );
  }

  if (!wrap) return null;

  return (
    <main className="min-h-dvh bg-ink">
      <WrapView wrap={wrap} onClose={() => window.history.back()} />
      {/* The wrap covers the screen; this is the page behind it, for
          anyone who closed it without navigating. */}
      <div className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="font-display text-4xl font-extrabold text-paper">{player.name}'s Noisers Wrap</h1>
        <p className="mt-2 text-paper-dim">
          {wrap.tier.label} {wrap.tier.status} · {wrap.archetype.title}
        </p>
        <Link to={`/squad/${player.id}`} className="mt-6 inline-block text-sm text-paper underline underline-offset-4">
          See the full player profile
        </Link>
      </div>
    </main>
  );
}
