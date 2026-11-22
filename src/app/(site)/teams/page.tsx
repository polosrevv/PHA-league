import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getTeams } from '@/data/repo';
import { fmtOrdinal, fmtRecord } from '@/lib/format';
import { computeStandings } from '@/lib/standings';
import { resolveSeason } from '../resolve';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Teams' };

export default async function TeamsPage(props: PageProps<'/teams'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [teams, games] = await Promise.all([getTeams(), getGames(season.id)]);
  const rowByTeam = new Map(computeStandings(teams, games).map((r) => [r.teamId, r]));
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Teams" description={`All ${teams.length} teams, A to Z. Each tile is in the team's colors.`} />
      {/* Every tile is a team's jersey: main color with the second color as a stripe. */}
      <div className={styles.grid}>
        {sorted.map((team) => {
          const row = rowByTeam.get(team.id)!;
          return (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className={styles.tile}
              style={{ '--team': team.color, '--team-2': team.secondaryColor } as React.CSSProperties}
            >
              <span className={styles.logo}>
                <TeamLogo team={team} size={52} />
              </span>
              <span className={styles.text}>
                <span className={styles.city}>{team.name.replace(team.shortName, '').trim()}</span>
                <span className={styles.name}>{team.shortName}</span>
              </span>
              <span className={styles.record}>
                <strong>{fmtRecord(row.wins, row.losses)}</strong>
                <span>{fmtOrdinal(row.rank)}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
