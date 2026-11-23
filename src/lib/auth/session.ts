// The "who's linked" cookie. It holds the player's Roblox id and name, plus a signature
// made with a server-only secret, so nobody can edit the cookie to pretend to be someone else.
import { createHmac, timingSafeEqual } from 'node:crypto';

// issuedAt: when the cookie was made (milliseconds). Used to ask admins to sign in again weekly.
export type SessionUser = { robloxUserId: number; username: string; displayName: string; issuedAt?: number };

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}

// Makes the cookie value: "<data>.<signature>".
export function signSession(user: SessionUser, secret: string, now: number = Date.now()): string {
  const { robloxUserId, username, displayName } = user;
  const body = Buffer.from(JSON.stringify({ robloxUserId, username, displayName, iat: now, exp: now + THIRTY_DAYS })).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

// Checks the signature and expiry. Returns null for anything that doesn't check out.
export function readSession(token: string | undefined, secret: string, now: number = Date.now()): SessionUser | null {
  if (!token) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < now) return null;
    if (!Number.isInteger(data.robloxUserId)) return null;
    return {
      robloxUserId: data.robloxUserId,
      username: String(data.username),
      displayName: String(data.displayName),
      issuedAt: typeof data.iat === 'number' ? data.iat : undefined,
    };
  } catch {
    return null;
  }
}
