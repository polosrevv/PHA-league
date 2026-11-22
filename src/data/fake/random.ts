// A tiny seeded random number generator (mulberry32).
// Same seed -> same numbers every time, so the fake data never changes between page loads.

export type Random = {
  next: () => number; // 0 (inclusive) to 1 (exclusive)
  int: (min: number, max: number) => number; // min..max, both inclusive
  pick: <T>(items: T[]) => T;
};

export function createRandom(seed: number): Random {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}
