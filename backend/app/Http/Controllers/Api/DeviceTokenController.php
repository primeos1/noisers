<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClubSetting;
use App\Support\PushService;
use Illuminate\Http\Request;

/**
 * Lets the app tell the club which phones it runs on, so match day
 * reminders, goals and cards can reach them.
 *
 * Players reach the app with the squad passcode and have no account, so the
 * passcode is what ties a phone to a player; staff are tied by their token.
 */
class DeviceTokenController extends Controller
{
    /**
     * Remember this phone's Expo push token.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'max:255'],
            'player_id' => ['nullable', 'integer', 'exists:players,id'],
            'passcode' => ['nullable', 'string', 'max:64'],
            'platform' => ['nullable', 'string', 'in:ios,android,web'],
            'app_version' => ['nullable', 'string', 'max:40'],
        ]);

        $user = $request->user();

        // A player claiming an identity has to show the squad passcode.
        if (! $user && ($validated['player_id'] ?? null) !== null) {
            $passcode = $validated['passcode'] ?? null;
            if (! is_string($passcode) || ! ClubSetting::current()->checkPlayerPasscode($passcode)) {
                return response()->json(['message' => 'That passcode isn’t right.'], 422);
            }
        }

        PushService::register([
            'token' => $validated['token'],
            'player_id' => $validated['player_id'] ?? null,
            'user_id' => $user?->id,
            'platform' => $validated['platform'] ?? 'unknown',
            'app_version' => $validated['app_version'] ?? null,
        ]);

        return response()->noContent();
    }

    /**
     * Stop sending to this phone — after a sign-out or a profile delete.
     */
    public function destroy(Request $request)
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'max:255'],
        ]);

        PushService::unregister($validated['token']);

        return response()->noContent();
    }
}
