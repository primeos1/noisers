<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Ose_miles fc gameweek 4: Mansa Musa (62) starts, Omotunde Solomon (34) goes to the bench. */
    public function up(): void
    {
        DB::table('fnl_entries')->where(['fnl_team_id' => 2, 'gameweek' => 4])->update([
            'starters' => json_encode([50, 14, 59, 58, 20, 62]),
            'bench' => json_encode([13, 43, 34]),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('fnl_entries')->where(['fnl_team_id' => 2, 'gameweek' => 4])->update([
            'starters' => json_encode([50, 14, 59, 58, 20, 34]),
            'bench' => json_encode([13, 43, 62]),
            'updated_at' => now(),
        ]);
    }
};
