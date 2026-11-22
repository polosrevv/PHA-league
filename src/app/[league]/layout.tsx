import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEAGUE, isLeagueId } from '@/config/league';
import LeagueNav from '@/components/LeagueNav';
import styles from './layout.module.css';

export default async function LeagueLayout({ children, params }: LayoutProps<'/[league]'>) {
  const { league } = await params;
  if (!isLeagueId(league)) notFound();

  return (
    <>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link href={`/${league}`} className={styles.brand}>
            <Image src="/logo.png" alt={`${LEAGUE.fullName} logo`} width={40} height={40} priority />
            <span>
              <strong>{LEAGUE.shortName}</strong>
              <small>{LEAGUE.fullName}</small>
            </span>
          </Link>
          <LeagueNav league={league} />
        </div>
      </header>
      <main className="container">{children}</main>
      <footer className={styles.footer}>
        {LEAGUE.fullName} · Fan-run league for Practical on Roblox
      </footer>
    </>
  );
}
