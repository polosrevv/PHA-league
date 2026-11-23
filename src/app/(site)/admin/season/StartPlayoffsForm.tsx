'use client';
// Pick how long each playoff round is, then lock in the bracket.
import { useActionState } from 'react';
import { startPlayoffsAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

const ROUNDS = ['Quarterfinals', 'Semifinals', 'Final'];

export default function StartPlayoffsForm({ disabled }: { disabled: boolean }) {
  const [state, start, starting] = useActionState<MessageState, FormData>(startPlayoffsAction, {});
  return (
    <form action={start} className={styles.stack}>
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      <div className={styles.row}>
        {ROUNDS.map((name, i) => (
          <label key={name} className={styles.field}>
            {name}
            <select name={`round${i}`} className={styles.select} defaultValue={i === 2 ? '5' : '3'}>
              {[1, 3, 5, 7].map((n) => (
                <option key={n} value={n}>
                  Best of {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div>
        <button type="submit" className={styles.button} disabled={disabled || starting}>
          {starting ? 'Starting...' : 'Start the playoffs'}
        </button>
      </div>
    </form>
  );
}
