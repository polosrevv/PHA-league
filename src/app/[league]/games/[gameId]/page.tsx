import type { Metadata } from 'next';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLeagueId } from '@/config/league';
import BoxScoreTable from '@/components/BoxScoreTable';
import PlayerAvatar from '@/components/PlayerAvatar';
import TeamLogo from '@/components/TeamLogo';
import { getGame, getGameStats, getPlayers, getTeams } from '@/data/repo';
import { getAvatars } from '@/lib/roblox';
import { fgAttempted, fgMade, points, rebounds } from '@/lib/stats';
import type { Team } from '@/lib/types';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Box Score' };

export default async function BoxScorePage(props: PageProps<'/[league]/games/[gameId]'>) {
  const { league, gameId } = await props.params;
  if (!isLeagueId(league)) notFound();
  const game = await getGame(league, gameId);
  if (!game || game.status === 'scheduled') notFound();

  const [teams, players, stats] = await Promise.all([getTeams(league), getPlayers(league), getGameStats(game.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const avatars = await getAvatars(stats.map((s) => playerById.get(s.playerId)!.robloxUserId));
  const home = teamById.get(game.homeTeamId)!;
  const away = teamById.get(game.awayTeamId)!;
  const potgLine = stats.find((s) => s.playerId === game.potgPlayerId);
  const potg = game.potgPlayerId ? playerById.get(game.potgPlayerId) : undefined;
  const homeWon = game.status === 'forfeit' ? game.forfeitTeamId === away.id : game.homeScore! > game.awayScore!;

  const side = (team: Team, score: number | null, won: boolean) => (
    <Link href={`/${league}/teams/${team.id}`} className={`${styles.side} ${won ? '' : styles.lost}`}>
      <TeamLogo team={team} size={72} />
      <span className={styles.teamName}>
        <span className="name-full">{team.name}</span>
        <span className="name-short">{team.shortName}</span>
      </span>
      <span className={styles.score}>{score ?? (won ? 'W' : 'FF')}</span>
    </Link>
  );

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        <Link href={`/${league}/schedule#week-${game.week}`}>← Week {game.week} schedule</Link>
      </p>

      <div
        className={`${styles.scoreboard} reveal`}
        style={{ background: `linear-gradient(110deg, ${away.color} 0%, var(--brand) 50%, ${home.color} 100%)` }}
      >
        {side(away, game.awayScore, !homeWon)}
        <div className={styles.middle}>
          <span>{game.status === 'forfeit' ? 'Forfeit' : 'Final'}</span>
          <small>Week {game.week}</small>
        </div>
        {side(home, game.homeScore, homeWon)}
      </div>

      {game.status === 'forfeit' ? (
        <p className="empty card section">
          Forfeit — {teamById.get(game.forfeitTeamId!)?.name} forfeited. No stats recorded.
        </p>
      ) : (
        <>
          {potg && potgLine && (
            <Link href={`/${league}/players/${potg.id}`} className={`card section reveal reveal-1 ${styles.potg}`}>
              <PlayerAvatar url={avatars.get(potg.robloxUserId)} username={potg.username} size={64} />
              <div>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="star" size={14} /> Player of the Game
                </span>
                <h2 style={{ margin: '2px 0', textTransform: 'none' }}>{potg.username}</h2>
                <span className="muted">
                  {points(potgLine.stats)} PTS · {rebounds(potgLine.stats)} REB · {potgLine.stats.Assists} AST ·{' '}
                  {fgMade(potgLine.stats)}-{fgAttempted(potgLine.stats)} FG
                </span>
              </div>
            </Link>
          )}
          {[away, home].map((team) => (
            <section key={team.id} className="section">
              <BoxScoreTable
                lines={stats.filter((s) => s.teamId === team.id)}
                players={playerById}
                avatars={avatars}
                team={team}
                league={league}
              />
            </section>
          ))}
        </>
      )}
    </>
  );
}
