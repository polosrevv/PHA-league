import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import Icon from '@/components/Icon';
import Link from 'next/link';
import SeasonSelect from '@/components/SeasonSelect';
import TeamLogo from '@/components/TeamLogo';
import TeamName from '@/components/TeamName';
import { getGames, getSeasons, getTeams, getTeamsOfTheWeek } from '@/data/repo';
import type { Game, Team, TeamOfTheWeek } from '@/lib/types';
import { resolveSeason } from '../resolve';

export const metadata: Metadata = { title: 'Team of the Week' };

// The picked team's game that week, written like "W 48-31 vs Miami Storm".
function resultLine(pick: TeamOfTheWeek, games: Game[], teamById: Map<string, Team>): { text: string; game?: Game } {
  const game = games.find(
    (g) => g.week === pick.week && (g.homeTeamId === pick.teamId || g.awayTeamId === pick.teamId),
  );
  if (!game || game.status === 'scheduled') return { text: 'No game' };
  const isHome = game.homeTeamId === pick.teamId;
  const opponent = teamById.get(isHome ? game.awayTeamId : game.homeTeamId)?.name;
  if (game.status === 'forfeit') return { text: `W by forfeit vs ${opponent}`, game };
  const mine = isHome ? game.homeScore! : game.awayScore!;
  const theirs = isHome ? game.awayScore! : game.homeScore!;
  return { text: `${mine > theirs ? 'W' : 'L'} ${mine}-${theirs} vs ${opponent}`, game };
}

export default async function TeamOfTheWeekPage(props: PageProps<'/totw'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [picks, games, teams, seasons] = await Promise.all([
    getTeamsOfTheWeek(season.id),
    getGames(season.id),
    getTeams(),
    getSeasons(),
  ]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const [latest, ...past] = [...picks].sort((a, b) => b.week - a.week);
  const latestTeam = latest ? teamById.get(latest.teamId) : undefined;
  const latestResult = latest ? resultLine(latest, games, teamById) : undefined;

  return (
    <>
      <PageHeader title="Team of the Week" description="One team picked by the league each week." actions={<SeasonSelect seasons={seasons} current={season.number} />} />

      {!latest && <p className="empty card">No team of the week picked yet.</p>}

      {latest && latestTeam && latestResult && (
        // The pick in its own jersey colors: main color with the second color as trim.
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 22,
            padding: '24px 24px 28px',
            color: '#fff',
            borderRadius: 'var(--radius-lg)',
            background: latestTeam.color,
            borderBottom: `8px solid ${latestTeam.secondaryColor}`,
          }}
        >
          <span style={{ display: 'grid', placeItems: 'center', width: 112, height: 112, flex: 'none', borderRadius: '50%', background: '#fff' }}>
            <TeamLogo team={latestTeam} size={84} />
          </span>
          <div style={{ minWidth: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, opacity: 0.9 }}>
              <Icon name="trophy" size={16} /> Team of the Week, week {latest.week}
            </span>
            <h2 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', margin: '4px 0 6px' }}>
              <Link href={`/teams/${latestTeam.id}`} style={{ color: '#fff' }}>
                {latestTeam.name}
              </Link>
            </h2>
            {latestResult.game ? (
              <Link href={`/games/${latestResult.game.id}`} style={{ color: '#fff', fontWeight: 600, textDecoration: 'underline' }}>
                {latestResult.text}
              </Link>
            ) : (
              <span>{latestResult.text}</span>
            )}
          </div>
        </div>
      )}

      {past.length > 0 && (
        <section className="section">
          <h2>Past weeks</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Week</th>
                  <th className="left">Team</th>
                  <th className="left">Result</th>
                </tr>
              </thead>
              <tbody>
                {past.map((pick) => {
                  const result = resultLine(pick, games, teamById);
                  return (
                    <tr key={pick.week}>
                      <td>{pick.week}</td>
                      <td className="left">
                        <TeamName team={teamById.get(pick.teamId)!} />
                      </td>
                      <td className="left">
                        {result.game ? (
                          <Link href={`/games/${result.game.id}`}>{result.text}</Link>
                        ) : (
                          result.text
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
