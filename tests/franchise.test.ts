import { describe, expect, it } from 'vitest';
import {
  acceptGameProposal, acceptSignOffer, acceptTradeProposal, addLeagueAdmin, cancelGameProposal, cancelSignOffer,
  cancelTradeProposal, declineGameProposal, declineSignOffer, declineTradeProposal,
  ownerReleasePlayer, ownerSignFreeAgent, proposeGame, proposeSignOffer, proposeTrade,
  removeFranchiseOwner, removeLeagueAdmin, setFranchiseOwner, updateFranchiseSettings, upsertPlayerCard,
} from '@/data/franchiseMutations';
import {
  addToDraftPool, createDraft, makeDraftPick, signPlayer, startDraft,
} from '@/data/mutations';
import { createInitialLeague } from '@/data/seed';

function baseLeague() {
  return createInitialLeague();
}

describe('franchise owners & permissions', () => {
  it('assigns and removes franchise owners with numeric Discord IDs', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '111111111111111111', label: '@ownerA' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '222222222222222222', label: '@ownerB' });
    expect(db.owners).toHaveLength(2);
    expect(() => setFranchiseOwner(db, { teamId: 'lal', discordUserId: 'not-numeric' })).toThrow(/Discord User ID/);
    expect(() => setFranchiseOwner(db, { teamId: 'nope', discordUserId: '111' })).toThrow(/team/);

    removeFranchiseOwner(db, { teamId: 'lal', discordUserId: '111111111111111111' });
    expect(db.owners).toHaveLength(1);
    expect(db.owners[0].teamId).toBe('bos');
  });

  it('adds and removes in-app league admins while protecting env admins', () => {
    const db = baseLeague();
    const added = addLeagueAdmin(db, { discordUserId: ' <@!333333333333333333> ', label: '@co-admin' });
    expect(added).toEqual({ discordUserId: '333333333333333333', label: '@co-admin' });
    expect(db.admins).toHaveLength(1);

    // Updating label updates in place without duplicating
    addLeagueAdmin(db, { discordUserId: '333333333333333333', label: '@commish2' });
    expect(db.admins).toHaveLength(1);
    expect(db.admins[0].label).toBe('@commish2');

    // Server env admins cannot be removed from UI
    const envIds = new Set(['999999999999999999']);
    expect(() => removeLeagueAdmin(db, { discordUserId: '999999999999999999', envAdminIds: envIds })).toThrow(
      /environment variables/,
    );

    removeLeagueAdmin(db, { discordUserId: '333333333333333333', envAdminIds: envIds });
    expect(db.admins).toHaveLength(0);
  });
});

describe('customizable player cards (separate from league stats)', () => {
  it('creates and updates a custom player card and free-agent profile without altering stats or rosters', () => {
    const db = baseLeague();
    const { player, card } = upsertPlayerCard(db, {
      robloxUserId: 9001,
      username: 'HooperOne',
      position: 'pg',
      secondaryPosition: 'sg',
      jerseyNumber: 7,
      height: `6'3"`,
      archetype: 'Playmaking Shot Creator',
      bio: 'Comp guard, active evenings EST.',
      theme: 'gold',
      lookingForTeam: true,
      now: '2026-11-30T00:00:00Z',
    });

    expect(player).toMatchObject({ robloxUserId: 9001, username: 'HooperOne' });
    expect(card).toMatchObject({
      robloxUserId: 9001,
      position: 'PG',
      secondaryPosition: 'SG',
      jerseyNumber: 7,
      theme: 'gold',
      lookingForTeam: true,
    });
    expect(db.roster).toHaveLength(0);
    expect(db.stats).toHaveLength(0);
    expect(db.transactions).toHaveLength(0);

    // Updating the card updates existing record rather than duplicating player or card.
    upsertPlayerCard(db, {
      robloxUserId: 9001,
      username: 'HooperOneRenamed',
      position: 'PG',
      secondaryPosition: 'PG', // ignored because equal to primary
      jerseyNumber: 1,
      theme: 'crimson',
      lookingForTeam: false,
      now: '2026-11-30T01:00:00Z',
    });
    expect(db.players).toHaveLength(1);
    expect(db.players[0].username).toBe('HooperOneRenamed');
    expect(db.cards).toHaveLength(1);
    expect(db.cards[0]).toMatchObject({ secondaryPosition: null, jerseyNumber: 1, theme: 'crimson', lookingForTeam: false });
  });

  it('validates positions and jersey numbers', () => {
    const db = baseLeague();
    expect(() =>
      upsertPlayerCard(db, { robloxUserId: 1, username: 'A', position: 'QB', jerseyNumber: 1 }),
    ).toThrow(/position/);
    expect(() =>
      upsertPlayerCard(db, { robloxUserId: 1, username: 'A', position: 'PG', jerseyNumber: 100 }),
    ).toThrow(/0 and 99/);
  });
});

describe('franchise owner signings, releases & settings', () => {
  it('allows an owner to sign free agents, set captain/note, and release only their own players', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '202' });

    upsertPlayerCard(db, {
      robloxUserId: 500,
      username: 'FreeAgentA',
      position: 'SF',
      lookingForTeam: true,
    });

    // Unauthorized user cannot sign
    expect(() =>
      ownerSignFreeAgent(db, { discordUserId: '999', teamId: 'lal', robloxUserId: 500, username: 'FreeAgentA' }),
    ).toThrow(/not a franchise owner/);

    const signed = ownerSignFreeAgent(db, {
      discordUserId: '101', teamId: 'lal', robloxUserId: 500, username: 'FreeAgentA',
    });
    expect(db.roster.find((r) => r.playerId === signed.id && r.toWeek === null)?.teamId).toBe('lal');
    expect(db.transactions.at(-1)).toMatchObject({ type: 'sign', toTeamId: 'lal', playerId: signed.id });
    expect(db.cards[0].lookingForTeam).toBe(false);

    // Owner updates captain & recruiting note
    updateFranchiseSettings(db, {
      discordUserId: '101',
      teamId: 'lal',
      captainPlayerId: signed.id,
      recruitingNote: 'Need a backup big',
    });
    expect(db.franchiseSettings[0]).toMatchObject({
      teamId: 'lal',
      captainPlayerId: signed.id,
      recruitingNote: 'Need a backup big',
    });

    // Other team owner cannot release Lakers player
    expect(() => ownerReleasePlayer(db, { discordUserId: '202', teamId: 'bos', playerId: signed.id })).toThrow(
      /not on your roster/,
    );

    // Lakers owner releases player -> captain clears
    ownerReleasePlayer(db, { discordUserId: '101', teamId: 'lal', playerId: signed.id });
    expect(db.roster.some((r) => r.playerId === signed.id && r.toWeek === null)).toBe(false);
    expect(db.franchiseSettings[0].captainPlayerId).toBeNull();
  });

  it('blocks signing players currently in a live draft pool', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    createDraft(db, { rounds: 2, snake: true });
    const prospect = addToDraftPool(db, { robloxUserId: 777, username: 'DraftProspect' });
    startDraft(db);

    expect(() =>
      ownerSignFreeAgent(db, { discordUserId: '101', teamId: 'lal', robloxUserId: 777, username: prospect.username }),
    ).toThrow(/live draft pool/);
  });
});

describe('two-owner trade proposals', () => {
  it('requires the receiving owner to accept before rosters update', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '202' });

    const pLal = ownerSignFreeAgent(db, { discordUserId: '101', teamId: 'lal', robloxUserId: 11, username: 'LakerOne' });
    const pBos = ownerSignFreeAgent(db, { discordUserId: '202', teamId: 'bos', robloxUserId: 22, username: 'CelticOne' });
    updateFranchiseSettings(db, { discordUserId: '101', teamId: 'lal', captainPlayerId: pLal.id, recruitingNote: '' });

    const offer = proposeTrade(db, {
      discordUserId: '101',
      fromTeamId: 'lal',
      toTeamId: 'bos',
      sendPlayerIds: [pLal.id],
      receivePlayerIds: [pBos.id],
      note: 'Guard swap',
      now: '2026-11-30T12:00:00Z',
    });
    expect(offer.status).toBe('pending');

    // Sender cannot accept their own trade proposal
    expect(() => acceptTradeProposal(db, { discordUserId: '101', proposalId: offer.id })).toThrow(/not a franchise owner/);

    // Receiving owner accepts -> rosters swap & transactions logged
    acceptTradeProposal(db, { discordUserId: '202', proposalId: offer.id });
    expect(offer.status).toBe('accepted');
    expect(db.roster.find((r) => r.playerId === pLal.id && r.toWeek === null)?.teamId).toBe('bos');
    expect(db.roster.find((r) => r.playerId === pBos.id && r.toWeek === null)?.teamId).toBe('lal');
    expect(db.franchiseSettings.find((s) => s.teamId === 'lal')?.captainPlayerId).toBeNull();
  });

  it('rejects stale trade acceptance if a player leaves, and supports decline & cancel', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '202' });

    const pLal = ownerSignFreeAgent(db, { discordUserId: '101', teamId: 'lal', robloxUserId: 11, username: 'LakerOne' });
    const pBos = ownerSignFreeAgent(db, { discordUserId: '202', teamId: 'bos', robloxUserId: 22, username: 'CelticOne' });

    const offer1 = proposeTrade(db, {
      discordUserId: '101', fromTeamId: 'lal', toTeamId: 'bos', sendPlayerIds: [pLal.id], receivePlayerIds: [pBos.id],
    });
    declineTradeProposal(db, { discordUserId: '202', proposalId: offer1.id });
    expect(offer1.status).toBe('declined');

    const offer2 = proposeTrade(db, {
      discordUserId: '101', fromTeamId: 'lal', toTeamId: 'bos', sendPlayerIds: [pLal.id], receivePlayerIds: [pBos.id],
    });
    cancelTradeProposal(db, { discordUserId: '101', proposalId: offer2.id });
    expect(offer2.status).toBe('cancelled');

    const offer3 = proposeTrade(db, {
      discordUserId: '101', fromTeamId: 'lal', toTeamId: 'bos', sendPlayerIds: [pLal.id], receivePlayerIds: [pBos.id],
    });
    ownerReleasePlayer(db, { discordUserId: '101', teamId: 'lal', playerId: pLal.id });
    expect(() => acceptTradeProposal(db, { discordUserId: '202', proposalId: offer3.id })).toThrow(/no longer/);
  });
});

describe('franchise owner self-scheduling with opponent approval', () => {
  it('adds a game to the official schedule only after the other owner accepts', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'gsw', discordUserId: '202' });

    const invite = proposeGame(db, {
      discordUserId: '101',
      proposedByTeamId: 'lal',
      opponentTeamId: 'gsw',
      week: 2,
      homeOrAway: 'away',
      scheduledTime: 'Saturday 9:00 PM EST',
    });

    expect(invite).toMatchObject({ status: 'pending', week: 2, homeTeamId: 'gsw', awayTeamId: 'lal', gameId: null });
    expect(db.games).toHaveLength(0);

    // Proposer cannot self-accept
    expect(() => acceptGameProposal(db, { discordUserId: '101', proposalId: invite.id })).toThrow(/not a franchise owner/);

    // Duplicate invite blocked while pending
    expect(() =>
      proposeGame(db, { discordUserId: '202', proposedByTeamId: 'gsw', opponentTeamId: 'lal', week: 2, homeOrAway: 'home' }),
    ).toThrow(/pending game invite/);

    // Opponent accepts -> official game added
    acceptGameProposal(db, { discordUserId: '202', proposalId: invite.id });
    expect(invite.status).toBe('accepted');
    expect(invite.gameId).toBeTruthy();
    expect(db.games).toHaveLength(1);
    expect(db.games[0]).toMatchObject({
      id: invite.gameId,
      week: 2,
      homeTeamId: 'gsw',
      awayTeamId: 'lal',
      status: 'scheduled',
      scheduledTime: 'Saturday 9:00 PM EST',
    });

    // Cannot schedule a second game in Week 2 for GSW
    setFranchiseOwner(db, { teamId: 'mia', discordUserId: '303' });
    expect(() =>
      proposeGame(db, { discordUserId: '303', proposedByTeamId: 'mia', opponentTeamId: 'gsw', week: 2, homeOrAway: 'home' }),
    ).toThrow(/already plays in week 2/);
  });

  it('supports decline and cancel on game invites and blocks past weeks', () => {
    const db = baseLeague();
    db.seasons[0].currentWeek = 3;
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'okc', discordUserId: '202' });

    expect(() =>
      proposeGame(db, { discordUserId: '101', proposedByTeamId: 'lal', opponentTeamId: 'okc', week: 2, homeOrAway: 'home' }),
    ).toThrow(/3 to 10/);

    const inv1 = proposeGame(db, {
      discordUserId: '101', proposedByTeamId: 'lal', opponentTeamId: 'okc', week: 4, homeOrAway: 'home',
    });
    declineGameProposal(db, { discordUserId: '202', proposalId: inv1.id });
    expect(inv1.status).toBe('declined');
    expect(db.games).toHaveLength(0);

    const inv2 = proposeGame(db, {
      discordUserId: '101', proposedByTeamId: 'lal', opponentTeamId: 'okc', week: 4, homeOrAway: 'home',
    });
    cancelGameProposal(db, { discordUserId: '101', proposalId: inv2.id });
    expect(inv2.status).toBe('cancelled');
    expect(db.games).toHaveLength(0);
  });
});

describe('player-accepted signing offers', () => {
  it('requires player acceptance before joining roster and cancels competing offers', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '202' });
    upsertPlayerCard(db, {
      robloxUserId: 7001,
      username: 'WantedFA',
      position: 'PG',
      lookingForTeam: true,
    });

    const { player, offer: lalOffer } = proposeSignOffer(db, {
      discordUserId: '101',
      teamId: 'lal',
      robloxUserId: 7001,
      username: 'WantedFA',
      note: 'Starter PG role',
    });
    expect(lalOffer.status).toBe('pending');
    expect(lalOffer.note).toBe('Starter PG role');
    // Player is NOT on roster until they accept
    expect(db.roster.filter((r) => r.playerId === player.id)).toHaveLength(0);
    expect(db.transactions).toHaveLength(0);
    expect(db.cards[0].lookingForTeam).toBe(true);

    // Same team cannot duplicate a pending offer
    expect(() =>
      proposeSignOffer(db, { discordUserId: '101', teamId: 'lal', robloxUserId: 7001, username: 'WantedFA' }),
    ).toThrow(/already has a pending offer/);

    // Competing team can send an offer too
    const { offer: bosOffer } = proposeSignOffer(db, {
      discordUserId: '202',
      teamId: 'bos',
      robloxUserId: 7001,
      username: 'WantedFA',
    });

    // Wrong player cannot accept or decline
    expect(() => acceptSignOffer(db, { robloxUserId: 9999, offerId: lalOffer.id })).toThrow(/invited player/);
    expect(() => declineSignOffer(db, { robloxUserId: 9999, offerId: lalOffer.id })).toThrow(/invited player/);

    // Target player accepts LAL offer -> joins LAL, clears lookingForTeam, BOS offer cancelled
    acceptSignOffer(db, { robloxUserId: 7001, offerId: lalOffer.id });
    expect(lalOffer.status).toBe('accepted');
    expect(bosOffer.status).toBe('cancelled');
    expect(db.roster.find((r) => r.playerId === player.id && r.toWeek === null)?.teamId).toBe('lal');
    expect(db.transactions.at(-1)).toMatchObject({ type: 'sign', playerId: player.id, toTeamId: 'lal' });
    expect(db.cards[0].lookingForTeam).toBe(false);
  });

  it('supports player decline, owner cancel, and guards live draft / direct signing', () => {
    const db = baseLeague();
    setFranchiseOwner(db, { teamId: 'lal', discordUserId: '101' });
    setFranchiseOwner(db, { teamId: 'bos', discordUserId: '202' });

    const { offer: o1 } = proposeSignOffer(db, {
      discordUserId: '101',
      teamId: 'lal',
      robloxUserId: 8001,
      username: 'DecliningPlayer',
    });
    declineSignOffer(db, { robloxUserId: 8001, offerId: o1.id });
    expect(o1.status).toBe('declined');
    expect(db.roster).toHaveLength(0);

    // Owner can cancel their own pending offer; other owner cannot
    const { offer: o2 } = proposeSignOffer(db, {
      discordUserId: '101',
      teamId: 'lal',
      robloxUserId: 8001,
      username: 'DecliningPlayer',
    });
    expect(() => cancelSignOffer(db, { discordUserId: '202', offerId: o2.id })).toThrow(/not a franchise owner/);
    cancelSignOffer(db, { discordUserId: '101', offerId: o2.id });
    expect(o2.status).toBe('cancelled');

    // Player added to live draft cannot accept an earlier offer
    const { player: draftee, offer: preDraftOffer } = proposeSignOffer(db, {
      discordUserId: '101',
      teamId: 'lal',
      robloxUserId: 8002,
      username: 'DraftedKid',
    });
    createDraft(db, { rounds: 1, snake: false });
    addToDraftPool(db, { robloxUserId: 8002, username: draftee.username });
    startDraft(db);
    expect(() => acceptSignOffer(db, { robloxUserId: 8002, offerId: preDraftOffer.id })).toThrow(/live draft pool/);

    // Making the draft pick automatically cancels any pending offers
    makeDraftPick(db, draftee.id);
    expect(preDraftOffer.status).toBe('cancelled');

    // Direct admin signing marks matching offer accepted and competing offers cancelled
    const { offer: adminMatch } = proposeSignOffer(db, {
      discordUserId: '101',
      teamId: 'lal',
      robloxUserId: 8003,
      username: 'AutoSignedPlayer',
    });
    const { offer: otherTeamOffer } = proposeSignOffer(db, {
      discordUserId: '202',
      teamId: 'bos',
      robloxUserId: 8003,
      username: 'AutoSignedPlayer',
    });
    signPlayer(db, { username: 'AutoSignedPlayer', robloxUserId: 8003, teamId: 'lal', week: 1 });
    expect(adminMatch.status).toBe('accepted');
    expect(otherTeamOffer.status).toBe('cancelled');
  });
});
