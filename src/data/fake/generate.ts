// Builds a believable, FAKE season of data for one league so the rough draft has something to show.
// It's deterministic: the same options always produce exactly the same data.
import { points, teamScore } from '@/lib/stats';
import type {
  Award, Draft, FranchiseOwner, FranchiseSettings, Game, GameProposal, LeagueAdmin, NewsItem, Player, PlayerCard,
  PlayerGameStats, PlayoffSeries, RosterEntry, Season, SignOffer, StatLine, Team, TeamOfTheWeek, TradeProposal,
  Transaction,
} from '@/lib/types';
import { NBA_TEAMS, toLeagueTeam } from '../nba';
import { NAME_ENDS, NAME_STARTS } from './names';
import { createRandom, type Random } from './random';

export type LeagueData = {
  teams: Team[];
  players: Player[];
  seasons: Season[];
  roster: RosterEntry[];
  games: Game[];
  stats: PlayerGameStats[];
  transactions: Transaction[];
  totw: TeamOfTheWeek[];
  news: NewsItem[];
  awards: Award[];
  series: PlayoffSeries[];
  drafts: Draft[];
  owners: FranchiseOwner[];
  admins: LeagueAdmin[];
  cards: PlayerCard[];
  tradeProposals: TradeProposal[];
  gameProposals: GameProposal[];
  franchiseSettings: FranchiseSettings[];
  signOffers: SignOffer[];
};

type Options = { teams: number; totalWeeks: number; weeksPlayed: number; seed: number };

const PLAYERS_PER_TEAM = 6;
const FREE_AGENTS = 2;

// How good a fake player is. Fixed per player so their averages look consistent.
type Skill = { twoPct: number; threePct: number; usage: number };

export function generateLeagueData(opts: Options): LeagueData {
  const rng = createRandom(opts.seed);
  const seasonId = 's1';

  const teams = makeTeams(opts.teams);
  const { players, skills } = makePlayers(rng, teams.length * PLAYERS_PER_TEAM + FREE_AGENTS);

  // Starting rosters: 6 players per team, the last few players are free agents.
  const roster: RosterEntry[] = [];
  teams.forEach((team, t) => {
    for (let i = 0; i < PLAYERS_PER_TEAM; i++) {
      roster.push({ seasonId, teamId: team.id, playerId: players[t * PLAYERS_PER_TEAM + i].id, fromWeek: 1, toWeek: null });
    }
  });
  const transactions = makeMoves(seasonId, teams, players, roster);

  const season: Season = {
    id: seasonId, number: 1, status: 'regular',
    totalWeeks: opts.totalWeeks, currentWeek: opts.weeksPlayed + 1, championTeamId: null,
  };

  const games = makeSchedule(seasonId, teams, opts.totalWeeks);
  const stats: PlayerGameStats[] = [];
  const totw: TeamOfTheWeek[] = [];

  for (let week = 1; week <= opts.weeksPlayed; week++) {
    const weekGames = games.filter((g) => g.week === week);
    weekGames.forEach((game, index) => {
      // Week 2's first game is always a forfeit so the draft shows one; a few more happen at random.
      if ((week === 2 && index === 0) || rng.next() < 1 / 30) {
        game.status = 'forfeit';
        game.forfeitTeamId = game.awayTeamId;
        return;
      }
      stats.push(...playGame(rng, game, roster, skills));
    });

    // Team of the week: the biggest winning margin that week.
    let best: { teamId: string; margin: number } | null = null;
    for (const g of weekGames) {
      if (g.status !== 'final') continue;
      const margin = Math.abs(g.homeScore! - g.awayScore!);
      const winner = g.homeScore! > g.awayScore! ? g.homeTeamId : g.awayTeamId;
      if (!best || margin > best.margin) best = { teamId: winner, margin };
    }
    if (best) totw.push({ seasonId, week, teamId: best.teamId });
  }

  const news: NewsItem[] = [
    {
      id: 'news-1',
      seasonId,
      date: '2026-11-20',
      title: 'Week 6 is in the books',
      body: 'Six weeks down, four to go. The race for the last playoff spots is tight.\n\nCheck the standings to see who is above the line.',
    },
  ];
  return {
    teams, players, seasons: [season], roster, games, stats, transactions, totw, news,
    awards: [], series: [], drafts: [], owners: [], admins: [], cards: [], tradeProposals: [], gameProposals: [], franchiseSettings: [], signOffers: [],
  };
}

// Teams come from the NBA list, in order. (Fewer than 30 is handy for small, quick tests.)
function makeTeams(count: number): Team[] {
  return NBA_TEAMS.slice(0, count).map(toLeagueTeam);
}

function makePlayers(rng: Random, count: number) {
  const players: Player[] = [];
  const skills = new Map<string, Skill>();
  const usedNames = new Set<string>();
  for (let i = 0; i < count; i++) {
    let username = '';
    do {
      username = `${rng.pick(NAME_STARTS)}${rng.pick(NAME_ENDS)}${rng.int(1, 999)}`;
    } while (usedNames.has(username));
    usedNames.add(username);

    const id = `player-${i + 1}`;
    players.push({ id, robloxUserId: rng.int(100_000_000, 5_000_000_000), username });
    skills.set(id, { twoPct: 0.35 + rng.next() * 0.3, threePct: 0.2 + rng.next() * 0.25, usage: 0.5 + rng.next() * 0.7 });
  }
  return { players, skills };
}

// A trade, a signing and a release, so those pages have something on them.
function makeMoves(seasonId: string, teams: Team[], players: Player[], roster: RosterEntry[]): Transaction[] {
  const transactions: Transaction[] = [];
  const add = (t: Omit<Transaction, 'id' | 'seasonId'>) =>
    transactions.push({ id: `tx-${transactions.length + 1}`, seasonId, ...t });
  const benchOf = (teamIndex: number) => players[teamIndex * PLAYERS_PER_TEAM + PLAYERS_PER_TEAM - 1];

  // Moves a player: closes their current roster entry and opens a new one.
  const move = (playerId: string, toTeamId: string | null, week: number) => {
    const current = roster.find((r) => r.playerId === playerId && r.toWeek === null);
    if (current) current.toWeek = week - 1;
    if (toTeamId) roster.push({ seasonId, teamId: toTeamId, playerId, fromWeek: week, toWeek: null });
  };

  if (teams.length >= 2) {
    // Week 4: the first two teams swap bench players.
    const a = benchOf(0);
    const b = benchOf(1);
    move(a.id, teams[1].id, 4);
    move(b.id, teams[0].id, 4);
    add({ week: 4, type: 'trade', playerId: a.id, fromTeamId: teams[0].id, toTeamId: teams[1].id });
    add({ week: 4, type: 'trade', playerId: b.id, fromTeamId: teams[1].id, toTeamId: teams[0].id });
  }
  if (teams.length >= 3) {
    // Week 3: a free agent signs with the third team. Week 5: that team releases its bench player.
    const freeAgent = players[teams.length * PLAYERS_PER_TEAM];
    move(freeAgent.id, teams[2].id, 3);
    add({ week: 3, type: 'sign', playerId: freeAgent.id, fromTeamId: null, toTeamId: teams[2].id });
    const released = benchOf(2);
    move(released.id, null, 5);
    add({ week: 5, type: 'release', playerId: released.id, fromTeamId: teams[2].id, toTeamId: null });
  }
  return transactions;
}

// Round-robin "circle method": each week every team plays at most once (one gets a bye if the count is odd).
export function makeSchedule(seasonId: string, teams: Team[], totalWeeks: number): Game[] {
  const ids: (string | null)[] = teams.map((t) => t.id);
  if (ids.length % 2 === 1) ids.push(null); // null = bye
  const n = ids.length;
  const games: Game[] = [];

  for (let week = 1; week <= totalWeeks; week++) {
    const round = (week - 1) % (n - 1);
    const rest = ids.slice(1);
    const rotated = [ids[0], ...rest.slice(rest.length - round), ...rest.slice(0, rest.length - round)];
    let gameNumber = 0;
    for (let i = 0; i < n / 2; i++) {
      const a = rotated[i];
      const b = rotated[n - 1 - i];
      if (!a || !b) continue;
      const [home, away] = (week + i) % 2 === 0 ? [a, b] : [b, a];
      games.push({
        id: `${seasonId}-w${week}-g${++gameNumber}`, seasonId, week, phase: 'regular',
        homeTeamId: home, awayTeamId: away, status: 'scheduled',
        homeScore: null, awayScore: null, forfeitTeamId: null, potgPlayerId: null,
      });
    }
  }
  return games;
}

// Players on a team during a given week.
function activePlayers(roster: RosterEntry[], teamId: string, week: number): string[] {
  return roster
    .filter((r) => r.teamId === teamId && r.fromWeek <= week && (r.toWeek === null || week <= r.toWeek))
    .map((r) => r.playerId);
}

// Counts how many of `attempts` shots go in at the given make chance.
function makes(rng: Random, attempts: number, chance: number): number {
  let made = 0;
  for (let i = 0; i < attempts; i++) if (rng.next() < chance) made++;
  return made;
}

function randomLine(rng: Random, skill: Skill): StatLine {
  // Re-roll the rare monster game so nobody scores more than 25.
  while (true) {
    const TwosAttempted = Math.round(rng.int(0, 7) * skill.usage);
    const ThreesAttempted = Math.round(rng.int(0, 5) * skill.usage);
    const FreeThrowsAttempted = rng.int(0, 3);
    const line: StatLine = {
      TwosMade: makes(rng, TwosAttempted, skill.twoPct),
      TwosAttempted,
      ThreesMade: makes(rng, ThreesAttempted, skill.threePct),
      ThreesAttempted,
      FreeThrowsMade: makes(rng, FreeThrowsAttempted, 0.72),
      FreeThrowsAttempted,
      OffensiveRebounds: rng.int(0, 3),
      DefensiveRebounds: rng.int(0, 6),
      Assists: rng.int(0, 6),
      Steals: rng.int(0, 3),
      Blocks: rng.int(0, 2),
      Turnovers: rng.int(0, 4),
      Fouls: rng.int(0, 4),
      PlusMinus: 0,
    };
    if (points(line) <= 25) return line;
  }
}

// Fills in a finished game: stat lines, scores (never tied) and player of the game.
function playGame(rng: Random, game: Game, roster: RosterEntry[], skills: Map<string, Skill>): PlayerGameStats[] {
  const lines = (teamId: string): PlayerGameStats[] =>
    activePlayers(roster, teamId, game.week).map((playerId) => ({
      gameId: game.id, playerId, teamId, stats: randomLine(rng, skills.get(playerId)!),
    }));
  const home = lines(game.homeTeamId);
  const away = lines(game.awayTeamId);
  const score = (side: PlayerGameStats[]) => teamScore(side.map((s) => s.stats));

  // No ties in basketball: re-roll a home player's line until the scores differ.
  while (score(home) === score(away)) {
    const pickIndex = rng.int(0, home.length - 1);
    home[pickIndex].stats = randomLine(rng, skills.get(home[pickIndex].playerId)!);
  }

  game.status = 'final';
  game.homeScore = score(home);
  game.awayScore = score(away);
  const margin = game.homeScore - game.awayScore;
  home.forEach((s) => (s.stats.PlusMinus = margin));
  away.forEach((s) => (s.stats.PlusMinus = -margin));

  const winners = margin > 0 ? home : away;
  const best = winners.reduce((top, s) => (points(s.stats) > points(top.stats) ? s : top));
  game.potgPlayerId = best.playerId;

  return [...home, ...away];
}
