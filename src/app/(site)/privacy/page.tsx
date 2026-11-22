import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import { LEAGUE } from '@/config/league';
import styles from '../legal.module.css';

export const metadata: Metadata = { title: 'Privacy policy' };

// Plain-language privacy policy. It describes what this site actually does; the league owner
// should review it (and the date) before submitting the Roblox app for review.
export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy policy" description="Last updated November 22, 2026." />
      <article className={styles.legal}>
        <p>
          This policy explains what the {LEAGUE.fullName} website collects and why. The site is run by the league&apos;s
          organizers, not by Roblox or the NBA.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Game stats.</strong> League admins enter stats from games played in Practical. These are shown
            publicly with each player&apos;s Roblox username and avatar.
          </li>
          <li>
            <strong>Your Roblox account, if you link it.</strong> When you choose &quot;Link Roblox&quot;, you sign in on
            roblox.com. Roblox then tells us only your Roblox user ID, username and display name. We never see or
            store your Roblox password.
          </li>
          <li>
            <strong>One sign-in cookie.</strong> After you link, your browser keeps a cookie so the site remembers you
            for 30 days. It is signed so it can&apos;t be changed, and it isn&apos;t used for advertising or tracking.
          </li>
        </ul>

        <h2>What we don&apos;t do</h2>
        <ul>
          <li>We don&apos;t sell or share your information with advertisers.</li>
          <li>We don&apos;t use tracking or advertising cookies.</li>
          <li>We don&apos;t ask for your email, real name or password.</li>
        </ul>

        <h2>Where it&apos;s stored</h2>
        <p>
          League data is stored with our database provider (Supabase) and the site is hosted by our web host. Avatar
          pictures are loaded from Roblox.
        </p>

        <h2>Unlinking and removal</h2>
        <p>
          You can unlink your Roblox account at any time from the account page, which removes the sign-in cookie from
          your browser. To ask for your stats or account information to be removed, contact a league admin in the
          {` ${LEAGUE.shortName}`} Discord server.
        </p>

        <h2>Changes</h2>
        <p>If this policy changes, the date at the top of this page will change too.</p>
      </article>
    </>
  );
}
