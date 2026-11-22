// Points scored in each game this season, as a bar chart above the game log.
// One series, so no legend: the heading names it. Hover or tab to a bar to see the number;
// each bar links to that game's box score. The game log table below is the full table view.
import Link from 'next/link';
import styles from './PointsChart.module.css';

export type ChartGame = { gameId: string; week: number; points: number; won: boolean; opponent: string };

// Round the top of the scale up to a tidy number so gridlines land on whole values.
function niceMax(value: number): number {
  return Math.max(10, Math.ceil(value / 10) * 10);
}

export default function PointsChart({ games }: { games: ChartGame[] }) {
  if (games.length === 0) return null;
  const max = niceMax(Math.max(...games.map((g) => g.points)));
  const best = Math.max(...games.map((g) => g.points));

  return (
    <figure className={styles.figure} aria-label="Points scored in each game">
      <div className={styles.plot}>
        {/* Quiet scale on the left; gridlines sit behind the bars. */}
        <div className={styles.yAxis} aria-hidden>
          <span>{max}</span>
          <span>{max / 2}</span>
          <span>0</span>
        </div>
        <div className={styles.bars}>
          {games.map((g) => (
            <Link
              key={g.gameId}
              href={`/games/${g.gameId}`}
              className={styles.column}
              aria-label={`Week ${g.week}: ${g.points} points, ${g.won ? 'win' : 'loss'} against ${g.opponent}`}
            >
              <span className={`${styles.value} ${g.points === best ? styles.always : ''}`}>{g.points}</span>
              <span className={styles.bar} style={{ height: `${(g.points / max) * 100}%` }} />
            </Link>
          ))}
        </div>
        <span aria-hidden />
        <div className={styles.labels} aria-hidden>
          {games.map((g) => (
            <span key={g.gameId}>
              Wk {g.week}
              <small className={g.won ? styles.w : styles.l}>{g.won ? 'W' : 'L'}</small>
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
