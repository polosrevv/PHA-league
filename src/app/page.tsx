// The home page: an animated intro, this week in the league, and links to everything.
import Image from 'next/image';
import Link from 'next/link';
import { LEAGUE, PLAYOFF_TEAMS } from '@/config/league';
import AccountButton from '@/components/AccountButton';
import CourtLines from '@/components/CourtLines';
import GameGrid from '@/components/GameGrid';
import Icon, { type IconName } from '@/components/Icon';
import PlayerAvatar from '@/components/PlayerAvatar';
import SiteFooter from '@/components/SiteFooter';
import StandingsTable from '@/components/StandingsTable';
import TeamLogo from '@/components/TeamLogo';
import TransactionText from '@/components/TransactionText';
import {
  getGames, getPlayers, getRoster, getSeason, getSeasonStats, getTeams, getTeamsOfTheWeek, getTransactions,
} from '@/data/repo';
import { fmtAvg, fmtRecord } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { computeStandings } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import styles from './page.module.css';

// Leaders need a few games so one hot night doesn't top the list.
const MIN_GAMES_FOR_LEADERS = 3;

// Every section of the site, linked near the bottom of the page.
const SECTIONS: { icon: IconName; title: string; text: string; href: string }[] = [
  { icon: 'standings', title: 'Standings', text: 'Records, games back and the playoff line.', href: '/standings' },
  { icon: 'calendar', title: 'Schedule & scores', text: 'Every week of games and every final.', href: '/schedule' },
  { icon: 'player', title: 'Player stats', text: 'Sortable averages for every player.', href: '/players' },
  { icon: 'teams', title: 'Teams', text: 'Rosters, results and team stats.', href: '/teams' },
  { icon: 'bracket', title: 'Playoffs', text: `The top ${PLAYOFF_TEAMS} chase the title.`, href: '/playoffs' },
  { icon: 'swap', title: 'Transactions', text: 'Signings, releases and trades.', href: '/transactions' },
  { icon: 'trophy', title: 'Team of the Week', text: 'The best team each week.', href: '/totw' },
  { icon: 'history', title: 'Past seasons', text: 'Champions, final standings and leaders.', href: '/seasons' },
];

const SEASON_STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: 'Weekly games', text: 'Every team plays on a set weekly schedule.' },
  { icon: 'standings', title: 'Stats go up', text: 'Box scores from every game feed the standings and player stats.' },
  { icon: 'bracket', title: `Top ${PLAYOFF_TEAMS} make it`, text: `The top ${PLAYOFF_TEAMS} teams are seeded straight from the standings.` },
  { icon: 'trophy', title: 'Champion', text: 'One team takes the title at the end of the playoffs.' },
];

export default async function Home() {
  const season = await getSeason();
  const [teams, games, players, stats, roster, totw, transactions] = season
    ? await Promise.all([
        getTeams(), getGames(season.id), getPlayers(), getSeasonStats(season.id), getRoster(season.id),
        getTeamsOfTheWeek(season.id), getTransactions(season.id),
      ])
    : [await getTeams(), [], await getPlayers(), [], [], [], []];

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const standings = computeStandings(teams, games);
  const leader = standings[0] && teamById.get(standings[0].teamId);

  const thisWeek = season ? games.filter((g) => g.week === season.currentWeek) : [];
  const lastWeek = season ? games.filter((g) => g.week === season.currentWeek - 1) : [];
  const finals = games.filter((g) => g.status === 'final').sort((a, b) => b.week - a.week).slice(0, 12);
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
  const avatars = await getAvatars(leaderBoards.flatMap((b) => b.top.map((t) => playerById.get(t.playerId)!.robloxUserId)));

  return (
    <div className={styles.page}>
      {/* ---------- hero ---------- */}
      <section className={styles.hero}>
        <nav className={styles.topbar} aria-label="Main">
          <Link href="/" className={styles.topBrand}>
            <Image src="/logo.png" alt="" width={34} height={34} className={styles.roundLogo} />
            {LEAGUE.shortName}
          </Link>
          <div className={styles.topLinks}>
            <Link href="/standings">Standings</Link>
            <Link href="/schedule">Schedule</Link>
            <Link href="/players">Players</Link>
            <AccountButton />
          </div>
        </nav>
        <CourtLines className={`${styles.court} ${styles.courtWide}`} />
        <CourtLines className={`${styles.court} ${styles.courtTall}`} vertical />
        <div className={styles.glow} aria-hidden />

        <div className={styles.heroInner}>
          <Image src="/logo.png" alt={`${LEAGUE.fullName} logo`} width={148} height={148} priority className={styles.logo} />
          <p className={styles.kicker}>Practical · Roblox</p>
          <h1 className={styles.title}>{LEAGUE.fullName}</h1>
          <span className={styles.underline} aria-hidden />
          <p className={styles.tagline}>Standings, box scores, player stats and playoffs for every PHA game.</p>

          {season && (
            <div className={styles.heroStats}>
              <div>
                <small>Season {season.number}</small>
                <strong>
                  Week {season.currentWeek}
                  <span> of {season.totalWeeks}</span>
                </strong>
              </div>
              {leader && standings[0] && (
                <Link href={`/teams/${leader.id}`} className={styles.heroLeader}>
                  <TeamLogo team={leader} size={40} />
                  <span>
                    <small>1st place</small>
                    <strong>
                      {leader.shortName} <span>{fmtRecord(standings[0].wins, standings[0].losses)}</span>
                    </strong>
                  </span>
                </Link>
              )}
            </div>
          )}

          <div className={styles.heroButtons}>
            <Link href="/standings" className={styles.ctaButton}>
              View standings <Icon name="arrow" size={18} />
            </Link>
            <Link href="/schedule" className={styles.ghostButton}>
              Schedule &amp; scores
            </Link>
          </div>
        </div>

        <a href="#latest" className={styles.scrollHint} aria-label="Scroll down">
          <span />
        </a>
      </section>

      {/* ---------- score ticker ---------- */}
      {finals.length > 0 && (
        <section id="latest" className={styles.tickerWrap} aria-label="Latest scores">
          <span className={styles.tickerLabel}>Latest</span>
          <div className={styles.tickerViewport}>
            {/* The list is repeated twice so the scroll loops without a gap. */}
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
                      <span className={styles.tickerLeague}>Wk {game.week}</span>
                      <TeamLogo team={away} size={20} />
                      <span className={homeWon ? styles.dim : undefined}>
                        {away.abbrev} {game.awayScore}
                      </span>
                      <span className={styles.dim}>–</span>
                      <span className={homeWon ? undefined : styles.dim}>
                        {game.homeScore} {home.abbrev}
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

      {/* ---------- this week ---------- */}
      {season && (
        <section className={styles.block}>
          <div className={styles.rowHead}>
            <div>
              <span className="eyebrow">Week {season.currentWeek}</span>
              <h2>This week&apos;s games</h2>
            </div>
            <Link href="/schedule">
              Full schedule <Icon name="arrow" size={14} />
            </Link>
          </div>
          <GameGrid games={thisWeek} teams={teams} scroll />

          {lastWeek.length > 0 && (
            <>
              <div className={styles.rowHead} style={{ marginTop: 36 }}>
                <div>
                  <span className="eyebrow">Week {season.currentWeek - 1}</span>
                  <h2>Last week&apos;s results</h2>
                </div>
              </div>
              <GameGrid games={lastWeek} teams={teams} scroll />
            </>
          )}
        </section>
      )}

      {/* ---------- leaders ---------- */}
      <section className={`${styles.block} ${styles.blockTinted}`}>
        <div className={styles.blockInner}>
          <div className={styles.blockHead}>
            <span className="eyebrow">Per game</span>
            <h2>League leaders</h2>
          </div>
          <div className={styles.threeCol}>
            {leaderBoards.map((board) => (
              <div key={board.key}>
                <h3 className={styles.colTitle}>{board.label}</h3>
                <div className={styles.scorers}>
                  {board.top.map(({ playerId, avg }, i) => {
                    const player = playerById.get(playerId)!;
                    const teamId = currentTeamId(roster, playerId);
                    const team = teamId ? teamById.get(teamId) : undefined;
                    return (
                      <Link key={playerId} href={`/players/${playerId}`} className={`card ${styles.scorer}`}>
                        <span className={styles.scorerRank}>{i + 1}</span>
                        <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={46} />
                        <span className={styles.scorerInfo}>
                          <strong>{player.username}</strong>
                          <span className="muted">{team?.name ?? 'Free agent'}</span>
                        </span>
                        <span className={styles.scorerPpg}>
                          {fmtAvg(avg[board.key])}
                          <small>{board.key.toUpperCase()}</small>
                        </span>
                      </Link>
                    );
                  })}
                  {board.top.length === 0 && <p className="muted">Not enough games yet.</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- standings + team of the week + transactions ---------- */}
      <section className={styles.block}>
        <div className={styles.split}>
          <div>
            <div className={styles.rowHead}>
              <div>
                <span className="eyebrow">The race so far</span>
                <h2>Standings</h2>
              </div>
              <Link href="/standings">
                Full standings <Icon name="arrow" size={14} />
              </Link>
            </div>
            <StandingsTable rows={standings} teams={teams} limit={PLAYOFF_TEAMS + 2} playoffLine={PLAYOFF_TEAMS} compact />
          </div>

          <div className={styles.sideStack}>
            {totwTeam && latestTotw && (
              <Link
                href="/totw"
                className={`card ${styles.totw}`}
                style={{ background: `linear-gradient(135deg, ${totwTeam.color}26, var(--surface) 60%)` }}
              >
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="trophy" size={14} /> Team of the Week · Week {latestTotw.week}
                </span>
                <TeamLogo team={totwTeam} size={84} />
                <h3>{totwTeam.name}</h3>
                {totwRow && <span className="muted">{fmtRecord(totwRow.wins, totwRow.losses)} on the season</span>}
              </Link>
            )}

            <div className="card">
              <div className={styles.rowHead} style={{ marginBottom: 4 }}>
                <h3 style={{ margin: 0, textTransform: 'uppercase' }}>Transactions</h3>
                <Link href="/transactions">
                  All <Icon name="arrow" size={14} />
                </Link>
              </div>
              {recentMoves.length === 0 && <p className="muted">No transactions yet.</p>}
              <ul className="list">
                {recentMoves.map((tx) => (
                  <li key={tx.id}>
                    <span className="eyebrow">Week {tx.week}</span>
                    <TransactionText tx={tx} players={playerById} teams={teamById} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- how the season works ---------- */}
      <section className={styles.block}>
        <div className={styles.blockHead}>
          <span className="eyebrow">The format</span>
          <h2>How the season works</h2>
        </div>
        <ol className={styles.steps}>
          {SEASON_STEPS.map((step, i) => (
            <li key={step.title} className="card">
              <span className={styles.stepNumber}>{String(i + 1).padStart(2, '0')}</span>
              <span className={styles.sectionIcon}>
                <Icon name={step.icon} size={22} />
              </span>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- explore every section ---------- */}
      <section className={styles.block}>
        <div className={styles.blockHead}>
          <span className="eyebrow">Explore the league</span>
          <h2>Everything in one place</h2>
        </div>
        <div className={styles.sections}>
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href} className={`card ${styles.sectionCard}`}>
              <span className={styles.sectionIcon}>
                <Icon name={s.icon} size={22} />
              </span>
              <h3>{s.title}</h3>
              <p className="muted">{s.text}</p>
              <span className={styles.sectionMore}>
                Open <Icon name="arrow" size={14} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- closing banner ---------- */}
      <section className={styles.cta}>
        <CourtLines className={`${styles.court} ${styles.ctaCourt}`} />
        <div className={styles.ctaInner}>
          <h2>Are you a PHA player?</h2>
          <p>Link your Roblox account to verify your player page. You never type your password here.</p>
          <div className={styles.ctaButtons}>
            <Link href="/account" className={styles.ctaButton}>
              Link Roblox <Icon name="arrow" size={18} />
            </Link>
            <Link href="/players" className={styles.ghostButton}>
              Browse players
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
