// Draft order: which team picks at each spot.
import type { Draft, DraftSlot } from './types';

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
