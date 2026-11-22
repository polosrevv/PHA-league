import { describe, expect, it } from 'vitest';
import { generateLeagueData } from '@/data/fake/generate';
import {
  advanceWeek, applyGameResult, recordForfeit, releasePlayer, resetGame, setTeamOfTheWeek, signPlayer, tradePlayer,
} from '@/data/mutations';
import { emptyLine } from '@/lib/stats';

const fresh = () => generateLeagueData({ teams: 4, totalWeeks: 6, weeksPlayed: 2, seed: 3 });

describe('league mutations', () => {
  it('saves a game result: scores, player of the game and stat lines', () => {
    const db = fresh();
    const game = db.games.find((g) => g.status === 'scheduled')!;
    const homePlayer = db.roster.find((r) => r.teamId === game.homeTeamId && r.toWeek === null)!.playerId;
    const awayPlayer = db.roster.find((r) => r.teamId === game.awayTeamId && r.toWeek === null)!.playerId;
    applyGameResult(db, game.id, {
      homeScore: 10, awayScore: 4, potgPlayerId: homePlayer,
      lines: [
        { gameId: game.id, playerId: homePlayer, teamId: game.homeTeamId, stats: { ...emptyLine(), TwosMade: 5, TwosAttempted: 5 } },
        { gameId: game.id, playerId: awayPlayer, teamId: game.awayTeamId, stats: { ...emptyLine(), TwosMade: 2, TwosAttempted: 2 } },
      ],
    });
    const saved = db.games.find((g) => g.id === game.id)!;
    expect(saved).toMatchObject({ status: 'final', homeScore: 10, awayScore: 4, potgPlayerId: homePlayer });
    expect(db.stats.filter((s) => s.gameId === game.id)).toHaveLength(2);
  });

  it('records a forfeit and can reset a game back to unplayed', () => {
    const db = fresh();
    const game = db.games.find((g) => g.status === 'scheduled')!;
    recordForfeit(db, game.id, game.awayTeamId);
    expect(db.games.find((g) => g.id === game.id)).toMatchObject({ status: 'forfeit', forfeitTeamId: game.awayTeamId });
    resetGame(db, game.id);
    expect(db.games.find((g) => g.id === game.id)).toMatchObject({ status: 'scheduled', forfeitTeamId: null, homeScore: null });
  });

  it('resetting a played game also removes its stat lines', () => {
    const db = fresh();
    const played = db.games.find((g) => g.status === 'final')!;
    resetGame(db, played.id);
    expect(db.stats.some((s) => s.gameId === played.id)).toBe(false);
  });

  it('signs a new player (creating them) and logs the transaction', () => {
    const db = fresh();
    const team = db.teams[0];
    const player = signPlayer(db, { username: 'BrandNew', robloxUserId: 999, teamId: team.id, week: 3 });
    expect(db.players.some((p) => p.robloxUserId === 999)).toBe(true);
    expect(db.roster.find((r) => r.playerId === player.id)).toMatchObject({ teamId: team.id, fromWeek: 3, toWeek: null });
    expect(db.transactions.at(-1)).toMatchObject({ type: 'sign', playerId: player.id, toTeamId: team.id, week: 3 });
  });

  it('will not sign someone who is already on a team', () => {
    const db = fresh();
    const onTeam = db.players.find((p) => db.roster.some((r) => r.playerId === p.id && r.toWeek === null))!;
    expect(() => signPlayer(db, { username: onTeam.username, robloxUserId: onTeam.robloxUserId, teamId: db.teams[1].id, week: 3 })).toThrow(
      /already on/,
    );
  });

  it('releases and trades players, closing the old roster entry the week before', () => {
    const db = fresh();
    const entry = db.roster.find((r) => r.teamId === db.teams[0].id && r.toWeek === null)!;
    tradePlayer(db, entry.playerId, db.teams[1].id, 4);
    expect(entry.toWeek).toBe(3);
    expect(db.roster.find((r) => r.playerId === entry.playerId && r.toWeek === null)?.teamId).toBe(db.teams[1].id);
    expect(db.transactions.at(-1)).toMatchObject({ type: 'trade', fromTeamId: db.teams[0].id, toTeamId: db.teams[1].id });

    releasePlayer(db, entry.playerId, 5);
    expect(db.roster.some((r) => r.playerId === entry.playerId && r.toWeek === null)).toBe(false);
    expect(db.transactions.at(-1)).toMatchObject({ type: 'release', fromTeamId: db.teams[1].id });
  });

  it('sets team of the week (replacing an earlier pick for the same week)', () => {
    const db = fresh();
    setTeamOfTheWeek(db, 2, db.teams[3].id);
    setTeamOfTheWeek(db, 2, db.teams[2].id);
    expect(db.totw.filter((t) => t.week === 2)).toEqual([{ seasonId: 's1', week: 2, teamId: db.teams[2].id }]);
  });

  it('moves the season to the next week, but not past the last week', () => {
    const db = fresh();
    expect(db.seasons[0].currentWeek).toBe(3);
    advanceWeek(db);
    expect(db.seasons[0].currentWeek).toBe(4);
    db.seasons[0].currentWeek = 6;
    advanceWeek(db);
    expect(db.seasons[0].currentWeek).toBe(6);
  });
});
