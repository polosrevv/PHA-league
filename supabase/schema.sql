-- PHA league data. Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- The whole league lives in one row as JSON. "version" goes up by one on every save; the site
-- only saves if the version hasn't changed since it read the data, so two admins saving at the
-- same moment never overwrite each other (the second one reloads and redoes its change).
create table if not exists public.league_state (
  id          integer primary key default 1 check (id = 1),  -- there is only ever one row
  version     integer not null default 0,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

-- Row Level Security on with no policies: browsers (anon/publishable key) can't read or write
-- this table at all. Only the website's server, using the secret key, can.
alter table public.league_state enable row level security;
