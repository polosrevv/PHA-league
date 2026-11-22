// One place for everything that names or shapes the league.
// Change the name here and it changes across the whole site.

export type LeagueId = 'na' | 'eu';

export const LEAGUE = {
  shortName: 'PHA',
  fullName: 'Practical Hoops Association',
};

export const LEAGUES: { id: LeagueId; label: string }[] = [
  { id: 'na', label: 'NA' },
  { id: 'eu', label: 'EU' },
];

// How many teams from each league make the playoffs.
export const PLAYOFF_TEAMS = 8;

export function isLeagueId(value: string): value is LeagueId {
  return LEAGUES.some((league) => league.id === value);
}
