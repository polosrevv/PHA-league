// Basketball math on stat lines. Everything here is derived from the export fields.
import { STAT_FIELDS, type StatLine } from './types';

// Each "made" stat must not be bigger than its "attempted" stat.
export const MADE_VS_ATTEMPTED: [keyof StatLine, keyof StatLine][] = [
  ['TwosMade', 'TwosAttempted'],
  ['ThreesMade', 'ThreesAttempted'],
  ['FreeThrowsMade', 'FreeThrowsAttempted'],
];

// Validates a raw stat object and returns a clean StatLine, pushing human-readable issues to `errors`.
export function validateStatLine(
  label: string,
  raw: Record<string, unknown>,
  errors: string[],
): StatLine | null {
  const line = {} as StatLine;
  let valid = true;
  for (const field of STAT_FIELDS) {
    const value = raw[field];
    if (value === undefined) {
      errors.push(`${label} is missing ${field}.`);
      valid = false;
    } else if (typeof value !== 'number' || !Number.isInteger(value) || (field !== 'PlusMinus' && value < 0)) {
      errors.push(`${label} has a bad ${field} value: ${JSON.stringify(value)}.`);
      valid = false;
    } else {
      line[field] = value;
    }
  }
  for (const [made, attempted] of MADE_VS_ATTEMPTED) {
    if (typeof line[made] === 'number' && typeof line[attempted] === 'number' && line[made] > line[attempted]) {
      errors.push(`${label} has ${made} (${line[made]}) greater than ${attempted} (${line[attempted]}).`);
      valid = false;
    }
  }
  return valid ? line : null;
}

export function points(s: StatLine): number {
  return 2 * s.TwosMade + 3 * s.ThreesMade + s.FreeThrowsMade;
}

export function rebounds(s: StatLine): number {
  return s.OffensiveRebounds + s.DefensiveRebounds;
}

export function fgMade(s: StatLine): number {
  return s.TwosMade + s.ThreesMade;
}

export function fgAttempted(s: StatLine): number {
  return s.TwosAttempted + s.ThreesAttempted;
}

// Percentage from 0 to 100, or null when there were no attempts (shown as "—").
export function pct(made: number, attempted: number): number | null {
  if (attempted === 0) return null;
  return (made / attempted) * 100;
}

export function emptyLine(): StatLine {
  const line = {} as StatLine;
  for (const field of STAT_FIELDS) line[field] = 0;
  return line;
}

export function hasAnyStat(s: StatLine): boolean {
  return STAT_FIELDS.some((field) => s[field] !== 0);
}

export function sumLines(lines: StatLine[]): StatLine {
  const total = emptyLine();
  for (const line of lines) {
    for (const field of STAT_FIELDS) total[field] += line[field];
  }
  return total;
}

export function teamScore(lines: StatLine[]): number {
  return lines.reduce((sum, line) => sum + points(line), 0);
}

export type PerGame = {
  gp: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  fgPct: number | null;
  threePct: number | null;
  ftPct: number | null;
};

// Per-game averages over a list of games (one stat line per game).
export function perGame(lines: StatLine[]): PerGame {
  const gp = lines.length;
  const t = sumLines(lines);
  const avg = (value: number) => (gp === 0 ? 0 : value / gp);
  return {
    gp,
    ppg: avg(points(t)),
    rpg: avg(rebounds(t)),
    apg: avg(t.Assists),
    spg: avg(t.Steals),
    bpg: avg(t.Blocks),
    tpg: avg(t.Turnovers),
    fgPct: pct(fgMade(t), fgAttempted(t)),
    threePct: pct(t.ThreesMade, t.ThreesAttempted),
    ftPct: pct(t.FreeThrowsMade, t.FreeThrowsAttempted),
  };
}
