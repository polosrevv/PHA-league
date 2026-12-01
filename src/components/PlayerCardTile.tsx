import Link from 'next/link';
import type { CardTheme, PlayerCard, Team } from '@/lib/types';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import styles from './PlayerCardTile.module.css';

const THEME_PALETTE: Record<Exclude<CardTheme, 'team'>, { bg: string; trim: string }> = {
  purple: { bg: '#2b003e', trim: '#fdb927' },
  gold: { bg: '#8a5a00', trim: '#fdb927' },
  crimson: { bg: '#8e1026', trim: '#ffd166' },
  emerald: { bg: '#0c5c33', trim: '#8ce99a' },
  cobalt: { bg: '#103b7a', trim: '#74c0fc' },
  obsidian: { bg: '#191923', trim: '#e0c3ff' },
};

export const THEME_LABELS: Record<CardTheme, string> = {
  team: 'Match team (or league colors)',
  purple: 'Arena Purple',
  gold: 'Championship Gold',
  crimson: 'Crimson Red',
  emerald: 'Court Emerald',
  cobalt: 'Electric Blue',
  obsidian: 'Midnight Dark',
};

type Props = {
  playerId?: string;
  robloxUserId: number;
  username: string;
  avatarUrl?: string;
  team?: Team;
  card?: Pick<
    PlayerCard,
    'position' | 'secondaryPosition' | 'jerseyNumber' | 'archetype' | 'height' | 'bio' | 'theme' | 'lookingForTeam'
  > | null;
  isCaptain?: boolean;
  action?: React.ReactNode;
};

export function cardColors(theme: CardTheme, team?: Team): { bg: string; trim: string } {
  if (theme === 'team') {
    return team ? { bg: team.color, trim: team.secondaryColor } : THEME_PALETTE.purple;
  }
  return THEME_PALETTE[theme];
}

export default function PlayerCardTile({
  playerId,
  robloxUserId,
  username,
  avatarUrl,
  team,
  card,
  isCaptain,
  action,
}: Props) {
  const palette = cardColors(card?.theme ?? 'team', team);
  const posText = card
    ? card.secondaryPosition
      ? `${card.position} / ${card.secondaryPosition}`
      : card.position
    : 'FA';
  const metaParts = [card?.height, card?.archetype].filter(Boolean);

  return (
    <article
      className={styles.card}
      style={{ '--card-bg': palette.bg, '--card-trim': palette.trim } as React.CSSProperties}
    >
      <div className={styles.banner}>
        <span className={styles.posGroup}>
          <span>{posText}</span>
          {card && card.jerseyNumber !== null && <span className={styles.jersey}>#{card.jerseyNumber}</span>}
        </span>
        {team ? (
          <Link href={`/teams/${team.id}`} className={styles.teamPill}>
            <TeamLogo team={team} size={18} />
            <span>
              {team.shortName}
              {isCaptain ? ' (C)' : ''}
            </span>
          </Link>
        ) : card?.lookingForTeam ? (
          <span className={styles.lfgPill}>Looking for team</span>
        ) : (
          <span className={styles.faPill}>Free agent</span>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.identity}>
          <PlayerAvatar url={avatarUrl} username={username} size={52} round={false} />
          <div className={styles.identityText}>
            <h3 className={styles.name}>
              {playerId ? <Link href={`/players/${playerId}`}>{username}</Link> : username}
            </h3>
            <div className={styles.meta}>
              {metaParts.length > 0 ? metaParts.join(' · ') : card ? 'Custom player card' : 'No custom card yet'}
            </div>
          </div>
        </div>
        {card?.bio ? (
          <p className={styles.bio}>{card.bio}</p>
        ) : (
          <p className={styles.bioMuted}>No scouting note added yet.</p>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.links}>
          {playerId && <Link href={`/players/${playerId}`}>League stats</Link>}
          <a href={`https://www.roblox.com/users/${robloxUserId}/profile`} target="_blank" rel="noreferrer">
            Roblox ↗
          </a>
        </div>
        {action}
      </div>
    </article>
  );
}
