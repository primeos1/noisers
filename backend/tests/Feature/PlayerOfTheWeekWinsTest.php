<?php

namespace Tests\Feature;

use App\Models\MatchDayEvent;
use App\Models\Player;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlayerOfTheWeekWinsTest extends TestCase
{
    use RefreshDatabase;

    private function playMatchDay(string $id, Player $scorer, Player $other, string $date = 'Sun 28 Sept', int $goals = 1): void
    {
        $this->postJson('/api/match-day-events', [
            'id' => $id,
            'venue' => 'Pitch 2',
            'date' => $date,
            'status' => 'live',
            'present_players' => [],
            'guests' => [],
            'groups' => [],
            'games' => [],
        ])->assertCreated();

        $this->putJson("/api/match-day-events/{$id}", [
            'games' => [[
                'id' => 'g1',
                'status' => 'finished',
                'teams' => [
                    ['name' => 'Reds', 'players' => [$scorer->id]],
                    ['name' => 'Blues', 'players' => [$other->id]],
                ],
                'goals' => array_map(
                    fn ($n) => ['id' => "goal{$n}", 'teamIndex' => 0, 'playerId' => $scorer->id],
                    range(1, $goals),
                ),
                'cards' => [],
            ]],
        ])->assertOk();

        $this->putJson("/api/match-day-events/{$id}", ['status' => 'ended'])->assertOk();
    }

    public function test_an_older_match_day_shows_its_own_awards_not_the_latest(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $ace = Player::factory()->create(['position' => 'FWD']);
        $rival = Player::factory()->create(['position' => 'FWD']);

        // Week 1 is Matchday 1 and 2, both won by the ace; week 2 is the
        // rival's Matchday 3 and 4.
        $this->playMatchDay('md1', $ace, $rival, 'Wed 24 Sept');
        $this->playMatchDay('md2', $ace, $rival, 'Sun 28 Sept');
        $this->playMatchDay('md3', $rival, $ace, 'Wed 1 Oct');

        // Like a gameweek, week 2 has no team or player until both its match
        // days are done — but Matchday 3 has its own.
        $this->getJson('/api/match-day-events/md3/team-of-week')
            ->assertJsonPath('data.complete', false)
            ->assertJsonPath('data.lineupPlayerIds', [])
            ->assertJsonPath('data.playerOfWeek', null)
            ->assertJsonPath('data.matchDays.0.playerOfMatchDay.playerId', $rival->id);
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.teamOfTheWeek.lineupPlayerIds', [])
            ->assertJsonPath('data.playerOfTheWeek.playerId', null);

        $this->playMatchDay('md4', $rival, $ace, 'Sun 5 Oct');
        $this->getJson('/api/vale-content')->assertJsonPath('data.playerOfTheWeek.playerId', $rival->id);

        $this->getJson('/api/match-day-events/md1/team-of-week')
            ->assertJsonPath('data.title', 'Week 1')
            ->assertJsonPath('data.complete', true)
            ->assertJsonPath('data.lineup.0.playerId', $ace->id)
            ->assertJsonPath('data.awards.playerOfTheWeek.playerId', $ace->id)
            ->assertJsonPath('data.awards.weeklyLeaders.topScorer.playerId', $ace->id)
            // The leaders count the whole week: a goal on each of its two match days.
            ->assertJsonPath('data.awards.weeklyLeaders.topScorer.value', 2);
        $this->getJson('/api/match-day-events/md3/team-of-week')
            ->assertJsonPath('data.title', 'Week 2')
            ->assertJsonPath('data.awards.playerOfTheWeek.playerId', $rival->id);

        // Looking back never rewrites the saved Vale.
        $this->getJson('/api/vale-content')->assertJsonPath('data.playerOfTheWeek.playerId', $rival->id);
    }

    /**
     * @param  array<int, int>  $reds
     * @param  array<int, int>  $blues
     * @param  array<int, array{0: int, 1: ?int}>  $redGoals  [scorer, assister]
     */
    private function playWeekDay(string $id, string $date, array $reds, array $blues, array $redGoals): void
    {
        $this->postJson('/api/match-day-events', [
            'id' => $id, 'venue' => 'Pitch 2', 'date' => $date, 'status' => 'live',
            'present_players' => [], 'guests' => [], 'groups' => [], 'games' => [],
        ])->assertCreated();
        $this->putJson("/api/match-day-events/{$id}", [
            'status' => 'ended',
            'games' => [[
                'id' => 'g1',
                'status' => 'finished',
                'teams' => [['name' => 'Reds', 'players' => $reds], ['name' => 'Blues', 'players' => $blues]],
                'goals' => array_map(fn ($g, $n) => [
                    'id' => "goal{$n}", 'teamIndex' => 0, 'playerId' => $g[0], 'assistPlayerId' => $g[1],
                ], $redGoals, array_keys($redGoals)),
                'cards' => [],
            ]],
        ])->assertOk();
    }

    public function test_the_team_of_the_week_is_the_best_six_across_wednesday_and_sunday(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $make = fn ($position) => Player::factory()->create(['position' => $position, 'secondary_position' => null])->id;
        [$gk, $def1, $def2, $def3, $mid1, $mid2, $fwd1, $fwd2, $fwd3] =
            [$make('GK'), $make('DEF'), $make('DEF'), $make('DEF'), $make('MID'), $make('MID'), $make('FWD'), $make('FWD'), $make('FWD')];

        // Wednesday: the Reds win 2–0, mid1 setting up both of fwd1's goals.
        Carbon::setTestNow('2026-09-30 19:00');
        $this->playWeekDay('wed', 'Wed 30 Sept', [$gk, $def1, $mid1, $fwd1], [$def2, $def3, $mid2, $fwd2, $fwd3], [[$fwd1, $mid1], [$fwd1, $mid1]]);
        // Sunday: def2 and fwd2 make up for it with a 1–0 win.
        Carbon::setTestNow('2026-10-04 10:00');
        $this->playWeekDay('sun', 'Sun 4 Oct', [$def2, $fwd2], [$def3, $fwd3], [[$fwd2, null]]);

        // Picked from all participants on points added up over the week.
        $six = [$gk, $def1, $def2, $mid1, $fwd1, $fwd2];
        foreach (['wed', 'sun'] as $id) {
            $team = $this->getJson("/api/match-day-events/{$id}/team-of-week")
                ->assertJsonPath('data.week', 1)
                ->assertJsonPath('data.title', 'Week 1')
                ->assertJsonPath('data.lineupPlayerIds', $six)
                ->assertJsonPath('data.playerOfWeek.playerId', $fwd1)
                ->assertJsonPath('data.weekMatchDays.0.id', 'wed')
                ->assertJsonPath('data.weekMatchDays.1.id', 'sun');
            $this->assertSame(['GK', 'DEF', 'DEF', 'MID', 'FWD', 'FWD'], array_column($team->json('data.lineup'), 'position'));

            // Each match day's team is the side that won it, keeper first.
            $this->assertSame('Reds', $team->json('data.matchDays.0.team.name'));
            $this->assertSame([$gk, $def1, $mid1, $fwd1], array_column($team->json('data.matchDays.0.lineup'), 'playerId'));
            $this->assertSame($fwd1, $team->json('data.matchDays.0.playerOfMatchDay.playerId'));
            $this->assertSame([$def2, $fwd2], array_column($team->json('data.matchDays.1.lineup'), 'playerId'));
            $this->assertSame($fwd2, $team->json('data.matchDays.1.playerOfMatchDay.playerId'));
        }

        // The Vale shows Sunday's match day, with the week's six and player.
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.teamOfTheWeek.lineupPlayerIds', $six)
            ->assertJsonPath('data.playerOfTheWeek.playerId', $fwd1);

        // One team and player of the week for the week, not one per match day.
        $this->getJson("/api/players/{$fwd1}")
            ->assertJsonPath('data.teamOfTheWeekSelections', 1)
            ->assertJsonPath('data.playerOfTheWeekWins', 1);
        $this->getJson("/api/players/{$fwd2}")
            ->assertJsonPath('data.teamOfTheWeekSelections', 1)
            ->assertJsonPath('data.playerOfTheWeekWins', 0);
        $this->getJson("/api/players/{$mid2}")->assertJsonPath('data.teamOfTheWeekSelections', 0);
        $this->getJson("/api/players/{$def3}")->assertJsonPath('data.teamOfTheWeekSelections', 0);

        // Delete Wednesday and the week is back to one match day: no team or
        // player of the week until another is played.
        $this->deleteJson('/api/match-day-events/wed')->assertNoContent();
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.teamOfTheWeek.lineupPlayerIds', [])
            ->assertJsonPath('data.playerOfTheWeek.playerId', null);
    }

    public function test_the_vale_counts_how_often_the_player_of_the_week_has_won(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $ace = Player::factory()->create(['position' => 'FWD']);
        $rival = Player::factory()->create(['position' => 'FWD']);

        $this->getJson('/api/vale-content')->assertJsonPath('data.playerOfTheWeek.timesWon', 0);

        $this->playMatchDay('md1', $ace, $rival);
        $this->playMatchDay('md2', $ace, $rival);
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.playerOfTheWeek.playerId', $ace->id)
            ->assertJsonPath('data.playerOfTheWeek.timesWon', 1);

        // Week 1 (Matchday 1 and 2) goes to the ace, week 2 (3 and 4) to the
        // rival, and week 3 (5 and 6) to the ace again.
        $this->playMatchDay('md3', $rival, $ace);
        $this->playMatchDay('md4', $rival, $ace);
        $this->playMatchDay('md5', $ace, $rival);
        $this->playMatchDay('md6', $ace, $rival);
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.playerOfTheWeek.playerId', $ace->id)
            ->assertJsonPath('data.playerOfTheWeek.timesWon', 2);

        // Profiles carry both honours. Both forwards fit the weekly team,
        // regardless of which side won.
        $this->getJson("/api/players/{$ace->id}")
            ->assertJsonPath('data.playerOfTheWeekWins', 2)
            ->assertJsonPath('data.teamOfTheWeekSelections', 3);
        $this->getJson("/api/players/{$rival->id}")
            ->assertJsonPath('data.playerOfTheWeekWins', 1)
            ->assertJsonPath('data.teamOfTheWeekSelections', 3);

        // The committee hands this week to someone else: the count follows.
        $this->putJson('/api/vale-content', ['potw_player_id' => $rival->id])
            ->assertJsonPath('data.playerOfTheWeek.timesWon', 2);
    }

    public function test_deleting_a_match_day_pairs_the_weeks_up_again(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $ace = Player::factory()->create(['position' => 'FWD']);
        $rival = Player::factory()->create(['position' => 'FWD']);

        $this->playMatchDay('md1', $ace, $rival);
        $this->playMatchDay('md2', $ace, $rival);
        $this->playMatchDay('md3', $ace, $rival);
        $this->playMatchDay('md4', $rival, $ace);

        // Week 2 is Matchday 3 and 4: one win each, and the tie goes to the ace.
        $this->getJson('/api/match-day-events/md4/team-of-week')
            ->assertJsonPath('data.week', 2)
            ->assertJsonPath('data.weekMatchDays.0.id', 'md3');
        $this->getJson('/api/vale-content')->assertJsonPath('data.playerOfTheWeek.playerId', $ace->id);

        // Without Matchday 1, the old Matchday 4 is Matchday 3 and starts week
        // 2 on its own — so week 2 has no team or player of the week yet.
        $this->deleteJson('/api/match-day-events/md1')->assertNoContent();
        $this->getJson('/api/match-day-events/md4/team-of-week')
            ->assertJsonPath('data.week', 2)
            ->assertJsonPath('data.complete', false)
            ->assertJsonPath('data.weekMatchDays.0.id', 'md4');
        $this->getJson('/api/vale-content')
            ->assertJsonPath('data.teamOfTheWeek.title', 'Matchday 3')
            ->assertJsonPath('data.teamOfTheWeek.lineupPlayerIds', [])
            ->assertJsonPath('data.playerOfTheWeek.playerId', null);
    }

    public function test_weeks_1_and_2_pick_the_player_on_goals_and_assists_and_later_weeks_on_ratings(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $keeper = Player::factory()->create(['position' => 'GK', 'secondary_position' => null])->id;
        $striker = Player::factory()->create(['position' => 'FWD', 'secondary_position' => null])->id;
        $other = Player::factory()->create(['position' => 'DEF', 'secondary_position' => null])->id;

        // Every match day the same 1–0: the keeper's win and clean sheet
        // (0.25) out-rate the striker's win and goal (0.22).
        foreach (['md1', 'md2', 'md3', 'md4', 'md5', 'md6'] as $id) {
            $this->playWeekDay($id, 'Sun 28 Sept', [$keeper, $striker], [$other], [[$striker, null]]);
        }

        foreach (['md1', 'md3'] as $id) {
            $this->getJson("/api/match-day-events/{$id}/team-of-week")
                ->assertJsonPath('data.playerOfWeek.playerId', $striker)
                ->assertJsonPath('data.matchDays.0.playerOfMatchDay.playerId', $striker);
        }
        $this->getJson('/api/match-day-events/md5/team-of-week')
            ->assertJsonPath('data.week', 3)
            ->assertJsonPath('data.playerOfWeek.playerId', $keeper)
            ->assertJsonPath('data.matchDays.0.playerOfMatchDay.playerId', $keeper);
        $this->getJson('/api/vale-content')->assertJsonPath('data.playerOfTheWeek.playerId', $keeper);

        $this->getJson("/api/players/{$striker}")->assertJsonPath('data.playerOfTheWeekWins', 2);
        $this->getJson("/api/players/{$keeper}")->assertJsonPath('data.playerOfTheWeekWins', 1);
    }

    public function test_awards_consider_players_outside_both_winning_match_day_teams(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $winner = Player::factory()->create(['position' => 'FWD']);
        $outsider = Player::factory()->create(['position' => 'GK']);
        $secondWinner = Player::factory()->create(['position' => 'FWD']);

        foreach (range(1, 8) as $day) {
            $id = "md{$day}";
            $scorer = $day % 2 === 1 ? $winner : $secondWinner;
            $this->playWeekDay($id, 'Sun 28 Sept', [$scorer->id], [$outsider->id], [[$scorer->id, null]]);
            $event = \App\Models\MatchDayEvent::findOrFail($id);
            $games = $event->games;
            // The losing keeper outrates both winners and must remain eligible.
            $games[0]['saves'] = array_fill(0, 100, ['playerId' => $outsider->id, 'teamIndex' => 1]);
            $event->update(['games' => $games]);
        }

        foreach (['md2', 'md4', 'md6', 'md8'] as $id) {
            $response = $this->getJson("/api/match-day-events/{$id}/team-of-week")->assertOk();
            $expected = in_array($id, ['md2', 'md4'], true) ? $winner->id : $outsider->id;
            $this->assertSame($expected, $response->json('data.playerOfWeek.playerId'));
            $this->assertSame($expected, $response->json('data.awards.playerOfTheWeek.playerId'));
            $this->assertContains($outsider->id, $response->json('data.lineupPlayerIds'));
            foreach ($response->json('data.matchDays') as $matchDay) {
                $this->assertNotContains($outsider->id, array_column($matchDay['lineup'], 'playerId'));
                if (in_array($id, ['md6', 'md8'], true)) {
                    $this->assertSame($outsider->id, $matchDay['playerOfMatchDay']['playerId']);
                }
            }
        }
    }
    public function test_each_match_day_names_its_bad_boy(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $hothead = Player::factory()->create(['position' => 'DEF']);
        $sentOff = Player::factory()->create(['position' => 'FWD']);
        $card = fn ($id, $playerId, $type) => ['id' => $id, 'teamIndex' => 0, 'playerId' => $playerId, 'type' => $type, 'reason' => 'Foul', 'minute' => 3];

        $this->postJson('/api/match-day-events', [
            'id' => 'md1', 'venue' => 'Pitch 2', 'date' => 'Sun 4 Oct', 'status' => 'live',
            'present_players' => [], 'guests' => [['id' => 'guest-1', 'name' => 'Kola']], 'groups' => [], 'games' => [],
        ])->assertCreated();
        $this->putJson('/api/match-day-events/md1', [
            'status' => 'ended',
            'games' => [[
                'id' => 'g1', 'status' => 'finished',
                'teams' => [['name' => 'Reds', 'players' => [$hothead->id, 'guest-1']], ['name' => 'Blues', 'players' => [$sentOff->id]]],
                'goals' => [],
                // Two yellows beat one red; the guest's three reds don't count.
                'cards' => [
                    $card('c1', $hothead->id, 'yellow'), $card('c2', $hothead->id, 'yellow'), $card('c3', $sentOff->id, 'red'),
                    $card('c4', 'guest-1', 'red'), $card('c5', 'guest-1', 'red'), $card('c6', 'guest-1', 'red'),
                ],
            ]],
        ])->assertOk();
        $this->playMatchDay('md2', $hothead, $sentOff);

        $this->getJson('/api/match-day-events/md1/team-of-week')
            ->assertJsonPath('data.matchDays.0.badBoy', ['playerId' => $hothead->id, 'yellowCards' => 2, 'redCards' => 0])
            ->assertJsonPath('data.matchDays.1.badBoy', null)
            // The bad boy of the week counts both match days' cards.
            ->assertJsonPath('data.badBoy', ['playerId' => $hothead->id, 'yellowCards' => 2, 'redCards' => 0]);
    }

    public function test_the_club_can_pick_the_player_of_the_week_by_hand(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $keeper = Player::factory()->create(['position' => 'GK', 'secondary_position' => null]);
        $striker = Player::factory()->create(['position' => 'FWD', 'secondary_position' => null]);
        $other = Player::factory()->create(['position' => 'DEF', 'secondary_position' => null]);

        // Every match day the same 1–0: the keeper's win and clean sheet
        // out-rate the striker's win and goal. Weeks 1 and 2 pick on goals
        // (the striker), weeks 3 and 4 pick on rating (the keeper).
        foreach (range(1, 8) as $day) {
            $this->playWeekDay("md{$day}", 'Sun 28 Sept', [$keeper->id, $striker->id], [$other->id], [[$striker->id, null]]);
        }
        $this->getJson('/api/match-day-events/md5/team-of-week')
            ->assertJsonPath('data.week', 3)
            ->assertJsonPath('data.playerOfWeek.playerId', $keeper->id);

        // The committee hands week 3 to the striker instead.
        MatchDayEvent::findOrFail('md5')->update(['player_of_week_override_id' => $striker->id]);

        // Both match days of the week show the hand-picked player...
        foreach (['md5', 'md6'] as $id) {
            $this->getJson("/api/match-day-events/{$id}/team-of-week")
                ->assertJsonPath('data.playerOfWeek.playerId', $striker->id)
                ->assertJsonPath('data.awards.playerOfTheWeek.playerId', $striker->id);
        }
        // ...and the honours count follows: the striker has won weeks 1, 2 and
        // 3, the keeper only week 4 — the one saved in The Vale, which is a
        // snapshot written when a match day is finalized.
        $this->getJson("/api/players/{$striker->id}")
            ->assertJsonPath('data.playerOfTheWeekWins', 3);
        $this->getJson("/api/players/{$keeper->id}")
            ->assertJsonPath('data.playerOfTheWeekWins', 1);

        // The team of the week is untouched — only the player of the week moves.
        $this->getJson('/api/match-day-events/md5/team-of-week')
            ->assertJsonPath('data.lineupPlayerIds', [$keeper->id, $other->id, $striker->id]);
    }
}
