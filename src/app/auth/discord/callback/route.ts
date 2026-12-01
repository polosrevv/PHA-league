// Step 2 of signing in: Discord sends the visitor back here with a one-time code.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_COOKIE, SESSION_COOKIE, cookieOptions, redirectUrl, requestOrigin, sessionSecret } from '@/lib/auth/current';
import { finishLogin, getOAuthConfig } from '@/lib/auth/discordOAuth';
import { signSession } from '@/lib/auth/session';
import { resolveLinkedRobloxAccount } from '@/lib/bloxlink';

export async function GET(request: NextRequest) {
  const back = (error: string) => NextResponse.redirect(redirectUrl(request, `/account?error=${error}`));
  const config = getOAuthConfig(requestOrigin(request));
  const secret = sessionSecret();
  if (!config || !secret) return back('not-set-up');

  const params = request.nextUrl.searchParams;
  // The visitor pressed "Cancel" on discord.com.
  if (params.get('error')) return back('cancelled');

  const store = await cookies();
  const saved = store.get(LOGIN_COOKIE)?.value;
  store.delete(LOGIN_COOKIE);

  let login: { state?: string; verifier?: string } = {};
  try {
    login = saved ? JSON.parse(saved) : {};
  } catch {
    // A broken cookie is treated like a missing one.
  }

  // The state must match what we sent, or this callback didn't start from our site.
  const code = params.get('code');
  if (!code || !login.state || !login.verifier || params.get('state') !== login.state) return back('expired');

  const user = await finishLogin(config, code, login.verifier);
  if (!user) return back('discord');

  const bloxlink = await resolveLinkedRobloxAccount(user.discordUserId);
  const sessionUser = bloxlink ? { ...user, ...bloxlink } : user;

  store.set(SESSION_COOKIE, signSession(sessionUser, secret), { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 });
  return NextResponse.redirect(redirectUrl(request, '/account?signed_in=1'));
}
