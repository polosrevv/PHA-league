import type { Metadata, Viewport } from 'next';
import { Archivo, Barlow_Condensed } from 'next/font/google';
import { LEAGUE } from '@/config/league';
import './globals.css';

// Barlow Condensed, heavy italic: headlines and scores. Slanted and heavy like the "PHA" in the logo.
// Archivo: everything else. Its narrow width (the "wdth" axis) is used for stat tables.
const barlow = Barlow_Condensed({
  variable: '--font-barlow',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  style: ['normal', 'italic'],
});
const archivo = Archivo({ variable: '--font-archivo', subsets: ['latin'], axes: ['wdth'] });

export const metadata: Metadata = {
  title: { default: LEAGUE.fullName, template: `%s | ${LEAGUE.shortName}` },
  description: `Stats, standings, rosters and schedule for the ${LEAGUE.fullName}.`,
  icons: { icon: '/logo.png' },
  // Tell dark-mode extensions/browsers this site already has a native dark theme so they don't invert logos.
  other: { 'darkreader-lock': 'true' },
};

export const viewport: Viewport = {
  themeColor: '#2b003e',
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${barlow.variable} ${archivo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
