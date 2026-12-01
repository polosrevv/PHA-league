import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import { LEAGUE } from '@/config/league';
import styles from '../legal.module.css';

export const metadata: Metadata = { title: 'Privacy policy' };

// Plain-language privacy policy describing what this site actually collects.
export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy policy" description="Last updated November 30, 2026." />
      <article className={styles.legal}>
        <p>
          This policy explains what the {LEAGUE.fullName} website collects and why. The site is run by the league&apos;s
          organizers, not by Discord, Roblox or the NBA.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Game stats.</strong> League admins enter stats from games played in Practical. These are shown
            publicly with each player&apos;s Roblox username and avatar.
          </li>
          <li>
            <strong>Your Discord account (and linked Roblox account), if you sign in.</strong> When you choose &quot;Sign
            in with Discord&quot;, you sign in on discord.com. Discord then tells us only your Discord user ID, username,
            display name and avatar. If Bloxlink lookup is enabled, we also ask Bloxlink for your verified public Roblox
            user ID and username. We never see or store your Discord or Roblox password.
          </li>
          <li>
            <strong>One sign-in cookie.</strong> After you sign in, your browser keeps a cookie so the site remembers
            you for 30 days. It is signed so it can&apos;t be changed, and it isn&apos;t used for advertising or
            tracking.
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
          pictures are loaded from Roblox and Discord.
        </p>

        <h2>Signing out and removal</h2>
        <p>
          You can sign out at any time from the account page, which removes the sign-in cookie from your browser. To ask
          for your stats or information to be removed, contact a league admin in the {LEAGUE.shortName} Discord server.
        </p>

        <h2>Changes</h2>
        <p>If this policy changes, the date at the top of this page will change too.</p>
      </article>
    </>
  );
}
