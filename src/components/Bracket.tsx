import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import type { BracketSlot, Bracket as BracketData } from '@/lib/playoffs';
import type { Team } from '@/lib/types';
import styles from './Bracket.module.css';

type Props = { bracket: BracketData; teams: Team[]; league: LeagueId };

// Rounds side by side on wide screens, stacked on phones. Empty slots say "TBD".
export default function Bracket({ bracket, teams, league }: Props) {
  const teamById = new Map(teams.map((t) => [t.id, t]));

  const slot = (s: BracketSlot) => {
    const team = s ? teamById.get(s.teamId) : undefined;
    if (!s || !team) {
      return (
        <div className={`${styles.slot} ${styles.tbd}`}>
          <span className={styles.seed} />
          TBD
        </div>
      );
    }
    return (
      <div className={styles.slot}>
        <span className={styles.seed}>{s.seed}</span>
        <span className={styles.swatch} style={{ background: team.color }} />
        <Link href={`/${league}/teams/${team.id}`}>{team.name}</Link>
      </div>
    );
  };

  return (
    <div className={styles.bracket}>
      {bracket.rounds.map((round) => (
        <div key={round.name} className={styles.round}>
          <h3 className={styles.roundName}>{round.name}</h3>
          <div className={styles.matchups}>
            {round.matchups.map((m, i) => (
              <div key={i} className={styles.matchup}>
                {slot(m.top)}
                {slot(m.bottom)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
