'use client';
// Sortable player stats table. Click a column header to sort; click again to flip the order.
import Link from 'next/link';
import { useState } from 'react';
import { fmtAvg, fmtPct } from '@/lib/format';

export type PlayerRow = {
  id: string;
  username: string;
  teamName: string;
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

type SortKey = Exclude<keyof PlayerRow, 'id'>;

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

export default function PlayerTable({ rows, league }: { rows: PlayerRow[]; league: string }) {
  const [sortKey, setSortKey] = useState<SortKey>('ppg');
  const [descending, setDescending] = useState(true);

  const sorted = [...rows].sort((a, b) => {
    const x = a[sortKey];
    const y = b[sortKey];
    // Missing percentages always go to the bottom.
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
    <th className={className} aria-sort={sortKey === key ? (descending ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => sortBy(key)} style={{ all: 'unset', cursor: 'pointer' }}>
        {label} {sortKey === key ? (descending ? '▼' : '▲') : ''}
      </button>
    </th>
  );

  return (
    <div className="table-wrap">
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
              <td className="left"><Link href={`/${league}/players/${row.id}`}>{row.username}</Link></td>
              <td className="left">{row.teamName}</td>
              {COLUMNS.map((c) => <td key={c.key}>{c.format(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
