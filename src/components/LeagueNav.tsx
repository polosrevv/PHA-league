'use client';
// The NA/EU switch and the page links. It's a client component because it
// needs the current URL to highlight the active page and keep it when switching leagues.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LEAGUES, type LeagueId } from '@/config/league';
import styles from './LeagueNav.module.css';

const PAGES = [
  { path: '', label: 'Home' },
  { path: '/standings', label: 'Standings' },
  { path: '/schedule', label: 'Schedule' },
  { path: '/players', label: 'Players' },
  { path: '/teams', label: 'Teams' },
  { path: '/playoffs', label: 'Playoffs' },
  { path: '/transactions', label: 'Transactions' },
  { path: '/totw', label: 'Team of the Week' },
  { path: '/seasons', label: 'Seasons' },
];

export default function LeagueNav({ league }: { league: LeagueId }) {
  const pathname = usePathname();
  // Everything after /na or /eu, e.g. "/standings".
  const subPath = pathname.slice(league.length + 1);
  // Only top-level pages carry over when switching leagues (a team page doesn't exist in the other league).
  const section = PAGES.find((p) => p.path && subPath.startsWith(p.path))?.path ?? '';

  return (
    <div className={styles.wrap}>
      <div className={styles.switch} role="group" aria-label="League">
        {LEAGUES.map((l) => (
          <Link
            key={l.id}
            href={`/${l.id}${section}`}
            className={l.id === league ? styles.switchActive : styles.switchLink}
            aria-current={l.id === league ? 'true' : undefined}
          >
            {l.label}
          </Link>
        ))}
      </div>
      <nav className={styles.nav} aria-label="Pages">
        {PAGES.map((p) => {
          const active = p.path === '' ? subPath === '' : subPath.startsWith(p.path);
          return (
            <Link
              key={p.path}
              href={`/${league}${p.path}`}
              className={active ? styles.active : undefined}
              aria-current={active ? 'page' : undefined}
            >
              {p.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
