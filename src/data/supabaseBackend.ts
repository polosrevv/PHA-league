// Keeps the league in Supabase (Postgres): one row in the league_state table holds all the
// data as JSON, plus a version number. See supabase/schema.sql for the table.
//
// Saving uses the version as a lock: "save only if the version is still N". If another admin
// saved first, the save is rejected, so we reload their data, redo our change, and try again.
// That way two admins saving at the same moment never wipe out each other's work.
import type { LeagueData } from './fake/generate';

type Options = {
  url: string; // the project URL, e.g. https://abcd.supabase.co
  key: string; // the secret (service role) key; server-only, never sent to browsers
  seed: () => LeagueData; // used to fill the table the very first time
  fetch?: typeof fetch;
};

export type Backend = {
  read(): Promise<LeagueData>;
  update<T>(change: (db: LeagueData) => T): Promise<T>;
};

const MAX_TRIES = 5;

export function createSupabaseBackend({ url, key, seed, fetch: doFetch = fetch }: Options): Backend {
  const endpoint = `${url.replace(/\/$/, '')}/rest/v1/league_state`;
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  // Older-style keys are JWTs and also go in Authorization; new sb_ keys only need apikey.
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;

  async function request(path: string, init: RequestInit = {}) {
    const res = await doFetch(`${endpoint}${path}`, { ...init, headers: { ...headers, ...init.headers }, cache: 'no-store' });
    if (!res.ok) throw new Error(`Supabase said ${res.status}: ${await res.text()}`);
    // Some answers (like creating a row with return=minimal) have no body at all.
    const body = await res.text();
    return body ? JSON.parse(body) : null;
  }

  async function load(): Promise<{ version: number; data: LeagueData }> {
    const rows = await request('?id=eq.1&select=version,data');
    if (rows.length > 0) return rows[0];
    // First run: create the row. If two servers race to do this, the second one is ignored.
    await request('', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ id: 1, version: 0, data: seed() }),
    });
    const created = await request('?id=eq.1&select=version,data');
    return created[0];
  }

  return {
    async read() {
      return (await load()).data;
    },

    async update(change) {
      for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
        const { version, data } = await load();
        const result = change(data); // if this throws, nothing is saved
        const saved = await request(`?id=eq.1&version=eq.${version}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ version: version + 1, data, updated_at: new Date().toISOString() }),
        });
        if (saved.length > 0) return result;
        // Someone else saved first; loop to reload their data and redo the change on top of it.
      }
      throw new Error('The league data is busy (several saves at once). Please try again.');
    },
  };
}
