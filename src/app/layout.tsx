import type { Metadata, Viewport } from 'next';
import { Archivo, Graduate } from 'next/font/google';
import { LEAGUE } from '@/config/league';
import './globals.css';

// Graduate: varsity jersey lettering, used for headlines and scores.
// Archivo: everything else. Its narrow width (the "wdth" axis) is used for stat tables.
const graduate = Graduate({ variable: '--font-graduate', subsets: ['latin'], weight: '400' });
const archivo = Archivo({ variable: '--font-archivo', subsets: ['latin'], axes: ['wdth'] });

export const metadata: Metadata = {
  title: { default: LEAGUE.fullName, template: `%s | ${LEAGUE.shortName}` },
  description: `Stats, standings, rosters and schedule for the ${LEAGUE.fullName}.`,
  icons: { icon: '/logo.png' },
};

export const viewport: Viewport = {
  themeColor: '#2b003e',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${graduate.variable} ${archivo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
