# XZN League Website — Design

Date: 2026-11-22
Status: draft, awaiting approval

## Intent

XZN is a competitive league for Practical, a Roblox basketball game. It runs two
fully separate leagues, **NA** and **EU**, in seasons (currently Season 1). The
league wants one website where anyone can look up player stats, rosters, team
records, the schedule and playoffs, and where league staff can keep all of that
up to date. It also wants a Discord bot so members can pull stats inside
Discord and see final scores posted automatically.

The builder (a student who knows React/TSX, CSS, Python, C++, Java and Lua, and
is newer to TypeScript) will build and maintain it, with tutoring. The code
should be plain and readable over clever.

The league pointed at aablleague.com as a reference. Take it as a guide to which
features matter, not as a look to copy. The XZN site should look **simple and
clean**.

## Goals

1. Public site: standings, schedule and scores, box scores, player stats by
   season, teams and rosters, playoff bracket, transactions log, team of the
   week, past seasons. All of it is split by league (NA / EU).
2. Admin dashboard, restricted to the league's Discord owner/staff/admin roles,
   for entering games (by pasting Practical's stats export), managing
   teams/rosters/schedule/seasons, and picking team of the week.
3. Discord bot: slash commands that read league data, admin commands to submit
   games, and an automatic final-score post (with player of the game) when a
   game is entered.
4. The first milestone is a **rough draft**: the real project with only the
   public pages, filled with fake XZN data, so the league can click through it.

## Non-goals (for now)

News, season awards, free agents, draft, draft lottery, combine, advanced stats.
They may come later and the data model shouldn't block them, but they aren't
built now.

Also out of scope: minutes-based stats (the export has no minutes), any live
connection to the Roblox game, the bot assigning Discord roles or reacting to
chat, and an "online" bot presence.

## Anti-goals (failure even if it "works")

- Stats that are silently wrong: a typo'd field name, a player whose stats
  split in two after a Roblox username change, or a score that doesn't match
  the box score.
- Manual typing as the main way to enter a game. Paste-the-export is the main
  path; manual entry is the fallback.
- A busy, over-decorated look.

## Constraints

- **Stack (decided):** Next.js (App Router) + TypeScript, Supabase (Postgres +
  Auth). The Discord bot lives **inside the Next.js app**: an HTTP interactions
  endpoint for slash commands plus a channel webhook for posts. There is no
  always-on bot process.
- **Repo:** local at `C:\dev\xzn-league` (outside OneDrive), pushed to a private
  GitHub repo.
- **Hosting:** to be decided later with the league (they're willing to pay).
  Expected: Vercel for the site, with Supabase Pro so the database doesn't pause.
- **Login:** Discord OAuth via Supabase Auth. Viewing needs no login.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **A. Next.js + Supabase, bot built into the site** | One language the builder knows (TSX), least setup, free/cheap hosting, Discord login nearly free. Depends on Supabase. The bot shows as "offline" in the member list. | **Chosen** |
| B. React + Python (FastAPI) backend + discord.py bot | Uses the builder's Python, but it's two languages and more pieces to wire and host. | Rejected |
| C. Next.js with self-built DB/auth (Prisma + Auth.js) | Full control and more learning, but much more setup before anything works. | Rejected |
| Separate always-on discord.js bot | Green "online" dot and can react to events, but costs ~$5/mo and is another thing to run. Nothing in scope needs it. | Rejected for now; easy to split out later since the command logic is shared |
| Pre-made bot (MEE6/Carl-bot/Dyno) | Can't query the league database. | Rejected |

## League structure

- Two leagues, **NA** and **EU**, completely separate: own teams, schedule,
  standings, stats leaders, playoffs and champion. They never play each other.
- Each league has **up to 30 teams** (EU has ~30 now and NA fewer). Team count
  isn't hard-coded.
- Each league has a single standings table (no conferences).
- **Seasons** are per league. Records and standings reset each season, and past
  seasons stay viewable.
- **Weekly schedule:** each week has a set of matchups.
- **Playoffs:** the top 8 by record, seeded straight from the standings,
  bracket 1v8, 4v5, 2v7, 3v6, then re-pair in bracket order (no reseeding).
  Three rounds. Series length is set per round by admins (best of 1/3/5/7).
- **Tiebreakers** (proposed, not yet confirmed by the league): head-to-head
  record, then point differential.
- **Playoff stats** are kept separate from regular-season stats.

## Stats input: Practical's export

After a game, Practical's "export stats" button gives JSON like:

```json
{
  "Home": { "<robloxUsername>": { ...stats } },
  "Away": { "<robloxUsername>": { ...stats } }
}
```

Each player's stat object has exactly these fields (all integers):
`TwosMade, TwosAttempted, ThreesMade, ThreesAttempted, FreeThrowsMade,
FreeThrowsAttempted, OffensiveRebounds, DefensiveRebounds, Assists, Steals,
Blocks, Turnovers, Fouls, PlusMinus`.

Derived values (computed, not stored as input):
- Points = 2·TwosMade + 3·ThreesMade + FreeThrowsMade
- Rebounds = OffensiveRebounds + DefensiveRebounds
- FG made/attempted = twos + threes. FG%, 3P% and FT% follow from those.
- Team score = sum of its players' points.

The export says "Home"/"Away", not team names, so the admin picks which team was
home when submitting.

## Players and identity

- Players are identified by **Roblox user ID**, not username (usernames can
  change). When an unknown username appears in an export, look up its user ID
  once through Roblox's public users API and store both. The username is shown
  and kept current.
- A player belongs to one league. If someone ever plays in both, their stats are
  separate per league.
- Rosters are tracked **per season** with join/leave dates, so a traded player's
  history stays correct.

## Permissions

- **Viewers:** everyone, no login.
- **Editors:** anyone holding the league's Discord **owner, staff or admin**
  role (role IDs configurable). Same people for both leagues.
- **Owner-only:** destructive actions (delete a season, wipe stats).
- Website: log in with Discord. Role membership is checked against the XZN
  Discord server.
- Bot: each slash command carries the member's roles, and admin commands check
  them.

## Public site pages

All pages have a NA / EU switch and a season selector (default: current season).

- **Home:** this week's games/scores, standings snapshot, team of the week,
  latest transactions.
- **Standings:** W, L, win%, games back, point differential, streak. Playoff
  line after 8th.
- **Schedule & scores:** grouped by week. Each game links to its box score.
- **Box score:** both teams' player lines, team totals, player of the game.
- **Player stats:** sortable table of per-game averages and totals, with a
  regular season / playoffs toggle.
- **Player profile:** season-by-season stats plus career totals, game log, and
  team history.
- **Teams:** list of teams. **Team page:** roster, record, schedule/results,
  team stats.
- **Playoffs:** bracket that fills in as series finish.
- **Transactions:** log of signings, releases and trades.
- **Team of the week:** current pick plus past weeks.
- **Past seasons:** final standings, stats leaders and champion per season.

## Admin dashboard

- **Submit game:** pick league, week and matchup (from the schedule) and which
  team is home. Paste the export JSON. The site shows a parsed box-score preview,
  flags usernames not on either roster and any JSON problems. The admin picks
  **player of the game** from that game's players and confirms. Saving updates
  standings and stats and triggers the Discord post.
- **Manual entry:** the same form with stat fields to fill in, for when there's
  no export.
- **Edit/delete a game** (re-runs standings; the Discord post isn't re-sent
  unless asked).
- **Teams:** create/edit (name, abbreviation, logo, colors).
- **Rosters:** sign, release or trade players. Each change writes a transaction
  automatically.
- **Schedule:** create weeks and their matchups.
- **Seasons:** start a new season, end the regular season (locks seeding and
  generates the bracket), set series lengths, and complete the season (records
  the champion).
- **Team of the week:** pick it for each week.

## Discord bot

- **Read commands** (anyone): `/stats <player>`, `/standings [league]`,
  `/schedule [league] [week]`, `/team <name>`. Replies are embeds with a link to
  the matching site page.
- **Admin commands** (role-checked): `/submitgame` (league, home team, away team,
  export JSON, player of the game). It uses the same parsing and validation as
  the dashboard, and if there are problems it replies with them and doesn't
  save.
- **Auto post:** when a game is saved (from the site or the bot), post to a
  configured channel per league: final score, week, player of the game with
  their line, and a box score link.
- Implementation: Discord interactions endpoint as a Next.js route handler
  (verifies Discord's request signature), and a webhook URL per league for posts.
  The bot application is created in the Discord Developer Portal.

## Build order

1. **Rough draft:** Next.js + TypeScript project and the public pages above,
   driven by fake XZN data that matches the real data shapes. Simple, clean
   styling. Show it to the league.
2. Supabase schema + swap fake data for real queries.
3. Discord login + role check + admin dashboard (submit game first).
4. Discord bot: auto-post webhook, then read commands, then `/submitgame`.
5. Deploy (once hosting is decided).

## Open questions for the league (don't block the rough draft)

- Tiebreaker rules (proposal: head-to-head, then point differential).
- Series length per playoff round.
- Is the existing XZN bot custom-coded (so commands could be added to it) or
  pre-made?
- Discord role IDs for owner/staff/admin, and which channels get score posts.
- Team names, logos and colors.

## Answered by the league

- **Team of the week is one team** (not a lineup of players). Admins pick one
  team per week per league.
- **Forfeits:** the game counts as a win for the non-forfeiting team and a
  loss for the other, with no box score and no stats at all. Forfeits don't
  affect point differential. Admins record one from the dashboard ("Record
  forfeit": matchup + which team forfeited). The Discord post says it was a
  forfeit.
- **No history to import:** Season 1 games haven't been played yet, so the site
  starts empty. No import tool is needed.

## Calls made during review (correct if wrong)

- **A regular-season matchup is one game.** Each weekly matchup on the
  schedule is a single game. Playoff series are their own records; their games
  are created as the series is played, and a submitted playoff game attaches to
  the active series between those two teams (dashboard and `/submitgame` both
  resolve it that way).
- **Unrostered usernames block the save.** For each flagged username, the
  admin must either link it to an existing player (e.g., they changed their
  Roblox name) or sign them to that team on the spot, which writes a
  transaction. Stats never exist without a roster entry. In `/submitgame`,
  an unrostered username is a problem: the bot replies with it and doesn't
  save.
- **The rough draft gets a free Vercel preview URL** so the league can click
  through it, so a basic deploy moves to the end of step 1. The real hosting
  decision still comes later.

## Left to the builder

Exact database schema and table names, styling details within "simple and
clean," component structure, how fake data is organized, the exact embed
layouts, and the logic for the export preview and validation messages.

## Changes after the rough draft (2026-11-22)

- **One league, not two.** The league owner asked to remove EU. There is a single league of up to 30 teams
  (NBA names, colors and official logos). URLs have no league prefix (`/standings`, not `/na/standings`).
  The start page (`/`) is the league home.
- **Players link their Roblox account** with Roblox's official OAuth 2.0 ("Log in with Roblox",
  scopes `openid profile`, authorization code flow with PKCE). The player signs in on roblox.com, so the
  site never sees their password. Viewing the site needs no account; linking lets a player claim their
  page (shown as "Verified"). The link is kept in a signed, httpOnly cookie for 30 days.
- **Setup the league must do:** an ID-verified Roblox account registers the OAuth app at
  create.roblox.com/dashboard/credentials and puts its keys in `.env.local` (see `.env.example`).
  Until Roblox reviews the app (demo video, privacy and terms URLs), only 10 users can link.
- **Not yet:** saving links in the database (so everyone sees each verified badge), and deciding whether
  admins keep Discord-role login or move to Roblox.
