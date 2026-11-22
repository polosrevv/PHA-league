import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import { LEAGUE } from '@/config/league';
import './globals.css';

// Inter for body text, Barlow Condensed for headings and scores (a sporty, scoreboard feel).
const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const barlow = Barlow_Condensed({ variable: '--font-barlow', subsets: ['latin'], weight: ['600', '700', '800'] });

export const metadata: Metadata = {
  title: { default: `${LEAGUE.shortName} · ${LEAGUE.fullName}`, template: `%s · ${LEAGUE.shortName}` },
  description: `Stats, standings, rosters and schedule for the ${LEAGUE.fullName}.`,
  icons: { icon: '/logo.png' },
};

export const viewport: Viewport = {
  themeColor: '#2b003e',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${inter.variable} ${barlow.variable}`}>
      <body>{children}</body>
    </html>
  );
}
