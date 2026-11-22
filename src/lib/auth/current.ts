// Server-side helpers for the linked Roblox account.
import { cookies } from 'next/headers';
import { getOAuthConfig } from './robloxOAuth';
import { readSession, type SessionUser } from './session';

export const SESSION_COOKIE = 'pha_session';
export const LOGIN_COOKIE = 'pha_login'; // holds the PKCE verifier + state during a login

// The secret used to sign the session cookie. Must be a long random string in .env.local.
export function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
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

export const cookieOptions = {
  httpOnly: true, // page scripts can't read it
  sameSite: 'lax' as const, // still sent when Roblox redirects back to us
  secure: process.env.NODE_ENV === 'production', // HTTPS only on the real site
  path: '/',
};
