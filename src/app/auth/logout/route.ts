// Unlinks the Roblox account in this browser. It's a POST (sent by a form button)
// so a link on another site can't sign people out.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, redirectUrl } from '@/lib/auth/current';

export async function POST(request: NextRequest) {
  (await cookies()).delete(SESSION_COOKIE);
  return NextResponse.redirect(redirectUrl(request, '/'), 303);
}
