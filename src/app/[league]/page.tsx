import Link from 'next/link';
import { PLAYOFF_TEAMS } from '@/config/league';
import GameGrid from '@/components/GameGrid';
import StandingsTable from '@/components/StandingsTable';
import TransactionText from '@/components/TransactionText';
import { getGames, getPlayers, getTeams, getTeamsOfTheWeek, getTransactions } from '@/data/repo';
import { fmtRecord } from '@/lib/format';
import { computeStandings } from '@/lib/standings';
import { resolveLeagueSeason } from './resolve';

export default async function LeagueHome(props: PageProps<'/[league]'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [teams, games, players, totw, transactions] = await Promise.all([
    getTeams(league), getGames(season.id), getPlayers(league), getTeamsOfTheWeek(season.id), getTransactions(season.id),
  ]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const standings = computeStandings(teams, games);

  const thisWeek = games.filter((g) => g.week === season.currentWeek);
  const lastWeek = games.filter((g) => g.week === season.currentWeek - 1);
  const latestTotw = totw.at(-1);
  const totwTeam = latestTotw ? teamById.get(latestTotw.teamId) : undefined;
  const totwRow = standings.find((r) => r.teamId === latestTotw?.teamId);
  const recentMoves = [...transactions].sort((a, b) => b.week - a.week).slice(0, 5);

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} · Season {season.number}</h1>
        <span className="muted">Week {season.currentWeek} of {season.totalWeeks}</span>
      </div>

      {totwTeam && latestTotw && (
        <Link href={`/${league}/totw`} className="card" style={{ display: 'block', borderLeft: `6px solid ${totwTeam.color}` }}>
          <span className="muted">Team of the Week · Week {latestTotw.week}</span>
          <h2 style={{ margin: '4px 0 0' }}>{totwTeam.name}</h2>
          {totwRow && <span className="muted">{fmtRecord(totwRow.wins, totwRow.losses)} on the season</span>}
        </Link>
      )}

      <section className="section">
        <h2>This week · Week {season.currentWeek}</h2>
        <GameGrid games={thisWeek} teams={teams} league={league} />
      </section>

      <section className="section">
        <h2>Last week&apos;s results</h2>
        <GameGrid games={lastWeek} teams={teams} league={league} />
      </section>

      <div className="grid-2 section">
        <section>
          <h2>Standings</h2>
          <StandingsTable rows={standings} teams={teams} league={league} limit={PLAYOFF_TEAMS} compact />
          <p><Link href={`/${league}/standings`}>Full standings →</Link></p>
        </section>
        <section>
          <h2>Latest transactions</h2>
          <div className="card">
            {recentMoves.length === 0 && <p className="muted">No transactions yet.</p>}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {recentMoves.map((tx) => (
                <li key={tx.id}>
                  <span className="muted">Wk {tx.week}:</span>{' '}
                  <TransactionText tx={tx} players={playerById} teams={teamById} league={league} />
                </li>
              ))}
            </ul>
          </div>
          <p><Link href={`/${league}/transactions`}>All transactions →</Link></p>
        </section>
      </div>
    </>
  );
}
