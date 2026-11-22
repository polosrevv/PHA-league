import type { LeagueId } from '@/config/league';
import type { Game, Team } from '@/lib/types';
import GameCard from './GameCard';
import styles from './GameGrid.module.css';

// A responsive grid of game cards.
export default function GameGrid({ games, teams, league }: { games: Game[]; teams: Team[]; league: LeagueId }) {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  if (games.length === 0) return <p className="empty">No games.</p>;
  return (
    <div className={styles.grid}>
      {games.map((g) => (
        <GameCard key={g.id} game={g} home={teamById.get(g.homeTeamId)!} away={teamById.get(g.awayTeamId)!} league={league} />
      ))}
    </div>
  );
}
