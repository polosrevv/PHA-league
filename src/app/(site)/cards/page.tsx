import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import PendingSignOffers from '@/components/PendingSignOffers';
import {
  getFranchiseSettings, getOwnedTeamIds, getPlayerCards, getPlayers, getRoster, getSeason,
  getSignOffers, getTeams,
} from '@/data/repo';
import { getCurrentUser } from '@/lib/auth/current';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId } from '@/lib/roster';
import CardsBrowser, { type CardEntry } from './CardsBrowser';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Player Cards & Free Agents' };

export default async function CardsPage() {
  const [season, players, cards, teams, settings, user] = await Promise.all([
    getSeason(), getPlayers(), getPlayerCards(), getTeams(), getFranchiseSettings(), getCurrentUser(),
  ]);
  const [roster, signOffers] = season
    ? await Promise.all([getRoster(season.id), getSignOffers(season.id)])
    : [[], []];
  const ownedTeamIds = user ? await getOwnedTeamIds(user.discordUserId) : [];

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const cardByRoblox = new Map(cards.map((c) => [c.robloxUserId, c]));
  const captainByTeam = new Map(settings.map((s) => [s.teamId, s.captainPlayerId]));
  const avatars = await getAvatars(players.map((p) => p.robloxUserId));

  const entries: CardEntry[] = players
    .map((p) => {
      const teamId = currentTeamId(roster, p.id);
      const team = teamId ? teamById.get(teamId) : undefined;
      const card = cardByRoblox.get(p.robloxUserId) ?? null;
      return {
        playerId: p.id,
        robloxUserId: p.robloxUserId,
        username: p.username,
        avatarUrl: avatars.get(p.robloxUserId),
        team,
        card,
        isCaptain: Boolean(team && captainByTeam.get(team.id) === p.id),
      };
    })
    .sort((a, b) => {
      // Custom cards and active free agents first, then alphabetical.
      const score = (e: CardEntry) => (e.card?.lookingForTeam && !e.team ? 3 : e.card ? 2 : !e.team ? 1 : 0);
      return score(b) - score(a) || a.username.localeCompare(b.username);
    });

  const ownedTeam = ownedTeamIds[0] ? teamById.get(ownedTeamIds[0]) ?? null : null;
  const pendingOfferPlayerIds = ownedTeam
    ? signOffers.filter((o) => o.teamId === ownedTeam.id && o.status === 'pending').map((o) => o.playerId)
    : [];
  const incomingOffers = user?.robloxUserId
    ? signOffers.filter((o) => o.robloxUserId === user.robloxUserId && o.status === 'pending')
    : [];

  return (
    <>
      <PageHeader
        title="Player cards & free agents"
        description="Custom player cards and free-agent profiles. Separate from official box-score league stats."
        actions={
          <Link href={user ? '/cards/edit' : '/account'} className={styles.cta}>
            {user ? 'Customize my card' : 'Sign in to customize card'}
          </Link>
        }
      />
      <PendingSignOffers offers={incomingOffers} teamById={teamById} />
      <CardsBrowser entries={entries} ownedTeam={ownedTeam} pendingOfferPlayerIds={pendingOfferPlayerIds} />
    </>
  );
}
