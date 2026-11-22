'use client';
// The league header: logo, NA/EU switch and page links.
// It's a client component because it reacts to the current URL and to scrolling.
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LEAGUE, LEAGUES, type LeagueId } from '@/config/league';
import Icon, { type IconName } from './Icon';
import styles from './SiteHeader.module.css';

const PAGES: { path: string; label: string; icon: IconName }[] = [
  { path: '', label: 'Home', icon: 'home' },
  { path: '/standings', label: 'Standings', icon: 'standings' },
  { path: '/schedule', label: 'Schedule', icon: 'calendar' },
  { path: '/players', label: 'Players', icon: 'player' },
  { path: '/teams', label: 'Teams', icon: 'teams' },
  { path: '/playoffs', label: 'Playoffs', icon: 'bracket' },
  { path: '/transactions', label: 'Transactions', icon: 'swap' },
  { path: '/totw', label: 'Team of the Week', icon: 'trophy' },
  { path: '/seasons', label: 'Seasons', icon: 'history' },
];

export default function SiteHeader({ league }: { league: LeagueId }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Close the phone menu whenever the page changes.
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  // Everything after /na or /eu, e.g. "/standings".
  const subPath = pathname.slice(league.length + 1);
  // Only top-level pages carry over when switching leagues (a team page doesn't exist in the other league).
  const section = PAGES.find((p) => p.path && subPath.startsWith(p.path))?.path ?? '';
  const leagueIndex = LEAGUES.findIndex((l) => l.id === league);

  // Shrink the header once the page is scrolled a little.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // On phones the links scroll sideways; keep the current page's link in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [pathname]);

  // While the menu is open: Escape closes it, and the page behind doesn't scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <header className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}>
      <div className={styles.bar}>
        <div className={styles.top}>
          <Link href="/" className={styles.brand} aria-label={`${LEAGUE.fullName} home`}>
            {/* Shown as a circle so the logo's square background corners disappear. */}
            <Image src="/logo.png" alt="" width={44} height={44} priority className={styles.logo} />
            <span className={styles.brandText}>
              <strong>{LEAGUE.shortName}</strong>
              <small>{LEAGUE.fullName}</small>
            </span>
          </Link>

          <div
            className={styles.switch}
            role="group"
            aria-label="League"
            style={{ '--index': leagueIndex, '--count': LEAGUES.length } as React.CSSProperties}
          >
            <span className={styles.thumb} aria-hidden />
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

          <button
            type="button"
            className={styles.menuButton}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="league-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Pages">
          {PAGES.map((p) => {
            const active = p.path === '' ? subPath === '' : subPath.startsWith(p.path);
            return (
              <Link
                key={p.path}
                ref={active ? activeRef : undefined}
                href={`/${league}${p.path}`}
                className={active ? styles.active : undefined}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={p.icon} size={17} />
                <span>{p.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Phone menu: every page as a big, easy-to-tap tile. */}
      <div id="league-menu" className={`${styles.menu} ${menuOpen ? styles.menuOpen : ''}`} hidden={!menuOpen}>
        <div className={styles.menuGrid}>
          {PAGES.map((p, i) => {
            const active = p.path === '' ? subPath === '' : subPath.startsWith(p.path);
            return (
              <Link
                key={p.path}
                href={`/${league}${p.path}`}
                className={`${styles.menuItem} ${active ? styles.menuItemActive : ''}`}
                style={{ animationDelay: `${i * 0.03}s` }}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={p.icon} size={22} />
                {p.label}
              </Link>
            );
          })}
        </div>
        <Link href="/" className={styles.menuHome}>
          Back to the {LEAGUE.shortName} start page
        </Link>
      </div>
    </header>
  );
}
