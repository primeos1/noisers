<?php

namespace App\Support;

use App\Models\MatchDayEvent;
use App\Models\SentNotification;
use Carbon\CarbonImmutable;

/**
 * The match day nudges: a day ahead, then six hours before kick-off.
 *
 * Run every fifteen minutes. Each nudge only goes out once — a stable key is
 * written down when it fires, so a re-run (or a second scheduler) can't send
 * it twice.
 */
class MatchDayReminders
{
    /** How far ahead the first nudge goes, in hours. */
    public const DAY_AHEAD = 24;

    /** How far ahead the last nudge goes, in hours. */
    public const SIX_AHEAD = 6;

    /** The nudge names. */
    public const DAY = 'day';
    public const SIX = 'six';

    /**
     * Send whatever nudges are due. Returns how many went out.
     */
    public static function run(): int
    {
        $sent = 0;

        foreach (self::upcoming() as $event) {
            $sent += self::forMatchDay($event);
        }

        return $sent;
    }

    /**
     * The match days that haven't finished yet, soonest first.
     *
     * @return \Illuminate\Support\Collection<int, MatchDayEvent>
     */
    private static function upcoming()
    {
        return MatchDayEvent::query()
            ->where('status', '!=', 'ended')
            ->orderBy('created_at')
            ->get();
    }

    /**
     * How many nudges went out for one match day.
     */
    private static function forMatchDay(MatchDayEvent $event): int
    {
        $kickOff = self::kickOff($event);
        if ($kickOff === null) {
            return 0;
        }

        $hoursAway = now()->diffInHours($kickOff, false);

        // Past kick-off — nothing left to nudge about.
        if ($hoursAway <= 0) {
            return 0;
        }

        $which = match (true) {
            $hoursAway <= self::SIX_AHEAD => self::SIX,
            $hoursAway <= self::DAY_AHEAD => self::DAY,
            default => null,
        };

        if ($which === null) {
            return 0;
        }

        $key = "matchday:{$event->id}:{$which}";
        if (SentNotification::sent($key)) {
            return 0;
        }

        match ($which) {
            self::DAY => Notifications::matchDayTomorrow($event),
            self::SIX => Notifications::matchDayTonight($event),
        };

        SentNotification::mark($key);

        return 1;
    }

    /**
     * When a match day kicks off.
     *
     * Dates are stored as a label ("Wed 16 Dec") with no year, so the year
     * is worked out from today: the nearest one that hasn't passed. The
     * club's kick-off time is used when the date carries no time of its own.
     */
    public static function kickOff(MatchDayEvent $event): ?CarbonImmutable
    {
        $date = trim((string) $event->date);
        if ($date === '') {
            return null;
        }

        $day = self::resolveDate($date);
        if ($day === null) {
            return null;
        }

        return $day->setTimeFromTimeString((string) config('services.club.kick_off', '21:00'));
    }

    /**
     * The date a label points at.
     *
     * The label's day and month are what matter — the weekday in it is
     * derived from the date, and rolling the year forward would change it.
     * So the day and month are read out and the nearest date that hasn't
     * been and gone is used.
     */
    private static function resolveDate(string $date): ?CarbonImmutable
    {
        $timezone = MatchDaySchedule::TIMEZONE;
        $now = CarbonImmutable::now($timezone);

        // A full date (2026-12-16) needs no guessing.
        if (preg_match('/^\d{4}-\d{2}-\d{2}/', $date)) {
            try {
                return CarbonImmutable::parse($date, $timezone);
            } catch (\Throwable) {
                return null;
            }
        }

        // A label like "Wed 16 Dec" — take the day and the month from it.
        if (! preg_match('/(\d{1,2})\s+([A-Za-z]{3,})/', $date, $matches)) {
            return null;
        }

        $day = (int) $matches[1];
        $month = self::monthNumber($matches[2]);
        if ($month === null || $day < 1 || $day > 31) {
            return null;
        }

        // This year, and the year after if it's already been.
        foreach ([$now->year, $now->year + 1] as $year) {
            try {
                $candidate = CarbonImmutable::create($year, $month, $day, 0, 0, 0, $timezone);
            } catch (\Throwable) {
                return null;
            }
            if ($candidate->endOfDay()->gte($now)) {
                return $candidate;
            }
        }

        return null;
    }

    /**
     * The number of a month from its name, e.g. "Dec" is 12.
     */
    private static function monthNumber(string $name): ?int
    {
        $months = ['jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9, 'sept' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12];

        $key = strtolower(substr(trim($name), 0, 4));

        return $months[$key] ?? null;
    }
}
