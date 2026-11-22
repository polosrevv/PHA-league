import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import GameGrid from '@/components/GameGrid';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getSeasons, getTeams } from '@/data/repo';
import { resolveSeason } from '../resolve';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage(props: PageProps<'/schedule'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games, seasons] = await Promise.all([getTeams(), getGames(season.id), getSeasons()]);
  const weeks = Array.from({ length: season.totalWeeks }, (_, i) => i + 1);
  const isCurrent = (week: number) => season.status === 'regular' && week === season.currentWeek;

  return (
    <>
      <PageHeader title="Schedule and scores" actions={<SeasonSelect seasons={seasons} current={season.number} />} />
      {/* Week tabs: jump straight to any week. Finished weeks are filled in, this week is gold. */}
      <nav className={styles.weeks} aria-label="Weeks">
        {weeks.map((week) => {
          const state = isCurrent(week) ? styles.now : week < season.currentWeek ? styles.done : '';
          return (
            <a key={week} href={`#week-${week}`} className={`${styles.week} ${state}`} aria-current={isCurrent(week) ? 'true' : undefined}>
              <span>Week</span>
              <strong>{week}</strong>
            </a>
          );
        })}
      </nav>

      {weeks.map((week) => (
        <section key={week} id={`week-${week}`} className={`section ${styles.weekSection}`}>
          <h2 className={styles.weekTitle}>
            Week {week} {isCurrent(week) && <span className={styles.tag}>This week</span>}
          </h2>
          <GameGrid games={games.filter((g) => g.week === week && g.phase === 'regular')} teams={teams} />
        </section>
      ))}
    </>
  );
}
