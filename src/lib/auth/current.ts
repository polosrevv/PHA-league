// Server-side helpers for the linked Roblox account.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAdmin, parseAdminIds } from './admin';
import { getOAuthConfig } from './robloxOAuth';
import { readSession, type SessionUser } from './session';

export const SESSION_COOKIE = 'pha_session';
export const LOGIN_COOKIE = 'pha_login'; // holds the PKCE verifier + state during a login

// The secret used to sign the session cookie. Must be a long random string in .env.local.
// While developing on your own computer only, a built-in secret is used if none is set,
// so the test login works out of the box. The live site always needs a real one.
const DEV_ONLY_SECRET = 'dev-only-secret-never-used-on-the-live-site-0123456789';
export function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  return process.env.NODE_ENV === 'production' ? null : DEV_ONLY_SECRET;
}

// True once the league has set up "Log in with Roblox" (see .env.example).
export function robloxLinkingReady(): boolean {
  return getOAuthConfig() !== null && sessionSecret() !== null;
}

// The Roblox account linked in this browser, or null.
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
  return isAdmin(user, parseAdminIds(process.env.ADMIN_ROBLOX_IDS)) ? user : null;
}

// For admin pages and actions: sends anyone who isn't an admin to the account page.
export async function requireAdmin(): Promise<SessionUser> {
  const admin = await getAdmin();
  if (!admin) redirect('/account?error=not-admin');
  return admin;
}

export const cookieOptions = {
  httpOnly: true, // page scripts can't read it
  sameSite: 'lax' as const, // still sent when Roblox redirects back to us
  secure: process.env.NODE_ENV === 'production', // HTTPS only on the real site
  path: '/',
};
