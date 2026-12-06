// Gets Roblox avatar pictures for players from Roblox's public thumbnails API.
// If Roblox is down or a player has no avatar, callers fall back to a placeholder.

export type AvatarKind = 'avatar' | 'headshot'; // full body, or just the head

const ENDPOINT: Record<AvatarKind, { path: string; size: string }> = {
  avatar: { path: 'avatar', size: '420x420' },
  headshot: { path: 'avatar-headshot', size: '150x150' },
};

// Roblox answers { data: [{ targetId, state, imageUrl }] }. Only "Completed" ones have a usable image.
export function parseThumbnails(json: unknown): Map<number, string> {
  const map = new Map<number, string>();
  const data = (json as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return map;
  for (const item of data) {
    if (item?.state === 'Completed' && typeof item.imageUrl === 'string' && item.imageUrl) {
      map.set(item.targetId, item.imageUrl);
    }
  }
  return map;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Looks up avatar images for many players at once (Roblox allows 100 per request).
// Results are cached for an hour so pages don't hit Roblox on every visit.
export async function getAvatars(userIds: number[], kind: AvatarKind = 'headshot'): Promise<Map<number, string>> {
  const { path, size } = ENDPOINT[kind];
  const result = new Map<number, string>();
  for (const ids of chunk([...new Set(userIds)], 100)) {
    const url = `https://thumbnails.roblox.com/v1/users/${path}?userIds=${ids.join(',')}&size=${size}&format=Png&isCircular=false`;
    try {
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) continue;
      for (const [id, image] of parseThumbnails(await res.json())) result.set(id, image);
    } catch {
      // Network problem: leave these players without pictures.
    }
  }
  return result;
}

// Roblox's username lookup answers { data: [{ requestedUsername, id, name, ... }] }.
export function parseUsernamesLookup(
  json: unknown,
): Map<string, { robloxUserId: number; username: string }> {
  const map = new Map<string, { robloxUserId: number; username: string }>();
  const data = (json as { data?: { requestedUsername?: unknown; id?: unknown; name?: unknown }[] } | null)?.data;
  if (!Array.isArray(data)) return map;
  for (const item of data) {
    if (!item || typeof item.id !== 'number' || !Number.isSafeInteger(item.id) || item.id <= 0 || typeof item.name !== 'string') {
      continue;
    }
    const entry = { robloxUserId: item.id, username: item.name };
    map.set(item.name.toLowerCase(), entry);
    if (typeof item.requestedUsername === 'string' && item.requestedUsername) {
      map.set(item.requestedUsername.toLowerCase(), entry);
    }
  }
  return map;
}

export function parseUsernameLookup(json: unknown): { robloxUserId: number; username: string } | null {
  const first = (json as { data?: { id?: unknown; name?: unknown }[] } | null)?.data?.[0];
  if (!first || typeof first.id !== 'number' || typeof first.name !== 'string') return null;
  return { robloxUserId: first.id, username: first.name };
}

// Looks up many Roblox usernames in batches of 100, keyed by lowercase username.
export async function lookupRobloxUsers(
  usernames: string[],
  doFetch: typeof fetch = fetch,
): Promise<Map<string, { robloxUserId: number; username: string }>> {
  const result = new Map<string, { robloxUserId: number; username: string }>();
  const clean = [...new Set(usernames.map((u) => u.trim()).filter(Boolean))];
  for (const batch of chunk(clean, 100)) {
    try {
      const res = await doFetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: batch, excludeBannedUsers: false }),
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      for (const [k, v] of parseUsernamesLookup(await res.json())) result.set(k, v);
    } catch {
      // Network error or timeout: caller handles unresolved usernames.
    }
  }
  // Fallback for renamed/moderated placeholder accounts formatted as roblox_user_<id>.
  for (const name of clean) {
    const lower = name.toLowerCase();
    if (result.has(lower)) continue;
    const match = /^roblox_user_(\d+)$/.exec(lower);
    if (match) {
      const id = Number(match[1]);
      if (Number.isSafeInteger(id) && id > 0) result.set(lower, { robloxUserId: id, username: name });
    }
  }
  return result;
}

// Finds a Roblox account by username (capitals don't matter). Null if it doesn't exist or Roblox can't be reached.
export async function lookupRobloxUser(username: string): Promise<{ robloxUserId: number; username: string } | null> {
  const clean = username.trim();
  if (!clean) return null;
  return (await lookupRobloxUsers([clean])).get(clean.toLowerCase()) ?? null;
}

export function parseUserLookup(json: unknown): { robloxUserId: number; username: string } | null {
  const user = json as { id?: unknown; name?: unknown } | null;
  if (!user || typeof user.id !== 'number' || !Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.name !== 'string' || !user.name) {
    return null;
  }
  return { robloxUserId: user.id, username: user.name };
}

// Finds a Roblox account by numeric user id. Null if it doesn't exist or Roblox can't be reached.
export async function lookupRobloxUserById(
  userId: number,
  doFetch: typeof fetch = fetch,
): Promise<{ robloxUserId: number; username: string } | null> {
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  try {
    const res = await doFetch(`https://users.roblox.com/v1/users/${userId}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return parseUserLookup(await res.json());
  } catch {
    return null;
  }
}
