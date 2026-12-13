<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const TARGET = 38;

    /** Bigzaza's league saves total becomes 38; the difference goes on his latest final match. */
    public function up(): void
    {
        $player = DB::table('players')->whereRaw('LOWER(name) LIKE ?', ['%bigzaza%'])->first();
        if (! $player) {
            return;
        }
        $id = (string) $player->id;

        $results = DB::table('league_results')->where('status', 'final')->orderByDesc('match_no')->get();
        $total = 0;
        foreach ($results as $r) {
            $saves = $r->saves ? json_decode($r->saves, true) : [];
            $total += (int) ($saves[$id] ?? 0);
        }
        $diff = self::TARGET - $total;
        if ($diff === 0 || $results->isEmpty()) {
            return;
        }

        // Latest final match he kept in, else the latest final match.
        $last = $results->first(fn ($r) => isset((json_decode($r->saves ?: '[]', true))[$id])) ?? $results->first();
        $saves = $last->saves ? json_decode($last->saves, true) : [];
        $saves[$id] = max(0, (int) ($saves[$id] ?? 0) + $diff);

        DB::table('league_results')->where('id', $last->id)->update([
            'saves' => json_encode((object) $saves),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
    }
};
