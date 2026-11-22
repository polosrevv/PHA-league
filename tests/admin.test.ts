import { describe, expect, it } from 'vitest';
import { devLoginAllowed, isAdmin, parseAdminIds } from '@/lib/auth/admin';

describe('admin list', () => {
  it('reads a comma-separated list of Roblox ids, ignoring spaces and junk', () => {
    expect([...parseAdminIds(' 156, 1 ,abc,,42 ')]).toEqual([156, 1, 42]);
    expect(parseAdminIds(undefined).size).toBe(0);
  });

  it('only listed accounts are admins; nobody is an admin when signed out', () => {
    const ids = parseAdminIds('156,42');
    expect(isAdmin({ robloxUserId: 156, username: 'a', displayName: 'a' }, ids)).toBe(true);
    expect(isAdmin({ robloxUserId: 7, username: 'b', displayName: 'b' }, ids)).toBe(false);
    expect(isAdmin(null, ids)).toBe(false);
  });

  it('the test login only works off the live site and when an id is set', () => {
    expect(devLoginAllowed('development', '156')).toBe(true);
    expect(devLoginAllowed('production', '156')).toBe(false);
    expect(devLoginAllowed('development', undefined)).toBe(false);
    expect(devLoginAllowed('development', 'abc')).toBe(false);
  });
});
