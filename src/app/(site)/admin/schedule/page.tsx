import Link from 'next/link';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getSeason, getTeams } from '@/data/repo';
import { removeScheduledGameAction } from '../actions';
import styles from '../admin.module.css';
import AddGameForm from './AddGameForm';

// Set the weekly matchups: add games to a week, or remove games that haven't been played.
export default async function AdminSchedule(props: PageProps<'/admin/schedule'>) {
  const query = await props.searchParams;
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const week = Math.min(Math.max(Number(query.week) || season.currentWeek, 1), season.totalWeeks);
  const [teams, games] = await Promise.all([getTeams(), getGames(season.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const weekGames = games.filter((g) => g.week === week && g.phase === 'regular');
  const busy = new Set(weekGames.flatMap((g) => [g.homeTeamId, g.awayTeamId]));
  const free = teams.filter((t) => !busy.has(t.id)).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className={styles.stack}>
      <nav className={styles.row} aria-label="Weeks">
        {Array.from({ length: season.totalWeeks }, (_, i) => i + 1).map((w) => (
          <Link key={w} href={`/admin/schedule?week=${w}`} className={w === week ? styles.button : styles.ghost}>
            Week {w}
          </Link>
        ))}
      </nav>

      <h2 style={{ margin: 0 }}>Week {week}</h2>
      <ul className={styles.games}>
        {weekGames.map((g) => {
          const home = teamById.get(g.homeTeamId)!;
          const away = teamById.get(g.awayTeamId)!;
          return (
            <li key={g.id}>
              <span className={styles.matchup}>
                <TeamLogo team={away} size={22} /> {away.shortName} at <TeamLogo team={home} size={22} /> {home.shortName}
              </span>
              <span className={styles.status}>{g.status === 'scheduled' ? 'Not played yet' : 'Has a result'}</span>
              {g.status === 'scheduled' && (
                <form action={removeScheduledGameAction}>
                  <input type="hidden" name="gameId" value={g.id} />
                  <button type="submit" className={styles.danger}>
                    Remove
                  </button>
                </form>
              )}
            </li>
          );
        })}
        {weekGames.length === 0 && <li className="muted">No games this week yet.</li>}
      </ul>

      <section className={styles.panel}>
        <h3>Add a game to week {week}</h3>
        {free.length < 2 ? (
          <p className="muted" style={{ margin: 0 }}>Every team already has a game this week.</p>
        ) : (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              Teams without a game this week: {free.map((t) => t.shortName).join(', ')}.
            </p>
            <AddGameForm week={week} teams={free.map((t) => ({ id: t.id, name: t.name }))} />
          </>
        )}
      </section>
    </div>
  );
}
