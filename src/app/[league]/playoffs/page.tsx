import type { Metadata } from 'next';
import Bracket from '@/components/Bracket';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { buildBracket, seedTeams } from '@/lib/playoffs';
import { computeStandings } from '@/lib/standings';
import { resolveLeagueSeason } from '../resolve';

export const metadata: Metadata = { title: 'Playoffs' };

export default async function PlayoffsPage(props: PageProps<'/[league]/playoffs'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(league), getGames(season.id), getSeasons(league)]);
  const bracket = buildBracket(seedTeams(computeStandings(teams, games)));

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Playoffs</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>
      {season.status === 'regular' && (
        <p className="muted">
          Projected bracket — if the season ended today. Seeds come straight from the standings.
        </p>
      )}
      <Bracket bracket={bracket} teams={teams} league={league} />
    </>
  );
}
