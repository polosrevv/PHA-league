// Looks up a Discord user's verified Roblox account via the Bloxlink v4 API.
// Supports both Bloxlink's free Server API (BLOXLINK_API_KEY + BLOXLINK_GUILD_ID)
// and Global API (BLOXLINK_API_KEY without a guild ID).
import { lookupRobloxUserById } from './roblox';

export type BloxlinkConfig = { apiKey: string; guildId?: string };

export type LinkedRobloxAccount = {
  robloxUserId: number;
  robloxUsername?: string;
};

const BLOXLINK_BASE = 'https://api.blox.link/v4/public';

export function getBloxlinkConfig(): BloxlinkConfig | null {
  const apiKey = process.env.BLOXLINK_API_KEY?.trim();
  if (!apiKey) return null;
  const guildId = (process.env.BLOXLINK_GUILD_ID || process.env.DISCORD_GUILD_ID)?.trim();
  if (guildId && !/^\d+$/.test(guildId)) return null;
  return { apiKey, ...(guildId ? { guildId } : {}) };
}

export function bloxlinkReady(): boolean {
  return getBloxlinkConfig() !== null;
}

export function buildBloxlinkUrl(discordUserId: string, config: BloxlinkConfig): string {
  const user = encodeURIComponent(discordUserId);
  if (config.guildId) {
    return `${BLOXLINK_BASE}/guilds/${encodeURIComponent(config.guildId)}/discord-to-roblox/${user}`;
  }
  return `${BLOXLINK_BASE}/discord-to-roblox/${user}`;
}

export function parseBloxlinkLookup(json: unknown): LinkedRobloxAccount | null {
  const body = json as {
    robloxID?: unknown;
    resolved?: { roblox?: { name?: unknown } | null } | null;
  } | null;
  if (!body) return null;

  const rawId = body.robloxID;
  let robloxUserId: number | null = null;
  if (typeof rawId === 'number') {
    robloxUserId = rawId;
  } else if (typeof rawId === 'string' && /^\d+$/.test(rawId.trim())) {
    robloxUserId = Number(rawId.trim());
  }
  if (robloxUserId === null || !Number.isSafeInteger(robloxUserId) || robloxUserId <= 0) return null;

  const resolvedName = body.resolved?.roblox?.name;
  const robloxUsername = typeof resolvedName === 'string' && resolvedName.trim() ? resolvedName.trim() : undefined;
  return { robloxUserId, ...(robloxUsername ? { robloxUsername } : {}) };
}

export async function lookupBloxlinkUser(
  discordUserId: string,
  opts?: { config?: BloxlinkConfig | null; fetch?: typeof fetch },
): Promise<LinkedRobloxAccount | null> {
  if (!/^\d+$/.test(discordUserId)) return null;
  const config = opts?.config === undefined ? getBloxlinkConfig() : opts.config;
  if (!config) return null;

  const doFetch = opts?.fetch ?? fetch;
  try {
    const res = await doFetch(buildBloxlinkUrl(discordUserId, config), {
      headers: { Authorization: config.apiKey },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return parseBloxlinkLookup(await res.json());
  } catch {
    return null;
  }
}

// Looks up the Discord user's Roblox ID from Bloxlink and fills in their current Roblox username.
export async function resolveLinkedRobloxAccount(
  discordUserId: string,
  opts?: { config?: BloxlinkConfig | null; fetch?: typeof fetch },
): Promise<LinkedRobloxAccount | null> {
  const linked = await lookupBloxlinkUser(discordUserId, opts);
  if (!linked) return null;
  const profile = await lookupRobloxUserById(linked.robloxUserId, opts?.fetch);
  if (profile) return { robloxUserId: profile.robloxUserId, robloxUsername: profile.username };
  return linked;
}
