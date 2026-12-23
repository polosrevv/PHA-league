import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import Icon from '@/components/Icon';
import PendingSignOffers from '@/components/PendingSignOffers';
import PlayerAvatar from '@/components/PlayerAvatar';
import {
  getOwnedTeamIds, getPlayerByRobloxId, getPlayerPendingSignOffers, getRoster, getSeason, getTeams,
} from '@/data/repo';
import { devLoginAllowed } from '@/lib/auth/admin';
import { discordLoginReady, getAdminAccess, getCurrentUser } from '@/lib/auth/current';
import { publicOrigin } from '@/lib/auth/origin';
import { bloxlinkReady } from '@/lib/bloxlink';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId } from '@/lib/roster';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  'not-set-up': "Discord sign-in isn't switched on yet. A league admin needs to finish setting it up.",
  cancelled: 'Sign-in was cancelled on Discord. Nothing was changed.',
  expired: 'That sign-in attempt expired or was started somewhere else. Please try again.',
  discord: "Discord didn't confirm the account. Please try again in a minute.",
  'not-signed-in': 'Please sign in with Discord first to open the admin dashboard.',
  'stale-admin':
    'Your Discord account is on the admin list, but admins must re-verify with Discord every 7 days. Click "Refresh Discord sign-in" below.',
  'not-admin':
    'The admin dashboard is only for league admins. Admins need to have signed in with Discord within the last 7 days; sign out and sign in again to refresh.',
};

const BLOXLINK_MESSAGES: Record<string, { kind: 'success' | 'error'; text: string }> = {
  linked: { kind: 'success', text: 'Updated your linked Roblox account from Bloxlink.' },
  'not-found': {
    kind: 'error',
    text: "Bloxlink didn't find a verified Roblox account for your Discord account yet. Run /verify in the Discord server, then try again.",
  },
  'not-set-up': { kind: 'error', text: "Bloxlink automatic lookup isn't configured yet." },
};

export default async function AccountPage(props: PageProps<'/account'>) {
  const query = await props.searchParams;
  const error = typeof query.error === 'string' ? ERRORS[query.error] : undefined;
  const bloxlinkNotice = typeof query.bloxlink === 'string' ? BLOXLINK_MESSAGES[query.bloxlink] : undefined;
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
  const adminAccess = await getAdminAccess(user);
  const admin = adminAccess.status === 'admin' ? user : null;
  const errorMessage =
    query.error === 'not-admin' && user
      ? `Account @${user.username} (Discord ID ${user.discordUserId}) is not listed in ADMIN_DISCORD_IDS or added under Admin → Owners & admins.`
      : error;
  const ready = discordLoginReady(origin);
  const bloxlinkEnabled = bloxlinkReady();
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
    const robloxUserId = user.robloxUserId;
    const [player, season, teams, avatars, ownedTeamIds] = await Promise.all([
      robloxUserId ? getPlayerByRobloxId(robloxUserId) : Promise.resolve(null),
      getSeason(),
      getTeams(),
      robloxUserId ? getAvatars([robloxUserId]) : Promise.resolve(new Map<number, string>()),
      getOwnedTeamIds(user.discordUserId),
    ]);
    const [roster, pendingOffers] = await Promise.all([
      player && season ? getRoster(season.id) : Promise.resolve([]),
      robloxUserId && season ? getPlayerPendingSignOffers(season.id, robloxUserId) : Promise.resolve([]),
    ]);
    const teamById = new Map(teams.map((t) => [t.id, t]));
    const teamId = player ? currentTeamId(roster, player.id) : null;
    const team = teamId ? teamById.get(teamId) : undefined;
    const robloxName = user.robloxUsername ?? player?.username ?? (robloxUserId ? `Roblox #${robloxUserId}` : undefined);

    return (
      <div className={styles.wrap}>
        {query.signed_in && <p className={styles.success}>Signed in with Discord.</p>}
        {bloxlinkNotice && <p className={styles[bloxlinkNotice.kind]}>{bloxlinkNotice.text}</p>}
        {errorMessage && <p className={styles.error}>{errorMessage}</p>}
        <div className={`card ${styles.panel} reveal`}>
          <PlayerAvatar url={user.avatarUrl} username={user.username} size={120} />
          <span className="eyebrow">Signed in with Discord</span>
          <h1 className={styles.name}>{user.displayName}</h1>
          <p className="muted" style={{ marginTop: 0 }}>
            @{user.username} · Discord ID: <code>{user.discordUserId}</code>
          </p>

          {robloxUserId && robloxName ? (
            <div className={styles.robloxCard}>
              <PlayerAvatar url={avatars.get(robloxUserId)} username={robloxName} size={48} />
              <div className={styles.robloxInfo}>
                <span className={styles.robloxLabel}>Roblox via Bloxlink</span>
                <strong>{robloxName}</strong>
                <div className={styles.robloxLinks}>
                  <a
                    href={`https://www.roblox.com/users/${robloxUserId}/profile`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Roblox profile ↗
                  </a>
                  <Link href="/cards/edit">Customize card</Link>
                  {player && (
                    <Link href={`/players/${player.id}`}>
                      Player page{team ? ` (${team.shortName})` : ''}
                    </Link>
                  )}
                </div>
              </div>
              {bloxlinkEnabled && (
                <form action="/auth/bloxlink" method="post">
                  <button type="submit" className={styles.refreshButton}>
                    Refresh
                  </button>
                </form>
              )}
            </div>
          ) : bloxlinkEnabled ? (
            <div className={styles.note} style={{ width: '100%', marginTop: 12 }}>
              <p style={{ margin: '0 0 10px' }}>
                No Roblox account pulled from Bloxlink yet. Make sure you&apos;ve run <code>/verify</code> with
                Bloxlink in the league Discord server, then check again.
              </p>
              <form action="/auth/bloxlink" method="post">
                <button type="submit" className={styles.refreshButton}>
                  Check Bloxlink again
                </button>
              </form>
            </div>
          ) : null}

          <PendingSignOffers offers={pendingOffers} teamById={teamById} />

          {adminAccess.status === 'stale-session' && (
            <div className={styles.note} style={{ width: '100%', marginTop: 14 }}>
              <p style={{ margin: '0 0 10px' }}>
                <strong>Admin access ready — refresh your Discord login.</strong> Your Discord ID (
                <code>{user.discordUserId}</code>) is an admin, but your current sign-in is over 7 days old.
              </p>
              {ready && (
                <a href="/auth/discord" className={styles.primary}>
                  Refresh Discord sign-in
                </a>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 18 }}>
            {ownedTeamIds.length > 0 && (
              <Link href="/franchise" className={styles.primary}>
                Open franchise office
              </Link>
            )}
            {robloxUserId && (
              <Link href="/cards/edit" className={styles.primary}>
                Customize player card
              </Link>
            )}
            {admin && (
              <Link href="/admin" className={styles.primary}>
                Open the admin dashboard
              </Link>
            )}
          </div>

          {!admin && adminAccess.status !== 'stale-session' && ownedTeamIds.length === 0 && (
            <p className={styles.note} style={{ marginTop: 14 }}>
              You&apos;re signed in as <strong>@{user.username}</strong> (Discord ID:{' '}
              <code>{user.discordUserId}</code>)
              {robloxUserId && robloxName ? ` · Roblox: ${robloxName}` : ''}. League admins can open <code>/admin</code>{' '}
              and franchise owners can manage their teams at <code>/franchise</code>.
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
          <li>
            You come back here signed in
            {bloxlinkEnabled
              ? ', and we automatically pull your Bloxlink-verified Roblox account.'
              : '. We only get your Discord user id, username and avatar.'}
          </li>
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
