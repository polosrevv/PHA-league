import { describe, expect, it } from 'vitest';
import { STAT_FIELDS, type StatLine } from '@/lib/types';
import { emptyLine, fgAttempted, fgMade, pct, perGame, points, rebounds, sumLines, teamScore } from '@/lib/stats';

function line(overrides: Partial<StatLine> = {}): StatLine {
  return { ...emptyLine(), ...overrides };
}

const big = line({ TwosMade: 4, TwosAttempted: 8, ThreesMade: 3, ThreesAttempted: 6, FreeThrowsMade: 2, FreeThrowsAttempted: 2, OffensiveRebounds: 2, DefensiveRebounds: 5 });
const small = line({ TwosMade: 2, TwosAttempted: 5, ThreesMade: 1, ThreesAttempted: 1 }); // 7 points

describe('stats', () => {
  it('scores 2 per two, 3 per three, 1 per free throw', () => {
    expect(points(big)).toBe(19);
  });

  it('adds offensive and defensive rebounds', () => {
    expect(rebounds(big)).toBe(7);
  });

  it('counts field goals as twos plus threes', () => {
    expect(fgMade(big)).toBe(7);
    expect(fgAttempted(big)).toBe(14);
  });

  it('pct returns null with zero attempts', () => {
    expect(pct(0, 0)).toBeNull();
  });

  it('pct returns a 0-100 percentage', () => {
    expect(pct(1, 4)).toBe(25);
  });

  it('sumLines adds every one of the 14 fields', () => {
    const a = line(Object.fromEntries(STAT_FIELDS.map((f) => [f, 1])));
    const b = line(Object.fromEntries(STAT_FIELDS.map((f) => [f, 2])));
    const total = sumLines([a, b]);
    expect(STAT_FIELDS).toHaveLength(14);
    for (const field of STAT_FIELDS) expect(total[field]).toBe(3);
  });

  it('teamScore sums player points', () => {
    expect(teamScore([big, small])).toBe(26);
  });

  it('perGame of nothing is zeros and null percents', () => {
    const avg = perGame([]);
    expect(avg.gp).toBe(0);
    expect(avg.ppg).toBe(0);
    expect(avg.fgPct).toBeNull();
    expect(avg.threePct).toBeNull();
    expect(avg.ftPct).toBeNull();
  });

  it('perGame averages across games', () => {
    const avg = perGame([big, small]);
    expect(avg.gp).toBe(2);
    expect(avg.ppg).toBe(13);
    expect(avg.rpg).toBe(3.5);
    expect(avg.threePct).toBeCloseTo((4 / 7) * 100);
  });
});
