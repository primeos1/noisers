import { useMemo, useState, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useSquad } from "../../lib/SquadContext";
import { useCards } from "../../lib/CardsContext";
import { useMatchDay } from "../../lib/MatchDayContext";
import { formatNaira, paymentStatus } from "../../lib/cards";
import { cardCounts, playerGameLog, useMyShirt } from "../../lib/portal";
import { isKeeper, keepsCleanSheets, positionNames, savesLabel } from "../../lib/clubData";
import MembershipBadge from "../../components/MembershipBadge";
import { playerInsights } from "../../lib/insights";
import { InsightsPanel } from "../../components/portal/Insights";
import EditProfileModal from "../../components/portal/EditProfileModal";
import WrapPrompt from "../../components/portal/WrapPrompt";
import WrapView from "../../components/portal/WrapView";
import { buildWrap } from "../../lib/wrap";
import { useAuth } from "../../lib/AuthContext";
import {
  CardPips,
  Empty,
  Figures,
  Group,
  PageTitle,
  RatingMeter,
  ResultChip,
  Row,
  Segmented,
  PlayerPicture,
} from "../../components/portal/ui";

type Tab = "insights" | "overview" | "games" | "form" | "fines";

const TABS: Tab[] = ["insights", "overview", "games", "form", "fines"];

function Line({ label, value, tone = "text-paper" }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <Row>
      <span className="flex-1 text-sm text-paper-dim">{label}</span>
      <span className={`font-semibold tabular-nums ${tone}`}>{value}</span>
    </Row>
  );
}

export default function PortalPlayer() {
  const { id } = useParams<{ id: string }>();
  const { players, loading } = useSquad();
  const { cards } = useCards();
  const { events } = useMatchDay();
  const [myShirt, setMyShirt] = useMyShirt();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [wrapOpen, setWrapOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(requested && TABS.includes(requested) ? requested : "insights");

  const playerId = Number(id);
  const player = players.find((p) => p.id === playerId);
  const insights = useMemo(() => (player ? playerInsights(player, players, events) : null), [player, players, events]);

  if (!player) {
    return (
      <>
        <PageTitle title="Player" back="/portal" />
        <Empty>{loading ? "Loading player…" : "We couldn't find that player. Pick someone from the Squad tab."}</Empty>
      </>
    );
  }

  const log = playerGameLog(events, playerId);
  const finished = log.filter((g) => g.result !== null);
  const record = {
    W: finished.filter((g) => g.result === "W").length,
    D: finished.filter((g) => g.result === "D").length,
    L: finished.filter((g) => g.result === "L").length,
  };
  const fines = cardCounts(cards, playerId);
  const contributions = player.goals + player.assists;
  const isMe = myShirt === playerId;
  // Your own profile, or anyone's for the committee.
  const canEdit = isMe || !!user?.staffRole;

  const matchDays = [...new Map(log.map((g) => [g.event.id, g.event])).values()].map((event) => {
    const games = log.filter((g) => g.event.id === event.id);
    return {
      event,
      goals: games.reduce((s, g) => s + g.goals, 0),
      assists: games.reduce((s, g) => s + g.assists, 0),
    };
  });

  const form = finished.slice(0, 10);

  return (
    <>
      <PageTitle title={player.name} back="/portal" sub={`${positionNames(player)}, number ${player.number}`} />

      <section className="mb-6 rounded-3xl bg-[radial-gradient(120%_90%_at_100%_0%,rgba(168,132,31,0.18),transparent_60%)] bg-ink-raised p-4 ring-1 ring-white/5 sm:p-5">
        <div className="flex items-center gap-4 sm:gap-6">
          <PlayerPicture player={player} className="h-32 w-32 sm:h-40 sm:w-40" />
          <div className="min-w-0 flex-1">
            <MembershipBadge membership={player.membership} className="mb-2" />
            <span className="block text-sm text-mist">Rating</span>
            <p className="font-display text-6xl font-black leading-none tabular-nums text-draw">{player.rating.toFixed(2)}</p>
            <RatingMeter rating={player.rating} className="mt-3" />
          </div>
        </div>
        <div>
          <div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1.5" aria-label="Last five results">
                {form.length ? form.slice(0, 5).map((g) => <ResultChip key={`${g.event.id}-${g.game.id}`} result={g.result} />) : <span className="text-sm text-mist">No results yet</span>}
              </div>
              <div className="flex shrink-0 gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-paper-dim ring-1 ring-ink-line transition-colors hover:text-paper"
                  >
                    Edit profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isMe) {
                      setMyShirt(null);
                      return;
                    }
                    setMyShirt(playerId);
                    setPromptOpen(true);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${isMe ? "bg-paper text-ink" : "bg-ink text-paper-dim ring-1 ring-ink-line hover:text-paper"}`}
                >
                  {isMe ? "This is you" : "This is me"}
                </button>
                {isMe ? (
                  <button
                    type="button"
                    onClick={() => setWrapOpen(true)}
                    className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-paper-dim ring-1 ring-ink-line transition-colors hover:text-paper"
                  >
                    My wrap
                  </button>
                ) : null}
              </div>
            </div>
            {player.bio && <p className="mt-4 whitespace-pre-line text-sm text-paper-dim">{player.bio}</p>}
          </div>
        </div>
      </section>

      {editing && <EditProfileModal player={player} onClose={() => setEditing(false)} />}

      {promptOpen ? (
        <WrapPrompt
          player={player}
          squad={players}
          events={events}
          cards={cards}
          onOpen={() => {
            setPromptOpen(false);
            setWrapOpen(true);
          }}
          onClose={() => setPromptOpen(false)}
        />
      ) : null}

      {wrapOpen ? (
        <WrapView wrap={buildWrap(player, players, events, cards)} onClose={() => setWrapOpen(false)} />
      ) : null}

      <Figures
        items={[
          { label: "Games", value: player.appearances },
          { label: "Goals", value: player.goals, tone: "text-win" },
          { label: "Assists", value: player.assists },
          ...(keepsCleanSheets(player) ? [{ label: "Clean sheets", value: player.cleanSheets }] : []),
          ...(isKeeper(player) || player.saves > 0 ? [{ label: savesLabel(player.penaltySaves ?? 0), value: player.saves }] : []),
        ]}
      />

      <Segmented<Tab>
        label="Profile section"
        sticky
        value={tab}
        onChange={setTab}
        options={[
          { value: "insights", label: "Insights" },
          { value: "overview", label: "Overview" },
          { value: "games", label: "Games" },
          { value: "form", label: "Form" },
          { value: "fines", label: "Fines" },
        ]}
      />

      {tab === "insights" && insights && <InsightsPanel player={player} insights={insights} />}

      {tab === "overview" && (
        <div className="md:grid md:grid-cols-2 md:gap-x-5">
          <Group title="Scoring">
            <Line label="Goals" value={player.goals} tone="text-win" />
            <Line label="Assists" value={player.assists} />
            <Line label="Goals plus assists per game" value={player.appearances ? (contributions / player.appearances).toFixed(2) : "–"} />
          </Group>
          <Group title="Results">
            <Line label="Won" value={record.W} tone="text-win" />
            <Line label="Drawn" value={record.D} tone="text-draw" />
            <Line label="Lost" value={record.L} tone="text-loss" />
          </Group>
          <Group title="Discipline" className="md:col-span-2">
            <Row>
              <span className="flex-1 text-sm text-paper-dim">Cards</span>
              {fines.unpaid.length ? <CardPips yellow={fines.unpaidYellow} red={fines.unpaidRed} /> : <span className="font-semibold text-paper">None</span>}
            </Row>
            <Line label="Fines owed" value={formatNaira(fines.outstanding)} tone={fines.outstanding ? "text-loss" : "text-win"} />
          </Group>
        </div>
      )}

      {tab === "games" &&
        (matchDays.length === 0 ? (
          <Empty>{player.name.split(" ")[0]} hasn't played a match day yet.</Empty>
        ) : (
          matchDays.map((m) => (
            <Group
              key={m.event.id}
              title={<span className="capitalize">{m.event.title}</span>}
              aside={
                <span>
                  {m.goals > 0 && <span className="text-win">{m.goals} goal{m.goals === 1 ? "" : "s"}</span>}
                  {m.goals > 0 && m.assists > 0 && ", "}
                  {m.assists > 0 && `${m.assists} assist${m.assists === 1 ? "" : "s"}`}
                  {m.goals === 0 && m.assists === 0 && <span className="capitalize">{m.event.date}</span>}
                </span>
              }
            >
              {log
                .filter((g) => g.event.id === m.event.id)
                .map((g) => (
                  <Row key={g.game.id} to={`/portal/matches/${g.event.id}`}>
                    <ResultChip result={g.result} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-paper">
                        {g.teamName} <span className="font-display text-lg font-bold tabular-nums">{g.goalsFor}–{g.goalsAgainst}</span>
                      </span>
                      <span className="block text-xs text-mist">Game {g.gameNumber}</span>
                    </span>
                    <CardPips yellow={g.yellows} red={g.reds} />
                    {(g.goals > 0 || g.assists > 0) && (
                      <span className="shrink-0 text-sm font-semibold">
                        {g.goals > 0 && <span className="text-win">{g.goals}G</span>} {g.assists > 0 && <span className="text-paper">{g.assists}A</span>}
                      </span>
                    )}
                  </Row>
                ))}
            </Group>
          ))
        ))}

      {tab === "form" &&
        (form.length === 0 ? (
          <Empty>No finished games yet, so there's no form to show.</Empty>
        ) : (
          <>
            <section className="mb-6 rounded-2xl bg-ink-raised p-4">
              <p className="text-sm text-paper-dim">Last {form.length} games, newest first</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {form.map((g) => (
                  <ResultChip key={`${g.event.id}-${g.game.id}`} result={g.result} size="lg" />
                ))}
              </div>
            </section>
            <Figures
              items={[
                { label: "Won", value: record.W, tone: "text-win" },
                { label: "Drawn", value: record.D, tone: "text-draw" },
                { label: "Lost", value: record.L, tone: "text-loss" },
                { label: "Win rate", value: `${Math.round((record.W / finished.length) * 100)}%` },
              ]}
            />
          </>
        ))}

      {tab === "fines" && (
        <>
          <Figures
            items={[
              { label: "Owed", value: formatNaira(fines.outstanding), tone: fines.outstanding ? "text-loss" : "text-paper" },
              { label: "Paid", value: formatNaira(fines.paid), tone: "text-win" },
            ]}
          />
          {fines.unpaid.length === 0 ? (
            <Empty>{fines.cards.length ? "All fines paid. Slate's clean." : "No cards, no fines. Keep it that way."}</Empty>
          ) : (
            <Group title="Cards">
              {[...fines.unpaid].reverse().map((c) => (
                <Row key={c.id}>
                  <span className={`h-5 w-3.5 shrink-0 rounded-[3px] ${c.type === "red" ? "bg-loss" : "bg-draw"}`} aria-label={`${c.type} card`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-paper">{c.reason || `${c.type === "red" ? "Red" : "Yellow"} card`}</span>
                    <span className="block text-xs text-mist">{c.date}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums text-paper">{formatNaira(c.fine)}</span>
                    <span className={`block text-xs ${c.paid ? "text-win" : "text-loss"}`}>{paymentStatus(c, "Not paid")}</span>
                  </span>
                </Row>
              ))}
            </Group>
          )}
        </>
      )}
    </>
  );
}
