import { getGames, getSeason, getTeams, getTeamsOfTheWeek } from '@/data/repo';
import { setTotwAction } from '../actions';
import styles from '../admin.module.css';

// Pick the Team of the Week for each week that has been played.
export default async function AdminTotw() {
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const [teams, games, picks] = await Promise.all([getTeams(), getGames(season.id), getTeamsOfTheWeek(season.id)]);
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const playedWeeks = [...new Set(games.filter((g) => g.status !== 'scheduled').map((g) => g.week))].sort((a, b) => b - a);
  const pickFor = (week: number) => picks.find((p) => p.week === week)?.teamId ?? '';

  return (
    <div className={styles.stack}>
      <p className="muted" style={{ margin: 0 }}>Newest week first. Changing a pick replaces the old one.</p>
      {playedWeeks.length === 0 && <p className="empty card">No weeks have been played yet.</p>}
      <ul className={styles.games}>
        {playedWeeks.map((week) => (
          <li key={week}>
            <span className={styles.matchup}>Week {week}</span>
            <form action={setTotwAction} className={styles.row}>
              <input type="hidden" name="week" value={week} />
              <select name="teamId" className={styles.select} defaultValue={pickFor(week)} aria-label={`Team of the week for week ${week}`}>
                <option value="" disabled>
                  Pick a team
                </option>
                {sorted.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button type="submit" className={styles.button}>
                Save
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
