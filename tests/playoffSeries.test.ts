import { describe, expect, it } from 'vitest';
import { generateLeagueData, type LeagueData } from '@/data/fake/generate';
import { addPlayoffGame, applyGameResult, recordForfeit, startNextSeason, startPlayoffs } from '@/data/mutations';
import { emptyLine } from '@/lib/stats';

// A 10-team league with the whole regular season played.
const fresh = () => generateLeagueData({ teams: 10, totalWeeks: 4, weeksPlayed: 4, seed: 5 });

// Plays one game of a series and has `winnerId` win it.
function win(db: LeagueData, seriesId: string, winnerId: string) {
  const game = addPlayoffGame(db, seriesId);
  const loserId = game.homeTeamId === winnerId ? game.awayTeamId : game.homeTeamId;
  const pick = (teamId: string) => db.roster.find((r) => r.teamId === teamId && r.toWeek === null)!.playerId;
  const line = (made: number) => ({ ...emptyLine(), TwosMade: made, TwosAttempted: made });
  const winnerHome = game.homeTeamId === winnerId;
  applyGameResult(db, game.id, {
    homeScore: winnerHome ? 20 : 10,
    awayScore: winnerHome ? 10 : 20,
    potgPlayerId: pick(winnerId),
    lines: [
      { gameId: game.id, playerId: pick(winnerId), teamId: winnerId, stats: line(10) },
      { gameId: game.id, playerId: pick(loserId), teamId: loserId, stats: line(5) },
    ],
  });
}

const series = (db: LeagueData, round: number) => db.series.filter((s) => s.round === round).sort((a, b) => a.slot - b.slot);

describe('playoffs', () => {
  it('seeds the top 8 from the standings: 1v8, 4v5, 2v7, 3v6, with empty later rounds', () => {
    const db = fresh();
    startPlayoffs(db, [1, 3, 3]);
    expect(db.seasons[0].status).toBe('playoffs');
    expect(series(db, 0).map((s) => [s.topSeed, s.bottomSeed])).toEqual([[1, 8], [4, 5], [2, 7], [3, 6]]);
    expect(series(db, 0).every((s) => s.bestOf === 1)).toBe(true);
    expect(series(db, 1)).toHaveLength(2);
    expect(series(db, 2)).toHaveLength(1);
    expect(series(db, 1)[0]).toMatchObject({ topTeamId: null, bottomTeamId: null, bestOf: 3 });
  });

  it('only starts once the regular season is done, and only once', () => {
    const empty = generateLeagueData({ teams: 10, totalWeeks: 4, weeksPlayed: 0, seed: 5 });
    empty.games = [];
    expect(() => startPlayoffs(empty, [1, 1, 1])).toThrow(/regular-season games/);
    const early = generateLeagueData({ teams: 10, totalWeeks: 4, weeksPlayed: 2, seed: 5 });
    expect(() => startPlayoffs(early, [1, 1, 1])).toThrow(/regular season/);
    const db = fresh();
    startPlayoffs(db, [1, 1, 1]);
    expect(() => startPlayoffs(db, [1, 1, 1])).toThrow(/already/);
  });

  it('refuses series lengths other than 1, 3, 5 or 7', () => {
    expect(() => startPlayoffs(fresh(), [2, 3, 3])).toThrow(/best of/);
  });

  it('adds playoff games with the higher seed at home, and none once a series is decided', () => {
    const db = fresh();
    startPlayoffs(db, [1, 3, 3]);
    const qf = series(db, 0)[0];
    const game = addPlayoffGame(db, qf.id);
    expect(game).toMatchObject({ phase: 'playoffs', seriesId: qf.id, homeTeamId: qf.topTeamId, awayTeamId: qf.bottomTeamId, status: 'scheduled' });
    expect(() => addPlayoffGame(db, qf.id)).toThrow(/still needs a result/);
  });

  it('a series winner moves into the right slot of the next round', () => {
    const db = fresh();
    startPlayoffs(db, [1, 3, 3]);
    const [s18, s45, s27, s36] = series(db, 0);
    win(db, s18.id, s18.topTeamId!); // 1 seed wins
    win(db, s45.id, s45.bottomTeamId!); // 5 seed upsets 4
    win(db, s27.id, s27.topTeamId!);
    win(db, s36.id, s36.topTeamId!);
    const [sf1, sf2] = series(db, 1);
    expect([sf1.topTeamId, sf1.bottomTeamId]).toEqual([s18.topTeamId, s45.bottomTeamId]);
    expect([sf1.topSeed, sf1.bottomSeed]).toEqual([1, 5]);
    expect([sf2.topTeamId, sf2.bottomTeamId]).toEqual([s27.topTeamId, s36.topTeamId]);
  });

  it('a best-of-3 needs two wins, and the final crowns the champion', () => {
    const db = fresh();
    startPlayoffs(db, [1, 1, 3]);
    for (const s of series(db, 0)) win(db, s.id, s.topTeamId!);
    for (const s of series(db, 1)) win(db, s.id, s.topTeamId!);
    const final = series(db, 2)[0];
    win(db, final.id, final.topTeamId!);
    expect(series(db, 2)[0]).toMatchObject({ topWins: 1, winnerId: null });
    win(db, final.id, final.bottomTeamId!);
    win(db, final.id, final.topTeamId!);
    expect(series(db, 2)[0]).toMatchObject({ topWins: 2, bottomWins: 1, winnerId: final.topTeamId });
    expect(db.seasons[0]).toMatchObject({ status: 'complete', championTeamId: final.topTeamId });
  });

  it('a playoff forfeit counts as a series win for the other team', () => {
    const db = fresh();
    startPlayoffs(db, [1, 1, 1]);
    const qf = series(db, 0)[0];
    const game = addPlayoffGame(db, qf.id);
    recordForfeit(db, game.id, qf.bottomTeamId!);
    expect(series(db, 0)[0].winnerId).toBe(qf.topTeamId);
  });
});

describe('next season', () => {
  it('starts season 2 with a new schedule and everyone still on their team', () => {
    const db = fresh();
    startPlayoffs(db, [1, 1, 1]);
    for (let round = 0; round < 3; round++) for (const s of series(db, round)) win(db, s.id, s.topTeamId!);

    const onTeamBefore = db.roster.filter((r) => r.seasonId === 's1' && r.toWeek === null).map((r) => [r.playerId, r.teamId]);
    startNextSeason(db);
    const s2 = db.seasons.at(-1)!;
    expect(s2).toMatchObject({ id: 's2', number: 2, status: 'regular', currentWeek: 1, totalWeeks: 4, championTeamId: null });
    expect(db.games.filter((g) => g.seasonId === 's2').length).toBeGreaterThan(0);
    expect(db.games.filter((g) => g.seasonId === 's2').every((g) => g.status === 'scheduled')).toBe(true);
    const onTeamNow = db.roster.filter((r) => r.seasonId === 's2').map((r) => [r.playerId, r.teamId]);
    expect(onTeamNow).toEqual(onTeamBefore);
  });

  it('only after the season is complete', () => {
    expect(() => startNextSeason(fresh())).toThrow(/finished/);
  });
});
