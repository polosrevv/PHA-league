'use client';
import { useActionState } from 'react';
import { setFranchiseOwnerAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

export default function OwnerForm({ teams }: { teams: { id: string; name: string }[] }) {
  const [state, assign, busy] = useActionState<MessageState, FormData>(setFranchiseOwnerAction, {});
  return (
    <form action={assign} className={styles.stack} key={state.ok ?? 'owner-form'}>
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      <div className={styles.row}>
        <label className={styles.field} style={{ flex: 1 }}>
          Franchise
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
        <label className={styles.field} style={{ flex: 1 }}>
          Discord User ID
          <input
            name="discordUserId"
            className={styles.input}
            required
            placeholder="e.g. 1140705360462745770"
            autoComplete="off"
          />
        </label>
        <label className={styles.field}>
          Label / name (optional)
          <input name="label" className={styles.input} placeholder="e.g. @polosrevv" maxLength={60} />
        </label>
        <button type="submit" className={styles.button} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          {busy ? 'Saving...' : 'Assign owner'}
        </button>
      </div>
    </form>
  );
}
