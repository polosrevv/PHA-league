// The Discord messages the site sends: final scores, plus the replies to slash commands.
// These only build the message; sending happens in webhook.ts or the /api/discord route.
import type { LeagueData } from '@/data/fake/generate';
import { LEAGUE } from '@/config/league';
import { fmtAvg, fmtOrdinal, fmtRecord } from '@/lib/format';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { computeStandings } from '@/lib/standings';
import { fgAttempted, fgMade, perGame, points, rebounds } from '@/lib/stats';
import type { Team } from '@/lib/types';

export type Embed = {
  title: string;
  url?: string;
  description?: string;
  color?: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  thumbnail?: { url: string };
  footer?: { text: string };
};

const PURPLE = 0x4b1468;
const hex = (color: string) => parseInt(color.replace('#', ''), 16);
const footer = { text: LEAGUE.fullName };

function teamMap(db: LeagueData): Map<string, Team> {
  return new Map(db.teams.map((t) => [t.id, t]));
}

// Posted to the scores channel when an admin saves a game or a forfeit.
export function gameResultMessage(db: LeagueData, gameId: string, siteUrl: string): { embeds: Embed[] } {
  const game = db.games.find((g) => g.id === gameId)!;
  const teams = teamMap(db);
  const home = teams.get(game.homeTeamId)!;
  const away = teams.get(game.awayTeamId)!;

  if (game.status === 'forfeit') {
    const loser = teams.get(game.forfeitTeamId!)!;
    const winner = loser.id === home.id ? away : home;
    return {
      embeds: [
        {
          title: `Forfeit: ${winner.shortName} win, ${loser.shortName} forfeited`,
          description: `Week ${game.week}. No stats recorded.`,
          color: hex(winner.color),
          footer,
        },
      ],
    };
  }

  const winner = game.homeScore! > game.awayScore! ? home : away;
  const fields: Embed['fields'] = [];
  const potg = db.players.find((p) => p.id === game.potgPlayerId);
  const line = db.stats.find((s) => s.gameId === game.id && s.playerId === game.potgPlayerId);
  if (potg && line) {
    fields.push({
      name: 'Player of the game',
      value: `**${potg.username}**: ${points(line.stats)} points, ${rebounds(line.stats)} rebounds, ${line.stats.Assists} assists (${fgMade(line.stats)} of ${fgAttempted(line.stats)} shooting)`,
    });
  }
  return {
    embeds: [
      {
        title: `Final: ${away.shortName} ${game.awayScore}, ${home.shortName} ${game.homeScore}`,
        url: `${siteUrl}/games/${game.id}`,
        description: `Week ${game.week}. ${winner.name} win.`,
        color: hex(winner.color),
        fields,
        footer,
      },
    ],
  };
}

export function standingsEmbed(db: LeagueData, siteUrl: string): Embed {
  const teams = teamMap(db);
  const games = db.games.filter((g) => g.seasonId === db.seasons.at(-1)!.id);
  const rows = computeStandings(db.teams, games).slice(0, 12);
  return {
    title: 'Standings',
    url: `${siteUrl}/standings`,
    description: rows
      .map((r) => `${r.rank}. **${teams.get(r.teamId)!.name}** ${fmtRecord(r.wins, r.losses)}${r.rank === 8 ? '\n— playoff line —' : ''}`)
      .join('\n'),
    color: PURPLE,
    footer: { text: 'Top 12 shown. Full standings on the website.' },
  };
}

export function playerEmbed(db: LeagueData, playerId: string, siteUrl: string): Embed {
  const player = db.players.find((p) => p.id === playerId)!;
  const season = db.seasons.at(-1)!;
  const seasonGameIds = new Set(db.games.filter((g) => g.seasonId === season.id && g.phase === 'regular').map((g) => g.id));
  const lines = groupByPlayer(db.stats.filter((s) => seasonGameIds.has(s.gameId))).get(player.id) ?? [];
  const avg = perGame(lines);
  const teamId = currentTeamId(db.roster.filter((r) => r.seasonId === season.id), player.id);
  const team = teamId ? db.teams.find((t) => t.id === teamId) : undefined;
  return {
    title: player.username,
    url: `${siteUrl}/players/${player.id}`,
    description: `${team?.name ?? 'Free agent'}, season ${season.number}`,
    color: team ? hex(team.color) : PURPLE,
    fields: [
      { name: 'Games', value: String(avg.gp), inline: true },
      { name: 'Points', value: fmtAvg(avg.ppg), inline: true },
      { name: 'Rebounds', value: fmtAvg(avg.rpg), inline: true },
      { name: 'Assists', value: fmtAvg(avg.apg), inline: true },
      { name: 'Steals', value: fmtAvg(avg.spg), inline: true },
      { name: 'Blocks', value: fmtAvg(avg.bpg), inline: true },
    ],
    footer: { text: 'Per game averages' },
  };
}

export function scheduleEmbed(db: LeagueData, week: number, siteUrl: string): Embed {
  const teams = teamMap(db);
  const season = db.seasons.at(-1)!;
  const games = db.games.filter((g) => g.seasonId === season.id && g.week === week && g.phase === 'regular');
  const lineFor = (g: (typeof games)[number]) => {
    const home = teams.get(g.homeTeamId)!.shortName;
    const away = teams.get(g.awayTeamId)!.shortName;
    if (g.status === 'final') return `${away} ${g.awayScore}, ${home} ${g.homeScore}`;
    if (g.status === 'forfeit') return `${away} at ${home} (forfeit)`;
    return `${away} at ${home}`;
  };
  return {
    title: `Week ${week}`,
    url: `${siteUrl}/schedule#week-${week}`,
    description: games.length ? games.map(lineFor).join('\n') : 'No games this week.',
    color: PURPLE,
    footer,
  };
}

export function teamEmbed(db: LeagueData, teamId: string, siteUrl: string): Embed {
  const team = db.teams.find((t) => t.id === teamId)!;
  const season = db.seasons.at(-1)!;
  const row = computeStandings(db.teams, db.games.filter((g) => g.seasonId === season.id)).find((r) => r.teamId === teamId)!;
  const roster = db.roster
    .filter((r) => r.seasonId === season.id && r.teamId === teamId && r.toWeek === null)
    .map((r) => db.players.find((p) => p.id === r.playerId)!.username);
  return {
    title: team.name,
    url: `${siteUrl}/teams/${team.id}`,
    description: `${fmtRecord(row.wins, row.losses)}, ${fmtOrdinal(row.rank)} in the standings`,
    color: hex(team.color),
    fields: [{ name: 'Roster', value: roster.length ? roster.join('\n') : 'No players yet.' }],
    footer,
  };
}
