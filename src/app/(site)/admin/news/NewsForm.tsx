'use client';
// Write a news post. It appears on the News page and the home page right away.
import { useActionState } from 'react';
import { addNewsAction, type MessageState } from '../actions';
import styles from '../admin.module.css';

export default function NewsForm() {
  const [state, post, posting] = useActionState<MessageState, FormData>(addNewsAction, {});
  return (
    // A new key after each successful post clears the form fields.
    <form action={post} className={styles.stack} key={state.ok ?? 'form'}>
      {state.ok && <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>}
      {state.error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
      <label className={styles.field}>
        Title
        <input name="title" className={styles.input} maxLength={120} required />
      </label>
      <label className={styles.field}>
        Text
        <span>Plain text. Leave a blank line to start a new paragraph.</span>
        <textarea name="body" className={styles.textarea} style={{ fontFamily: 'inherit', fontSize: '1rem' }} required />
      </label>
      <div>
        <button type="submit" className={styles.button} disabled={posting}>
          {posting ? 'Posting...' : 'Post'}
        </button>
      </div>
    </form>
  );
}
