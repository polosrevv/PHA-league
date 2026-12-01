// The home page: the game of the week, this week in the league, and a way into everything.
import Link from 'next/link';
import { LEAGUE, PLAYOFF_TEAMS } from '@/config/league';
import AccountButton from '@/components/AccountButton';
import GameGrid from '@/components/GameGrid';
import PlayerAvatar from '@/components/PlayerAvatar';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import StandingsTable from '@/components/StandingsTable';
import TeamLogo from '@/components/TeamLogo';
import TransactionText from '@/components/TransactionText';
import {
  getDraft, getGames, getNews, getPlayers, getRoster, getSeason, getSeasonStats, getTeams, getTeamsOfTheWeek,
  getTransactions,
} from '@/data/repo';
import { onTheClock } from '@/lib/draft';
import { fmtAvg, fmtDate, fmtRecord } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { pickGameOfTheWeek } from '@/lib/gameOfTheWeek';
import { computeStandings } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import styles from './page.module.css';

// Leaders need a few games so one hot night doesn't top the list.
const MIN_GAMES_FOR_LEADERS = 3;

export const dynamic = 'force-dynamic';

// Every part of the site, listed near the bottom of the page.
function directoryItems(teamCount: number) {
  return [
    { href: '/standings', title: 'Standings', text: 'Records, games back and who is above the playoff line.' },
    { href: '/schedule', title: 'Schedule and scores', text: 'Every week of games, every final, every box score.' },
    { href: '/players', title: 'Player stats', text: 'Averages for every player, sortable by any stat.' },
    { href: '/cards', title: 'Player cards & free agents', text: 'Custom player cards, builds, and free agents open for signing.' },
    { href: '/teams', title: 'Teams', text: `Rosters, results and team stats for all ${teamCount} teams.` },
    { href: '/franchise', title: 'Franchise office', text: 'For team owners: sign free agents, propose trades, and schedule games.' },
    { href: '/playoffs', title: 'Playoffs', text: `The bracket for the top ${PLAYOFF_TEAMS} teams.` },
    { href: '/draft', title: 'Draft', text: 'Draft order, every pick by round and who is on the clock.' },
    { href: '/transactions', title: 'Transactions', text: 'Draft picks, signings, releases and trades, newest first.' },
    { href: '/totw', title: 'Team of the Week', text: 'The pick for every week this season.' },
    { href: '/seasons', title: 'Past seasons', text: 'Champions, final standings and stat leaders.' },
  ];
}

const PLAYOFF_ROUNDS = ['Quarterfinals', 'Semifinals', 'Final'];

export default async function Home() {
  const season = await getSeason();
  const [teams, games, players, stats, roster, totw, transactions, draft] = season
    ? await Promise.all([
        getTeams(), getGames(season.id), getPlayers(), getSeasonStats(season.id), getRoster(season.id),
        getTeamsOfTheWeek(season.id), getTransactions(season.id), getDraft(season.id),
      ])
    : [await getTeams(), [], await getPlayers(), [], [], [], [], null];

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const standings = computeStandings(teams, games);
  const rowByTeam = new Map(standings.map((r) => [r.teamId, r]));
  const draftClock = draft?.status === 'live' ? onTheClock(draft) : null;
  const draftClockTeam = draftClock ? teamById.get(draftClock.teamId) : undefined;

  const thisWeek = season ? games.filter((g) => g.week === season.currentWeek) : [];
  const lastWeek = season ? games.filter((g) => g.week === season.currentWeek - 1) : [];
  const gotw = season ? pickGameOfTheWeek(games, standings, season.currentWeek) : null;
  const gotwHome = gotw ? teamById.get(gotw.homeTeamId) : undefined;
  const gotwAway = gotw ? teamById.get(gotw.awayTeamId) : undefined;
  const finals = games.filter((g) => g.status === 'final').sort((a, b) => b.week - a.week).slice(0, 12);
  const latestTotw = totw.at(-1);
  const totwTeam = latestTotw ? teamById.get(latestTotw.teamId) : undefined;
  const totwRow = standings.find((r) => r.teamId === latestTotw?.teamId);
  const recentMoves = [...transactions].sort((a, b) => b.week - a.week).slice(0, 5);

  // Top 3 in points, rebounds and assists per game.
  const averages = [...groupByPlayer(stats).entries()]
    .map(([playerId, lines]) => ({ playerId, avg: perGame(lines) }))
    .filter((a) => a.avg.gp >= MIN_GAMES_FOR_LEADERS);
  const boards = (['ppg', 'rpg', 'apg'] as const).map((key) => ({
    key,
    label: { ppg: 'Points per game', rpg: 'Rebounds per game', apg: 'Assists per game' }[key],
    top: [...averages].sort((a, b) => b.avg[key] - a.avg[key]).slice(0, 3),
  }));
  const news = (await getNews()).slice(0, 3);
  const avatars = await getAvatars(boards.flatMap((b) => b.top.map((t) => playerById.get(t.playerId)!.robloxUserId)));

  return (
    <div className={styles.page}>
      <SiteHeader account={<AccountButton />} />
      {/* ---------- top: game of the week ---------- */}
      <header className={styles.hero}>
        {gotw && gotwHome && gotwAway ? (
          <section className={styles.matchup} aria-label="Game of the week">
            <p className={styles.matchupLabel}>
              Game of the week, week {gotw.week}
              {gotw.status === 'scheduled' ? '' : gotw.status === 'forfeit' ? ', forfeit' : ', final'}
            </p>
            <div
              className={styles.sides}
              style={
                {
                  '--away': gotwAway.color,
                  '--away-2': gotwAway.secondaryColor,
                  '--home': gotwHome.color,
                  '--home-2': gotwHome.secondaryColor,
                } as React.CSSProperties
              }
            >
              {[
                { team: gotwAway, score: gotw.awayScore, side: styles.away, where: 'Away' },
                { team: gotwHome, score: gotw.homeScore, side: styles.home, where: 'Home' },
              ].map(({ team, score, side, where }) => {
                const record = rowByTeam.get(team.id);
                return (
                  <Link key={team.id} href={`/teams/${team.id}`} className={`${styles.side} ${side}`}>
                    <span className={styles.sideLogo}>
                      <TeamLogo team={team} size={96} />
                    </span>
                    <span className={styles.sideText}>
                      <span className={styles.sideCity}>{team.name.replace(team.shortName, '').trim()}</span>
                      <span className={styles.sideName}>{team.shortName}</span>
                      <span className={styles.sideRecord}>
                        {where}, {record ? fmtRecord(record.wins, record.losses) : '0-0'}
                      </span>
                    </span>
                    {gotw.status === 'final' && <span className={styles.sideScore}>{score}</span>}
                  </Link>
                );
              })}
              <span className={styles.vs} aria-hidden>
                {gotw.status === 'final' ? 'Final' : 'vs'}
              </span>
            </div>
            <div className={styles.matchupFoot}>
              {gotw.status === 'scheduled' ? (
                <span>
                  The two best records meeting this week. {thisWeek.length - 1} other games on the schedule.
                </span>
              ) : (
                <Link href={`/games/${gotw.id}`}>Read the box score</Link>
              )}
              <Link href="/schedule">All of week {gotw.week}</Link>
            </div>
          </section>
        ) : null}

        <div className={styles.intro}>
          <h1 className={styles.title}>{LEAGUE.fullName}</h1>
          <p className={styles.tagline}>
            The league for Practical on Roblox. Standings, box scores and player stats from every game
            {season ? `, now in week ${season.currentWeek} of season ${season.number}` : ''}.
          </p>
          <div className={styles.heroButtons}>
            <Link href="/standings" className={styles.goldButton}>
              See the standings
            </Link>
            <Link href="/players" className={styles.lineButton}>
              Player stats
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- score ticker ---------- */}
      {finals.length > 0 && (
        <section className={styles.tickerWrap} aria-label="Latest scores">
          <span className={styles.tickerLabel}>Finals</span>
          <div className={styles.tickerViewport}>
            {/* Repeated twice so the scroll loops without a gap. */}
            <div className={styles.ticker}>
              {[0, 1].map((copy) =>
                finals.map((game) => {
                  const home = teamById.get(game.homeTeamId)!;
                  const away = teamById.get(game.awayTeamId)!;
                  const homeWon = game.homeScore! > game.awayScore!;
                  return (
                    <Link
                      key={`${copy}-${game.id}`}
                      href={`/games/${game.id}`}
                      className={styles.tickerItem}
                      aria-hidden={copy === 1}
                      tabIndex={copy === 1 ? -1 : undefined}
                    >
                      <TeamLogo team={away} size={20} />
                      <span className={homeWon ? styles.dim : undefined}>
                        {away.abbrev} {game.awayScore}
                      </span>
                      <span className={homeWon ? undefined : styles.dim}>
                        {home.abbrev} {game.homeScore}
                      </span>
                      <TeamLogo team={home} size={20} />
                    </Link>
                  );
                }),
              )}
            </div>
          </div>
        </section>
      )}

      <main className={styles.main}>
        {/* ---------- live draft ---------- */}
        {draft?.status === 'live' && draftClock && draftClockTeam && (
          <section className={styles.section}>
            <Link
              href="/draft"
              className={styles.draftLive}
              style={{ '--team': draftClockTeam.color } as React.CSSProperties}
            >
              <TeamLogo team={draftClockTeam} size={48} />
              <div className={styles.draftLiveText}>
                <span className={styles.draftLiveLabel}>
                  Season {season?.number} draft is live · Round {draftClock.round}, pick {draftClock.pick}
                </span>
                <strong>On the clock: {draftClockTeam.name}</strong>
              </div>
              <span className={styles.draftLiveLink}>Watch draft board →</span>
            </Link>
          </section>
        )}

        {/* ---------- this week ---------- */}
        {season && (
          <section className={styles.section}>
            <div className={styles.head}>
              <h2>Week {season.currentWeek}</h2>
              <Link href="/schedule">Full schedule</Link>
            </div>
            <GameGrid games={thisWeek} teams={teams} scroll />
            {lastWeek.length > 0 && (
              <>
                <div className={styles.head} style={{ marginTop: 40 }}>
                  <h2>Week {season.currentWeek - 1} finals</h2>
                </div>
                <GameGrid games={lastWeek} teams={teams} scroll />
              </>
            )}
          </section>
        )}

        {/* ---------- league news ---------- */}
        {news.length > 0 && (
          <section className={styles.section}>
            <div className={styles.head}>
              <h2>League news</h2>
              <Link href="/news">All news</Link>
            </div>
            <div className={styles.news}>
              {news.map((item) => (
                <Link key={item.id} href={`/news#${item.id}`} className={styles.newsItem}>
                  <time dateTime={item.date}>{fmtDate(item.date)}</time>
                  <strong>{item.title}</strong>
                  <span>{item.body.split(/\n\s*\n/)[0]}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ---------- where the season is ---------- */}
        {season && (
          <section className={styles.section}>
            <div className={styles.head}>
              <h2>The season so far</h2>
            </div>
            <ol className={styles.timeline} aria-label="Season timeline">
              {Array.from({ length: season.totalWeeks }, (_, i) => i + 1).map((week) => {
                const state = week < season.currentWeek ? 'done' : week === season.currentWeek ? 'now' : 'next';
                return (
                  <li key={week} className={styles[state]} aria-current={state === 'now' ? 'step' : undefined}>
                    <span className={styles.tick} />
                    <span className={styles.tickLabel}>Wk {week}</span>
                  </li>
                );
              })}
              {PLAYOFF_ROUNDS.map((round) => (
                <li key={round} className={`${styles.next} ${styles.playoffTick}`}>
                  <span className={styles.tick} />
                  <span className={styles.tickLabel}>{round}</span>
                </li>
              ))}
            </ol>
            <p className={styles.timelineNote}>
              Ten weeks of regular-season games, one game per team per week. The top {PLAYOFF_TEAMS} teams in the
              standings go to the playoffs, seeded by record.
            </p>
          </section>
        )}

        {/* ---------- leaders ---------- */}
        <section className={styles.section}>
          <div className={styles.head}>
            <h2>League leaders</h2>
            <Link href="/players">All player stats</Link>
          </div>
          <div className={styles.boards}>
            {boards.map((board) => (
              <div key={board.key}>
                <h3 className={styles.boardTitle}>{board.label}</h3>
                <ol className={styles.board}>
                  {board.top.map(({ playerId, avg }) => {
                    const player = playerById.get(playerId)!;
                    const teamId = currentTeamId(roster, playerId);
                    const team = teamId ? teamById.get(teamId) : undefined;
                    return (
                      <li key={playerId} style={{ '--team': team?.color ?? 'var(--brand)' } as React.CSSProperties}>
                        <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={44} />
                        <span className={styles.who}>
                          <Link href={`/players/${playerId}`}>{player.username}</Link>
                          <span>{team?.name ?? 'Free agent'}</span>
                        </span>
                        <span className={styles.number}>{fmtAvg(avg[board.key])}</span>
                      </li>
                    );
                  })}
                  {board.top.length === 0 && <li className="muted">Not enough games yet.</li>}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- standings, team of the week, transactions ---------- */}
        <section className={`${styles.section} ${styles.split}`}>
          <div>
            <div className={styles.head}>
              <h2>Standings</h2>
              <Link href="/standings">Full standings</Link>
            </div>
            <StandingsTable rows={standings} teams={teams} limit={PLAYOFF_TEAMS + 2} playoffLine={PLAYOFF_TEAMS} compact />
          </div>

          <div className={styles.sideStack}>
            {totwTeam && latestTotw && (
              <Link
                href="/totw"
                className={styles.totw}
                style={{ '--team': totwTeam.color, '--team-2': totwTeam.secondaryColor } as React.CSSProperties}
              >
                <span className={styles.totwLabel}>Team of the Week, week {latestTotw.week}</span>
                <span className={styles.totwBody}>
                  <span className={styles.totwLogo}>
                    <TeamLogo team={totwTeam} size={64} />
                  </span>
                  <span>
                    <strong>{totwTeam.name}</strong>
                    {totwRow && <span>{fmtRecord(totwRow.wins, totwRow.losses)} this season</span>}
                  </span>
                </span>
              </Link>
            )}

            <div>
              <div className={styles.head}>
                <h3 style={{ margin: 0 }}>Latest moves</h3>
                <Link href="/transactions">All transactions</Link>
              </div>
              {recentMoves.length === 0 && <p className="muted">No transactions yet.</p>}
              <ul className={styles.moves}>
                {recentMoves.map((tx) => (
                  <li key={tx.id}>
                    <span className={styles.moveWeek}>Wk {tx.week}</span>
                    <span>
                      <TransactionText tx={tx} players={playerById} teams={teamById} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- directory ---------- */}
        <section className={styles.section}>
          <div className={styles.head}>
            <h2>Find your way around</h2>
          </div>
          <ul className={styles.directory}>
            {directoryItems(teams.length).map((d) => (
              <li key={d.href}>
                <Link href={d.href}>{d.title}</Link>
                <span>{d.text}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {/* ---------- staff / account: Discord sign-in ---------- */}
      <section className={styles.linkBand}>
        <div className={styles.linkInner}>
          <div>
            <h2>League staff, owners or players?</h2>
            <p>
              Sign in with Discord to customize your player card, manage your franchise, or access league tools. You sign
              in on discord.com; this site never sees your password.
            </p>
          </div>
          <Link href="/account" className={styles.goldButton}>
            Sign in with Discord
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
