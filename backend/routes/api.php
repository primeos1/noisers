<?php

use App\Http\Controllers\Api\AssistEventController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CardController;
use App\Http\Controllers\Api\ClubSettingController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DeviceTokenController;
use App\Http\Controllers\Api\ExecutiveController;
use App\Http\Controllers\Api\FixtureController;
use App\Http\Controllers\Api\GalleryImageController;
use App\Http\Controllers\Api\GoalEventController;
use App\Http\Controllers\Api\HighlightController;
use App\Http\Controllers\Api\HomeContentController;
use App\Http\Controllers\Api\HomeStatController;
use App\Http\Controllers\Api\LeagueController;
use App\Http\Controllers\Api\LeagueGameController;
use App\Http\Controllers\Api\FnlController;
use App\Http\Controllers\Api\MatchDayEventController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\NoisersController;
use App\Http\Controllers\Api\PlayerAbsenceController;
use App\Http\Controllers\Api\PlayerController;
use App\Http\Controllers\Api\RandomizedTeamController;
use App\Http\Controllers\Api\SeasonController;
use App\Http\Controllers\Api\TrainingSessionController;
use App\Http\Controllers\Api\ValeContentController;
use Illuminate\Support\Facades\Route;

// Public — powers the marketing site (squad, fixtures, results, seasons).
// Bound by database id — shirt numbers can repeat, so they're display-only.
Route::get('/players', [PlayerController::class, 'index']);
Route::get('/players/{player}', [PlayerController::class, 'show']);

Route::get('/seasons', [SeasonController::class, 'index']);
Route::get('/seasons/{season}', [SeasonController::class, 'show']);

Route::get('/fixtures', [FixtureController::class, 'index']);
Route::get('/fixtures/{fixture}', [FixtureController::class, 'show']);

Route::get('/goal-events', [GoalEventController::class, 'index']);
Route::get('/assist-events', [AssistEventController::class, 'index']);

// Disciplinary cards and fines � public read (the player portal signs in
// with a shared passcode, not a token), committee/admin write below.
Route::get('/cards', [CardController::class, 'index']);
Route::get('/cards/{card}', [CardController::class, 'show']);

// Club-wide fine amounts and match defaults — public read, admin write below.
Route::get('/settings', [ClubSettingController::class, 'show']);

// Match Day events — public read (powers the "latest match day" teasers),
// committee/admin write below.
Route::get('/match-day-events', [MatchDayEventController::class, 'index']);
Route::get('/match-day-events/{matchDayEvent}/team-of-week', [MatchDayEventController::class, 'teamOfWeek']);

// Site content CMS — public read, committee/admin write below.
Route::get('/home-content', [HomeContentController::class, 'show']);
Route::get('/vale-content', [ValeContentController::class, 'show']);
Route::get('/highlights', [HighlightController::class, 'index']);
Route::get('/executives', [ExecutiveController::class, 'index']);

// Who's injured, travelling or suspended — public read, committee write below.
Route::get('/player-absences', [PlayerAbsenceController::class, 'index']);

// Noisers — the club blog, written on read from match days, cards and absences.
Route::get('/noisers', [NoisersController::class, 'index']);

// The Noisers League (league.noisersfc.com) — public read, committee write below.
Route::get('/league', [LeagueController::class, 'show']);
// The league's predictor and fantasy games: public leaderboards, picks gated by passcode + PIN.
Route::get('/league/game', [LeagueGameController::class, 'show']);
Route::post('/league/game/login', [LeagueGameController::class, 'login'])->middleware('throttle:10,1');
Route::put('/league/game/predictions', [LeagueGameController::class, 'savePredictions'])->middleware('throttle:30,1');
// FNL, the Fantasy Noisers League: public standings, squads gated by the same passcode + PIN.
Route::get('/fnl', [FnlController::class, 'show']);
Route::post('/fnl/me', [FnlController::class, 'me'])->middleware('throttle:30,1');
Route::put('/fnl/team', [FnlController::class, 'saveTeam'])->middleware('throttle:30,1');
Route::put('/fnl/entry', [FnlController::class, 'saveEntry'])->middleware('throttle:60,1');
Route::post('/fnl/leagues', [FnlController::class, 'createLeague'])->middleware('throttle:10,1');
Route::post('/fnl/leagues/join', [FnlController::class, 'joinLeague'])->middleware('throttle:10,1');
Route::post('/fnl/leagues/{fnlLeague}/leave', [FnlController::class, 'leaveLeague'])->middleware('throttle:10,1');


// The app's push token: which phones the club can reach. Players prove
// themselves with the squad passcode; staff with their Sanctum token.
Route::post('/device-token', [DeviceTokenController::class, 'store'])->middleware('throttle:30,1');
Route::delete('/device-token', [DeviceTokenController::class, 'destroy'])->middleware('throttle:30,1');

// Auth
Route::post('/login', [AuthController::class, 'login']);
// Squad passcode for the player portal — throttled so it can't be guessed.
Route::post('/player-login', [ClubSettingController::class, 'checkPasscode'])->middleware('throttle:10,1');
// Public squad sign-up (the /join link) — same passcode, tighter throttle.
Route::post('/players/join', [PlayerController::class, 'join'])->middleware('throttle:5,1');
// A player editing their own profile and photo — the same passcode gate as
// /join, or a committee token. POST because it may carry a file.
Route::post('/players/{player}/profile', [PlayerController::class, 'updateProfile'])->middleware('throttle:10,1');
// ...and deleting it, which the App Store requires be possible in-app.
Route::post('/players/{player}/profile/delete', [PlayerController::class, 'destroyProfile'])->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::put('/user/password', [AuthController::class, 'updatePassword'])->middleware('throttle:5,1');


    Route::get('/dashboard', [DashboardController::class, 'index']);

    Route::put('/settings', [ClubSettingController::class, 'update']);
    Route::get('/settings/passcode', [ClubSettingController::class, 'passcode']);
    Route::put('/settings/passcode', [ClubSettingController::class, 'updatePasscode']);

    // Writes for the public-facing entities (public reads stay above, no auth).
    Route::post('/players', [PlayerController::class, 'store']);
    Route::put('/players/{player}', [PlayerController::class, 'update']);
    Route::delete('/players/{player}', [PlayerController::class, 'destroy']);

    Route::post('/seasons', [SeasonController::class, 'store']);
    Route::put('/seasons/{season}', [SeasonController::class, 'update']);
    Route::delete('/seasons/{season}', [SeasonController::class, 'destroy']);

    Route::post('/fixtures', [FixtureController::class, 'store']);
    Route::put('/fixtures/{fixture}', [FixtureController::class, 'update']);
    Route::delete('/fixtures/{fixture}', [FixtureController::class, 'destroy']);

    Route::post('/goal-events', [GoalEventController::class, 'store']);
    Route::put('/goal-events/{goalEvent}', [GoalEventController::class, 'update']);
    Route::delete('/goal-events/{goalEvent}', [GoalEventController::class, 'destroy']);

    Route::post('/assist-events', [AssistEventController::class, 'store']);
    Route::put('/assist-events/{assistEvent}', [AssistEventController::class, 'update']);
    Route::delete('/assist-events/{assistEvent}', [AssistEventController::class, 'destroy']);

    // Internal-only: card writes, training, and the team randomizer.
    Route::post('/cards/payments', [CardController::class, 'pay']);
    Route::apiResource('cards', CardController::class)->except(['index', 'show']);

    Route::post('/match-day-events', [MatchDayEventController::class, 'store']);
    Route::put('/match-day-events/{matchDayEvent}', [MatchDayEventController::class, 'update']);
    Route::delete('/match-day-events/{matchDayEvent}', [MatchDayEventController::class, 'destroy']);

    Route::get('/media', [MediaController::class, 'index']);
    Route::post('/media', [MediaController::class, 'store']);
    Route::delete('/media/{media}', [MediaController::class, 'destroy']);

    Route::put('/home-content', [HomeContentController::class, 'update']);
    Route::post('/home-stats', [HomeStatController::class, 'store']);
    Route::put('/home-stats/{homeStat}', [HomeStatController::class, 'update']);
    Route::delete('/home-stats/{homeStat}', [HomeStatController::class, 'destroy']);

    Route::post('/gallery-images', [GalleryImageController::class, 'store']);
    Route::put('/gallery-images/{galleryImage}', [GalleryImageController::class, 'update']);
    Route::delete('/gallery-images/{galleryImage}', [GalleryImageController::class, 'destroy']);

    Route::put('/vale-content', [ValeContentController::class, 'update']);

    Route::post('/highlights', [HighlightController::class, 'store']);
    Route::put('/highlights/{highlight}', [HighlightController::class, 'update']);
    Route::delete('/highlights/{highlight}', [HighlightController::class, 'destroy']);

    Route::post('/executives', [ExecutiveController::class, 'store']);
    Route::put('/executives/order', [ExecutiveController::class, 'reorder']);
    Route::put('/executives/{executive}', [ExecutiveController::class, 'update']);
    Route::delete('/executives/{executive}', [ExecutiveController::class, 'destroy']);

    Route::post('/player-absences', [PlayerAbsenceController::class, 'store']);
    Route::put('/player-absences/{playerAbsence}', [PlayerAbsenceController::class, 'update']);
    Route::delete('/player-absences/{playerAbsence}', [PlayerAbsenceController::class, 'destroy']);

    Route::delete('/league/game/pins/{player}', [LeagueGameController::class, 'resetPin']);
    Route::put('/league/entrants', [LeagueController::class, 'updateEntrants']);
    Route::post('/league/draw', [LeagueController::class, 'scheduleDraw']);
    Route::delete('/league/draw', [LeagueController::class, 'cancelDraw']);
    Route::put('/league/matchday', [LeagueController::class, 'updateMatchday']);
    Route::put('/league/matches/{matchNo}', [LeagueController::class, 'updateMatch'])->whereNumber('matchNo');
    Route::post('/league/matches/{matchNo}/goals', [LeagueController::class, 'storeGoal'])->whereNumber('matchNo');
    Route::delete('/league/goals/{goal}', [LeagueController::class, 'destroyGoal']);

    Route::apiResource('training-sessions', TrainingSessionController::class);

    Route::get('/randomized-teams', [RandomizedTeamController::class, 'index']);
    Route::post('/randomized-teams', [RandomizedTeamController::class, 'store']);
    Route::get('/randomized-teams/{randomizedTeam}', [RandomizedTeamController::class, 'show']);
    Route::delete('/randomized-teams/{randomizedTeam}', [RandomizedTeamController::class, 'destroy']);
});
