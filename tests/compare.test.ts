import { describe, expect, it } from 'vitest';
import { compareStats } from '@/lib/compare';
import type { PerGame } from '@/lib/stats';

const base: PerGame = { gp: 5, ppg: 10, rpg: 5, apg: 3, spg: 1, bpg: 1, tpg: 2, fgPct: 50, threePct: 30, ftPct: 80 };

describe('compareStats', () => {
  it('marks who is ahead in each stat', () => {
    const rows = compareStats({ ...base, ppg: 12 }, { ...base, rpg: 7 });
    expect(rows.find((r) => r.key === 'ppg')).toMatchObject({ a: 12, b: 10, better: 'a' });
    expect(rows.find((r) => r.key === 'rpg')).toMatchObject({ better: 'b' });
    expect(rows.find((r) => r.key === 'apg')).toMatchObject({ better: 'tie' });
  });

  it('treats fewer turnovers as better', () => {
    const rows = compareStats({ ...base, tpg: 1 }, { ...base, tpg: 3 });
    expect(rows.find((r) => r.key === 'tpg')).toMatchObject({ better: 'a', lowerIsBetter: true });
  });

  it('leaves a percentage with no attempts out of the contest', () => {
    const rows = compareStats({ ...base, threePct: null }, { ...base, threePct: 40 });
    expect(rows.find((r) => r.key === 'threePct')).toMatchObject({ a: null, b: 40, better: 'none' });
  });

  it('lists the stats in a fixed order', () => {
    expect(compareStats(base, base).map((r) => r.key)).toEqual(['ppg', 'rpg', 'apg', 'spg', 'bpg', 'tpg', 'fgPct', 'threePct', 'ftPct']);
  });
});
