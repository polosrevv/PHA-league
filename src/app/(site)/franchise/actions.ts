'use server';
import { revalidatePath } from 'next/cache';
import {
  acceptGameProposal, acceptSignOffer, acceptTradeProposal, cancelGameProposal,
  cancelSignOffer, cancelTradeProposal, declineGameProposal, declineSignOffer,
  declineTradeProposal, ownerReleasePlayer, proposeGame, proposeSignOffer,
  proposeTrade, updateFranchiseSettings,
} from '@/data/franchiseMutations';
import { updateDB } from '@/data/store';
import { getCurrentUser } from '@/lib/auth/current';
import { lookupRobloxUser } from '@/lib/roblox';
import type { MessageState } from '../admin/actions';

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

async function runWithUser(fn: (user: CurrentUser) => Promise<string | void>): Promise<MessageState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'Please sign in with Discord first.' };
  try {
    const ok = await fn(user);
    revalidatePath('/', 'layout');
    return ok ? { ok } : {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

async function runAsUser(fn: (discordUserId: string) => Promise<string | void>): Promise<MessageState> {
  return runWithUser((user) => fn(user.discordUserId));
}

export async function signFreeAgentFromCardsAction(form: FormData): Promise<MessageState> {
  const teamId = text(form, 'teamId');
  const robloxUserId = Number(text(form, 'robloxUserId'));
  const username = text(form, 'username');
  const note = text(form, 'note');
  if (!teamId || !Number.isSafeInteger(robloxUserId) || robloxUserId <= 0 || !username) {
    return { error: 'Missing player or team details.' };
  }
  return runAsUser(async (discordUserId) => {
    const { player } = await updateDB((db) =>
      proposeSignOffer(db, { discordUserId, teamId, robloxUserId, username, note }),
    );
    return `Signing offer sent to ${player.username}. They must accept it before joining your roster.`;
  });
}

export async function ownerSignFreeAgentAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  return signFreeAgentFromCardsAction(form);
}

export async function ownerSignByUsernameAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const teamId = text(form, 'teamId');
  const username = text(form, 'username');
  const note = text(form, 'note');
  if (!teamId || !username) return { error: 'Enter a Roblox username.' };

  return runAsUser(async (discordUserId) => {
    const found = await lookupRobloxUser(username);
    if (!found) throw new Error(`No Roblox account is called "${username}". Check the spelling.`);
    await updateDB((db) =>
      proposeSignOffer(db, {
        discordUserId,
        teamId,
        robloxUserId: found.robloxUserId,
        username: found.username,
        note,
      }),
    );
    return `Signing offer sent to ${found.username}. Waiting for them to accept.`;
  });
}

export async function respondSignOfferAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const offerId = text(form, 'offerId');
  const decision = text(form, 'decision');
  if (!offerId) return { error: 'Missing signing offer.' };

  return runWithUser(async (user) => {
    if (decision === 'cancel') {
      await updateDB((db) => cancelSignOffer(db, { discordUserId: user.discordUserId, offerId }));
      return 'Signing offer cancelled.';
    }
    if (!user.robloxUserId) {
      throw new Error('Verify your Roblox account on the Account page first to respond to offers.');
    }
    const robloxUserId = user.robloxUserId;
    if (decision === 'accept') {
      let joinedTeamName = 'team';
      await updateDB((db) => {
        const { offer } = acceptSignOffer(db, { robloxUserId, offerId });
        joinedTeamName = db.teams.find((t) => t.id === offer.teamId)?.name ?? 'team';
      });
      return `Offer accepted — welcome to the ${joinedTeamName}!`;
    }
    if (decision === 'decline') {
      await updateDB((db) => declineSignOffer(db, { robloxUserId, offerId }));
      return 'Signing offer declined.';
    }
    throw new Error('Invalid signing offer action.');
  });
}

export async function ownerReleasePlayerAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const teamId = text(form, 'teamId');
  const playerId = text(form, 'playerId');
  if (!teamId || !playerId) return { error: 'Missing player.' };
  return runAsUser(async (discordUserId) => {
    await updateDB((db) => ownerReleasePlayer(db, { discordUserId, teamId, playerId }));
    return 'Released player to free agency.';
  });
}

export async function updateFranchiseSettingsAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const teamId = text(form, 'teamId');
  const captainPlayerId = text(form, 'captainPlayerId') || null;
  const recruitingNote = text(form, 'recruitingNote');
  if (!teamId) return { error: 'Missing team.' };
  return runAsUser(async (discordUserId) => {
    await updateDB((db) => updateFranchiseSettings(db, { discordUserId, teamId, captainPlayerId, recruitingNote }));
    return 'Updated franchise settings.';
  });
}

export async function proposeTradeAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const fromTeamId = text(form, 'fromTeamId');
  const toTeamId = text(form, 'toTeamId');
  const sendPlayerIds = form.getAll('sendPlayerIds').filter((v): v is string => typeof v === 'string');
  const receivePlayerIds = form.getAll('receivePlayerIds').filter((v): v is string => typeof v === 'string');
  const note = text(form, 'note');
  if (!fromTeamId || !toTeamId) return { error: 'Pick a trade partner team.' };

  return runAsUser(async (discordUserId) => {
    await updateDB((db) =>
      proposeTrade(db, { discordUserId, fromTeamId, toTeamId, sendPlayerIds, receivePlayerIds, note }),
    );
    return 'Trade offer sent. Waiting for the other franchise owner to accept.';
  });
}

export async function respondTradeAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const proposalId = text(form, 'proposalId');
  const decision = text(form, 'decision');
  if (!proposalId) return { error: 'Missing trade proposal.' };

  return runAsUser(async (discordUserId) => {
    await updateDB((db) => {
      if (decision === 'accept') acceptTradeProposal(db, { discordUserId, proposalId });
      else if (decision === 'decline') declineTradeProposal(db, { discordUserId, proposalId });
      else if (decision === 'cancel') cancelTradeProposal(db, { discordUserId, proposalId });
      else throw new Error('Invalid trade action.');
    });
    if (decision === 'accept') return 'Trade accepted and rosters updated.';
    if (decision === 'decline') return 'Trade offer declined.';
    return 'Trade offer cancelled.';
  });
}

export async function proposeGameAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const proposedByTeamId = text(form, 'proposedByTeamId');
  const opponentTeamId = text(form, 'opponentTeamId');
  const week = Number(text(form, 'week'));
  const homeOrAway = text(form, 'homeOrAway') === 'away' ? 'away' : 'home';
  const scheduledTime = text(form, 'scheduledTime');
  if (!proposedByTeamId || !opponentTeamId) return { error: 'Pick an opponent team.' };

  return runAsUser(async (discordUserId) => {
    await updateDB((db) =>
      proposeGame(db, { discordUserId, proposedByTeamId, opponentTeamId, week, homeOrAway, scheduledTime }),
    );
    return `Game invite for Week ${week} sent. Waiting for the other owner to accept.`;
  });
}

export async function respondGameAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const proposalId = text(form, 'proposalId');
  const decision = text(form, 'decision');
  if (!proposalId) return { error: 'Missing game invite.' };

  return runAsUser(async (discordUserId) => {
    await updateDB((db) => {
      if (decision === 'accept') acceptGameProposal(db, { discordUserId, proposalId });
      else if (decision === 'decline') declineGameProposal(db, { discordUserId, proposalId });
      else if (decision === 'cancel') cancelGameProposal(db, { discordUserId, proposalId });
      else throw new Error('Invalid game invite action.');
    });
    if (decision === 'accept') return 'Matchup accepted and added to the official schedule.';
    if (decision === 'decline') return 'Game invite declined.';
    return 'Game invite cancelled.';
  });
}
