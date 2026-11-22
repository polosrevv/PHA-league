import { describe, expect, it } from 'vitest';
import { recentForm } from '@/lib/form';
import type { Game } from '@/lib/types';

let n = 0;
function game(week: number, home: string, away: string, hs: number | null, as: number | null, extra: Partial<Game> = {}): Game {
  return {
    id: `g${n++}`, seasonId: 's1', week, phase: 'regular', homeTeamId: home, awayTeamId: away,
    status: hs === null ? 'scheduled' : 'final', homeScore: hs, awayScore: as, forfeitTeamId: null, potgPlayerId: null, ...extra,
  };
}

describe('recentForm', () => {
  it('lists the latest results first, newest on the left', () => {
    const games = [game(1, 'a', 'b', 50, 40), game(2, 'b', 'a', 50, 40), game(3, 'a', 'c', 60, 40)];
    expect(recentForm('a', games)).toEqual(['W', 'L', 'W']);
  });

  it('keeps only the last 5 by default', () => {
    const games = [1, 2, 3, 4, 5, 6, 7].map((w) => game(w, 'a', 'b', w % 2 ? 50 : 40, 45));
    // weeks 7..3: W L W L W
    expect(recentForm('a', games)).toEqual(['W', 'L', 'W', 'L', 'W']);
  });

  it('counts forfeits for the right team and skips unplayed and playoff games', () => {
    const games = [
      game(1, 'a', 'b', null, null, { status: 'forfeit', forfeitTeamId: 'b' }),
      game(2, 'a', 'b', null, null),
      game(3, 'a', 'b', 50, 40, { phase: 'playoffs' }),
    ];
    expect(recentForm('a', games)).toEqual(['W']);
    expect(recentForm('b', games)).toEqual(['L']);
  });

  it('is empty for a team with no games', () => {
    expect(recentForm('z', [game(1, 'a', 'b', 50, 40)])).toEqual([]);
  });
});
