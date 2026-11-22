// The slash commands the PHA bot understands, and how it answers each one.
// COMMANDS is what scripts/register-discord-commands.mjs sends to Discord.
import type { LeagueData } from '@/data/fake/generate';
import { playerEmbed, scheduleEmbed, standingsEmbed, teamEmbed, type Embed } from './messages';

const STRING = 3;
const INTEGER = 4;

export const COMMANDS = [
  { name: 'standings', description: 'League standings', type: 1 },
  {
    name: 'stats',
    description: "A player's season averages",
    type: 1,
    options: [{ name: 'player', description: 'Roblox username', type: STRING, required: true }],
  },
  {
    name: 'schedule',
    description: 'Games and scores for a week',
    type: 1,
    options: [{ name: 'week', description: 'Week number (default: this week)', type: INTEGER, required: false, min_value: 1 }],
  },
  {
    name: 'team',
    description: "A team's record and roster",
    type: 1,
    options: [{ name: 'name', description: 'Team name or abbreviation, e.g. Lakers or LAL', type: STRING, required: true }],
  },
];

type Interaction = { type: number; data?: { name: string; options?: { name: string; value: string | number }[] } };
type Reply = { type: 4; data: { embeds?: Embed[]; content?: string; flags?: number } };

const EPHEMERAL = 64; // only the person who used the command sees the reply

const message = (embed: Embed): Reply => ({ type: 4, data: { embeds: [embed] } });
const privateNote = (content: string): Reply => ({ type: 4, data: { content, flags: EPHEMERAL } });

export function respondToCommand(interaction: Interaction, db: LeagueData, siteUrl: string): Reply {
  const name = interaction.data?.name;
  const option = (key: string) => interaction.data?.options?.find((o) => o.name === key)?.value;

  switch (name) {
    case 'standings':
      return message(standingsEmbed(db, siteUrl));

    case 'stats': {
      const wanted = String(option('player') ?? '').trim();
      const player = db.players.find((p) => p.username.toLowerCase() === wanted.toLowerCase());
      if (!player) return privateNote(`No player called "${wanted}" is in the league. Check the spelling.`);
      return message(playerEmbed(db, player.id, siteUrl));
    }

    case 'schedule': {
      const season = db.seasons.at(-1)!;
      const week = Number(option('week') ?? season.currentWeek);
      if (!Number.isInteger(week) || week < 1 || week > season.totalWeeks) {
        return privateNote(`Pick a week from 1 to ${season.totalWeeks}.`);
      }
      return message(scheduleEmbed(db, week, siteUrl));
    }

    case 'team': {
      const wanted = String(option('name') ?? '').trim().toLowerCase();
      const team = db.teams.find((t) =>
        [t.abbrev, t.shortName, t.name].some((n) => n.toLowerCase() === wanted),
      );
      if (!team) return privateNote(`No team matches "${wanted}". Try a name like Lakers or an abbreviation like LAL.`);
      return message(teamEmbed(db, team.id, siteUrl));
    }

    default:
      return privateNote("Sorry, I don't know that command.");
  }
}
