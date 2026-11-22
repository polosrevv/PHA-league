'use client';
// Two steps: paste the export and check it, then confirm the preview and save.
import { useActionState, useState } from 'react';
import { previewGame, saveGame, type PreviewState } from '../../actions';
import styles from '../../admin.module.css';

type TeamInfo = { id: string; name: string };
type Props = { gameId: string; home: TeamInfo; away: TeamInfo };

export default function GameEntryForm({ gameId, home, away }: Props) {
  const [state, check, checking] = useActionState<PreviewState, FormData>(previewGame, { step: 'paste' });
  const [editing, setEditing] = useState(false);

  if (state.step === 'preview' && !editing) {
    const sideOf = (teamId: string) => state.lines.filter((l) => l.teamId === teamId).sort((a, b) => b.points - a.points);
    return (
      <form action={saveGame} className={styles.stack}>
        <input type="hidden" name="gameId" value={gameId} />
        <input type="hidden" name="exportText" value={state.exportText} />
        {state.swapSides && <input type="hidden" name="swapSides" value="on" />}

        <p className={`${styles.notice} ${styles.success}`}>Everything checks out. Look it over, then save.</p>
        <div className={styles.twoCol}>
          {[
            { team: away, score: state.awayScore },
            { team: home, score: state.homeScore },
          ].map(({ team, score }) => (
            <div key={team.id} className={`${styles.panel} ${styles.previewTeam}`}>
              <h3>
                {team.name} <span className={styles.score}>{score}</span>
              </h3>
              <ul>
                {sideOf(team.id).map((l) => (
                  <li key={l.playerId}>
                    <span>{l.username}</span>
                    <strong>{l.points} pts</strong>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <label className={styles.field}>
          Player of the game
          <span>Suggested: the top scorer on the winning team.</span>
          <select name="potgPlayerId" defaultValue={state.suggestedPotg} className={styles.select}>
            {state.lines.map((l) => (
              <option key={l.playerId} value={l.playerId}>
                {l.username} ({l.points} pts)
              </option>
            ))}
          </select>
        </label>

        <div className={styles.row}>
          <button type="submit" className={styles.button}>
            Save game
          </button>
          <button type="button" className={styles.ghost} onClick={() => setEditing(true)}>
            Change the export
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={(form) => { setEditing(false); check(form); }} className={styles.stack}>
      <input type="hidden" name="gameId" value={gameId} />
      {state.step === 'paste' && state.errors && (
        <div className={`${styles.notice} ${styles.error}`} role="alert">
          The export can&apos;t be saved yet:
          <ul className={styles.errorList}>
            {state.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <label className={styles.field}>
        Practical stats export
        <span>After the game, press &quot;Export stats&quot; in Practical and paste what it copies here.</span>
        <textarea
          name="exportText"
          className={styles.textarea}
          defaultValue={state.step === 'preview' ? state.exportText : ''}
          placeholder='{"Home":{"username":{"TwosMade":3, ...}},"Away":{...}}'
          required
        />
      </label>
      <label className={styles.check}>
        <input type="checkbox" name="swapSides" defaultChecked={state.step === 'preview' && state.swapSides} />
        In Practical, &quot;Home&quot; was the {away.name} (swap the sides)
      </label>
      <div>
        <button type="submit" className={styles.button} disabled={checking}>
          {checking ? 'Checking...' : 'Check the stats'}
        </button>
      </div>
    </form>
  );
}
