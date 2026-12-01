// Header button: "Sign in", or the signed-in Discord user's avatar and name.
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/current';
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
  return (
    <Link
      href="/account"
      className={styles.chip}
      title={user.robloxUsername ? `Discord: @${user.username} · Roblox: ${user.robloxUsername}` : 'Your Discord account'}
    >
      <PlayerAvatar url={user.avatarUrl} username={user.username} size={28} />
      <span className={styles.name}>{user.username}</span>
    </Link>
  );
}
