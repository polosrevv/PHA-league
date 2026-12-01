-- Reset the live league row in Supabase so the app re-seeds from scratch on the next page load.
-- Deploy the updated app code first, then run this in Supabase: Dashboard -> SQL Editor -> New query -> Run.
delete from public.league_state where id = 1;
