// The only way pages read league data. Right now it's backed by fake data;
// later these same functions will query Supabase, and the pages won't change.
import type { LeagueId } from '@/config/league';
import type { Game, Player, PlayerGameStats, RosterEntry, Season, Team, TeamOfTheWeek, Transaction } from '@/lib/types';
import { generateLeagueData, type LeagueData } from './fake/generate';

const DATA: Record<LeagueId, LeagueData> = {
  na: generateLeagueData('na', { teams: 12, totalWeeks: 10, weeksPlayed: 6, seed: 1 }),
  eu: generateLeagueData('eu', { teams: 30, totalWeeks: 10, weeksPlayed: 6, seed: 2 }),
};
const ALL = Object.values(DATA);

// Seasons, oldest first.
export async function getSeasons(league: LeagueId): Promise<Season[]> {
  return [...DATA[league].seasons].sort((a, b) => a.number - b.number);
}

// A season by number, or the latest one when no number is given.
export async function getSeason(league: LeagueId, seasonNumber?: number): Promise<Season | null> {
  const seasons = await getSeasons(league);
  if (seasonNumber === undefined) return seasons[seasons.length - 1] ?? null;
  return seasons.find((s) => s.number === seasonNumber) ?? null;
}

export async function getTeams(league: LeagueId): Promise<Team[]> {
  return DATA[league].teams;
}

export async function getTeam(league: LeagueId, teamId: string): Promise<Team | null> {
  return DATA[league].teams.find((t) => t.id === teamId) ?? null;
}

export async function getPlayers(league: LeagueId): Promise<Player[]> {
  return DATA[league].players;
}

export async function getPlayer(league: LeagueId, playerId: string): Promise<Player | null> {
  return DATA[league].players.find((p) => p.id === playerId) ?? null;
}

export async function getGames(seasonId: string): Promise<Game[]> {
  return ALL.flatMap((d) => d.games).filter((g) => g.seasonId === seasonId);
}

export async function getGame(league: LeagueId, gameId: string): Promise<Game | null> {
  return DATA[league].games.find((g) => g.id === gameId) ?? null;
}

export async function getGameStats(gameId: string): Promise<PlayerGameStats[]> {
  return ALL.flatMap((d) => d.stats).filter((s) => s.gameId === gameId);
}

export async function getSeasonStats(seasonId: string): Promise<PlayerGameStats[]> {
  const gameIds = new Set((await getGames(seasonId)).map((g) => g.id));
  return ALL.flatMap((d) => d.stats).filter((s) => gameIds.has(s.gameId));
}

export async function getRoster(seasonId: string): Promise<RosterEntry[]> {
  return ALL.flatMap((d) => d.roster).filter((r) => r.seasonId === seasonId);
}

export async function getTransactions(seasonId: string): Promise<Transaction[]> {
  return ALL.flatMap((d) => d.transactions).filter((t) => t.seasonId === seasonId);
}

export async function getTeamsOfTheWeek(seasonId: string): Promise<TeamOfTheWeek[]> {
  return ALL.flatMap((d) => d.totw).filter((t) => t.seasonId === seasonId);
}
