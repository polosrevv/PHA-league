// Builds the standings table from finished regular-season games.
// Ties: head-to-head among the tied teams, then point differential, then team name.
import type { Game, Team } from './types';

export type StandingRow = {
  teamId: string;
  rank: number;
  wins: number;
  losses: number;
  pct: number | null; // null when the team hasn't played
  gamesBack: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  streak: string; // like "W3" or "L1"; "" before any games
};

type Result = { week: number; winnerId: string; loserId: string; winnerPoints: number | null; loserPoints: number | null };

// Turns counted games into win/loss results. Forfeits have no points.
function results(games: Game[]): Result[] {
  const out: Result[] = [];
  for (const g of games) {
    if (g.phase !== 'regular') continue;
    if (g.status === 'forfeit' && g.forfeitTeamId) {
      const winnerId = g.forfeitTeamId === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
      out.push({ week: g.week, winnerId, loserId: g.forfeitTeamId, winnerPoints: null, loserPoints: null });
    } else if (g.status === 'final' && g.homeScore !== null && g.awayScore !== null) {
      const homeWon = g.homeScore > g.awayScore;
      out.push({
        week: g.week,
        winnerId: homeWon ? g.homeTeamId : g.awayTeamId,
        loserId: homeWon ? g.awayTeamId : g.homeTeamId,
        winnerPoints: Math.max(g.homeScore, g.awayScore),
        loserPoints: Math.min(g.homeScore, g.awayScore),
      });
    }
  }
  return out;
}

function winPct(wins: number, losses: number): number | null {
  const played = wins + losses;
  return played === 0 ? null : wins / played;
}

// Win pct in games played only against the other teams in `group`.
function headToHeadPct(teamId: string, group: Set<string>, all: Result[]): number | null {
  let wins = 0;
  let losses = 0;
  for (const r of all) {
    if (!group.has(r.winnerId) || !group.has(r.loserId)) continue;
    if (r.winnerId === teamId) wins++;
    if (r.loserId === teamId) losses++;
  }
  return winPct(wins, losses);
}

function streakOf(teamId: string, all: Result[]): string {
  const mine = all.filter((r) => r.winnerId === teamId || r.loserId === teamId).sort((a, b) => a.week - b.week);
  if (mine.length === 0) return '';
  const lastWon = mine[mine.length - 1].winnerId === teamId;
  let count = 0;
  for (let i = mine.length - 1; i >= 0 && (mine[i].winnerId === teamId) === lastWon; i--) count++;
  return `${lastWon ? 'W' : 'L'}${count}`;
}

export function computeStandings(teams: Team[], games: Game[]): StandingRow[] {
  const all = results(games);
  const names = new Map(teams.map((t) => [t.id, t.name]));

  const rows: StandingRow[] = teams.map((team) => {
    let wins = 0, losses = 0, pointsFor = 0, pointsAgainst = 0;
    for (const r of all) {
      if (r.winnerId === team.id) {
        wins++;
        pointsFor += r.winnerPoints ?? 0;
        pointsAgainst += r.loserPoints ?? 0;
      } else if (r.loserId === team.id) {
        losses++;
        pointsFor += r.loserPoints ?? 0;
        pointsAgainst += r.winnerPoints ?? 0;
      }
    }
    return {
      teamId: team.id, rank: 0, wins, losses, pct: winPct(wins, losses), gamesBack: 0,
      pointsFor, pointsAgainst, diff: pointsFor - pointsAgainst, streak: streakOf(team.id, all),
    };
  });

  // First sort by win pct (teams that haven't played go last).
  const pctKey = (r: StandingRow) => (r.pct === null ? -1 : r.pct);
  rows.sort((a, b) => pctKey(b) - pctKey(a));

  // Then break ties inside each group of equal win pct.
  const sorted: StandingRow[] = [];
  for (const group of runsOf(rows, pctKey)) sorted.push(...breakTie(group, all, names));

  // Games back is measured from the team with the best wins-minus-losses, so it's never negative.
  const best = Math.max(...sorted.map((r) => r.wins - r.losses));
  sorted.forEach((row, index) => {
    row.rank = index + 1;
    row.gamesBack = (best - (row.wins - row.losses)) / 2;
  });
  return sorted;
}

// Splits an already-sorted list into runs of rows that share the same key.
function runsOf(rows: StandingRow[], key: (r: StandingRow) => number): StandingRow[][] {
  const runs: StandingRow[][] = [];
  for (const row of rows) {
    const last = runs[runs.length - 1];
    if (last && key(last[0]) === key(row)) last.push(row);
    else runs.push([row]);
  }
  return runs;
}

// Orders teams with the same win pct. Head-to-head among just these teams goes first;
// if that splits them, any teams still level start the tiebreak over among themselves.
// If head-to-head can't split them at all, point differential decides, then team name.
function breakTie(group: StandingRow[], all: Result[], names: Map<string, string>): StandingRow[] {
  if (group.length <= 1) return group;
  const ids = new Set(group.map((r) => r.teamId));
  const h2h = (r: StandingRow) => headToHeadPct(r.teamId, ids, all) ?? 0.5;
  const byH2h = [...group].sort((a, b) => h2h(b) - h2h(a));
  const runs = runsOf(byH2h, h2h);

  if (runs.length === 1) {
    return byH2h.sort(
      (a, b) => b.diff - a.diff || (names.get(a.teamId) ?? '').localeCompare(names.get(b.teamId) ?? ''),
    );
  }
  return runs.flatMap((run) => breakTie(run, all, names));
}
