import type { Metadata } from 'next';
import Link from 'next/link';
import GameGrid from '@/components/GameGrid';
import PageHeader from '@/components/PageHeader';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCardTile from '@/components/PlayerCardTile';
import TeamLogo from '@/components/TeamLogo';
import { MAX_ROSTER_SIZE } from '@/data/franchiseMutations';
import {
  getDraft, getFranchiseSettings, getGameProposals, getGames, getOwnedTeamIds, getPlayerCards,
  getPlayers, getRoster, getSeason, getSignOffers, getTeams, getTradeProposals,
} from '@/data/repo';
import { getCurrentUser } from '@/lib/auth/current';
import { draftSlots } from '@/lib/draft';
import { fmtOrdinal, fmtRecord } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { computeStandings } from '@/lib/standings';
import adminStyles from '../admin/admin.module.css';
import {
  FranchiseSettingsForm, GameProposalControls, ProposeGameForm, ProposeTradeForm,
  ReleasePlayerForm, SignByUsernameForm, SignFreeAgentButton, SignOfferControls, TradeProposalControls,
} from './FranchiseForms';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Franchise Office' };

type Tab = 'roster' | 'trades' | 'schedule' | 'settings';

export default async function FranchisePage(props: PageProps<'/franchise'>) {
  const query = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <PageHeader title="Franchise office" description="Sign in with Discord to manage your franchise." />
        <div className="card">
          <p style={{ marginTop: 0 }}>
            Franchise owners can sign free agents, propose &amp; accept trades, and schedule games with other owners here.
          </p>
          <Link href="/account" className={adminStyles.button}>
            Sign in with Discord
          </Link>
        </div>
      </>
    );
  }

  const ownedIds = await getOwnedTeamIds(user.discordUserId);
  if (ownedIds.length === 0) {
    return (
      <>
        <PageHeader title="Franchise office" description={`Signed in as @${user.username}.`} />
        <div className="card">
          <p style={{ marginTop: 0 }}>
            Your Discord account isn&apos;t assigned as a franchise owner for a team yet.
          </p>
          <p className="muted" style={{ marginBottom: 14 }}>
            If you run a team, send your Discord User ID (<code>{user.discordUserId}</code>) to a league admin so they can
            add you in <strong>Admin → Franchise Owners</strong>.
          </p>
          <div className={adminStyles.row}>
            <Link href="/cards" className={adminStyles.button}>
              Browse player cards &amp; free agents
            </Link>
            <Link href="/account" className={adminStyles.ghost}>
              Account page
            </Link>
          </div>
        </div>
      </>
    );
  }

  const requestedTeam = typeof query.team === 'string' ? query.team : '';
  const selectedTeamId = ownedIds.includes(requestedTeam) ? requestedTeam : ownedIds[0];
  const rawTab = typeof query.tab === 'string' ? query.tab : 'roster';
  const tab: Tab = ['roster', 'trades', 'schedule', 'settings'].includes(rawTab) ? (rawTab as Tab) : 'roster';

  const [season, teams, players, cards, allSettings] = await Promise.all([
    getSeason(), getTeams(), getPlayers(), getPlayerCards(), getFranchiseSettings(),
  ]);
  const [games, roster, tradeProposals, gameProposals, signOffers, draft] = season
    ? await Promise.all([
        getGames(season.id), getRoster(season.id), getTradeProposals(season.id),
        getGameProposals(season.id), getSignOffers(season.id), getDraft(season.id),
      ])
    : [[], [], [], [], [], null];

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const cardByRoblox = new Map(cards.map((c) => [c.robloxUserId, c]));
  const team = teamById.get(selectedTeamId)!;
  const standing = computeStandings(teams, games).find((r) => r.teamId === team.id);
  const teamSetting = allSettings.find((s) => s.teamId === team.id);

  // Active rosters across the whole league (for your roster, free agents, and trade targets).
  const activeByPlayer = new Map<string, string>();
  for (const r of roster) {
    if (r.toWeek === null) activeByPlayer.set(r.playerId, r.teamId);
  }

  const myRosterPlayers = players
    .filter((p) => activeByPlayer.get(p.id) === team.id)
    .sort((a, b) => a.username.localeCompare(b.username));

  const freeAgents = players
    .filter((p) => !activeByPlayer.has(p.id))
    .map((p) => ({ player: p, card: cardByRoblox.get(p.robloxUserId) ?? null }))
    .sort((a, b) => {
      const score = (x: typeof a) => (x.card?.lookingForTeam ? 2 : x.card ? 1 : 0);
      return score(b) - score(a) || a.player.username.localeCompare(b.player.username);
    });

  const avatars = await getAvatars([
    ...myRosterPlayers.map((p) => p.robloxUserId),
    ...freeAgents.map((f) => f.player.robloxUserId),
  ]);

  const otherTeams = [...teams]
    .filter((t) => t.id !== team.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Pending / historical proposals involving this team
  const incomingTrades = tradeProposals.filter((t) => t.toTeamId === team.id && t.status === 'pending');
  const outgoingTrades = tradeProposals.filter((t) => t.fromTeamId === team.id && t.status === 'pending');
  const pastTrades = tradeProposals.filter(
    (t) => (t.fromTeamId === team.id || t.toTeamId === team.id) && t.status !== 'pending',
  );

  const incomingGames = gameProposals.filter((g) => g.toTeamId === team.id && g.status === 'pending');
  const outgoingGames = gameProposals.filter((g) => g.proposedByTeamId === team.id && g.status === 'pending');
  const pastGames = gameProposals.filter(
    (g) => (g.proposedByTeamId === team.id || g.toTeamId === team.id) && g.status !== 'pending',
  );

  const outgoingSignOffers = signOffers.filter((o) => o.teamId === team.id && o.status === 'pending');
  const pastSignOffers = signOffers.filter((o) => o.teamId === team.id && o.status !== 'pending');
  const pendingOfferPlayerIds = new Set(outgoingSignOffers.map((o) => o.playerId));

  const weeks = season
    ? Array.from({ length: Math.max(0, season.totalWeeks - season.currentWeek + 1) }, (_, i) => season.currentWeek + i)
    : [];
  const bookedTeamsByWeek: Record<number, string[]> = {};
  for (const w of weeks) {
    bookedTeamsByWeek[w] = games
      .filter((g) => g.week === w && g.phase === 'regular')
      .flatMap((g) => [g.homeTeamId, g.awayTeamId]);
  }
  const teamGames = games
    .filter((g) => g.homeTeamId === team.id || g.awayTeamId === team.id)
    .sort((a, b) => a.week - b.week);

  const captain = teamSetting?.captainPlayerId ? playerById.get(teamSetting.captainPlayerId) : undefined;
  const draftPicksForTeam = draft
    ? draftSlots(draft.order, draft.rounds, draft.snake).filter((s) => s.teamId === team.id)
    : [];

  const tabHref = (t: Tab) => `/franchise?team=${encodeURIComponent(team.id)}&tab=${t}`;
  const playerNames = (ids: string[]) => ids.map((id) => playerById.get(id)?.username ?? 'Unknown').join(', ');

  return (
    <>
      <PageHeader
        title="Franchise office"
        description={`Manage rosters, free agents, trades, and game scheduling for ${team.name}.`}
        actions={
          <Link href={`/teams/${team.id}`} className={adminStyles.ghost}>
            Public team page ↗
          </Link>
        }
      />

      {ownedIds.length > 1 && (
        <nav className={adminStyles.subnav} aria-label="Your owned teams" style={{ marginBottom: 16 }}>
          {ownedIds.map((id) => {
            const t = teamById.get(id);
            if (!t) return null;
            return (
              <Link
                key={id}
                href={`/franchise?team=${encodeURIComponent(id)}&tab=${tab}`}
                style={id === team.id ? { borderColor: 'var(--gold)', fontWeight: 800 } : undefined}
              >
                {t.name}
              </Link>
            );
          })}
        </nav>
      )}

      <div
        className={styles.hero}
        style={{ '--team': team.color, '--team-2': team.secondaryColor } as React.CSSProperties}
      >
        <div className={styles.heroLeft}>
          <span className={styles.heroLogo}>
            <TeamLogo team={team} size={56} />
          </span>
          <div>
            <span className={styles.heroMeta}>
              {season ? `Season ${season.number} · Week ${season.currentWeek} of ${season.totalWeeks}` : 'Offseason'}
            </span>
            <h2 className={styles.heroTitle}>{team.name}</h2>
            <span className={styles.heroMeta}>
              {standing ? `${fmtRecord(standing.wins, standing.losses)} (${fmtOrdinal(standing.rank)})` : '0-0'} ·{' '}
              {myRosterPlayers.length}/{MAX_ROSTER_SIZE} players
              {captain ? ` · Captain: ${captain.username}` : ''}
            </span>
          </div>
        </div>
      </div>

      {(incomingTrades.length > 0 || incomingGames.length > 0) && (
        <div className={styles.alertStrip}>
          <span>Action needed:</span>
          {incomingTrades.length > 0 && (
            <Link href={tabHref('trades')}>
              {incomingTrades.length} incoming trade {incomingTrades.length === 1 ? 'offer' : 'offers'} →
            </Link>
          )}
          {incomingGames.length > 0 && (
            <Link href={tabHref('schedule')}>
              {incomingGames.length} incoming game {incomingGames.length === 1 ? 'invite' : 'invites'} →
            </Link>
          )}
        </div>
      )}

      <div className="pill-tabs" style={{ marginBottom: 24 }}>
        <Link href={tabHref('roster')} aria-current={tab === 'roster' ? 'page' : undefined}>
          Roster &amp; free agents ({myRosterPlayers.length})
        </Link>
        <Link href={tabHref('trades')} aria-current={tab === 'trades' ? 'page' : undefined}>
          Trades{incomingTrades.length > 0 ? ` (${incomingTrades.length})` : ''}
        </Link>
        <Link href={tabHref('schedule')} aria-current={tab === 'schedule' ? 'page' : undefined}>
          Schedule games{incomingGames.length > 0 ? ` (${incomingGames.length})` : ''}
        </Link>
        <Link href={tabHref('settings')} aria-current={tab === 'settings' ? 'page' : undefined}>
          Team settings &amp; draft
        </Link>
      </div>

      {tab === 'roster' && (
        <div className={adminStyles.stack}>
          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Current roster ({myRosterPlayers.length} / {MAX_ROSTER_SIZE})</h3>
            <ul className={adminStyles.games}>
              {myRosterPlayers.map((p) => {
                const card = cardByRoblox.get(p.robloxUserId);
                return (
                  <li key={p.id}>
                    <span className={adminStyles.matchup}>
                      <PlayerAvatar url={avatars.get(p.robloxUserId)} username={p.username} size={30} />
                      <Link href={`/players/${p.id}`}>{p.username}</Link>
                      {teamSetting?.captainPlayerId === p.id && <span className={styles.badge}>Captain</span>}
                      {card && (
                        <span className="muted" style={{ fontSize: '0.86rem', fontWeight: 500 }}>
                          {card.position}
                          {card.jerseyNumber !== null ? ` #${card.jerseyNumber}` : ''}
                        </span>
                      )}
                    </span>
                    <ReleasePlayerForm teamId={team.id} playerId={p.id} username={p.username} />
                  </li>
                );
              })}
              {myRosterPlayers.length === 0 && (
                <li className="muted">No players on your roster yet. Send a signing offer to a free agent below.</li>
              )}
            </ul>
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Send signing offer by Roblox username</h3>
            <p className="muted" style={{ marginTop: 0 }}>
              Know a player&apos;s exact Roblox username? Send them a roster offer — they join once they accept on their
              Account or Player Cards page.
            </p>
            <SignByUsernameForm teamId={team.id} />
          </section>

          {(outgoingSignOffers.length > 0 || pastSignOffers.length > 0) && (
            <section className={adminStyles.panel}>
              <h3 style={{ marginTop: 0 }}>Outgoing signing offers ({outgoingSignOffers.length} pending)</h3>
              <ul className={adminStyles.games}>
                {outgoingSignOffers.map((offer) => {
                  const target = playerById.get(offer.playerId);
                  return (
                    <li key={offer.id}>
                      <div style={{ flex: 1, minWidth: 220 }}>
                        <span className={`${styles.badge} ${styles.badgePending}`}>Pending</span>{' '}
                        <strong>{target?.username ?? `User ${offer.robloxUserId}`}</strong>
                        {offer.note && (
                          <div className="muted" style={{ fontSize: '0.86rem', marginTop: 2 }}>
                            Note: {offer.note}
                          </div>
                        )}
                      </div>
                      <SignOfferControls offerId={offer.id} mode="owner" />
                    </li>
                  );
                })}
                {pastSignOffers.slice(0, 8).map((offer) => {
                  const target = playerById.get(offer.playerId);
                  const statusClass =
                    offer.status === 'accepted'
                      ? styles.badgeAccepted
                      : offer.status === 'declined'
                        ? styles.badgeDeclined
                        : '';
                  return (
                    <li key={offer.id}>
                      <div style={{ flex: 1 }}>
                        <span className={`${styles.badge} ${statusClass}`}>{offer.status}</span>{' '}
                        <strong>{target?.username ?? `User ${offer.robloxUserId}`}</strong>
                        {offer.note && (
                          <span className="muted" style={{ fontSize: '0.85rem' }}> — {offer.note}</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className={adminStyles.stack}>
            <div className={adminStyles.row} style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>Free agents available ({freeAgents.length})</h3>
              <Link href="/cards">Browse full player cards page →</Link>
            </div>
            {freeAgents.length === 0 ? (
              <p className="empty card">
                No unsigned players in free agency yet. Players who sign in and make a player card appear here automatically.
              </p>
            ) : (
              <div className={styles.faGrid}>
                {freeAgents.map(({ player, card }) => (
                  <PlayerCardTile
                    key={player.id}
                    playerId={player.id}
                    robloxUserId={player.robloxUserId}
                    username={player.username}
                    avatarUrl={avatars.get(player.robloxUserId)}
                    card={card}
                    action={
                      <SignFreeAgentButton
                        teamId={team.id}
                        teamShortName={team.shortName}
                        robloxUserId={player.robloxUserId}
                        username={player.username}
                        offerPending={pendingOfferPlayerIds.has(player.id)}
                      />
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'trades' && (
        <div className={adminStyles.stack}>
          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Incoming trade offers ({incomingTrades.length})</h3>
            {incomingTrades.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No pending trade offers sent to {team.shortName}.</p>
            ) : (
              <ul className={adminStyles.games}>
                {incomingTrades.map((t) => {
                  const from = teamById.get(t.fromTeamId);
                  return (
                    <li key={t.id}>
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div>
                          <strong>From {from?.name ?? t.fromTeamId}</strong>
                        </div>
                        <div className="muted" style={{ fontSize: '0.9rem', marginTop: 2 }}>
                          You receive: <strong>{playerNames(t.sendPlayerIds)}</strong> · You send:{' '}
                          <strong>{playerNames(t.receivePlayerIds)}</strong>
                        </div>
                        {t.note && <div className="muted" style={{ fontSize: '0.86rem' }}>Note: {t.note}</div>}
                      </div>
                      <TradeProposalControls proposalId={t.id} mode="incoming" />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Propose a trade</h3>
            {season?.status !== 'regular' ? (
              <p className="muted" style={{ margin: 0 }}>Trades are only open during the regular season.</p>
            ) : (
              <ProposeTradeForm
                teamId={team.id}
                myPlayers={myRosterPlayers.map((p) => ({
                  id: p.id,
                  username: p.username,
                  position: cardByRoblox.get(p.robloxUserId)?.position,
                }))}
                otherTeams={otherTeams.map((other) => ({
                  id: other.id,
                  name: other.name,
                  players: players
                    .filter((p) => activeByPlayer.get(p.id) === other.id)
                    .sort((a, b) => a.username.localeCompare(b.username))
                    .map((p) => ({
                      id: p.id,
                      username: p.username,
                      position: cardByRoblox.get(p.robloxUserId)?.position,
                    })),
                }))}
              />
            )}
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Sent &amp; recent trade offers</h3>
            {outgoingTrades.length === 0 && pastTrades.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No sent or completed trade offers yet.</p>
            ) : (
              <ul className={adminStyles.games}>
                {outgoingTrades.map((t) => (
                  <li key={t.id}>
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <span className={`${styles.badge} ${styles.badgePending}`}>Pending</span>{' '}
                      <strong>To {teamById.get(t.toTeamId)?.name}</strong>
                      <div className="muted" style={{ fontSize: '0.9rem', marginTop: 2 }}>
                        Send: {playerNames(t.sendPlayerIds)} · Receive: {playerNames(t.receivePlayerIds)}
                      </div>
                    </div>
                    <TradeProposalControls proposalId={t.id} mode="outgoing" />
                  </li>
                ))}
                {pastTrades.slice(0, 10).map((t) => {
                  const statusClass =
                    t.status === 'accepted' ? styles.badgeAccepted : t.status === 'declined' ? styles.badgeDeclined : '';
                  const other = teamById.get(t.fromTeamId === team.id ? t.toTeamId : t.fromTeamId);
                  return (
                    <li key={t.id}>
                      <div style={{ flex: 1 }}>
                        <span className={`${styles.badge} ${statusClass}`}>{t.status}</span>{' '}
                        <strong>
                          {t.fromTeamId === team.id ? 'To' : 'From'} {other?.name}
                        </strong>
                        <div className="muted" style={{ fontSize: '0.88rem' }}>
                          {playerNames(t.sendPlayerIds)} ↔ {playerNames(t.receivePlayerIds)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'schedule' && (
        <div className={adminStyles.stack}>
          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Incoming game invites ({incomingGames.length})</h3>
            {incomingGames.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No pending game invites from other owners.</p>
            ) : (
              <ul className={adminStyles.games}>
                {incomingGames.map((g) => {
                  const home = teamById.get(g.homeTeamId);
                  const away = teamById.get(g.awayTeamId);
                  const sender = teamById.get(g.proposedByTeamId);
                  return (
                    <li key={g.id}>
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div>
                          <strong>
                            Week {g.week}: {away?.shortName} at {home?.shortName}
                          </strong>{' '}
                          <span className="muted">(invited by {sender?.shortName})</span>
                        </div>
                        {g.scheduledTime && (
                          <div className="muted" style={{ fontSize: '0.9rem' }}>
                            Proposed time: {g.scheduledTime}
                          </div>
                        )}
                      </div>
                      <GameProposalControls proposalId={g.id} mode="incoming" />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Propose a game to another owner</h3>
            {season?.status !== 'regular' ? (
              <p className="muted" style={{ margin: 0 }}>Regular-season games can only be scheduled during the regular season.</p>
            ) : (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  Pick an open week and opponent. Once the other franchise owner accepts, the game goes onto the
                  official league schedule.
                </p>
                <ProposeGameForm
                  teamId={team.id}
                  weeks={weeks}
                  opponents={otherTeams.map((t) => ({ id: t.id, name: t.name }))}
                  bookedTeamsByWeek={bookedTeamsByWeek}
                />
              </>
            )}
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Sent &amp; recent game invites</h3>
            {outgoingGames.length === 0 && pastGames.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No outgoing or resolved game invites yet.</p>
            ) : (
              <ul className={adminStyles.games}>
                {outgoingGames.map((g) => (
                  <li key={g.id}>
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <span className={`${styles.badge} ${styles.badgePending}`}>Pending</span>{' '}
                      <strong>
                        Week {g.week}: {teamById.get(g.awayTeamId)?.shortName} at {teamById.get(g.homeTeamId)?.shortName}
                      </strong>
                      {g.scheduledTime && <span className="muted"> · {g.scheduledTime}</span>}
                    </div>
                    <GameProposalControls proposalId={g.id} mode="outgoing" />
                  </li>
                ))}
                {pastGames.slice(0, 10).map((g) => {
                  const statusClass =
                    g.status === 'accepted' ? styles.badgeAccepted : g.status === 'declined' ? styles.badgeDeclined : '';
                  return (
                    <li key={g.id}>
                      <div style={{ flex: 1 }}>
                        <span className={`${styles.badge} ${statusClass}`}>{g.status}</span>{' '}
                        <strong>
                          Week {g.week}: {teamById.get(g.awayTeamId)?.shortName} at {teamById.get(g.homeTeamId)?.shortName}
                        </strong>
                        {g.scheduledTime && <span className="muted"> · {g.scheduledTime}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={adminStyles.stack}>
            <h3 style={{ margin: 0 }}>Confirmed schedule ({teamGames.length})</h3>
            <GameGrid games={teamGames} teams={teams} />
          </section>
        </div>
      )}

      {tab === 'settings' && (
        <div className={adminStyles.twoCol}>
          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Team captain &amp; recruiting note</h3>
            <FranchiseSettingsForm
              teamId={team.id}
              rosterPlayers={myRosterPlayers.map((p) => ({ id: p.id, username: p.username }))}
              initialCaptainId={teamSetting?.captainPlayerId ?? null}
              initialNote={teamSetting?.recruitingNote ?? ''}
            />
          </section>

          <section className={adminStyles.panel}>
            <h3 style={{ marginTop: 0 }}>Draft picks</h3>
            {!draft ? (
              <p className="muted" style={{ margin: 0 }}>No draft has been set up for this season yet.</p>
            ) : draftPicksForTeam.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>{team.shortName} doesn&apos;t have picks in this draft order.</p>
            ) : (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  Draft status: <strong>{draft.status}</strong>. <Link href="/draft">Open draft board →</Link>
                </p>
                <ul className={adminStyles.games}>
                  {draftPicksForTeam.map((slot) => {
                    const made = draft.picks.find((p) => p.overall === slot.overall);
                    const pickedPlayer = made ? playerById.get(made.playerId) : undefined;
                    return (
                      <li key={slot.overall}>
                        <span className={adminStyles.matchup}>
                          Round {slot.round}, pick {slot.pick} (#{slot.overall})
                        </span>
                        <span className={adminStyles.status}>
                          {pickedPlayer ? pickedPlayer.username : draft.status === 'complete' ? 'Skipped' : 'Upcoming'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
