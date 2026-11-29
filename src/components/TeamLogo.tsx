import type { Team } from '@/lib/types';

type Props = { team: Team; size?: number };

// The team's logo, or a round badge with its abbreviation if there's no logo.
export default function TeamLogo({ team, size = 28 }: Props) {
  if (team.logoUrl) {
    return (
      // A plain <img> because the logos are SVGs from the NBA's server.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={team.logoUrl}
        alt={`${team.name} logo`}
        width={size}
        height={size}
        loading="lazy"
        className="team-logo"
        style={{ width: size, height: size, objectFit: 'contain', flex: 'none' }}
      />
    );
  }
  return (
    <span
      aria-label={`${team.name} logo`}
      style={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        background: team.color,
        color: team.secondaryColor,
        display: 'inline-grid',
        placeItems: 'center',
        fontSize: size * 0.34,
        fontWeight: 800,
      }}
    >
      {team.abbrev}
    </span>
  );
}
