import { describe, expect, it } from 'vitest';
import { prepareGameResult, prepareManualGameResult } from '@/lib/gameEntry';
import { emptyLine } from '@/lib/stats';
import type { Game, Player, RosterEntry, StatLine, Team } from '@/lib/types';

const team = (id: string, name: string): Team => ({
  id, name, shortName: name, abbrev: id.toUpperCase(), color: '#000000', secondaryColor: '#ffffff', logoUrl: null,
});
const teams = [team('lal', 'Lakers'), team('bos', 'Celtics')];
const players: Player[] = [
  { id: 'p1', robloxUserId: 1, username: 'HomeStar' },
  { id: 'p2', robloxUserId: 2, username: 'HomeBench' },
  { id: 'p3', robloxUserId: 3, username: 'AwayStar' },
  { id: 'p4', robloxUserId: 4, username: 'Traded' },
];
const roster: RosterEntry[] = [
  { seasonId: 's1', teamId: 'lal', playerId: 'p1', fromWeek: 1, toWeek: null },
  { seasonId: 's1', teamId: 'lal', playerId: 'p2', fromWeek: 1, toWeek: null },
  { seasonId: 's1', teamId: 'bos', playerId: 'p3', fromWeek: 1, toWeek: null },
  // Traded from Boston to LA after week 2.
  { seasonId: 's1', teamId: 'bos', playerId: 'p4', fromWeek: 1, toWeek: 2 },
  { seasonId: 's1', teamId: 'lal', playerId: 'p4', fromWeek: 3, toWeek: null },
];
const game: Game = {
  id: 'g1', seasonId: 's1', week: 3, phase: 'regular', homeTeamId: 'lal', awayTeamId: 'bos', status: 'scheduled',
  homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null,
};
const line = (twos: number): StatLine => ({ ...emptyLine(), TwosMade: twos, TwosAttempted: twos });

const base = { game, teams, players, roster };

describe('prepareGameResult', () => {
  it('matches usernames to players on each roster and adds up the score', () => {
    const result = prepareGameResult({
      ...base,
      parsed: { home: { homestar: line(10), HomeBench: line(2) }, away: { AwayStar: line(5) } },
      swapSides: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.homeScore).toBe(24);
    expect(result.awayScore).toBe(10);
    expect(result.lines.map((l) => [l.playerId, l.teamId])).toEqual([['p1', 'lal'], ['p2', 'lal'], ['p3', 'bos']]);
    expect(result.suggestedPotg).toBe('p1'); // top scorer on the winning team
  });

  it('can swap sides when Practical had the teams the other way round', () => {
    const result = prepareGameResult({
      ...base,
      parsed: { home: { AwayStar: line(5) }, away: { HomeStar: line(10) } },
      swapSides: true,
    });
    expect(result.ok && [result.homeScore, result.awayScore]).toEqual([20, 10]);
  });

  it('uses the roster for the game week, so a traded player counts for his new team', () => {
    const result = prepareGameResult({
      ...base,
      parsed: { home: { Traded: line(3), HomeStar: line(1) }, away: { AwayStar: line(1) } },
      swapSides: false,
    });
    expect(result.ok).toBe(true);
  });

  it('names players who are not on that team that week', () => {
    const result = prepareGameResult({
      ...base,
      parsed: { home: { HomeStar: line(5), AwayStar: line(1) }, away: { Nobody: line(2) } },
      swapSides: false,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join(' ')).toMatch(/AwayStar isn't on the Lakers roster in week 3/);
    expect(result.errors.join(' ')).toMatch(/Nobody isn't a known player/);
  });

  it('refuses a tied game and an empty side', () => {
    const tied = prepareGameResult({ ...base, parsed: { home: { HomeStar: line(2) }, away: { AwayStar: line(2) } }, swapSides: false });
    expect(!tied.ok && tied.errors.join(' ')).toMatch(/tied/);
    const empty = prepareGameResult({ ...base, parsed: { home: { HomeStar: line(2) }, away: {} }, swapSides: false });
    expect(!empty.ok && empty.errors.join(' ')).toMatch(/Celtics have no players/);
  });

  it('allows unsigned players in Practical exports when allowUnsigned is true', () => {
    const result = prepareGameResult({
      game,
      teams,
      players: [...players, { id: 'p5', robloxUserId: 5, username: 'WalkOn' }],
      roster: [], // nobody signed to either team
      parsed: { home: { WalkOn: line(10) }, away: { AwayStar: line(4) } },
      swapSides: false,
      allowUnsigned: true,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.homeScore).toBe(20);
    expect(result.awayScore).toBe(8);
    expect(result.suggestedPotg).toBe('p5');
  });

  it('refuses a game that already has a result', () => {
    const done = prepareGameResult({
      ...base,
      game: { ...game, status: 'final', homeScore: 50, awayScore: 40 },
      parsed: { home: { HomeStar: line(5) }, away: { AwayStar: line(1) } },
      swapSides: false,
    });
    expect(!done.ok && done.errors.join(' ')).toMatch(/already has a result/);
  });
});

describe('prepareManualGameResult', () => {
  it('validates manually entered stat lines, computes scores, and suggests top winning scorer', () => {
    const res = prepareManualGameResult({
      ...base,
      entries: [
        { playerId: 'p1', teamId: 'lal', stats: { ...emptyLine(), ThreesMade: 4, ThreesAttempted: 7, PlusMinus: 9 } },
        { playerId: 'p2', teamId: 'lal', stats: { ...emptyLine(), TwosMade: 3, TwosAttempted: 5, PlusMinus: 9 } },
        { playerId: 'p3', teamId: 'bos', stats: { ...emptyLine(), TwosMade: 4, TwosAttempted: 6, PlusMinus: -9 } },
      ],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.homeScore).toBe(18);
    expect(res.awayScore).toBe(8);
    expect(res.suggestedPotg).toBe('p1');
  });

  it('allows unsigned players on the manual statsheet without any roster entry', () => {
    const res = prepareManualGameResult({
      game,
      teams,
      players: [...players, { id: 'p5', robloxUserId: 5, username: 'UnsignedGuest' }],
      roster: [], // nobody signed to either team
      entries: [
        { playerId: 'p5', teamId: 'lal', stats: line(8) },
        { playerId: 'p3', teamId: 'bos', stats: line(2) },
      ],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.homeScore).toBe(16);
    expect(res.awayScore).toBe(4);
    expect(res.suggestedPotg).toBe('p5');
  });

  it('rejects made > attempted, negative non-plus-minus stats, wrong game team, duplicates, and ties', () => {
    const bad = prepareManualGameResult({
      ...base,
      entries: [
        { playerId: 'p1', teamId: 'lal', stats: { ...emptyLine(), TwosMade: 5, TwosAttempted: 3, Assists: -1 } },
        { playerId: 'p1', teamId: 'lal', stats: emptyLine() },
        { playerId: 'p3', teamId: 'mia', stats: emptyLine() },
      ],
    });
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    const msg = bad.errors.join(' ');
    expect(msg).toMatch(/greater than TwosAttempted/);
    expect(msg).toMatch(/bad Assists/);
    expect(msg).toMatch(/once/);
    expect(msg).toMatch(/not in this game/);
    expect(msg).toMatch(/Celtics need at least one/);

    const tied = prepareManualGameResult({
      ...base,
      entries: [
        { playerId: 'p1', teamId: 'lal', stats: line(3) },
        { playerId: 'p3', teamId: 'bos', stats: line(3) },
      ],
    });
    expect(!tied.ok && tied.errors.join(' ')).toMatch(/tied/);
  });

  it('allows updating final games when allowOverwrite is true, but rejects forfeits', () => {
    const finalGame = { ...game, status: 'final' as const, homeScore: 10, awayScore: 4 };
    const updated = prepareManualGameResult({
      ...base,
      game: finalGame,
      allowOverwrite: true,
      entries: [
        { playerId: 'p1', teamId: 'lal', stats: line(6) },
        { playerId: 'p3', teamId: 'bos', stats: line(2) },
      ],
    });
    expect(updated.ok && [updated.homeScore, updated.awayScore]).toEqual([12, 4]);

    const forfeit = prepareManualGameResult({
      ...base,
      game: { ...game, status: 'forfeit' as const, forfeitTeamId: 'bos' },
      allowOverwrite: true,
      entries: [
        { playerId: 'p1', teamId: 'lal', stats: line(6) },
        { playerId: 'p3', teamId: 'bos', stats: line(2) },
      ],
    });
    expect(!forfeit.ok && forfeit.errors.join(' ')).toMatch(/forfeit/);
  });
});
