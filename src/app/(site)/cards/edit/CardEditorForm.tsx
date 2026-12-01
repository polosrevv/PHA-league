'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import PlayerCardTile, { THEME_LABELS } from '@/components/PlayerCardTile';
import {
  CARD_THEMES, PLAYER_POSITIONS, type CardTheme, type PlayerCard, type PlayerPosition, type Team,
} from '@/lib/types';
import type { MessageState } from '../../admin/actions';
import adminStyles from '../../admin/admin.module.css';
import { saveMyCardAction } from '../actions';
import styles from '../page.module.css';

type Props = {
  playerId?: string;
  robloxUserId: number;
  username: string;
  avatarUrl?: string;
  team?: Team;
  initial: PlayerCard | null;
};

export default function CardEditorForm({ playerId, robloxUserId, username, avatarUrl, team, initial }: Props) {
  const [position, setPosition] = useState<PlayerPosition>(initial?.position ?? 'PG');
  const [secondaryPosition, setSecondaryPosition] = useState<string>(initial?.secondaryPosition ?? '');
  const [jerseyNumber, setJerseyNumber] = useState<string>(
    initial?.jerseyNumber !== null && initial?.jerseyNumber !== undefined ? String(initial.jerseyNumber) : '',
  );
  const [height, setHeight] = useState(initial?.height ?? '');
  const [archetype, setArchetype] = useState(initial?.archetype ?? '');
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [theme, setTheme] = useState<CardTheme>(initial?.theme ?? 'team');
  const [lookingForTeam, setLookingForTeam] = useState<boolean>(initial ? initial.lookingForTeam : !team);

  const [state, save, saving] = useActionState<MessageState, FormData>(saveMyCardAction, {});

  const parsedJersey = jerseyNumber.trim() === '' ? null : Number(jerseyNumber);
  const previewCard = {
    position,
    secondaryPosition:
      secondaryPosition && secondaryPosition !== position ? (secondaryPosition as PlayerPosition) : null,
    jerseyNumber: Number.isInteger(parsedJersey) && parsedJersey! >= 0 && parsedJersey! <= 99 ? parsedJersey : null,
    height,
    archetype,
    bio,
    theme,
    lookingForTeam,
  };

  return (
    <div className={styles.editGrid}>
      <form action={save} className={`${adminStyles.panel} ${adminStyles.stack}`}>
        {state.ok && (
          <p className={`${adminStyles.notice} ${adminStyles.success}`}>
            {state.ok} <Link href="/cards">View player cards →</Link>
          </p>
        )}
        {state.error && (
          <p className={`${adminStyles.notice} ${adminStyles.error}`} role="alert">
            {state.error}
          </p>
        )}

        <div className={adminStyles.row}>
          <label className={adminStyles.field} style={{ flex: 1 }}>
            Primary position
            <select
              name="position"
              value={position}
              onChange={(e) => setPosition(e.target.value as PlayerPosition)}
              className={adminStyles.select}
            >
              {PLAYER_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className={adminStyles.field} style={{ flex: 1 }}>
            Secondary position (optional)
            <select
              name="secondaryPosition"
              value={secondaryPosition}
              onChange={(e) => setSecondaryPosition(e.target.value)}
              className={adminStyles.select}
            >
              <option value="">None</option>
              {PLAYER_POSITIONS.filter((p) => p !== position).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={adminStyles.row}>
          <label className={adminStyles.field} style={{ width: 140 }}>
            Jersey # (0-99)
            <input
              name="jerseyNumber"
              type="number"
              min={0}
              max={99}
              value={jerseyNumber}
              onChange={(e) => setJerseyNumber(e.target.value)}
              placeholder="e.g. 23"
              className={adminStyles.input}
            />
          </label>

          <label className={adminStyles.field} style={{ flex: 1 }}>
            Height (optional)
            <input
              name="height"
              maxLength={12}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder={`e.g. 6'5"`}
              className={adminStyles.input}
            />
          </label>
        </div>

        <label className={adminStyles.field}>
          Archetype / Playstyle
          <input
            name="archetype"
            maxLength={40}
            value={archetype}
            onChange={(e) => setArchetype(e.target.value)}
            placeholder="e.g. Two-Way Playmaker, 3&D Wing"
            className={adminStyles.input}
          />
        </label>

        <label className={adminStyles.field}>
          Card theme
          <select
            name="theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value as CardTheme)}
            className={adminStyles.select}
          >
            {CARD_THEMES.map((t) => (
              <option key={t} value={t}>
                {THEME_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <label className={adminStyles.field}>
          Scouting bio &amp; availability
          <span>Max 200 characters. Shown on your card and free agent listing.</span>
          <textarea
            name="bio"
            maxLength={200}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="e.g. Comp PG/SG, active weeknights EST, high IQ pass-first guard."
            className={adminStyles.textarea}
            style={{ minHeight: 90, fontFamily: 'inherit', fontSize: '0.95rem' }}
          />
        </label>

        <label className={adminStyles.check}>
          <input
            name="lookingForTeam"
            type="checkbox"
            checked={lookingForTeam}
            onChange={(e) => setLookingForTeam(e.target.checked)}
          />
          Show &quot;Looking for team&quot; badge (when not on a roster)
        </label>

        <div className={adminStyles.row}>
          <button type="submit" className={adminStyles.button} disabled={saving}>
            {saving ? 'Saving...' : 'Save player card'}
          </button>
          <Link href="/cards" className={adminStyles.ghost}>
            Back to player cards
          </Link>
        </div>
      </form>

      <div className={styles.previewWrap}>
        <h2 style={{ marginTop: 0 }}>Live preview</h2>
        <PlayerCardTile
          playerId={playerId}
          robloxUserId={robloxUserId}
          username={username}
          avatarUrl={avatarUrl}
          team={team}
          card={previewCard}
        />
      </div>
    </div>
  );
}
