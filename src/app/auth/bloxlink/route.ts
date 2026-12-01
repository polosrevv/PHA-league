// Re-checks Bloxlink for the already signed-in Discord user and updates their session cookie.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, cookieOptions, getCurrentUser, redirectUrl, sessionSecret } from '@/lib/auth/current';
import { bloxlinkReady, resolveLinkedRobloxAccount } from '@/lib/bloxlink';
import { signSession } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  const secret = sessionSecret();
  if (!user || !secret) {
    return NextResponse.redirect(redirectUrl(request, '/account'), 303);
  }
  if (!bloxlinkReady()) {
    return NextResponse.redirect(redirectUrl(request, '/account?bloxlink=not-set-up'), 303);
  }

  const bloxlink = await resolveLinkedRobloxAccount(user.discordUserId);
  const { robloxUserId: _oldId, robloxUsername: _oldName, ...baseUser } = user;
  void _oldId;
  void _oldName;
  const updated = bloxlink ? { ...baseUser, ...bloxlink } : baseUser;

  (await cookies()).set(SESSION_COOKIE, signSession(updated, secret, user.issuedAt), {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60,
  });

  return NextResponse.redirect(redirectUrl(request, `/account?bloxlink=${bloxlink ? 'linked' : 'not-found'}`), 303);
}
