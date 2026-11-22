import Link from 'next/link';
import { notFound } from 'next/navigation';
import TeamLogo from '@/components/TeamLogo';
import { getGame, getTeams } from '@/data/repo';
import { clearGame, forfeitGame } from '../../actions';
import styles from '../../admin.module.css';
import GameEntryForm from './GameEntryForm';

export default async function AdminGamePage(props: PageProps<'/admin/games/[gameId]'>) {
  const { gameId } = await props.params;
  const game = await getGame(gameId);
  if (!game) notFound();
  const teams = await getTeams();
  const home = teams.find((t) => t.id === game.homeTeamId)!;
  const away = teams.find((t) => t.id === game.awayTeamId)!;

  return (
    <div className={styles.stack}>
      <p style={{ margin: 0 }}>
        <Link href={`/admin?week=${game.week}`}>Back to week {game.week}</Link>
      </p>
      <h2 className={styles.row} style={{ margin: 0 }}>
        <TeamLogo team={away} size={32} /> {away.shortName} at <TeamLogo team={home} size={32} /> {home.shortName}
      </h2>

      {game.status === 'scheduled' ? (
        <>
          <section className={styles.panel}>
            <h3>Enter the result</h3>
            <GameEntryForm gameId={game.id} home={{ id: home.id, name: home.shortName }} away={{ id: away.id, name: away.shortName }} />
          </section>

          <section className={styles.panel}>
            <h3>Forfeit</h3>
            <p className="muted" style={{ marginTop: 0 }}>
              The other team gets the win. No stats are recorded and point differential isn&apos;t affected.
            </p>
            <div className={styles.row}>
              {[away, home].map((team) => (
                <form key={team.id} action={forfeitGame}>
                  <input type="hidden" name="gameId" value={game.id} />
                  <input type="hidden" name="forfeitTeamId" value={team.id} />
                  <button type="submit" className={styles.danger}>
                    The {team.shortName} forfeited
                  </button>
                </form>
              ))}
            </div>
          </section>
        </>
      ) : (
        <section className={styles.panel}>
          <h3>This game already has a result</h3>
          <p style={{ marginTop: 0 }}>
            {game.status === 'final'
              ? `Final: ${away.shortName} ${game.awayScore}, ${home.shortName} ${game.homeScore}. `
              : `Forfeit by the ${game.forfeitTeamId === home.id ? home.shortName : away.shortName}. `}
            {game.status === 'final' && <Link href={`/games/${game.id}`}>See the box score</Link>}
          </p>
          <p className="muted">To fix a mistake, clear the result and enter it again.</p>
          <form action={clearGame}>
            <input type="hidden" name="gameId" value={game.id} />
            <button type="submit" className={styles.danger}>
              Clear the result
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
