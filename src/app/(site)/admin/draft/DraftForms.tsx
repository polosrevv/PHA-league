'use client';
// The admin draft forms that report back a message (success or the rule that was broken).
import { useActionState } from 'react';
import type { Draft } from '@/lib/types';
import {
  addToDraftPoolAction, createDraftAction, deleteDraftAction, finishDraftAction, makeDraftPickAction, startDraftAction,
  undoDraftPickAction, type MessageState,
} from '../actions';
import styles from '../admin.module.css';

function Message({ state }: { state: MessageState }) {
  if (state.error) return <p className={`${styles.notice} ${styles.error}`} role="alert">{state.error}</p>;
  if (state.ok) return <p className={`${styles.notice} ${styles.success}`}>{state.ok}</p>;
  return null;
}

export function CreateDraftForm() {
  const [state, create, busy] = useActionState<MessageState, FormData>(createDraftAction, {});
  return (
    <form action={create} className={styles.stack}>
      <Message state={state} />
      <div className={styles.row}>
        <label className={styles.field}>
          Rounds
          <input name="rounds" type="number" min={1} max={10} defaultValue={2} required className={styles.input} style={{ width: 100 }} />
        </label>
        <label className={styles.check} style={{ alignSelf: 'flex-end', paddingBottom: 10 }}>
          <input name="snake" type="checkbox" defaultChecked /> Snake order (every other round runs backwards)
        </label>
        <button type="submit" className={styles.button} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          Set up the draft
        </button>
      </div>
    </form>
  );
}

export function AddToPoolForm() {
  const [state, add, busy] = useActionState<MessageState, FormData>(addToDraftPoolAction, {});
  return (
    // A new key after each add clears the username field for the next player.
    <form action={add} className={styles.stack} key={state.ok ?? 'pool'}>
      <Message state={state} />
      <div className={styles.row}>
        <label className={styles.field}>
          Roblox username
          <input name="username" className={styles.input} required autoComplete="off" />
        </label>
        <button type="submit" className={styles.button} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          {busy ? 'Adding...' : 'Add to pool'}
        </button>
      </div>
    </form>
  );
}

type PickProps = { teamName: string; label: string; players: { id: string; username: string }[] };

export function MakePickForm({ teamName, label, players }: PickProps) {
  const [state, pick, busy] = useActionState<MessageState, FormData>(makeDraftPickAction, {});
  return (
    <form action={pick} className={styles.stack}>
      <Message state={state} />
      <div className={styles.row}>
        <label className={styles.field}>
          {label} for the {teamName}
          <select name="playerId" className={styles.select} required defaultValue="" key={`${label}-${players.length}`}>
            <option value="" disabled>
              Pick a player
            </option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.username}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={styles.button} disabled={busy} style={{ alignSelf: 'flex-end' }}>
          {busy ? 'Saving...' : 'Make pick'}
        </button>
      </div>
    </form>
  );
}

const BUTTONS = {
  start: { action: startDraftAction, label: 'Start the draft', style: 'button', confirm: null },
  undo: { action: undoDraftPickAction, label: 'Undo last pick', style: 'ghost', confirm: 'Undo the last pick? The player goes back to the pool.' },
  finish: { action: finishDraftAction, label: 'End the draft now', style: 'danger', confirm: 'End the draft now? Picks not made yet are skipped.' },
  delete: { action: deleteDraftAction, label: 'Delete this draft', style: 'danger', confirm: 'Delete this draft and its pool?' },
} as const;

type ButtonKind = keyof typeof BUTTONS;

// Draft control buttons with one shared message bar so an error never shifts the row.
export function DraftActions({ status, hasPicks }: { status: Draft['status']; hasPicks: boolean }) {
  const [state, run, busy] = useActionState<MessageState, FormData>(async (_prev, form) => {
    const kind = form.get('kind');
    if (typeof kind !== 'string' || !Object.hasOwn(BUTTONS, kind)) return {};
    return BUTTONS[kind as ButtonKind].action();
  }, {});

  const visible: ButtonKind[] = [
    ...(status === 'setup' ? (['start'] as const) : []),
    ...(status !== 'setup' && hasPicks ? (['undo'] as const) : []),
    ...(status === 'live' ? (['finish'] as const) : []),
    ...(status === 'setup' ? (['delete'] as const) : []),
  ];
  if (visible.length === 0) return null;

  return (
    <form action={run} className={styles.stack}>
      <Message state={state} />
      <div className={styles.row}>
        {visible.map((kind) => {
          const b = BUTTONS[kind];
          return (
            <button
              key={kind}
              type="submit"
              name="kind"
              value={kind}
              className={styles[b.style]}
              disabled={busy}
              onClick={(e) => {
                if (b.confirm && !window.confirm(b.confirm)) e.preventDefault();
              }}
            >
              {b.label}
            </button>
          );
        })}
      </div>
    </form>
  );
}
