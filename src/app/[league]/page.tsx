import Link from 'next/link';
import Icon from '@/components/Icon';
import { PLAYOFF_TEAMS } from '@/config/league';
import GameGrid from '@/components/GameGrid';
import PlayerAvatar from '@/components/PlayerAvatar';
import StandingsTable from '@/components/StandingsTable';
import TeamLogo from '@/components/TeamLogo';
import TransactionText from '@/components/TransactionText';
import {
  getGames, getPlayers, getRoster, getSeasonStats, getTeams, getTeamsOfTheWeek, getTransactions,
} from '@/data/repo';
import { fmtAvg, fmtRecord } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { computeStandings } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import { resolveLeagueSeason } from './resolve';

// Leaders need a few games so one hot night doesn't top the list.
const MIN_GAMES_FOR_LEADERS = 3;

export default async function LeagueHome(props: PageProps<'/[league]'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [teams, games, players, totw, transactions, stats, roster] = await Promise.all([
    getTeams(league), getGames(season.id), getPlayers(league), getTeamsOfTheWeek(season.id),
    getTransactions(season.id), getSeasonStats(season.id), getRoster(season.id),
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

  // Top 3 in points, rebounds and assists per game.
  const averages = [...groupByPlayer(stats).entries()]
    .map(([playerId, lines]) => ({ playerId, avg: perGame(lines) }))
    .filter((a) => a.avg.gp >= MIN_GAMES_FOR_LEADERS);
  const leaderBoards = (['ppg', 'rpg', 'apg'] as const).map((key) => ({
    key,
    label: { ppg: 'Points', rpg: 'Rebounds', apg: 'Assists' }[key],
    top: [...averages].sort((a, b) => b.avg[key] - a.avg[key]).slice(0, 3),
  }));
  const leaderIds = leaderBoards.flatMap((b) => b.top.map((t) => playerById.get(t.playerId)!.robloxUserId));
  const avatars = await getAvatars(leaderIds);

  return (
    <>
      <div className="page-head reveal">
        <div>
          <span className="eyebrow">
            {league.toUpperCase()} League · Season {season.number}
          </span>
          <h1>
            Week {season.currentWeek} <span className="muted" style={{ fontSize: '0.6em' }}>of {season.totalWeeks}</span>
          </h1>
        </div>
        <Link href={`/${league}/schedule`}>Full schedule →</Link>
      </div>

      <section className="reveal reveal-1">
        <div className="section-head">
          <h2>This week</h2>
        </div>
        <GameGrid games={thisWeek} teams={teams} league={league} scroll />
      </section>

      <section className="section reveal reveal-2">
        <div className="section-head">
          <h2>Last week&apos;s results</h2>
        </div>
        <GameGrid games={lastWeek} teams={teams} league={league} scroll />
      </section>

      {totwTeam && latestTotw && (
        <Link
          href={`/${league}/totw`}
          className="card section reveal reveal-3"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            borderLeft: `6px solid ${totwTeam.color}`,
            background: `linear-gradient(90deg, ${totwTeam.color}22, var(--surface) 55%)`,
          }}
        >
          <TeamLogo team={totwTeam} size={64} />
          <div>
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="trophy" size={14} /> Team of the Week · Week {latestTotw.week}
            </span>
            <h2 style={{ margin: '2px 0 0' }}>{totwTeam.name}</h2>
            {totwRow && <span className="muted">{fmtRecord(totwRow.wins, totwRow.losses)} on the season</span>}
          </div>
        </Link>
      )}

      <section className="section">
        <div className="section-head">
          <h2>League leaders</h2>
          <Link href={`/${league}/players`}>All stats →</Link>
        </div>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))' }}>
          {leaderBoards.map((board) => (
            <div key={board.key} className="card">
              <span className="eyebrow">{board.label} per game</span>
              <ol className="list" style={{ marginTop: 6 }}>
                {board.top.map(({ playerId, avg }, i) => {
                  const player = playerById.get(playerId)!;
                  const teamId = currentTeamId(roster, playerId);
                  const team = teamId ? teamById.get(teamId) : undefined;
                  return (
                    <li key={playerId} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="muted" style={{ width: '1.2em' }}>{i + 1}</span>
                      <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={36} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <Link href={`/${league}/players/${playerId}`} style={{ fontWeight: 600 }}>
                          {player.username}
                        </Link>
                        <br />
                        <span className="muted" style={{ fontSize: '0.8rem' }}>{team?.abbrev ?? 'FA'}</span>
                      </span>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem' }}>{fmtAvg(avg[board.key])}</strong>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2 section">
        <section>
          <div className="section-head">
            <h2>Standings</h2>
            <Link href={`/${league}/standings`}>Full standings →</Link>
          </div>
          <StandingsTable rows={standings} teams={teams} league={league} limit={PLAYOFF_TEAMS} compact />
        </section>
        <section>
          <div className="section-head">
            <h2>Transactions</h2>
            <Link href={`/${league}/transactions`}>All →</Link>
          </div>
          <div className="card">
            {recentMoves.length === 0 && <p className="muted">No transactions yet.</p>}
            <ul className="list">
              {recentMoves.map((tx) => (
                <li key={tx.id}>
                  <span className="eyebrow">Week {tx.week}</span>
                  <TransactionText tx={tx} players={playerById} teams={teamById} league={league} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
