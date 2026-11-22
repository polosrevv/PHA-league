import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEAGUE, isLeagueId } from '@/config/league';
import SiteHeader from '@/components/SiteHeader';
import styles from './layout.module.css';

export default async function LeagueLayout({ children, params }: LayoutProps<'/[league]'>) {
  const { league } = await params;
  if (!isLeagueId(league)) notFound();

  return (
    <>
      <SiteHeader league={league} />
      <main className="container">{children}</main>
      <footer className={styles.footer}>
        <Link href="/" className={styles.footerBrand}>
          <Image src="/logo.png" alt="" width={28} height={28} className={styles.logo} />
          {LEAGUE.fullName}
        </Link>
        <span>A fan-run league for Practical on Roblox</span>
      </footer>
    </>
  );
}
