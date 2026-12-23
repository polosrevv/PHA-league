// Where league data lives. Pages read through repo.ts and admin actions save through updateDB;
// neither cares which of these is in use:
//
//  - Supabase, when SUPABASE_URL and SUPABASE_SECRET_KEY are set (needed for the live site).
//  - A JSON file, data/league.json, otherwise (handy on your own computer).
//  - Memory, while tests run, so tests never touch real data.
//
// The first time, the data starts with the 18 active teams in a clean Season 1.
import fs from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import type { LeagueData } from './fake/generate';
import { needsUnsignedGameSync, syncUnsignedGamePlayers } from './mutations';
import { createInitialLeague } from './seed';
import { createSupabaseBackend, type Backend } from './supabaseBackend';

function seed(): LeagueData {
  return createInitialLeague();
}

// Data saved before a feature existed won't have its section yet; start those sections empty.
function withDefaults(data: LeagueData): LeagueData {
  data.news ??= [];
  data.awards ??= [];
  data.series ??= [];
  data.drafts ??= [];
  data.owners ??= [];
  data.admins ??= [];
  data.cards ??= [];
  data.tradeProposals ??= [];
  data.gameProposals ??= [];
  data.franchiseSettings ??= [];
  data.signOffers ??= [];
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
    if (!fs.existsSync(/*turbopackIgnore: true*/ file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(seed()));
    }
    // Re-read only when the file changed since last time.
    const mtime = fs.statSync(/*turbopackIgnore: true*/ file).mtimeMs;
    if (!cached || cached.mtime !== mtime) {
      cached = { data: JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, 'utf8')), mtime };
    }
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
      cached = { data: copy, mtime: fs.statSync(/*turbopackIgnore: true*/ file).mtimeMs };
      return result;
    },
  };
}

function pickBackend(): Backend {
  if (process.env.VITEST) return memoryBackend();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return createSupabaseBackend({ url, key, seed });
  const hosted = Boolean(process.env.VERCEL || process.env.RENDER);
  if (process.env.NODE_ENV === 'production' && hosted && !process.env.LEAGUE_DB_PATH) {
    // Hosted containers wipe local files on restart/deploy, so refuse to start silently losing data.
    const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SECRET_KEY'].filter(Boolean).join(' and ');
    throw new Error(`Set ${missing}: the live site needs a database.`);
  }
  return fileBackend();
}

let backend: Backend | null = null;
function getBackend(): Backend {
  return (backend ??= pickBackend());
}

// cache() means one page load reads the data once, even if many parts of the page ask for it.
export const readDB = cache(async (): Promise<LeagueData> => {
  const b = getBackend();
  const data = withDefaults(await b.read());
  if (!needsUnsignedGameSync(data)) return data;
  await b.update((db) => syncUnsignedGamePlayers(withDefaults(db)));
  return withDefaults(await b.read());
});

// Runs a change on the latest data and saves it. If the change throws, nothing is saved.
export function updateDB<T>(change: (db: LeagueData) => T): Promise<T> {
  return getBackend().update((db) => change(withDefaults(db)));
}
