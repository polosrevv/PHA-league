import type { Metadata } from 'next';
import Icon from '@/components/Icon';
import Link from 'next/link';
import SeasonSelect from '@/components/SeasonSelect';
import TeamLogo from '@/components/TeamLogo';
import TeamName from '@/components/TeamName';
import { getGames, getSeasons, getTeams, getTeamsOfTheWeek } from '@/data/repo';
import type { Game, Team, TeamOfTheWeek } from '@/lib/types';
import { resolveLeagueSeason } from '../resolve';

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

export default async function TeamOfTheWeekPage(props: PageProps<'/[league]/totw'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [picks, games, teams, seasons] = await Promise.all([
    getTeamsOfTheWeek(season.id),
    getGames(season.id),
    getTeams(league),
    getSeasons(league),
  ]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const [latest, ...past] = [...picks].sort((a, b) => b.week - a.week);
  const latestTeam = latest ? teamById.get(latest.teamId) : undefined;
  const latestResult = latest ? resultLine(latest, games, teamById) : undefined;

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Team of the Week</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>

      {!latest && <p className="empty card">No team of the week picked yet.</p>}

      {latest && latestTeam && latestResult && (
        <div
          className="card reveal"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            borderLeft: `8px solid ${latestTeam.color}`,
            background: `linear-gradient(90deg, ${latestTeam.color}22, var(--surface) 60%)`,
          }}
        >
          <TeamLogo team={latestTeam} size={88} />
          <div>
          <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="trophy" size={14} /> Week {latest.week}
            </span>
          <h2 style={{ fontSize: '1.8rem', margin: '4px 0' }}>
            <Link href={`/${league}/teams/${latestTeam.id}`}>{latestTeam.name}</Link>
          </h2>
          {latestResult.game ? (
            <Link href={`/${league}/games/${latestResult.game.id}`}>{latestResult.text}</Link>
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
                        <TeamName team={teamById.get(pick.teamId)!} league={league} />
                      </td>
                      <td className="left">
                        {result.game ? (
                          <Link href={`/${league}/games/${result.game.id}`}>{result.text}</Link>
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
