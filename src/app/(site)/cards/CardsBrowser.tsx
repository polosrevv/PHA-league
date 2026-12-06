'use client';
import { useState } from 'react';
import PlayerCardTile from '@/components/PlayerCardTile';
import { matchesSearch } from '@/lib/search';
import { PLAYER_POSITIONS, type PlayerCard, type Team } from '@/lib/types';
import { signFreeAgentFromCardsAction } from '../franchise/actions';
import styles from './page.module.css';

export type CardEntry = {
  playerId: string;
  robloxUserId: number;
  username: string;
  avatarUrl?: string;
  team?: Team;
  card?: PlayerCard | null;
  isCaptain: boolean;
};

type AvailabilityFilter = 'all' | 'free-agents' | 'looking' | 'rostered';

export default function CardsBrowser({
  entries,
  ownedTeam,
  pendingOfferPlayerIds = [],
}: {
  entries: CardEntry[];
  ownedTeam: Team | null;
  pendingOfferPlayerIds?: string[];
}) {
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [position, setPosition] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [signError, setSignError] = useState<string | null>(null);
  const [signOk, setSignOk] = useState<string | null>(null);
  const [sentPlayerIds, setSentPlayerIds] = useState<string[]>([]);
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);

  const pendingSet = new Set([...pendingOfferPlayerIds, ...sentPlayerIds]);
  const freeAgentCount = entries.filter((e) => !e.team).length;
  const lookingCount = entries.filter((e) => !e.team && e.card?.lookingForTeam).length;

  const filtered = entries.filter((e) => {
    if (availability === 'free-agents' && e.team) return false;
    if (availability === 'looking' && (e.team || !e.card?.lookingForTeam)) return false;
    if (availability === 'rostered' && !e.team) return false;
    if (position !== 'ALL') {
      if (!e.card || (e.card.position !== position && e.card.secondaryPosition !== position)) return false;
    }
    return matchesSearch(
      [e.username, e.team?.name ?? 'Free agent', e.team?.shortName ?? '', e.card?.archetype ?? '', e.card?.position ?? ''],
      query,
    );
  });

  async function handleQuickSign(entry: CardEntry) {
    if (!ownedTeam || busyPlayerId) return;
    setSignError(null);
    setSignOk(null);
    setBusyPlayerId(entry.playerId);
    const fd = new FormData();
    fd.set('teamId', ownedTeam.id);
    fd.set('robloxUserId', String(entry.robloxUserId));
    fd.set('username', entry.username);
    try {
      const res = await signFreeAgentFromCardsAction(fd);
      if (res.error) setSignError(res.error);
      else if (res.ok) {
        setSentPlayerIds((prev) => (prev.includes(entry.playerId) ? prev : [...prev, entry.playerId]));
        setSignOk(res.ok);
      }
    } finally {
      setBusyPlayerId(null);
    }
  }

  return (
    <>
      <div className={styles.controls}>
        <div className={styles.tabs} role="group" aria-label="Filter players">
          {([
            ['all', `All (${entries.length})`],
            ['free-agents', `Free agents (${freeAgentCount})`],
            ['looking', `Looking for team (${lookingCount})`],
            ['rostered', `On a team (${entries.length - freeAgentCount})`],
          ] as [AvailabilityFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`${styles.filterBtn} ${availability === key ? styles.filterActive : ''}`}
              onClick={() => setAvailability(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.rightControls}>
          <select
            aria-label="Filter by position"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            className="select"
          >
            <option value="ALL">All positions</option>
            {PLAYER_POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player, build, team..."
            aria-label="Search player cards"
            className={styles.search}
          />
        </div>
      </div>

      {signOk && <p className={styles.noticeOk}>{signOk}</p>}
      {signError && <p className={styles.noticeErr} role="alert">{signError}</p>}

      {filtered.length === 0 ? (
        <p className="empty card">
          {entries.length === 0
            ? 'No player cards or free agents yet. Sign in with Discord to create the first custom player card.'
            : 'No player cards match your filters.'}
        </p>
      ) : (
        <div className={styles.grid}>
          {filtered.map((entry) => (
            <PlayerCardTile
              key={entry.playerId}
              playerId={entry.playerId}
              robloxUserId={entry.robloxUserId}
              username={entry.username}
              avatarUrl={entry.avatarUrl}
              team={entry.team}
              card={entry.card}
              isCaptain={entry.isCaptain}
              action={
                ownedTeam && !entry.team ? (
                  <button
                    type="button"
                    className={styles.signBtn}
                    disabled={pendingSet.has(entry.playerId) || busyPlayerId === entry.playerId}
                    onClick={() => handleQuickSign(entry)}
                  >
                    {pendingSet.has(entry.playerId)
                      ? 'Offer pending'
                      : busyPlayerId === entry.playerId
                        ? 'Sending...'
                        : `Offer ${ownedTeam.shortName}`}
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
