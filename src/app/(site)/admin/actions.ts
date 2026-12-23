'use server';
// Everything the admin dashboard can do. Each action checks the caller is an admin first,
// re-checks the input on the server (never trusting the browser), saves, then refreshes the site.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addDraftTeam, addNews, addPlayoffGame, addToDraftPool, createDraft, deleteDraft, finishDraft, makeDraftPick,
  moveDraftTeam, removeDraftTeam, removeFromDraftPool, setDraftOrder, startDraft, undoDraftPick, addScheduledGame,
  advanceWeek, applyGameResult, deleteNews, ensurePlayerProfile, recordForfeit, releasePlayer, removeAward,
  removeScheduledGame, resetGame, setAward, setTeamOfTheWeek, signPlayer, startNextSeason, startPlayoffs, tradePlayer,
  updateDraftSettings, updateGameResult,
} from '@/data/mutations';
import {
  addLeagueAdmin, removeFranchiseOwner, removeLeagueAdmin, setFranchiseOwner,
} from '@/data/franchiseMutations';
import { parseDraftOrder } from '@/lib/draft';
import { AWARDS, type AwardKey, type Player } from '@/lib/types';
import type { LeagueData } from '@/data/fake/generate';
import { readDB, updateDB } from '@/data/store';
import { envAdminIds } from '@/lib/auth/admin';
import { requireAdmin } from '@/lib/auth/current';
import { parseExport, type ParsedExport } from '@/lib/exportParser';
import { prepareGameResult, prepareManualGameResult, type ManualPlayerEntry } from '@/lib/gameEntry';
import { gameResultMessage } from '@/lib/discord/messages';
import { postToDiscord, siteUrl } from '@/lib/discord/webhook';
import { lookupRobloxUser, lookupRobloxUsers } from '@/lib/roblox';
import { points } from '@/lib/stats';

// What the "check the export" step sends back to the form.
export type PreviewState =
  | { step: 'paste'; errors?: string[] }
  | {
      step: 'preview';
      exportText: string;
      swapSides: boolean;
      homeScore: number;
      awayScore: number;
      suggestedPotg: string;
      lines: { playerId: string; username: string; teamId: string; points: number }[];
    };

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

// Resolves any exported usernames not yet in db.players via Roblox's batch lookup API
// so unsigned players can appear on the box score without needing a team roster entry.
async function resolveMissingExportPlayers(
  parsed: ParsedExport,
  existingPlayers: Player[],
): Promise<{ resolved: { robloxUserId: number; username: string }[]; unresolved: string[] }> {
  const known = new Set(existingPlayers.map((p) => p.username.toLowerCase()));
  const names = [...Object.keys(parsed.home), ...Object.keys(parsed.away)];
  const missing = [...new Set(names.filter((n) => !known.has(n.toLowerCase())))];
  if (missing.length === 0) return { resolved: [], unresolved: [] };

  const found = await lookupRobloxUsers(missing);
  const resolved: { robloxUserId: number; username: string }[] = [];
  const unresolved: string[] = [];
  const seenIds = new Set<number>();

  for (const name of missing) {
    const hit = found.get(name.toLowerCase());
    if (hit) {
      if (!seenIds.has(hit.robloxUserId)) {
        seenIds.add(hit.robloxUserId);
        resolved.push(hit);
      }
    } else {
      unresolved.push(name);
    }
  }
  return { resolved, unresolved };
}

export async function previewGame(_prev: PreviewState, form: FormData): Promise<PreviewState> {
  await requireAdmin();
  const gameId = text(form, 'gameId');
  const exportText = text(form, 'exportText');
  const swapSides = form.get('swapSides') === 'on';
  if (!exportText) return { step: 'paste', errors: ["Paste the export from Practical's \"Export stats\" button first."] };

  const parsed = parseExport(exportText);
  if (!parsed.ok) return { step: 'paste', errors: parsed.errors };

  const db = await readDB();
  const game = db.games.find((g) => g.id === gameId);
  if (!game) return { step: 'paste', errors: ['That game does not exist.'] };

  const { resolved, unresolved } = await resolveMissingExportPlayers(parsed.data, db.players);
  if (unresolved.length > 0) {
    return {
      step: 'paste',
      errors: unresolved.map((name) => `Could not find Roblox account "${name}". Check the spelling or try again.`),
    };
  }

  // Merge existing players + preview placeholders keyed by roblox:<id> so Player of the Game stays stable on save.
  const previewPlayers = db.players.map((p) => ({ ...p }));
  for (const r of resolved) {
    const match = previewPlayers.find((p) => p.robloxUserId === r.robloxUserId);
    if (match) match.username = r.username;
    else previewPlayers.push({ id: `roblox:${r.robloxUserId}`, robloxUserId: r.robloxUserId, username: r.username });
  }

  const result = prepareGameResult({
    game,
    parsed: parsed.data,
    swapSides,
    teams: db.teams,
    players: previewPlayers,
    roster: db.roster,
    allowUnsigned: true,
  });
  if (!result.ok) return { step: 'paste', errors: result.errors };

  const names = new Map(previewPlayers.map((p) => [p.id, p.username]));
  return {
    step: 'preview',
    exportText,
    swapSides,
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    suggestedPotg: result.suggestedPotg,
    lines: result.lines.map((l) => ({ playerId: l.playerId, username: names.get(l.playerId) ?? '?', teamId: l.teamId, points: points(l.stats) })),
  };
}

export async function saveGame(form: FormData) {
  await requireAdmin();
  const gameId = text(form, 'gameId');
  const exportText = text(form, 'exportText');
  const swapSides = form.get('swapSides') === 'on';
  const requestedPotg = text(form, 'potgPlayerId');

  const parsed = parseExport(exportText);
  if (!parsed.ok) throw new Error(parsed.errors.join(' '));

  const snapshot = await readDB();
  const { resolved, unresolved } = await resolveMissingExportPlayers(parsed.data, snapshot.players);
  if (unresolved.length > 0) {
    throw new Error(`Could not find Roblox account for: ${unresolved.join(', ')}.`);
  }

  // Build the Discord message from the data as just saved.
  const message = await updateDB((db) => {
    const game = db.games.find((g) => g.id === gameId);
    if (!game) throw new Error('That game does not exist.');

    for (const r of resolved) ensurePlayerProfile(db, r);

    const result = prepareGameResult({
      game,
      parsed: parsed.data,
      swapSides,
      teams: db.teams,
      players: db.players,
      roster: db.roster,
      allowUnsigned: true,
    });
    if (!result.ok) throw new Error(result.errors.join(' '));

    let potgPlayerId = requestedPotg;
    if (requestedPotg.startsWith('roblox:')) {
      const robloxId = Number(requestedPotg.slice(7));
      potgPlayerId = db.players.find((p) => p.robloxUserId === robloxId)?.id ?? '';
    }
    if (!result.lines.some((l) => l.playerId === potgPlayerId)) {
      throw new Error('Player of the game must be someone who played.');
    }

    applyGameResult(db, gameId, { ...result, potgPlayerId });
    return gameResultMessage(db, gameId, siteUrl());
  });
  revalidatePath('/', 'layout');
  await postToDiscord(message);
  redirect(`/admin?saved=${gameId}`);
}

export type ManualStatsState = { errors?: string[] };

export async function saveManualGameAction(_prev: ManualStatsState, form: FormData): Promise<ManualStatsState> {
  await requireAdmin();
  const gameId = text(form, 'gameId');
  const rawEntries = text(form, 'entriesJson');
  const requestedPotg = text(form, 'potgPlayerId');

  let entries: ManualPlayerEntry[];
  try {
    const parsed = JSON.parse(rawEntries);
    if (!Array.isArray(parsed)) return { errors: ['Invalid stats payload.'] };
    entries = parsed as ManualPlayerEntry[];
  } catch {
    return { errors: ['Invalid stats payload.'] };
  }

  let wasScheduled = true;
  let discordMessage: object | null = null;
  try {
    await updateDB((db) => {
      const game = db.games.find((g) => g.id === gameId);
      if (!game) throw new Error('That game does not exist.');
      wasScheduled = game.status === 'scheduled';
      const allowOverwrite = game.status === 'final';

      const result = prepareManualGameResult({
        game,
        entries,
        teams: db.teams,
        players: db.players,
        roster: db.roster,
        allowOverwrite,
      });
      if (!result.ok) throw new Error(result.errors.join('\n'));

      const potgPlayerId =
        requestedPotg && requestedPotg !== 'auto' ? requestedPotg : result.suggestedPotg;
      if (!result.lines.some((l) => l.playerId === potgPlayerId)) {
        throw new Error('Player of the game must be someone who played.');
      }

      if (allowOverwrite) {
        updateGameResult(db, gameId, { ...result, potgPlayerId });
      } else {
        applyGameResult(db, gameId, { ...result, potgPlayerId });
        discordMessage = gameResultMessage(db, gameId, siteUrl());
      }
    });
  } catch (e) {
    return { errors: (e as Error).message.split('\n').filter(Boolean) };
  }

  revalidatePath('/', 'layout');
  if (discordMessage) await postToDiscord(discordMessage);
  redirect(wasScheduled ? `/admin?saved=${encodeURIComponent(gameId)}` : `/admin/games/${encodeURIComponent(gameId)}?saved=1`);
}

export type AddStatPlayerResult =
  | { ok: true; playerId: string; username: string }
  | { ok: false; error: string };

export async function addPlayerToStatSheetAction(
  gameId: string,
  teamId: string,
  rawUsername: string,
): Promise<AddStatPlayerResult> {
  await requireAdmin();
  const username = rawUsername.trim();
  if (!username) return { ok: false, error: 'Enter a Roblox username.' };

  const snapshot = await readDB();
  const game = snapshot.games.find((g) => g.id === gameId);
  if (!game) return { ok: false, error: 'That game does not exist.' };
  if (teamId !== game.homeTeamId && teamId !== game.awayTeamId) {
    return { ok: false, error: 'That team is not in this game.' };
  }

  const known = snapshot.players.find((p) => p.username.toLowerCase() === username.toLowerCase());
  const resolved = known
    ? { robloxUserId: known.robloxUserId, username: known.username }
    : await lookupRobloxUser(username);
  if (!resolved) {
    return { ok: false, error: `No Roblox account is called "${username}". Check the spelling.` };
  }

  try {
    const player = await updateDB((db) => {
      const latestGame = db.games.find((g) => g.id === gameId);
      if (!latestGame) throw new Error('That game does not exist.');
      // Players do not need to be signed to a roster to be added onto the game's statsheet.
      return ensurePlayerProfile(db, resolved);
    });
    revalidatePath('/', 'layout');
    return { ok: true, playerId: player.id, username: player.username };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function forfeitGame(form: FormData) {
  await requireAdmin();
  const gameId = text(form, 'gameId');
  const message = await updateDB((db) => {
    recordForfeit(db, gameId, text(form, 'forfeitTeamId'));
    return gameResultMessage(db, gameId, siteUrl());
  });
  revalidatePath('/', 'layout');
  await postToDiscord(message);
  redirect('/admin');
}

export async function clearGame(form: FormData) {
  await requireAdmin();
  const gameId = text(form, 'gameId');
  await updateDB((db) => resetGame(db, gameId));
  revalidatePath('/', 'layout');
  redirect(`/admin/games/${encodeURIComponent(gameId)}`);
}

export type MessageState = { ok?: string; error?: string };

export async function signPlayerAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const username = text(form, 'username');
  const teamId = text(form, 'teamId');
  if (!username || !teamId) return { error: 'Enter a Roblox username and pick a team.' };

  const found = await lookupRobloxUser(username);
  if (!found) return { error: `No Roblox account is called "${username}". Check the spelling.` };
  try {
    await updateDB((db) => {
      const week = db.seasons[db.seasons.length - 1].currentWeek;
      signPlayer(db, { ...found, teamId, week });
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return { ok: `Signed ${found.username}.` };
}

export async function releasePlayerAction(form: FormData) {
  await requireAdmin();
  await updateDB((db) => releasePlayer(db, text(form, 'playerId'), db.seasons[db.seasons.length - 1].currentWeek));
  revalidatePath('/', 'layout');
}

export async function tradePlayerAction(form: FormData) {
  await requireAdmin();
  const toTeamId = text(form, 'toTeamId');
  if (!toTeamId) return;
  await updateDB((db) => tradePlayer(db, text(form, 'playerId'), toTeamId, db.seasons[db.seasons.length - 1].currentWeek));
  revalidatePath('/', 'layout');
}

export async function setTotwAction(form: FormData) {
  await requireAdmin();
  const week = Number(text(form, 'week'));
  const teamId = text(form, 'teamId');
  if (!Number.isInteger(week) || !teamId) return;
  await updateDB((db) => setTeamOfTheWeek(db, week, teamId));
  revalidatePath('/', 'layout');
}

export async function advanceWeekAction() {
  await requireAdmin();
  await updateDB((db) => advanceWeek(db));
  revalidatePath('/', 'layout');
}

export async function addNewsAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  let posted;
  try {
    posted = await updateDB((db) => addNews(db, { title: text(form, 'title'), body: text(form, 'body'), date: new Date().toISOString().slice(0, 10) }));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return { ok: `Posted "${posted.title}".` };
}

export async function deleteNewsAction(form: FormData) {
  await requireAdmin();
  await updateDB((db) => deleteNews(db, text(form, 'newsId')));
  revalidatePath('/', 'layout');
}

export async function setAwardAction(form: FormData) {
  await requireAdmin();
  const award = text(form, 'award') as AwardKey;
  const playerId = text(form, 'playerId');
  if (!Object.hasOwn(AWARDS, award) || !playerId) return;
  await updateDB((db) => {
    if (!db.players.some((p) => p.id === playerId)) throw new Error('That player does not exist.');
    setAward(db, award, playerId);
  });
  revalidatePath('/', 'layout');
}

export async function removeAwardAction(form: FormData) {
  await requireAdmin();
  const award = text(form, 'award') as AwardKey;
  if (!Object.hasOwn(AWARDS, award)) return;
  await updateDB((db) => removeAward(db, award));
  revalidatePath('/', 'layout');
}

export async function startPlayoffsAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const bestOf = [0, 1, 2].map((round) => Number(text(form, `round${round}`)));
  try {
    await updateDB((db) => startPlayoffs(db, bestOf));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return { ok: 'The playoffs have started. The bracket is locked in.' };
}

// Adds the next game of a series and goes straight to entering its result.
export async function addPlayoffGameAction(form: FormData) {
  await requireAdmin();
  const game = await updateDB((db) => addPlayoffGame(db, text(form, 'seriesId')));
  revalidatePath('/', 'layout');
  redirect(`/admin/games/${game.id}`);
}

export async function startNextSeasonAction() {
  await requireAdmin();
  await updateDB((db) => startNextSeason(db));
  revalidatePath('/', 'layout');
  redirect('/admin');
}

export async function addScheduledGameAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const week = Number(text(form, 'week'));
  try {
    await updateDB((db) => addScheduledGame(db, week, text(form, 'homeTeamId'), text(form, 'awayTeamId')));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return { ok: `Game added to week ${week}.` };
}

export async function removeScheduledGameAction(form: FormData) {
  await requireAdmin();
  await updateDB((db) => removeScheduledGame(db, text(form, 'gameId')));
  revalidatePath('/', 'layout');
}

// ---------- the draft ----------

// Runs a draft change; any rule it breaks comes back as a message for the form.
async function draftChange(change: (db: LeagueData) => string | void): Promise<MessageState> {
  await requireAdmin();
  let ok: string | void;
  try {
    ok = await updateDB(change);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return ok ? { ok } : {};
}

export async function createDraftAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const rounds = Number(text(form, 'rounds'));
  const orderText = text(form, 'orderText');
  return draftChange((db) => {
    let order: string[] | undefined;
    if (orderText) {
      const parsed = parseDraftOrder(orderText, db.teams);
      if (!parsed.ok) throw new Error(parsed.error);
      order = parsed.order;
    }
    createDraft(db, { rounds, snake: form.get('snake') === 'on', order });
  });
}

export async function updateDraftSettingsAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const rounds = Number(text(form, 'rounds'));
  return draftChange((db) => {
    updateDraftSettings(db, { rounds, snake: form.get('snake') === 'on' });
    return 'Updated draft settings.';
  });
}

export async function setDraftOrderAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const orderText = text(form, 'orderText');
  return draftChange((db) => {
    const parsed = parseDraftOrder(orderText, db.teams);
    if (!parsed.ok) throw new Error(parsed.error);
    setDraftOrder(db, parsed.order);
    return `Updated draft order (${parsed.order.length} teams).`;
  });
}

export async function addDraftTeamAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const teamId = text(form, 'teamId');
  if (!teamId) return { error: 'Pick a team.' };
  return draftChange((db) => {
    addDraftTeam(db, teamId);
    const name = db.teams.find((t) => t.id === teamId)?.shortName ?? teamId;
    return `Added the ${name} to the draft.`;
  });
}

export async function removeDraftTeamAction(form: FormData) {
  const teamId = text(form, 'teamId');
  if (!teamId) return;
  await draftChange((db) => removeDraftTeam(db, teamId));
}

export async function addToDraftPoolAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const username = text(form, 'username');
  if (!username) return { error: 'Enter a Roblox username.' };
  const found = await lookupRobloxUser(username);
  if (!found) return { error: `No Roblox account is called "${username}". Check the spelling.` };
  return draftChange((db) => {
    addToDraftPool(db, found);
    return `Added ${found.username} to the pool.`;
  });
}

export async function makeDraftPickAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const playerId = text(form, 'playerId');
  if (!playerId) return { error: 'Pick a player.' };
  return draftChange((db) => {
    const pick = makeDraftPick(db, playerId);
    const player = db.players.find((p) => p.id === pick.playerId)?.username ?? 'Player';
    const team = db.teams.find((t) => t.id === pick.teamId)?.shortName ?? pick.teamId;
    return `Pick #${pick.overall}: ${team} drafted ${player}.`;
  });
}

export async function removeFromDraftPoolAction(form: FormData) {
  const playerId = text(form, 'playerId');
  if (!playerId) return;
  await draftChange((db) => removeFromDraftPool(db, playerId));
}

export async function moveDraftTeamAction(form: FormData) {
  const dir = text(form, 'by');
  if (dir !== 'up' && dir !== 'down') return;
  await draftChange((db) => moveDraftTeam(db, text(form, 'teamId'), dir === 'up' ? -1 : 1));
}

export async function startDraftAction(): Promise<MessageState> {
  return draftChange((db) => {
    startDraft(db);
    return 'The draft is live.';
  });
}

export async function undoDraftPickAction(): Promise<MessageState> {
  return draftChange((db) => {
    undoDraftPick(db);
    return 'Last pick undone.';
  });
}

export async function finishDraftAction(): Promise<MessageState> {
  return draftChange((db) => {
    finishDraft(db);
    return 'Draft marked complete.';
  });
}

export async function deleteDraftAction(): Promise<MessageState> {
  return draftChange((db) => deleteDraft(db));
}

// ---------- franchise owners ----------

export async function setFranchiseOwnerAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const teamId = text(form, 'teamId');
  const discordUserId = text(form, 'discordUserId');
  const label = text(form, 'label');
  if (!teamId || !discordUserId) return { error: 'Pick a team and enter a Discord User ID.' };
  try {
    await updateDB((db) => setFranchiseOwner(db, { teamId, discordUserId, label }));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/', 'layout');
  return { ok: 'Franchise owner saved.' };
}

export async function removeFranchiseOwnerAction(form: FormData) {
  await requireAdmin();
  const teamId = text(form, 'teamId');
  const discordUserId = text(form, 'discordUserId');
  if (!teamId || !discordUserId) return;
  await updateDB((db) => removeFranchiseOwner(db, { teamId, discordUserId }));
  revalidatePath('/', 'layout');
}

export async function addLeagueAdminAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  await requireAdmin();
  const discordUserId = text(form, 'discordUserId');
  const label = text(form, 'label');
  if (!discordUserId) return { error: 'Enter a Discord User ID.' };
  try {
    const saved = await updateDB((db) => addLeagueAdmin(db, { discordUserId, label }));
    revalidatePath('/', 'layout');
    return {
      ok: `Added league admin ${saved.label ? `${saved.label} (${saved.discordUserId})` : saved.discordUserId}. If they signed in over 7 days ago, they must refresh Discord sign-in on /account.`,
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function removeLeagueAdminAction(form: FormData) {
  await requireAdmin();
  const discordUserId = text(form, 'discordUserId');
  if (!discordUserId) return;
  await updateDB((db) => removeLeagueAdmin(db, { discordUserId, envAdminIds: envAdminIds() }));
  revalidatePath('/', 'layout');
}
