import TeamLogo from '@/components/TeamLogo';
import { getPlayers, getRoster, getSeason, getTeams } from '@/data/repo';
import { releasePlayerAction, tradePlayerAction } from '../actions';
import styles from '../admin.module.css';
import SignPlayerForm from './SignPlayerForm';

// Sign, trade and release players. Every move is logged as a transaction for the current week.
export default async function AdminRosters() {
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const [teams, players, roster] = await Promise.all([getTeams(), getPlayers(), getRoster(season.id)]);
  const playerById = new Map(players.map((p) => [p.id, p]));
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const teamOptions = sorted.map((t) => ({ id: t.id, name: t.name }));

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <h3>Sign a player</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Moves count from the current week (week {season.currentWeek}).
        </p>
        <SignPlayerForm teams={teamOptions} />
      </section>

      <h2 style={{ marginBottom: 0 }}>Rosters</h2>
      {sorted.map((team) => {
        const current = roster.filter((r) => r.teamId === team.id && r.toWeek === null);
        return (
          <details key={team.id} className={styles.panel}>
            <summary className={styles.row} style={{ cursor: 'pointer', fontWeight: 700 }}>
              <TeamLogo team={team} size={26} /> {team.name}
              <span className="muted" style={{ fontWeight: 500 }}>
                {current.length} players
              </span>
            </summary>
            <ul className={styles.games} style={{ marginTop: 12 }}>
              {current.map((entry) => {
                const player = playerById.get(entry.playerId)!;
                return (
                  <li key={entry.playerId}>
                    <span className={styles.matchup}>{player.username}</span>
                    <form action={tradePlayerAction} className={styles.row}>
                      <input type="hidden" name="playerId" value={player.id} />
                      <select name="toTeamId" className={styles.select} defaultValue="" aria-label={`Trade ${player.username} to`}>
                        <option value="" disabled>
                          Trade to...
                        </option>
                        {teamOptions
                          .filter((t) => t.id !== team.id)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </select>
                      <button type="submit" className={styles.ghost}>
                        Trade
                      </button>
                    </form>
                    <form action={releasePlayerAction}>
                      <input type="hidden" name="playerId" value={player.id} />
                      <button type="submit" className={styles.danger}>
                        Release
                      </button>
                    </form>
                  </li>
                );
              })}
              {current.length === 0 && <li className="muted">No players yet.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
