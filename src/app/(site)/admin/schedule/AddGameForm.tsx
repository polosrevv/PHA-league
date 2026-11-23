'use client';
// Add a game to the chosen week: pick the home and away teams.
import { useActionState } from 'react';
import { addScheduledGameAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

type Props = { week: number; teams: { id: string; name: string }[] };

export default function AddGameForm({ week, teams }: Props) {
  const [state, add, adding] = useActionState<MessageState, FormData>(addScheduledGameAction, {});
  const select = (name: string, label: string) => (
    <label className={styles.field}>
      {label}
      <select name={name} className={styles.select} required defaultValue="">
        <option value="" disabled>
          Pick a team
        </option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <form action={add} className={styles.stack}>
      <input type="hidden" name="week" value={week} />
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      <div className={styles.row}>
        {select('awayTeamId', 'Away team')}
        {select('homeTeamId', 'Home team')}
        <button type="submit" className={styles.button} disabled={adding} style={{ alignSelf: 'flex-end' }}>
          {adding ? 'Adding...' : 'Add game'}
        </button>
      </div>
    </form>
  );
}
