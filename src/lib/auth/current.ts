// Server-side helpers for the signed-in Discord account.
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readDB } from '@/data/store';
import { adminSessionFresh, envAdminIds, isAdmin } from './admin';
import { getOAuthConfig } from './discordOAuth';
import { publicOrigin } from './origin';
import { readSession, type SessionUser } from './session';

export const SESSION_COOKIE = 'pha_session';
export const LOGIN_COOKIE = 'pha_login'; // holds the PKCE verifier + state during a login

// The secret used to sign the session cookie. Must be a long random string (see .env.example).
// Only while running in development mode with no secret set, a random one is made each time the
// dev server starts (so the test login works out of the box). It is never written in the code,
// so nobody can use it to forge cookies, and it's never used outside development mode.
const devSecretHolder = globalThis as typeof globalThis & { __phaDevSecret?: string };
export function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret.length >= 32 ? secret : null; // too short: refuse rather than be weak
  if (process.env.NODE_ENV !== 'development') return null;
  devSecretHolder.__phaDevSecret ??= randomBytes(32).toString('base64url');
  return devSecretHolder.__phaDevSecret;
}

// True once the league has set up "Sign in with Discord" (see .env.example).
export function discordLoginReady(fallbackOrigin?: string): boolean {
  return getOAuthConfig(fallbackOrigin) !== null && sessionSecret() !== null;
}

// The Discord account signed in on this browser, or null.
export async function getCurrentUser(): Promise<SessionUser | null> {
  // Read the cookies first, always: this tells Next.js the page depends on who's visiting,
  // so it's never saved as one static page for everyone.
  const store = await cookies();
  const secret = sessionSecret();
  if (!secret) return null;
  return readSession(store.get(SESSION_COOKIE)?.value, secret);
}

export type AdminAccess =
  | { status: 'signed-out'; inList: false }
  | { status: 'not-admin'; inList: false }
  | { status: 'stale-session'; inList: true }
  | { status: 'admin'; inList: true };

// Checks both server env vars (ADMIN_DISCORD_IDS / ADMIN_DISCORD_ID) and DB co-admins,
// plus the 7-day Discord sign-in requirement, so UI and routes can give specific feedback.
export async function getAdminAccess(user: SessionUser | null): Promise<AdminAccess> {
  if (!user) return { status: 'signed-out', inList: false };
  const ids = envAdminIds();
  if (!ids.has(user.discordUserId)) {
    try {
      for (const a of (await readDB()).admins ?? []) ids.add(a.discordUserId);
    } catch {
      // Fall back to env-configured admins if the data store cannot be read.
    }
  }
  if (!isAdmin(user, ids)) return { status: 'not-admin', inList: false };
  if (!adminSessionFresh(user)) return { status: 'stale-session', inList: true };
  return { status: 'admin', inList: true };
}

// The signed-in admin, or null if this visitor isn't one.
export async function getAdmin(): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  return (await getAdminAccess(user)).status === 'admin' ? user : null;
}

// For admin pages and actions: sends anyone who isn't an admin to the account page.
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  const access = await getAdminAccess(user);
  if (access.status === 'signed-out') redirect('/account?error=not-signed-in');
  if (access.status === 'stale-session') redirect('/account?error=stale-admin');
  if (access.status !== 'admin') redirect('/account?error=not-admin');
  return user!;
}

export const cookieOptions = {
  httpOnly: true, // page scripts can't read it
  sameSite: 'lax' as const, // still sent when Discord redirects back to us
  secure: process.env.NODE_ENV === 'production', // HTTPS only on the real site
  path: '/',
};

// Resolves the public origin for auth redirects and OAuth callbacks (safe behind Render/reverse proxies).
export function requestOrigin(request: Request): string {
  return publicOrigin({
    requestUrl: request.url,
    nodeEnv: process.env.NODE_ENV,
    siteUrl: process.env.SITE_URL,
    renderUrl: process.env.RENDER_EXTERNAL_URL,
    forwardedProto: request.headers.get('x-forwarded-proto'),
    forwardedHost: request.headers.get('x-forwarded-host'),
    host: request.headers.get('host'),
  });
}

export function redirectUrl(request: Request, path: string): URL {
  return new URL(path, requestOrigin(request));
}
