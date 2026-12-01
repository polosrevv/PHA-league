import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAwards, getGames, getPlayer, getPlayerCard, getRoster, getSeasonStats, getSeasons, getTeams } from '@/data/repo';
import { getCurrentUser } from '@/lib/auth/current';
import { AWARDS } from '@/lib/types';
import { fmtAvg, fmtPct, fmtPlusMinus } from '@/lib/format';
import { currentTeamId } from '@/lib/roster';
import { getAvatars } from '@/lib/roblox';
import { fgAttempted, fgMade, perGame, points, rebounds, sumLines } from '@/lib/stats';
import Icon from '@/components/Icon';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCardTile from '@/components/PlayerCardTile';
import PointsChart from '@/components/PointsChart';
import TeamLogo from '@/components/TeamLogo';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Player' };

export default async function PlayerPage(props: PageProps<'/players/[playerId]'>) {
  const { playerId } = await props.params;
  const player = await getPlayer(playerId);
  if (!player) notFound();

  const [teams, seasons, user, card, awards] = await Promise.all([
    getTeams(), getSeasons(), getCurrentUser(), getPlayerCard(player.robloxUserId), getAwards(),
  ]);
  const isSelf = user?.robloxUserId === player.robloxUserId;
  const teamById = new Map(teams.map((t) => [t.id, t]));

  // Load every season's data for this player (newest season first).
  const perSeason = await Promise.all(
    [...seasons].reverse().map(async (season) => {
      const [games, stats, roster] = await Promise.all([getGames(season.id), getSeasonStats(season.id), getRoster(season.id)]);
      const gameById = new Map(games.map((g) => [g.id, g]));
      const mine = stats
        .filter((s) => s.playerId === player.id && gameById.get(s.gameId)?.phase === 'regular')
        .sort((a, b) => gameById.get(a.gameId)!.week - gameById.get(b.gameId)!.week);
      return { season, games: gameById, mine, roster: roster.filter((r) => r.playerId === player.id) };
    }),
  );

  const latest = perSeason[0];
  const teamId = latest ? currentTeamId(latest.roster, player.id) : null;
  const allLines = perSeason.flatMap((s) => s.mine.map((m) => m.stats));
  const career = perGame(allLines);
  const careerTotals = sumLines(allLines);
  const team = teamId ? teamById.get(teamId) : undefined;
  const avatar = (await getAvatars([player.robloxUserId], 'avatar')).get(player.robloxUserId);
  const thisSeason = perGame(latest?.mine.map((m) => m.stats) ?? []);
  const seasonNumber = new Map(seasons.map((s) => [s.id, s.number]));
  const playerAwards = awards.filter((a) => a.playerId === player.id);

  return (
    <>
      <div
        className={`${styles.hero} reveal`}
        style={{ background: team?.color ?? 'var(--brand)', borderBottom: `6px solid ${team?.secondaryColor ?? 'var(--gold)'}` }}
      >
        <div className={styles.avatarWrap}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt={`${player.username}'s Roblox avatar`} className={styles.avatar} width={220} height={220} />
          ) : (
            <PlayerAvatar url={undefined} username={player.username} size={160} round={false} />
          )}
        </div>
        <div className={styles.info}>
          {team ? (
            <Link href={`/teams/${team.id}`} className={styles.team}>
              <TeamLogo team={team} size={28} />
              {team.name}
            </Link>
          ) : (
            <span className={styles.team}>Free agent</span>
          )}
          <h1 className={styles.name}>
            {player.username}
            {isSelf && <span className={styles.verified}>This is you</span>}
          </h1>
          <a
            className={styles.roblox}
            href={`https://www.roblox.com/users/${player.robloxUserId}/profile`}
            target="_blank"
            rel="noreferrer"
          >
            View Roblox profile ↗
          </a>{' '}
          <Link className={styles.roblox} href={`/compare?a=${encodeURIComponent(player.username)}`}>
            Compare with another player
          </Link>
          <div className={styles.statline}>
            {[
              ['PPG', fmtAvg(thisSeason.ppg)],
              ['RPG', fmtAvg(thisSeason.rpg)],
              ['APG', fmtAvg(thisSeason.apg)],
              ['FG%', fmtPct(thisSeason.fgPct)],
            ].map(([label, value]) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          {playerAwards.length > 0 && (
            <ul className={styles.awards} aria-label="Awards">
              {playerAwards.map((a) => (
                <li key={`${a.seasonId}-${a.award}`}>
                  <Icon name="trophy" size={14} /> {AWARDS[a.award]}, season {seasonNumber.get(a.seasonId)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <section className="section">
        <h2>Season averages</h2>
        <div className="table-wrap sticky-first">
          <table>
            <thead>
              <tr><th>Season</th><th>GP</th><th>PPG</th><th>RPG</th><th>APG</th><th>SPG</th><th>BPG</th><th>TOV</th><th>FG%</th><th>3P%</th><th>FT%</th></tr>
            </thead>
            <tbody>
              {perSeason.map(({ season, mine }) => {
                const a = perGame(mine.map((m) => m.stats));
                return (
                  <tr key={season.id}>
                    <td>Season {season.number}</td>
                    <td>{a.gp}</td><td>{fmtAvg(a.ppg)}</td><td>{fmtAvg(a.rpg)}</td><td>{fmtAvg(a.apg)}</td>
                    <td>{fmtAvg(a.spg)}</td><td>{fmtAvg(a.bpg)}</td><td>{fmtAvg(a.tpg)}</td>
                    <td>{fmtPct(a.fgPct)}</td><td>{fmtPct(a.threePct)}</td><td>{fmtPct(a.ftPct)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Career</td>
                <td>{career.gp}</td><td>{fmtAvg(career.ppg)}</td><td>{fmtAvg(career.rpg)}</td><td>{fmtAvg(career.apg)}</td>
                <td>{fmtAvg(career.spg)}</td><td>{fmtAvg(career.bpg)}</td><td>{fmtAvg(career.tpg)}</td>
                <td>{fmtPct(career.fgPct)}</td><td>{fmtPct(career.threePct)}</td><td>{fmtPct(career.ftPct)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="muted">
          Career totals: {points(careerTotals)} points, {rebounds(careerTotals)} rebounds, {careerTotals.Assists}{' '}
          assists, {careerTotals.Steals} steals and {careerTotals.Blocks} blocks.
        </p>
      </section>

      {perSeason.map(({ season, mine, games }) => (
        <section key={season.id} className="section">
          {mine.length > 0 && (
            <>
              <h2>Season {season.number} points by game</h2>
              <PointsChart
                games={mine.map((line) => {
                  const game = games.get(line.gameId)!;
                  const isHome = game.homeTeamId === line.teamId;
                  const mineScore = isHome ? game.homeScore! : game.awayScore!;
                  const theirs = isHome ? game.awayScore! : game.homeScore!;
                  return {
                    gameId: game.id,
                    week: game.week,
                    points: points(line.stats),
                    won: mineScore > theirs,
                    opponent: teamById.get(isHome ? game.awayTeamId : game.homeTeamId)?.name ?? 'Unknown',
                  };
                })}
              />
            </>
          )}
          <h2 style={{ marginTop: 32 }}>Season {season.number} game log</h2>
          {mine.length === 0 ? (
            <p className="empty card">No games yet.</p>
          ) : (
            <div className="table-wrap sticky-first">
              <table>
                <thead>
                  <tr>
                    <th>Wk</th><th className="left">Team</th><th className="left">Opponent</th><th className="left">Result</th>
                    <th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TO</th><th>FG</th><th>3P</th><th>FT</th><th>+/−</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.map((line) => {
                    const game = games.get(line.gameId)!;
                    const isHome = game.homeTeamId === line.teamId;
                    const opponent = teamById.get(isHome ? game.awayTeamId : game.homeTeamId)!;
                    const mineScore = isHome ? game.homeScore! : game.awayScore!;
                    const theirScore = isHome ? game.awayScore! : game.homeScore!;
                    const s = line.stats;
                    return (
                      <tr key={line.gameId}>
                        <td>{game.week}</td>
                        <td className="left">{teamById.get(line.teamId)?.abbrev}</td>
                        <td className="left">{isHome ? 'vs' : '@'} {opponent.name}</td>
                        <td className="left">
                          <Link href={`/games/${game.id}`} className={mineScore > theirScore ? 'win' : 'loss'}>
                            {mineScore > theirScore ? 'W' : 'L'} {mineScore}-{theirScore}
                          </Link>
                        </td>
                        <td>{points(s)}</td><td>{rebounds(s)}</td><td>{s.Assists}</td><td>{s.Steals}</td><td>{s.Blocks}</td>
                        <td>{s.Turnovers}</td><td>{fgMade(s)}-{fgAttempted(s)}</td><td>{s.ThreesMade}-{s.ThreesAttempted}</td>
                        <td>{s.FreeThrowsMade}-{s.FreeThrowsAttempted}</td><td>{fmtPlusMinus(s.PlusMinus)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      <section className="section">
        <h2>Team history</h2>
        <div className="card">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {perSeason.flatMap(({ season, roster }) =>
              roster.map((r) => (
                <li key={`${season.id}-${r.teamId}-${r.fromWeek}`}>
                  Season {season.number}:{' '}
                  <Link href={`/teams/${r.teamId}`}>{teamById.get(r.teamId)?.name}</Link>{' '}
                  <span className="muted">
                    (Week {r.fromWeek}{r.toWeek === null ? ' – now' : ` – ${r.toWeek}`})
                  </span>
                </li>
              )),
            )}
          </ul>
          {perSeason.every((s) => s.roster.length === 0) && <p className="muted">Hasn&apos;t been on a team yet.</p>}
        </div>
      </section>

      {(card || isSelf) && (
        <section className="section">
          <div className="section-head">
            <h2>Player card</h2>
            <Link href={isSelf ? '/cards/edit' : '/cards'}>{isSelf ? 'Customize my card →' : 'All player cards →'}</Link>
          </div>
          <div style={{ maxWidth: 420 }}>
            <PlayerCardTile
              robloxUserId={player.robloxUserId}
              username={player.username}
              avatarUrl={avatar}
              team={team}
              card={card}
            />
          </div>
        </section>
      )}
    </>
  );
}
