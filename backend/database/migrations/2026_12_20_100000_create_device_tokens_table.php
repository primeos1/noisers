<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The push tokens of the phones that have the app, so the club can send
     * them match day reminders, goals and cards as they happen.
     */
    public function up(): void
    {
        Schema::create('device_tokens', function (Blueprint $table) {
            $table->id();
            // The Expo push token, e.g. ExponentPushToken[abc123].
            $table->string('token')->unique();
            // The squad player this phone belongs to, when it has picked one.
            $table->unsignedBigInteger('player_id')->nullable();
            // The signed-in staff member, when the phone is signed in.
            $table->unsignedBigInteger('user_id')->nullable();
            // iOS, android or web — the phone's platform.
            $table->string('platform', 20)->default('unknown');
            $table->string('app_version', 40)->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->foreign('player_id')->nullable()->references('id')->on('players')->nullOnDelete();
            $table->foreign('user_id')->nullable()->references('id')->on('users')->nullOnDelete();
            $table->index('player_id');
        });

        // Which match day nudges a match day has already had, so a moving
        // date doesn't send the same one twice.
        Schema::table('match_day_events', function (Blueprint $table) {
            $table->json('sent_reminders')->nullable()->after('venue');
        });
    }

    public function down(): void
    {
        Schema::table('match_day_events', function (Blueprint $table) {
            $table->dropColumn('sent_reminders');
        });
        Schema::dropIfExists('device_tokens');
    }
};
