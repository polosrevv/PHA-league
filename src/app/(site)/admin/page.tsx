import Link from 'next/link';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getSeason, getTeams } from '@/data/repo';
import { advanceWeekAction } from './actions';
import styles from './admin.module.css';

// The admin home: pick a week, see its games, and enter results.
export default async function AdminGames(props: PageProps<'/admin'>) {
  const query = await props.searchParams;
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;

  const week = Number(query.week) || season.currentWeek;
  const [teams, games] = await Promise.all([getTeams(), getGames(season.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const weekGames = games.filter((g) => g.week === week && g.phase === 'regular');
  const unplayed = weekGames.filter((g) => g.status === 'scheduled').length;
  const status = (s: string) => (s === 'final' ? 'Final' : s === 'forfeit' ? 'Forfeit' : 'Not entered');

  return (
    <div className={styles.stack}>
      {typeof query.saved === 'string' && (
        <p className={`${styles.notice} ${styles.success}`}>
          Game saved. <Link href={`/games/${query.saved}`}>See the box score</Link>
        </p>
      )}

      <div className={styles.row}>
        <h2 style={{ margin: 0 }}>Week {week} games</h2>
        <span className="muted">
          {unplayed === 0 ? 'Every game has a result.' : `${unplayed} of ${weekGames.length} still need a result.`}
        </span>
      </div>

      <nav className={styles.row} aria-label="Weeks">
        {Array.from({ length: season.totalWeeks }, (_, i) => i + 1).map((w) => (
          <Link key={w} href={`/admin?week=${w}`} className={w === week ? styles.button : styles.ghost}>
            Week {w}
            {w === season.currentWeek ? ' (current)' : ''}
          </Link>
        ))}
      </nav>

      <ul className={styles.games}>
        {weekGames.map((g) => {
          const home = teamById.get(g.homeTeamId)!;
          const away = teamById.get(g.awayTeamId)!;
          return (
            <li key={g.id}>
              <span className={styles.matchup}>
                <TeamLogo team={away} size={24} /> {away.shortName}
                {g.status === 'final' ? ` ${g.awayScore}, ` : ' at '}
                <TeamLogo team={home} size={24} /> {home.shortName}
                {g.status === 'final' ? ` ${g.homeScore}` : ''}
              </span>
              <span className={styles.status}>{status(g.status)}</span>
              <Link href={`/admin/games/${g.id}`} className={g.status === 'scheduled' ? styles.button : styles.ghost}>
                {g.status === 'scheduled' ? 'Enter result' : 'Change result'}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className={styles.panel}>
        <h3>Current week: {season.currentWeek} of {season.totalWeeks}</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          The current week decides what the home page shows as this week&apos;s games. Move on once the week is done.
        </p>
        <form action={advanceWeekAction}>
          <button type="submit" className={styles.button} disabled={season.currentWeek >= season.totalWeeks}>
            Move to week {Math.min(season.currentWeek + 1, season.totalWeeks)}
          </button>
        </form>
      </div>
    </div>
  );
}
