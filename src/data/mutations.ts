// Every change an admin can make, as plain functions that edit the league data in place.
// The store (store.ts) loads the data, runs one of these, and saves it.
import { AWARDS, type AwardKey, type NewsItem, type Player, type PlayerGameStats } from '@/lib/types';
import type { LeagueData } from './fake/generate';

function currentSeason(db: LeagueData) {
  return db.seasons[db.seasons.length - 1];
}

function findGame(db: LeagueData, gameId: string) {
  const game = db.games.find((g) => g.id === gameId);
  if (!game) throw new Error('That game does not exist.');
  return game;
}

function requireTeam(db: LeagueData, teamId: string) {
  if (!db.teams.some((t) => t.id === teamId)) throw new Error('That team does not exist.');
}

function addTransaction(db: LeagueData, t: Omit<LeagueData['transactions'][number], 'id' | 'seasonId'>) {
  const next = db.transactions.reduce((max, tx) => Math.max(max, Number(tx.id.replace(/\D/g, '')) || 0), 0) + 1;
  db.transactions.push({ id: `tx-${next}`, seasonId: currentSeason(db).id, ...t });
}

// The roster entry a player is on right now, if any.
function openEntry(db: LeagueData, playerId: string) {
  return db.roster.find((r) => r.playerId === playerId && r.toWeek === null && r.seasonId === currentSeason(db).id);
}

export function applyGameResult(
  db: LeagueData,
  gameId: string,
  result: { lines: PlayerGameStats[]; homeScore: number; awayScore: number; potgPlayerId: string },
) {
  const game = findGame(db, gameId);
  db.stats = db.stats.filter((s) => s.gameId !== gameId).concat(result.lines);
  Object.assign(game, {
    status: 'final',
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    forfeitTeamId: null,
    potgPlayerId: result.potgPlayerId,
  });
}

export function recordForfeit(db: LeagueData, gameId: string, forfeitTeamId: string) {
  const game = findGame(db, gameId);
  if (forfeitTeamId !== game.homeTeamId && forfeitTeamId !== game.awayTeamId) throw new Error('That team is not in this game.');
  db.stats = db.stats.filter((s) => s.gameId !== gameId);
  Object.assign(game, { status: 'forfeit', homeScore: null, awayScore: null, forfeitTeamId, potgPlayerId: null });
}

// Undo a result: the game goes back to "not played yet".
export function resetGame(db: LeagueData, gameId: string) {
  const game = findGame(db, gameId);
  db.stats = db.stats.filter((s) => s.gameId !== gameId);
  Object.assign(game, { status: 'scheduled', homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null });
}

export function signPlayer(
  db: LeagueData,
  input: { username: string; robloxUserId: number; teamId: string; week: number },
): Player {
  requireTeam(db, input.teamId);
  let player = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (player && openEntry(db, player.id)) throw new Error(`${player.username} is already on a team. Trade them instead.`);
  if (!player) {
    const next = db.players.reduce((max, p) => Math.max(max, Number(p.id.replace(/\D/g, '')) || 0), 0) + 1;
    player = { id: `player-${next}`, robloxUserId: input.robloxUserId, username: input.username };
    db.players.push(player);
  } else {
    player.username = input.username; // keep the latest Roblox username
  }
  db.roster.push({ seasonId: currentSeason(db).id, teamId: input.teamId, playerId: player.id, fromWeek: input.week, toWeek: null });
  addTransaction(db, { week: input.week, type: 'sign', playerId: player.id, fromTeamId: null, toTeamId: input.teamId });
  return player;
}

export function releasePlayer(db: LeagueData, playerId: string, week: number) {
  const entry = openEntry(db, playerId);
  if (!entry) throw new Error('That player is not on a team.');
  entry.toWeek = week - 1;
  addTransaction(db, { week, type: 'release', playerId, fromTeamId: entry.teamId, toTeamId: null });
}

export function tradePlayer(db: LeagueData, playerId: string, toTeamId: string, week: number) {
  requireTeam(db, toTeamId);
  const entry = openEntry(db, playerId);
  if (!entry) throw new Error('That player is not on a team.');
  if (entry.teamId === toTeamId) throw new Error('The player is already on that team.');
  entry.toWeek = week - 1;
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
  if (!body) throw new Error('Write some text for the post.');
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
