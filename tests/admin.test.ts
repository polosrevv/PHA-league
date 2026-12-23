import { describe, expect, it } from 'vitest';
import { adminSessionFresh, devLoginAllowed, envAdminIds, isAdmin, normalizeDiscordId, parseAdminIds } from '@/lib/auth/admin';

describe('admin list', () => {
  it('reads comma, space, newline, quoted, and mention Discord snowflake ids cleanly', () => {
    expect([...parseAdminIds(' 123456789012345678, 1 ,abc,,42 ')]).toEqual(['123456789012345678', '1', '42']);
    expect([...parseAdminIds('111 222\n333;444')]).toEqual(['111', '222', '333', '444']);
    expect([...parseAdminIds('"555, <@666> <@!777>"')]).toEqual(['555', '666', '777']);
    expect(normalizeDiscordId(' <@!987654321098765432> ')).toBe('987654321098765432');
    expect(normalizeDiscordId('12abc')).toBeNull();
    expect(parseAdminIds(undefined).size).toBe(0);
    expect([
      ...envAdminIds({
        NODE_ENV: 'production',
        ADMIN_DISCORD_IDS: '111, 222',
        ADMIN_DISCORD_ID: '333',
      }),
    ]).toEqual(['111', '222', '333']);
  });

  it('only listed accounts are admins (including 18-digit snowflakes); nobody is an admin when signed out', () => {
    const ids = parseAdminIds('123456789012345678,123456789012345679');
    expect(isAdmin({ discordUserId: '123456789012345678', username: 'a', displayName: 'a' }, ids)).toBe(true);
    expect(isAdmin({ discordUserId: '123456789012345677', username: 'b', displayName: 'b' }, ids)).toBe(false);
    expect(isAdmin(null, ids)).toBe(false);
  });

  it('admin access needs a sign-in from the last 7 days', () => {
    const now = 1_800_000_000_000;
    const day = 86_400_000;
    const user = (issuedAt?: number) => ({ discordUserId: '1', username: 'a', displayName: 'a', issuedAt });
    expect(adminSessionFresh(user(now - 6 * day), now)).toBe(true);
    expect(adminSessionFresh(user(now - 8 * day), now)).toBe(false);
    expect(adminSessionFresh(user(undefined), now)).toBe(false); // older cookies without a sign-in time
  });

  it('the test login only works in development, with an id set, from this computer', () => {
    expect(devLoginAllowed('development', '156', 'localhost:3000')).toBe(true);
    expect(devLoginAllowed('development', '156', '127.0.0.1:3000')).toBe(true);
    expect(devLoginAllowed('production', '156', 'localhost:3000')).toBe(false);
    // Anything that isn't exactly "development" counts as not-development (e.g. a misconfigured server).
    expect(devLoginAllowed(undefined, '156', 'localhost:3000')).toBe(false);
    expect(devLoginAllowed('staging', '156', 'localhost:3000')).toBe(false);
    expect(devLoginAllowed('development', undefined, 'localhost:3000')).toBe(false);
    expect(devLoginAllowed('development', 'abc', 'localhost:3000')).toBe(false);
    expect(devLoginAllowed('development', '156', 'pha-league.com')).toBe(false);
  });
});
