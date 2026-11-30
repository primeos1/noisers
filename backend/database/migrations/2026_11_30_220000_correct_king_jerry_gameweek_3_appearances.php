<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const MATCHES = [21, 24, 26];

    public function up(): void
    {
        foreach (self::MATCHES as $matchNo) {
            $this->updateAppearance($matchNo, true);
        }
    }

    public function down(): void
    {
        foreach (self::MATCHES as $matchNo) {
            $this->updateAppearance($matchNo, false);
        }
    }

    private function updateAppearance(int $matchNo, bool $add): void
    {
        $result = DB::table('league_results')->where('match_no', $matchNo)->first();
        if (! $result || ! $result->events) {
            return;
        }

        $events = json_decode($result->events, true);
        if (! is_array($events) || ! isset($events['appeared']) || ! is_array($events['appeared'])) {
            return;
        }

        $appeared = array_values(array_map('intval', $events['appeared']));
        $events['appeared'] = $add
            ? array_values(array_unique([...$appeared, 13]))
            : array_values(array_filter($appeared, fn ($id) => $id !== 13));

        DB::table('league_results')->where('match_no', $matchNo)->update([
            'events' => json_encode($events),
            'updated_at' => now(),
        ]);
    }
};
