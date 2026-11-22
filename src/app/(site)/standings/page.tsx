import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import { PLAYOFF_TEAMS } from '@/config/league';
import SeasonSelect from '@/components/SeasonSelect';
import StandingsTable from '@/components/StandingsTable';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { recentForm } from '@/lib/form';
import { computeStandings } from '@/lib/standings';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Standings' };

export default async function StandingsPage(props: PageProps<'/standings'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(), getGames(season.id), getSeasons()]);
  const rows = computeStandings(teams, games);
  const form = new Map(teams.map((t) => [t.id, recentForm(t.id, games)]));

  return (
    <>
      <PageHeader title="Standings" description="Top 8 make the playoffs. Ties go to head-to-head record, then point differential." actions={<SeasonSelect seasons={seasons} current={season.number} />} />
      <StandingsTable rows={rows} teams={teams} playoffLine={PLAYOFF_TEAMS} form={form} />
    </>
  );
}
