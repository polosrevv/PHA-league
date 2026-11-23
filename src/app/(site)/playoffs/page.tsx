import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import Bracket from '@/components/Bracket';
import Icon from '@/components/Icon';
import SeasonSelect from '@/components/SeasonSelect';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getSeasons, getSeries, getTeams } from '@/data/repo';
import { fmtRecord } from '@/lib/format';
import { buildBracket, seedTeams, type Bracket as BracketData } from '@/lib/playoffs';
import { computeStandings } from '@/lib/standings';
import type { PlayoffSeries } from '@/lib/types';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Playoffs' };

const ROUND_NAMES = ['Quarterfinals', 'Semifinals', 'Final'];

// Turns the real playoff series into the bracket shape the Bracket component draws.
function bracketFromSeries(series: PlayoffSeries[]): BracketData {
  return {
    rounds: ROUND_NAMES.map((name, round) => ({
      name,
      matchups: series
        .filter((s) => s.round === round)
        .map((s) => ({
          top: s.topTeamId ? { seed: s.topSeed ?? 0, teamId: s.topTeamId } : null,
          bottom: s.bottomTeamId ? { seed: s.bottomSeed ?? 0, teamId: s.bottomTeamId } : null,
          bestOf: s.bestOf,
          topWins: s.topWins,
          bottomWins: s.bottomWins,
          winnerId: s.winnerId,
        })),
    })),
  };
}

export default async function PlayoffsPage(props: PageProps<'/playoffs'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons, series] = await Promise.all([
    getTeams(), getGames(season.id), getSeasons(), getSeries(season.id),
  ]);
  const standings = computeStandings(teams, games);
  const records = new Map(standings.map((r) => [r.teamId, fmtRecord(r.wins, r.losses)]));
  // Before the playoffs start, show what the bracket would be if the season ended today.
  const projected = series.length === 0;
  const bracket = projected ? buildBracket(seedTeams(standings)) : bracketFromSeries(series);
  const champion = season.championTeamId ? teams.find((t) => t.id === season.championTeamId) : undefined;

  return (
    <>
      <PageHeader
        title="Playoffs"
        description={
          projected
            ? 'Projected bracket: how it would look if the season ended today, seeded straight from the standings.'
            : `Season ${season.number} playoffs. The number beside each team is games won in the series.`
        }
        actions={<SeasonSelect seasons={seasons} current={season.number} />}
      />
      {champion && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            marginBottom: 24,
            padding: '18px 22px 22px',
            color: '#fff',
            borderRadius: 'var(--radius-lg)',
            background: champion.color,
            borderBottom: `8px solid ${champion.secondaryColor}`,
          }}
        >
          <span style={{ display: 'grid', placeItems: 'center', width: 84, height: 84, borderRadius: '50%', background: '#fff', flex: 'none' }}>
            <TeamLogo team={champion} size={64} />
          </span>
          <div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, opacity: 0.9 }}>
              <Icon name="trophy" size={16} /> Season {season.number} champions
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: 'clamp(1.8rem, 5vw, 2.6rem)' }}>{champion.name}</h2>
          </div>
        </div>
      )}
      <Bracket bracket={bracket} teams={teams} records={projected ? records : undefined} />
    </>
  );
}
