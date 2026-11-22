import type { Metadata } from 'next';
import Link from 'next/link';
import { getGames, getTeams } from '@/data/repo';
import { fmtRecord } from '@/lib/format';
import { computeStandings } from '@/lib/standings';
import { resolveLeagueSeason } from '../resolve';

export const metadata: Metadata = { title: 'Teams' };

export default async function TeamsPage(props: PageProps<'/[league]/teams'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [teams, games] = await Promise.all([getTeams(league), getGames(season.id)]);
  const rowByTeam = new Map(computeStandings(teams, games).map((r) => [r.teamId, r]));
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Teams</h1>
        <span className="muted">{teams.length} teams</span>
      </div>
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))' }}>
        {sorted.map((team) => {
          const row = rowByTeam.get(team.id)!;
          return (
            <Link
              key={team.id}
              href={`/${league}/teams/${team.id}`}
              className="card"
              style={{ borderTop: `6px solid ${team.color}`, color: 'var(--text)' }}
            >
              <span className="muted">{team.abbrev}</span>
              <h2 style={{ margin: '2px 0' }}>{team.name}</h2>
              <span className="muted">
                {fmtRecord(row.wins, row.losses)} · #{row.rank}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
