import type { Metadata } from 'next';
import Link from 'next/link';
import TeamLogo from '@/components/TeamLogo';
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
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 160px), 1fr))' }}>
        {sorted.map((team, i) => {
          const row = rowByTeam.get(team.id)!;
          return (
            <Link
              key={team.id}
              href={`/${league}/teams/${team.id}`}
              className="card reveal"
              style={{
                textAlign: 'center',
                borderTop: `4px solid ${team.color}`,
                animationDelay: `${Math.min(i, 15) * 0.03}s`,
              }}
            >
              <div style={{ display: 'grid', placeItems: 'center', marginBottom: 8 }}>
                <TeamLogo team={team} size={72} />
              </div>
              <span className="eyebrow">{team.name.replace(team.shortName, '').trim() || team.abbrev}</span>
              <h3 style={{ margin: '2px 0 4px', fontSize: '1.25rem' }}>{team.shortName}</h3>
              <span className="muted" style={{ fontSize: '0.9rem' }}>
                {fmtRecord(row.wins, row.losses)} · #{row.rank}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
