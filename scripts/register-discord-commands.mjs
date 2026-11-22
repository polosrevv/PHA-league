// Registers the bot's slash commands with Discord. Run once, and again after changing commands:
//   node --env-file=.env.local scripts/register-discord-commands.mjs
// Needs DISCORD_APP_ID and DISCORD_BOT_TOKEN (from the Discord Developer Portal).
const appId = process.env.DISCORD_APP_ID;
const token = process.env.DISCORD_BOT_TOKEN;
if (!appId || !token) {
  console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN in .env.local first.');
  process.exit(1);
}

// Keep in step with COMMANDS in src/lib/discord/commands.ts.
const commands = [
  { name: 'standings', description: 'League standings', type: 1 },
  { name: 'stats', description: "A player's season averages", type: 1,
    options: [{ name: 'player', description: 'Roblox username', type: 3, required: true }] },
  { name: 'schedule', description: 'Games and scores for a week', type: 1,
    options: [{ name: 'week', description: 'Week number (default: this week)', type: 4, required: false, min_value: 1 }] },
  { name: 'team', description: "A team's record and roster", type: 1,
    options: [{ name: 'name', description: 'Team name or abbreviation, e.g. Lakers or LAL', type: 3, required: true }] },
];

const res = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
  method: 'PUT',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(commands),
});
console.log(res.ok ? `Registered ${commands.length} commands.` : `Failed: ${res.status} ${await res.text()}`);
