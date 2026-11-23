// Playoff seeding and the shape of the bracket.
import { PLAYOFF_TEAMS } from '@/config/league';
import type { StandingRow } from './standings';

export type BracketSlot = { seed: number; teamId: string } | null; // null = TBD
export type BracketMatchup = {
  top: BracketSlot;
  bottom: BracketSlot;
  // Filled in once the playoffs are real (not projected):
  bestOf?: number;
  topWins?: number;
  bottomWins?: number;
  winnerId?: string | null;
};
export type Bracket = { rounds: { name: string; matchups: BracketMatchup[] }[] };

// Seeds come straight from the standings order.
export function seedTeams(standings: StandingRow[], count: number = PLAYOFF_TEAMS): string[] {
  return standings.slice(0, count).map((row) => row.teamId);
}

// First-round pairings top to bottom. Winners of 1v8 and 4v5 meet, as do 2v7 and 3v6.
const FIRST_ROUND: [number, number][] = [[1, 8], [4, 5], [2, 7], [3, 6]];

export function buildBracket(seeds: string[]): Bracket {
  const slot = (seed: number): BracketSlot => (seeds[seed - 1] ? { seed, teamId: seeds[seed - 1] } : null);
  const tbd = (): BracketMatchup => ({ top: null, bottom: null });
  return {
    rounds: [
      { name: 'Quarterfinals', matchups: FIRST_ROUND.map(([a, b]) => ({ top: slot(a), bottom: slot(b) })) },
      { name: 'Semifinals', matchups: [tbd(), tbd()] },
      { name: 'Final', matchups: [tbd()] },
    ],
  };
}
