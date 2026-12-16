<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('match_day_events', function (Blueprint $table) {
            $table->foreignId('player_of_week_override_id')->nullable()->constrained('players')->nullOnDelete();
        });

        // Week numbers are assigned by creation order, two match days per week.
        $weekTenIds = DB::table('match_day_events')
            ->orderBy('created_at')->orderBy('id')
            ->skip(18)->take(2)->pluck('id');
        $samidoId = DB::table('players')->whereRaw('LOWER(name) = ?', ['samido'])->value('id');

        if ($weekTenIds->isNotEmpty() && $samidoId !== null) {
            DB::table('match_day_events')->whereIn('id', $weekTenIds)->update([
                'player_of_week_override_id' => $samidoId,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('match_day_events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('player_of_week_override_id');
        });
    }
};
