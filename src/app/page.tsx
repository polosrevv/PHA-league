// The starting page: an animated intro, a look at both leagues, and links to everything.
import Image from 'next/image';
import Link from 'next/link';
import { LEAGUE, LEAGUES, PLAYOFF_TEAMS, type LeagueId } from '@/config/league';
import CourtLines from '@/components/CourtLines';
import Icon, { type IconName } from '@/components/Icon';
import PlayerAvatar from '@/components/PlayerAvatar';
import SiteFooter from '@/components/SiteFooter';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getPlayers, getRoster, getSeason, getSeasonStats, getTeams } from '@/data/repo';
import { fmtAvg, fmtRecord } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { computeStandings, type StandingRow } from '@/lib/standings';
import { perGame } from '@/lib/stats';
import type { Game, Player, Team } from '@/lib/types';
import styles from './page.module.css';

// Scorers need a few games so one hot night doesn't top the list.
const MIN_GAMES_FOR_LEADERS = 3;

type LeagueSummary = {
  id: LeagueId;
  label: string;
  teams: Team[];
  teamById: Map<string, Team>;
  week: number;
  totalWeeks: number;
  standings: StandingRow[];
  finals: Game[];
  scorers: { player: Player; team: Team | undefined; ppg: number }[];
};

async function summarize(id: LeagueId, label: string): Promise<LeagueSummary | null> {
  const season = await getSeason(id);
  if (!season) return null;
  const [teams, games, players, stats, roster] = await Promise.all([
    getTeams(id), getGames(season.id), getPlayers(id), getSeasonStats(season.id), getRoster(season.id),
  ]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));

  const scorers = [...groupByPlayer(stats).entries()]
    .map(([playerId, lines]) => ({ playerId, avg: perGame(lines) }))
    .filter((a) => a.avg.gp >= MIN_GAMES_FOR_LEADERS)
    .sort((a, b) => b.avg.ppg - a.avg.ppg)
    .slice(0, 3)
    .map(({ playerId, avg }) => {
      const teamId = currentTeamId(roster, playerId);
      return { player: playerById.get(playerId)!, team: teamId ? teamById.get(teamId) : undefined, ppg: avg.ppg };
    });

  return {
    id,
    label,
    teams,
    teamById,
    week: season.currentWeek,
    totalWeeks: season.totalWeeks,
    standings: computeStandings(teams, games),
    // The most recent finished games, newest first.
    finals: games.filter((g) => g.status === 'final').sort((a, b) => b.week - a.week).slice(0, 8),
    scorers,
  };
}

// Every section of the site, linked from the starting page.
const SECTIONS: { icon: IconName; title: string; text: string; path: string }[] = [
  { icon: 'standings', title: 'Standings', text: 'Records, games back and the playoff line.', path: 'standings' },
  { icon: 'calendar', title: 'Schedule & scores', text: 'Every week of games and every final.', path: 'schedule' },
  { icon: 'player', title: 'Player stats', text: 'Sortable averages for every player.', path: 'players' },
  { icon: 'teams', title: 'Teams', text: 'Rosters, results and team stats.', path: 'teams' },
  { icon: 'bracket', title: 'Playoffs', text: 'The top 8 in each league chase the title.', path: 'playoffs' },
  { icon: 'swap', title: 'Transactions', text: 'Signings, releases and trades.', path: 'transactions' },
  { icon: 'trophy', title: 'Team of the Week', text: 'The best team each week.', path: 'totw' },
  { icon: 'history', title: 'Past seasons', text: 'Champions, final standings and leaders.', path: 'seasons' },
];

const SEASON_STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: 'Weekly games', text: 'Every team plays on a set weekly schedule.' },
  { icon: 'standings', title: 'Stats go up', text: 'Box scores from every game feed the standings and player stats.' },
  { icon: 'bracket', title: `Top ${PLAYOFF_TEAMS} make it`, text: `The top ${PLAYOFF_TEAMS} in each league are seeded straight from the standings.` },
  { icon: 'trophy', title: 'Champions', text: 'NA and EU each crown their own champion.' },
];

export default async function Landing() {
  const leagues = (await Promise.all(LEAGUES.map((l) => summarize(l.id, l.label)))).filter(
    (l): l is LeagueSummary => l !== null,
  );
  const avatars = await getAvatars(leagues.flatMap((l) => l.scorers.map((s) => s.player.robloxUserId)));

  // Ticker items from both leagues, mixed together.
  const ticker = leagues.flatMap((l) =>
    l.finals.map((g) => ({ league: l, game: g, home: l.teamById.get(g.homeTeamId)!, away: l.teamById.get(g.awayTeamId)! })),
  );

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
            {leagues.map((l) => (
              <Link key={l.id} href={`/${l.id}`}>
                {l.label}
              </Link>
            ))}
            <Link href="/na/standings" className={styles.topCta}>
              Standings
            </Link>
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

          <div className={styles.leagues}>
            {leagues.map((l, i) => {
              const top = l.standings[0];
              const leader = top && l.teamById.get(top.teamId);
              return (
                <Link key={l.id} href={`/${l.id}`} className={styles.leagueCard} style={{ animationDelay: `${1 + i * 0.12}s` }}>
                  <div className={styles.leagueTop}>
                    <span className={styles.leagueLabel}>{l.label}</span>
                    <span className={styles.leagueMeta}>
                      Week {l.week} of {l.totalWeeks}
                      <br />
                      {l.teams.length} teams
                    </span>
                  </div>
                  {leader && (
                    <div className={styles.leader}>
                      <TeamLogo team={leader} size={36} />
                      <span>
                        <small>1st place</small>
                        {leader.name} <b>{fmtRecord(top.wins, top.losses)}</b>
                      </span>
                    </div>
                  )}
                  <span className={styles.enter}>
                    Enter {l.label} league <Icon name="arrow" size={18} />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <a href="#latest" className={styles.scrollHint} aria-label="Scroll down">
          <span />
        </a>
      </section>

      {/* ---------- score ticker ---------- */}
      {ticker.length > 0 && (
        <section id="latest" className={styles.tickerWrap} aria-label="Latest scores">
          <span className={styles.tickerLabel}>Latest</span>
          <div className={styles.tickerViewport}>
            {/* The list is repeated twice so the scroll loops without a gap. */}
            <div className={styles.ticker}>
              {[0, 1].map((copy) =>
                ticker.map(({ league, game, home, away }) => {
                  const homeWon = game.homeScore! > game.awayScore!;
                  return (
                    <Link
                      key={`${copy}-${game.id}`}
                      href={`/${league.id}/games/${game.id}`}
                      className={styles.tickerItem}
                      aria-hidden={copy === 1}
                      tabIndex={copy === 1 ? -1 : undefined}
                    >
                      <span className={styles.tickerLeague}>{league.label}</span>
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

      {/* ---------- standings snapshot ---------- */}
      <section className={styles.block}>
        <div className={styles.blockHead}>
          <span className="eyebrow">The race so far</span>
          <h2>Standings snapshot</h2>
        </div>
        <div className={styles.twoCol}>
          {leagues.map((l) => (
            <div key={l.id} className={`card ${styles.snapshot}`}>
              <div className={styles.snapshotHead}>
                <h3>{l.label} League</h3>
                <Link href={`/${l.id}/standings`}>
                  Full standings <Icon name="arrow" size={14} />
                </Link>
              </div>
              <ol className={styles.snapshotList}>
                {l.standings.slice(0, 5).map((row) => {
                  const team = l.teamById.get(row.teamId)!;
                  return (
                    <li key={row.teamId}>
                      <span className={styles.rank}>{row.rank}</span>
                      <TeamLogo team={team} size={28} />
                      <Link href={`/${l.id}/teams/${team.id}`} className={styles.snapshotName}>
                        {team.name}
                      </Link>
                      <span className={styles.record}>{fmtRecord(row.wins, row.losses)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- top scorers ---------- */}
      <section className={`${styles.block} ${styles.blockTinted}`}>
        <div className={styles.blockInner}>
          <div className={styles.blockHead}>
            <span className="eyebrow">Points per game</span>
            <h2>Top scorers</h2>
          </div>
          <div className={styles.twoCol}>
            {leagues.map((l) => (
              <div key={l.id}>
                <h3 className={styles.colTitle}>{l.label} League</h3>
                <div className={styles.scorers}>
                  {l.scorers.map((s, i) => (
                    <Link key={s.player.id} href={`/${l.id}/players/${s.player.id}`} className={`card ${styles.scorer}`}>
                      <span className={styles.scorerRank}>{i + 1}</span>
                      <PlayerAvatar url={avatars.get(s.player.robloxUserId)} username={s.player.username} size={52} />
                      <span className={styles.scorerInfo}>
                        <strong>{s.player.username}</strong>
                        <span className="muted">{s.team?.name ?? 'Free agent'}</span>
                      </span>
                      <span className={styles.scorerPpg}>
                        {fmtAvg(s.ppg)}
                        <small>PPG</small>
                      </span>
                    </Link>
                  ))}
                  {l.scorers.length === 0 && <p className="muted">No games played yet.</p>}
                </div>
              </div>
            ))}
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
            <div key={s.path} className={`card ${styles.sectionCard}`}>
              <span className={styles.sectionIcon}>
                <Icon name={s.icon} size={22} />
              </span>
              <h3>{s.title}</h3>
              <p className="muted">{s.text}</p>
              <div className={styles.sectionLinks}>
                {leagues.map((l) => (
                  <Link key={l.id} href={`/${l.id}/${s.path}`}>
                    {l.label} <Icon name="arrow" size={14} />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- closing banner ---------- */}
      <section className={styles.cta}>
        <CourtLines className={`${styles.court} ${styles.ctaCourt}`} />
        <div className={styles.ctaInner}>
          <h2>Pick your league</h2>
          <p>Follow every game, every stat and every playoff run.</p>
          <div className={styles.ctaButtons}>
            {leagues.map((l) => (
              <Link key={l.id} href={`/${l.id}`} className={styles.ctaButton}>
                {l.label} League <Icon name="arrow" size={18} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
