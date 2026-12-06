import { describe, expect, it } from 'vitest';
import {
  chunk, lookupRobloxUserById, lookupRobloxUsers, parseThumbnails, parseUserLookup, parseUsernameLookup,
  parseUsernamesLookup,
} from '@/lib/roblox';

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

describe('roblox username lookup', () => {
  it('reads the user id and exact username from the lookup response', () => {
    expect(
      parseUsernameLookup({ data: [{ requestedUsername: 'BUILDERMAN', id: 156, name: 'builderman', displayName: 'Builderman' }] }),
    ).toEqual({ robloxUserId: 156, username: 'builderman' });
  });

  it('returns null when the username does not exist', () => {
    expect(parseUsernameLookup({ data: [] })).toBeNull();
    expect(parseUsernameLookup(null)).toBeNull();
  });

  it('reads and fetches user details by numeric id', async () => {
    expect(parseUserLookup({ id: 156, name: 'builderman', displayName: 'Builderman' })).toEqual({
      robloxUserId: 156,
      username: 'builderman',
    });
    expect(parseUserLookup({ id: 0, name: 'bad' })).toBeNull();

    const fakeFetch = (async () =>
      new Response(JSON.stringify({ id: 156, name: 'builderman' }), { status: 200 })) as typeof fetch;
    expect(await lookupRobloxUserById(156, fakeFetch)).toEqual({ robloxUserId: 156, username: 'builderman' });
    expect(await lookupRobloxUserById(-1, fakeFetch)).toBeNull();
  });

  it('batch-resolves multiple usernames and falls back for roblox_user_<id>', async () => {
    const parsed = parseUsernamesLookup({
      data: [{ requestedUsername: 'BUILDERMAN', id: 156, name: 'builderman' }],
    });
    expect(parsed.get('builderman')).toEqual({ robloxUserId: 156, username: 'builderman' });

    const fakeFetch = (async () =>
      new Response(JSON.stringify({ data: [{ requestedUsername: 'not5k2', id: 10559234553, name: 'not5k2' }] }), {
        status: 200,
      })) as typeof fetch;
    const found = await lookupRobloxUsers(['not5k2', 'roblox_user_2983823299'], fakeFetch);
    expect(found.get('not5k2')).toEqual({ robloxUserId: 10559234553, username: 'not5k2' });
    expect(found.get('roblox_user_2983823299')).toEqual({
      robloxUserId: 2983823299,
      username: 'roblox_user_2983823299',
    });
  });
});
