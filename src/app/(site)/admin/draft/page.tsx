import Link from 'next/link';
import TeamLogo from '@/components/TeamLogo';
import { getDraft, getPlayers, getSeason, getTeams } from '@/data/repo';
import { onTheClock } from '@/lib/draft';
import type { Player } from '@/lib/types';
import { moveDraftTeamAction, removeDraftTeamAction, removeFromDraftPoolAction } from '../actions';
import styles from '../admin.module.css';
import {
  AddDraftTeamForm, AddToPoolForm, CreateDraftForm, DraftActions, DraftSettingsForm, MakePickForm, SetDraftOrderForm,
} from './DraftForms';

// Run this season's draft: set it up, fill the pool, set the order, then enter each pick.
// Every pick puts the player on the team straight away and shows up in transactions.
export default async function AdminDraft() {
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const [draft, teams, players] = await Promise.all([getDraft(season.id), getTeams(), getPlayers()]);

  if (!draft) {
    return (
      <section className={styles.panel}>
        <h3 style={{ marginTop: 0 }}>Set up the season {season.number} draft</h3>
        {season.status === 'complete' ? (
          <p className="muted" style={{ marginBottom: 0 }}>
            Season {season.number} is complete. <Link href="/admin/season">Start season {season.number + 1}</Link> before setting up the next draft.
          </p>
        ) : (
          <>
            <p className="muted">
              The order starts with the worst record picking first, or you can paste your own list below.
            </p>
            <CreateDraftForm />
          </>
        )}
      </section>
    );
  }

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const pool = draft.pool
    .map((id) => playerById.get(id))
    .filter((p): p is Player => Boolean(p))
    .sort((a, b) => a.username.localeCompare(b.username));
  const inDraft = new Set(draft.order);
  const missingTeams = teams
    .filter((t) => !inDraft.has(t.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((t) => ({ id: t.id, name: t.name }));
  const slot = onTheClock(draft);
  const clockTeam = slot ? teamById.get(slot.teamId) : undefined;
  const totalPicks = draft.rounds * draft.order.length;
  const statusText = { setup: 'Not started', live: 'Live', complete: 'Finished' }[draft.status];

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <div className={styles.row} style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>
            Season {season.number} draft: {statusText}
          </h3>
          <span className="muted">
            {draft.order.length} teams · {draft.rounds} {draft.rounds === 1 ? 'round' : 'rounds'},{' '}
            {draft.snake ? 'snake order' : 'same order every round'}, {draft.picks.length} of {totalPicks} picks made.{' '}
            <Link href="/draft">See the public draft board</Link>
          </span>
        </div>
        {draft.status === 'setup' && <DraftSettingsForm rounds={draft.rounds} snake={draft.snake} />}
        {draft.status === 'setup' && pool.length === 0 && (
          <p className="muted" style={{ margin: '10px 0 0' }}>
            Add at least one player to the pool before starting.
          </p>
        )}
        {draft.status === 'complete' && (
          <p className="muted" style={{ margin: '8px 0 0' }}>
            Draft complete — picked players are already on their team&apos;s <Link href="/admin/rosters">roster</Link>.
          </p>
        )}
      </section>

      {draft.status === 'live' && slot && clockTeam && (
        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }} className={styles.row}>
            <TeamLogo team={clockTeam} size={30} /> On the clock: {clockTeam.name}
          </h3>
          {pool.length > 0 ? (
            <MakePickForm
              label={`Round ${slot.round}, pick ${slot.pick} (#${slot.overall})`}
              teamName={clockTeam.shortName}
              players={pool.map((p) => ({ id: p.id, username: p.username }))}
            />
          ) : (
            <p className="muted">The pool is empty. Add more players, or end the draft.</p>
          )}
        </section>
      )}

      <DraftActions status={draft.status} hasPicks={draft.picks.length > 0} />

      <div className={styles.twoCol}>
        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>
            {draft.status === 'complete' ? 'Unpicked players' : 'Player pool'} ({pool.length})
          </h3>
          {draft.status !== 'complete' && <AddToPoolForm />}
          <ul className={styles.games} style={{ marginTop: 14 }}>
            {pool.map((p) => (
              <li key={p.id}>
                <span className={styles.matchup} style={{ minWidth: 0 }}>{p.username}</span>
                {draft.status !== 'complete' && (
                  <form action={removeFromDraftPoolAction}>
                    <input type="hidden" name="playerId" value={p.id} />
                    <button type="submit" className={styles.danger}>
                      Remove
                    </button>
                  </form>
                )}
              </li>
            ))}
            {pool.length === 0 && <li className="muted">No players in the pool.</li>}
          </ul>
        </section>

        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>
            {draft.status === 'setup' ? `Round 1 order (${draft.order.length} teams)` : 'Picks'}
          </h3>
          {draft.status === 'setup' ? (
            <>
              <SetDraftOrderForm />
              <ol className={styles.games} style={{ marginTop: 14 }}>
                {draft.order.map((teamId, i) => {
                  const team = teamById.get(teamId);
                  if (!team) return null;
                  return (
                    <li key={teamId}>
                      <span className={styles.matchup} style={{ minWidth: 0 }}>
                        <span className="muted" style={{ width: 24 }}>{i + 1}</span>
                        <TeamLogo team={team} size={22} /> {team.name}
                      </span>
                      <div className={styles.row} style={{ gap: 6 }}>
                        <form action={moveDraftTeamAction} className={styles.row} style={{ gap: 6 }}>
                          <input type="hidden" name="teamId" value={teamId} />
                          <button type="submit" name="by" value="up" className={styles.ghost} disabled={i === 0} aria-label={`Move ${team.shortName} up`}>
                            ↑
                          </button>
                          <button type="submit" name="by" value="down" className={styles.ghost} disabled={i === draft.order.length - 1} aria-label={`Move ${team.shortName} down`}>
                            ↓
                          </button>
                        </form>
                        {draft.order.length > 1 && (
                          <form action={removeDraftTeamAction}>
                            <input type="hidden" name="teamId" value={teamId} />
                            <button type="submit" className={styles.danger} aria-label={`Remove ${team.shortName} from draft`}>
                              Remove
                            </button>
                          </form>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <AddDraftTeamForm teams={missingTeams} />
            </>
          ) : (
            <ol className={styles.games} style={{ marginTop: 14 }}>
              {[...draft.picks].reverse().map((p) => {
                const team = teamById.get(p.teamId);
                return (
                  <li key={p.overall}>
                    <span className={styles.matchup} style={{ minWidth: 0 }}>
                      <span className="muted" style={{ width: 40 }}>#{p.overall}</span>
                      {team && <TeamLogo team={team} size={22} />}
                      {playerById.get(p.playerId)?.username ?? 'Unknown player'}
                    </span>
                    <span className="muted">Round {p.round}, pick {p.pick}</span>
                  </li>
                );
              })}
              {draft.picks.length === 0 && <li className="muted">No picks yet.</li>}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
