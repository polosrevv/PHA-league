// Step 1 of linking: send the player to roblox.com to sign in and approve.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_COOKIE, cookieOptions, redirectUrl, robloxLinkingReady } from '@/lib/auth/current';
import { challengeFor, createVerifier, randomState } from '@/lib/auth/pkce';
import { buildAuthorizeUrl, getOAuthConfig } from '@/lib/auth/robloxOAuth';

export async function GET(request: NextRequest) {
  const config = getOAuthConfig();
  if (!config || !robloxLinkingReady()) {
    return NextResponse.redirect(redirectUrl(request, '/account?error=not-set-up'));
  }

  const state = randomState();
  const verifier = createVerifier();

  // Remember the verifier and state for 10 minutes, just for this login.
  const store = await cookies();
  store.set(LOGIN_COOKIE, JSON.stringify({ state, verifier }), { ...cookieOptions, maxAge: 600 });

  return NextResponse.redirect(buildAuthorizeUrl(config, { state, challenge: challengeFor(verifier) }));
}
