import { describe, expect, it } from 'vitest';
import { generateLeagueData, type LeagueData } from '@/data/fake/generate';
import { createSupabaseBackend } from '@/data/supabaseBackend';

// A tiny stand-in for Supabase's REST API (one league_state row with a version number),
// so the backend can be tested without a real database.
function fakeSupabase() {
  let row: { id: number; version: number; data: LeagueData } | null = null;
  let patches = 0;
  const calls: { method: string; url: string; headers: Record<string, string> }[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push({ method, url: url.toString(), headers: Object.fromEntries(new Headers(init?.headers).entries()) });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

    if (method === 'GET') return json(row ? [{ version: row.version, data: row.data }] : []);
    if (method === 'POST') {
      if (!row) row = { id: 1, ...JSON.parse(String(init?.body)) };
      return new Response(null, { status: 201 }); // return=minimal: no body, like the real API
    }
    if (method === 'PATCH') {
      patches++;
      const wanted = Number(url.searchParams.get('version')?.replace('eq.', ''));
      if (!row || row.version !== wanted) return json([]); // someone else saved first
      row = { ...row, ...JSON.parse(String(init?.body)) };
      return json([{ version: row!.version }]);
    }
    return json({ message: 'unexpected' }, 400);
  };
  return {
    fetch: fetch as typeof globalThis.fetch,
    calls,
    patches: () => patches,
    bumpVersion: () => { row!.version++; }, // simulate another admin's save
  };
}

const seed = () => generateLeagueData({ teams: 4, totalWeeks: 4, weeksPlayed: 1, seed: 9 });

describe('Supabase backend', () => {
  it('creates the league row from the seed the first time, then reads it', async () => {
    const fake = fakeSupabase();
    const backend = createSupabaseBackend({ url: 'https://x.supabase.co', key: 'sb_secret_abc', fetch: fake.fetch, seed });
    const db = await backend.read();
    expect(db.teams).toHaveLength(4);
    expect(fake.calls.some((c) => c.method === 'POST')).toBe(true);
    expect(fake.calls[0].headers.apikey).toBe('sb_secret_abc');
  });

  it('saves a change and bumps the version', async () => {
    const fake = fakeSupabase();
    const backend = createSupabaseBackend({ url: 'https://x.supabase.co', key: 'k', fetch: fake.fetch, seed });
    const result = await backend.update((db) => {
      db.teams[0].name = 'Renamed';
      return 'done';
    });
    expect(result).toBe('done');
    expect((await backend.read()).teams[0].name).toBe('Renamed');
  });

  it('retries when another save happened in between, without losing either change', async () => {
    const fake = fakeSupabase();
    const backend = createSupabaseBackend({ url: 'https://x.supabase.co', key: 'k', fetch: fake.fetch, seed });
    await backend.read();
    let first = true;
    await backend.update((db) => {
      if (first) {
        first = false;
        fake.bumpVersion(); // another admin saves while we're working
      }
      db.teams[1].name = 'Mine';
    });
    expect(fake.patches()).toBe(2); // first attempt rejected, second succeeded
    expect((await backend.read()).teams[1].name).toBe('Mine');
  });

  it('a change that throws saves nothing', async () => {
    const fake = fakeSupabase();
    const backend = createSupabaseBackend({ url: 'https://x.supabase.co', key: 'k', fetch: fake.fetch, seed });
    await expect(backend.update(() => { throw new Error('bad input'); })).rejects.toThrow('bad input');
    expect(fake.patches()).toBe(0);
  });
});
