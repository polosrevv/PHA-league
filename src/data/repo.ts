// The only way pages read league data. It reads from the store (a local file for now);
// later the store moves to Supabase, and these functions and the pages won't change.
import type {
  Award, Draft, FranchiseOwner, FranchiseSettings, Game, GameProposal, LeagueAdmin, NewsItem, Player, PlayerCard,
  PlayerGameStats, PlayoffSeries, RosterEntry, Season, SignOffer, Team, TeamOfTheWeek, TradeProposal, Transaction,
} from '@/lib/types';
import { readDB } from './store';

// Seasons, oldest first.
export async function getSeasons(): Promise<Season[]> {
  return [...(await readDB()).seasons].sort((a, b) => a.number - b.number);
}

// A season by number, or the latest one when no number is given.
export async function getSeason(seasonNumber?: number): Promise<Season | null> {
  const seasons = await getSeasons();
  if (seasonNumber === undefined) return seasons[seasons.length - 1] ?? null;
  return seasons.find((s) => s.number === seasonNumber) ?? null;
}

export async function getTeams(): Promise<Team[]> {
  return (await readDB()).teams;
}

export async function getTeam(teamId: string): Promise<Team | null> {
  return (await readDB()).teams.find((t) => t.id === teamId) ?? null;
}

export async function getPlayers(): Promise<Player[]> {
  return (await readDB()).players;
}

export async function getPlayer(playerId: string): Promise<Player | null> {
  return (await readDB()).players.find((p) => p.id === playerId) ?? null;
}

// The player with this Roblox account, if they're in the league.
export async function getPlayerByRobloxId(robloxUserId: number): Promise<Player | null> {
  return (await readDB()).players.find((p) => p.robloxUserId === robloxUserId) ?? null;
}

export async function getGames(seasonId: string): Promise<Game[]> {
  return (await readDB()).games.filter((g) => g.seasonId === seasonId);
}

export async function getGame(gameId: string): Promise<Game | null> {
  return (await readDB()).games.find((g) => g.id === gameId) ?? null;
}

export async function getGameStats(gameId: string): Promise<PlayerGameStats[]> {
  return (await readDB()).stats.filter((s) => s.gameId === gameId);
}

export async function getSeasonStats(seasonId: string): Promise<PlayerGameStats[]> {
  const gameIds = new Set((await getGames(seasonId)).map((g) => g.id));
  return (await readDB()).stats.filter((s) => gameIds.has(s.gameId));
}

export async function getRoster(seasonId: string): Promise<RosterEntry[]> {
  return (await readDB()).roster.filter((r) => r.seasonId === seasonId);
}

export async function getTransactions(seasonId: string): Promise<Transaction[]> {
  return (await readDB()).transactions.filter((t) => t.seasonId === seasonId);
}

export async function getTeamsOfTheWeek(seasonId: string): Promise<TeamOfTheWeek[]> {
  return (await readDB()).totw.filter((t) => t.seasonId === seasonId);
}

// News posts, newest first.
export async function getNews(): Promise<NewsItem[]> {
  return (await readDB()).news;
}

// Awards, for one season or (with no season) for every season.
export async function getAwards(seasonId?: string): Promise<Award[]> {
  return (await readDB()).awards.filter((a) => !seasonId || a.seasonId === seasonId);
}

// Playoff series for a season (empty until the playoffs start).
export async function getSeries(seasonId: string): Promise<PlayoffSeries[]> {
  return (await readDB()).series.filter((s) => s.seasonId === seasonId).sort((a, b) => a.round - b.round || a.slot - b.slot);
}

// A season's draft, if it has one.
export async function getDraft(seasonId: string): Promise<Draft | null> {
  return (await readDB()).drafts.find((d) => d.seasonId === seasonId) ?? null;
}

export async function getOwners(): Promise<FranchiseOwner[]> {
  return (await readDB()).owners;
}

export async function getLeagueAdmins(): Promise<LeagueAdmin[]> {
  return (await readDB()).admins ?? [];
}

export async function getOwnedTeamIds(discordUserId: string): Promise<string[]> {
  return (await readDB()).owners.filter((o) => o.discordUserId === discordUserId).map((o) => o.teamId);
}

export async function getPlayerCards(): Promise<PlayerCard[]> {
  return (await readDB()).cards;
}

export async function getPlayerCard(robloxUserId: number): Promise<PlayerCard | null> {
  return (await readDB()).cards.find((c) => c.robloxUserId === robloxUserId) ?? null;
}

export async function getTradeProposals(seasonId: string): Promise<TradeProposal[]> {
  return (await readDB()).tradeProposals.filter((t) => t.seasonId === seasonId);
}

export async function getGameProposals(seasonId: string): Promise<GameProposal[]> {
  return (await readDB()).gameProposals.filter((g) => g.seasonId === seasonId);
}

export async function getFranchiseSettings(): Promise<FranchiseSettings[]> {
  return (await readDB()).franchiseSettings;
}

export async function getSignOffers(seasonId: string): Promise<SignOffer[]> {
  return (await readDB()).signOffers.filter((s) => s.seasonId === seasonId);
}

export async function getPlayerPendingSignOffers(seasonId: string, robloxUserId: number): Promise<SignOffer[]> {
  return (await readDB()).signOffers.filter(
    (s) => s.seasonId === seasonId && s.robloxUserId === robloxUserId && s.status === 'pending',
  );
}
