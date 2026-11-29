import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import Icon from '@/components/Icon';
import PlayerAvatar from '@/components/PlayerAvatar';
import { devLoginAllowed } from '@/lib/auth/admin';
import { discordLoginReady, getAdmin, getCurrentUser } from '@/lib/auth/current';
import { publicOrigin } from '@/lib/auth/origin';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  'not-set-up': "Discord sign-in isn't switched on yet. A league admin needs to finish setting it up.",
  cancelled: 'Sign-in was cancelled on Discord. Nothing was changed.',
  expired: 'That sign-in attempt expired or was started somewhere else. Please try again.',
  discord: "Discord didn't confirm the account. Please try again in a minute.",
  'not-admin': 'The admin dashboard is only for league admins. Admins need to have signed in with Discord within the last 7 days; sign out and sign in again to refresh.',
};

export default async function AccountPage(props: PageProps<'/account'>) {
  const query = await props.searchParams;
  const error = typeof query.error === 'string' ? ERRORS[query.error] : undefined;
  const hdrs = await headers();
  const origin = publicOrigin({
    requestUrl: 'http://localhost:3000',
    nodeEnv: process.env.NODE_ENV,
    siteUrl: process.env.SITE_URL,
    renderUrl: process.env.RENDER_EXTERNAL_URL,
    forwardedProto: hdrs.get('x-forwarded-proto'),
    forwardedHost: hdrs.get('x-forwarded-host'),
    host: hdrs.get('host'),
  });
  const user = await getCurrentUser();
  const admin = await getAdmin();
  const ready = discordLoginReady(origin);
  const showDevLogin = devLoginAllowed(process.env.NODE_ENV, process.env.DEV_LOGIN_DISCORD_ID, hdrs.get('host'));
  // Shown only while developing on your own computer.
  const devLogin = showDevLogin && (
    <form action="/auth/dev-login" method="post" className={styles.devLogin}>
      <button type="submit" className={styles.secondary}>
        Test login as admin (only works on your computer)
      </button>
    </form>
  );

  if (user) {
    return (
      <div className={styles.wrap}>
        {query.signed_in && <p className={styles.success}>Signed in with Discord.</p>}
        {error && <p className={styles.error}>{error}</p>}
        <div className={`card ${styles.panel} reveal`}>
          <PlayerAvatar url={user.avatarUrl} username={user.username} size={120} />
          <span className="eyebrow">Signed in with Discord</span>
          <h1 className={styles.name}>{user.displayName}</h1>
          <p className="muted" style={{ marginTop: 0 }}>@{user.username}</p>

          {admin ? (
            <Link href="/admin" className={styles.primary}>
              Open the admin dashboard
            </Link>
          ) : (
            <p className={styles.note}>
              You&apos;re signed in as <strong>@{user.username}</strong>. Only league admins can open the admin dashboard.
            </p>
          )}

          <form action="/auth/logout" method="post">
            <button type="submit" className={styles.secondary}>
              Sign out
            </button>
          </form>
          {!admin && devLogin}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      {error && <p className={styles.error}>{error}</p>}
      <div className={`card ${styles.panel} reveal`}>
        <span className={styles.badge}>
          <Icon name="player" size={34} />
        </span>
        <h1 className={styles.name}>Sign in with Discord</h1>
        <p className="muted">
          League staff and players can sign in with Discord. You sign in on Discord&apos;s own website —{' '}
          <strong>this site never sees your password.</strong>
        </p>
        <ol className={styles.steps}>
          <li>Click the button below. You&apos;ll go to discord.com.</li>
          <li>Approve the sign-in request.</li>
          <li>You come back here signed in. We only get your Discord user id, username and avatar.</li>
        </ol>
        {ready ? (
          <a href="/auth/discord" className={styles.primary}>
            Sign in with Discord
          </a>
        ) : (
          <p className={styles.note}>
            Discord sign-in isn&apos;t switched on yet. A league admin needs to finish setting it up.
          </p>
        )}
        {devLogin}
      </div>
    </div>
  );
}
