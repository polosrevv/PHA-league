import { describe, expect, it } from 'vitest';
import { buildBracket, seedTeams } from '@/lib/playoffs';
import type { StandingRow } from '@/lib/standings';

function rows(count: number): StandingRow[] {
  return Array.from({ length: count }, (_, i) => ({
    teamId: `t${i + 1}`, rank: i + 1, wins: 0, losses: 0, pct: null, gamesBack: 0,
    pointsFor: 0, pointsAgainst: 0, diff: 0, streak: '',
  }));
}

const seedPairs = (m: { top: { seed: number } | null; bottom: { seed: number } | null }[]) =>
  m.map((x) => [x.top?.seed ?? null, x.bottom?.seed ?? null]);

describe('playoffs', () => {
  it('seeds the top 8 in standings order', () => {
    expect(seedTeams(rows(12))).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8']);
  });

  it('builds 1v8, 4v5, 2v7, 3v6 then semis and a final', () => {
    const bracket = buildBracket(seedTeams(rows(8)));
    expect(bracket.rounds.map((r) => r.name)).toEqual(['Quarterfinals', 'Semifinals', 'Final']);
    expect(seedPairs(bracket.rounds[0].matchups)).toEqual([[1, 8], [4, 5], [2, 7], [3, 6]]);
    expect(bracket.rounds[0].matchups[0].top).toEqual({ seed: 1, teamId: 't1' });
    expect(bracket.rounds[1].matchups).toHaveLength(2);
    expect(bracket.rounds[2].matchups).toHaveLength(1);
    expect(bracket.rounds[1].matchups[0]).toEqual({ top: null, bottom: null });
  });

  it('leaves missing seeds as TBD when fewer than 8 teams', () => {
    const bracket = buildBracket(seedTeams(rows(6)));
    expect(seedPairs(bracket.rounds[0].matchups)).toEqual([[1, null], [4, 5], [2, null], [3, 6]]);
  });
});
