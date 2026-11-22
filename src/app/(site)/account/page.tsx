import type { Metadata } from 'next';
import Link from 'next/link';
import Icon from '@/components/Icon';
import PlayerAvatar from '@/components/PlayerAvatar';
import { getPlayerByRobloxId } from '@/data/repo';
import { getCurrentUser, robloxLinkingReady } from '@/lib/auth/current';
import { getAvatars } from '@/lib/roblox';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Your Roblox account' };

const ERRORS: Record<string, string> = {
  'not-set-up': "Roblox linking isn't switched on yet. A league admin needs to finish setting it up.",
  cancelled: 'Linking was cancelled on Roblox. Nothing was changed.',
  expired: 'That link attempt expired or was started somewhere else. Please try again.',
  roblox: "Roblox didn't confirm the account. Please try again in a minute.",
};

export default async function AccountPage(props: PageProps<'/account'>) {
  const query = await props.searchParams;
  const error = typeof query.error === 'string' ? ERRORS[query.error] : undefined;
  const user = await getCurrentUser();
  const ready = robloxLinkingReady();

  if (user) {
    const [player, avatars] = await Promise.all([
      getPlayerByRobloxId(user.robloxUserId),
      getAvatars([user.robloxUserId], 'avatar'),
    ]);
    return (
      <div className={styles.wrap}>
        {query.linked && <p className={styles.success}>Your Roblox account is linked.</p>}
        <div className={`card ${styles.panel} reveal`}>
          <PlayerAvatar url={avatars.get(user.robloxUserId)} username={user.username} size={120} round={false} />
          <span className="eyebrow">Linked Roblox account</span>
          <h1 className={styles.name}>{user.displayName}</h1>
          <p className="muted" style={{ marginTop: 0 }}>@{user.username}</p>

          {player ? (
            <Link href={`/players/${player.id}`} className={styles.primary}>
              <Icon name="star" size={18} /> Go to your verified player page
            </Link>
          ) : (
            <p className={styles.note}>
              You&apos;re not on a roster yet. Once you play in a league game, your player page shows up here and is
              marked as verified.
            </p>
          )}

          <form action="/auth/logout" method="post">
            <button type="submit" className={styles.secondary}>
              Unlink Roblox from this browser
            </button>
          </form>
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
        <span className="eyebrow">For players</span>
        <h1 className={styles.name}>Link your Roblox account</h1>
        <p className="muted">
          Linking proves which player page is yours, so it gets a verified badge. You sign in on Roblox&apos;s own
          website. <strong>This site never sees your password.</strong>
        </p>
        <ol className={styles.steps}>
          <li>Click the button below. You&apos;ll go to roblox.com.</li>
          <li>Sign in there if you aren&apos;t already, and approve.</li>
          <li>You come back here, linked. We only get your user id, username and display name.</li>
        </ol>
        {ready ? (
          <a href="/auth/roblox" className={styles.primary}>
            Link with Roblox <Icon name="arrow" size={18} />
          </a>
        ) : (
          <p className={styles.note}>
            Linking isn&apos;t switched on yet. A league admin needs to register the site with Roblox and add its keys
            (see <code>.env.example</code>).
          </p>
        )}
      </div>
    </div>
  );
}
