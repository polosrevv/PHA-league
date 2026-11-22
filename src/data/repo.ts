// The only way pages read league data. Right now it's backed by fake data;
// later these same functions will query Supabase, and the pages won't change.
import type { Game, Player, PlayerGameStats, RosterEntry, Season, Team, TeamOfTheWeek, Transaction } from '@/lib/types';
import { generateLeagueData } from './fake/generate';

const DATA = generateLeagueData({ teams: 30, totalWeeks: 10, weeksPlayed: 6, seed: 1 });

// Seasons, oldest first.
export async function getSeasons(): Promise<Season[]> {
  return [...DATA.seasons].sort((a, b) => a.number - b.number);
}

// A season by number, or the latest one when no number is given.
export async function getSeason(seasonNumber?: number): Promise<Season | null> {
  const seasons = await getSeasons();
  if (seasonNumber === undefined) return seasons[seasons.length - 1] ?? null;
  return seasons.find((s) => s.number === seasonNumber) ?? null;
}

export async function getTeams(): Promise<Team[]> {
  return DATA.teams;
}

export async function getTeam(teamId: string): Promise<Team | null> {
  return DATA.teams.find((t) => t.id === teamId) ?? null;
}

export async function getPlayers(): Promise<Player[]> {
  return DATA.players;
}

export async function getPlayer(playerId: string): Promise<Player | null> {
  return DATA.players.find((p) => p.id === playerId) ?? null;
}

// The player with this Roblox account, if they're in the league.
export async function getPlayerByRobloxId(robloxUserId: number): Promise<Player | null> {
  return DATA.players.find((p) => p.robloxUserId === robloxUserId) ?? null;
}

export async function getGames(seasonId: string): Promise<Game[]> {
  return DATA.games.filter((g) => g.seasonId === seasonId);
}

export async function getGame(gameId: string): Promise<Game | null> {
  return DATA.games.find((g) => g.id === gameId) ?? null;
}

export async function getGameStats(gameId: string): Promise<PlayerGameStats[]> {
  return DATA.stats.filter((s) => s.gameId === gameId);
}

export async function getSeasonStats(seasonId: string): Promise<PlayerGameStats[]> {
  const gameIds = new Set((await getGames(seasonId)).map((g) => g.id));
  return DATA.stats.filter((s) => gameIds.has(s.gameId));
}

export async function getRoster(seasonId: string): Promise<RosterEntry[]> {
  return DATA.roster.filter((r) => r.seasonId === seasonId);
}

export async function getTransactions(seasonId: string): Promise<Transaction[]> {
  return DATA.transactions.filter((t) => t.seasonId === seasonId);
}

export async function getTeamsOfTheWeek(seasonId: string): Promise<TeamOfTheWeek[]> {
  return DATA.totw.filter((t) => t.seasonId === seasonId);
}
