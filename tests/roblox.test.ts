import { describe, expect, it } from 'vitest';
import { chunk, parseThumbnails } from '@/lib/roblox';

describe('roblox thumbnails', () => {
  it('maps user ids to image urls for completed thumbnails only', () => {
    const map = parseThumbnails({
      data: [
        { targetId: 1, state: 'Completed', imageUrl: 'https://tr.rbxcdn.com/a.png' },
        { targetId: 2, state: 'Blocked', imageUrl: '' },
        { targetId: 3, state: 'Pending', imageUrl: null },
      ],
    });
    expect(map.get(1)).toBe('https://tr.rbxcdn.com/a.png');
    expect(map.has(2)).toBe(false);
    expect(map.has(3)).toBe(false);
  });

  it('returns an empty map for unexpected responses', () => {
    expect(parseThumbnails(null).size).toBe(0);
    expect(parseThumbnails({ errors: [{ message: 'nope' }] }).size).toBe(0);
  });

  it('splits ids into batches of at most 100', () => {
    const ids = Array.from({ length: 250 }, (_, i) => i);
    expect(chunk(ids, 100).map((c) => c.length)).toEqual([100, 100, 50]);
  });
});
