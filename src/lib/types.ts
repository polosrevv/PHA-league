// The shapes of everything the site shows. These mirror the database tables
// that will replace the fake data later, so pages won't need to change.
import type { LeagueId } from '@/config/league';

// One player's stats for one game, using Practical's export field names exactly.
export type StatLine = {
  TwosMade: number;
  TwosAttempted: number;
  ThreesMade: number;
  ThreesAttempted: number;
  FreeThrowsMade: number;
  FreeThrowsAttempted: number;
  OffensiveRebounds: number;
  DefensiveRebounds: number;
  Assists: number;
  Steals: number;
  Blocks: number;
  Turnovers: number;
  Fouls: number;
  PlusMinus: number;
};

export const STAT_FIELDS: (keyof StatLine)[] = [
  'TwosMade',
  'TwosAttempted',
  'ThreesMade',
  'ThreesAttempted',
  'FreeThrowsMade',
  'FreeThrowsAttempted',
  'OffensiveRebounds',
  'DefensiveRebounds',
  'Assists',
  'Steals',
  'Blocks',
  'Turnovers',
  'Fouls',
  'PlusMinus',
];

export type Team = {
  id: string;
  leagueId: LeagueId;
  name: string; // full name, e.g. "Los Angeles Lakers"
  shortName: string; // nickname, e.g. "Lakers" (used where space is tight)
  abbrev: string; // e.g. "LAL"
  color: string;
  secondaryColor: string;
  logoUrl: string | null; // null = show a badge with the abbreviation instead
};

// Players are identified by Roblox user id; usernames can change.
export type Player = { id: string; leagueId: LeagueId; robloxUserId: number; username: string };

export type Season = {
  id: string;
  leagueId: LeagueId;
  number: number;
  status: 'regular' | 'playoffs' | 'complete';
  totalWeeks: number;
  currentWeek: number;
  championTeamId: string | null;
};

// A player on a team from one week to another. toWeek null = still there.
export type RosterEntry = { seasonId: string; teamId: string; playerId: string; fromWeek: number; toWeek: number | null };

export type Game = {
  id: string;
  seasonId: string;
  week: number;
  phase: 'regular' | 'playoffs';
  homeTeamId: string;
  awayTeamId: string;
  status: 'scheduled' | 'final' | 'forfeit';
  homeScore: number | null;
  awayScore: number | null;
  forfeitTeamId: string | null; // the team that forfeited (it takes the loss)
  potgPlayerId: string | null; // player of the game
};

export type PlayerGameStats = { gameId: string; playerId: string; teamId: string; stats: StatLine };

export type Transaction = {
  id: string;
  seasonId: string;
  week: number;
  type: 'sign' | 'release' | 'trade';
  playerId: string;
  fromTeamId: string | null;
  toTeamId: string | null;
};

export type TeamOfTheWeek = { seasonId: string; week: number; teamId: string };
