<?php

namespace App\Support;

use App\Models\MatchDayEvent;

/**
 * The club's standing notifications — the match day nudges and the day's
 * own news. Goals and cards go out through MatchDayNotifier, which works
 * out what changed on the match day.
 */
class Notifications
{
    /** A day to the match day: the nudge that gets people to confirm. */
    public static function matchDayTomorrow(MatchDayEvent $event): void
    {
        PushService::send(
            "{$event->title} tomorrow",
            "Kicks off {$event->date}. Are you in?",
            ['type' => 'matchday_tomorrow', 'matchDayId' => $event->id, 'title' => $event->title],
        );
    }

    /** Six hours out — the last reminder before people head to the pitch. */
    public static function matchDayTonight(MatchDayEvent $event): void
    {
        $where = $event->venue ? " at {$event->venue}" : '';
        PushService::send(
            "{$event->title} in 6 hours",
            "Kicks off{$where} — {$event->date}. Get ready.",
            ['type' => 'matchday_tonight', 'matchDayId' => $event->id, 'title' => $event->title],
        );
    }

    /** A player was absent. */
    public static function playerAbsent(string $playerName, ?string $reason): void
    {
        $body = $reason
            ? "{$playerName} is out — {$reason}."
            : "{$playerName} is out for the next session.";

        PushService::send('Absent', $body, ['type' => 'player_absent']);
    }

    /** The FNL gameweek deadline is closing. */
    public static function fnlDeadline(int $gameweek, string $at): void
    {
        PushService::send(
            "Gameweek {$gameweek} closes at {$at}",
            'Set your starters and captain before the deadline or the points are lost.',
            ['type' => 'fnl_deadline', 'gameweek' => $gameweek],
        );
    }
}
