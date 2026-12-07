<?php

use App\Support\LeagueMatchDaySync;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Kelvin Ali, Emeka, Bigbanty, Kelly, Osaze, Buchi, Adrian: did not play Sunday 4. */
    private const PLAYERS = [22, 28, 55, 56, 64, 70, 71];

    private const NIGHT = 4;

    public function up(): void
    {
        $ids = self::PLAYERS;
        $matches = LeagueMatchDaySync::matchNumbers(self::NIGHT);

        // League tables (these drive FNL points and league stats).
        foreach (DB::table('league_results')->whereIn('match_no', $matches)->get() as $result) {
            $update = [];
            $events = $result->events ? json_decode($result->events, true) : null;
            if (is_array($events)) {
                $events['appeared'] = array_values(array_diff(array_map('intval', $events['appeared'] ?? []), $ids));
                $events['cards'] = array_values(array_filter($events['cards'] ?? [], fn ($c) => ! in_array((int) ($c['playerId'] ?? 0), $ids, true)));
                $events['penaltyMisses'] = array_values(array_diff(array_map('intval', $events['penaltyMisses'] ?? []), $ids));
                $events['penaltySaves'] = (object) array_diff_key((array) ($events['penaltySaves'] ?? []), array_flip($ids));
                $update['events'] = json_encode($events);
            }
            $saves = $result->saves ? json_decode($result->saves, true) : null;
            if (is_array($saves)) {
                $update['saves'] = json_encode((object) array_diff_key($saves, array_flip($ids)));
            }
            if ($update) {
                DB::table('league_results')->where('id', $result->id)->update($update + ['updated_at' => now()]);
            }
        }

        DB::table('league_goals')->whereIn('match_no', $matches)->whereIn('player_id', $ids)->update(['player_id' => null]);
        DB::table('league_goals')->whereIn('match_no', $matches)->whereIn('assist_player_id', $ids)->update(['assist_player_id' => null]);

        // The Sunday 4 match day itself, so a later save there doesn't bring them back.
        foreach (DB::table('match_day_events')->get() as $event) {
            if (LeagueMatchDaySync::nightFor($event->date) !== self::NIGHT) {
                continue;
            }
            $games = json_decode($event->games, true);
            if (! is_array($games)) {
                continue;
            }
            $has = fn ($v) => in_array((int) $v, $ids, true);
            foreach ($games as &$game) {
                foreach ($game['teams'] ?? [] as $i => $team) {
                    $game['teams'][$i]['players'] = array_values(array_filter($team['players'] ?? [], fn ($p) => ! $has($p)));
                }
                $game['goals'] = array_values(array_filter($game['goals'] ?? [], fn ($g) => ! $has($g['playerId'] ?? 0)));
                foreach ($game['goals'] as $i => $g) {
                    if ($has($g['assistPlayerId'] ?? 0)) {
                        $game['goals'][$i]['assistPlayerId'] = null;
                    }
                }
                foreach (['cards', 'saves', 'penaltyMisses'] as $key) {
                    if (isset($game[$key])) {
                        $game[$key] = array_values(array_filter($game[$key], fn ($x) => ! $has($x['playerId'] ?? 0)));
                    }
                }
            }
            unset($game);
            DB::table('match_day_events')->where('id', $event->id)->update(['games' => json_encode($games), 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        // Removed stats can't be reconstructed.
    }
};
