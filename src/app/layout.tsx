import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { LEAGUE } from '@/config/league';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: LEAGUE.shortName, template: `%s · ${LEAGUE.shortName}` },
  description: `Stats, standings, rosters and schedule for the ${LEAGUE.fullName}.`,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={geistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
