import { describe, expect, it } from 'vitest';
import { fmtAvg, fmtDate, fmtOrdinal, fmtPct, fmtPlusMinus, fmtRecord, fmtWinPct } from '@/lib/format';

describe('format', () => {
  it('fmtPct shows one decimal or a dash', () => {
    expect(fmtPct(null)).toBe('—');
    expect(fmtPct(41.237)).toBe('41.2');
  });

  it('fmtWinPct uses baseball-style .xxx', () => {
    expect(fmtWinPct(2 / 3)).toBe('.667');
    expect(fmtWinPct(0)).toBe('.000');
    expect(fmtWinPct(1)).toBe('1.000');
    expect(fmtWinPct(null)).toBe('—');
  });

  it('fmtPlusMinus signs positives', () => {
    expect(fmtPlusMinus(4)).toBe('+4');
    expect(fmtPlusMinus(-2)).toBe('-2');
    expect(fmtPlusMinus(0)).toBe('0');
  });

  it('fmtRecord and fmtAvg', () => {
    expect(fmtRecord(7, 3)).toBe('7-3');
    expect(fmtAvg(13)).toBe('13.0');
  });

  it('fmtOrdinal writes places like 1st, 2nd, 3rd, 11th, 22nd', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map(fmtOrdinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th',
    ]);
  });

  it('fmtDate writes a date as words, the same in every time zone', () => {
    expect(fmtDate('2026-11-20')).toBe('November 20, 2026');
    expect(fmtDate('2026-01-01')).toBe('January 1, 2026');
  });
});
