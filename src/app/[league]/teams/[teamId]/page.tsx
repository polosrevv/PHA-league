import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import GameGrid from '@/components/GameGrid';
import PlayerAvatar from '@/components/PlayerAvatar';
import TeamLogo from '@/components/TeamLogo';
import { getAvatars } from '@/lib/roblox';
import { getGames, getPlayers, getRoster, getSeasonStats, getTeam, getTeams } from '@/data/repo';
import { fmtAvg, fmtPct, fmtRecord, fmtWinPct } from '@/lib/format';
import { groupByPlayer } from '@/lib/roster';
import { computeStandings } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import { resolveLeagueSeason } from '../../resolve';

export const metadata: Metadata = { title: 'Team' };

export default async function TeamPage(props: PageProps<'/[league]/teams/[teamId]'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const { teamId } = await props.params;
  const team = await getTeam(league, teamId);
  if (!team) notFound();

  const [teams, games, roster, players, stats] = await Promise.all([
    getTeams(league),
    getGames(season.id),
    getRoster(season.id),
    getPlayers(league),
    getSeasonStats(season.id),
  ]);
  const row = computeStandings(teams, games).find((r) => r.teamId === team.id)!;
  const playerById = new Map(players.map((p) => [p.id, p]));
  // Only this team's stat lines, so a traded player's numbers here are just from this team.
  const byPlayer = groupByPlayer(stats.filter((s) => s.teamId === team.id));
  const current = roster.filter((r) => r.teamId === team.id && r.toWeek === null);
  const avatars = await getAvatars(current.map((r) => playerById.get(r.playerId)!.robloxUserId));
  const teamGames = games
    .filter((g) => g.homeTeamId === team.id || g.awayTeamId === team.id)
    .sort((a, b) => a.week - b.week);

  return (
    <>
      <div
        className="reveal"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
          padding: '24px 20px',
          borderRadius: 'var(--radius)',
          color: '#fff',
          background: `linear-gradient(120deg, ${team.color} 0%, ${team.color} 45%, var(--brand) 100%)`,
          boxShadow: 'var(--shadow-hover)',
        }}
      >
        <span style={{ background: 'rgba(255,255,255,0.92)', borderRadius: '50%', padding: 12, display: 'grid' }}>
          <TeamLogo team={team} size={84} />
        </span>
        <div>
          <span className="eyebrow" style={{ color: 'rgba(255,255,255,0.8)' }}>
            {league.toUpperCase()} · Season {season.number}
          </span>
          <h1 style={{ margin: '4px 0' }}>{team.name}</h1>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: 700 }}>
            {fmtRecord(row.wins, row.losses)}
          </span>{' '}
          <span style={{ opacity: 0.85 }}>
            ({fmtWinPct(row.pct)}) · #{row.rank} in {league.toUpperCase()} ·{' '}
            <Link href={`/${league}/standings`} style={{ color: '#fff', textDecoration: 'underline' }}>
              Standings
            </Link>
          </span>
        </div>
      </div>

      <section className="section">
        <h2>Roster</h2>
        <div className="table-wrap sticky-first">
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>GP</th>
                <th>PPG</th>
                <th>RPG</th>
                <th>APG</th>
                <th>SPG</th>
                <th>BPG</th>
                <th>FG%</th>
                <th>3P%</th>
              </tr>
            </thead>
            <tbody>
              {current.map((entry) => {
                const player = playerById.get(entry.playerId)!;
                const a = perGame(byPlayer.get(entry.playerId) ?? []);
                return (
                  <tr key={entry.playerId}>
                    <td>
                      <span className="cell-team">
                        <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={30} />
                        <Link href={`/${league}/players/${player.id}`}>{player.username}</Link>
                      </span>
                    </td>
                    <td>{a.gp}</td>
                    <td>{fmtAvg(a.ppg)}</td>
                    <td>{fmtAvg(a.rpg)}</td>
                    <td>{fmtAvg(a.apg)}</td>
                    <td>{fmtAvg(a.spg)}</td>
                    <td>{fmtAvg(a.bpg)}</td>
                    <td>{fmtPct(a.fgPct)}</td>
                    <td>{fmtPct(a.threePct)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted">Stats shown are from games played for {team.name}.</p>
      </section>

      <section className="section">
        <h2>Schedule &amp; results</h2>
        <GameGrid games={teamGames} teams={teams} league={league} />
      </section>
    </>
  );
}
