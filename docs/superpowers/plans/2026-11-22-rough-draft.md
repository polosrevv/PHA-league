# PHA League Site — Rough Draft Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clickable Next.js + TypeScript site with every public page from the spec, filled with deterministic fake data, that the league can open from a Vercel preview link.

**Architecture:** Pages read data only through async functions in `src/data/repo.ts`. For now those are backed by an in-memory fake data generator; milestone 2 swaps them for Supabase queries without touching the pages. All league math (points, standings, tiebreakers, seeding, export parsing) lives as pure functions in `src/lib/` with Vitest tests. The URL carries the league (`/na/...`, `/eu/...`) and the season (`?season=1`).

**Tech Stack:** Next.js 16 (App Router, Server Components), TypeScript, plain CSS (global tokens + CSS Modules, no Tailwind), Vitest. Node 24 / npm 11.

**Spec:** `docs/superpowers/specs/2026-11-22-xzn-league-site-design.md`

## Global Constraints

- The league name comes from one config file: `src/config/league.ts`. Display name `PHA`, full name `Practical Hoops Association`. Never hard-code the name elsewhere (the user hasn't confirmed PHA vs XZN yet).
- Brand colors are from the logo: deep purple `#2a0a4a`, purple `#4b1d7a`, gold `#f5c518`, red `#d7263d`, white. Look: **simple and clean**, readable tables, little decoration. Light and dark themes via `prefers-color-scheme`.
- Leagues: `na` and `eu`, fully separate. Up to 30 teams each; team count never hard-coded.
- Stat field names are exactly Practical's: `TwosMade, TwosAttempted, ThreesMade, ThreesAttempted, FreeThrowsMade, FreeThrowsAttempted, OffensiveRebounds, DefensiveRebounds, Assists, Steals, Blocks, Turnovers, Fouls, PlusMinus`.
- Points = 2·TwosMade + 3·ThreesMade + FreeThrowsMade. Team score = sum of its players' points.
- Playoffs: top 8 by record; first round 1v8, 4v5, 2v7, 3v6; no reseeding.
- Tiebreakers: head-to-head win% among the tied teams, then point differential, then team name A→Z (stable fallback, builder's call).
- Forfeits: W/L only, no box score, no player stats, excluded from point differential.
- Missing percentages (0 attempts) and win% with 0 games render as `—`, never `NaN` or `0.0`.
- Code is for a student newer to TypeScript: plain, readable, short functions, a one-line comment on anything non-obvious. No clever generics.
- Project lives at `C:\dev\xzn-league` (outside OneDrive).

## Review Focus

1. **Tied records:** two or three teams with the same W-L must order by head-to-head, then point diff — never by array order. (Task 4 test: `breaks a two-way tie by head-to-head`, `breaks a three-way tie by point differential when head-to-head is even`.)
2. **Forfeits everywhere:** a forfeit game counts in W/L and streak but not point diff, has no box-score page content, and a player's games-played doesn't include it. (Task 4 test: `forfeit counts as W/L but not in point differential`. Task 6 test: `forfeit games have no stat lines`. Task 9 box score page shows a "Forfeit — no stats" message.)
3. **Zero data:** a team with no games, a player with 0 three-point attempts, and a league with no finished seasons must render `—` / an empty state, not crash. (Task 2 test: `pct returns null with zero attempts`. Task 4 test: `team with no games has pct null`. Task 11 past seasons page has an empty state.)
4. **Mid-season trade:** a player's stats stay with the team they were on for each game, and only their current team's roster lists them. (Task 6 fake data includes at least one trade per league. Task 6 test: `every stat line's team matches the player's roster entry for that week`.)
5. **Bad URLs:** `/xx`, `/na/games/nope`, `/na/players/nope`, `/na/teams/nope` and `?season=99` return the 404 page. (Task 7 for league slug; Tasks 9–10 call `notFound()` when a repo lookup returns `null`.)

---

## File Structure

```
src/
  config/league.ts           league name, leagues list, colors, playoff size
  lib/types.ts               domain types (mirror the future DB tables)
  lib/stats.ts               points, rebounds, pct, sums, per-game averages
  lib/format.ts              number/percent/record formatting ('—' for null)
  lib/exportParser.ts        parse + validate Practical's export JSON
  lib/standings.ts           standings rows, streaks, games back, tiebreakers
  lib/playoffs.ts            seeding + bracket shape
  data/fake/random.ts        seeded RNG
  data/fake/names.ts         placeholder team/player name lists
  data/fake/generate.ts      builds a full LeagueData for one league
  data/repo.ts               async read functions the pages use
  app/layout.tsx, globals.css, page.tsx (redirect to /na), not-found.tsx
  app/[league]/layout.tsx    header, league switch, nav; validates slug
  app/[league]/page.tsx      home
  app/[league]/standings/page.tsx
  app/[league]/schedule/page.tsx
  app/[league]/games/[gameId]/page.tsx
  app/[league]/players/page.tsx (+ PlayerTable.tsx client component)
  app/[league]/players/[playerId]/page.tsx
  app/[league]/teams/page.tsx, teams/[teamId]/page.tsx
  app/[league]/playoffs/page.tsx
  app/[league]/transactions/page.tsx
  app/[league]/totw/page.tsx
  app/[league]/seasons/page.tsx
  components/                SeasonSelect, StandingsTable, GameCard, BoxScoreTable, Bracket
tests/                       Vitest files, one per lib module + fake data
tests/fixtures/sample-export.json   the user's real 1v1 export
public/logo.png              league logo
```

---

### Task 1: Scaffold the project

**Files:**
- Create: the Next.js app in `C:\dev\xzn-league` (the folder already holds `docs/`), `src/config/league.ts`, `vitest.config.ts`, `tests/config.test.ts`, `public/logo.png`

**Interfaces:**
- Produces:
  ```ts
  export type LeagueId = 'na' | 'eu';
  export const LEAGUE = { shortName: 'PHA', fullName: 'Practical Hoops Association' };
  export const LEAGUES: { id: LeagueId; label: string }[] = [{ id: 'na', label: 'NA' }, { id: 'eu', label: 'EU' }];
  export const PLAYOFF_TEAMS = 8;
  export function isLeagueId(value: string): value is LeagueId;
  ```

- [ ] **Step 1:** Create the app in a temp folder and move it in (create-next-app refuses non-empty folders): from `C:\dev`, run `npx create-next-app@latest xzn-tmp --ts --eslint --app --src-dir --no-tailwind --import-alias "@/*" --use-npm --yes`, then move everything from `xzn-tmp` into `xzn-league` and delete `xzn-tmp`. Expected: `npm run dev` serves the starter page.
- [ ] **Step 2:** `npm i -D vitest`, add `vitest.config.ts` with the `@` alias pointing at `src`, add script `"test": "vitest run"`.
- [ ] **Step 3: Write the failing test** `tests/config.test.ts`: `isLeagueId('na')` and `isLeagueId('eu')` are true; `isLeagueId('xx')` and `isLeagueId('NA')` are false; `LEAGUES.map(l => l.id)` equals `['na', 'eu']`.
- [ ] **Step 4:** `npm test` → FAIL (module not found).
- [ ] **Step 5:** Implement `src/config/league.ts` per Interfaces. Copy the logo from `C:\Users\Polos\AppData\Local\Temp\claude\4f775dbfb4b32712\1cc161ce-8e0d-4844-b0de-5769f07facc0\images\1.png` to `public/logo.png`.
- [ ] **Step 6:** `npm test` → PASS.
- [ ] **Step 7:** `git init`, make sure `.gitignore` covers `node_modules`, `.next`, `.env*`, then commit: `chore: scaffold Next.js app with Vitest and league config`.

### Task 2: Types, stat math, formatting

**Files:**
- Create: `src/lib/types.ts`, `src/lib/stats.ts`, `src/lib/format.ts`, `tests/stats.test.ts`, `tests/format.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type StatLine = { TwosMade: number; TwosAttempted: number; ThreesMade: number; ThreesAttempted: number;
    FreeThrowsMade: number; FreeThrowsAttempted: number; OffensiveRebounds: number; DefensiveRebounds: number;
    Assists: number; Steals: number; Blocks: number; Turnovers: number; Fouls: number; PlusMinus: number };
  export const STAT_FIELDS: (keyof StatLine)[];   // the 14 names, in the order above
  export type Team = { id: string; leagueId: LeagueId; name: string; abbrev: string; color: string };
  export type Player = { id: string; leagueId: LeagueId; robloxUserId: number; username: string };
  export type Season = { id: string; leagueId: LeagueId; number: number; status: 'regular' | 'playoffs' | 'complete';
    totalWeeks: number; currentWeek: number; championTeamId: string | null };
  export type RosterEntry = { seasonId: string; teamId: string; playerId: string; fromWeek: number; toWeek: number | null };
  export type Game = { id: string; seasonId: string; week: number; phase: 'regular' | 'playoffs';
    homeTeamId: string; awayTeamId: string; status: 'scheduled' | 'final' | 'forfeit';
    homeScore: number | null; awayScore: number | null; forfeitTeamId: string | null; potgPlayerId: string | null };
  export type PlayerGameStats = { gameId: string; playerId: string; teamId: string; stats: StatLine };
  export type Transaction = { id: string; seasonId: string; week: number; type: 'sign' | 'release' | 'trade';
    playerId: string; fromTeamId: string | null; toTeamId: string | null };
  export type TeamOfTheWeek = { seasonId: string; week: number; teamId: string };
  ```
- Produces (`stats.ts`): `points(s: StatLine): number`, `rebounds(s): number`, `fgMade(s): number`, `fgAttempted(s): number`, `pct(made: number, attempted: number): number | null` (0–100), `emptyLine(): StatLine`, `sumLines(lines: StatLine[]): StatLine`, `teamScore(lines: StatLine[]): number`, `perGame(lines: StatLine[]): { gp: number; ppg: number; rpg: number; apg: number; spg: number; bpg: number; tpg: number; fgPct: number | null; threePct: number | null; ftPct: number | null }`
- Produces (`format.ts`): `fmtPct(v: number | null): string` (one decimal, `—` for null), `fmtAvg(v: number): string` (one decimal), `fmtWinPct(v: number | null): string` (`.667` style, `—` for null), `fmtRecord(w: number, l: number): string` (`"7-3"`), `fmtPlusMinus(v: number): string` (`"+4"`, `"0"`, `"-2"`)

- [ ] **Step 1: Write failing tests.** `stats.test.ts` uses a line with TwosMade 4, ThreesMade 3, FreeThrowsMade 2 → `points` 19; ORB 2 + DRB 5 → `rebounds` 7; `pct(0, 0)` → `null`; `pct(1, 4)` → `25`; `sumLines` of two lines adds every one of the 14 fields; `perGame([])` has `gp` 0 and `ppg` 0 and null percents; `perGame` of two lines (19 and 7 points) → `ppg` 13. `format.test.ts`: `fmtPct(null)` → `'—'`, `fmtPct(41.237)` → `'41.2'`, `fmtWinPct(2/3)` → `'.667'`, `fmtWinPct(1)` → `'1.000'`, `fmtWinPct(null)` → `'—'`, `fmtPlusMinus(4)` → `'+4'`, `fmtPlusMinus(-2)` → `'-2'`, `fmtPlusMinus(0)` → `'0'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement the three files per Interfaces.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add domain types, stat math and formatting`.

### Task 3: Export parser

**Files:**
- Create: `src/lib/exportParser.ts`, `tests/exportParser.test.ts`, `tests/fixtures/sample-export.json`

**Interfaces:**
- Consumes: `StatLine`, `STAT_FIELDS` (Task 2)
- Produces:
  ```ts
  export type ParsedExport = { home: Record<string, StatLine>; away: Record<string, StatLine> };
  export type ParseResult = { ok: true; data: ParsedExport } | { ok: false; errors: string[] };
  export function parseExport(text: string): ParseResult;
  ```

The fixture is the user's real export, verbatim:
```json
{"Home":{"thatcanadian11":{"ThreesAttempted":1,"OffensiveRebounds":0,"Fouls":0,"TwosMade":0,"Assists":0,"FreeThrowsAttempted":0,"FreeThrowsMade":0,"Blocks":0,"Steals":0,"PlusMinus":1,"TwosAttempted":0,"Turnovers":1,"DefensiveRebounds":0,"ThreesMade":1}},"Away":{"Jeffplaysrobloxsz":{"ThreesAttempted":0,"OffensiveRebounds":0,"Fouls":0,"TwosMade":1,"Assists":0,"FreeThrowsAttempted":0,"FreeThrowsMade":0,"Blocks":0,"Steals":0,"PlusMinus":-1,"TwosAttempted":1,"Turnovers":0,"DefensiveRebounds":0,"ThreesMade":0}}}
```

- [ ] **Step 1: Write failing tests:** the fixture parses `ok: true`, `points(data.home.thatcanadian11)` → 3, `points(data.away.Jeffplaysrobloxsz)` → 2. Errors (each `ok: false`, `errors` contains a message mentioning the listed word): `'not json'` → `JSON`; `{}` → `Home`; a player missing `Assists` → `Assists` and the username; `"Steals": 1.5` → `Steals`; `"Steals": "2"` → `Steals`; `TwosMade` 3 with `TwosAttempted` 2 → `TwosAttempted` (made > attempted). Unknown extra fields are ignored and don't error. Leading/trailing whitespace around the JSON is accepted.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `parseExport`. Collect every error rather than stopping at the first, so an admin sees them all at once.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: parse and validate Practical stat exports`.

### Task 4: Standings and tiebreakers

**Files:**
- Create: `src/lib/standings.ts`, `tests/standings.test.ts`

**Interfaces:**
- Consumes: `Team`, `Game` (Task 2)
- Produces:
  ```ts
  export type StandingRow = { teamId: string; rank: number; wins: number; losses: number; pct: number | null;
    gamesBack: number; pointsFor: number; pointsAgainst: number; diff: number; streak: string };
  export function computeStandings(teams: Team[], games: Game[]): StandingRow[];
  ```
  Only `phase: 'regular'` games with status `final` or `forfeit` count. `streak` is like `"W3"` / `"L1"`, `""` with no games (ordered by week). `gamesBack` = ((leaderW − W) + (L − leaderL)) / 2, leader is 0.

- [ ] **Step 1: Write failing tests** with small hand-built teams/games: `orders teams by win pct`; `team with no games has pct null and sorts last`; `forfeit counts as W/L but not in point differential`; `scheduled and playoff games are ignored`; `breaks a two-way tie by head-to-head`; `breaks a three-way tie by point differential when head-to-head is even`; `falls back to team name when everything is equal`; `computes games back` (10-2 leader, 8-4 team → 2); `computes streak from most recent games`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Tie handling: group teams by equal pct, then sort each group by head-to-head win% counting only games between teams in that group, then diff, then name.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: compute standings with tiebreakers`.

### Task 5: Playoff seeding and bracket

**Files:**
- Create: `src/lib/playoffs.ts`, `tests/playoffs.test.ts`

**Interfaces:**
- Consumes: `StandingRow` (Task 4), `PLAYOFF_TEAMS` (Task 1)
- Produces:
  ```ts
  export type BracketSlot = { seed: number; teamId: string } | null;   // null = TBD
  export type BracketMatchup = { top: BracketSlot; bottom: BracketSlot };
  export type Bracket = { rounds: { name: string; matchups: BracketMatchup[] }[] };
  export function seedTeams(standings: StandingRow[], count?: number): string[];   // teamIds in seed order
  export function buildBracket(seeds: string[]): Bracket;
  ```
  Round names: `Quarterfinals`, `Semifinals`, `Final`. Quarterfinal order top-to-bottom: 1v8, 4v5, 2v7, 3v6. Later rounds are all-null slots (rough draft has no playoff results yet).

- [ ] **Step 1: Write failing tests:** `seedTeams` takes the first 8 of standings order; with 12 teams returns 8 ids; `buildBracket` of 8 seeds → quarterfinal seeds `[1,8]`, `[4,5]`, `[2,7]`, `[3,6]`, semifinals has 2 matchups, final has 1; `buildBracket` with only 6 seeds → seeds 7 and 8 slots are `null` (TBD), no crash.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: playoff seeding and bracket shape`.

### Task 6: Fake data and the repo layer

**Files:**
- Create: `src/data/fake/random.ts`, `src/data/fake/names.ts`, `src/data/fake/generate.ts`, `src/data/repo.ts`, `tests/fakeData.test.ts`

**Interfaces:**
- Consumes: all types (Task 2), `points`/`teamScore` (Task 2)
- Produces:
  ```ts
  // generate.ts
  export type LeagueData = { teams: Team[]; players: Player[]; seasons: Season[]; roster: RosterEntry[];
    games: Game[]; stats: PlayerGameStats[]; transactions: Transaction[]; totw: TeamOfTheWeek[] };
  export function generateLeagueData(leagueId: LeagueId, opts: { teams: number; totalWeeks: number;
    weeksPlayed: number; seed: number }): LeagueData;

  // repo.ts — every function async; returns null when not found (pages call notFound())
  export async function getSeason(league: LeagueId, seasonNumber?: number): Promise<Season | null>; // default: latest
  export async function getSeasons(league: LeagueId): Promise<Season[]>;
  export async function getTeams(league: LeagueId): Promise<Team[]>;
  export async function getTeam(league: LeagueId, teamId: string): Promise<Team | null>;
  export async function getPlayers(league: LeagueId): Promise<Player[]>;
  export async function getPlayer(league: LeagueId, playerId: string): Promise<Player | null>;
  export async function getGames(seasonId: string): Promise<Game[]>;
  export async function getGame(league: LeagueId, gameId: string): Promise<Game | null>;
  export async function getGameStats(gameId: string): Promise<PlayerGameStats[]>;
  export async function getSeasonStats(seasonId: string): Promise<PlayerGameStats[]>;
  export async function getRoster(seasonId: string): Promise<RosterEntry[]>;
  export async function getTransactions(seasonId: string): Promise<Transaction[]>;
  export async function getTeamsOfTheWeek(seasonId: string): Promise<TeamOfTheWeek[]>;
  ```
  Repo data: NA = 12 teams, EU = 30 teams, `totalWeeks: 10`, `weeksPlayed: 6`, one Season 1 per league with status `regular`, `currentWeek: 7`. IDs are readable slugs (`na-team-3`, `eu-player-41`, `na-s1-w2-g4`).

Generator rules: 6 players per team (5 starters + 1 bench); each team plays at most one game per week (round-robin rotation, odd team count gets a bye); roughly 1 in 30 played games is a forfeit; stat lines are believable (each player 0–25 points, FTM ≤ FTA, made ≤ attempted); a game's `homeScore`/`awayScore` = `teamScore` of that team's lines, re-rolling a line on a tie so no final is tied; `potgPlayerId` = highest points on the winning team; at least one trade per league (player changes team mid-season, roster entries close/open with `fromWeek`/`toWeek`, a `trade` transaction is written); a few `sign`/`release` transactions; one TOTW per played week. Same seed → identical output.

- [ ] **Step 1: Write failing tests** on `generateLeagueData('na', { teams: 12, totalWeeks: 10, weeksPlayed: 6, seed: 1 })`: `is deterministic for a seed` (deep-equal two runs); `no team plays twice in a week`; `every final game's scores equal the sum of its stat lines' points`; `no final game is tied`; `forfeit games have no stat lines` and null scores; `every stat line's team matches the player's roster entry for that week`; `includes at least one trade transaction`; `weeks 7-10 are scheduled with no stats`; `each team has 6 players at week 1`. Also run once with `teams: 30` and assert `no team plays twice in a week`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `random.ts` (small seeded PRNG such as mulberry32), `names.ts` (placeholder city + mascot lists and Roblox-style usernames; mark them clearly as fake), `generate.ts`, then `repo.ts` (builds both leagues once at module load and filters).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: deterministic fake league data behind a repo layer`.

### Task 7: Site shell

**Files:**
- Create: `src/app/globals.css` (replace starter), `src/app/layout.tsx` (replace), `src/app/page.tsx` (replace), `src/app/not-found.tsx`, `src/app/[league]/layout.tsx`, `src/app/[league]/layout.module.css`, `src/components/SeasonSelect.tsx`
- Delete: starter `page.module.css` and starter assets

**Interfaces:**
- Consumes: `LEAGUE`, `LEAGUES`, `isLeagueId` (Task 1), `getSeasons` (Task 6)
- Produces: page convention for Tasks 8–11. Each page is `export default async function Page(props: PageProps<'/[league]/...'>)`, awaits `props.params` and `props.searchParams`, calls `notFound()` if `!isLeagueId(league)`, and resolves the season with `getSeason(league, Number(searchParams.season) || undefined)`, calling `notFound()` on `null`. `SeasonSelect` is a client component `({ seasons: { number: number }[]; current: number })` that updates `?season=` on change.

- [ ] **Step 1:** `globals.css`: color tokens on `:root` (brand colors from Global Constraints plus `--bg`, `--surface`, `--text`, `--muted`, `--line`), dark values under `@media (prefers-color-scheme: dark)`, base table styles (zebra rows, right-aligned numbers, `font-variant-numeric: tabular-nums`), and a 16px side gutter at phone width with no horizontal page scroll (wide tables scroll inside their own wrapper).
- [ ] **Step 2:** Root `layout.tsx` sets `<title>` from `LEAGUE.shortName` and loads one Google font via `next/font` (builder's pick, a clean sans). `page.tsx` calls `redirect('/na')`. `not-found.tsx` is a simple "Page not found" with a link home.
- [ ] **Step 3:** `[league]/layout.tsx`: `notFound()` for bad slugs. Header has the logo (`next/image`, `public/logo.png`), `LEAGUE.shortName`, an NA/EU switch that keeps the current sub-path, and nav links: Home, Standings, Schedule, Players, Teams, Playoffs, Transactions, Team of the Week, Seasons. The nav collapses to a horizontal scroll row on phones.
- [ ] **Step 4: Verify:** `npm run build` succeeds. `npm run dev`: `/` redirects to `/na`, `/eu` shows the EU switch active, `/xx` shows the 404 page, and the layout has no horizontal scroll at 375px width.
- [ ] **Step 5:** Commit `feat: site shell with league switch and navigation`.

### Task 8: Home, standings, schedule

**Files:**
- Create: `src/app/[league]/page.tsx`, `src/app/[league]/standings/page.tsx`, `src/app/[league]/schedule/page.tsx`, `src/components/StandingsTable.tsx`, `src/components/GameCard.tsx` (+ CSS Modules as needed)

**Interfaces:**
- Consumes: repo (Task 6), `computeStandings` (Task 4), formatters (Task 2)
- Produces: `StandingsTable({ rows: StandingRow[]; teams: Team[]; league: LeagueId; limit?: number; playoffLine?: number })`, `GameCard({ game: Game; home: Team; away: Team; league: LeagueId })` (shows score or "Forfeit", or "Week N" when scheduled; links to `/[league]/games/[id]` when final)

- [ ] **Step 1:** Standings page: full table (Rank, Team, W, L, PCT, GB, PF, PA, DIFF, STRK) with a visible line under 8th labeled "Playoff line". Team names link to team pages.
- [ ] **Step 2:** Schedule page: weeks in order, each a heading with its `GameCard`s. The current week is marked and scrolled into view.
- [ ] **Step 3:** Home: this week's games (`currentWeek`), last week's results, top 8 standings via `StandingsTable limit={8}`, latest TOTW, latest 5 transactions.
- [ ] **Step 4: Verify:** `npm run build` succeeds. Dev check: NA standings shows 12 rows and EU shows 30, the playoff line sits after row 8, forfeit games read "Forfeit" on the schedule, and win% shows `.xxx`.
- [ ] **Step 5:** Commit `feat: home, standings and schedule pages`.

### Task 9: Box score and player stats

**Files:**
- Create: `src/app/[league]/games/[gameId]/page.tsx`, `src/components/BoxScoreTable.tsx`, `src/app/[league]/players/page.tsx`, `src/app/[league]/players/PlayerTable.tsx` (client), `src/app/[league]/players/[playerId]/page.tsx`

**Interfaces:**
- Consumes: repo, `points`, `rebounds`, `fgMade`, `fgAttempted`, `pct`, `perGame`, `sumLines` (Task 2)
- Produces: `BoxScoreTable({ lines: PlayerGameStats[]; players: Player[]; team: Team; league: LeagueId })`, with columns PTS, REB (ORB/DRB), AST, STL, BLK, TO, PF, FG, 3P, FT, +/− and a totals row.

- [ ] **Step 1:** Box score: header with both teams and the final score, "Player of the Game" callout with their line, then one `BoxScoreTable` per team. A forfeit shows "Forfeit — no stats recorded" in place of tables. `notFound()` for an unknown game.
- [ ] **Step 2:** Players page: per-game averages table for the season (Player, Team, GP, PPG, RPG, APG, SPG, BPG, TOV, FG%, 3P%, FT%), sortable by clicking headers (client component, default sort PPG desc). Phase toggle `?phase=regular|playoffs` (playoffs shows an empty state in the draft). A player's team = their current roster entry.
- [ ] **Step 3:** Player profile: username, current team, season averages and totals, game log (week, opponent, result, full line, link to box score), and team history from roster entries. `notFound()` for an unknown player.
- [ ] **Step 4: Verify:** `npm run build` succeeds. Dev check: the box score totals row equals the game score, sorting works both ways, the traded player's game log shows games for both teams, and a player with no 3PA shows `—`.
- [ ] **Step 5:** Commit `feat: box scores, player stats and player profiles`.

### Task 10: Teams, transactions, team of the week

**Files:**
- Create: `src/app/[league]/teams/page.tsx`, `src/app/[league]/teams/[teamId]/page.tsx`, `src/app/[league]/transactions/page.tsx`, `src/app/[league]/totw/page.tsx`

**Interfaces:**
- Consumes: repo, `computeStandings`, `GameCard`, `perGame`, formatters

- [ ] **Step 1:** Teams page: a grid of cards (color swatch, name, record).
- [ ] **Step 2:** Team page: name, record and standings rank, current roster with each player's per-game line, and the team's schedule and results via `GameCard`. `notFound()` for an unknown team.
- [ ] **Step 3:** Transactions: newest first, grouped by week. Readable sentences like "**PlayerName** traded from Team A to Team B", "signed with", "released by".
- [ ] **Step 4:** Team of the week: the latest week featured (team, that week's result and score), then past weeks listed.
- [ ] **Step 5: Verify:** `npm run build` succeeds. Dev check: the traded player is on only their new team's roster, and `/na/teams/nope` is a 404.
- [ ] **Step 6:** Commit `feat: teams, transactions and team of the week pages`.

### Task 11: Playoffs and past seasons

**Files:**
- Create: `src/components/Bracket.tsx`, `src/app/[league]/playoffs/page.tsx`, `src/app/[league]/seasons/page.tsx`

**Interfaces:**
- Consumes: `seedTeams`, `buildBracket`, `Bracket` type (Task 5), `computeStandings`, repo
- Produces: `Bracket({ bracket: Bracket; teams: Team[] })`, with rounds as columns on desktop, stacked on phones, and null slots showing "TBD".

- [ ] **Step 1:** Playoffs page: while the season is `regular`, label it "Projected bracket — if the season ended today" and build it from current standings.
- [ ] **Step 2:** Seasons page: list finished seasons (final standings top 8, champion, PPG/RPG/APG leaders). With none finished, show an empty state: "Season 1 is underway — past seasons will appear here."
- [ ] **Step 3: Verify:** `npm run build` succeeds. Dev check: the quarterfinals read 1v8, 4v5, 2v7, 3v6 using the current top 8; the bracket stacks at 375px; the seasons page shows the empty state.
- [ ] **Step 4:** Commit `feat: projected playoff bracket and past seasons page`.

### Task 12: Share the draft (needs the user)

- [ ] **Step 1:** `npm test`, `npm run lint` and `npm run build` all pass.
- [ ] **Step 2:** The user creates a **private** GitHub repo `xzn-league` (the `gh` CLI isn't installed, so do it on github.com) and gives the URL. Then `git remote add origin <url>` and `git push -u origin main`.
- [ ] **Step 3:** The user signs into vercel.com with GitHub and imports the repo (defaults are fine, no env vars needed for the draft). Expected: a `*.vercel.app` URL that loads `/na`.
- [ ] **Step 4:** Click through every nav page on the live URL on both desktop and phone.
