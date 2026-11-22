import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { LEAGUE } from '@/config/league';
import styles from '../legal.module.css';

export const metadata: Metadata = { title: 'Terms of use' };

// Plain-language terms of use. The league owner should review them before the Roblox app review.
export default function TermsPage() {
  return (
    <>
      <PageHeader title="Terms of use" description="Last updated November 22, 2026." />
      <article className={styles.legal}>
        <p>
          By using the {LEAGUE.fullName} website you agree to these terms. If you don&apos;t agree, please don&apos;t
          use the site.
        </p>

        <h2>What the site is</h2>
        <p>
          A fan-made site for a league played in the Roblox game Practical. It shows standings, schedules, stats and
          news. It is not made, endorsed or supported by Roblox Corporation, the NBA or any NBA team. Team names and
          logos belong to their owners.
        </p>

        <h2>Linking your Roblox account</h2>
        <ul>
          <li>Linking is optional and only used to show which player page is yours.</li>
          <li>Only link an account that belongs to you.</li>
          <li>You can unlink at any time from the account page.</li>
        </ul>

        <h2>Admins and stats</h2>
        <p>
          League admins enter game results. We try to keep stats accurate, but mistakes can happen. If you spot one,
          tell an admin in the league&apos;s Discord server.
        </p>

        <h2>Using the site fairly</h2>
        <p>
          Don&apos;t try to break, overload or get around the site&apos;s security, or pretend to be another player or
          an admin. We may block access for anyone who does.
        </p>

        <h2>No guarantees</h2>
        <p>
          The site is provided as it is, for free. It may change or go offline at any time, and we aren&apos;t
          responsible for losses from using it.
        </p>

        <p>
          See also our <Link href="/privacy">privacy policy</Link>.
        </p>
      </article>
    </>
  );
}
