import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { getPlayerByRobloxId, getPlayerCard, getRoster, getSeason, getTeams } from '@/data/repo';
import { getCurrentUser } from '@/lib/auth/current';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId } from '@/lib/roster';
import CardEditorForm from './CardEditorForm';
import styles from '../page.module.css';

export const metadata: Metadata = { title: 'Customize Player Card' };

export default async function EditCardPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <PageHeader title="Customize player card" description="Sign in with Discord first to edit your player card." />
        <div className="card">
          <p style={{ marginTop: 0 }}>You need to sign in with Discord before creating or updating your card.</p>
          <Link href="/account" className={styles.cta}>
            Sign in with Discord
          </Link>
        </div>
      </>
    );
  }

  if (!user.robloxUserId) {
    return (
      <>
        <PageHeader
          title="Customize player card"
          description="Verify your Roblox account through Bloxlink so we know which player card belongs to you."
        />
        <div className="card">
          <p style={{ marginTop: 0 }}>
            We signed you in as <strong>@{user.username}</strong>, but Bloxlink did not return a linked Roblox account
            for your Discord yet. Run <code>/verify</code> with Bloxlink in the league Discord server, then refresh on
            your account page.
          </p>
          <Link href="/account" className={styles.cta}>
            Go to your account
          </Link>
        </div>
      </>
    );
  }

  const [existingCard, player, season, teams, avatars] = await Promise.all([
    getPlayerCard(user.robloxUserId),
    getPlayerByRobloxId(user.robloxUserId),
    getSeason(),
    getTeams(),
    getAvatars([user.robloxUserId]),
  ]);
  const roster = player && season ? await getRoster(season.id) : [];
  const teamId = player ? currentTeamId(roster, player.id) : null;
  const team = teamId ? teams.find((t) => t.id === teamId) : undefined;
  const username = user.robloxUsername ?? player?.username ?? `Roblox_${user.robloxUserId}`;

  return (
    <>
      <PageHeader
        title="Customize your player card"
        description="Set your position, jersey number, archetype, and scouting bio. This does not change official league stats."
      />
      <CardEditorForm
        playerId={player?.id}
        robloxUserId={user.robloxUserId}
        username={username}
        avatarUrl={avatars.get(user.robloxUserId)}
        team={team}
        initial={existingCard}
      />
    </>
  );
}
