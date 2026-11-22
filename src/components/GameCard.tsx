import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import type { Game, Team } from '@/lib/types';
import styles from './GameCard.module.css';

type Props = { game: Game; home: Team; away: Team; league: LeagueId };

// One game: away team on top, home team below, with the score or status.
export default function GameCard({ game, home, away, league }: Props) {
  const played = game.status !== 'scheduled';
  const homeWon =
    game.status === 'forfeit' ? game.forfeitTeamId === away.id : (game.homeScore ?? 0) > (game.awayScore ?? 0);

  const row = (team: Team, score: number | null, won: boolean) => (
    <div className={`${styles.row} ${played && won ? styles.winner : ''}`}>
      <span className={styles.swatch} style={{ background: team.color }} />
      <span className={styles.name}>{team.name}</span>
      <span className={styles.score}>{game.status === 'final' ? score : ''}</span>
    </div>
  );

  const status =
    game.status === 'final' ? 'Final' : game.status === 'forfeit' ? 'Forfeit' : `Week ${game.week}`;

  const body = (
    <>
      <div className={styles.status}>{status}</div>
      {row(away, game.awayScore, played && !homeWon)}
      {row(home, game.homeScore, played && homeWon)}
    </>
  );

  return played ? (
    <Link href={`/${league}/games/${game.id}`} className={`${styles.card} ${styles.link}`}>
      {body}
    </Link>
  ) : (
    <div className={styles.card}>{body}</div>
  );
}
