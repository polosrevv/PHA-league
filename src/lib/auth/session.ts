// The signed session cookie. It holds the signed-in Discord user's id and name, plus a signature
// made with a server-only secret, so nobody can edit the cookie to pretend to be someone else.
import { createHmac, timingSafeEqual } from 'node:crypto';

// issuedAt: when the cookie was made (milliseconds). Used to ask admins to sign in again weekly.
export type SessionUser = {
  discordUserId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  issuedAt?: number;
};

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const DISCORD_CDN_PREFIX = 'https://cdn.discordapp.com/';

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}

// Makes the cookie value: "<data>.<signature>".
export function signSession(user: SessionUser, secret: string, now: number = Date.now()): string {
  const { discordUserId, username, displayName, avatarUrl } = user;
  const payload = {
    discordUserId,
    username,
    displayName,
    ...(avatarUrl && avatarUrl.startsWith(DISCORD_CDN_PREFIX) ? { avatarUrl } : {}),
    iat: now,
    exp: now + THIRTY_DAYS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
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
    if (typeof data.discordUserId !== 'string' || !/^\d+$/.test(data.discordUserId)) return null;
    const avatarUrl =
      typeof data.avatarUrl === 'string' && data.avatarUrl.startsWith(DISCORD_CDN_PREFIX) ? data.avatarUrl : undefined;
    return {
      discordUserId: data.discordUserId,
      username: String(data.username),
      displayName: String(data.displayName),
      ...(avatarUrl ? { avatarUrl } : {}),
      issuedAt: typeof data.iat === 'number' ? data.iat : undefined,
    };
  } catch {
    return null;
  }
}
