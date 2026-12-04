// Checks a pasted Practical export or manually entered stat lines against the scheduled game
// and both rosters, and turns them into stat lines ready to save. Nothing is saved here.
import type { ParsedExport } from './exportParser';
import { points, teamScore, validateStatLine } from './stats';
import type { Game, Player, PlayerGameStats, RosterEntry, StatLine, Team } from './types';

type Input = {
  game: Game;
  parsed: ParsedExport;
  swapSides: boolean; // true when Practical's "Home" was actually the scheduled away team
  teams: Team[];
  players: Player[];
  roster: RosterEntry[];
};

export type ManualPlayerEntry = { playerId: string; teamId: string; stats: Record<string, unknown> };

type ManualInput = {
  game: Game;
  entries: ManualPlayerEntry[];
  teams: Team[];
  players: Player[];
  roster: RosterEntry[];
  allowOverwrite?: boolean;
};

export type PreparedResult =
  | { ok: true; lines: PlayerGameStats[]; homeScore: number; awayScore: number; suggestedPotg: string }
  | { ok: false; errors: string[] };

function isOnTeamInWeek(roster: RosterEntry[], game: Game, playerId: string, teamId: string): boolean {
  return roster.some(
    (r) =>
      r.seasonId === game.seasonId &&
      r.playerId === playerId &&
      r.teamId === teamId &&
      r.fromWeek <= game.week &&
      (r.toWeek === null || game.week <= r.toWeek),
  );
}

function finalizePrepared(
  home: PlayerGameStats[],
  away: PlayerGameStats[],
  errors: string[],
): PreparedResult {
  if (errors.length > 0) return { ok: false, errors };
  const homeScore = teamScore(home.map((l) => l.stats));
  const awayScore = teamScore(away.map((l) => l.stats));
  if (homeScore === awayScore) {
    return { ok: false, errors: [`The score is tied ${homeScore}-${awayScore}. Check the stats.`] };
  }
  const winners = homeScore > awayScore ? home : away;
  const best = winners.reduce((top, l) => (points(l.stats) > points(top.stats) ? l : top));
  return { ok: true, lines: [...home, ...away], homeScore, awayScore, suggestedPotg: best.playerId };
}

export function prepareGameResult({ game, parsed, swapSides, teams, players, roster }: Input): PreparedResult {
  const errors: string[] = [];
  if (game.status !== 'scheduled') errors.push('This game already has a result. Edit it instead of entering it again.');

  const teamName = (id: string) => teams.find((t) => t.id === id)?.shortName ?? id;
  // Usernames are matched without caring about capital letters.
  const byName = new Map(players.map((p) => [p.username.toLowerCase(), p]));

  const homeSide = swapSides ? parsed.away : parsed.home;
  const awaySide = swapSides ? parsed.home : parsed.away;

  const side = (lines: Record<string, StatLine>, teamId: string): PlayerGameStats[] => {
    const out: PlayerGameStats[] = [];
    if (Object.keys(lines).length === 0) errors.push(`The ${teamName(teamId)} have no players in the export.`);
    for (const [username, stats] of Object.entries(lines)) {
      const player = byName.get(username.toLowerCase());
      if (!player) {
        errors.push(`${username} isn't a known player. Sign them to the ${teamName(teamId)} first.`);
      } else if (!isOnTeamInWeek(roster, game, player.id, teamId)) {
        errors.push(`${player.username} isn't on the ${teamName(teamId)} roster in week ${game.week}.`);
      } else {
        out.push({ gameId: game.id, playerId: player.id, teamId, stats });
      }
    }
    return out;
  };

  return finalizePrepared(side(homeSide, game.homeTeamId), side(awaySide, game.awayTeamId), errors);
}

export function prepareManualGameResult({
  game, entries, teams, players, roster, allowOverwrite = false,
}: ManualInput): PreparedResult {
  const errors: string[] = [];
  if (!allowOverwrite && game.status !== 'scheduled') {
    errors.push('This game already has a result. Edit it instead of entering it again.');
  }
  if (game.status === 'forfeit') {
    errors.push('This game was recorded as a forfeit. Clear the result before entering manual stats.');
  }

  const teamName = (id: string) => teams.find((t) => t.id === id)?.shortName ?? id;
  const playerById = new Map(players.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const home: PlayerGameStats[] = [];
  const away: PlayerGameStats[] = [];

  for (const entry of entries) {
    if (seen.has(entry.playerId)) {
      errors.push('Each player can only appear once in a game.');
      continue;
    }
    seen.add(entry.playerId);

    if (entry.teamId !== game.homeTeamId && entry.teamId !== game.awayTeamId) {
      errors.push('That team is not in this game.');
      continue;
    }

    const player = playerById.get(entry.playerId);
    if (!player) {
      errors.push('Unknown player.');
      continue;
    }
    if (!isOnTeamInWeek(roster, game, player.id, entry.teamId)) {
      errors.push(`${player.username} isn't on the ${teamName(entry.teamId)} roster in week ${game.week}.`);
      continue;
    }

    const stats = validateStatLine(player.username, entry.stats, errors);
    if (!stats) continue;
    const line: PlayerGameStats = { gameId: game.id, playerId: player.id, teamId: entry.teamId, stats };
    if (entry.teamId === game.homeTeamId) home.push(line);
    else away.push(line);
  }

  if (home.length === 0) errors.push(`The ${teamName(game.homeTeamId)} need at least one player with stats.`);
  if (away.length === 0) errors.push(`The ${teamName(game.awayTeamId)} need at least one player with stats.`);

  return finalizePrepared(home, away, errors);
}
