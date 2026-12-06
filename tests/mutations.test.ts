import { describe, expect, it } from 'vitest';
import { generateLeagueData } from '@/data/fake/generate';
import {
  addNews, addScheduledGame, advanceWeek, applyGameResult, deleteNews, ensurePlayerOnGameRoster, ensurePlayerProfile,
  needsUnsignedGameSync, recordForfeit, releasePlayer, removeAward, removeScheduledGame, resetGame, setAward,
  setTeamOfTheWeek, signPlayer, syncUnsignedGamePlayers, tradePlayer, updateGameResult,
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

  it('refuses team ids that do not exist', () => {
    const db = fresh();
    const entry = db.roster.find((r) => r.toWeek === null)!;
    expect(() => signPlayer(db, { username: 'X', robloxUserId: 12345, teamId: 'nope', week: 3 })).toThrow(/team/);
    expect(() => tradePlayer(db, entry.playerId, 'nope', 4)).toThrow(/team/);
    expect(() => setTeamOfTheWeek(db, 2, 'nope')).toThrow(/team/);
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

describe('news and awards', () => {
  it('posts news newest first and can delete a post', () => {
    const db = fresh();
    const first = addNews(db, { title: 'Season 1 tips off', body: 'Hello', date: '2026-11-01' });
    const second = addNews(db, { title: 'Trade deadline', body: 'Week 5', date: '2026-11-15' });
    expect(db.news.slice(0, 2).map((n) => n.id)).toEqual([second.id, first.id]);
    deleteNews(db, first.id);
    expect(db.news.some((n) => n.id === first.id)).toBe(false);
    expect(db.news[0].id).toBe(second.id);
  });

  it('refuses news without a title or body', () => {
    const db = fresh();
    expect(() => addNews(db, { title: ' ', body: 'x', date: '2026-11-01' })).toThrow(/title/);
    expect(() => addNews(db, { title: 'x', body: '', date: '2026-11-01' })).toThrow(/text/);
  });

  it('gives each award to one player per season, replacing an earlier pick', () => {
    const db = fresh();
    setAward(db, 'MVP', db.players[0].id);
    setAward(db, 'MVP', db.players[1].id);
    setAward(db, 'DPOY', db.players[0].id);
    expect(db.awards).toEqual([
      { seasonId: 's1', award: 'MVP', playerId: db.players[1].id },
      { seasonId: 's1', award: 'DPOY', playerId: db.players[0].id },
    ]);
    removeAward(db, 'MVP');
    expect(db.awards.map((a) => a.award)).toEqual(['DPOY']);
  });

  it('only accepts real award names and real players', () => {
    const db = fresh();
    expect(() => setAward(db, 'toString' as never, db.players[0].id)).toThrow(/award/);
    expect(() => setAward(db, 'MVP', 'nobody')).toThrow(/player/);
  });
});

describe('schedule editing', () => {
  it('adds a game to a week and removes an unplayed one', () => {
    const db = fresh();
    const week = 6;
    // Free up two teams in week 6 by removing their game first.
    const existing = db.games.find((g) => g.week === week && g.status === 'scheduled')!;
    removeScheduledGame(db, existing.id);
    expect(db.games.some((g) => g.id === existing.id)).toBe(false);

    const game = addScheduledGame(db, week, existing.awayTeamId, existing.homeTeamId);
    expect(game).toMatchObject({ week, homeTeamId: existing.awayTeamId, awayTeamId: existing.homeTeamId, status: 'scheduled', phase: 'regular' });
    expect(db.games.filter((g) => g.id === game.id)).toHaveLength(1);
  });

  it('refuses a team playing itself, playing twice in a week, unknown teams, or a week outside the season', () => {
    const db = fresh();
    const busy = db.games.find((g) => g.week === 6)!;
    const other = db.teams.find((t) => t.id !== busy.homeTeamId && t.id !== busy.awayTeamId)!;
    expect(() => addScheduledGame(db, 6, other.id, other.id)).toThrow(/itself/);
    expect(() => addScheduledGame(db, 6, busy.homeTeamId, other.id)).toThrow(/already plays in week 6/);
    expect(() => addScheduledGame(db, 6, 'nope', other.id)).toThrow(/team/);
    expect(() => addScheduledGame(db, 99, busy.homeTeamId, other.id)).toThrow(/week/);
  });

  it('will not remove a game that already has a result', () => {
    const db = fresh();
    const played = db.games.find((g) => g.status === 'final')!;
    expect(() => removeScheduledGame(db, played.id)).toThrow(/result/);
  });

  it('refuses overwriting a finished game with applyGameResult, while updateGameResult replaces final box scores', () => {
    const db = fresh();
    const played = db.games.find((g) => g.status === 'final')!;
    const homePlayer = db.roster.find((r) => r.teamId === played.homeTeamId && r.toWeek === null)!.playerId;
    const awayPlayer = db.roster.find((r) => r.teamId === played.awayTeamId && r.toWeek === null)!.playerId;
    expect(() => applyGameResult(db, played.id, { homeScore: 10, awayScore: 5, potgPlayerId: homePlayer, lines: [] })).toThrow(
      /already has a result/,
    );
    expect(() => recordForfeit(db, played.id, played.homeTeamId)).toThrow(/already has a result/);

    updateGameResult(db, played.id, {
      homeScore: 22,
      awayScore: 14,
      potgPlayerId: homePlayer,
      lines: [
        { gameId: played.id, playerId: homePlayer, teamId: played.homeTeamId, stats: { ...emptyLine(), TwosMade: 11, TwosAttempted: 11 } },
        { gameId: played.id, playerId: awayPlayer, teamId: played.awayTeamId, stats: { ...emptyLine(), TwosMade: 7, TwosAttempted: 7 } },
      ],
    });
    expect(db.games.find((g) => g.id === played.id)).toMatchObject({ homeScore: 22, awayScore: 14, potgPlayerId: homePlayer });
    expect(db.stats.filter((s) => s.gameId === played.id)).toHaveLength(2);
  });

  it('adds a player onto a team roster for a specific game week without duplicating active players', () => {
    const db = fresh();
    const teamA = db.teams[0];
    const teamB = db.teams[1];

    // New player signed specifically for week 2
    const added = ensurePlayerOnGameRoster(db, { username: 'StatSheetAdd', robloxUserId: 8888, teamId: teamA.id, week: 2 });
    expect(db.roster.find((r) => r.playerId === added.id)).toMatchObject({ teamId: teamA.id, fromWeek: 2, toWeek: null });

    // Adding the same player to an earlier week on the same team extends fromWeek back instead of erroring
    ensurePlayerOnGameRoster(db, { username: 'StatSheetAdd', robloxUserId: 8888, teamId: teamA.id, week: 1 });
    expect(db.roster.find((r) => r.playerId === added.id)).toMatchObject({ teamId: teamA.id, fromWeek: 1, toWeek: null });

    // Refuses adding a player who is currently on a different team
    expect(() =>
      ensurePlayerOnGameRoster(db, { username: 'StatSheetAdd', robloxUserId: 8888, teamId: teamB.id, week: 2 }),
    ).toThrow(/already on/);
  });

  it('creates or updates a player profile without signing them to any team roster', () => {
    const db = fresh();
    const rosterBefore = db.roster.length;
    const txBefore = db.transactions.length;

    const created = ensurePlayerProfile(db, { username: 'WalkOnSub', robloxUserId: 7777 });
    expect(created).toMatchObject({ username: 'WalkOnSub', robloxUserId: 7777 });
    expect(db.roster).toHaveLength(rosterBefore);
    expect(db.transactions).toHaveLength(txBefore);

    const updated = ensurePlayerProfile(db, { username: 'WalkOnSubRenamed', robloxUserId: 7777 });
    expect(updated.id).toBe(created.id);
    expect(updated.username).toBe('WalkOnSubRenamed');
  });

  it('auto-signs unsigned players who put up non-zero stats when a game is saved, ignoring all-zero spectators', () => {
    const db = fresh();
    const game = db.games.find((g) => g.status === 'scheduled')!;
    const scorer = ensurePlayerProfile(db, { username: 'WalkOnScorer', robloxUserId: 9101 });
    const zeroSpectator = ensurePlayerProfile(db, { username: 'BenchZero', robloxUserId: 9102 });
    const homePlayer = db.roster.find((r) => r.teamId === game.homeTeamId && r.toWeek === null)!.playerId;
    const awayPlayer = db.roster.find((r) => r.teamId === game.awayTeamId && r.toWeek === null)!.playerId;

    // Away starter puts up points, WalkOnScorer (unsigned) puts up assists, BenchZero has all 0s.
    applyGameResult(db, game.id, {
      homeScore: 10,
      awayScore: 4,
      potgPlayerId: homePlayer,
      lines: [
        { gameId: game.id, playerId: homePlayer, teamId: game.homeTeamId, stats: { ...emptyLine(), TwosMade: 5, TwosAttempted: 5 } },
        { gameId: game.id, playerId: scorer.id, teamId: game.homeTeamId, stats: { ...emptyLine(), Assists: 3 } },
        { gameId: game.id, playerId: zeroSpectator.id, teamId: game.homeTeamId, stats: emptyLine() },
        { gameId: game.id, playerId: awayPlayer, teamId: game.awayTeamId, stats: { ...emptyLine(), TwosMade: 2, TwosAttempted: 2 } },
      ],
    });

    // Scorer with non-zero stats is automatically signed to homeTeamId
    expect(db.roster.find((r) => r.playerId === scorer.id && r.toWeek === null)).toMatchObject({
      teamId: game.homeTeamId,
      fromWeek: game.week,
    });
    expect(db.transactions.some((t) => t.type === 'sign' && t.playerId === scorer.id && t.toTeamId === game.homeTeamId)).toBe(true);

    // Player with all zeros on the statsheet is NOT auto-signed
    expect(db.roster.some((r) => r.playerId === zeroSpectator.id)).toBe(false);
  });

  it('retroactively backfills unsigned players from already-saved final games without re-signing released players', () => {
    const db = fresh();
    const game = db.games.find((g) => g.status === 'final')!;
    const legacyUnsigned = ensurePlayerProfile(db, { username: 'ExistingGameWalkOn', robloxUserId: 9201 });
    const zeroViewer = ensurePlayerProfile(db, { username: 'ExistingZero', robloxUserId: 9202 });
    const laterReleased = signPlayer(db, {
      username: 'LaterReleased',
      robloxUserId: 9203,
      teamId: game.homeTeamId,
      week: game.week,
    });
    releasePlayer(db, laterReleased.id, game.week + 1);

    db.stats.push(
      {
        gameId: game.id,
        playerId: legacyUnsigned.id,
        teamId: game.homeTeamId,
        stats: { ...emptyLine(), ThreesMade: 2, ThreesAttempted: 4 },
      },
      {
        gameId: game.id,
        playerId: zeroViewer.id,
        teamId: game.awayTeamId,
        stats: emptyLine(),
      },
      {
        gameId: game.id,
        playerId: laterReleased.id,
        teamId: game.homeTeamId,
        stats: { ...emptyLine(), Assists: 2 },
      },
    );

    expect(needsUnsignedGameSync(db)).toBe(true);
    expect(syncUnsignedGamePlayers(db)).toBe(1);
    expect(needsUnsignedGameSync(db)).toBe(false);
    expect(syncUnsignedGamePlayers(db)).toBe(0);

    // Unsigned scorer is now signed; all-zero spectator & previously-released player remain unsigned.
    expect(db.roster.find((r) => r.playerId === legacyUnsigned.id && r.toWeek === null)).toMatchObject({
      teamId: game.homeTeamId,
      fromWeek: game.week,
    });
    expect(db.roster.some((r) => r.playerId === zeroViewer.id)).toBe(false);
    expect(db.roster.some((r) => r.playerId === laterReleased.id && r.toWeek === null)).toBe(false);
  });
});
