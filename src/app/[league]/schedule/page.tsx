import type { Metadata } from 'next';
import GameGrid from '@/components/GameGrid';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { resolveLeagueSeason } from '../resolve';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage(props: PageProps<'/[league]/schedule'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(league), getGames(season.id), getSeasons(league)]);
  const weeks = Array.from({ length: season.totalWeeks }, (_, i) => i + 1);
  const isCurrent = (week: number) => season.status === 'regular' && week === season.currentWeek;

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Schedule &amp; Scores</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>
      {season.status === 'regular' && (
        <p>
          <a href={`#week-${season.currentWeek}`}>Jump to this week (Week {season.currentWeek}) ↓</a>
        </p>
      )}
      {weeks.map((week) => (
        <section key={week} id={`week-${week}`} className="section">
          <h2>
            Week {week} {isCurrent(week) && <span className="muted">· This week</span>}
          </h2>
          <GameGrid games={games.filter((g) => g.week === week && g.phase === 'regular')} teams={teams} league={league} />
        </section>
      ))}
    </>
  );
}
