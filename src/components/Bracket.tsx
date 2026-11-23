import Link from 'next/link';
import type { BracketMatchup, BracketSlot, Bracket as BracketData } from '@/lib/playoffs';
import type { Team } from '@/lib/types';
import styles from './Bracket.module.css';
import TeamLogo from './TeamLogo';

type Props = {
  bracket: BracketData;
  teams: Team[];
  records?: Map<string, string>; // e.g. "lal" -> "5-1", shown next to each team
};

// Splits a round's games into pairs; each pair feeds one game in the next round.
function pairs(matchups: BracketMatchup[]): BracketMatchup[][] {
  const out: BracketMatchup[][] = [];
  for (let i = 0; i < matchups.length; i += 2) out.push(matchups.slice(i, i + 2));
  return out;
}

// Rounds side by side, joined by bracket lines, on wide screens; stacked on phones.
export default function Bracket({ bracket, teams, records }: Props) {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const lastRound = bracket.rounds.length - 1;

  const slot = (s: BracketSlot, wins: number | undefined, m: BracketMatchup) => {
    const team = s ? teamById.get(s.teamId) : undefined;
    if (!s || !team) {
      return (
        <div className={`${styles.slot} ${styles.tbd}`}>
          <span className={styles.seed} />
          To be decided
        </div>
      );
    }
    // Once a series is decided, the winner is bold and the eliminated team is faded.
    const state = m.winnerId ? (m.winnerId === team.id ? styles.won : styles.out) : '';
    return (
      <div className={`${styles.slot} ${state}`} style={{ '--team': team.color } as React.CSSProperties}>
        <span className={styles.seed}>{s.seed}</span>
        <TeamLogo team={team} size={24} />
        <Link href={`/teams/${team.id}`} className={styles.team}>
          <span className="name-full">{team.name}</span>
          <span className="name-short">{team.shortName}</span>
        </Link>
        {wins !== undefined ? (
          <span className={styles.wins}>{wins}</span>
        ) : (
          records?.get(team.id) && <span className={styles.record}>{records.get(team.id)}</span>
        )}
      </div>
    );
  };

  const game = (m: BracketMatchup, key: number, isFinal: boolean) => (
    <div key={key} className={`${styles.matchup} ${isFinal ? styles.final : ''}`}>
      {slot(m.top, m.topWins, m)}
      {slot(m.bottom, m.bottomWins, m)}
      {m.bestOf && m.bestOf > 1 && <span className={styles.bestOf}>Best of {m.bestOf}</span>}
    </div>
  );

  return (
    <div className={styles.bracket}>
      {bracket.rounds.map((round, r) => (
        <div key={round.name} className={`${styles.round} ${r > 0 ? styles.fed : ''}`}>
          <h3 className={styles.roundName}>{round.name}</h3>
          <div className={styles.matchups}>
            {r === lastRound
              ? round.matchups.map((m, i) => game(m, i, true))
              : pairs(round.matchups).map((pair, p) => (
                  <div key={p} className={styles.pair}>
                    {pair.map((m, i) => game(m, i, false))}
                  </div>
                ))}
          </div>
        </div>
      ))}
    </div>
  );
}
