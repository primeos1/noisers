<?php

namespace App\Console\Commands;

use App\Support\MatchDayFinalizer;
use Illuminate\Console\Command;

class RebuildOrphanedVale extends Command
{
    protected $signature = 'vale:rebuild-orphaned';

    protected $description = 'Rebuild The Vale awards if they show a match day that has been deleted';

    public function handle(): int
    {
        $this->info(MatchDayFinalizer::rebuildOrphanedVale()
            ? 'The Vale showed a deleted match day; rebuilt from the latest ended match day.'
            : 'The Vale is fine; nothing changed.');

        return self::SUCCESS;
    }
}
