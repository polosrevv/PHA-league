// The only way pages read league data. It reads from the store (a local file for now);
// later the store moves to Supabase, and these functions and the pages won't change.
import type {
  Award, Game, NewsItem, Player, PlayerGameStats, RosterEntry, Season, Team, TeamOfTheWeek, Transaction,
} from '@/lib/types';
import { readDB } from './store';

// Seasons, oldest first.
export async function getSeasons(): Promise<Season[]> {
  return [...readDB().seasons].sort((a, b) => a.number - b.number);
}

// A season by number, or the latest one when no number is given.
export async function getSeason(seasonNumber?: number): Promise<Season | null> {
  const seasons = await getSeasons();
  if (seasonNumber === undefined) return seasons[seasons.length - 1] ?? null;
  return seasons.find((s) => s.number === seasonNumber) ?? null;
}

export async function getTeams(): Promise<Team[]> {
  return readDB().teams;
}

export async function getTeam(teamId: string): Promise<Team | null> {
  return readDB().teams.find((t) => t.id === teamId) ?? null;
}

export async function getPlayers(): Promise<Player[]> {
  return readDB().players;
}

export async function getPlayer(playerId: string): Promise<Player | null> {
  return readDB().players.find((p) => p.id === playerId) ?? null;
}

// The player with this Roblox account, if they're in the league.
export async function getPlayerByRobloxId(robloxUserId: number): Promise<Player | null> {
  return readDB().players.find((p) => p.robloxUserId === robloxUserId) ?? null;
}

export async function getGames(seasonId: string): Promise<Game[]> {
  return readDB().games.filter((g) => g.seasonId === seasonId);
}

export async function getGame(gameId: string): Promise<Game | null> {
  return readDB().games.find((g) => g.id === gameId) ?? null;
}

export async function getGameStats(gameId: string): Promise<PlayerGameStats[]> {
  return readDB().stats.filter((s) => s.gameId === gameId);
}

export async function getSeasonStats(seasonId: string): Promise<PlayerGameStats[]> {
  const gameIds = new Set((await getGames(seasonId)).map((g) => g.id));
  return readDB().stats.filter((s) => gameIds.has(s.gameId));
}

export async function getRoster(seasonId: string): Promise<RosterEntry[]> {
  return readDB().roster.filter((r) => r.seasonId === seasonId);
}

export async function getTransactions(seasonId: string): Promise<Transaction[]> {
  return readDB().transactions.filter((t) => t.seasonId === seasonId);
}

export async function getTeamsOfTheWeek(seasonId: string): Promise<TeamOfTheWeek[]> {
  return readDB().totw.filter((t) => t.seasonId === seasonId);
}

// News posts, newest first.
export async function getNews(): Promise<NewsItem[]> {
  return readDB().news;
}

// Awards, for one season or (with no season) for every season.
export async function getAwards(seasonId?: string): Promise<Award[]> {
  return readDB().awards.filter((a) => !seasonId || a.seasonId === seasonId);
}
