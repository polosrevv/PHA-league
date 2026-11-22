import { getAwards, getPlayers, getSeason } from '@/data/repo';
import { AWARDS, type AwardKey } from '@/lib/types';
import { removeAwardAction, setAwardAction } from '../actions';
import styles from '../admin.module.css';

// Give out this season's awards. Each award goes to one player; saving again replaces the pick.
export default async function AdminAwards() {
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const [players, awards] = await Promise.all([getPlayers(), getAwards(season.id)]);
  const sorted = [...players].sort((a, b) => a.username.localeCompare(b.username));
  const winner = (key: AwardKey) => awards.find((a) => a.award === key)?.playerId ?? '';

  return (
    <div className={styles.stack}>
      <p className="muted" style={{ margin: 0 }}>
        Season {season.number} awards. Winners show on their player pages.
      </p>
      <ul className={styles.games}>
        {(Object.keys(AWARDS) as AwardKey[]).map((key) => (
          <li key={key}>
            <span className={styles.matchup}>{AWARDS[key]}</span>
            <form action={setAwardAction} className={styles.row}>
              <input type="hidden" name="award" value={key} />
              <select name="playerId" className={styles.select} defaultValue={winner(key)} aria-label={`${AWARDS[key]} winner`}>
                <option value="" disabled>
                  Pick a player
                </option>
                {sorted.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.username}
                  </option>
                ))}
              </select>
              <button type="submit" className={styles.button}>
                Save
              </button>
            </form>
            {winner(key) && (
              <form action={removeAwardAction}>
                <input type="hidden" name="award" value={key} />
                <button type="submit" className={styles.danger}>
                  Remove
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
