import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLeagueId } from '@/config/league';
import BoxScoreTable from '@/components/BoxScoreTable';
import { getGame, getGameStats, getPlayers, getTeams } from '@/data/repo';
import { fgAttempted, fgMade, points, rebounds } from '@/lib/stats';

export const metadata: Metadata = { title: 'Box Score' };

export default async function BoxScorePage(props: PageProps<'/[league]/games/[gameId]'>) {
  const { league, gameId } = await props.params;
  if (!isLeagueId(league)) notFound();
  const game = await getGame(league, gameId);
  if (!game || game.status === 'scheduled') notFound();

  const [teams, players, stats] = await Promise.all([getTeams(league), getPlayers(league), getGameStats(game.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const home = teamById.get(game.homeTeamId)!;
  const away = teamById.get(game.awayTeamId)!;
  const potgLine = stats.find((s) => s.playerId === game.potgPlayerId);
  const potg = game.potgPlayerId ? playerById.get(game.potgPlayerId) : undefined;

  const side = (team: typeof home, score: number | null, won: boolean) => (
    <div style={{ textAlign: 'center', flex: 1 }}>
      <Link href={`/${league}/teams/${team.id}`}><h2 style={{ margin: 0 }}>{team.name}</h2></Link>
      <div style={{ fontSize: '2.4rem', fontWeight: 800 }} className={won ? undefined : 'muted'}>{score ?? (won ? 'W' : 'L')}</div>
    </div>
  );
  const homeWon = game.status === 'forfeit' ? game.forfeitTeamId === away.id : game.homeScore! > game.awayScore!;

  return (
    <>
      <p className="muted">
        <Link href={`/${league}/schedule#week-${game.week}`}>← Week {game.week} schedule</Link>
      </p>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {side(away, game.awayScore, !homeWon)}
        <div className="muted">{game.status === 'forfeit' ? 'Forfeit' : 'Final'}</div>
        {side(home, game.homeScore, homeWon)}
      </div>

      {game.status === 'forfeit' ? (
        <p className="empty">
          Forfeit — {teamById.get(game.forfeitTeamId!)?.name} forfeited. No stats recorded.
        </p>
      ) : (
        <>
          {potg && potgLine && (
            <div className="card section" style={{ borderLeft: '6px solid var(--gold)' }}>
              <span className="muted">Player of the Game</span>
              <h2 style={{ margin: '4px 0' }}>
                <Link href={`/${league}/players/${potg.id}`}>{potg.username}</Link>
              </h2>
              <span>
                {points(potgLine.stats)} PTS · {rebounds(potgLine.stats)} REB · {potgLine.stats.Assists} AST ·{' '}
                {fgMade(potgLine.stats)}-{fgAttempted(potgLine.stats)} FG
              </span>
            </div>
          )}
          {[away, home].map((team) => (
            <section key={team.id} className="section">
              <BoxScoreTable lines={stats.filter((s) => s.teamId === team.id)} players={playerById} team={team} league={league} />
            </section>
          ))}
        </>
      )}
    </>
  );
}
