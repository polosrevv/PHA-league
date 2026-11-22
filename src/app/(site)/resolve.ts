// Shared by pages that show one season: finds the season from ?season=N
// (or the latest one). Shows the 404 page if that season doesn't exist.
import { notFound } from 'next/navigation';
import { getSeason } from '@/data/repo';
import type { Season } from '@/lib/types';

type SearchParams = Record<string, string | string[] | undefined>;

export async function resolveSeason(
  searchParams: Promise<SearchParams>,
): Promise<{ season: Season; query: SearchParams }> {
  const query = await searchParams;
  const raw = typeof query.season === 'string' ? Number(query.season) : undefined;
  const season = await getSeason(raw && Number.isInteger(raw) ? raw : undefined);
  if (!season) notFound();
  if (query.season !== undefined && season.number !== raw) notFound();
  return { season, query };
}
