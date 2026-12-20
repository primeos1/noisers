<?php

namespace App\Console\Commands;

use App\Support\FnlReminders;
use App\Support\MatchDayReminders;
use Illuminate\Console\Command;

class NudgeMatchDays extends Command
{
    protected $signature = 'matchdays:nudge';

    protected $description = 'Send the day-before and six-hours-before nudges for upcoming match days';

    public function handle(): int
    {
        $sent = MatchDayReminders::run() + FnlReminders::run();
        $this->info($sent > 0 ? "Sent {$sent} reminder(s)." : 'No reminders due.');

        return self::SUCCESS;
    }
}
