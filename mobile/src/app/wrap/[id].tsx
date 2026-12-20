import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { buildWrap, wrapShareText } from "../../../../frontend/src/lib/wrap";
import type { Player as WebPlayer } from "../../../../frontend/src/lib/clubData";
import type { MatchDayEvent as WebEvent } from "../../../../frontend/src/lib/matchDay";
import type { CardRecord } from "../../../../frontend/src/lib/cards";
import { useClub } from "../../lib/club";
import { cardDate } from "../../lib/derive";
import { SITE_URL, resolveMediaUrl } from "../../lib/config";
import { stockPhoto } from "../../components/PlayerCard";
import { Button, Empty, Figures, Group, PageTitle, Row, Screen, Txt, text } from "../../components/ui";
import { colors, fonts, space } from "../../theme";

export default function WrapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { players, events, cards, loading } = useClub();
  const [page, setPage] = useState(0);
  const player = players.find((p) => p.id === Number(id));
  if (!player) return <Screen><PageTitle title="Season wrap" /><Empty>{loading ? "Loading your wrap…" : "We couldn't find that player."}</Empty></Screen>;

  const adapt = (p: typeof player) => ({ ...p, photo: resolveMediaUrl(p.photoUrl) ?? stockPhoto(p.id), saves: p.saves ?? 0 });
  const wrap = buildWrap(
    adapt(player) as unknown as WebPlayer,
    players.map((p) => adapt(p) as unknown as WebPlayer),
    events as unknown as WebEvent[],
    cards.map((c) => ({ id: String(c.id), playerId: c.playerId, type: c.type, reason: c.reason ?? "", fine: c.fineAmount, amountPaid: c.amountPaid, paid: c.paid, date: cardDate(c) })) as CardRecord[],
  );
  const slides = [
    { title: `${wrap.tier.label} ${wrap.tier.status}`, body: wrap.tier.verdict, figures: [{ label: "Rating", value: wrap.stats.rating.toFixed(2) }, { label: "Peak", value: wrap.stats.peakRating.toFixed(2) }] },
    { title: "You showed up", body: wrap.lines.appearances, figures: [{ label: "Games", value: wrap.stats.appearances }, { label: "Rank", value: `${wrap.stats.rank} / ${wrap.stats.squadSize}` }] },
    { title: "Goals & assists", body: wrap.lines.scoring, figures: [{ label: "Goals", value: wrap.stats.goals }, { label: "Assists", value: wrap.stats.assists }] },
    { title: "Your form", body: wrap.lines.form, figures: [{ label: "Wins", value: wrap.stats.wins }, { label: "Draws", value: wrap.stats.draws }, { label: "Losses", value: wrap.stats.losses }] },
    { title: "The rating journey", body: wrap.lines.journey, figures: [{ label: "First", value: wrap.stats.ratingJourney[0]?.toFixed(2) ?? "–" }, { label: "Now", value: wrap.stats.rating.toFixed(2) }, { label: "Peak", value: wrap.stats.peakRating.toFixed(2) }] },
    { title: "The ladder", body: wrap.lines.rank, figures: wrap.ladder.map((p, i) => ({ label: `${i + 1}. ${p.name}`, value: p.rating.toFixed(2), tone: p.mine ? colors.goldBright : colors.paper })) },
    { title: "Your chemistry", body: wrap.lines.chemistry, figures: [{ label: "Best partner", value: wrap.stats.bestPartner?.name ?? "To come" }, { label: "Goal links", value: wrap.stats.connection?.count ?? 0 }] },
    { title: "Your nemesis", body: wrap.lines.nemesis, figures: [{ label: "Longest unbeaten run", value: wrap.stats.unbeatenRun }, { label: "Longest win run", value: wrap.stats.longestWinRun }] },
    { title: wrap.archetype.title, body: wrap.archetype.line, figures: [{ label: "Cards", value: wrap.stats.fines.count }, { label: "Fines owed", value: `₦${wrap.stats.fines.outstanding.toLocaleString("en-NG")}` }, { label: "Badges", value: `${wrap.stats.earnedBadges} / ${wrap.stats.totalBadges}` }] },
  ];
  const slide = slides[page];

  return (
    <Screen topInset>
      <PageTitle eyebrow={`${wrap.player.name}'s season`} title="Your wrap" />
      <View style={[styles.card, { borderColor: `${wrap.tier.metal}80` }]}>
        <Txt style={[text.eyebrow, { color: wrap.tier.bright }]}>Card {page + 1} of {slides.length}</Txt>
        <Txt style={styles.title}>{slide.title}</Txt>
        <Txt style={[text.body, styles.body]}>{slide.body}</Txt>
        <Figures items={slide.figures} />
      </View>
      <View style={styles.controls}>
        <Button label="Previous" variant="secondary" disabled={page === 0} onPress={() => setPage((n) => Math.max(0, n - 1))} />
        <Button label={page === slides.length - 1 ? "Back to profile" : "Next"} onPress={() => page === slides.length - 1 ? router.replace(`/player/${player.id}`) : setPage((n) => Math.min(slides.length - 1, n + 1))} />
      </View>
      <Group title="Achievements">
        {wrap.stats.badges.map((b) => <Row key={b.id}><Txt style={[text.semi, styles.flex]}>{b.title}</Txt><Txt style={[text.small, { color: b.earned ? colors.goldBright : colors.mist }]}>{b.earned ? "Unlocked" : "Still to come"}</Txt></Row>)}
      </Group>
      <Button label="Share my wrap" variant="gold" icon="share-outline" onPress={() => void Share.share({ title: `${player.name}'s Noisers Wrap`, message: `${wrapShareText(wrap)} ${SITE_URL}/wrap/${player.id}`, url: `${SITE_URL}/wrap/${player.id}` })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { minHeight: 290, justifyContent: "center", gap: space.md, marginBottom: space.md, padding: space.lg, borderRadius: 26, borderWidth: 1, backgroundColor: colors.inkRaised },
  title: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 42, color: colors.paper },
  body: { color: colors.paperDim, lineHeight: 23 },
  controls: { flexDirection: "row", gap: space.md, marginBottom: space.xl },
});
