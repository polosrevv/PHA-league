// Pure mutations for customizable player cards, franchise owner roster moves,
// two-owner trade proposals, self-scheduled game proposals, and team settings.
import { normalizeDiscordId } from '@/lib/auth/admin';
import {
  CARD_THEMES, PLAYER_POSITIONS, type CardTheme, type GameProposal, type LeagueAdmin, type Player, type PlayerCard,
  type PlayerPosition, type SignOffer, type TradeProposal,
} from '@/lib/types';
import type { LeagueData } from './fake/generate';
import {
  addScheduledGame, currentSeason, ensurePlayerProfile, openEntry, releasePlayer, requireTeam, signPlayer, tradePlayer,
} from './mutations';

export const MAX_ROSTER_SIZE = 15;

function nextPrefixedId(items: { id: string }[], prefix: string): string {
  const next = items.reduce((max, x) => Math.max(max, Number(x.id.replace(/\D/g, '')) || 0), 0) + 1;
  return `${prefix}-${next}`;
}

export function requireOwner(db: LeagueData, discordUserId: string, teamId: string) {
  requireTeam(db, teamId);
  if (!db.owners.some((o) => o.teamId === teamId && o.discordUserId === discordUserId)) {
    throw new Error('You are not a franchise owner for that team.');
  }
}

function teamRosterCount(db: LeagueData, seasonId: string, teamId: string): number {
  return db.roster.filter((r) => r.seasonId === seasonId && r.teamId === teamId && r.toWeek === null).length;
}

// ---------- Admin assignment of league admins & franchise owners ----------

function requireDiscordUserId(raw: string): string {
  const id = normalizeDiscordId(raw);
  if (!id) throw new Error('Enter a valid numeric Discord User ID.');
  return id;
}

export function addLeagueAdmin(
  db: LeagueData,
  input: { discordUserId: string; label?: string },
): LeagueAdmin {
  const discordUserId = requireDiscordUserId(input.discordUserId);
  const label = input.label?.trim().slice(0, 60);
  db.admins ??= [];
  const existing = db.admins.find((a) => a.discordUserId === discordUserId);
  if (existing) {
    if (label !== undefined) existing.label = label || undefined;
    return existing;
  }
  const created: LeagueAdmin = { discordUserId, ...(label ? { label } : {}) };
  db.admins.push(created);
  return created;
}

export function removeLeagueAdmin(
  db: LeagueData,
  input: { discordUserId: string; envAdminIds?: Set<string> },
) {
  const discordUserId = requireDiscordUserId(input.discordUserId);
  if (input.envAdminIds?.has(discordUserId)) {
    throw new Error('This admin is set in server environment variables and must be removed there.');
  }
  db.admins = (db.admins ?? []).filter((a) => a.discordUserId !== discordUserId);
}

export function setFranchiseOwner(
  db: LeagueData,
  input: { teamId: string; discordUserId: string; label?: string },
) {
  requireTeam(db, input.teamId);
  const discordUserId = requireDiscordUserId(input.discordUserId);
  const label = input.label?.trim().slice(0, 60);
  const existing = db.owners.find((o) => o.teamId === input.teamId && o.discordUserId === discordUserId);
  if (existing) {
    if (label !== undefined) existing.label = label || undefined;
    return existing;
  }
  const created = { teamId: input.teamId, discordUserId, ...(label ? { label } : {}) };
  db.owners.push(created);
  return created;
}

export function removeFranchiseOwner(db: LeagueData, input: { teamId: string; discordUserId: string }) {
  db.owners = db.owners.filter((o) => !(o.teamId === input.teamId && o.discordUserId === input.discordUserId));
}

// ---------- Customizable player cards (separate from official league stats) ----------

export type CardInput = {
  robloxUserId: number;
  username: string;
  position: string;
  secondaryPosition?: string | null;
  jerseyNumber?: number | null;
  archetype?: string;
  height?: string;
  bio?: string;
  theme?: string;
  lookingForTeam?: boolean;
  now?: string;
};

export function upsertPlayerCard(db: LeagueData, input: CardInput): { player: Player; card: PlayerCard } {
  if (!Number.isSafeInteger(input.robloxUserId) || input.robloxUserId <= 0) {
    throw new Error('Link a valid Roblox account first.');
  }
  const username = input.username.trim();
  if (!username) throw new Error('Missing Roblox username.');

  const position = input.position.trim().toUpperCase() as PlayerPosition;
  if (!PLAYER_POSITIONS.includes(position)) throw new Error('Pick a primary position (PG, SG, SF, PF, or C).');

  let secondaryPosition: PlayerPosition | null = null;
  const rawSec = input.secondaryPosition?.trim().toUpperCase();
  if (rawSec) {
    if (!PLAYER_POSITIONS.includes(rawSec as PlayerPosition)) throw new Error('Invalid secondary position.');
    if (rawSec !== position) secondaryPosition = rawSec as PlayerPosition;
  }

  let jerseyNumber: number | null = null;
  if (input.jerseyNumber !== undefined && input.jerseyNumber !== null) {
    if (!Number.isInteger(input.jerseyNumber) || input.jerseyNumber < 0 || input.jerseyNumber > 99) {
      throw new Error('Jersey number must be between 0 and 99.');
    }
    jerseyNumber = input.jerseyNumber;
  }

  const rawTheme = (input.theme ?? 'team').trim() as CardTheme;
  const theme: CardTheme = CARD_THEMES.includes(rawTheme) ? rawTheme : 'team';
  const height = (input.height ?? '').trim().slice(0, 12);
  const archetype = (input.archetype ?? '').trim().slice(0, 40);
  const bio = (input.bio ?? '').trim().slice(0, 200);
  const lookingForTeam = Boolean(input.lookingForTeam);
  const updatedAt = input.now ?? new Date().toISOString();

  // Ensure a league player profile exists (so free agents appear in /cards and can be signed),
  // without altering roster history or official game stats.
  let player = db.players.find((p) => p.robloxUserId === input.robloxUserId);
  if (!player) {
    const next = db.players.reduce((max, p) => Math.max(max, Number(p.id.replace(/\D/g, '')) || 0), 0) + 1;
    player = { id: `player-${next}`, robloxUserId: input.robloxUserId, username };
    db.players.push(player);
  } else {
    player.username = username;
  }

  const card: PlayerCard = {
    robloxUserId: input.robloxUserId,
    position,
    secondaryPosition,
    jerseyNumber,
    archetype,
    height,
    bio,
    theme,
    lookingForTeam,
    updatedAt,
  };
  const index = db.cards.findIndex((c) => c.robloxUserId === input.robloxUserId);
  if (index === -1) db.cards.push(card);
  else db.cards[index] = card;

  return { player, card };
}

// ---------- Franchise owner roster moves & team settings ----------

function ensureSigningEligible(
  db: LeagueData,
  teamId: string,
  robloxUserId: number,
  rosterFullMessage = `Your roster already has ${MAX_ROSTER_SIZE} players.`,
): { season: ReturnType<typeof currentSeason>; existing: Player | undefined } {
  const season = currentSeason(db);
  if (season.status === 'complete') throw new Error('This season is finished. Start the next season first.');
  if (teamRosterCount(db, season.id, teamId) >= MAX_ROSTER_SIZE) {
    throw new Error(rosterFullMessage);
  }
  const existing = db.players.find((p) => p.robloxUserId === robloxUserId);
  if (existing && openEntry(db, existing.id)) {
    throw new Error(`${existing.username} is already on a team. Trade them instead.`);
  }
  const draft = db.drafts.find((d) => d.seasonId === season.id);
  if (existing && draft?.status === 'live' && draft.pool.includes(existing.id)) {
    throw new Error(`${existing.username} is in the live draft pool — draft them instead.`);
  }
  return { season, existing };
}

function finalizeSigning(
  db: LeagueData,
  seasonId: string,
  week: number,
  input: { teamId: string; robloxUserId: number; username: string },
): Player {
  const signed = signPlayer(db, {
    robloxUserId: input.robloxUserId,
    username: input.username,
    teamId: input.teamId,
    week,
  });

  // Automatically remove from non-live draft pool if present and mark no longer looking for a team.
  const draft = db.drafts.find((d) => d.seasonId === seasonId);
  if (draft && draft.status !== 'complete') {
    draft.pool = draft.pool.filter((id) => id !== signed.id);
  }
  const card = db.cards.find((c) => c.robloxUserId === signed.robloxUserId);
  if (card) card.lookingForTeam = false;
  return signed;
}

function requirePendingOffer(db: LeagueData, offerId: string): SignOffer {
  db.signOffers ??= [];
  const offer = db.signOffers.find((o) => o.id === offerId);
  if (!offer) throw new Error('That signing offer does not exist.');
  if (offer.status !== 'pending') throw new Error(`This signing offer has already been ${offer.status}.`);
  return offer;
}

function requireInvitedPendingOffer(db: LeagueData, offerId: string, robloxUserId: number): SignOffer {
  db.signOffers ??= [];
  const offer = db.signOffers.find((o) => o.id === offerId);
  if (!offer) throw new Error('That signing offer does not exist.');
  if (offer.robloxUserId !== robloxUserId) {
    throw new Error('Only the invited player can respond to this signing offer.');
  }
  if (offer.status !== 'pending') throw new Error(`This signing offer has already been ${offer.status}.`);
  return offer;
}

export function ownerSignFreeAgent(
  db: LeagueData,
  input: { discordUserId: string; teamId: string; robloxUserId: number; username: string },
): Player {
  requireOwner(db, input.discordUserId, input.teamId);
  const { season } = ensureSigningEligible(db, input.teamId, input.robloxUserId);
  return finalizeSigning(db, season.id, season.currentWeek, input);
}

// Sends a contract/signing offer from a franchise owner that the player must accept before joining.
export function proposeSignOffer(
  db: LeagueData,
  input: {
    discordUserId: string;
    teamId: string;
    robloxUserId: number;
    username: string;
    note?: string;
    now?: string;
  },
): { player: Player; offer: SignOffer } {
  requireOwner(db, input.discordUserId, input.teamId);
  requireTeam(db, input.teamId);
  const { season } = ensureSigningEligible(db, input.teamId, input.robloxUserId);
  const player = ensurePlayerProfile(db, { username: input.username, robloxUserId: input.robloxUserId });

  db.signOffers ??= [];
  const duplicate = db.signOffers.some(
    (o) =>
      o.seasonId === season.id &&
      o.teamId === input.teamId &&
      o.playerId === player.id &&
      o.status === 'pending',
  );
  if (duplicate) {
    const teamName = db.teams.find((t) => t.id === input.teamId)?.shortName ?? 'Your team';
    throw new Error(`${teamName} already has a pending offer out to ${player.username}.`);
  }

  const offer: SignOffer = {
    id: nextPrefixedId(db.signOffers, 'offer'),
    seasonId: season.id,
    teamId: input.teamId,
    playerId: player.id,
    robloxUserId: player.robloxUserId,
    note: (input.note ?? '').trim().slice(0, 200),
    status: 'pending',
    createdAt: input.now ?? new Date().toISOString(),
  };
  db.signOffers.unshift(offer);
  return { player, offer };
}

export function acceptSignOffer(
  db: LeagueData,
  input: { robloxUserId: number; offerId: string },
): { player: Player; offer: SignOffer } {
  const offer = requireInvitedPendingOffer(db, input.offerId, input.robloxUserId);

  requireTeam(db, offer.teamId);
  const team = db.teams.find((t) => t.id === offer.teamId);
  const season = currentSeason(db);
  if (season.id !== offer.seasonId) {
    throw new Error('This signing offer is from a previous season.');
  }

  const playerRecord = db.players.find((p) => p.id === offer.playerId);
  const username = playerRecord?.username ?? `User ${offer.robloxUserId}`;
  ensureSigningEligible(
    db,
    offer.teamId,
    offer.robloxUserId,
    `${team?.name ?? 'That team'} already has ${MAX_ROSTER_SIZE} players.`,
  );

  const player = finalizeSigning(db, season.id, season.currentWeek, {
    teamId: offer.teamId,
    robloxUserId: offer.robloxUserId,
    username,
  });
  offer.status = 'accepted';
  return { player, offer };
}

export function declineSignOffer(db: LeagueData, input: { robloxUserId: number; offerId: string }) {
  const offer = requireInvitedPendingOffer(db, input.offerId, input.robloxUserId);
  offer.status = 'declined';
}

export function cancelSignOffer(db: LeagueData, input: { discordUserId: string; offerId: string }) {
  const offer = requirePendingOffer(db, input.offerId);
  requireOwner(db, input.discordUserId, offer.teamId);
  offer.status = 'cancelled';
}

export function ownerReleasePlayer(
  db: LeagueData,
  input: { discordUserId: string; teamId: string; playerId: string },
) {
  requireOwner(db, input.discordUserId, input.teamId);
  const season = currentSeason(db);
  if (season.status === 'complete') throw new Error('This season is finished.');
  const entry = openEntry(db, input.playerId);
  if (!entry || entry.teamId !== input.teamId) {
    throw new Error('That player is not on your roster.');
  }
  releasePlayer(db, input.playerId, season.currentWeek);
}

export function updateFranchiseSettings(
  db: LeagueData,
  input: { discordUserId: string; teamId: string; captainPlayerId: string | null; recruitingNote: string },
) {
  requireOwner(db, input.discordUserId, input.teamId);
  const captainPlayerId = input.captainPlayerId?.trim() || null;
  if (captainPlayerId) {
    const entry = openEntry(db, captainPlayerId);
    if (!entry || entry.teamId !== input.teamId) {
      throw new Error('The team captain must currently be on your roster.');
    }
  }
  const recruitingNote = input.recruitingNote.trim().slice(0, 200);
  const existing = db.franchiseSettings.find((s) => s.teamId === input.teamId);
  if (existing) {
    existing.captainPlayerId = captainPlayerId;
    existing.recruitingNote = recruitingNote;
  } else {
    db.franchiseSettings.push({ teamId: input.teamId, captainPlayerId, recruitingNote });
  }
}

// ---------- Franchise owner trade proposals ----------

export function proposeTrade(
  db: LeagueData,
  input: {
    discordUserId: string;
    fromTeamId: string;
    toTeamId: string;
    sendPlayerIds: string[];
    receivePlayerIds: string[];
    note?: string;
    now?: string;
  },
): TradeProposal {
  requireOwner(db, input.discordUserId, input.fromTeamId);
  const season = currentSeason(db);
  if (season.status !== 'regular') throw new Error('Trades can only be proposed during the regular season.');
  if (input.fromTeamId === input.toTeamId) throw new Error("You can't trade with your own team.");
  requireTeam(db, input.toTeamId);

  const sendIds = [...new Set(input.sendPlayerIds.filter(Boolean))];
  const receiveIds = [...new Set(input.receivePlayerIds.filter(Boolean))];
  if (sendIds.length === 0 || receiveIds.length === 0) {
    throw new Error('Select at least one player from each team.');
  }

  for (const id of sendIds) {
    const e = openEntry(db, id);
    if (!e || e.teamId !== input.fromTeamId) throw new Error('All outgoing players must be on your roster.');
  }
  for (const id of receiveIds) {
    const e = openEntry(db, id);
    if (!e || e.teamId !== input.toTeamId) throw new Error('All requested players must be on the other team.');
  }

  const proposal: TradeProposal = {
    id: nextPrefixedId(db.tradeProposals, 'trade'),
    seasonId: season.id,
    fromTeamId: input.fromTeamId,
    toTeamId: input.toTeamId,
    sendPlayerIds: sendIds,
    receivePlayerIds: receiveIds,
    note: (input.note ?? '').trim().slice(0, 200),
    status: 'pending',
    createdAt: input.now ?? new Date().toISOString(),
  };
  db.tradeProposals.unshift(proposal);
  return proposal;
}

export function acceptTradeProposal(
  db: LeagueData,
  input: { discordUserId: string; proposalId: string },
): TradeProposal {
  const proposal = db.tradeProposals.find((t) => t.id === input.proposalId);
  if (!proposal) throw new Error('That trade proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This trade has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.toTeamId);

  const season = currentSeason(db);
  if (season.id !== proposal.seasonId || season.status !== 'regular') {
    throw new Error('Trades can only be accepted during the same regular season.');
  }

  for (const id of proposal.sendPlayerIds) {
    const e = openEntry(db, id);
    if (!e || e.teamId !== proposal.fromTeamId) {
      throw new Error('One of the offered players is no longer on that team.');
    }
  }
  for (const id of proposal.receivePlayerIds) {
    const e = openEntry(db, id);
    if (!e || e.teamId !== proposal.toTeamId) {
      throw new Error('One of the requested players is no longer on your roster.');
    }
  }

  const fromCountAfter =
    teamRosterCount(db, season.id, proposal.fromTeamId) - proposal.sendPlayerIds.length + proposal.receivePlayerIds.length;
  const toCountAfter =
    teamRosterCount(db, season.id, proposal.toTeamId) - proposal.receivePlayerIds.length + proposal.sendPlayerIds.length;
  if (fromCountAfter > MAX_ROSTER_SIZE || toCountAfter > MAX_ROSTER_SIZE) {
    throw new Error(`This trade would put a roster over the ${MAX_ROSTER_SIZE}-player limit.`);
  }

  for (const id of proposal.sendPlayerIds) tradePlayer(db, id, proposal.toTeamId, season.currentWeek);
  for (const id of proposal.receivePlayerIds) tradePlayer(db, id, proposal.fromTeamId, season.currentWeek);
  proposal.status = 'accepted';
  return proposal;
}

export function declineTradeProposal(db: LeagueData, input: { discordUserId: string; proposalId: string }) {
  const proposal = db.tradeProposals.find((t) => t.id === input.proposalId);
  if (!proposal) throw new Error('That trade proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This trade has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.toTeamId);
  proposal.status = 'declined';
}

export function cancelTradeProposal(db: LeagueData, input: { discordUserId: string; proposalId: string }) {
  const proposal = db.tradeProposals.find((t) => t.id === input.proposalId);
  if (!proposal) throw new Error('That trade proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This trade has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.fromTeamId);
  proposal.status = 'cancelled';
}

// ---------- Franchise owner self-scheduling (two-owner approval) ----------

export function proposeGame(
  db: LeagueData,
  input: {
    discordUserId: string;
    proposedByTeamId: string;
    opponentTeamId: string;
    week: number;
    homeOrAway: 'home' | 'away';
    scheduledTime?: string;
    now?: string;
  },
): GameProposal {
  requireOwner(db, input.discordUserId, input.proposedByTeamId);
  const season = currentSeason(db);
  if (season.status !== 'regular') throw new Error('Games can only be scheduled during the regular season.');
  if (!Number.isInteger(input.week) || input.week < season.currentWeek || input.week > season.totalWeeks) {
    throw new Error(`Pick a week from ${season.currentWeek} to ${season.totalWeeks}.`);
  }
  requireTeam(db, input.opponentTeamId);
  if (input.proposedByTeamId === input.opponentTeamId) throw new Error("A team can't schedule a game against itself.");

  const weekGames = db.games.filter(
    (g) => g.seasonId === season.id && g.week === input.week && g.phase === 'regular',
  );
  for (const teamId of [input.proposedByTeamId, input.opponentTeamId]) {
    if (weekGames.some((g) => g.homeTeamId === teamId || g.awayTeamId === teamId)) {
      const name = db.teams.find((t) => t.id === teamId)!.shortName;
      throw new Error(`The ${name} already plays in week ${input.week}.`);
    }
  }

  const duplicate = db.gameProposals.some(
    (p) =>
      p.seasonId === season.id &&
      p.week === input.week &&
      p.status === 'pending' &&
      ((p.proposedByTeamId === input.proposedByTeamId && p.toTeamId === input.opponentTeamId) ||
        (p.proposedByTeamId === input.opponentTeamId && p.toTeamId === input.proposedByTeamId)),
  );
  if (duplicate) throw new Error(`There is already a pending game invite between those teams for week ${input.week}.`);

  const [homeTeamId, awayTeamId] =
    input.homeOrAway === 'home'
      ? [input.proposedByTeamId, input.opponentTeamId]
      : [input.opponentTeamId, input.proposedByTeamId];

  const proposal: GameProposal = {
    id: nextPrefixedId(db.gameProposals, 'gp'),
    seasonId: season.id,
    week: input.week,
    proposedByTeamId: input.proposedByTeamId,
    toTeamId: input.opponentTeamId,
    homeTeamId,
    awayTeamId,
    scheduledTime: (input.scheduledTime ?? '').trim().slice(0, 60),
    status: 'pending',
    gameId: null,
    createdAt: input.now ?? new Date().toISOString(),
  };
  db.gameProposals.unshift(proposal);
  return proposal;
}

export function acceptGameProposal(
  db: LeagueData,
  input: { discordUserId: string; proposalId: string },
): GameProposal {
  const proposal = db.gameProposals.find((p) => p.id === input.proposalId);
  if (!proposal) throw new Error('That game proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This game invite has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.toTeamId);

  const season = currentSeason(db);
  if (season.id !== proposal.seasonId || season.status !== 'regular') {
    throw new Error('This game invite is no longer active for the current regular season.');
  }

  const game = addScheduledGame(db, proposal.week, proposal.homeTeamId, proposal.awayTeamId);
  if (proposal.scheduledTime) game.scheduledTime = proposal.scheduledTime;
  proposal.status = 'accepted';
  proposal.gameId = game.id;
  return proposal;
}

export function declineGameProposal(db: LeagueData, input: { discordUserId: string; proposalId: string }) {
  const proposal = db.gameProposals.find((p) => p.id === input.proposalId);
  if (!proposal) throw new Error('That game proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This game invite has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.toTeamId);
  proposal.status = 'declined';
}

export function cancelGameProposal(db: LeagueData, input: { discordUserId: string; proposalId: string }) {
  const proposal = db.gameProposals.find((p) => p.id === input.proposalId);
  if (!proposal) throw new Error('That game proposal does not exist.');
  if (proposal.status !== 'pending') throw new Error(`This game invite has already been ${proposal.status}.`);
  requireOwner(db, input.discordUserId, proposal.proposedByTeamId);
  proposal.status = 'cancelled';
}
