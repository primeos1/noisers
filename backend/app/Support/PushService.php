<?php

namespace App\Support;

use App\Models\DeviceToken;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends push notifications through Expo's push service to every phone with
 * the app installed. Expo handles the APNs and FCM halves.
 */
class PushService
{
    private const URL = 'https://exp.host/--/api/v2/push/send';

    /**
     * Send one notification to the phones it is meant for.
     *
     * $data is carried through untouched and read by the app when the user
     * taps the notification, so it should hold a route the app can open.
     *
     * @param  string  $title  the bold line, e.g. "Matchday tonight"
     * @param  string  $body   the text below it
     * @param  array<string, mixed>  $data
     * @param  array<int, int>  $playerIds  only these players' phones (empty = everyone)
     */
    public static function send(string $title, string $body, array $data = [], array $playerIds = [], ?string $sound = 'default', ?string $channelId = null): void
    {
        $tokens = self::tokensFor($playerIds);
        if ($tokens === []) {
            return;
        }

        $messages = array_map(fn (string $token) => array_filter([
            'to' => $token,
            'title' => $title,
            'body' => $body,
            'data' => $data,
            'sound' => $sound,
            'channelId' => $channelId,
            'priority' => 'high',
            'contentAvailable' => true,
        ], fn ($v) => $v !== null), $tokens);

        // Expo takes up to 100 messages a request.
        foreach (array_chunk($messages, 100) as $chunk) {
            self::post($chunk);
        }
    }

    /**
     * The Expo push tokens worth sending to right now.
     *
     * @param  array<int, int>  $playerIds
     * @return array<int, string>
     */
    private static function tokensFor(array $playerIds): array
    {
        $query = DeviceToken::query();
        if ($playerIds !== []) {
            $query->whereIn('player_id', $playerIds);
        }

        return $query->pluck('token')->all();
    }

    /**
     * Remember a phone's token so the club can reach it. Called when the app
     * starts and whenever the token changes.
     *
     * @param  array<string, mixed>  $attributes
     */
    public static function register(array $attributes): void
    {
        $token = $attributes['token'] ?? null;
        if (! is_string($token) || ! str_starts_with($token, 'ExponentPushToken[')) {
            return;
        }

        DeviceToken::query()->updateOrCreate(
            ['token' => $token],
            [
                'player_id' => $attributes['player_id'] ?? null,
                'user_id' => $attributes['user_id'] ?? null,
                'platform' => $attributes['platform'] ?? 'unknown',
                'app_version' => $attributes['app_version'] ?? null,
                'last_seen_at' => now(),
            ],
        );
    }

    /**
     * Drop a token the app has stopped using (signed out, uninstalled).
     */
    public static function unregister(string $token): void
    {
        DeviceToken::query()->where('token', $token)->delete();
    }

    /**
     * Send to Expo and remember any token it says is dead, so a phone that
     * uninstalled the app stops being written to.
     *
     * @param  array<int, array<string, mixed>>  $messages
     */
    private static function post(array $messages): void
    {
        $access = config('services.expo.access_token');

        try {
            $response = Http::timeout(15)
                ->acceptJson()
                ->withHeaders(array_filter([
                    'Authorization' => $access ? 'Bearer '.$access : null,
                ]))
                ->post(self::URL, $messages);

            $tickets = $response->json('data', []);
            foreach ((array) $tickets as $index => $ticket) {
                if (($ticket['status'] ?? null) === 'error'
                    && ($ticket['details']['error'] ?? null) === 'DeviceNotRegistered') {
                    $token = $messages[$index]['to'] ?? null;
                    if (is_string($token)) {
                        DB::table('device_tokens')->where('token', $token)->delete();
                    }
                }
            }

            if ($response->failed()) {
                Log::warning('Expo push failed', ['status' => $response->status(), 'body' => $response->body()]);
            }
        } catch (\Throwable $e) {
            // A dead notification service should never break a save.
            Log::warning('Expo push threw', ['error' => $e->getMessage()]);
        }
    }
}
