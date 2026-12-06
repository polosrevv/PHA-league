import Link from 'next/link';
import { notFound } from 'next/navigation';
import TeamLogo from '@/components/TeamLogo';
import { getGame, getGameStats, getPlayers, getRoster, getTeams } from '@/data/repo';
import { clearGame, forfeitGame } from '../../actions';
import styles from '../../admin.module.css';
import GameEntryForm from './GameEntryForm';
import ManualStatsForm, { type RosterOption } from './ManualStatsForm';

export default async function AdminGamePage(props: PageProps<'/admin/games/[gameId]'>) {
  const [{ gameId }, query] = await Promise.all([props.params, props.searchParams]);
  const game = await getGame(gameId);
  if (!game) notFound();
  const [teams, players, roster, existingStats] = await Promise.all([
    getTeams(),
    getPlayers(),
    getRoster(game.seasonId),
    getGameStats(game.id),
  ]);
  const home = teams.find((t) => t.id === game.homeTeamId)!;
  const away = teams.find((t) => t.id === game.awayTeamId)!;
  const playerById = new Map(players.map((p) => [p.id, p]));

  const rosterForTeam = (teamId: string): RosterOption[] => {
    const ids = new Set<string>();
    for (const r of roster) {
      if (r.teamId === teamId && r.fromWeek <= game.week && (r.toWeek === null || game.week <= r.toWeek)) {
        ids.add(r.playerId);
      }
    }
    for (const line of existingStats) {
      if (line.teamId === teamId) ids.add(line.playerId);
    }
    return [...ids]
      .map((id) => playerById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({ playerId: p.id, username: p.username }))
      .sort((a, b) => a.username.localeCompare(b.username));
  };

  const homeRoster = rosterForTeam(home.id);
  const awayRoster = rosterForTeam(away.id);
  const listedIds = new Set([...homeRoster, ...awayRoster].map((p) => p.playerId));
  const freeAgents = players
    .filter((p) => !listedIds.has(p.id))
    .map((p) => p.username)
    .sort((a, b) => a.localeCompare(b));
  const entryMode = query.mode === 'export' ? 'export' : 'manual';

  return (
    <div className={styles.stack}>
      <p style={{ margin: 0 }}>
        <Link href={`/admin?week=${game.week}`}>Back to week {game.week}</Link>
      </p>
      <h2 className={styles.row} style={{ margin: 0 }}>
        <TeamLogo team={away} size={32} /> {away.shortName} at <TeamLogo team={home} size={32} /> {home.shortName}
      </h2>

      {query.saved === '1' && (
        <p className={`${styles.notice} ${styles.success}`}>
          Box score updated. <Link href={`/games/${game.id}`}>See the box score</Link>
        </p>
      )}

      {game.status === 'scheduled' ? (
        <>
          <div className="pill-tabs">
            <Link
              href={`/admin/games/${encodeURIComponent(game.id)}?mode=manual`}
              aria-current={entryMode === 'manual' ? 'page' : undefined}
            >
              Manual stats
            </Link>
            <Link
              href={`/admin/games/${encodeURIComponent(game.id)}?mode=export`}
              aria-current={entryMode === 'export' ? 'page' : undefined}
            >
              Paste Practical export
            </Link>
          </div>

          {entryMode === 'manual' ? (
            <ManualStatsForm
              gameId={game.id}
              home={home}
              away={away}
              homeRoster={homeRoster}
              awayRoster={awayRoster}
              freeAgents={freeAgents}
            />
          ) : (
            <section className={styles.panel}>
              <h3>Enter via Practical export</h3>
              <GameEntryForm
                gameId={game.id}
                home={{ id: home.id, name: home.shortName }}
                away={{ id: away.id, name: away.shortName }}
              />
            </section>
          )}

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
        <>
          <section className={styles.panel}>
            <h3>This game already has a result</h3>
            <p style={{ marginTop: 0 }}>
              {game.status === 'final'
                ? `Final: ${away.shortName} ${game.awayScore}, ${home.shortName} ${game.homeScore}. `
                : `Forfeit by the ${game.forfeitTeamId === home.id ? home.shortName : away.shortName}. `}
              {game.status === 'final' && <Link href={`/games/${game.id}`}>See the box score</Link>}
            </p>
            <p className="muted">
              {game.status === 'final'
                ? 'Edit the box score below, or clear the result completely.'
                : 'Clear the forfeit to enter stats or record a different result.'}
            </p>
            <form action={clearGame}>
              <input type="hidden" name="gameId" value={game.id} />
              <button type="submit" className={styles.danger}>
                Clear the result
              </button>
            </form>
          </section>

          {game.status === 'final' && (
            <div className={styles.stack}>
              <h3 style={{ margin: '6px 0 0' }}>Edit box score manually</h3>
              <ManualStatsForm
                gameId={game.id}
                home={home}
                away={away}
                homeRoster={homeRoster}
                awayRoster={awayRoster}
                freeAgents={freeAgents}
                initialLines={existingStats}
                initialPotg={game.potgPlayerId}
                submitLabel="Update box score"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
