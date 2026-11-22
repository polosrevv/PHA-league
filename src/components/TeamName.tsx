import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import type { Team } from '@/lib/types';
import TeamLogo from './TeamLogo';

type Props = { team: Team; league: LeagueId; size?: number; link?: boolean };

// Logo + team name. Phones see the short name ("Lakers"), bigger screens the full one.
export default function TeamName({ team, league, size = 26, link = true }: Props) {
  const label = (
    <>
      <span className="name-full">{team.name}</span>
      <span className="name-short">{team.shortName}</span>
    </>
  );
  return (
    <span className="cell-team">
      <TeamLogo team={team} size={size} />
      {link ? <Link href={`/${league}/teams/${team.id}`}>{label}</Link> : label}
    </span>
  );
}
