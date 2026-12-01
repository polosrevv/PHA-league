// The 30 NBA franchises PHA teams can draw names, colors, and official logos from.
// Copies of the NBA's logo files live in public/logos/nba/
// (downloaded from cdn.nba.com/logos/nba/<nbaId>/primary/L/logo.svg) so pages don't depend on the NBA's server.
import type { Team } from '@/lib/types';

export type NbaTeam = {
  abbrev: string;
  city: string;
  name: string; // the nickname, e.g. "Lakers"
  color: string; // primary
  secondaryColor: string;
  nbaId: number; // the NBA's id for the team (where the logo file came from)
};

export const NBA_TEAMS: NbaTeam[] = [
  { abbrev: 'ATL', city: 'Atlanta', name: 'Hawks', color: '#e03a3e', secondaryColor: '#c1d32f', nbaId: 1610612737 },
  { abbrev: 'BOS', city: 'Boston', name: 'Celtics', color: '#007a33', secondaryColor: '#ba9653', nbaId: 1610612738 },
  { abbrev: 'BKN', city: 'Brooklyn', name: 'Nets', color: '#000000', secondaryColor: '#ffffff', nbaId: 1610612751 },
  { abbrev: 'CHA', city: 'Charlotte', name: 'Hornets', color: '#1d1160', secondaryColor: '#00788c', nbaId: 1610612766 },
  { abbrev: 'CHI', city: 'Chicago', name: 'Bulls', color: '#ce1141', secondaryColor: '#000000', nbaId: 1610612741 },
  { abbrev: 'CLE', city: 'Cleveland', name: 'Cavaliers', color: '#860038', secondaryColor: '#fdbb30', nbaId: 1610612739 },
  { abbrev: 'DAL', city: 'Dallas', name: 'Mavericks', color: '#00538c', secondaryColor: '#b8c4ca', nbaId: 1610612742 },
  { abbrev: 'DEN', city: 'Denver', name: 'Nuggets', color: '#0e2240', secondaryColor: '#fec524', nbaId: 1610612743 },
  { abbrev: 'DET', city: 'Detroit', name: 'Pistons', color: '#c8102e', secondaryColor: '#1d42ba', nbaId: 1610612765 },
  { abbrev: 'GSW', city: 'Golden State', name: 'Warriors', color: '#1d428a', secondaryColor: '#ffc72c', nbaId: 1610612744 },
  { abbrev: 'HOU', city: 'Houston', name: 'Rockets', color: '#ce1141', secondaryColor: '#000000', nbaId: 1610612745 },
  { abbrev: 'IND', city: 'Indiana', name: 'Pacers', color: '#002d62', secondaryColor: '#fdbb30', nbaId: 1610612754 },
  { abbrev: 'LAC', city: 'LA', name: 'Clippers', color: '#c8102e', secondaryColor: '#1d428a', nbaId: 1610612746 },
  { abbrev: 'LAL', city: 'Los Angeles', name: 'Lakers', color: '#552583', secondaryColor: '#fdb927', nbaId: 1610612747 },
  { abbrev: 'MEM', city: 'Memphis', name: 'Grizzlies', color: '#5d76a9', secondaryColor: '#12173f', nbaId: 1610612763 },
  { abbrev: 'MIA', city: 'Miami', name: 'Heat', color: '#98002e', secondaryColor: '#f9a01b', nbaId: 1610612748 },
  { abbrev: 'MIL', city: 'Milwaukee', name: 'Bucks', color: '#00471b', secondaryColor: '#eee1c6', nbaId: 1610612749 },
  { abbrev: 'MIN', city: 'Minnesota', name: 'Timberwolves', color: '#0c2340', secondaryColor: '#236192', nbaId: 1610612750 },
  { abbrev: 'NOP', city: 'New Orleans', name: 'Pelicans', color: '#0c2340', secondaryColor: '#c8102e', nbaId: 1610612740 },
  { abbrev: 'NYK', city: 'New York', name: 'Knicks', color: '#006bb6', secondaryColor: '#f58426', nbaId: 1610612752 },
  { abbrev: 'OKC', city: 'Oklahoma City', name: 'Thunder', color: '#007ac1', secondaryColor: '#ef3b24', nbaId: 1610612760 },
  { abbrev: 'ORL', city: 'Orlando', name: 'Magic', color: '#0077c0', secondaryColor: '#c4ced4', nbaId: 1610612753 },
  { abbrev: 'PHI', city: 'Philadelphia', name: '76ers', color: '#006bb6', secondaryColor: '#ed174c', nbaId: 1610612755 },
  { abbrev: 'PHX', city: 'Phoenix', name: 'Suns', color: '#1d1160', secondaryColor: '#e56020', nbaId: 1610612756 },
  { abbrev: 'POR', city: 'Portland', name: 'Trail Blazers', color: '#e03a3e', secondaryColor: '#000000', nbaId: 1610612757 },
  { abbrev: 'SAC', city: 'Sacramento', name: 'Kings', color: '#5a2d81', secondaryColor: '#63727a', nbaId: 1610612758 },
  { abbrev: 'SAS', city: 'San Antonio', name: 'Spurs', color: '#000000', secondaryColor: '#c4ced4', nbaId: 1610612759 },
  { abbrev: 'TOR', city: 'Toronto', name: 'Raptors', color: '#ce1141', secondaryColor: '#000000', nbaId: 1610612761 },
  { abbrev: 'UTA', city: 'Utah', name: 'Jazz', color: '#002b5c', secondaryColor: '#f9a01b', nbaId: 1610612762 },
  { abbrev: 'WAS', city: 'Washington', name: 'Wizards', color: '#002b5c', secondaryColor: '#e31837', nbaId: 1610612764 },
];

// Active PHA league franchises (18 teams).
export const LEAGUE_TEAM_ABBREVS = [
  'CHA', 'GSW', 'SAS', 'UTA', 'ORL', 'HOU',
  'BOS', 'OKC', 'MIA', 'LAL', 'TOR', 'CLE',
  'NYK', 'DAL', 'SAC', 'IND', 'CHI', 'BKN',
] as const;

const BY_ABBREV = new Map(NBA_TEAMS.map((t) => [t.abbrev, t]));

export function nbaLogoUrl(abbrev: string): string {
  return `/logos/nba/${abbrev.toLowerCase()}.svg`;
}

export function toLeagueTeam(nba: NbaTeam): Team {
  return {
    id: nba.abbrev.toLowerCase(),
    name: `${nba.city} ${nba.name}`,
    shortName: nba.name,
    abbrev: nba.abbrev,
    color: nba.color,
    secondaryColor: nba.secondaryColor,
    logoUrl: nbaLogoUrl(nba.abbrev),
  };
}

export function buildLeagueTeams(abbrevs: readonly string[]): Team[] {
  return abbrevs.map((abbrev) => {
    const nba = BY_ABBREV.get(abbrev);
    if (!nba) throw new Error(`Unknown team abbreviation: ${abbrev}`);
    return toLeagueTeam(nba);
  });
}
