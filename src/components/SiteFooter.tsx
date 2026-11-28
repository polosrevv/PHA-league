// The footer on every page: link columns plus the league name.
import Image from 'next/image';
import Link from 'next/link';
import { LEAGUE } from '@/config/league';
import styles from './SiteFooter.module.css';

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'League',
    links: [
      { href: '/', label: 'Home' },
      { href: '/standings', label: 'Standings' },
      { href: '/schedule', label: 'Schedule & scores' },
      { href: '/playoffs', label: 'Playoffs' },
    ],
  },
  {
    title: 'Stats',
    links: [
      { href: '/players', label: 'Player stats' },
      { href: '/compare', label: 'Compare players' },
      { href: '/teams', label: 'Teams' },
      { href: '/totw', label: 'Team of the Week' },
      { href: '/seasons', label: 'Past seasons' },
    ],
  },
  {
    title: 'More',
    links: [
      { href: '/news', label: 'News' },
      { href: '/draft', label: 'Draft' },
      { href: '/transactions', label: 'Transactions' },
      { href: '/account', label: 'Link your Roblox account' },
    ],
  },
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

        {COLUMNS.map((col) => (
          <nav key={col.title} className={styles.col} aria-label={col.title}>
            <h3>{col.title}</h3>
            {col.links.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
          </nav>
        ))}
      </div>

      <div className={styles.bottom}>
        <span>
          © {new Date().getFullYear()} {LEAGUE.fullName}
        </span>
        <span>
          Not affiliated with the NBA or Roblox. <Link href="/privacy">Privacy</Link> <Link href="/terms">Terms</Link>
        </span>
      </div>
    </footer>
  );
}
