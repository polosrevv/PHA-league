// Server-side helpers for the signed-in Discord account.
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminSessionFresh, isAdmin, parseAdminIds } from './admin';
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

// The signed-in admin, or null if this visitor isn't one.
export async function getAdmin(): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  return user && isAdmin(user, parseAdminIds(process.env.ADMIN_DISCORD_IDS)) && adminSessionFresh(user) ? user : null;
}

// For admin pages and actions: sends anyone who isn't an admin to the account page.
export async function requireAdmin(): Promise<SessionUser> {
  const admin = await getAdmin();
  if (!admin) redirect('/account?error=not-admin');
  return admin;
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
