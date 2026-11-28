import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import PlayerAvatar from '@/components/PlayerAvatar';
import SeasonSelect from '@/components/SeasonSelect';
import TransactionText from '@/components/TransactionText';
import { getPlayers, getSeasons, getTeams, getTransactions } from '@/data/repo';
import { getAvatars } from '@/lib/roblox';
import type { Transaction } from '@/lib/types';
import { resolveSeason } from '../resolve';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Transactions' };

// The word on each move's badge.
const LABEL: Record<Transaction['type'], string> = { sign: 'Signed', release: 'Released', trade: 'Traded', draft: 'Drafted' };

export default async function TransactionsPage(props: PageProps<'/transactions'>) {
  const { season } = await resolveSeason(props.searchParams);
  const [transactions, players, teams, seasons] = await Promise.all([
    getTransactions(season.id),
    getPlayers(),
    getTeams(),
    getSeasons(),
  ]);
  const playerById = new Map(players.map((p) => [p.id, p]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const avatars = await getAvatars(
    transactions
      .map((t) => playerById.get(t.playerId)?.robloxUserId)
      .filter((id): id is number => typeof id === 'number' && id > 0),
  );
  // Newest week first.
  const weeks = [...new Set(transactions.map((t) => t.week))].sort((a, b) => b - a);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Draft picks, signings, releases and trades, newest first."
        actions={<SeasonSelect seasons={seasons} current={season.number} />}
      />
      {weeks.length === 0 && <p className="empty card">No transactions yet this season.</p>}

      {/* A timeline: each week is a stop on the line, with that week's moves beside it. */}
      <ol className={styles.timeline}>
        {weeks.map((week) => (
          <li key={week} className={styles.week}>
            <h2 className={styles.weekTitle}>Week {week}</h2>
            <ul className={styles.moves}>
              {transactions
                .filter((t) => t.week === week)
                .map((tx) => {
                  const player = playerById.get(tx.playerId);
                  return (
                    <li key={tx.id} className={styles.move}>
                      <span className={`${styles.badge} ${styles[tx.type]}`}>{LABEL[tx.type]}</span>
                      <PlayerAvatar
                        url={player ? avatars.get(player.robloxUserId) : undefined}
                        username={player?.username ?? '?'}
                        size={36}
                      />
                      <span className={styles.text}>
                        <TransactionText tx={tx} players={playerById} teams={teamById} />
                      </span>
                    </li>
                  );
                })}
            </ul>
          </li>
        ))}
      </ol>
    </>
  );
}
