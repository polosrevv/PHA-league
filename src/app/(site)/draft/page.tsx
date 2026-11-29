import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import PlayerAvatar from '@/components/PlayerAvatar';
import SeasonSelect from '@/components/SeasonSelect';
import TeamLogo from '@/components/TeamLogo';
import { getDraft, getPlayers, getSeasons, getTeams } from '@/data/repo';
import { draftSlots, onTheClock } from '@/lib/draft';
import { getAvatars } from '@/lib/roblox';
import type { Player } from '@/lib/types';
import { resolveSeason } from '../resolve';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Draft' };

// The draft board: every pick by round, who is on the clock, and who is still available.
export default async function DraftPage(props: PageProps<'/draft'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [draft, teams, players, seasons] = await Promise.all([getDraft(season.id), getTeams(), getPlayers(), getSeasons()]);
  const header = (description: string) => (
    <PageHeader title="Draft" description={description} actions={<SeasonSelect seasons={seasons} current={season.number} />} />
  );
  if (!draft) {
    return (
      <>
        {header(`Season ${season.number}`)}
        <p className="empty card">There is no draft for season {season.number}.</p>
      </>
    );
  }

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  const pickBySpot = new Map(draft.picks.map((p) => [p.overall, p]));
  const slots = draftSlots(draft.order, draft.rounds, draft.snake);
  const clock = draft.status === 'live' ? onTheClock(draft) : null;
  const clockTeam = clock ? teamById.get(clock.teamId) : undefined;
  const pool = draft.pool
    .map((id) => playerById.get(id))
    .filter((p): p is Player => Boolean(p))
    .sort((a, b) => a.username.localeCompare(b.username));
  const avatarIds = [...draft.picks.map((p) => p.playerId), ...draft.pool]
    .map((id) => playerById.get(id)?.robloxUserId)
    .filter((id): id is number => typeof id === 'number' && id > 0);
  const avatars = await getAvatars(avatarIds);
  const rounds = Array.from({ length: draft.rounds }, (_, r) => r + 1);

  return (
    <>
      {header(
        `Season ${season.number}: ${draft.order.length} teams, ${draft.rounds} ${draft.rounds === 1 ? 'round' : 'rounds'}, ` +
          `${draft.snake ? 'snake order' : 'same order every round'} (${slots.length} picks).`,
      )}

      {draft.status === 'setup' ? (
        <p className={styles.done}>Draft order is set — waiting to start.</p>
      ) : clock && clockTeam ? (
        <div className={styles.clock} style={{ '--team': clockTeam.color } as React.CSSProperties}>
          <TeamLogo team={clockTeam} size={52} />
          <div>
            <p className={styles.clockLabel}>
              On the clock · Round {clock.round}, pick {clock.pick} (#{clock.overall} of {slots.length})
            </p>
            <p className={styles.clockTeam}>
              <Link href={`/teams/${clockTeam.id}`}>{clockTeam.name}</Link>
            </p>
          </div>
        </div>
      ) : (
        <p className={styles.done}>
          The draft is over. {draft.picks.length} {draft.picks.length === 1 ? 'player was' : 'players were'} picked.
        </p>
      )}

      {rounds.map((round) => {
        const inRound = slots.filter((s) => s.round === round);
        // Rounds skipped because the draft ended early aren't worth showing.
        if (draft.status === 'complete' && !inRound.some((s) => pickBySpot.has(s.overall))) return null;
        return (
          <section key={round} className={styles.round}>
            <h2>
              Round {round}
              {draft.snake && round % 2 === 0 && <span className={styles.reversed}> (reversed)</span>}
            </h2>
            <ol className={styles.board}>
              {inRound.map((slot) => {
                const pick = pickBySpot.get(slot.overall);
                const team = teamById.get(slot.teamId);
                if (!team) return null;
                const player = pick ? playerById.get(pick.playerId) : undefined;
                const now = clock?.overall === slot.overall;
                const emptyText = now ? 'On the clock' : draft.status === 'complete' ? 'Skipped' : 'Upcoming';
                return (
                  <li
                    key={slot.overall}
                    className={`${styles.spot} ${now ? styles.now : ''} ${pick ? '' : styles.open}`}
                    style={{ '--team': team.color } as React.CSSProperties}
                  >
                    <span className={styles.number}>{slot.overall}</span>
                    <Link href={`/teams/${team.id}`} className={styles.team}>
                      <TeamLogo team={team} size={26} />
                      <span>{team.shortName}</span>
                    </Link>
                    {player ? (
                      <Link href={`/players/${player.id}`} className={styles.player}>
                        <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={30} />
                        <strong>{player.username}</strong>
                      </Link>
                    ) : (
                      <span className={`${styles.player} muted`}>{emptyText}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {(draft.status === 'live' || (draft.status === 'setup' && pool.length > 0)) && (
        <section className={styles.round}>
          <h2>{draft.status === 'setup' ? `Draft pool (${pool.length})` : `Still available (${pool.length})`}</h2>
          {pool.length === 0 ? (
            <p className="empty card">Everyone in the pool has been picked.</p>
          ) : (
            <ul className={styles.pool}>
              {pool.map((p) => (
                <li key={p.id}>
                  <Link href={`/players/${p.id}`}>
                    <PlayerAvatar url={avatars.get(p.robloxUserId)} username={p.username} size={28} />
                    {p.username}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
