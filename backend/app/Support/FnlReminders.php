<?php

namespace App\Support;

use App\Models\SentNotification;
use App\Support\Fnl as Fantasy;

/**
 * The fantasy league's deadline nudge: the afternoon before the gameweek
 * locks, so managers set their squads in good time.
 */
class FnlReminders
{
    /**
     * Send the nudge if the deadline is tomorrow. Returns how many went out.
     */
    public static function run(): int
    {
        $gameweek = Fantasy::openGameweek();
        if ($gameweek === null) {
            return 0;
        }

        $key = "fnl:{$gameweek}";
        if (SentNotification::sent($key)) {
            return 0;
        }

        $deadline = Fantasy::deadline($gameweek);

        // The afternoon before the deadline — not the night before, and not
        // so close to the deadline that there's no time left.
        $sendFrom = $deadline->subDay()->setTime(14, 0);
        if (now()->lt($sendFrom)) {
            return 0;
        }

        Notifications::fnlDeadline($gameweek, $deadline->format('D j M \a\t H:i'));
        SentNotification::mark($key);

        return 1;
    }
}
