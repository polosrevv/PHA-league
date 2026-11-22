import type { Metadata } from 'next';
import { PLAYOFF_TEAMS } from '@/config/league';
import SeasonSelect from '@/components/SeasonSelect';
import StandingsTable from '@/components/StandingsTable';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { computeStandings } from '@/lib/standings';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Standings' };

export default async function StandingsPage(props: PageProps<'/standings'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(), getGames(season.id), getSeasons()]);
  const rows = computeStandings(teams, games);

  return (
    <>
      <div className="page-head">
        <h1>Standings</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>
      <p className="muted">
        Top {PLAYOFF_TEAMS} make the playoffs. Ties go to head-to-head record, then point differential.
      </p>
      <StandingsTable rows={rows} teams={teams} playoffLine={PLAYOFF_TEAMS} />
    </>
  );
}
