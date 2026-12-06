'use client';
import { useActionState, useState } from 'react';
import type { MessageState } from '../admin/actions';
import adminStyles from '../admin/admin.module.css';
import {
  ownerReleasePlayerAction, ownerSignByUsernameAction, ownerSignFreeAgentAction, proposeGameAction,
  proposeTradeAction, respondGameAction, respondSignOfferAction, respondTradeAction, updateFranchiseSettingsAction,
} from './actions';
import styles from './page.module.css';

function Notice({ state }: { state: MessageState }) {
  if (state.error) return <p className={`${adminStyles.notice} ${adminStyles.error}`} role="alert">{state.error}</p>;
  if (state.ok) return <p className={`${adminStyles.notice} ${adminStyles.success}`}>{state.ok}</p>;
  return null;
}

export function SignByUsernameForm({ teamId }: { teamId: string }) {
  const [state, sign, busy] = useActionState<MessageState, FormData>(ownerSignByUsernameAction, {});
  return (
    <form action={sign} className={adminStyles.stack} key={state.ok ?? 'sign-user'}>
      <input type="hidden" name="teamId" value={teamId} />
      <Notice state={state} />
      <div className={adminStyles.row} style={{ alignItems: 'flex-end' }}>
        <label className={adminStyles.field} style={{ flex: '1 1 200px' }}>
          Roblox username
          <input name="username" className={adminStyles.input} required autoComplete="off" placeholder="Exact Roblox username" />
        </label>
        <label className={adminStyles.field} style={{ flex: '1 1 220px' }}>
          Note (optional)
          <input name="note" maxLength={200} className={adminStyles.input} placeholder="e.g. Starting PG spot" />
        </label>
        <button type="submit" className={adminStyles.button} disabled={busy}>
          {busy ? 'Sending offer...' : 'Send offer'}
        </button>
      </div>
    </form>
  );
}

export function SignFreeAgentButton({
  teamId,
  teamShortName,
  robloxUserId,
  username,
  offerPending = false,
}: {
  teamId: string;
  teamShortName: string;
  robloxUserId: number;
  username: string;
  offerPending?: boolean;
}) {
  const [state, sign, busy] = useActionState<MessageState, FormData>(ownerSignFreeAgentAction, {});
  const pending = offerPending || Boolean(state.ok);
  return (
    <form action={sign}>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="robloxUserId" value={robloxUserId} />
      <input type="hidden" name="username" value={username} />
      {state.error && <span className="loss" style={{ fontSize: '0.8rem', marginRight: 8 }}>{state.error}</span>}
      {state.ok && <span style={{ color: 'var(--win)', fontSize: '0.8rem', marginRight: 8 }}>{state.ok}</span>}
      <button
        type="submit"
        className={pending ? adminStyles.ghost : adminStyles.button}
        disabled={busy || pending}
      >
        {pending ? 'Offer pending' : busy ? 'Sending...' : `Offer ${teamShortName}`}
      </button>
    </form>
  );
}

export function SignOfferControls({
  offerId,
  mode,
}: {
  offerId: string;
  mode: 'player' | 'owner';
}) {
  const [state, act, busy] = useActionState<MessageState, FormData>(respondSignOfferAction, {});
  return (
    <form action={act} className={adminStyles.row} style={{ gap: 8 }}>
      <input type="hidden" name="offerId" value={offerId} />
      {state.error && <span className="loss" style={{ fontSize: '0.85rem' }}>{state.error}</span>}
      {state.ok && <span style={{ color: 'var(--win)', fontSize: '0.85rem', fontWeight: 600 }}>{state.ok}</span>}
      {mode === 'player' ? (
        <>
          <button type="submit" name="decision" value="accept" className={adminStyles.button} disabled={busy}>
            {busy ? 'Accepting...' : 'Accept & join'}
          </button>
          <button type="submit" name="decision" value="decline" className={adminStyles.danger} disabled={busy}>
            Decline
          </button>
        </>
      ) : (
        <button type="submit" name="decision" value="cancel" className={adminStyles.ghost} disabled={busy}>
          Cancel offer
        </button>
      )}
    </form>
  );
}

export function ReleasePlayerForm({
  teamId,
  playerId,
  username,
}: {
  teamId: string;
  playerId: string;
  username: string;
}) {
  const [state, release, busy] = useActionState<MessageState, FormData>(ownerReleasePlayerAction, {});
  return (
    <form action={release} className={adminStyles.row}>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="playerId" value={playerId} />
      {state.error && <span className="loss" style={{ fontSize: '0.8rem' }}>{state.error}</span>}
      <button type="submit" className={adminStyles.danger} disabled={busy} aria-label={`Release ${username}`}>
        {busy ? 'Releasing...' : 'Release'}
      </button>
    </form>
  );
}

export function FranchiseSettingsForm({
  teamId,
  rosterPlayers,
  initialCaptainId,
  initialNote,
}: {
  teamId: string;
  rosterPlayers: { id: string; username: string }[];
  initialCaptainId: string | null;
  initialNote: string;
}) {
  const [state, save, busy] = useActionState<MessageState, FormData>(updateFranchiseSettingsAction, {});
  return (
    <form action={save} className={adminStyles.stack}>
      <input type="hidden" name="teamId" value={teamId} />
      <Notice state={state} />
      <label className={adminStyles.field}>
        Team captain
        <select name="captainPlayerId" className={adminStyles.select} defaultValue={initialCaptainId ?? ''}>
          <option value="">No captain set</option>
          {rosterPlayers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.username}
            </option>
          ))}
        </select>
      </label>
      <label className={adminStyles.field}>
        Recruiting / team needs note
        <span>Shown on your public team page so free agents know what positions you need.</span>
        <textarea
          name="recruitingNote"
          maxLength={200}
          defaultValue={initialNote}
          placeholder="e.g. Looking for a backup PG and lock defender. DM on Discord for tryouts."
          className={adminStyles.textarea}
          style={{ minHeight: 84, fontFamily: 'inherit', fontSize: '0.95rem' }}
        />
      </label>
      <div>
        <button type="submit" className={adminStyles.button} disabled={busy}>
          {busy ? 'Saving...' : 'Save team settings'}
        </button>
      </div>
    </form>
  );
}

export function ProposeTradeForm({
  teamId,
  myPlayers,
  otherTeams,
}: {
  teamId: string;
  myPlayers: { id: string; username: string; position?: string }[];
  otherTeams: { id: string; name: string; players: { id: string; username: string; position?: string }[] }[];
}) {
  const [partnerId, setPartnerId] = useState<string>(otherTeams.find((t) => t.players.length > 0)?.id ?? '');
  const [state, send, busy] = useActionState<MessageState, FormData>(proposeTradeAction, {});
  const partner = otherTeams.find((t) => t.id === partnerId);

  return (
    <form action={send} className={adminStyles.stack} key={state.ok ?? 'trade-form'}>
      <input type="hidden" name="fromTeamId" value={teamId} />
      <Notice state={state} />

      <label className={adminStyles.field}>
        Trade with
        <select
          name="toTeamId"
          value={partnerId}
          onChange={(e) => setPartnerId(e.target.value)}
          className={adminStyles.select}
          required
        >
          <option value="" disabled>
            Pick a franchise
          </option>
          {otherTeams.map((t) => (
            <option key={t.id} value={t.id} disabled={t.players.length === 0}>
              {t.name} ({t.players.length} players)
            </option>
          ))}
        </select>
      </label>

      <div className={adminStyles.twoCol}>
        <div>
          <strong>You send</strong>
          <div className={styles.checks}>
            {myPlayers.length === 0 && <span className="muted">Your roster has no players to trade yet.</span>}
            {myPlayers.map((p) => (
              <label key={p.id} className={styles.checkRow}>
                <input type="checkbox" name="sendPlayerIds" value={p.id} />
                <span>{p.username}</span>
                {p.position && <span className="muted" style={{ marginLeft: 'auto', fontSize: '0.82rem' }}>{p.position}</span>}
              </label>
            ))}
          </div>
        </div>

        <div>
          <strong>You receive ({partner?.name ?? 'select team'})</strong>
          <div className={styles.checks}>
            {!partner || partner.players.length === 0 ? (
              <span className="muted">No active players on that roster.</span>
            ) : (
              partner.players.map((p) => (
                <label key={p.id} className={styles.checkRow}>
                  <input type="checkbox" name="receivePlayerIds" value={p.id} />
                  <span>{p.username}</span>
                  {p.position && <span className="muted" style={{ marginLeft: 'auto', fontSize: '0.82rem' }}>{p.position}</span>}
                </label>
              ))
            )}
          </div>
        </div>
      </div>

      <label className={adminStyles.field}>
        Note (optional)
        <input name="note" maxLength={200} className={adminStyles.input} placeholder="e.g. Guards swap + cash/future consider" />
      </label>

      <div>
        <button
          type="submit"
          className={adminStyles.button}
          disabled={busy || myPlayers.length === 0 || !partner || partner.players.length === 0}
        >
          {busy ? 'Sending offer...' : 'Send trade offer'}
        </button>
      </div>
    </form>
  );
}

export function TradeProposalControls({
  proposalId,
  mode,
}: {
  proposalId: string;
  mode: 'incoming' | 'outgoing';
}) {
  const [state, act, busy] = useActionState<MessageState, FormData>(respondTradeAction, {});
  return (
    <form action={act} className={adminStyles.row} style={{ gap: 8 }}>
      <input type="hidden" name="proposalId" value={proposalId} />
      {state.error && <span className="loss" style={{ fontSize: '0.85rem' }}>{state.error}</span>}
      {mode === 'incoming' ? (
        <>
          <button type="submit" name="decision" value="accept" className={adminStyles.button} disabled={busy}>
            Accept trade
          </button>
          <button type="submit" name="decision" value="decline" className={adminStyles.danger} disabled={busy}>
            Decline
          </button>
        </>
      ) : (
        <button type="submit" name="decision" value="cancel" className={adminStyles.ghost} disabled={busy}>
          Cancel offer
        </button>
      )}
    </form>
  );
}

export function ProposeGameForm({
  teamId,
  weeks,
  opponents,
  bookedTeamsByWeek,
}: {
  teamId: string;
  weeks: number[];
  opponents: { id: string; name: string }[];
  bookedTeamsByWeek: Record<number, string[]>;
}) {
  const [week, setWeek] = useState<number>(weeks[0] ?? 1);
  const [state, send, busy] = useActionState<MessageState, FormData>(proposeGameAction, {});
  const booked = new Set(bookedTeamsByWeek[week] ?? []);
  const myTeamBooked = booked.has(teamId);

  return (
    <form action={send} className={adminStyles.stack} key={state.ok ?? 'propose-game'}>
      <input type="hidden" name="proposedByTeamId" value={teamId} />
      <Notice state={state} />

      <div className={adminStyles.row}>
        <label className={adminStyles.field}>
          Week
          <select
            name="week"
            value={week}
            onChange={(e) => setWeek(Number(e.target.value))}
            className={adminStyles.select}
          >
            {weeks.map((w) => (
              <option key={w} value={w}>
                Week {w}{(bookedTeamsByWeek[w] ?? []).includes(teamId) ? ' (already booked)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className={adminStyles.field} style={{ flex: 1 }}>
          Opponent franchise
          <select name="opponentTeamId" className={adminStyles.select} required defaultValue="" key={week}>
            <option value="" disabled>
              Pick an opponent
            </option>
            {opponents.map((t) => {
              const busyTeam = booked.has(t.id);
              return (
                <option key={t.id} value={t.id} disabled={busyTeam}>
                  {t.name}{busyTeam ? ' (already has a game)' : ''}
                </option>
              );
            })}
          </select>
        </label>

        <label className={adminStyles.field}>
          Your side
          <select name="homeOrAway" className={adminStyles.select} defaultValue="home">
            <option value="home">Home (at your arena)</option>
            <option value="away">Away (at opponent)</option>
          </select>
        </label>
      </div>

      <label className={adminStyles.field}>
        Proposed day &amp; time (optional)
        <input
          name="scheduledTime"
          maxLength={60}
          className={adminStyles.input}
          placeholder="e.g. Saturday 8:30 PM EST"
        />
      </label>

      <div>
        <button type="submit" className={adminStyles.button} disabled={busy || myTeamBooked || weeks.length === 0}>
          {busy ? 'Sending invite...' : myTeamBooked ? `You already play in Week ${week}` : 'Send game invite'}
        </button>
      </div>
    </form>
  );
}

export function GameProposalControls({
  proposalId,
  mode,
}: {
  proposalId: string;
  mode: 'incoming' | 'outgoing';
}) {
  const [state, act, busy] = useActionState<MessageState, FormData>(respondGameAction, {});
  return (
    <form action={act} className={adminStyles.row} style={{ gap: 8 }}>
      <input type="hidden" name="proposalId" value={proposalId} />
      {state.error && <span className="loss" style={{ fontSize: '0.85rem' }}>{state.error}</span>}
      {mode === 'incoming' ? (
        <>
          <button type="submit" name="decision" value="accept" className={adminStyles.button} disabled={busy}>
            Accept game
          </button>
          <button type="submit" name="decision" value="decline" className={adminStyles.danger} disabled={busy}>
            Decline
          </button>
        </>
      ) : (
        <button type="submit" name="decision" value="cancel" className={adminStyles.ghost} disabled={busy}>
          Cancel invite
        </button>
      )}
    </form>
  );
}
