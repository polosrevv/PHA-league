'use client';
// Sortable player stats table. Click a column header to sort; click again to flip the order.
import Link from 'next/link';
import { useState } from 'react';
import PlayerAvatar from '@/components/PlayerAvatar';
import { fmtAvg, fmtPct } from '@/lib/format';
import { matchesSearch } from '@/lib/search';
import styles from './PlayerTable.module.css';

export type PlayerRow = {
  id: string;
  username: string;
  teamName: string;
  teamAbbrev: string;
  teamLogo: string | null;
  avatarUrl: string | null;
  gp: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  fgPct: number | null;
  threePct: number | null;
  ftPct: number | null;
};

type SortKey = Exclude<keyof PlayerRow, 'id' | 'teamAbbrev' | 'teamLogo' | 'avatarUrl'>;

const COLUMNS: { key: SortKey; label: string; format: (row: PlayerRow) => string }[] = [
  { key: 'gp', label: 'GP', format: (r) => String(r.gp) },
  { key: 'ppg', label: 'PPG', format: (r) => fmtAvg(r.ppg) },
  { key: 'rpg', label: 'RPG', format: (r) => fmtAvg(r.rpg) },
  { key: 'apg', label: 'APG', format: (r) => fmtAvg(r.apg) },
  { key: 'spg', label: 'SPG', format: (r) => fmtAvg(r.spg) },
  { key: 'bpg', label: 'BPG', format: (r) => fmtAvg(r.bpg) },
  { key: 'tpg', label: 'TOV', format: (r) => fmtAvg(r.tpg) },
  { key: 'fgPct', label: 'FG%', format: (r) => fmtPct(r.fgPct) },
  { key: 'threePct', label: '3P%', format: (r) => fmtPct(r.threePct) },
  { key: 'ftPct', label: 'FT%', format: (r) => fmtPct(r.ftPct) },
];

export default function PlayerTable({ rows }: { rows: PlayerRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>('ppg');
  const [descending, setDescending] = useState(true);
  const [query, setQuery] = useState('');

  const visible = rows.filter((r) => matchesSearch([r.username, r.teamName, r.teamAbbrev], query));
  const sorted = [...visible].sort((a, b) => {
    const x = a[sortKey];
    const y = b[sortKey];
    // Missing percentages always go to the bottom.
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    const order = typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number);
    return descending ? -order : order;
  });

  function sortBy(key: SortKey) {
    if (key === sortKey) setDescending(!descending);
    else {
      setSortKey(key);
      // Text columns start A→Z, number columns start biggest first.
      setDescending(key !== 'username' && key !== 'teamName');
    }
  }

  const header = (key: SortKey, label: string, className?: string) => (
    <th key={key} className={className} aria-sort={sortKey === key ? (descending ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => sortBy(key)} style={{ all: 'unset', cursor: 'pointer' }}>
        {label} {sortKey === key ? (descending ? '▼' : '▲') : ''}
      </button>
    </th>
  );

  return (
    <>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <span className={styles.srOnly}>Search players</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by player or team"
            autoComplete="off"
          />
        </label>
        <span className="muted" aria-live="polite">
          {visible.length === rows.length ? `${rows.length} players` : `${visible.length} of ${rows.length} players`}
        </span>
      </div>
      <div className="table-wrap sticky-first">
        <table>
          <thead>
            <tr>
              {header('username', 'Player', 'left')}
              {header('teamName', 'Team', 'left')}
              {COLUMNS.map((c) => header(c.key, c.label))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={row.id}>
                <td className="left">
                  <span className="cell-team">
                    <PlayerAvatar url={row.avatarUrl ?? undefined} username={row.username} size={28} />
                    <Link href={`/players/${row.id}`}>{row.username}</Link>
                  </span>
                </td>
                <td className="left">
                  <span className="cell-team" title={row.teamName}>
                    {row.teamLogo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.teamLogo} alt="" width={22} height={22} loading="lazy" className="team-logo" />
                    )}
                    {row.teamAbbrev}
                  </span>
                </td>
                {COLUMNS.map((c) => <td key={c.key}>{c.format(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {sorted.length === 0 && <p className="empty">No players match &ldquo;{query}&rdquo;.</p>}
      </div>
    </>
  );
}
