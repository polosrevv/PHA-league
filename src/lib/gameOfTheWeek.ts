// Picks the week's headline game: the matchup between the two best teams on record.
import type { StandingRow } from './standings';
import type { Game } from './types';

export function pickGameOfTheWeek(games: Game[], standings: StandingRow[], week: number): Game | null {
  const rowByTeam = new Map(standings.map((r) => [r.teamId, r]));
  // Teams that haven't played yet count as .500 so they aren't skipped or favored.
  const pct = (teamId: string) => rowByTeam.get(teamId)?.pct ?? 0.5;
  const diff = (teamId: string) => rowByTeam.get(teamId)?.diff ?? 0;

  const candidates = games.filter((g) => g.week === week && g.phase === 'regular');
  if (candidates.length === 0) return null;

  const combinedPct = (g: Game) => pct(g.homeTeamId) + pct(g.awayTeamId);
  const combinedDiff = (g: Game) => diff(g.homeTeamId) + diff(g.awayTeamId);
  return [...candidates].sort((a, b) => combinedPct(b) - combinedPct(a) || combinedDiff(b) - combinedDiff(a))[0];
}
