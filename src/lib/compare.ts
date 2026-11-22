// Side-by-side comparison of two players' per-game averages.
import type { PerGame } from './stats';

type Key = Exclude<keyof PerGame, 'gp'>;

export type CompareRow = {
  key: Key;
  label: string;
  percent: boolean;
  lowerIsBetter: boolean;
  a: number | null;
  b: number | null;
  better: 'a' | 'b' | 'tie' | 'none'; // 'none' when one side has no attempts
};

const STATS: { key: Key; label: string; percent?: boolean; lowerIsBetter?: boolean }[] = [
  { key: 'ppg', label: 'Points' },
  { key: 'rpg', label: 'Rebounds' },
  { key: 'apg', label: 'Assists' },
  { key: 'spg', label: 'Steals' },
  { key: 'bpg', label: 'Blocks' },
  { key: 'tpg', label: 'Turnovers', lowerIsBetter: true },
  { key: 'fgPct', label: 'Field goal %', percent: true },
  { key: 'threePct', label: '3-point %', percent: true },
  { key: 'ftPct', label: 'Free throw %', percent: true },
];

export function compareStats(a: PerGame, b: PerGame): CompareRow[] {
  return STATS.map(({ key, label, percent = false, lowerIsBetter = false }) => {
    const x = a[key];
    const y = b[key];
    let better: CompareRow['better'] = 'none';
    if (x !== null && y !== null) {
      // Round to one decimal (what's shown) so 10.04 vs 10.01 counts as a tie.
      const rx = Math.round(x * 10);
      const ry = Math.round(y * 10);
      better = rx === ry ? 'tie' : rx > ry !== lowerIsBetter ? 'a' : 'b';
    }
    return { key, label, percent, lowerIsBetter, a: x, b: y, better };
  });
}
