<?php

namespace App\Support;

use App\Models\MatchDayEvent;
use App\Models\Player;

/**
 * Notices out of what changed on a match day.
 *
 * Goals and cards are recorded inside the match day's own record, so the
 * only way to know about one is to compare the games as they were with the
 * games as they are now. Only what's new goes out — a goal that was already
 * on the sheet isn't announced twice, and one that was taken back is not
 * announced at all.
 *
 * The notices are collected rather than sent, so the caller can send them
 * once the save has been committed — a push should never hold a database
 * lock open while it talks to the network.
 */
class MatchDayNotifier
{
    /**
     * Compare the match day before and after a save and collect what came
     * up.
     *
     * @param  array<int, array<string, mixed>>  $previousGames  the games before the save
     * @return array<int, array<string, mixed>>  the notices to send
     */
    public static function collect(MatchDayEvent $event, array $previousGames): array
    {
        $notices = [];

        $before = self::indexGoals($previousGames);
        foreach (self::indexGoals($event->games ?? []) as $id => $goal) {
            if (isset($before[$id])) {
                continue;
            }
            $notice = self::goalNotice($event, $goal);
            if ($notice !== null) {
                $notices[] = $notice;
            }
        }

        $cardsBefore = self::indexCards($previousGames);
        foreach (self::indexCards($event->games ?? []) as $id => $card) {
            if (isset($cardsBefore[$id])) {
                continue;
            }
            $notice = self::cardNotice($event, $card);
            if ($notice !== null) {
                $notices[] = $notice;
            }
        }

        return $notices;
    }

    /**
     * Send the notices that were collected.
     *
     * @param  array<int, array<string, mixed>>  $notices
     */
    public static function send(array $notices): void
    {
        foreach ($notices as $notice) {
            PushService::send(
                $notice['title'],
                $notice['body'],
                $notice['data'] ?? [],
                [],
                $notice['sound'] ?? 'default',
                $notice['channelId'] ?? null,
            );
        }
    }

    /**
     * A match day that has just started: the teams are being picked.
     */
    public static function started(MatchDayEvent $event): void
    {
        $where = $event->venue ? " at {$event->venue}" : '';
        PushService::send(
            "{$event->title} is live",
            "Kick off{$where}. Teams are being picked now — check the match sheet.",
            ['type' => 'matchday_started', 'matchDayId' => $event->id, 'title' => $event->title],
        );
    }

    /**
     * A match day that has just ended: results and awards are up.
     */
    public static function ended(MatchDayEvent $event): void
    {
        PushService::send(
            "{$event->title} has ended",
            'Results and awards are up. See who made the team of the week.',
            ['type' => 'matchday_ended', 'matchDayId' => $event->id],
        );
    }

    /**
     * A goal scored on the league site.
     *
     * @param  array<string, mixed>  $goal
     */
    public static function leagueGoal(array $goal): void
    {
        $playerId = $goal['player_id'] ?? null;
        $player = $playerId ? Player::find((int) $playerId) : null;
        if (! $player) {
            return;
        }

        $first = explode(' ', trim($player->name))[0];
        $ownGoal = (bool) ($goal['own_goal'] ?? false);

        PushService::send(
            $ownGoal ? 'Own goal' : 'GOAL! 🎉',
            $ownGoal
                ? "{$first} put one into their own net."
                : "{$first} scores in the league.",
            ['type' => 'goal', 'title' => 'League'],
            [],
            'default',
            'goals',
        );
    }

    /**
     * A goal that was just scored.
     *
     * @param  array<string, mixed>  $goal
     * @return array<string, mixed>|null
     */
    private static function goalNotice(MatchDayEvent $event, array $goal): ?array
    {
        $name = self::participantName($event, $goal['playerId'] ?? null);
        if ($name === null) {
            return null;
        }

        $ownGoal = (bool) ($goal['ownGoal'] ?? false);
        $minute = (int) ($goal['minute'] ?? 0);
        $body = $ownGoal
            ? "{$name} put one into their own net — {$minute}'."
            : "{$name} scores — {$minute}'.";

        return [
            'title' => $ownGoal ? 'Own goal' : 'GOAL! 🎉',
            'body' => $body,
            'data' => ['type' => 'goal', 'matchDayId' => $event->id, 'title' => $event->title],
            'channelId' => 'goals',
        ];
    }

    /**
     * A card that was just shown.
     *
     * @param  array<string, mixed>  $card
     * @return array<string, mixed>|null
     */
    private static function cardNotice(MatchDayEvent $event, array $card): ?array
    {
        $name = self::participantName($event, $card['playerId'] ?? null);
        if ($name === null) {
            return null;
        }

        $type = ($card['type'] ?? 'yellow') === 'red' ? 'red' : 'yellow';
        $minute = (int) ($card['minute'] ?? 0);
        $label = $type === 'red' ? 'Red card' : 'Yellow card';
        $reason = $card['reason'] ?? null;

        $body = $reason
            ? "{$name} — {$label} ({$reason}), {$minute}'."
            : "{$name} — {$label}, {$minute}'.";

        return [
            'title' => $label,
            'body' => $body,
            'data' => ['type' => 'card', 'matchDayId' => $event->id, 'title' => $event->title],
            'channelId' => 'cards',
        ];
    }

    /**
     * Every goal in a set of games, keyed by its id.
     *
     * @param  array<int, array<string, mixed>>  $games
     * @return array<string, array<string, mixed>>
     */
    private static function indexGoals(array $games): array
    {
        $out = [];
        foreach ($games as $game) {
            foreach ($game['goals'] ?? [] as $goal) {
                $id = $goal['id'] ?? null;
                if ($id !== null) {
                    $out[(string) $id] = $goal;
                }
            }
        }

        return $out;
    }

    /**
     * Every card in a set of games, keyed by its id.
     *
     * @param  array<int, array<string, mixed>>  $games
     * @return array<string, array<string, mixed>>
     */
    private static function indexCards(array $games): array
    {
        $out = [];
        foreach ($games as $game) {
            foreach ($game['cards'] ?? [] as $card) {
                $id = $card['id'] ?? null;
                if ($id !== null) {
                    $out[(string) $id] = $card;
                }
            }
        }

        return $out;
    }

    /**
     * The name of whoever the record points at — a squad player or a guest.
     */
    private static function participantName(MatchDayEvent $event, mixed $id): ?string
    {
        if ($id === null) {
            return null;
        }

        if (is_numeric($id)) {
            $player = Player::find((int) $id);

            return $player ? explode(' ', trim($player->name))[0] : null;
        }

        foreach ($event->guests ?? [] as $guest) {
            if (($guest['id'] ?? null) === $id) {
                return explode(' ', trim((string) ($guest['name'] ?? '')))[0] ?: null;
            }
        }

        return null;
    }
}
