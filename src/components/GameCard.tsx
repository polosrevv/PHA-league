import Link from 'next/link';
import type { Game, Team } from '@/lib/types';
import styles from './GameCard.module.css';
import TeamLogo from './TeamLogo';

type Props = { game: Game; home: Team; away: Team };

// One game as a broadcast score strip: away team on top, home below.
// Each row has the team's color on its edge; the winner gets a gold marker.
export default function GameCard({ game, home, away }: Props) {
  const played = game.status !== 'scheduled';
  const homeWon =
    game.status === 'forfeit' ? game.forfeitTeamId === away.id : (game.homeScore ?? 0) > (game.awayScore ?? 0);

  const row = (team: Team, score: number | null, won: boolean) => (
    <div
      className={`${styles.row} ${played ? (won ? styles.winner : styles.loser) : ''}`}
      style={{ '--team': team.color } as React.CSSProperties}
    >
      <TeamLogo team={team} size={26} />
      <span className={styles.name}>
        <span className="name-full">{team.name}</span>
        <span className="name-short">{team.shortName}</span>
      </span>
      <span className={styles.score}>
        {game.status === 'final' ? score : game.status === 'forfeit' ? (won ? 'W' : 'L') : ''}
      </span>
    </div>
  );

  const status =
    game.status === 'final'
      ? 'Final'
      : game.status === 'forfeit'
        ? `Forfeit by the ${(game.forfeitTeamId === home.id ? home : away).shortName}`
        : game.scheduledTime
          ? game.scheduledTime
          : 'Not played yet';

  const body = (
    <>
      {row(away, game.awayScore, played && !homeWon)}
      {row(home, game.homeScore, played && homeWon)}
      <div className={styles.status}>
        {status}
        {game.status === 'final' && <span className={styles.boxLink}>Box score</span>}
      </div>
    </>
  );

  return played ? (
    <Link href={`/games/${game.id}`} className={`${styles.card} ${styles.link}`}>
      {body}
    </Link>
  ) : (
    <div className={styles.card}>{body}</div>
  );
}
