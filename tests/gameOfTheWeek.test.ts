import { describe, expect, it } from 'vitest';
import { pickGameOfTheWeek } from '@/lib/gameOfTheWeek';
import type { StandingRow } from '@/lib/standings';
import type { Game } from '@/lib/types';

function row(teamId: string, wins: number, losses: number, diff = 0): StandingRow {
  const played = wins + losses;
  return {
    teamId, rank: 0, wins, losses, pct: played ? wins / played : null, gamesBack: 0,
    pointsFor: 0, pointsAgainst: 0, diff, streak: '',
  };
}

function game(id: string, week: number, home: string, away: string): Game {
  return {
    id, seasonId: 's1', week, phase: 'regular', homeTeamId: home, awayTeamId: away, status: 'scheduled',
    homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null,
  };
}

describe('pickGameOfTheWeek', () => {
  const standings = [row('a', 5, 0), row('b', 4, 1), row('c', 3, 2), row('d', 0, 5), row('e', 4, 1, 50), row('f', 4, 1, 10)];

  it('picks the matchup whose teams have the best combined record', () => {
    const games = [game('g1', 7, 'a', 'd'), game('g2', 7, 'b', 'c'), game('g3', 7, 'e', 'f')];
    // a+d = .500 avg, b+c = .700, e+f = .800
    expect(pickGameOfTheWeek(games, standings, 7)?.id).toBe('g3');
  });

  it('only looks at the given week', () => {
    const games = [game('old', 6, 'e', 'f'), game('g1', 7, 'a', 'd'), game('g2', 7, 'b', 'c')];
    expect(pickGameOfTheWeek(games, standings, 7)?.id).toBe('g2');
  });

  it('breaks a tie with combined point differential', () => {
    const games = [game('low', 7, 'b', 'f'), game('high', 7, 'b', 'e')];
    expect(pickGameOfTheWeek(games, standings, 7)?.id).toBe('high');
  });

  it('treats teams that have not played as .500', () => {
    const games = [game('new', 1, 'x', 'y')];
    expect(pickGameOfTheWeek(games, [row('x', 0, 0), row('y', 0, 0)], 1)?.id).toBe('new');
  });

  it('returns null when the week has no games', () => {
    expect(pickGameOfTheWeek([game('g1', 6, 'a', 'b')], standings, 7)).toBeNull();
  });
});
