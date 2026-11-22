// A team's recent form: its last few regular-season results, newest first (e.g. ["W", "W", "L"]).
import type { Game } from './types';

export type Result = 'W' | 'L';

export function recentForm(teamId: string, games: Game[], count = 5): Result[] {
  const mine = games
    .filter((g) => g.phase === 'regular' && g.status !== 'scheduled')
    .filter((g) => g.homeTeamId === teamId || g.awayTeamId === teamId)
    .sort((a, b) => b.week - a.week);

  return mine.slice(0, count).map((g) => {
    if (g.status === 'forfeit') return g.forfeitTeamId === teamId ? 'L' : 'W';
    const isHome = g.homeTeamId === teamId;
    const mineScore = isHome ? g.homeScore! : g.awayScore!;
    const theirs = isHome ? g.awayScore! : g.homeScore!;
    return mineScore > theirs ? 'W' : 'L';
  });
}
