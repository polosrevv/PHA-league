import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import Bracket from '@/components/Bracket';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { fmtRecord } from '@/lib/format';
import { buildBracket, seedTeams } from '@/lib/playoffs';
import { computeStandings } from '@/lib/standings';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Playoffs' };

export default async function PlayoffsPage(props: PageProps<'/playoffs'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(), getGames(season.id), getSeasons()]);
  const standings = computeStandings(teams, games);
  const bracket = buildBracket(seedTeams(standings));
  const records = new Map(standings.map((r) => [r.teamId, fmtRecord(r.wins, r.losses)]));

  return (
    <>
      <PageHeader
        title="Playoffs"
        description={
          season.status === 'regular'
            ? 'Projected bracket: how it would look if the season ended today, seeded straight from the standings.'
            : undefined
        }
        actions={<SeasonSelect seasons={seasons} current={season.number} />}
      />
      <Bracket bracket={bracket} teams={teams} records={records} />
    </>
  );
}
