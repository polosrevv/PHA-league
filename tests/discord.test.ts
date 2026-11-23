import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateLeagueData } from '@/data/fake/generate';
import { respondToCommand } from '@/lib/discord/commands';
import { gameResultMessage } from '@/lib/discord/messages';
import { verifyDiscordRequest } from '@/lib/discord/verify';

const SITE = 'https://pha.example';
const db = generateLeagueData({ teams: 6, totalWeeks: 6, weeksPlayed: 3, seed: 4 });

describe('verifyDiscordRequest', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  // Discord gives the public key as hex of the raw 32 bytes.
  const publicHex = Buffer.from(publicKey.export({ format: 'jwk' }).x!, 'base64url').toString('hex');
  const body = '{"type":1}';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(null, Buffer.from(timestamp + body), privateKey).toString('hex');

  it('accepts a request Discord signed', () => {
    expect(verifyDiscordRequest(body, signature, timestamp, publicHex)).toBe(true);
  });

  it('rejects requests whose timestamp is more than 5 minutes old (replays)', () => {
    const old = String(Math.floor(Date.now() / 1000) - 600);
    const sig = sign(null, Buffer.from(old + body), privateKey).toString('hex');
    expect(verifyDiscordRequest(body, sig, old, publicHex)).toBe(false);
  });

  it('rejects a changed body, a wrong timestamp, or junk', () => {
    expect(verifyDiscordRequest('{"type":2}', signature, timestamp, publicHex)).toBe(false);
    expect(verifyDiscordRequest(body, signature, String(Number(timestamp) + 1), publicHex)).toBe(false);
    expect(verifyDiscordRequest(body, 'zz', timestamp, publicHex)).toBe(false);
    expect(verifyDiscordRequest(body, null, null, publicHex)).toBe(false);
  });
});

describe('game result message', () => {
  it('shows the final score, player of the game and a box score link', () => {
    const game = db.games.find((g) => g.status === 'final')!;
    const msg = gameResultMessage(db, game.id, SITE);
    const embed = msg.embeds[0];
    const home = db.teams.find((t) => t.id === game.homeTeamId)!;
    const away = db.teams.find((t) => t.id === game.awayTeamId)!;
    expect(embed.title).toBe(`Final: ${away.shortName} ${game.awayScore}, ${home.shortName} ${game.homeScore}`);
    expect(embed.url).toBe(`${SITE}/games/${game.id}`);
    const potg = db.players.find((p) => p.id === game.potgPlayerId)!;
    expect(JSON.stringify(embed.fields)).toContain(potg.username);
  });

  it('says when a game was a forfeit', () => {
    const game = db.games.find((g) => g.status === 'forfeit')!;
    expect(gameResultMessage(db, game.id, SITE).embeds[0].title).toMatch(/forfeit/i);
  });
});

describe('slash commands', () => {
  const command = (name: string, options: { name: string; value: string | number }[] = []) =>
    respondToCommand({ type: 2, data: { name, options } }, db, SITE);

  it('/standings lists teams in order with records', () => {
    const res = command('standings');
    expect(res.type).toBe(4);
    expect(res.data.embeds![0].title).toBe('Standings');
    expect(res.data.embeds![0].description).toMatch(/^1\. /);
  });

  it('/stats finds a player by username, ignoring capitals', () => {
    const player = db.players[0];
    const res = command('stats', [{ name: 'player', value: player.username.toUpperCase() }]);
    expect(res.data.embeds![0].title).toBe(player.username);
    expect(res.data.embeds![0].url).toBe(`${SITE}/players/${player.id}`);
  });

  it('/stats explains when the player is not found, privately', () => {
    const res = command('stats', [{ name: 'player', value: 'nobody_here' }]);
    expect(res.data.content).toMatch(/No player called "nobody_here"/);
    expect(res.data.flags).toBe(64); // only the person who asked sees it
  });

  it('/schedule shows a week, defaulting to the current one', () => {
    const res = command('schedule');
    expect(res.data.embeds![0].title).toBe(`Week ${db.seasons[0].currentWeek}`);
    expect(command('schedule', [{ name: 'week', value: 1 }]).data.embeds![0].title).toBe('Week 1');
  });

  it('/team finds a team by name or abbreviation', () => {
    const team = db.teams[0];
    expect(command('team', [{ name: 'name', value: team.abbrev.toLowerCase() }]).data.embeds![0].title).toBe(team.name);
    expect(command('team', [{ name: 'name', value: team.shortName }]).data.embeds![0].title).toBe(team.name);
  });

  it('answers unknown commands without crashing', () => {
    expect(command('nope').data.content).toMatch(/don't know that command/);
  });
});
