import { describe, expect, it } from 'vitest';
import { computeStandings } from '@/lib/standings';
import type { Game, Team } from '@/lib/types';

function team(id: string, name = id): Team {
  return { id, leagueId: 'na', name, abbrev: id.toUpperCase(), color: '#000' };
}

let nextId = 0;
function game(week: number, home: string, away: string, homeScore: number, awayScore: number, extra: Partial<Game> = {}): Game {
  return {
    id: `g${nextId++}`, seasonId: 's1', week, phase: 'regular', homeTeamId: home, awayTeamId: away,
    status: 'final', homeScore, awayScore, forfeitTeamId: null, potgPlayerId: null, ...extra,
  };
}

function forfeit(week: number, home: string, away: string, forfeitTeamId: string): Game {
  return game(week, home, away, 0, 0, { status: 'forfeit', homeScore: null, awayScore: null, forfeitTeamId });
}

const order = (rows: { teamId: string }[]) => rows.map((r) => r.teamId);

describe('computeStandings', () => {
  it('orders teams by win pct', () => {
    const rows = computeStandings([team('c'), team('a'), team('b')], [
      game(1, 'a', 'b', 50, 40), game(2, 'a', 'c', 50, 40), game(3, 'b', 'c', 50, 40),
    ]);
    expect(order(rows)).toEqual(['a', 'b', 'c']);
    expect(rows[0]).toMatchObject({ rank: 1, wins: 2, losses: 0, pct: 1 });
  });

  it('team with no games has pct null and sorts last', () => {
    const rows = computeStandings([team('d'), team('a'), team('b')], [game(1, 'a', 'b', 50, 40)]);
    expect(order(rows)).toEqual(['a', 'b', 'd']);
    expect(rows[2].pct).toBeNull();
    expect(rows[2].streak).toBe('');
  });

  it('forfeit counts as W/L but not in point differential', () => {
    const rows = computeStandings([team('a'), team('b')], [forfeit(1, 'a', 'b', 'a')]);
    const a = rows.find((r) => r.teamId === 'a')!;
    const b = rows.find((r) => r.teamId === 'b')!;
    expect(b).toMatchObject({ wins: 1, losses: 0, pointsFor: 0, pointsAgainst: 0, diff: 0, streak: 'W1' });
    expect(a).toMatchObject({ wins: 0, losses: 1, diff: 0 });
  });

  it('scheduled and playoff games are ignored', () => {
    const rows = computeStandings([team('a'), team('b')], [
      game(1, 'a', 'b', 0, 0, { status: 'scheduled', homeScore: null, awayScore: null }),
      game(2, 'a', 'b', 50, 40, { phase: 'playoffs' }),
    ]);
    expect(rows.every((r) => r.wins === 0 && r.losses === 0)).toBe(true);
  });

  it('breaks a two-way tie by head-to-head', () => {
    // a and b are both 1-1. b has the better point differential, but a beat b.
    const rows = computeStandings([team('a'), team('b'), team('c'), team('d')], [
      game(1, 'a', 'b', 41, 40),
      game(2, 'b', 'c', 80, 40),
      game(3, 'd', 'a', 80, 40),
    ]);
    expect(order(rows)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('breaks a three-way tie by point differential when head-to-head is even', () => {
    // a beat b, b beat c, c beat a: everyone 1-1 head-to-head. Diffs: b +10, a +8, c -18.
    const rows = computeStandings([team('a'), team('b'), team('c')], [
      game(1, 'a', 'b', 60, 50),
      game(2, 'b', 'c', 70, 50),
      game(3, 'c', 'a', 52, 50),
    ]);
    expect(order(rows)).toEqual(['b', 'a', 'c']);
  });

  it('falls back to team name when everything is equal', () => {
    const rows = computeStandings([team('b', 'Bravo'), team('a', 'Alpha'), team('x'), team('y')], [
      game(1, 'b', 'x', 50, 40),
      game(1, 'a', 'y', 50, 40),
    ]);
    expect(order(rows).slice(0, 2)).toEqual(['a', 'b']);
  });

  it('computes games back', () => {
    const games: Game[] = [];
    for (let i = 0; i < 10; i++) games.push(game(i, 'lead', 'z', 50, 40));
    for (let i = 0; i < 2; i++) games.push(game(i, 'lead', 'z', 40, 50));
    for (let i = 0; i < 8; i++) games.push(game(i, 't', 'z', 50, 40));
    for (let i = 0; i < 4; i++) games.push(game(i, 't', 'z', 40, 50));
    const rows = computeStandings([team('lead'), team('t'), team('z')], games);
    expect(rows[0]).toMatchObject({ teamId: 'lead', gamesBack: 0 });
    expect(rows[1]).toMatchObject({ teamId: 't', gamesBack: 2 });
  });

  it('computes streak from most recent games', () => {
    // Given out of order on purpose: by week it's W, L, W, W.
    const rows = computeStandings([team('a'), team('b')], [
      game(4, 'a', 'b', 50, 40),
      game(1, 'a', 'b', 50, 40),
      game(3, 'a', 'b', 50, 40),
      game(2, 'a', 'b', 40, 50),
    ]);
    expect(rows.find((r) => r.teamId === 'a')!.streak).toBe('W2');
    expect(rows.find((r) => r.teamId === 'b')!.streak).toBe('L2');
  });
});
