import type { Metadata } from 'next';
import Bracket from '@/components/Bracket';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { buildBracket, seedTeams } from '@/lib/playoffs';
import { computeStandings } from '@/lib/standings';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Playoffs' };

export default async function PlayoffsPage(props: PageProps<'/playoffs'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(), getGames(season.id), getSeasons()]);
  const bracket = buildBracket(seedTeams(computeStandings(teams, games)));

  return (
    <>
      <div className="page-head">
        <h1>Playoffs</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>
      {season.status === 'regular' && (
        <p className="muted">
          Projected bracket — if the season ended today. Seeds come straight from the standings.
        </p>
      )}
      <Bracket bracket={bracket} teams={teams} />
    </>
  );
}
