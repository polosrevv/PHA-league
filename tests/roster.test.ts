import { describe, expect, it } from 'vitest';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { emptyLine } from '@/lib/stats';
import type { PlayerGameStats, RosterEntry } from '@/lib/types';

const roster: RosterEntry[] = [
  { seasonId: 's', teamId: 'a', playerId: 'p1', fromWeek: 1, toWeek: 3 },
  { seasonId: 's', teamId: 'b', playerId: 'p1', fromWeek: 4, toWeek: null },
  { seasonId: 's', teamId: 'a', playerId: 'p2', fromWeek: 1, toWeek: 4 },
];

describe('roster helpers', () => {
  it('current team is the open roster entry', () => {
    expect(currentTeamId(roster, 'p1')).toBe('b');
  });

  it('released players have no current team', () => {
    expect(currentTeamId(roster, 'p2')).toBeNull();
    expect(currentTeamId(roster, 'nobody')).toBeNull();
  });

  it('groups stat lines by player', () => {
    const line = (playerId: string, gameId: string): PlayerGameStats => ({ gameId, playerId, teamId: 'a', stats: emptyLine() });
    const grouped = groupByPlayer([line('p1', 'g1'), line('p2', 'g1'), line('p1', 'g2')]);
    expect(grouped.get('p1')).toHaveLength(2);
    expect(grouped.get('p2')).toHaveLength(1);
  });
});
