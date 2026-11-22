import type { Result } from '@/lib/form';
import { fmtPlusMinus, fmtWinPct } from '@/lib/format';
import type { StandingRow } from '@/lib/standings';
import type { Team } from '@/lib/types';
import styles from './StandingsTable.module.css';
import TeamName from './TeamName';

type Props = {
  rows: StandingRow[];
  teams: Team[];
  limit?: number; // show only the top N rows
  playoffLine?: number; // draw a line under this rank
  compact?: boolean; // fewer columns (home page)
  form?: Map<string, Result[]>; // last few results per team, newest first
};

export default function StandingsTable({ rows, teams, limit, playoffLine, compact, form }: Props) {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const shown = limit ? rows.slice(0, limit) : rows;

  return (
    <div className="table-wrap sticky-first">
      <table>
        <thead>
          <tr>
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
                {form && <th className="left">Last 5</th>}
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => {
            const team = teamById.get(row.teamId)!;
            const inPlayoffs = playoffLine !== undefined && row.rank <= playoffLine;
            return (
              <tr key={row.teamId} className={row.rank === playoffLine ? styles.cutoff : undefined}>
                <td className="left">
                  <span className={`${styles.rank} ${inPlayoffs ? styles.rankIn : ''}`}>{row.rank}</span>
                  <TeamName team={team} />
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
                    <td>
                      <span className={row.streak.startsWith('W') ? styles.streakW : row.streak ? styles.streakL : undefined}>
                        {row.streak || '—'}
                      </span>
                    </td>
                    {form && (
                      <td className="left">
                        <span className={styles.form} aria-label={`Last results, newest first: ${(form.get(row.teamId) ?? []).join(' ')}`}>
                          {(form.get(row.teamId) ?? []).map((r, i) => (
                            <span key={i} className={r === 'W' ? styles.formW : styles.formL} aria-hidden>
                              {r}
                            </span>
                          ))}
                        </span>
                      </td>
                    )}
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {playoffLine && (!limit || limit > playoffLine) && (
        <p className={styles.legend}>
          <span className={styles.legendSwatch} /> Top {playoffLine} make the playoffs
        </p>
      )}
    </div>
  );
}
