<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Ose_miles fc gameweek 4 wildcard: Rozay (20) in for Yakmos (46); Genesis (59) is vice-captain. */
    public function up(): void
    {
        DB::table('fnl_entries')->where(['fnl_team_id' => 2, 'gameweek' => 4])->update([
            'starters' => json_encode([50, 14, 59, 58, 20, 34]),
            'vice_id' => 59,
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('fnl_entries')->where(['fnl_team_id' => 2, 'gameweek' => 4])->update([
            'starters' => json_encode([50, 14, 59, 58, 46, 34]),
            'vice_id' => 46,
            'updated_at' => now(),
        ]);
    }
};
