// Reads the JSON from Practical's "export stats" button and checks it.
// Collects every problem instead of stopping at the first, so an admin can fix them all at once.
import { STAT_FIELDS, type StatLine } from './types';

export type ParsedExport = { home: Record<string, StatLine>; away: Record<string, StatLine> };
export type ParseResult = { ok: true; data: ParsedExport } | { ok: false; errors: string[] };

// Each "made" stat must not be bigger than its "attempted" stat.
const MADE_VS_ATTEMPTED: [keyof StatLine, keyof StatLine][] = [
  ['TwosMade', 'TwosAttempted'],
  ['ThreesMade', 'ThreesAttempted'],
  ['FreeThrowsMade', 'FreeThrowsAttempted'],
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readSide(side: 'Home' | 'Away', raw: unknown, errors: string[]): Record<string, StatLine> {
  const players: Record<string, StatLine> = {};
  if (!isObject(raw)) {
    errors.push(`"${side}" is missing or isn't a list of players.`);
    return players;
  }

  for (const [username, rawStats] of Object.entries(raw)) {
    if (!isObject(rawStats)) {
      errors.push(`${side} player ${username} has no stats.`);
      continue;
    }

    const line = {} as StatLine;
    for (const field of STAT_FIELDS) {
      const value = rawStats[field];
      if (value === undefined) {
        errors.push(`${side} player ${username} is missing ${field}.`);
      } else if (typeof value !== 'number' || !Number.isInteger(value) || (field !== 'PlusMinus' && value < 0)) {
        errors.push(`${side} player ${username} has a bad ${field} value: ${JSON.stringify(value)}.`);
      } else {
        line[field] = value;
      }
    }

    for (const [made, attempted] of MADE_VS_ATTEMPTED) {
      if (line[made] > line[attempted]) {
        errors.push(`${side} player ${username} has ${made} (${line[made]}) greater than ${attempted} (${line[attempted]}).`);
      }
    }

    players[username] = line;
  }
  return players;
}

export function parseExport(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    return { ok: false, errors: ["That isn't valid JSON. Paste the export exactly as Practical copied it."] };
  }
  if (!isObject(raw)) {
    return { ok: false, errors: ['The export should be a JSON object with "Home" and "Away".'] };
  }

  const errors: string[] = [];
  const home = readSide('Home', raw.Home, errors);
  const away = readSide('Away', raw.Away, errors);

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: { home, away } };
}
