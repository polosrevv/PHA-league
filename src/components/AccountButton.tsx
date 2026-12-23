// Header button: "Sign in", or the signed-in Discord user's avatar, name, and Admin shortcut when authorized.
import Link from 'next/link';
import { getPlayerPendingSignOffers, getSeason } from '@/data/repo';
import { getAdminAccess, getCurrentUser } from '@/lib/auth/current';
import styles from './AccountButton.module.css';
import PlayerAvatar from './PlayerAvatar';

export default async function AccountButton() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/account" className={styles.link}>
        Sign in
      </Link>
    );
  }
  const [season, adminAccess] = await Promise.all([
    user.robloxUserId ? getSeason() : Promise.resolve(null),
    getAdminAccess(user),
  ]);
  const pendingCount =
    user.robloxUserId && season
      ? (await getPlayerPendingSignOffers(season.id, user.robloxUserId)).length
      : 0;

  return (
    <>
      {adminAccess.status === 'admin' && (
        <Link href="/admin" className={styles.adminLink}>
          Admin
        </Link>
      )}
      <Link
        href="/account"
        className={styles.chip}
        title={
          user.robloxUsername
            ? `Discord: @${user.username} · Roblox: ${user.robloxUsername}${pendingCount ? ` · ${pendingCount} signing offer${pendingCount === 1 ? '' : 's'}` : ''}`
            : 'Your Discord account'
        }
      >
        <PlayerAvatar url={user.avatarUrl} username={user.username} size={28} />
        <span className={styles.name}>{user.username}</span>
        {pendingCount > 0 && (
          <span
            className={styles.offerBadge}
            aria-label={`${pendingCount} pending signing ${pendingCount === 1 ? 'offer' : 'offers'}`}
          >
            {pendingCount}
          </span>
        )}
      </Link>
    </>
  );
}
