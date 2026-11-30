<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $result = DB::table('league_results')->where('match_no', 23)->first();
        if (! $result || ! $result->events) {
            return;
        }

        $events = json_decode($result->events, true);
        if (! is_array($events) || ! isset($events['appeared']) || ! is_array($events['appeared'])) {
            return;
        }

        $events['appeared'] = array_values(array_filter(
            $events['appeared'],
            fn ($id) => ! in_array((int) $id, [32, 38], true),
        ));

        DB::table('league_results')->where('match_no', 23)->update([
            'events' => json_encode($events),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        $result = DB::table('league_results')->where('match_no', 23)->first();
        if (! $result || ! $result->events) {
            return;
        }

        $events = json_decode($result->events, true);
        if (! is_array($events)) {
            return;
        }

        $events['appeared'] = array_values(array_unique([
            ...($events['appeared'] ?? []),
            32,
            38,
        ]));

        DB::table('league_results')->where('match_no', 23)->update([
            'events' => json_encode($events),
            'updated_at' => now(),
        ]);
    }
};
