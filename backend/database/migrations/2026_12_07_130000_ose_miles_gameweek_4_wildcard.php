<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Ose_miles fc (fnl team 2): a wildcard squad for gameweek 4 (Sunday 4), 55.7m of the 58.0m budget. */
    public function up(): void
    {
        $values = [
            // Shubby (GK), Ose Miles (DEF), Genesis (MID), George (MID), Yakmos (FWD), Omotunde Solomon (FWD)
            'starters' => json_encode([50, 14, 59, 58, 46, 34]),
            // King Jerry (DEF), Muyiwa Tender (DEF), Mansa Musa (FWD)
            'bench' => json_encode([13, 43, 62]),
            'captain_id' => 14,
            'vice_id' => 46,
            'chip' => 'wildcard',
            'transfers' => 0,
            'transfer_cost' => 0,
            'updated_at' => now(),
        ];
        $where = ['fnl_team_id' => 2, 'gameweek' => 4];

        // The team belongs to a manager who signed up in the app, so on a
        // fresh database there is nothing to patch — and the entry would
        // fail the foreign key.
        if (! DB::table('fnl_teams')->where('id', 2)->exists()) {
            return;
        }

        if (DB::table('fnl_entries')->where($where)->exists()) {
            DB::table('fnl_entries')->where($where)->update($values);
        } else {
            DB::table('fnl_entries')->insert($where + $values + ['created_at' => now()]);
        }
    }

    public function down(): void
    {
        DB::table('fnl_entries')->where(['fnl_team_id' => 2, 'gameweek' => 4])->delete();
    }
};
