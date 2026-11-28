// The shapes of everything the site shows. These mirror the database tables
// that will replace the fake data later, so pages won't need to change.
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
  name: string; // full name, e.g. "Los Angeles Lakers"
  shortName: string; // nickname, e.g. "Lakers" (used where space is tight)
  abbrev: string; // e.g. "LAL"
  color: string;
  secondaryColor: string;
  logoUrl: string | null; // null = show a badge with the abbreviation instead
};

// Players are identified by Roblox user id; usernames can change.
export type Player = { id: string; robloxUserId: number; username: string };

export type Season = {
  id: string;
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
  seriesId?: string | null; // playoff games belong to a series
};

export type PlayerGameStats = { gameId: string; playerId: string; teamId: string; stats: StatLine };

export type Transaction = {
  id: string;
  seasonId: string;
  week: number;
  type: 'sign' | 'release' | 'trade' | 'draft';
  playerId: string;
  fromTeamId: string | null;
  toTeamId: string | null;
};

export type TeamOfTheWeek = { seasonId: string; week: number; teamId: string };

// A short news post written by an admin. Body is plain text; blank lines start new paragraphs.
export type NewsItem = { id: string; seasonId: string; date: string; title: string; body: string };

// Season awards, picked by admins. One player per award per season.
export const AWARDS = {
  MVP: 'Most Valuable Player',
  DPOY: 'Defensive Player of the Year',
  ROY: 'Rookie of the Year',
  MIP: 'Most Improved Player',
  SMOY: 'Sixth Man of the Year',
  FMVP: 'Finals MVP',
} as const;
export type AwardKey = keyof typeof AWARDS;
export type Award = { seasonId: string; award: AwardKey; playerId: string };

// One playoff matchup. Round 0 = quarterfinals, 1 = semifinals, 2 = final.
// "slot" is the position in the round from top to bottom; the winners of slots 0 and 1
// meet in the next round's slot 0, and so on. Team ids are null until known.
export type PlayoffSeries = {
  id: string;
  seasonId: string;
  round: number;
  slot: number;
  bestOf: number;
  topTeamId: string | null;
  topSeed: number | null;
  bottomTeamId: string | null;
  bottomSeed: number | null;
  topWins: number;
  bottomWins: number;
  winnerId: string | null;
};

// One pick in a draft. "overall" counts from 1 across the whole draft; "pick" counts within the round.
export type DraftSlot = { overall: number; round: number; pick: number; teamId: string };
export type DraftPick = DraftSlot & { playerId: string };

// A season's draft. Admins set it up (rounds, order, the pool of players to pick from),
// start it, then enter each pick; every pick puts that player on the team.
// In a snake draft every other round runs backwards, so the last team in round 1 picks first in round 2.
export type Draft = {
  id: string;
  seasonId: string;
  status: 'setup' | 'live' | 'complete';
  rounds: number;
  snake: boolean;
  order: string[]; // team ids, first pick first
  pool: string[]; // player ids still available
  picks: DraftPick[];
};
