import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import GameGrid from '@/components/GameGrid';
import PlayerAvatar from '@/components/PlayerAvatar';
import TeamLogo from '@/components/TeamLogo';
import { getAvatars } from '@/lib/roblox';
import {
  getFranchiseSettings, getGames, getOwners, getPlayerCards, getPlayers, getRoster, getSeasonStats, getTeam, getTeams,
} from '@/data/repo';
import { fmtAvg, fmtOrdinal, fmtPct, fmtRecord, fmtWinPct } from '@/lib/format';
import { groupByPlayer } from '@/lib/roster';
import { recentForm } from '@/lib/form';
import { computeStandings } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import { resolveSeason } from '../../resolve';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Team' };

export default async function TeamPage(props: PageProps<'/teams/[teamId]'>) {
  const { season } = await resolveSeason(props.searchParams);
  const { teamId } = await props.params;
  const team = await getTeam(teamId);
  if (!team) notFound();

  const [teams, games, roster, players, stats, owners, settings, cards] = await Promise.all([
    getTeams(),
    getGames(season.id),
    getRoster(season.id),
    getPlayers(),
    getSeasonStats(season.id),
    getOwners(),
    getFranchiseSettings(),
    getPlayerCards(),
  ]);
  const teamOwners = owners.filter((o) => o.teamId === team.id);
  const teamSetting = settings.find((s) => s.teamId === team.id);
  const cardByRoblox = new Map(cards.map((c) => [c.robloxUserId, c]));
  const row = computeStandings(teams, games).find((r) => r.teamId === team.id)!;
  const playerById = new Map(players.map((p) => [p.id, p]));
  // Only this team's stat lines, so a traded player's numbers here are just from this team.
  const byPlayer = groupByPlayer(stats.filter((s) => s.teamId === team.id));
  const current = roster.filter((r) => r.teamId === team.id && r.toWeek === null);
  const avatars = await getAvatars(current.map((r) => playerById.get(r.playerId)!.robloxUserId));
  const teamGames = games
    .filter((g) => g.homeTeamId === team.id || g.awayTeamId === team.id)
    .sort((a, b) => a.week - b.week);
  const nextGame = teamGames.find((g) => g.status === 'scheduled');
  const form = recentForm(team.id, games);

  // Team leaders among the current roster, in points, rebounds and assists per game.
  const rosterAverages = current
    .map((r) => ({ playerId: r.playerId, avg: perGame(byPlayer.get(r.playerId) ?? []) }))
    .filter((a) => a.avg.gp > 0);
  const leaders = (['ppg', 'rpg', 'apg'] as const).map((key) => ({
    key,
    label: { ppg: 'Points', rpg: 'Rebounds', apg: 'Assists' }[key],
    top: [...rosterAverages].sort((a, b) => b.avg[key] - a.avg[key])[0],
  }));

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
          background: team.color,
          borderBottom: `6px solid ${team.secondaryColor}`,
        }}
      >
        <span style={{ background: 'rgba(255,255,255,0.92)', borderRadius: '50%', padding: 12, display: 'grid' }}>
          <TeamLogo team={team} size={84} />
        </span>
        <div>
          <span className="eyebrow" style={{ color: 'rgba(255,255,255,0.8)' }}>
            Season {season.number}
          </span>
          <h1 style={{ margin: '4px 0' }}>{team.name}</h1>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem' }}>
            {fmtRecord(row.wins, row.losses)}
          </span>{' '}
          <span style={{ opacity: 0.85 }}>
            ({fmtWinPct(row.pct)}), {fmtOrdinal(row.rank)} in the{' '}
            <Link href={`/standings`} style={{ color: '#fff', textDecoration: 'underline' }}>
              standings
            </Link>
          </span>
          {form.length > 0 && (
            <span className={styles.form} aria-label={`Last ${form.length} results, newest first: ${form.join(' ')}`}>
              <span>Last {form.length}</span>
              {form.map((r, i) => (
                <span key={i} className={r === 'W' ? styles.formW : styles.formL} aria-hidden>
                  {r}
                </span>
              ))}
            </span>
          )}
        </div>
      </div>

      <div className={styles.overview}>
        <section>
          <h2>Next game</h2>
          {nextGame ? (
            <GameGrid games={[nextGame]} teams={teams} />
          ) : (
            <p className="empty card">No games left on the schedule.</p>
          )}
        </section>
        <section>
          <h2>Team leaders</h2>
          <ul className={styles.leaders}>
            {leaders.map(({ key, label, top }) => {
              const player = top ? playerById.get(top.playerId) : undefined;
              return (
                <li key={key}>
                  <span className={styles.leaderLabel}>{label}</span>
                  {player && top ? (
                    <Link href={`/players/${player.id}`} className={styles.leader}>
                      <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={40} />
                      <span className={styles.leaderName}>{player.username}</span>
                      <span className={styles.leaderValue}>{fmtAvg(top.avg[key])}</span>
                    </Link>
                  ) : (
                    <span className="muted">No games yet</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Roster</h2>
          {teamOwners.length > 0 && (
            <span className="muted" style={{ fontSize: '0.9rem' }}>
              Owned by {teamOwners.map((o) => o.label || o.discordUserId).join(', ')}
            </span>
          )}
        </div>
        {teamSetting?.recruitingNote && (
          <p className="card" style={{ marginBottom: 14 }}>
            <strong>Team recruiting note:</strong> {teamSetting.recruitingNote}
          </p>
        )}
        <div className="table-wrap sticky-first">
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Pos</th>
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
                const card = cardByRoblox.get(player.robloxUserId);
                const isCaptain = teamSetting?.captainPlayerId === player.id;
                const a = perGame(byPlayer.get(entry.playerId) ?? []);
                return (
                  <tr key={entry.playerId}>
                    <td>
                      <span className="cell-team">
                        <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={30} />
                        <Link href={`/players/${player.id}`}>{player.username}</Link>
                        {isCaptain && <strong style={{ marginLeft: 4 }}>(C)</strong>}
                      </span>
                    </td>
                    <td>{card ? `${card.position}${card.jerseyNumber !== null ? ` #${card.jerseyNumber}` : ''}` : '—'}</td>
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
        <GameGrid games={teamGames} teams={teams} />
      </section>
    </>
  );
}
