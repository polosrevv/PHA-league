// Small lookups over roster entries and stat lines.
import type { PlayerGameStats, RosterEntry, StatLine } from './types';

// The team a player is on right now, or null if they're a free agent.
export function currentTeamId(roster: RosterEntry[], playerId: string): string | null {
  return roster.find((r) => r.playerId === playerId && r.toWeek === null)?.teamId ?? null;
}

// Each player's stat lines, one per game.
export function groupByPlayer(stats: PlayerGameStats[]): Map<string, StatLine[]> {
  const grouped = new Map<string, StatLine[]>();
  for (const s of stats) {
    const lines = grouped.get(s.playerId) ?? [];
    lines.push(s.stats);
    grouped.set(s.playerId, lines);
  }
  return grouped;
}
