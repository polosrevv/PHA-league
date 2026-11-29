// Draft order: which team picks at each spot.
import type { Draft, DraftSlot, Team } from './types';

// Every pick of a draft in order. In a snake draft the even rounds run backwards.
export function draftSlots(order: string[], rounds: number, snake: boolean): DraftSlot[] {
  const slots: DraftSlot[] = [];
  for (let round = 1; round <= rounds; round++) {
    const teams = snake && round % 2 === 0 ? [...order].reverse() : order;
    teams.forEach((teamId, i) => slots.push({ overall: slots.length + 1, round, pick: i + 1, teamId }));
  }
  return slots;
}

// The next pick to be made, or null once every pick is in.
export function onTheClock(draft: Pick<Draft, 'order' | 'rounds' | 'snake' | 'picks'>): DraftSlot | null {
  return draftSlots(draft.order, draft.rounds, draft.snake)[draft.picks.length] ?? null;
}

// Parses a pasted Round 1 list (or full multi-round snake list) into unique team ids in Round 1 order.
export function parseDraftOrder(
  text: string,
  teams: Team[],
): { ok: true; order: string[] } | { ok: false; error: string } {
  const lookup = new Map<string, string>();
  for (const t of teams) {
    lookup.set(t.name.toLowerCase(), t.id);
    lookup.set(t.shortName.toLowerCase(), t.id);
    lookup.set(t.abbrev.toLowerCase(), t.id);
  }

  const lines = text
    .replace(/round\s*\d+\b/gi, '\n')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[.)]?\s*/, '').trim())
    .filter(Boolean);

  if (lines.length === 0) return { ok: false, error: 'Paste at least one team.' };

  const order: string[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const id = lookup.get(line.toLowerCase());
    if (!id) {
      return {
        ok: false,
        error: `Unknown team "${line}". Use full team names, nicknames, or abbreviations (like LAL).`,
      };
    }
    if (!seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  }
  return { ok: true, order };
}
