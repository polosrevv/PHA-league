// The footer on every page: league links in columns, plus the league name.
import Image from 'next/image';
import Link from 'next/link';
import { LEAGUE, LEAGUES } from '@/config/league';
import styles from './SiteFooter.module.css';

const LEAGUE_LINKS = [
  { path: '', label: 'Home' },
  { path: '/standings', label: 'Standings' },
  { path: '/schedule', label: 'Schedule & scores' },
  { path: '/players', label: 'Player stats' },
  { path: '/teams', label: 'Teams' },
  { path: '/playoffs', label: 'Playoffs' },
];

const MORE_LINKS = [
  { path: '/transactions', label: 'Transactions' },
  { path: '/totw', label: 'Team of the Week' },
  { path: '/seasons', label: 'Past seasons' },
];

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brandCol}>
          <Link href="/" className={styles.brand}>
            <Image src="/logo.png" alt="" width={44} height={44} className={styles.logo} />
            <span>
              <strong>{LEAGUE.shortName}</strong>
              <small>{LEAGUE.fullName}</small>
            </span>
          </Link>
          <p>A league for Practical on Roblox.</p>
        </div>

        {LEAGUES.map((l) => (
          <nav key={l.id} className={styles.col} aria-label={`${l.label} league`}>
            <h3>{l.label} League</h3>
            {LEAGUE_LINKS.map((link) => (
              <Link key={link.path} href={`/${l.id}${link.path}`}>
                {link.label}
              </Link>
            ))}
          </nav>
        ))}

        <nav className={styles.col} aria-label="More">
          <h3>More</h3>
          {MORE_LINKS.map((link) => (
            <span key={link.path} className={styles.pair}>
              {link.label}
              <span>
                {LEAGUES.map((l) => (
                  <Link key={l.id} href={`/${l.id}${link.path}`}>
                    {l.label}
                  </Link>
                ))}
              </span>
            </span>
          ))}
          <Link href="/">Start page</Link>
        </nav>
      </div>

      <div className={styles.bottom}>
        <span>
          © {new Date().getFullYear()} {LEAGUE.fullName}
        </span>
        <span>Not affiliated with the NBA or Roblox.</span>
      </div>
    </footer>
  );
}
