// Every change an admin can make, as plain functions that edit the league data in place.
// The store (store.ts) loads the data, runs one of these, and saves it.
import { onTheClock } from '@/lib/draft';
import { buildBracket, seedTeams } from '@/lib/playoffs';
import { computeStandings } from '@/lib/standings';
import { hasAnyStat } from '@/lib/stats';
import {
  AWARDS, type AwardKey, type Draft, type Game, type NewsItem, type Player, type PlayerGameStats, type PlayoffSeries,
} from '@/lib/types';
import { makeSchedule, type LeagueData } from './fake/generate';

export function currentSeason(db: LeagueData) {
  return db.seasons[db.seasons.length - 1];
}

function findGame(db: LeagueData, gameId: string) {
  const game = db.games.find((g) => g.id === gameId);
  if (!game) throw new Error('That game does not exist.');
  return game;
}

export function requireTeam(db: LeagueData, teamId: string) {
  if (!db.teams.some((t) => t.id === teamId)) throw new Error('That team does not exist.');
}

function clearCaptainIfLeaving(db: LeagueData, teamId: string, playerId: string) {
  const setting = db.franchiseSettings?.find((s) => s.teamId === teamId);
  if (setting && setting.captainPlayerId === playerId) setting.captainPlayerId = null;
}

function addTransaction(db: LeagueData, t: Omit<LeagueData['transactions'][number], 'id' | 'seasonId'>) {
  const next = db.transactions.reduce((max, tx) => Math.max(max, Number(tx.id.replace(/\D/g, '')) || 0), 0) + 1;
  db.transactions.push({ id: `tx-${next}`, seasonId: currentSeason(db).id, ...t });
}

// The roster entry a player is on right now, if any.
export function openEntry(db: LeagueData, playerId: string) {
  return db.roster.find((r) => r.playerId === playerId && r.toWeek === null && r.seasonId === currentSeason(db).id);
}

function pendingAutoSignAction(
  db: LeagueData,
  game: Game,
  line: PlayerGameStats,
  respectReleaseHistory: boolean,
): 'sign' | 'extend' | null {
  if (!hasAnyStat(line.stats)) return null;
  if (!db.players.some((p) => p.id === line.playerId)) return null;
  if (!db.teams.some((t) => t.id === line.teamId)) return null;
  const existingEntry = openEntry(db, line.playerId);
  if (existingEntry) {
    return existingEntry.teamId === line.teamId && existingEntry.fromWeek > game.week ? 'extend' : null;
  }
  if (respectReleaseHistory && db.roster.some((r) => r.seasonId === game.seasonId && r.playerId === line.playerId)) {
    return null;
  }
  return 'sign';
}

function applyAutoSignLine(
  db: LeagueData,
  game: Game,
  line: PlayerGameStats,
  respectReleaseHistory: boolean,
): boolean {
  const action = pendingAutoSignAction(db, game, line, respectReleaseHistory);
  if (!action) return false;
  const player = db.players.find((p) => p.id === line.playerId)!;
  if (action === 'extend') {
    openEntry(db, player.id)!.fromWeek = game.week;
    return true;
  }
  signPlayer(db, {
    username: player.username,
    robloxUserId: player.robloxUserId,
    teamId: line.teamId,
    week: game.week,
  });
  const draft = db.drafts?.find((d) => d.seasonId === game.seasonId);
  if (draft && draft.status !== 'complete') {
    draft.pool = draft.pool.filter((id) => id !== player.id);
  }
  const card = db.cards?.find((c) => c.robloxUserId === player.robloxUserId);
  if (card) card.lookingForTeam = false;
  return true;
}

// Automatically signs unsigned players who put up non-zero stats in a game to the team they played for.
function autoSignGamePlayers(db: LeagueData, game: Game, lines: PlayerGameStats[]) {
  const season = currentSeason(db);
  if (!season || game.seasonId !== season.id) return;
  for (const line of lines) applyAutoSignLine(db, game, line, false);
}

function currentSeasonFinalGames(db: LeagueData): Game[] {
  const season = currentSeason(db);
  if (!season) return [];
  return db.games
    .filter((g) => g.seasonId === season.id && g.status === 'final')
    .sort((a, b) => a.week - b.week);
}

// True when previously saved games contain unsigned players with non-zero stats needing backfill.
export function needsUnsignedGameSync(db: LeagueData): boolean {
  const games = currentSeasonFinalGames(db);
  if (games.length === 0) return false;
  const gameById = new Map(games.map((g) => [g.id, g]));
  for (const line of db.stats) {
    const game = gameById.get(line.gameId);
    if (game && pendingAutoSignAction(db, game, line, true)) return true;
  }
  return false;
}

// Retroactively signs unsigned players from already-saved final games (without re-signing released players).
export function syncUnsignedGamePlayers(db: LeagueData): number {
  const games = currentSeasonFinalGames(db);
  let updated = 0;
  for (const game of games) {
    for (const line of db.stats) {
      if (line.gameId === game.id && applyAutoSignLine(db, game, line, true)) updated++;
    }
  }
  return updated;
}

function saveFinalGame(
  db: LeagueData,
  game: Game,
  result: { lines: PlayerGameStats[]; homeScore: number; awayScore: number; potgPlayerId: string },
) {
  if (result.homeScore === result.awayScore) throw new Error('A game cannot end in a tie.');
  autoSignGamePlayers(db, game, result.lines);
  db.stats = db.stats.filter((s) => s.gameId !== game.id).concat(result.lines);
  Object.assign(game, {
    status: 'final',
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    forfeitTeamId: null,
    potgPlayerId: result.potgPlayerId,
  });
  if (game.seriesId) updateSeries(db, game.seriesId);
}

export function applyGameResult(
  db: LeagueData,
  gameId: string,
  result: { lines: PlayerGameStats[]; homeScore: number; awayScore: number; potgPlayerId: string },
) {
  const game = findGame(db, gameId);
  if (game.status !== 'scheduled') throw new Error('This game already has a result. Clear it first.');
  saveFinalGame(db, game, result);
}

// Replaces an existing final box score cleanly without removing the game from the schedule.
export function updateGameResult(
  db: LeagueData,
  gameId: string,
  result: { lines: PlayerGameStats[]; homeScore: number; awayScore: number; potgPlayerId: string },
) {
  const game = findGame(db, gameId);
  if (game.status === 'forfeit') throw new Error('This game is a forfeit. Clear it first.');
  saveFinalGame(db, game, result);
}

export function recordForfeit(db: LeagueData, gameId: string, forfeitTeamId: string) {
  const game = findGame(db, gameId);
  if (game.status !== 'scheduled') throw new Error('This game already has a result. Clear it first.');
  if (forfeitTeamId !== game.homeTeamId && forfeitTeamId !== game.awayTeamId) throw new Error('That team is not in this game.');
  db.stats = db.stats.filter((s) => s.gameId !== gameId);
  Object.assign(game, { status: 'forfeit', homeScore: null, awayScore: null, forfeitTeamId, potgPlayerId: null });
  if (game.seriesId) updateSeries(db, game.seriesId);
}

// Undo a result: the game goes back to "not played yet".
export function resetGame(db: LeagueData, gameId: string) {
  const game = findGame(db, gameId);
  db.stats = db.stats.filter((s) => s.gameId !== gameId);
  Object.assign(game, { status: 'scheduled', homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null });
  if (game.seriesId) updateSeries(db, game.seriesId);
}

// Resolves any open signing offers for a player once they join a team or get drafted.
function resolvePendingSignOffers(
  db: LeagueData,
  seasonId: string,
  playerId: string,
  signedTeamId: string | null,
) {
  for (const offer of db.signOffers ?? []) {
    if (offer.seasonId !== seasonId || offer.playerId !== playerId || offer.status !== 'pending') continue;
    offer.status = signedTeamId && offer.teamId === signedTeamId ? 'accepted' : 'cancelled';
  }
}

export function signPlayer(
  db: LeagueData,
  input: { username: string; robloxUserId: number; teamId: string; week: number },
): Player {
  requireTeam(db, input.teamId);
  const existing = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (existing && openEntry(db, existing.id)) throw new Error(`${existing.username} is already on a team. Trade them instead.`);
  const player = ensurePlayerProfile(db, { username: input.username, robloxUserId: input.robloxUserId });
  const seasonId = currentSeason(db).id;
  db.roster.push({ seasonId, teamId: input.teamId, playerId: player.id, fromWeek: input.week, toWeek: null });
  addTransaction(db, { week: input.week, type: 'sign', playerId: player.id, fromTeamId: null, toTeamId: input.teamId });
  resolvePendingSignOffers(db, seasonId, player.id, input.teamId);
  return player;
}

// Finds or creates a player profile by Roblox account without signing them to any team roster.
export function ensurePlayerProfile(
  db: LeagueData,
  input: { username: string; robloxUserId: number },
): Player {
  const existing = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (existing) {
    existing.username = input.username;
    return existing;
  }
  const next = db.players.reduce((max, p) => Math.max(max, Number(p.id.replace(/\D/g, '')) || 0), 0) + 1;
  const player: Player = { id: `player-${next}`, robloxUserId: input.robloxUserId, username: input.username };
  db.players.push(player);
  return player;
}

// Ensures a player is eligible on `teamId` for `week` (signing them if free, or extending back if needed).
export function ensurePlayerOnGameRoster(
  db: LeagueData,
  input: { username: string; robloxUserId: number; teamId: string; week: number },
): Player {
  requireTeam(db, input.teamId);
  const existing = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (existing) {
    const entry = openEntry(db, existing.id);
    if (entry) {
      if (entry.teamId !== input.teamId) {
        const teamName = db.teams.find((t) => t.id === entry.teamId)?.shortName ?? entry.teamId;
        throw new Error(`${existing.username} is already on the ${teamName}. Trade or release them first.`);
      }
      existing.username = input.username;
      if (entry.fromWeek > input.week) entry.fromWeek = input.week;
      return existing;
    }
  }
  return signPlayer(db, input);
}

export function releasePlayer(db: LeagueData, playerId: string, week: number) {
  const entry = openEntry(db, playerId);
  if (!entry) throw new Error('That player is not on a team.');
  entry.toWeek = week - 1;
  clearCaptainIfLeaving(db, entry.teamId, playerId);
  addTransaction(db, { week, type: 'release', playerId, fromTeamId: entry.teamId, toTeamId: null });
}

export function tradePlayer(db: LeagueData, playerId: string, toTeamId: string, week: number) {
  requireTeam(db, toTeamId);
  const entry = openEntry(db, playerId);
  if (!entry) throw new Error('That player is not on a team.');
  if (entry.teamId === toTeamId) throw new Error('The player is already on that team.');
  entry.toWeek = week - 1;
  clearCaptainIfLeaving(db, entry.teamId, playerId);
  db.roster.push({ seasonId: entry.seasonId, teamId: toTeamId, playerId, fromWeek: week, toWeek: null });
  addTransaction(db, { week, type: 'trade', playerId, fromTeamId: entry.teamId, toTeamId });
}

export function setTeamOfTheWeek(db: LeagueData, week: number, teamId: string) {
  requireTeam(db, teamId);
  const seasonId = currentSeason(db).id;
  db.totw = db.totw.filter((t) => !(t.seasonId === seasonId && t.week === week));
  db.totw.push({ seasonId, week, teamId });
  db.totw.sort((a, b) => a.week - b.week);
}

export function advanceWeek(db: LeagueData) {
  const season = currentSeason(db);
  season.currentWeek = Math.min(season.currentWeek + 1, season.totalWeeks);
}

export function addNews(db: LeagueData, input: { title: string; body: string; date: string }): NewsItem {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) throw new Error('Give the post a title.');
  if (title.length > 200) throw new Error('Keep the title under 200 characters.');
  if (!body) throw new Error('Write some text for the post.');
  if (body.length > 20_000) throw new Error('Keep the post under 20,000 characters.');
  const next = db.news.reduce((max, n) => Math.max(max, Number(n.id.replace(/\D/g, '')) || 0), 0) + 1;
  const item = { id: `news-${next}`, seasonId: currentSeason(db).id, date: input.date, title, body };
  db.news.unshift(item); // newest first
  return item;
}

export function deleteNews(db: LeagueData, newsId: string) {
  db.news = db.news.filter((n) => n.id !== newsId);
}

export function setAward(db: LeagueData, award: AwardKey, playerId: string) {
  // Object.hasOwn, not "in": "in" would also accept built-in names like "toString".
  if (!Object.hasOwn(AWARDS, award)) throw new Error('That award does not exist.');
  if (!db.players.some((p) => p.id === playerId)) throw new Error('That player does not exist.');
  const seasonId = currentSeason(db).id;
  const existing = db.awards.find((a) => a.seasonId === seasonId && a.award === award);
  if (existing) existing.playerId = playerId;
  else db.awards.push({ seasonId, award, playerId });
}

export function removeAward(db: LeagueData, award: AwardKey) {
  const seasonId = currentSeason(db).id;
  db.awards = db.awards.filter((a) => !(a.seasonId === seasonId && a.award === award));
}

// ---------------------------------------------------------------------------------------------
// Playoffs and seasons
// ---------------------------------------------------------------------------------------------

const ROUNDS = 3; // quarterfinals, semifinals, final

function winnerOf(game: Game): string | null {
  if (game.status === 'forfeit') return game.forfeitTeamId === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
  if (game.status === 'final') return game.homeScore! > game.awayScore! ? game.homeTeamId : game.awayTeamId;
  return null;
}

function findSeries(db: LeagueData, seriesId: string): PlayoffSeries {
  const series = db.series.find((s) => s.id === seriesId);
  if (!series) throw new Error('That playoff series does not exist.');
  return series;
}

// The next-round series this one feeds, and whether its winner goes on top or on the bottom.
function feeds(db: LeagueData, series: PlayoffSeries) {
  if (series.round >= ROUNDS - 1) return null;
  const next = db.series.find(
    (s) => s.seasonId === series.seasonId && s.round === series.round + 1 && s.slot === Math.floor(series.slot / 2),
  )!;
  return { next, top: series.slot % 2 === 0 };
}

// Puts the winner (or nobody, if a result was cleared) into the next round, or records the champion.
function sendOn(db: LeagueData, series: PlayoffSeries) {
  const season = db.seasons.find((s) => s.id === series.seasonId)!;
  const target = feeds(db, series);
  const seed = series.winnerId === null ? null : series.winnerId === series.topTeamId ? series.topSeed : series.bottomSeed;
  if (!target) {
    season.championTeamId = series.winnerId;
    season.status = series.winnerId ? 'complete' : 'playoffs';
    return;
  }
  if (target.top) Object.assign(target.next, { topTeamId: series.winnerId, topSeed: seed });
  else Object.assign(target.next, { bottomTeamId: series.winnerId, bottomSeed: seed });
}

// Recounts a series' wins from its games, and moves the winner on once they've won enough.
function updateSeries(db: LeagueData, seriesId: string) {
  const series = findSeries(db, seriesId);
  const games = db.games.filter((g) => g.seriesId === seriesId);
  series.topWins = games.filter((g) => winnerOf(g) === series.topTeamId).length;
  series.bottomWins = games.filter((g) => winnerOf(g) === series.bottomTeamId).length;
  const needed = Math.ceil(series.bestOf / 2);
  const winner = series.topWins >= needed ? series.topTeamId : series.bottomWins >= needed ? series.bottomTeamId : null;
  if (winner !== series.winnerId) {
    series.winnerId = winner;
    sendOn(db, series);
  }
}

// Locks in the bracket from the final standings: 1v8, 4v5, 2v7, 3v6.
export function startPlayoffs(db: LeagueData, bestOf: number[]) {
  const season = currentSeason(db);
  if (season.status !== 'regular') throw new Error('The playoffs have already started.');
  if (bestOf.length !== ROUNDS || bestOf.some((n) => ![1, 3, 5, 7].includes(n))) {
    throw new Error('Each round must be best of 1, 3, 5 or 7.');
  }
  const regular = db.games.filter((g) => g.seasonId === season.id && g.phase === 'regular');
  if (regular.length === 0) throw new Error('Schedule and finish regular-season games before starting the playoffs.');
  const left = regular.filter((g) => g.status === 'scheduled').length;
  if (left > 0) throw new Error(`Finish the regular season first: ${left} games still need a result.`);

  const bracket = buildBracket(seedTeams(computeStandings(db.teams, regular)));
  bracket.rounds.forEach((round, r) =>
    round.matchups.forEach((m, slot) => {
      db.series.push({
        id: `${season.id}-r${r}-s${slot}`,
        seasonId: season.id,
        round: r,
        slot,
        bestOf: bestOf[r],
        topTeamId: m.top?.teamId ?? null,
        topSeed: m.top?.seed ?? null,
        bottomTeamId: m.bottom?.teamId ?? null,
        bottomSeed: m.bottom?.seed ?? null,
        topWins: 0,
        bottomWins: 0,
        winnerId: null,
      });
    }),
  );
  season.status = 'playoffs';

  // With fewer than 8 teams, a team with no opponent moves on automatically (a bye).
  for (const s of db.series.filter((x) => x.seasonId === season.id && x.round === 0)) {
    if (s.topTeamId && !s.bottomTeamId) {
      s.winnerId = s.topTeamId;
      sendOn(db, s);
    }
  }
}

// Adds the next game of a playoff series, with the higher seed at home.
export function addPlayoffGame(db: LeagueData, seriesId: string): Game {
  const series = findSeries(db, seriesId);
  if (series.winnerId) throw new Error('This series is already decided.');
  if (!series.topTeamId || !series.bottomTeamId) throw new Error('This series is still waiting for its teams.');
  const games = db.games.filter((g) => g.seriesId === seriesId);
  if (games.some((g) => g.status === 'scheduled')) throw new Error('The last game in this series still needs a result.');

  const season = db.seasons.find((s) => s.id === series.seasonId)!;
  const game: Game = {
    id: `${seriesId}-g${games.length + 1}`,
    seasonId: series.seasonId,
    week: season.totalWeeks + series.round + 1, // playoff rounds come after the regular weeks
    phase: 'playoffs',
    seriesId,
    homeTeamId: series.topTeamId,
    awayTeamId: series.bottomTeamId,
    status: 'scheduled',
    homeScore: null,
    awayScore: null,
    forfeitTeamId: null,
    potgPlayerId: null,
  };
  db.games.push(game);
  return game;
}

// Adds a regular-season game to a week of the current season's schedule.
export function addScheduledGame(db: LeagueData, week: number, homeTeamId: string, awayTeamId: string): Game {
  const season = currentSeason(db);
  if (season.status !== 'regular') throw new Error('The regular season is already over.');
  if (!Number.isInteger(week) || week < 1 || week > season.totalWeeks) throw new Error(`Pick a week from 1 to ${season.totalWeeks}.`);
  requireTeam(db, homeTeamId);
  requireTeam(db, awayTeamId);
  if (homeTeamId === awayTeamId) throw new Error("A team can't play itself.");
  const weekGames = db.games.filter((g) => g.seasonId === season.id && g.week === week && g.phase === 'regular');
  for (const teamId of [homeTeamId, awayTeamId]) {
    if (weekGames.some((g) => g.homeTeamId === teamId || g.awayTeamId === teamId)) {
      const name = db.teams.find((t) => t.id === teamId)!.shortName;
      throw new Error(`The ${name} already plays in week ${week}.`);
    }
  }
  const next = db.games.filter((g) => g.seasonId === season.id && g.week === week).length + 1;
  let id = `${season.id}-w${week}-g${next}`;
  while (db.games.some((g) => g.id === id)) id += 'x'; // never reuse an id
  const game: Game = {
    id, seasonId: season.id, week, phase: 'regular', homeTeamId, awayTeamId, status: 'scheduled',
    homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null,
  };
  db.games.push(game);
  return game;
}

// Removes a game that hasn't been played yet.
export function removeScheduledGame(db: LeagueData, gameId: string) {
  const game = findGame(db, gameId);
  if (game.status !== 'scheduled') throw new Error('That game already has a result. Clear the result first.');
  db.games = db.games.filter((g) => g.id !== gameId);
}

// Starts the next season once this one is finished: a new schedule, and every player who is
// on a team now starts the new season on the same team.
export function startNextSeason(db: LeagueData) {
  const season = currentSeason(db);
  if (season.status !== 'complete') throw new Error("The current season isn't finished yet. Crown a champion first.");
  const next = {
    id: `s${season.number + 1}`,
    number: season.number + 1,
    status: 'regular' as const,
    totalWeeks: season.totalWeeks,
    currentWeek: 1,
    championTeamId: null,
  };
  db.seasons.push(next);
  db.games.push(...makeSchedule(next.id, db.teams, next.totalWeeks));
  for (const r of db.roster.filter((x) => x.seasonId === season.id && x.toWeek === null)) {
    db.roster.push({ seasonId: next.id, teamId: r.teamId, playerId: r.playerId, fromWeek: 1, toWeek: null });
  }
}

// ---------------------------------------------------------------------------------------------
// The draft
// ---------------------------------------------------------------------------------------------

const MAX_DRAFT_ROUNDS = 10;

// The current season's draft.
function currentDraft(db: LeagueData): Draft {
  const draft = db.drafts.find((d) => d.seasonId === currentSeason(db).id);
  if (!draft) throw new Error('There is no draft this season. Set one up first.');
  return draft;
}

function requireSetup(draft: Draft) {
  if (draft.status !== 'setup') throw new Error('The draft has already started.');
}

function requireLive(draft: Draft) {
  if (draft.status === 'setup') throw new Error("The draft hasn't started yet.");
  if (draft.status === 'complete') throw new Error('The draft is over.');
}

// Sets up this season's draft. The order starts as the standings upside down (worst team first);
// for a brand-new season with no games played yet, it uses the previous season's standings.
// Admins can pass a custom order or adjust it before starting.
export function createDraft(db: LeagueData, input: { rounds: number; snake: boolean; order?: string[] }): Draft {
  const season = currentSeason(db);
  if (season.status === 'complete') throw new Error('This season is already complete. Start the next season first.');
  if (db.teams.length === 0) throw new Error('Add teams before setting up a draft.');
  if (db.drafts.some((d) => d.seasonId === season.id)) throw new Error('This season already has a draft.');
  if (!Number.isInteger(input.rounds) || input.rounds < 1 || input.rounds > MAX_DRAFT_ROUNDS) {
    throw new Error(`Pick from 1 to ${MAX_DRAFT_ROUNDS} rounds.`);
  }
  let order: string[];
  if (input.order) {
    validateDraftOrder(db, input.order);
    order = [...input.order];
  } else {
    const regular = db.games.filter((g) => g.seasonId === season.id && g.phase === 'regular');
    const anyPlayed = regular.some((g) => g.status !== 'scheduled');
    const prevSeason = db.seasons.length >= 2 ? db.seasons[db.seasons.length - 2] : null;
    const basisGames =
      !anyPlayed && prevSeason ? db.games.filter((g) => g.seasonId === prevSeason.id && g.phase === 'regular') : regular;
    order = computeStandings(db.teams, basisGames).map((r) => r.teamId).reverse();
  }
  const draft: Draft = {
    id: `${season.id}-draft`, seasonId: season.id, status: 'setup', rounds: input.rounds, snake: input.snake,
    order, pool: [], picks: [],
  };
  db.drafts.push(draft);
  return draft;
}

function validateDraftOrder(db: LeagueData, order: string[]) {
  if (order.length === 0) throw new Error('A draft needs at least one team.');
  if (new Set(order).size !== order.length) throw new Error('Each team can only appear once in Round 1.');
  for (const id of order) requireTeam(db, id);
}

// Replaces the Round 1 team order before the draft starts.
export function setDraftOrder(db: LeagueData, order: string[]) {
  const draft = currentDraft(db);
  requireSetup(draft);
  validateDraftOrder(db, order);
  draft.order = [...order];
}

// Removes a team from the draft before it starts.
export function removeDraftTeam(db: LeagueData, teamId: string) {
  const draft = currentDraft(db);
  requireSetup(draft);
  if (!draft.order.includes(teamId)) throw new Error('That team is not in the draft.');
  if (draft.order.length <= 1) throw new Error('A draft needs at least one team.');
  draft.order = draft.order.filter((id) => id !== teamId);
}

// Adds a team to the end of Round 1 before the draft starts.
export function addDraftTeam(db: LeagueData, teamId: string) {
  const draft = currentDraft(db);
  requireSetup(draft);
  requireTeam(db, teamId);
  if (draft.order.includes(teamId)) throw new Error('That team is already in the draft.');
  draft.order.push(teamId);
}

// Updates rounds or snake setting before the draft starts.
export function updateDraftSettings(db: LeagueData, input: { rounds: number; snake: boolean }) {
  const draft = currentDraft(db);
  requireSetup(draft);
  if (!Number.isInteger(input.rounds) || input.rounds < 1 || input.rounds > MAX_DRAFT_ROUNDS) {
    throw new Error(`Pick from 1 to ${MAX_DRAFT_ROUNDS} rounds.`);
  }
  draft.rounds = input.rounds;
  draft.snake = input.snake;
}

// Removes a draft that hasn't started.
export function deleteDraft(db: LeagueData) {
  const draft = currentDraft(db);
  requireSetup(draft);
  db.drafts = db.drafts.filter((d) => d !== draft);
}

// Adds a player to the pool by Roblox account, creating them if they're new to the league.
export function addToDraftPool(db: LeagueData, input: { username: string; robloxUserId: number }): Player {
  const draft = currentDraft(db);
  if (draft.status === 'complete') throw new Error('The draft is over.');
  let player = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (player) {
    const existingId = player.id;
    if (draft.pool.includes(existingId)) throw new Error(`${player.username} is already in the draft pool.`);
    if (draft.picks.some((p) => p.playerId === existingId)) throw new Error(`${player.username} has already been drafted.`);
    if (openEntry(db, existingId)) throw new Error(`${player.username} is already on a team.`);
    player.username = input.username; // keep the latest Roblox username
  } else {
    const next = db.players.reduce((max, p) => Math.max(max, Number(p.id.replace(/\D/g, '')) || 0), 0) + 1;
    player = { id: `player-${next}`, robloxUserId: input.robloxUserId, username: input.username };
    db.players.push(player);
  }
  draft.pool.push(player.id);
  return player;
}

export function removeFromDraftPool(db: LeagueData, playerId: string) {
  const draft = currentDraft(db);
  if (draft.status === 'complete') throw new Error('The draft is over.');
  draft.pool = draft.pool.filter((id) => id !== playerId);
}

// Moves a team one spot earlier (-1) or later (+1) in the draft order.
export function moveDraftTeam(db: LeagueData, teamId: string, by: -1 | 1) {
  const draft = currentDraft(db);
  requireSetup(draft);
  const from = draft.order.indexOf(teamId);
  if (from === -1) throw new Error('That team is not in the draft.');
  const to = from + by;
  if (to < 0 || to >= draft.order.length) return;
  [draft.order[from], draft.order[to]] = [draft.order[to], draft.order[from]];
}

export function startDraft(db: LeagueData) {
  const draft = currentDraft(db);
  requireSetup(draft);
  if (draft.pool.length === 0) throw new Error('Add players to the draft pool first.');
  draft.status = 'live';
}

// The team on the clock takes this player: they join the team now and the pick is logged.
export function makeDraftPick(db: LeagueData, playerId: string): Draft['picks'][number] {
  const draft = currentDraft(db);
  requireLive(draft);
  const slot = onTheClock(draft);
  if (!slot) throw new Error('Every pick has been made.');
  if (!draft.pool.includes(playerId)) throw new Error('That player is not in the draft pool.');
  const player = db.players.find((p) => p.id === playerId)!;
  if (openEntry(db, playerId)) throw new Error(`${player.username} is already on a team. Remove them from the pool.`);

  const week = currentSeason(db).currentWeek;
  const pick = { ...slot, playerId };
  draft.picks.push(pick);
  draft.pool = draft.pool.filter((id) => id !== playerId);
  db.roster.push({ seasonId: draft.seasonId, teamId: slot.teamId, playerId, fromWeek: week, toWeek: null });
  addTransaction(db, { week, type: 'draft', playerId, fromTeamId: null, toTeamId: slot.teamId });
  resolvePendingSignOffers(db, draft.seasonId, playerId, null);
  if (!onTheClock(draft)) draft.status = 'complete';
  return pick;
}

// Takes back the last pick, as if it never happened.
export function undoDraftPick(db: LeagueData) {
  const draft = currentDraft(db);
  if (draft.status === 'setup') throw new Error("The draft hasn't started yet.");
  const pick = draft.picks[draft.picks.length - 1];
  if (!pick) throw new Error('There are no picks to undo.');

  const playerName = db.players.find((p) => p.id === pick.playerId)?.username ?? 'That player';
  const rosterIndex = db.roster.findLastIndex(
    (r) => r.seasonId === draft.seasonId && r.playerId === pick.playerId && r.teamId === pick.teamId && r.toWeek === null,
  );
  if (rosterIndex === -1) throw new Error(`Can't undo: ${playerName} has already been moved since being drafted.`);

  const entry = db.roster[rosterIndex];
  const seasonGames = new Map(db.games.filter((g) => g.seasonId === draft.seasonId).map((g) => [g.id, g]));
  const playedSince = db.stats.some((s) => {
    if (s.playerId !== pick.playerId || s.teamId !== pick.teamId) return false;
    const g = seasonGames.get(s.gameId);
    return g !== undefined && g.week >= entry.fromWeek;
  });
  if (playedSince) throw new Error(`Can't undo: ${playerName} already has game stats since being drafted.`);

  draft.picks.pop();
  db.roster.splice(rosterIndex, 1);
  const txIndex = db.transactions.findLastIndex(
    (t) => t.type === 'draft' && t.seasonId === draft.seasonId && t.playerId === pick.playerId && t.toTeamId === pick.teamId,
  );
  if (txIndex !== -1) db.transactions.splice(txIndex, 1);
  if (!draft.pool.includes(pick.playerId)) draft.pool.push(pick.playerId);
  draft.status = 'live';
}

// Ends the draft before every pick is made (for example, when the pool runs out).
export function finishDraft(db: LeagueData) {
  const draft = currentDraft(db);
  requireLive(draft);
  draft.status = 'complete';
}
