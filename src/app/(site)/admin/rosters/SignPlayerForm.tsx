'use client';
// Sign a player by their Roblox username. The site looks up their Roblox account to get their id.
import { useActionState } from 'react';
import { signPlayerAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

export default function SignPlayerForm({ teams }: { teams: { id: string; name: string }[] }) {
  const [state, sign, signing] = useActionState<MessageState, FormData>(signPlayerAction, {});
  return (
    <form action={sign} className={styles.stack}>
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      <div className={styles.row}>
        <label className={styles.field}>
          Roblox username
          <input name="username" className={styles.input} required autoComplete="off" />
        </label>
        <label className={styles.field}>
          Team
          <select name="teamId" className={styles.select} required defaultValue="">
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
        <button type="submit" className={styles.button} disabled={signing} style={{ alignSelf: 'flex-end' }}>
          {signing ? 'Signing...' : 'Sign player'}
        </button>
      </div>
    </form>
  );
}
