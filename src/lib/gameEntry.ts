// Checks a pasted Practical export against the scheduled game and both rosters,
// and turns it into stat lines ready to save. Nothing is saved here.
import type { ParsedExport } from './exportParser';
import { points, teamScore } from './stats';
import type { Game, Player, PlayerGameStats, RosterEntry, StatLine, Team } from './types';

type Input = {
  game: Game;
  parsed: ParsedExport;
  swapSides: boolean; // true when Practical's "Home" was actually the scheduled away team
  teams: Team[];
  players: Player[];
  roster: RosterEntry[];
};

export type PreparedResult =
  | { ok: true; lines: PlayerGameStats[]; homeScore: number; awayScore: number; suggestedPotg: string }
  | { ok: false; errors: string[] };

export function prepareGameResult({ game, parsed, swapSides, teams, players, roster }: Input): PreparedResult {
  const errors: string[] = [];
  if (game.status !== 'scheduled') errors.push('This game already has a result. Edit it instead of entering it again.');

  const teamName = (id: string) => teams.find((t) => t.id === id)?.shortName ?? id;
  // Usernames are matched without caring about capital letters.
  const byName = new Map(players.map((p) => [p.username.toLowerCase(), p]));
  const onTeam = (playerId: string, teamId: string) =>
    roster.some(
      (r) =>
        r.seasonId === game.seasonId &&
        r.playerId === playerId &&
        r.teamId === teamId &&
        r.fromWeek <= game.week &&
        (r.toWeek === null || game.week <= r.toWeek),
    );

  const homeSide = swapSides ? parsed.away : parsed.home;
  const awaySide = swapSides ? parsed.home : parsed.away;

  const side = (lines: Record<string, StatLine>, teamId: string): PlayerGameStats[] => {
    const out: PlayerGameStats[] = [];
    if (Object.keys(lines).length === 0) errors.push(`The ${teamName(teamId)} have no players in the export.`);
    for (const [username, stats] of Object.entries(lines)) {
      const player = byName.get(username.toLowerCase());
      if (!player) {
        errors.push(`${username} isn't a known player. Sign them to the ${teamName(teamId)} first.`);
      } else if (!onTeam(player.id, teamId)) {
        errors.push(`${player.username} isn't on the ${teamName(teamId)} roster in week ${game.week}.`);
      } else {
        out.push({ gameId: game.id, playerId: player.id, teamId, stats });
      }
    }
    return out;
  };

  const home = side(homeSide, game.homeTeamId);
  const away = side(awaySide, game.awayTeamId);
  if (errors.length > 0) return { ok: false, errors };

  const homeScore = teamScore(home.map((l) => l.stats));
  const awayScore = teamScore(away.map((l) => l.stats));
  if (homeScore === awayScore) return { ok: false, errors: [`The score is tied ${homeScore}-${awayScore}. Check the export.`] };

  const winners = homeScore > awayScore ? home : away;
  const best = winners.reduce((top, l) => (points(l.stats) > points(top.stats) ? l : top));
  return { ok: true, lines: [...home, ...away], homeScore, awayScore, suggestedPotg: best.playerId };
}
