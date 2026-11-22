import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import type { Game, Team } from '@/lib/types';
import styles from './GameCard.module.css';
import TeamLogo from './TeamLogo';

type Props = { game: Game; home: Team; away: Team; league: LeagueId };

// One game like a scoreboard tile: away team on top, home below, winner in bold.
export default function GameCard({ game, home, away, league }: Props) {
  const played = game.status !== 'scheduled';
  const homeWon =
    game.status === 'forfeit' ? game.forfeitTeamId === away.id : (game.homeScore ?? 0) > (game.awayScore ?? 0);

  const row = (team: Team, score: number | null, won: boolean) => (
    <div className={`${styles.row} ${played ? (won ? styles.winner : styles.loser) : ''}`}>
      <TeamLogo team={team} size={26} />
      <span className={styles.name}>
        <span className="name-full">{team.name}</span>
        <span className="name-short">{team.shortName}</span>
      </span>
      <span className={styles.score}>
        {game.status === 'final' ? score : game.status === 'forfeit' ? (won ? 'W' : 'FF') : ''}
      </span>
      <span className={styles.arrow} aria-hidden style={{ visibility: played && won ? 'visible' : 'hidden' }}>
        ◀
      </span>
    </div>
  );

  const status =
    game.status === 'final' ? 'Final' : game.status === 'forfeit' ? 'Forfeit' : `Week ${game.week} · Upcoming`;

  const body = (
    <>
      <div className={styles.status}>
        <span className={game.status === 'scheduled' ? styles.dotUpcoming : styles.dotFinal} />
        {status}
      </div>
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
