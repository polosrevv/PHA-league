// Reads the JSON from Practical's "export stats" button and checks it.
// Collects every problem instead of stopping at the first, so an admin can fix them all at once.
import { validateStatLine } from './stats';
import type { StatLine } from './types';

export type ParsedExport = { home: Record<string, StatLine>; away: Record<string, StatLine> };
export type ParseResult = { ok: true; data: ParsedExport } | { ok: false; errors: string[] };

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
    const line = validateStatLine(`${side} player ${username}`, rawStats, errors);
    if (line) players[username] = line;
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
