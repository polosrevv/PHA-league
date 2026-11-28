# PHA League Website

The website for the Practical Hoops Association, a basketball league played in the Roblox game Practical.
It shows standings, schedules, box scores, player stats, playoffs and news. Admins enter games by pasting
Practical's "Export stats" text, and a Discord bot posts scores and answers slash commands.

Built with Next.js 16 (App Router) and TypeScript. Tests use Vitest.

## Run it on your computer

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # all tests
npm run lint
npm run build      # the same build the live site uses
```

Settings live in `.env.local` (never committed). Copy `.env.example` to `.env.local`; every setting is
explained there. With nothing set, the site still runs: data is saved to `data/league.json`, starting
from a sample season. Delete that file to start over.

### Trying the admin dashboard

Put these in `.env.local`, restart `npm run dev`, then go to `/account` and press
"Test login as admin":

```
DEV_LOGIN_ROBLOX_ID=1
ADMIN_ROBLOX_IDS=1
```

The test login only works in development mode on localhost. It never works on the live site.

## What admins can do (`/admin`)

| Page | What it's for |
|---|---|
| Games | Enter a result by pasting the export, record a forfeit, clear a result |
| Schedule | Add or remove the week's matchups |
| Season and playoffs | Start the playoffs, enter each series game, crown the champion, start the next season |
| Rosters | Sign (by Roblox username), trade and release players |
| Draft | Set up the season draft (rounds, snake or straight order), fill the player pool, start it, enter each pick, undo the last pick |
| Team of the Week | Pick a team for each week |
| News | Write and delete posts |
| Awards | MVP, DPOY, ROY, MIP, Sixth Man, Finals MVP |

Admins are the Roblox user ids in `ADMIN_ROBLOX_IDS`, and must have signed in with Roblox in the last 7 days.

## Going live

1. **Supabase:** create a project, run `supabase/schema.sql` in its SQL editor, then set `SUPABASE_URL`
   and `SUPABASE_SECRET_KEY`. The live site refuses to run on Render or Vercel without these.
2. **Hosting (Render or Vercel):**
   - On **Render**: create a Node Web Service with Build Command `npm ci && npm run build`, Start Command
     `npm run start`, and Health Check Path `/api/health`.
   - Set environment variables: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET` (32+ random chars),
     `ADMIN_ROBLOX_IDS`, `SITE_URL` (`https://<your-domain>`), and never set `DEV_LOGIN_ROBLOX_ID`.
3. **Roblox login:** an ID-verified account registers an OAuth app (scopes `openid profile`), adds
   `https://<site>/auth/roblox/callback` as a redirect URL, and sets `ROBLOX_CLIENT_ID`,
   `ROBLOX_CLIENT_SECRET` and `ROBLOX_REDIRECT_URI`. Only 10 users can link until Roblox reviews the
   app; the review needs a demo video plus the `/privacy` and `/terms` pages.
4. **Discord:** set `DISCORD_WEBHOOK_URL` for score posts. For slash commands, create an app, set its
   Interactions Endpoint URL to `https://<site>/api/discord`, fill in `DISCORD_APP_ID`,
   `DISCORD_PUBLIC_KEY` and `DISCORD_BOT_TOKEN`, then run
   `node --env-file=.env.local scripts/register-discord-commands.mjs`.

## Where things are

```
src/app/page.tsx                 home page (game of the week, leaders, standings, news)
src/app/(site)/...               every other page, each in its own folder
src/app/(site)/admin/actions.ts  everything admins can do (each checks admin first)
src/app/auth/...                 Roblox login, logout, test login
src/app/api/discord/route.ts     Discord slash commands
src/data/repo.ts                 how pages read data
src/data/store.ts                where data is kept (Supabase, a local file, or memory in tests)
src/data/mutations.ts            every change to league data (games, rosters, playoffs, ...)
src/lib/                         league math: stats, standings, playoffs, export parsing, auth
tests/                           Vitest tests, one file per area
docs/superpowers/                the original design and build plan
```
