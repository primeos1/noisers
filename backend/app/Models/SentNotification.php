<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A reminder that has already gone out, so it isn't sent twice.
 */
class SentNotification extends Model
{
    protected $fillable = ['key', 'sent_at'];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }

    /**
     * Whether a reminder with this key has already gone out.
     */
    public static function sent(string $key): bool
    {
        return static::query()->where('key', $key)->exists();
    }

    /**
     * Record that a reminder has gone out.
     */
    public static function mark(string $key): void
    {
        static::query()->firstOrCreate(['key' => $key], ['sent_at' => now()]);
    }
}
