import { describe, expect, it } from 'vitest';
import { getGame, getPlayer, getSeason, getTeam, getTeams } from '@/data/repo';

describe('repo (fake data)', () => {
  it('NA has 12 teams and EU has 30', async () => {
    expect(await getTeams('na')).toHaveLength(12);
    expect(await getTeams('eu')).toHaveLength(30);
  });

  it('defaults to the latest season and returns null for unknown seasons', async () => {
    expect((await getSeason('na'))?.number).toBe(1);
    expect(await getSeason('na', 99)).toBeNull();
  });

  it('returns null for unknown or other-league ids', async () => {
    expect(await getTeam('na', 'nope')).toBeNull();
    expect(await getTeam('na', 'eu-team-1')).toBeNull();
    expect(await getPlayer('eu', 'na-player-1')).toBeNull();
    expect(await getGame('na', 'nope')).toBeNull();
    expect((await getTeam('na', 'na-team-1'))?.id).toBe('na-team-1');
  });
});
