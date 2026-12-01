import Link from 'next/link';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getSeason, getSeries, getTeams } from '@/data/repo';
import { addPlayoffGameAction, startNextSeasonAction } from '../actions';
import styles from '../admin.module.css';
import StartPlayoffsForm from './StartPlayoffsForm';

const ROUND_NAMES = ['Quarterfinals', 'Semifinals', 'Final'];

// Run the season: start the playoffs, play each series, crown a champion, start the next season.
export default async function AdminSeason() {
  const season = await getSeason();
  if (!season) return <p className="empty card">There is no season yet.</p>;
  const [teams, games, series] = await Promise.all([getTeams(), getGames(season.id), getSeries(season.id)]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const regular = games.filter((g) => g.phase === 'regular');
  const unplayed = regular.filter((g) => g.status === 'scheduled').length;

  if (season.status === 'regular') {
    return (
      <section className={styles.panel}>
        <h3>Season {season.number}: regular season</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          {regular.length === 0
            ? 'No regular-season games have been scheduled yet.'
            : unplayed > 0
              ? `${unplayed} regular-season games still need a result. Once they're in, start the playoffs here.`
              : 'Every regular-season game has a result. Starting the playoffs locks in the top 8 from the standings.'}
        </p>
        <StartPlayoffsForm disabled={regular.length === 0 || unplayed > 0} />
      </section>
    );
  }

  const champion = season.championTeamId ? teamById.get(season.championTeamId) : undefined;

  return (
    <div className={styles.stack}>
      {champion && (
        <section className={`${styles.panel} ${styles.row}`}>
          <TeamLogo team={champion} size={56} />
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0 }}>Season {season.number} champions: {champion.name}</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              The season is complete. Starting the next one keeps every player on their current team and makes a new
              schedule.
            </p>
          </div>
          <form action={startNextSeasonAction}>
            <button type="submit" className={styles.button}>
              Start season {season.number + 1}
            </button>
          </form>
        </section>
      )}

      {ROUND_NAMES.map((name, round) => (
        <section key={name}>
          <h2>{name}</h2>
          <ul className={styles.games}>
            {series
              .filter((s) => s.round === round)
              .map((s) => {
                const top = s.topTeamId ? teamById.get(s.topTeamId) : undefined;
                const bottom = s.bottomTeamId ? teamById.get(s.bottomTeamId) : undefined;
                const waiting = games.find((g) => g.seriesId === s.id && g.status === 'scheduled');
                const played = games.filter((g) => g.seriesId === s.id && g.status !== 'scheduled').length;
                return (
                  <li key={s.id}>
                    <span className={styles.matchup}>
                      {top ? (
                        <>
                          <TeamLogo team={top} size={22} /> ({s.topSeed}) {top.shortName}
                        </>
                      ) : (
                        'To be decided'
                      )}
                      {' vs '}
                      {bottom ? (
                        <>
                          <TeamLogo team={bottom} size={22} /> ({s.bottomSeed}) {bottom.shortName}
                        </>
                      ) : (
                        'To be decided'
                      )}
                    </span>
                    <span className={styles.status}>
                      Best of {s.bestOf}: {s.topWins}-{s.bottomWins}
                      {s.winnerId ? `, ${teamById.get(s.winnerId)?.shortName} win` : ''}
                    </span>
                    {waiting ? (
                      <Link href={`/admin/games/${waiting.id}`} className={styles.button}>
                        Enter game {played + 1}
                      </Link>
                    ) : !s.winnerId && top && bottom ? (
                      <form action={addPlayoffGameAction}>
                        <input type="hidden" name="seriesId" value={s.id} />
                        <button type="submit" className={styles.button}>
                          Add game {played + 1}
                        </button>
                      </form>
                    ) : null}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
