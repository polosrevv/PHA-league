'use client';
// The site header: logo, page links, and the Roblox account button.
// It's a client component because it reacts to the current URL and to scrolling.
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LEAGUE } from '@/config/league';
import Icon, { type IconName } from './Icon';
import styles from './SiteHeader.module.css';

const PAGES: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Home', icon: 'home' },
  { path: '/standings', label: 'Standings', icon: 'standings' },
  { path: '/schedule', label: 'Schedule', icon: 'calendar' },
  { path: '/players', label: 'Players', icon: 'player' },
  { path: '/cards', label: 'Player cards', icon: 'star' },
  { path: '/compare', label: 'Compare', icon: 'standings' },
  { path: '/teams', label: 'Teams', icon: 'teams' },
  { path: '/franchise', label: 'Franchise', icon: 'swap' },
  { path: '/playoffs', label: 'Playoffs', icon: 'bracket' },
  { path: '/draft', label: 'Draft', icon: 'star' },
  { path: '/news', label: 'News', icon: 'calendar' },
  { path: '/transactions', label: 'Transactions', icon: 'swap' },
  { path: '/totw', label: 'Team of the Week', icon: 'trophy' },
  { path: '/seasons', label: 'Seasons', icon: 'history' },
];

// `account` is the Roblox link button (or the linked player's chip), built on the server.
export default function SiteHeader({ account }: { account?: React.ReactNode }) {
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

  const isActive = (path: string) => (path === '/' ? pathname === '/' : pathname.startsWith(path));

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

          <div className={styles.actions}>
            {account}
            <button
              type="button"
              className={styles.menuButton}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>

        <nav className={styles.nav} aria-label="Pages">
          {PAGES.map((p) => {
            const active = isActive(p.path);
            return (
              <Link
                key={p.path}
                ref={active ? activeRef : undefined}
                href={p.path}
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
      <div id="site-menu" className={`${styles.menu} ${menuOpen ? styles.menuOpen : ''}`} hidden={!menuOpen}>
        <div className={styles.menuGrid}>
          {PAGES.map((p, i) => {
            const active = isActive(p.path);
            return (
              <Link
                key={p.path}
                href={p.path}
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
      </div>
    </header>
  );
}
