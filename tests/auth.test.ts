import { describe, expect, it } from 'vitest';
import { challengeFor, createVerifier, randomState } from '@/lib/auth/pkce';
import { buildAuthorizeUrl, parseUserInfo } from '@/lib/auth/robloxOAuth';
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
  const user = { robloxUserId: 156, username: 'builderman', displayName: 'Builderman' };

  it('reads back what it signed, including when it was signed', () => {
    const token = signSession(user, SECRET, NOW);
    expect(readSession(token, SECRET, NOW + 1000)).toMatchObject({ ...user, issuedAt: NOW });
  });

  it('rejects a token that was changed', () => {
    const token = signSession(user, SECRET, NOW);
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ ...user, robloxUserId: 1, exp: NOW * 2 })).toString('base64url');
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

  it('rejects junk', () => {
    expect(readSession('', SECRET, NOW)).toBeNull();
    expect(readSession('not-a-token', SECRET, NOW)).toBeNull();
    expect(readSession(undefined, SECRET, NOW)).toBeNull();
  });
});

describe('Roblox OAuth', () => {
  const config = { clientId: 'abc123', clientSecret: 'shh', redirectUri: 'http://localhost:3000/auth/roblox/callback' };

  it('builds the authorize URL with PKCE and only the scopes we need', () => {
    const url = new URL(buildAuthorizeUrl(config, { state: 'st4te', challenge: 'ch4llenge' }));
    expect(url.origin + url.pathname).toBe('https://apis.roblox.com/oauth/v1/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'abc123',
      redirect_uri: 'http://localhost:3000/auth/roblox/callback',
      scope: 'openid profile',
      response_type: 'code',
      state: 'st4te',
      code_challenge: 'ch4llenge',
      code_challenge_method: 'S256',
    });
    expect(url.toString()).not.toContain('shh'); // the secret never goes in the browser URL
  });

  it('reads the Roblox user from the userinfo response', () => {
    expect(parseUserInfo({ sub: '156', preferred_username: 'builderman', nickname: 'Builderman' })).toEqual({
      robloxUserId: 156,
      username: 'builderman',
      displayName: 'Builderman',
    });
  });

  it('rejects userinfo without a numeric user id', () => {
    expect(parseUserInfo({ preferred_username: 'x' })).toBeNull();
    expect(parseUserInfo({ sub: 'abc', preferred_username: 'x' })).toBeNull();
    expect(parseUserInfo(null)).toBeNull();
  });
});
