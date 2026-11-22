import { describe, expect, it } from 'vitest';
import { fmtAvg, fmtPct, fmtPlusMinus, fmtRecord, fmtWinPct } from '@/lib/format';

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
});
