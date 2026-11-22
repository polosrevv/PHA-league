import type { Metadata } from 'next';
import SeasonSelect from '@/components/SeasonSelect';
import TransactionText from '@/components/TransactionText';
import { getPlayers, getSeasons, getTeams, getTransactions } from '@/data/repo';
import { resolveLeagueSeason } from '../resolve';

export const metadata: Metadata = { title: 'Transactions' };

export default async function TransactionsPage(props: PageProps<'/[league]/transactions'>) {
  const { league, season } = await resolveLeagueSeason(props.params, props.searchParams);
  const [transactions, players, teams, seasons] = await Promise.all([
    getTransactions(season.id),
    getPlayers(league),
    getTeams(league),
    getSeasons(league),
  ]);
  const playerById = new Map(players.map((p) => [p.id, p]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  // Newest week first.
  const weeks = [...new Set(transactions.map((t) => t.week))].sort((a, b) => b - a);

  return (
    <>
      <div className="page-head">
        <h1>{league.toUpperCase()} Transactions</h1>
        <SeasonSelect seasons={seasons} current={season.number} />
      </div>
      {weeks.length === 0 && <p className="empty card">No transactions yet this season.</p>}
      {weeks.map((week) => (
        <section key={week} className="section">
          <h2>Week {week}</h2>
          <div className="card">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {transactions
                .filter((t) => t.week === week)
                .map((tx) => (
                  <li key={tx.id}>
                    <TransactionText tx={tx} players={playerById} teams={teamById} league={league} />
                  </li>
                ))}
            </ul>
          </div>
        </section>
      ))}
    </>
  );
}
