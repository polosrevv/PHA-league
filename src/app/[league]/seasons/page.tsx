import type { Metadata } from 'next';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLAYOFF_TEAMS, isLeagueId } from '@/config/league';
import StandingsTable from '@/components/StandingsTable';
import { getGames, getPlayers, getSeasonStats, getSeasons, getTeams } from '@/data/repo';
import { fmtAvg } from '@/lib/format';
import { groupByPlayer } from '@/lib/roster';
import { computeStandings } from '@/lib/standings';
import { perGame, type PerGame } from '@/lib/stats';

export const metadata: Metadata = { title: 'Past Seasons' };

export default async function SeasonsPage(props: PageProps<'/[league]/seasons'>) {
  const { league } = await props.params;
  if (!isLeagueId(league)) notFound();

  const [seasons, teams, players] = await Promise.all([getSeasons(league), getTeams(league), getPlayers(league)]);
  const finished = seasons.filter((s) => s.status === 'complete').reverse();
  const current = seasons.find((s) => s.status !== 'complete');
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));

  // For each finished season: final standings and the PPG/RPG/APG leaders.
  const summaries = await Promise.all(
    finished.map(async (season) => {
      const [games, stats] = await Promise.all([getGames(season.id), getSeasonStats(season.id)]);
      const regularIds = new Set(games.filter((g) => g.phase === 'regular').map((g) => g.id));
      const averages = [...groupByPlayer(stats.filter((s) => regularIds.has(s.gameId))).entries()].map(
        ([playerId, lines]) => ({ playerId, avg: perGame(lines) }),
      );
      const leader = (key: keyof Pick<PerGame, 'ppg' | 'rpg' | 'apg'>) =>
        averages.reduce<(typeof averages)[number] | undefined>((best, a) => (!best || a.avg[key] > best.avg[key] ? a : best), undefined);
      return {
        season,
        standings: computeStandings(teams, games),
        leaders: [
          { label: 'Points', key: 'ppg' as const, entry: leader('ppg') },
          { label: 'Rebounds', key: 'rpg' as const, entry: leader('rpg') },
          { label: 'Assists', key: 'apg' as const, entry: leader('apg') },
        ],
      };
    }),
  );

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Past Seasons</h1>
      </div>

      {summaries.length === 0 && (
        <p className="empty card">
          {current ? `Season ${current.number} is underway — ` : ''}past seasons will appear here once a season is finished.
        </p>
      )}

      {summaries.map(({ season, standings, leaders }) => {
        const champion = season.championTeamId ? teamById.get(season.championTeamId) : undefined;
        return (
          <section key={season.id} className="section">
            <h2>Season {season.number}</h2>
            {champion && (
              <p>
                <Icon name="trophy" size={16} /> Champion: <Link href={`/${league}/teams/${champion.id}?season=${season.number}`}>{champion.name}</Link>
              </p>
            )}
            <div className="grid-2">
              <StandingsTable rows={standings} teams={teams} league={league} limit={PLAYOFF_TEAMS} compact />
              <div className="card">
                <h3>Stat leaders</h3>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {leaders.map(({ label, key, entry }) => (
                    <li key={label}>
                      {label}:{' '}
                      {entry ? (
                        <>
                          <Link href={`/${league}/players/${entry.playerId}`}>{playerById.get(entry.playerId)?.username}</Link>{' '}
                          <span className="muted">{fmtAvg(entry.avg[key])} per game</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p>
              <Link href={`/${league}/standings?season=${season.number}`}>Full standings →</Link>
            </p>
          </section>
        );
      })}
    </>
  );
}
