// Where league data lives. Pages read through repo.ts and admin actions save through updateDB;
// neither cares which of these is in use:
//
//  - Supabase, when SUPABASE_URL and SUPABASE_SECRET_KEY are set (needed for the live site).
//  - A JSON file, data/league.json, otherwise (handy on your own computer).
//  - Memory, while tests run, so tests never touch real data.
//
// The first time, the data starts as the sample season so the site has something to show.
import fs from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { generateLeagueData, type LeagueData } from './fake/generate';
import { createSupabaseBackend, type Backend } from './supabaseBackend';

function seed(): LeagueData {
  return generateLeagueData({ teams: 30, totalWeeks: 10, weeksPlayed: 6, seed: 1 });
}

// Data saved before a feature existed won't have its section yet; start those sections empty.
function withDefaults(data: LeagueData): LeagueData {
  data.news ??= [];
  data.awards ??= [];
  data.series ??= [];
  data.drafts ??= [];
  return data;
}

function memoryBackend(): Backend {
  let data = seed();
  return {
    async read() {
      return data;
    },
    async update(change) {
      const copy = structuredClone(data);
      const result = change(copy);
      data = copy;
      return result;
    },
  };
}

function fileBackend(): Backend {
  const file = process.env.LEAGUE_DB_PATH ?? path.join(process.cwd(), 'data', 'league.json');
  let cached: { data: LeagueData; mtime: number } | null = null;
  const read = () => {
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(seed()));
    }
    // Re-read only when the file changed since last time.
    const mtime = fs.statSync(file).mtimeMs;
    if (!cached || cached.mtime !== mtime) cached = { data: JSON.parse(fs.readFileSync(file, 'utf8')), mtime };
    return cached.data;
  };
  return {
    async read() {
      return read();
    },
    async update(change) {
      const copy = structuredClone(read());
      const result = change(copy);
      fs.writeFileSync(file, JSON.stringify(copy));
      return result;
    },
  };
}

function pickBackend(): Backend {
  if (process.env.VITEST) return memoryBackend();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return createSupabaseBackend({ url, key, seed });
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL) {
    // A hosted site can't keep changes in a file, so refuse to start silently losing them.
    throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY: the live site needs a database.');
  }
  return fileBackend();
}

const backend = pickBackend();

// cache() means one page load reads the data once, even if many parts of the page ask for it.
export const readDB = cache(async (): Promise<LeagueData> => withDefaults(await backend.read()));

// Runs a change on the latest data and saves it. If the change throws, nothing is saved.
export function updateDB<T>(change: (db: LeagueData) => T): Promise<T> {
  return backend.update((db) => change(withDefaults(db)));
}
