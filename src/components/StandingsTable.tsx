import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import { fmtPlusMinus, fmtWinPct } from '@/lib/format';
import type { StandingRow } from '@/lib/standings';
import type { Team } from '@/lib/types';
import styles from './StandingsTable.module.css';

type Props = {
  rows: StandingRow[];
  teams: Team[];
  league: LeagueId;
  limit?: number; // show only the top N rows
  playoffLine?: number; // draw a line under this rank
  compact?: boolean; // fewer columns (home page)
};

export default function StandingsTable({ rows, teams, league, limit, playoffLine, compact }: Props) {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const shown = limit ? rows.slice(0, limit) : rows;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th className="left">Team</th>
            <th>W</th>
            <th>L</th>
            <th>PCT</th>
            <th>GB</th>
            {!compact && (
              <>
                <th>PF</th>
                <th>PA</th>
                <th>DIFF</th>
                <th>STRK</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => {
            const team = teamById.get(row.teamId)!;
            return (
              <tr key={row.teamId} className={row.rank === playoffLine ? styles.cutoff : undefined}>
                <td>{row.rank}</td>
                <td className="left">
                  <span className={styles.swatch} style={{ background: team.color }} />
                  <Link href={`/${league}/teams/${team.id}`}>{team.name}</Link>
                </td>
                <td>{row.wins}</td>
                <td>{row.losses}</td>
                <td>{fmtWinPct(row.pct)}</td>
                <td>{row.gamesBack === 0 ? '—' : row.gamesBack.toFixed(1)}</td>
                {!compact && (
                  <>
                    <td>{row.pointsFor}</td>
                    <td>{row.pointsAgainst}</td>
                    <td className={row.diff > 0 ? 'win' : row.diff < 0 ? 'loss' : undefined}>{fmtPlusMinus(row.diff)}</td>
                    <td>{row.streak || '—'}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {playoffLine && (!limit || limit > playoffLine) && (
        <p className={styles.legend}>Teams above the gold line make the playoffs.</p>
      )}
    </div>
  );
}
