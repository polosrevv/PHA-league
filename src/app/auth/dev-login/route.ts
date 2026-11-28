// Test login for developing on your own computer: signs you in as DEV_LOGIN_ROBLOX_ID
// without going through Roblox. It refuses to work on the live site (production).
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { devLoginAllowed } from '@/lib/auth/admin';
import { SESSION_COOKIE, cookieOptions, redirectUrl, sessionSecret } from '@/lib/auth/current';
import { signSession } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  const devId = process.env.DEV_LOGIN_ROBLOX_ID;
  const secret = sessionSecret();
  if (!devLoginAllowed(process.env.NODE_ENV, devId, request.headers.get('host')) || !secret) {
    return NextResponse.redirect(redirectUrl(request, '/account'), 303);
  }
  const user = { robloxUserId: Number(devId), username: 'TestAdmin', displayName: 'Test admin' };
  (await cookies()).set(SESSION_COOKIE, signSession(user, secret), { ...cookieOptions, maxAge: 24 * 60 * 60 });
  return NextResponse.redirect(redirectUrl(request, '/admin'), 303);
}
