import { notFound } from 'next/navigation';
import { isLeagueId } from '@/config/league';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';

export default async function LeagueLayout({ children, params }: LayoutProps<'/[league]'>) {
  const { league } = await params;
  if (!isLeagueId(league)) notFound();

  return (
    <>
      <SiteHeader league={league} />
      <main className="container">{children}</main>
      <SiteFooter />
    </>
  );
}
