// The starting page: an animated intro with a way into each league.
import Image from 'next/image';
import Link from 'next/link';
import { LEAGUE, LEAGUES, type LeagueId } from '@/config/league';
import CountUp from '@/components/CountUp';
import CourtLines from '@/components/CourtLines';
import Icon, { type IconName } from '@/components/Icon';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getPlayers, getSeason, getTeams } from '@/data/repo';
import { fmtRecord } from '@/lib/format';
import { computeStandings } from '@/lib/standings';
import type { Game, Team } from '@/lib/types';
import styles from './page.module.css';

type LeagueSummary = {
  id: LeagueId;
  label: string;
  teams: Team[];
  playerCount: number;
  gamesPlayed: number;
  week: number;
  totalWeeks: number;
  leader: { team: Team; wins: number; losses: number } | undefined;
  finals: Game[];
};

async function summarize(id: LeagueId, label: string): Promise<LeagueSummary | null> {
  const season = await getSeason(id);
  if (!season) return null;
  const [teams, games, players] = await Promise.all([getTeams(id), getGames(season.id), getPlayers(id)]);
  const top = computeStandings(teams, games)[0];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const finals = games.filter((g) => g.status === 'final');
  return {
    id,
    label,
    teams,
    playerCount: players.length,
    gamesPlayed: games.filter((g) => g.status !== 'scheduled').length,
    week: season.currentWeek,
    totalWeeks: season.totalWeeks,
    leader: top && { team: teamById.get(top.teamId)!, wins: top.wins, losses: top.losses },
    // The most recent finished games, newest first.
    finals: finals.sort((a, b) => b.week - a.week).slice(0, 8),
  };
}

// Every section of the site, linked from the bottom of the starting page.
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

export default async function Landing() {
  const leagues = (await Promise.all(LEAGUES.map((l) => summarize(l.id, l.label)))).filter(
    (l): l is LeagueSummary => l !== null,
  );
  const sum = (pick: (l: LeagueSummary) => number) => leagues.reduce((n, l) => n + pick(l), 0);

  // Ticker items from both leagues, mixed together.
  const ticker = leagues.flatMap((l) => {
    const teamById = new Map(l.teams.map((t) => [t.id, t]));
    return l.finals.map((g) => ({ league: l, game: g, home: teamById.get(g.homeTeamId)!, away: teamById.get(g.awayTeamId)! }));
  });

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <nav className={styles.topbar} aria-label="Main">
          <Link href="/" className={styles.topBrand}>
            <Image src="/logo.png" alt="" width={34} height={34} className={styles.footerLogo} />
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
            {leagues.map((l, i) => (
              <Link key={l.id} href={`/${l.id}`} className={styles.leagueCard} style={{ animationDelay: `${1 + i * 0.12}s` }}>
                <div className={styles.leagueTop}>
                  <span className={styles.leagueLabel}>{l.label}</span>
                  <span className={styles.leagueMeta}>
                    Week {l.week} of {l.totalWeeks}
                    <br />
                    {l.teams.length} teams
                  </span>
                </div>
                {l.leader && (
                  <div className={styles.leader}>
                    <TeamLogo team={l.leader.team} size={36} />
                    <span>
                      <small>1st place</small>
                      {l.leader.team.name} <b>{fmtRecord(l.leader.wins, l.leader.losses)}</b>
                    </span>
                  </div>
                )}
                <span className={styles.enter}>
                  Enter {l.label} league <Icon name="arrow" size={18} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <a href="#latest" className={styles.scrollHint} aria-label="Scroll down">
          <span />
        </a>
      </section>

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

      <section className={styles.numbers}>
        {[
          { value: sum((l) => l.teams.length), label: 'Teams' },
          { value: sum((l) => l.playerCount), label: 'Players' },
          { value: sum((l) => l.gamesPlayed), label: 'Games played' },
        ].map((n) => (
          <div key={n.label} className={styles.number}>
            <strong>
              <CountUp to={n.value} />
            </strong>
            <span>{n.label}</span>
          </div>
        ))}
      </section>

      <section className={styles.explore}>
        <div className={styles.exploreHead}>
          <span className="eyebrow">Explore the league</span>
          <h2>Everything in one place</h2>
        </div>
        <div className={styles.sections}>
          {SECTIONS.map((s, i) => (
            <div key={s.path} className={`card reveal ${styles.sectionCard}`} style={{ animationDelay: `${i * 0.05}s` }}>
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

      <footer className={styles.footer}>
        <Image src="/logo.png" alt="" width={32} height={32} className={styles.footerLogo} />
        <span>{LEAGUE.fullName} · A fan-run league for Practical on Roblox</span>
      </footer>
    </div>
  );
}
