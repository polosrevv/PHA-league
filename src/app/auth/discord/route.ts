// Step 1 of signing in: send the visitor to discord.com to approve.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_COOKIE, cookieOptions, discordLoginReady, redirectUrl, requestOrigin } from '@/lib/auth/current';
import { buildAuthorizeUrl, getOAuthConfig } from '@/lib/auth/discordOAuth';
import { challengeFor, createVerifier, randomState } from '@/lib/auth/pkce';

export async function GET(request: NextRequest) {
  const origin = requestOrigin(request);
  const config = getOAuthConfig(origin);
  if (!config || !discordLoginReady(origin)) {
    return NextResponse.redirect(redirectUrl(request, '/account?error=not-set-up'));
  }

  const state = randomState();
  const verifier = createVerifier();

  // Remember the verifier and state for 10 minutes, just for this login.
  const store = await cookies();
  store.set(LOGIN_COOKIE, JSON.stringify({ state, verifier }), { ...cookieOptions, maxAge: 600 });

  return NextResponse.redirect(buildAuthorizeUrl(config, { state, challenge: challengeFor(verifier) }));
}
