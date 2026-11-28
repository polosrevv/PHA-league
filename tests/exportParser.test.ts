import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseExport } from '@/lib/exportParser';
import { points } from '@/lib/stats';

const sample = readFileSync(path.join(__dirname, 'fixtures', 'sample-export.json'), 'utf8');

// A copy of the sample with one player's stats changed.
function withHomeStats(change: (stats: Record<string, unknown>) => void): string {
  const data = JSON.parse(sample);
  change(data.Home.thatcanadian11);
  return JSON.stringify(data);
}

function errorsOf(text: string): string[] {
  const result = parseExport(text);
  if (result.ok) throw new Error('expected parse to fail');
  return result.errors;
}

describe('parseExport', () => {
  it('parses a real Practical export', () => {
    const result = parseExport(sample);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(points(result.data.home.thatcanadian11)).toBe(3);
    expect(points(result.data.away.Jeffplaysrobloxsz)).toBe(2);
  });

  it('accepts surrounding whitespace', () => {
    expect(parseExport(`\n  ${sample}  \n`).ok).toBe(true);
  });

  it('rejects text that is not JSON', () => {
    expect(errorsOf('not json').join(' ')).toMatch(/JSON/);
  });

  it('requires Home and Away', () => {
    expect(errorsOf('{}').join(' ')).toMatch(/Home/);
  });

  it('names the missing field and the player', () => {
    const msg = errorsOf(withHomeStats((s) => delete s.Assists)).join(' ');
    expect(msg).toMatch(/Assists/);
    expect(msg).toMatch(/thatcanadian11/);
  });

  it('rejects non-integer numbers', () => {
    expect(errorsOf(withHomeStats((s) => (s.Steals = 1.5))).join(' ')).toMatch(/Steals/);
  });

  it('rejects numbers sent as text', () => {
    expect(errorsOf(withHomeStats((s) => (s.Steals = '2'))).join(' ')).toMatch(/Steals/);
  });

  it('rejects more makes than attempts', () => {
    const msg = errorsOf(withHomeStats((s) => { s.TwosMade = 3; s.TwosAttempted = 2; })).join(' ');
    expect(msg).toMatch(/TwosAttempted/);
  });

  it('reports every problem at once', () => {
    const errors = errorsOf(withHomeStats((s) => { delete s.Assists; s.Steals = 'x'; }));
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });

  it('ignores unknown extra fields', () => {
    expect(parseExport(withHomeStats((s) => (s.Dunks = 5))).ok).toBe(true);
  });

  it('rejects negative counting stats while allowing negative PlusMinus', () => {
    expect(errorsOf(withHomeStats((s) => (s.Assists = -1))).join(' ')).toMatch(/Assists/);
    expect(parseExport(withHomeStats((s) => (s.PlusMinus = -12))).ok).toBe(true);
  });
});
