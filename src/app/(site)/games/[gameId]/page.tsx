import type { Metadata } from 'next';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BoxScoreTable from '@/components/BoxScoreTable';
import PlayerAvatar from '@/components/PlayerAvatar';
import TeamLogo from '@/components/TeamLogo';
import { getGame, getGameStats, getPlayers, getTeams } from '@/data/repo';
import { getAvatars } from '@/lib/roblox';
import { fgAttempted, fgMade, points, rebounds } from '@/lib/stats';
import type { Team } from '@/lib/types';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Box Score' };

export default async function BoxScorePage(props: PageProps<'/games/[gameId]'>) {
  const { gameId } = await props.params;
  const game = await getGame(gameId);
  if (!game || game.status === 'scheduled') notFound();

  const [teams, players, stats] = await Promise.all([getTeams(), getPlayers(), getGameStats(game.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const avatars = await getAvatars(stats.map((s) => playerById.get(s.playerId)!.robloxUserId));
  const home = teamById.get(game.homeTeamId)!;
  const away = teamById.get(game.awayTeamId)!;
  const potgLine = stats.find((s) => s.playerId === game.potgPlayerId);
  const potg = game.potgPlayerId ? playerById.get(game.potgPlayerId) : undefined;
  const homeWon = game.status === 'forfeit' ? game.forfeitTeamId === away.id : game.homeScore! > game.awayScore!;

  const side = (team: Team, score: number | null, won: boolean) => (
    <Link href={`/teams/${team.id}`} className={`${styles.side} ${won ? '' : styles.lost}`}>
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
        <Link href={`/schedule#week-${game.week}`}>Back to the week {game.week} schedule</Link>
      </p>

      <div
        className={`${styles.scoreboard} reveal`}
        style={{ '--away': away.color, '--away-2': away.secondaryColor, '--home': home.color, '--home-2': home.secondaryColor } as React.CSSProperties}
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
            <Link href={`/players/${potg.id}`} className={`card section reveal reveal-1 ${styles.potg}`}>
              <PlayerAvatar url={avatars.get(potg.robloxUserId)} username={potg.username} size={64} />
              <div>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="star" size={14} /> Player of the Game
                </span>
                <h2 style={{ margin: '2px 0', textTransform: 'none' }}>{potg.username}</h2>
                <span className="muted">
                  {points(potgLine.stats)} points, {rebounds(potgLine.stats)} rebounds, {potgLine.stats.Assists} assists,{' '}
                  {fgMade(potgLine.stats)} of {fgAttempted(potgLine.stats)} shooting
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
              />
            </section>
          ))}
        </>
      )}
    </>
  );
}
