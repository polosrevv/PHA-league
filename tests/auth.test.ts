import { describe, expect, it } from 'vitest';
import { buildAuthorizeUrl, parseDiscordUser } from '@/lib/auth/discordOAuth';
import { publicOrigin } from '@/lib/auth/origin';
import { challengeFor, createVerifier, randomState } from '@/lib/auth/pkce';
import { readSession, signSession } from '@/lib/auth/session';

const SECRET = 'test-secret-that-is-long-enough-1234567890';
const NOW = 1_800_000_000_000;

describe('PKCE', () => {
  it('matches the example from the PKCE standard (RFC 7636)', () => {
    expect(challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('makes long, URL-safe, different verifiers and states', () => {
    const a = createVerifier();
    const b = createVerifier();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    expect(randomState()).toMatch(/^[A-Za-z0-9_-]{20,}$/);
  });
});

describe('session cookie', () => {
  const user = {
    discordUserId: '123456789012345678',
    username: 'polosrevv',
    displayName: 'Polos',
    avatarUrl: 'https://cdn.discordapp.com/avatars/123456789012345678/abc123.png?size=128',
  };

  it('reads back what it signed, including when it was signed and optional Bloxlink Roblox account', () => {
    const token = signSession({ ...user, robloxUserId: 146941966, robloxUsername: 'TestPlayer' }, SECRET, NOW);
    expect(readSession(token, SECRET, NOW + 1000)).toMatchObject({
      ...user,
      robloxUserId: 146941966,
      robloxUsername: 'TestPlayer',
      issuedAt: NOW,
    });

    const invalidRoblox = signSession({ ...user, robloxUserId: -5, robloxUsername: 'Bad' }, SECRET, NOW);
    const readInvalid = readSession(invalidRoblox, SECRET, NOW);
    expect(readInvalid?.robloxUserId).toBeUndefined();
    expect(readInvalid?.robloxUsername).toBeUndefined();
  });

  it('rejects a token that was changed', () => {
    const token = signSession(user, SECRET, NOW);
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ ...user, discordUserId: '1', exp: NOW * 2 })).toString('base64url');
    expect(readSession(`${forged}.${sig}`, SECRET, NOW)).toBeNull();
    expect(readSession(`${body}.${sig}x`, SECRET, NOW)).toBeNull();
  });

  it('rejects a token signed with a different secret', () => {
    expect(readSession(signSession(user, 'another-secret-another-secret-12345', NOW), SECRET, NOW)).toBeNull();
  });

  it('expires after 30 days', () => {
    const token = signSession(user, SECRET, NOW);
    expect(readSession(token, SECRET, NOW + 29 * 86_400_000)).not.toBeNull();
    expect(readSession(token, SECRET, NOW + 31 * 86_400_000)).toBeNull();
  });

  it('rejects junk and strips untrusted avatar URLs', () => {
    expect(readSession('', SECRET, NOW)).toBeNull();
    expect(readSession('not-a-token', SECRET, NOW)).toBeNull();
    expect(readSession(undefined, SECRET, NOW)).toBeNull();
    const token = signSession({ ...user, avatarUrl: 'https://evil.example/x.png' }, SECRET, NOW);
    expect(readSession(token, SECRET, NOW)?.avatarUrl).toBeUndefined();
  });
});

describe('Discord OAuth', () => {
  const config = { clientId: 'abc123', clientSecret: 'shh', redirectUri: 'http://localhost:3000/auth/discord/callback' };

  it('builds the authorize URL with PKCE and only the identify scope', () => {
    const url = new URL(buildAuthorizeUrl(config, { state: 'st4te', challenge: 'ch4llenge' }));
    expect(url.origin + url.pathname).toBe('https://discord.com/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'abc123',
      redirect_uri: 'http://localhost:3000/auth/discord/callback',
      scope: 'identify',
      response_type: 'code',
      state: 'st4te',
      code_challenge: 'ch4llenge',
      code_challenge_method: 'S256',
    });
    expect(url.toString()).not.toContain('shh'); // the secret never goes in the browser URL
  });

  it('reads the Discord user and builds avatar CDN URL', () => {
    expect(
      parseDiscordUser({ id: '123456789012345678', username: 'polosrevv', global_name: 'Polos', avatar: 'a_bc123' }),
    ).toEqual({
      discordUserId: '123456789012345678',
      username: 'polosrevv',
      displayName: 'Polos',
      avatarUrl: 'https://cdn.discordapp.com/avatars/123456789012345678/a_bc123.png?size=128',
    });
    expect(parseDiscordUser({ id: '123456789012345678', username: 'polosrevv', avatar: null })).toEqual({
      discordUserId: '123456789012345678',
      username: 'polosrevv',
      displayName: 'polosrevv',
    });
  });

  it('rejects userinfo without a numeric snowflake id', () => {
    expect(parseDiscordUser({ username: 'x' })).toBeNull();
    expect(parseDiscordUser({ id: 'abc', username: 'x' })).toBeNull();
    expect(parseDiscordUser(null)).toBeNull();
  });
});

describe('publicOrigin', () => {
  it('prefers SITE_URL over proxy headers in production, ignoring localhost SITE_URL', () => {
    expect(
      publicOrigin({
        requestUrl: 'http://0.0.0.0:10000/auth/discord/callback',
        nodeEnv: 'production',
        siteUrl: 'https://phaleague.com/extra',
        renderUrl: 'https://pha.onrender.com',
        forwardedHost: 'evil.com',
        forwardedProto: 'http',
      }),
    ).toBe('https://phaleague.com');

    expect(
      publicOrigin({
        requestUrl: 'http://0.0.0.0:10000/auth/logout',
        nodeEnv: 'production',
        siteUrl: 'http://localhost:3000',
        renderUrl: 'https://pha.onrender.com',
      }),
    ).toBe('https://pha.onrender.com');
  });

  it('falls back to forwarded headers in production and ignores 0.0.0.0', () => {
    expect(
      publicOrigin({
        requestUrl: 'http://localhost:10000/auth/logout',
        nodeEnv: 'production',
        forwardedProto: 'https',
        forwardedHost: 'custom.example.com',
        host: '0.0.0.0:10000',
      }),
    ).toBe('https://custom.example.com');
  });

  it('preserves local dev host and port', () => {
    expect(
      publicOrigin({
        requestUrl: 'http://localhost:3001/auth/logout',
        nodeEnv: 'development',
        siteUrl: 'http://localhost:3000',
      }),
    ).toBe('http://localhost:3001');
  });
});
