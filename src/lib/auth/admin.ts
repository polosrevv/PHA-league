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

export function isAdmin(user: SessionUser | null, adminIds: Set<number>): boolean {
  return user !== null && adminIds.has(user.robloxUserId);
}

// The test login exists only while developing on your own computer, never on the live site.
export function devLoginAllowed(nodeEnv: string | undefined, devId: string | undefined): boolean {
  return nodeEnv !== 'production' && typeof devId === 'string' && /^\d+$/.test(devId);
}
