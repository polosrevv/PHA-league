// Who may use the admin dashboard: Discord user ids listed in ADMIN_DISCORD_IDS (env)
// or added by an existing admin in Admin -> Owners & admins.
// Kept as strings because 18-digit Discord snowflake ids exceed JavaScript's safe integer range.
import type { SessionUser } from './session';

// Accepts raw digits, surrounding quotes, or Discord mentions like <@123456> / <@!123456>.
export function normalizeDiscordId(value: string): string | null {
  const unquoted = value.trim().replace(/^["']+|["']+$/g, '').trim();
  const mention = /^<@!?(\d+)>$/.exec(unquoted);
  const candidate = mention ? mention[1] : unquoted;
  return /^\d+$/.test(candidate) ? candidate : null;
}

export function parseAdminIds(...values: (string | undefined)[]): Set<string> {
  const ids: string[] = [];
  for (const value of values) {
    if (!value) continue;
    for (const part of value.split(/[\s,;]+/)) {
      const normalized = normalizeDiscordId(part);
      if (normalized) ids.push(normalized);
    }
  }
  return new Set(ids);
}

export function envAdminIds(env: NodeJS.ProcessEnv = process.env): Set<string> {
  return parseAdminIds(env.ADMIN_DISCORD_IDS, env.ADMIN_DISCORD_ID, env.ADMIN_IDS);
}

// Admin access needs a sign-in from the last 7 days, so a stolen admin cookie stops working
// within a week even though sessions last 30 days.
const ADMIN_SESSION_DAYS = 7;
export function adminSessionFresh(user: SessionUser, now: number = Date.now()): boolean {
  return user.issuedAt !== undefined && now - user.issuedAt <= ADMIN_SESSION_DAYS * 24 * 60 * 60 * 1000;
}

export function isAdmin(user: SessionUser | null, adminIds: Set<string>): boolean {
  return user !== null && adminIds.has(user.discordUserId);
}

// The test login exists only while developing on your own computer, never on the live site:
// the site must be running in development mode (exactly), the id must be set, and the request
// must come to localhost. A misconfigured server (no NODE_ENV, or "staging") gets no test login.
export function devLoginAllowed(nodeEnv: string | undefined, devId: string | undefined, host: string | null): boolean {
  const hostname = (host ?? '').replace(/:\d+$/, '');
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  return nodeEnv === 'development' && typeof devId === 'string' && /^\d+$/.test(devId) && local;
}
