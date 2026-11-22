import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import type { Player, Team, Transaction } from '@/lib/types';
import TeamLogo from './TeamLogo';

type Props = { tx: Transaction; players: Map<string, Player>; teams: Map<string, Team>; league: LeagueId };

// A transaction as a readable sentence, e.g. "SwiftHooper12 traded from Boston Kings to Miami Storm".
export default function TransactionText({ tx, players, teams, league }: Props) {
  const player = players.get(tx.playerId);
  const teamLink = (id: string | null) => {
    const team = id ? teams.get(id) : undefined;
    if (!team) return 'Unknown team';
    return (
      <Link href={`/${league}/teams/${team.id}`} style={{ whiteSpace: 'nowrap' }}>
        <span style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 4 }}>
          <TeamLogo team={team} size={18} />
        </span>
        {team.name}
      </Link>
    );
  };
  const who = <Link href={`/${league}/players/${tx.playerId}`}><strong>{player?.username ?? 'Unknown player'}</strong></Link>;

  if (tx.type === 'trade') return <>{who} traded from {teamLink(tx.fromTeamId)} to {teamLink(tx.toTeamId)}</>;
  if (tx.type === 'sign') return <>{who} signed with {teamLink(tx.toTeamId)}</>;
  return <>{who} released by {teamLink(tx.fromTeamId)}</>;
}
