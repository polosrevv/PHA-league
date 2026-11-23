// Who may use the admin dashboard: the Roblox accounts listed in ADMIN_ROBLOX_IDS.
import type { SessionUser } from './session';

export function parseAdminIds(value: string | undefined): Set<number> {
  const ids = (value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part))
    .map(Number);
  return new Set(ids);
}

// Admin access needs a sign-in from the last 7 days, so a stolen admin cookie stops working
// within a week even though players stay linked for 30 days.
const ADMIN_SESSION_DAYS = 7;
export function adminSessionFresh(user: SessionUser, now: number = Date.now()): boolean {
  return user.issuedAt !== undefined && now - user.issuedAt <= ADMIN_SESSION_DAYS * 24 * 60 * 60 * 1000;
}

export function isAdmin(user: SessionUser | null, adminIds: Set<number>): boolean {
  return user !== null && adminIds.has(user.robloxUserId);
}

// The test login exists only while developing on your own computer, never on the live site:
// the site must be running in development mode (exactly), the id must be set, and the request
// must come to localhost. A misconfigured server (no NODE_ENV, or "staging") gets no test login.
export function devLoginAllowed(nodeEnv: string | undefined, devId: string | undefined, host: string | null): boolean {
  const hostname = (host ?? '').replace(/:\d+$/, '');
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  return nodeEnv === 'development' && typeof devId === 'string' && /^\d+$/.test(devId) && local;
}
