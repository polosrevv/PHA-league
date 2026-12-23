'use client';
import { useActionState } from 'react';
import { addLeagueAdminAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

export default function LeagueAdminForm() {
  const [state, grant, busy] = useActionState<MessageState, FormData>(addLeagueAdminAction, {});
  return (
    <form action={grant} className={styles.stack} key={state.ok ?? 'league-admin-form'}>
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      <div className={styles.row}>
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
        <label className={styles.field} style={{ flex: 1 }}>
          Label / name (optional)
          <input name="label" className={styles.input} placeholder="e.g. @co-commish" maxLength={60} />
        </label>
        <button type="submit" className={styles.button} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          {busy ? 'Adding...' : 'Add admin'}
        </button>
      </div>
    </form>
  );
}
