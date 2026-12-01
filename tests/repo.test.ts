import { describe, expect, it } from 'vitest';
import {
  getAwards, getDraft, getGame, getGames, getNews, getPlayer, getPlayers, getRoster, getSeason, getSeasonStats,
  getSeries, getTeam, getTeams, getTeamsOfTheWeek, getTransactions,
} from '@/data/repo';

const EXPECTED_ABBREVS = [
  'CHA', 'GSW', 'SAS', 'UTA', 'ORL', 'HOU',
  'BOS', 'OKC', 'MIA', 'LAL', 'TOR', 'CLE',
  'NYK', 'DAL', 'SAC', 'IND', 'CHI', 'BKN',
];

describe('repo (reset 18-team league)', () => {
  it('has only the 18 active league teams', async () => {
    const teams = await getTeams();
    expect(teams).toHaveLength(18);
    expect(teams.map((t) => t.abbrev)).toEqual(EXPECTED_ABBREVS);
    expect(await getTeam('atl')).toBeNull();
    expect(await getTeam('was')).toBeNull();
  });

  it('starts season 1 at week 1 with empty players, games and stats', async () => {
    const season = await getSeason();
    expect(season).toMatchObject({ id: 's1', number: 1, status: 'regular', totalWeeks: 10, currentWeek: 1, championTeamId: null });
    expect(await getSeason(99)).toBeNull();

    expect(await getPlayers()).toEqual([]);
    expect(await getGames('s1')).toEqual([]);
    expect(await getSeasonStats('s1')).toEqual([]);
    expect(await getRoster('s1')).toEqual([]);
    expect(await getTransactions('s1')).toEqual([]);
    expect(await getTeamsOfTheWeek('s1')).toEqual([]);
    expect(await getNews()).toEqual([]);
    expect(await getAwards('s1')).toEqual([]);
    expect(await getSeries('s1')).toEqual([]);
    expect(await getDraft('s1')).toBeNull();
  });

  it('returns null for unknown ids', async () => {
    expect(await getTeam('nope')).toBeNull();
    expect(await getPlayer('nope')).toBeNull();
    expect(await getGame('nope')).toBeNull();
    expect((await getTeam('lal'))?.id).toBe('lal');
  });
});
