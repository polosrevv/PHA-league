import { describe, expect, it } from 'vitest';
import { generateLeagueData } from '@/data/fake/generate';
import {
  addDraftTeam, addPlayoffGame, addToDraftPool, applyGameResult, createDraft, deleteDraft, finishDraft, makeDraftPick,
  moveDraftTeam, releasePlayer, removeDraftTeam, removeFromDraftPool, setDraftOrder, startDraft, startNextSeason,
  startPlayoffs, tradePlayer, undoDraftPick, updateDraftSettings,
} from '@/data/mutations';
import { draftSlots, onTheClock, parseDraftOrder } from '@/lib/draft';
import { computeStandings } from '@/lib/standings';
import { emptyLine } from '@/lib/stats';
import type { Draft } from '@/lib/types';

const fresh = () => generateLeagueData({ teams: 4, totalWeeks: 6, weeksPlayed: 2, seed: 3 });
const draftOf = (db: ReturnType<typeof fresh>) => db.drafts.at(-1)!;

// A league with a draft set up and three new players in the pool.
function withPool(opts = { rounds: 2, snake: true }) {
  const db = fresh();
  createDraft(db, opts);
  const ids = [1001, 1002, 1003].map((id) => addToDraftPool(db, { username: `Rookie${id}`, robloxUserId: id }).id);
  return { db, ids };
}

describe('draft order', () => {
  it('lists every pick in a straight draft: the same order each round', () => {
    const slots = draftSlots(['a', 'b', 'c'], 2, false);
    expect(slots.map((s) => s.teamId)).toEqual(['a', 'b', 'c', 'a', 'b', 'c']);
    expect(slots[4]).toEqual({ overall: 5, round: 2, pick: 2, teamId: 'b' });
  });

  it('reverses every other round in a snake draft', () => {
    expect(draftSlots(['a', 'b', 'c'], 3, true).map((s) => s.teamId)).toEqual(['a', 'b', 'c', 'c', 'b', 'a', 'a', 'b', 'c']);
  });

  it('knows who is on the clock, and nobody once every pick is made', () => {
    const draft = { order: ['a', 'b'], rounds: 1, snake: false, picks: [] } as unknown as Draft;
    expect(onTheClock(draft)?.teamId).toBe('a');
    draft.picks.push({ overall: 1, round: 1, pick: 1, teamId: 'a', playerId: 'p' });
    expect(onTheClock(draft)?.teamId).toBe('b');
    draft.picks.push({ overall: 2, round: 1, pick: 2, teamId: 'b', playerId: 'q' });
    expect(onTheClock(draft)).toBeNull();
  });
});

describe('running a draft', () => {
  it('sets up a draft with the worst team picking first', () => {
    const db = fresh();
    createDraft(db, { rounds: 2, snake: true });
    const standings = computeStandings(db.teams, db.games.filter((g) => g.seasonId === 's1'));
    expect(draftOf(db)).toMatchObject({ seasonId: 's1', status: 'setup', rounds: 2, snake: true, pool: [], picks: [] });
    expect(draftOf(db).order).toEqual(standings.map((r) => r.teamId).reverse());
  });

  it('allows only one draft per season, and checks the number of rounds', () => {
    const db = fresh();
    expect(() => createDraft(db, { rounds: 0, snake: false })).toThrow(/rounds/);
    createDraft(db, { rounds: 1, snake: false });
    expect(() => createDraft(db, { rounds: 1, snake: false })).toThrow(/already/);
  });

  it('adds new players to the pool, but not anyone already on a team or already in it', () => {
    const { db, ids } = withPool();
    expect(draftOf(db).pool).toEqual(ids);
    expect(db.players.find((p) => p.robloxUserId === 1001)?.username).toBe('Rookie1001');
    expect(() => addToDraftPool(db, { username: 'Rookie1001', robloxUserId: 1001 })).toThrow(/already in the draft/);
    const onTeam = db.players.find((p) => db.roster.some((r) => r.playerId === p.id && r.toWeek === null))!;
    expect(() => addToDraftPool(db, { username: onTeam.username, robloxUserId: onTeam.robloxUserId })).toThrow(/already on/);
  });

  it('removes a player from the pool', () => {
    const { db, ids } = withPool();
    removeFromDraftPool(db, ids[1]);
    expect(draftOf(db).pool).toEqual([ids[0], ids[2]]);
  });

  it('moves a team up or down the order, but only before the draft starts', () => {
    const { db } = withPool();
    const [first, second] = draftOf(db).order;
    moveDraftTeam(db, second, -1);
    expect(draftOf(db).order.slice(0, 2)).toEqual([second, first]);
    moveDraftTeam(db, second, -1); // already first: nothing happens
    expect(draftOf(db).order[0]).toBe(second);
    startDraft(db);
    expect(() => moveDraftTeam(db, first, 1)).toThrow(/started/);
  });

  it('will not start without players in the pool', () => {
    const db = fresh();
    createDraft(db, { rounds: 1, snake: false });
    expect(() => startDraft(db)).toThrow(/pool/);
  });

  it('a pick puts the player on the team on the clock and logs a draft transaction', () => {
    const { db, ids } = withPool();
    expect(() => makeDraftPick(db, ids[0])).toThrow(/hasn't started/);
    startDraft(db);
    const team = draftOf(db).order[0];
    makeDraftPick(db, ids[1]);
    expect(draftOf(db).picks).toEqual([{ overall: 1, round: 1, pick: 1, teamId: team, playerId: ids[1] }]);
    expect(draftOf(db).pool).toEqual([ids[0], ids[2]]);
    expect(db.roster.find((r) => r.playerId === ids[1])).toMatchObject({ seasonId: 's1', teamId: team, fromWeek: 3, toWeek: null });
    expect(db.transactions.at(-1)).toMatchObject({ type: 'draft', playerId: ids[1], toTeamId: team, fromTeamId: null, week: 3 });
    expect(() => makeDraftPick(db, ids[1])).toThrow(/not in the draft pool/);
  });

  it('will not draft someone who signed with a team after joining the pool', () => {
    const { db, ids } = withPool();
    startDraft(db);
    db.roster.push({ seasonId: 's1', teamId: db.teams[0].id, playerId: ids[0], fromWeek: 3, toWeek: null });
    expect(() => makeDraftPick(db, ids[0])).toThrow(/already on/);
  });

  it('undoes the last pick: off the team, back in the pool, transaction gone', () => {
    const { db, ids } = withPool();
    startDraft(db);
    makeDraftPick(db, ids[0]);
    const txCount = db.transactions.length;
    undoDraftPick(db);
    expect(draftOf(db).picks).toEqual([]);
    expect(draftOf(db).pool).toContain(ids[0]);
    expect(db.roster.some((r) => r.playerId === ids[0])).toBe(false);
    expect(db.transactions).toHaveLength(txCount - 1);
    expect(() => undoDraftPick(db)).toThrow(/no picks/);
  });

  it('finishes by itself after the last pick, and can be undone back to live', () => {
    const db = fresh();
    createDraft(db, { rounds: 1, snake: false });
    const ids = [1, 2, 3, 4].map((n) => addToDraftPool(db, { username: `R${n}`, robloxUserId: 2000 + n }).id);
    startDraft(db);
    ids.forEach((id) => makeDraftPick(db, id));
    expect(draftOf(db).status).toBe('complete');
    undoDraftPick(db);
    expect(draftOf(db).status).toBe('live');
  });

  it('can be ended early once live, and deleted only before it starts', () => {
    const { db, ids } = withPool();
    expect(() => finishDraft(db)).toThrow(/hasn't started/);
    startDraft(db);
    expect(() => deleteDraft(db)).toThrow(/started/);
    finishDraft(db);
    expect(draftOf(db).status).toBe('complete');
    expect(() => removeFromDraftPool(db, ids[0])).toThrow(/over/);

    const other = withPool().db;
    deleteDraft(other);
    expect(other.drafts).toHaveLength(0);
  });

  it('uses the previous season reverse standings for a pre-season draft, and refuses a completed season', () => {
    const db = generateLeagueData({ teams: 4, totalWeeks: 3, weeksPlayed: 3, seed: 4 });
    startPlayoffs(db, [1, 1, 1]);
    for (const round of [0, 1, 2]) {
      for (const s of db.series.filter((x) => x.round === round && x.topTeamId && x.bottomTeamId)) {
        const game = addPlayoffGame(db, s.id);
        const pick = (teamId: string) => db.roster.find((r) => r.teamId === teamId && r.toWeek === null)!.playerId;
        applyGameResult(db, game.id, {
          homeScore: 20, awayScore: 10, potgPlayerId: pick(game.homeTeamId),
          lines: [
            { gameId: game.id, playerId: pick(game.homeTeamId), teamId: game.homeTeamId, stats: { ...emptyLine(), TwosMade: 10, TwosAttempted: 10 } },
            { gameId: game.id, playerId: pick(game.awayTeamId), teamId: game.awayTeamId, stats: { ...emptyLine(), TwosMade: 5, TwosAttempted: 5 } },
          ],
        });
      }
    }
    expect(() => createDraft(db, { rounds: 2, snake: true })).toThrow(/complete/);

    startNextSeason(db);
    const s1Standings = computeStandings(db.teams, db.games.filter((g) => g.seasonId === 's1'));
    createDraft(db, { rounds: 2, snake: true });
    expect(draftOf(db).seasonId).toBe('s2');
    expect(draftOf(db).order).toEqual(s1Standings.map((r) => r.teamId).reverse());
  });

  it('refuses re-adding an already drafted player, even if released later', () => {
    const { db, ids } = withPool();
    startDraft(db);
    makeDraftPick(db, ids[0]);
    releasePlayer(db, ids[0], 3);
    expect(() => addToDraftPool(db, { username: 'Rookie1001', robloxUserId: 1001 })).toThrow(/already been drafted/);
  });

  it('refuses undo without mutating picks if the drafted player was traded, released, or played', () => {
    const { db, ids } = withPool();
    startDraft(db);
    const pick = makeDraftPick(db, ids[0]);
    const otherTeam = db.teams.find((t) => t.id !== pick.teamId)!.id;
    tradePlayer(db, ids[0], otherTeam, 4);
    expect(() => undoDraftPick(db)).toThrow(/already been moved/);
    expect(draftOf(db).picks).toHaveLength(1);
    expect(draftOf(db).pool).not.toContain(ids[0]);

    const statsCase = withPool();
    startDraft(statsCase.db);
    const p2 = makeDraftPick(statsCase.db, statsCase.ids[0]);
    const game = statsCase.db.games.find(
      (g) => g.seasonId === 's1' && g.status === 'scheduled' && (g.homeTeamId === p2.teamId || g.awayTeamId === p2.teamId),
    )!;
    const opp = game.homeTeamId === p2.teamId ? game.awayTeamId : game.homeTeamId;
    const oppPlayer = statsCase.db.roster.find((r) => r.teamId === opp && r.toWeek === null)!.playerId;
    applyGameResult(statsCase.db, game.id, {
      homeScore: game.homeTeamId === p2.teamId ? 10 : 4,
      awayScore: game.awayTeamId === p2.teamId ? 10 : 4,
      potgPlayerId: p2.playerId,
      lines: [
        { gameId: game.id, playerId: p2.playerId, teamId: p2.teamId, stats: { ...emptyLine(), TwosMade: 5, TwosAttempted: 5 } },
        { gameId: game.id, playerId: oppPlayer, teamId: opp, stats: { ...emptyLine(), TwosMade: 2, TwosAttempted: 2 } },
      ],
    });
    expect(() => undoDraftPick(statsCase.db)).toThrow(/game stats/);
    expect(draftOf(statsCase.db).picks).toHaveLength(1);
  });

  it('parses a pasted round-by-round order and updates teams/settings before starting', () => {
    const full = generateLeagueData({ teams: 30, totalWeeks: 10, weeksPlayed: 6, seed: 1 });
    const parsed = parseDraftOrder(
      '1. Charlotte Hornets\n2. Brooklyn Nets\n3. Dallas MavericksRound 2\n4. Dallas Mavericks\n5. Brooklyn Nets\n6. Charlotte Hornets',
      full.teams,
    );
    expect(parsed).toEqual({ ok: true, order: ['cha', 'bkn', 'dal'] });

    const slots = draftSlots(parsed.ok ? parsed.order : [], 6, true);
    expect(slots).toHaveLength(18);
    expect(slots[2]).toMatchObject({ overall: 3, round: 1, pick: 3, teamId: 'dal' });
    expect(slots[3]).toMatchObject({ overall: 4, round: 2, pick: 1, teamId: 'dal' });

    expect(parseDraftOrder('1. NotARealTeam', full.teams).ok).toBe(false);

    createDraft(full, { rounds: 2, snake: false, order: ['cha', 'bkn', 'dal'] });
    updateDraftSettings(full, { rounds: 6, snake: true });
    expect(draftOf(full)).toMatchObject({ rounds: 6, snake: true, order: ['cha', 'bkn', 'dal'] });

    removeDraftTeam(full, 'bkn');
    expect(draftOf(full).order).toEqual(['cha', 'dal']);
    addDraftTeam(full, 'lal');
    expect(draftOf(full).order).toEqual(['cha', 'dal', 'lal']);
    setDraftOrder(full, ['lal', 'cha']);
    expect(draftOf(full).order).toEqual(['lal', 'cha']);

    addToDraftPool(full, { username: 'RookieOne', robloxUserId: 99999 });
    startDraft(full);
    expect(() => setDraftOrder(full, ['cha'])).toThrow(/started/);
    expect(() => updateDraftSettings(full, { rounds: 1, snake: false })).toThrow(/started/);
  });
});
