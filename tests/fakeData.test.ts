import { describe, expect, it } from 'vitest';
import { generateLeagueData, type LeagueData } from '@/data/fake/generate';
import { points } from '@/lib/stats';

// A smaller league keeps most tests quick; the 30-team case is tested on its own below.
const opts = { teams: 12, totalWeeks: 10, weeksPlayed: 6, seed: 1 };
const data = generateLeagueData(opts);

function noTeamTwiceAWeek(d: LeagueData) {
  const seen = new Set<string>();
  for (const g of d.games) {
    for (const teamId of [g.homeTeamId, g.awayTeamId]) {
      const key = `${g.week}:${teamId}`;
      expect(seen.has(key), `${teamId} plays twice in week ${g.week}`).toBe(false);
      seen.add(key);
    }
  }
}

function scoreOf(gameId: string, teamId: string) {
  return data.stats.filter((s) => s.gameId === gameId && s.teamId === teamId).reduce((sum, s) => sum + points(s.stats), 0);
}

describe('generateLeagueData', () => {
  it('uses NBA teams with unique abbreviations, colors and logos', () => {
    const full = generateLeagueData({ ...opts, teams: 30, seed: 2 });
    const abbrevs = full.teams.map((t) => t.abbrev);
    expect(new Set(abbrevs).size).toBe(30);
    expect(abbrevs).toContain('LAL');
    const lakers = full.teams.find((t) => t.abbrev === 'LAL')!;
    expect(lakers).toMatchObject({ id: 'lal', name: 'Los Angeles Lakers', shortName: 'Lakers' });
    expect(lakers.logoUrl).toBe('/logos/nba/lal.svg');
    for (const t of full.teams) {
      expect(t.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(t.secondaryColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('ids carry no league prefix', () => {
    expect(data.teams[0].id).toMatch(/^[a-z]{3}$/);
    expect(data.players[0].id).toBe('player-1');
    expect(data.seasons[0].id).toBe('s1');
    expect(data.games[0].id).toBe('s1-w1-g1');
  });

  it('is deterministic for a seed', () => {
    expect(generateLeagueData(opts)).toEqual(data);
  });

  it('no team plays twice in a week', () => {
    noTeamTwiceAWeek(data);
  });

  it('no team plays twice in a week with 30 teams', () => {
    const big = generateLeagueData({ ...opts, teams: 30, seed: 2 });
    expect(big.teams).toHaveLength(30);
    noTeamTwiceAWeek(big);
  });

  it("every final game's scores equal the sum of its stat lines' points", () => {
    const finals = data.games.filter((g) => g.status === 'final');
    expect(finals.length).toBeGreaterThan(0);
    for (const g of finals) {
      expect(g.homeScore).toBe(scoreOf(g.id, g.homeTeamId));
      expect(g.awayScore).toBe(scoreOf(g.id, g.awayTeamId));
    }
  });

  it('no final game is tied', () => {
    for (const g of data.games.filter((g) => g.status === 'final')) expect(g.homeScore).not.toBe(g.awayScore);
  });

  it('player of the game played for the winning team', () => {
    for (const g of data.games.filter((g) => g.status === 'final')) {
      const winner = g.homeScore! > g.awayScore! ? g.homeTeamId : g.awayTeamId;
      const line = data.stats.find((s) => s.gameId === g.id && s.playerId === g.potgPlayerId);
      expect(line?.teamId).toBe(winner);
    }
  });

  it('includes at least one forfeit', () => {
    expect(data.games.some((g) => g.status === 'forfeit')).toBe(true);
  });

  it('forfeit games have no stat lines and null scores', () => {
    for (const g of data.games.filter((g) => g.status === 'forfeit')) {
      expect(data.stats.filter((s) => s.gameId === g.id)).toHaveLength(0);
      expect(g.homeScore).toBeNull();
      expect(g.awayScore).toBeNull();
      expect([g.homeTeamId, g.awayTeamId]).toContain(g.forfeitTeamId);
    }
  });

  it("every stat line's team matches the player's roster entry for that week", () => {
    const weekOf = new Map(data.games.map((g) => [g.id, g.week]));
    for (const s of data.stats) {
      const week = weekOf.get(s.gameId)!;
      const entry = data.roster.find(
        (r) => r.playerId === s.playerId && r.teamId === s.teamId && r.fromWeek <= week && (r.toWeek === null || week <= r.toWeek),
      );
      expect(entry, `${s.playerId} not on ${s.teamId} in week ${week}`).toBeDefined();
    }
  });

  it('includes at least one trade transaction', () => {
    expect(data.transactions.some((t) => t.type === 'trade')).toBe(true);
  });

  it('weeks 7-10 are scheduled with no stats', () => {
    const later = data.games.filter((g) => g.week >= 7);
    expect(later.length).toBeGreaterThan(0);
    for (const g of later) {
      expect(g.status).toBe('scheduled');
      expect(data.stats.some((s) => s.gameId === g.id)).toBe(false);
    }
  });

  it('each team has 6 players at week 1', () => {
    for (const t of data.teams) {
      const active = data.roster.filter((r) => r.teamId === t.id && r.fromWeek <= 1 && (r.toWeek === null || r.toWeek >= 1));
      expect(active).toHaveLength(6);
    }
  });

  it('has one team of the week per played week', () => {
    expect(data.totw.map((t) => t.week)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
