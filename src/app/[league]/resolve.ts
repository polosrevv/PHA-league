// Shared by every league page: checks the league in the URL and finds the season
// (?season=N, or the latest one). Shows the 404 page if either doesn't exist.
import { notFound } from 'next/navigation';
import { isLeagueId, type LeagueId } from '@/config/league';
import { getSeason } from '@/data/repo';
import type { Season } from '@/lib/types';

type SearchParams = Record<string, string | string[] | undefined>;

export async function resolveLeagueSeason(
  params: Promise<{ league: string }>,
  searchParams: Promise<SearchParams>,
): Promise<{ league: LeagueId; season: Season; query: SearchParams }> {
  const { league } = await params;
  const query = await searchParams;
  if (!isLeagueId(league)) notFound();

  const raw = typeof query.season === 'string' ? Number(query.season) : undefined;
  const season = await getSeason(league, raw && Number.isInteger(raw) ? raw : undefined);
  if (!season) notFound();
  if (query.season !== undefined && season.number !== raw) notFound();

  return { league, season, query };
}
