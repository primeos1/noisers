<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * One-off move of the database to TiDB Cloud (the "tidb" connection).
 * Does nothing unless COPY_TO_TIDB=1, never writes to the source, and fails
 * (so the deploy stops) if any table's row count differs afterwards.
 */
class CopyToTidb extends Command
{
    protected $signature = 'db:copy-to-tidb';

    protected $description = 'Create the schema on TiDB and copy every table from the default connection';

    public function handle(): int
    {
        if (! config('database.copy_to_tidb')) {
            $this->info('COPY_TO_TIDB is not set, skipping.');

            return self::SUCCESS;
        }

        $source = config('database.default');
        if ($source === 'tidb') {
            $this->error('The default connection is already tidb; nothing to copy from.');

            return self::FAILURE;
        }

        // Some migrations also seed rows that reference data an empty database
        // doesn't have yet; the copy below replaces all rows, so skip FK checks.
        DB::connection('tidb')->statement('SET foreign_key_checks = 0');

        $this->info("Creating schema on tidb (source: {$source})");
        $this->call('migrate', ['--database' => 'tidb', '--force' => true]);

        $from = DB::connection($source);
        $to = DB::connection('tidb');
        $tables = array_column(Schema::connection($source)->getTables(), 'name');

        Schema::connection('tidb')->disableForeignKeyConstraints();
        try {
            foreach ($tables as $table) {
                $to->table($table)->truncate();
                $batch = [];
                foreach ($from->table($table)->cursor() as $row) {
                    $batch[] = (array) $row;
                    if (count($batch) >= 500) {
                        $to->table($table)->insert($batch);
                        $batch = [];
                    }
                }
                if ($batch) {
                    $to->table($table)->insert($batch);
                }
            }
        } finally {
            Schema::connection('tidb')->enableForeignKeyConstraints();
        }

        $bad = 0;
        foreach ($tables as $table) {
            $a = $from->table($table)->count();
            $b = $to->table($table)->count();
            $this->line(sprintf('%-40s %6d -> %6d %s', $table, $a, $b, $a === $b ? 'ok' : 'MISMATCH'));
            $bad += $a === $b ? 0 : 1;
        }

        return $bad ? self::FAILURE : self::SUCCESS;
    }
}
