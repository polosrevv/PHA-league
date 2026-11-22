// Header button: "Link Roblox", or the linked player's avatar and name.
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/current';
import { getAvatars } from '@/lib/roblox';
import styles from './AccountButton.module.css';
import PlayerAvatar from './PlayerAvatar';

export default async function AccountButton() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/account" className={styles.link}>
        Link Roblox
      </Link>
    );
  }
  const avatar = (await getAvatars([user.robloxUserId])).get(user.robloxUserId);
  return (
    <Link href="/account" className={styles.chip} title="Your linked Roblox account">
      <PlayerAvatar url={avatar} username={user.username} size={28} />
      <span className={styles.name}>{user.username}</span>
    </Link>
  );
}
