import { describe, expect, it } from 'vitest';
import { getGame, getPlayer, getSeason, getTeam, getTeams } from '@/data/repo';

describe('repo (fake data)', () => {
  it('has all 30 NBA teams', async () => {
    expect(await getTeams()).toHaveLength(30);
  });

  it('defaults to the latest season and returns null for unknown seasons', async () => {
    expect((await getSeason())?.number).toBe(1);
    expect(await getSeason(99)).toBeNull();
  });

  it('returns null for unknown ids', async () => {
    expect(await getTeam('nope')).toBeNull();
    expect(await getPlayer('nope')).toBeNull();
    expect(await getGame('nope')).toBeNull();
    expect((await getTeam('lal'))?.id).toBe('lal');
  });
});
