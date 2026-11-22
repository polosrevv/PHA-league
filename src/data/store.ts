// Where league data lives for now: one JSON file (data/league.json) on this computer.
// The first time, it's filled with the fake season so the site has something to show.
// Later this file is the only thing swapped out for Supabase; pages and admin tools stay the same.
//
// Note: a hosted site (like Vercel) can't keep changes in a file, so this is for local use
// until the Supabase database is set up.
import fs from 'node:fs';
import path from 'node:path';
import { generateLeagueData, type LeagueData } from './fake/generate';

const FILE = process.env.LEAGUE_DB_PATH ?? path.join(process.cwd(), 'data', 'league.json');

function seed(): LeagueData {
  return generateLeagueData({ teams: 30, totalWeeks: 10, weeksPlayed: 6, seed: 1 });
}

// Files saved before a feature existed won't have its section yet; start those sections empty.
function withDefaults(data: LeagueData): LeagueData {
  data.news ??= [];
  data.awards ??= [];
  return data;
}

// Tests run against a fresh in-memory copy so they never touch the real file.
const inMemory = Boolean(process.env.VITEST);
let cache: { data: LeagueData; mtime: number } | null = null;

export function readDB(): LeagueData {
  if (inMemory) {
    cache ??= { data: seed(), mtime: 0 };
    return cache.data;
  }
  if (!fs.existsSync(FILE)) {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(seed()));
  }
  // Re-read only when the file changed since last time.
  const mtime = fs.statSync(FILE).mtimeMs;
  if (!cache || cache.mtime !== mtime) cache = { data: withDefaults(JSON.parse(fs.readFileSync(FILE, 'utf8'))), mtime };
  return cache.data;
}

// Runs a change on a copy of the data and saves it. If the change throws, nothing is saved.
export function updateDB<T>(change: (db: LeagueData) => T): T {
  const copy: LeagueData = structuredClone(readDB());
  const result = change(copy);
  if (inMemory) {
    cache = { data: copy, mtime: 0 };
  } else {
    fs.writeFileSync(FILE, JSON.stringify(copy));
    cache = { data: copy, mtime: fs.statSync(FILE).mtimeMs };
  }
  return result;
}
