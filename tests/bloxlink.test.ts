import { describe, expect, it } from 'vitest';
import {
  buildBloxlinkUrl, lookupBloxlinkUser, parseBloxlinkLookup, resolveLinkedRobloxAccount,
} from '@/lib/bloxlink';

describe('Bloxlink API', () => {
  it('builds server-scoped and global lookup URLs', () => {
    expect(buildBloxlinkUrl('123456789012345678', { apiKey: 'k', guildId: '987654321098765432' })).toBe(
      'https://api.blox.link/v4/public/guilds/987654321098765432/discord-to-roblox/123456789012345678',
    );
    expect(buildBloxlinkUrl('123456789012345678', { apiKey: 'k' })).toBe(
      'https://api.blox.link/v4/public/discord-to-roblox/123456789012345678',
    );
  });

  it('parses valid string or numeric robloxID payloads and ignores invalid ones', () => {
    expect(parseBloxlinkLookup({ robloxID: '146941966' })).toEqual({ robloxUserId: 146941966 });
    expect(parseBloxlinkLookup({ robloxID: 156, resolved: { roblox: { name: 'builderman' } } })).toEqual({
      robloxUserId: 156,
      robloxUsername: 'builderman',
    });
    expect(parseBloxlinkLookup({ robloxID: '0' })).toBeNull();
    expect(parseBloxlinkLookup({ robloxID: 'not-a-number' })).toBeNull();
    expect(parseBloxlinkLookup({ error: 'Not found' })).toBeNull();
    expect(parseBloxlinkLookup(null)).toBeNull();
  });

  it('sends the Authorization header and handles unverified (404) responses safely', async () => {
    const calls: { url: string; auth: string | null }[] = [];
    const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), auth: headers.get('Authorization') });
      return new Response(JSON.stringify({ robloxID: '146941966' }), { status: 200 });
    }) as typeof fetch;

    const hit = await lookupBloxlinkUser('1140705360462745770', {
      config: { apiKey: 'blox_secret', guildId: '789699000047370261' },
      fetch: fakeFetch,
    });
    expect(hit).toEqual({ robloxUserId: 146941966 });
    expect(calls[0]).toEqual({
      url: 'https://api.blox.link/v4/public/guilds/789699000047370261/discord-to-roblox/1140705360462745770',
      auth: 'blox_secret',
    });

    const notFound = (async () => new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })) as typeof fetch;
    expect(
      await lookupBloxlinkUser('1140705360462745770', { config: { apiKey: 'blox_secret' }, fetch: notFound }),
    ).toBeNull();
  });

  it('resolves the Roblox username from Roblox Users API after Bloxlink lookup', async () => {
    const fakeFetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.startsWith('https://api.blox.link/')) {
        return new Response(JSON.stringify({ robloxID: '156' }), { status: 200 });
      }
      if (url === 'https://users.roblox.com/v1/users/156') {
        return new Response(JSON.stringify({ id: 156, name: 'builderman' }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    }) as typeof fetch;

    expect(
      await resolveLinkedRobloxAccount('1140705360462745770', {
        config: { apiKey: 'blox_secret', guildId: '789699000047370261' },
        fetch: fakeFetch,
      }),
    ).toEqual({ robloxUserId: 156, robloxUsername: 'builderman' });
  });

  it('still returns robloxUserId if the Roblox username lookup fails', async () => {
    const fakeFetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.startsWith('https://api.blox.link/')) {
        return new Response(JSON.stringify({ robloxID: '156' }), { status: 200 });
      }
      return new Response(null, { status: 500 });
    }) as typeof fetch;

    expect(
      await resolveLinkedRobloxAccount('1140705360462745770', {
        config: { apiKey: 'blox_secret', guildId: '789699000047370261' },
        fetch: fakeFetch,
      }),
    ).toEqual({ robloxUserId: 156 });
  });
});
