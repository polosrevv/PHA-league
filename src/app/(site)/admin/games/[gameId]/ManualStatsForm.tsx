'use client';
import { useActionState, useState, useTransition } from 'react';
import TeamLogo from '@/components/TeamLogo';
import { emptyLine, points } from '@/lib/stats';
import type { StatLine, Team } from '@/lib/types';
import { addPlayerToStatSheetAction, saveManualGameAction, type ManualStatsState } from '../../actions';
import styles from '../../admin.module.css';
import tableStyles from './ManualStatsForm.module.css';

export type RosterOption = { playerId: string; username: string };

type InitialLine = { playerId: string; teamId: string; stats: StatLine };

type Props = {
  gameId: string;
  home: Team;
  away: Team;
  homeRoster: RosterOption[];
  awayRoster: RosterOption[];
  freeAgents?: string[];
  initialLines?: InitialLine[];
  initialPotg?: string | null;
  submitLabel?: string;
};

type StatColumn = { key: keyof StatLine; label: string; title: string; signed?: boolean };

const COLUMNS: StatColumn[] = [
  { key: 'TwosMade', label: '2PM', title: '2-pointers made' },
  { key: 'TwosAttempted', label: '2PA', title: '2-pointers attempted' },
  { key: 'ThreesMade', label: '3PM', title: '3-pointers made' },
  { key: 'ThreesAttempted', label: '3PA', title: '3-pointers attempted' },
  { key: 'FreeThrowsMade', label: 'FTM', title: 'Free throws made' },
  { key: 'FreeThrowsAttempted', label: 'FTA', title: 'Free throws attempted' },
  { key: 'OffensiveRebounds', label: 'ORB', title: 'Offensive rebounds' },
  { key: 'DefensiveRebounds', label: 'DRB', title: 'Defensive rebounds' },
  { key: 'Assists', label: 'AST', title: 'Assists' },
  { key: 'Steals', label: 'STL', title: 'Steals' },
  { key: 'Blocks', label: 'BLK', title: 'Blocks' },
  { key: 'Turnovers', label: 'TOV', title: 'Turnovers' },
  { key: 'Fouls', label: 'PF', title: 'Personal fouls' },
  { key: 'PlusMinus', label: '+/-', title: 'Plus/minus', signed: true },
];

const ATTEMPT_PAIR: Partial<Record<keyof StatLine, keyof StatLine>> = {
  TwosMade: 'TwosAttempted',
  ThreesMade: 'ThreesAttempted',
  FreeThrowsMade: 'FreeThrowsAttempted',
};

type RowMap = Record<string, { played: boolean; stats: StatLine }>;

function buildInitialRows(roster: RosterOption[], initialLines?: InitialLine[]): RowMap {
  const byId = new Map((initialLines ?? []).map((l) => [l.playerId, l.stats]));
  const map: RowMap = {};
  for (const p of roster) {
    const existing = byId.get(p.playerId);
    map[p.playerId] = {
      played: Boolean(existing),
      stats: existing ? { ...existing } : emptyLine(),
    };
  }
  return map;
}

export default function ManualStatsForm({
  gameId,
  home,
  away,
  homeRoster,
  awayRoster,
  freeAgents = [],
  initialLines,
  initialPotg,
  submitLabel = 'Save game',
}: Props) {
  const [awayList, setAwayList] = useState<RosterOption[]>(awayRoster);
  const [homeList, setHomeList] = useState<RosterOption[]>(homeRoster);
  const [awayRows, setAwayRows] = useState<RowMap>(() => buildInitialRows(awayRoster, initialLines));
  const [homeRows, setHomeRows] = useState<RowMap>(() => buildInitialRows(homeRoster, initialLines));
  const [suggestions, setSuggestions] = useState<string[]>(freeAgents);
  const [addInput, setAddInput] = useState<{ away: string; home: string }>({ away: '', home: '' });
  const [addError, setAddError] = useState<{ away?: string; home?: string }>({});
  const [addingSide, setAddingSide] = useState<'away' | 'home' | null>(null);
  const [, startTransition] = useTransition();
  const [potgPlayerId, setPotgPlayerId] = useState<string>(initialPotg ?? 'auto');
  const [state, submit, saving] = useActionState<ManualStatsState, FormData>(saveManualGameAction, {});

  const sumScore = (roster: RosterOption[], rows: RowMap) =>
    roster.reduce((sum, p) => (rows[p.playerId]?.played ? sum + points(rows[p.playerId].stats) : sum), 0);

  const awayScore = sumScore(awayList, awayRows);
  const homeScore = sumScore(homeList, homeRows);

  const activePlayers = [
    ...awayList.filter((p) => awayRows[p.playerId]?.played).map((p) => ({ ...p, teamId: away.id, pts: points(awayRows[p.playerId].stats) })),
    ...homeList.filter((p) => homeRows[p.playerId]?.played).map((p) => ({ ...p, teamId: home.id, pts: points(homeRows[p.playerId].stats) })),
  ];

  const entriesPayload = [
    ...awayList.filter((p) => awayRows[p.playerId]?.played).map((p) => ({ playerId: p.playerId, teamId: away.id, stats: awayRows[p.playerId].stats })),
    ...homeList.filter((p) => homeRows[p.playerId]?.played).map((p) => ({ playerId: p.playerId, teamId: home.id, stats: homeRows[p.playerId].stats })),
  ];

  function handleAddPlayer(side: 'away' | 'home') {
    const teamId = side === 'away' ? away.id : home.id;
    const raw = addInput[side].trim();
    if (!raw) {
      setAddError((prev) => ({ ...prev, [side]: 'Type a Roblox username first.' }));
      return;
    }
    setAddError((prev) => ({ ...prev, [side]: undefined }));
    setAddingSide(side);

    startTransition(async () => {
      const res = await addPlayerToStatSheetAction(gameId, teamId, raw);
      setAddingSide(null);
      if (!res.ok) {
        setAddError((prev) => ({ ...prev, [side]: res.error }));
        return;
      }

      const setList = side === 'away' ? setAwayList : setHomeList;
      const setRows = side === 'away' ? setAwayRows : setHomeRows;
      setList((prev) =>
        prev.some((p) => p.playerId === res.playerId) ? prev : [...prev, { playerId: res.playerId, username: res.username }],
      );
      setRows((prev) => ({
        ...prev,
        [res.playerId]: prev[res.playerId]
          ? { ...prev[res.playerId], played: true }
          : { played: true, stats: emptyLine() },
      }));
      setSuggestions((prev) => prev.filter((name) => name.toLowerCase() !== res.username.toLowerCase()));
      setAddInput((prev) => ({ ...prev, [side]: '' }));
    });
  }

  function updateStat(
    setter: React.Dispatch<React.SetStateAction<RowMap>>,
    playerId: string,
    field: keyof StatLine,
    raw: string,
  ) {
    const parsed = raw === '' || raw === '-' ? 0 : Math.trunc(Number(raw));
    if (Number.isNaN(parsed)) return;
    const clean = field === 'PlusMinus' ? parsed : Math.max(0, parsed);
    setter((prev) => {
      const current = prev[playerId];
      if (!current) return prev;
      const nextStats = { ...current.stats, [field]: clean };
      const attemptKey = ATTEMPT_PAIR[field];
      if (attemptKey && nextStats[attemptKey] < clean) {
        nextStats[attemptKey] = clean;
      }
      return {
        ...prev,
        [playerId]: {
          played: current.played || clean !== 0,
          stats: nextStats,
        },
      };
    });
  }

  function setAllPlayed(setter: React.Dispatch<React.SetStateAction<RowMap>>, played: boolean) {
    setter((prev) => {
      const next: RowMap = {};
      for (const [id, row] of Object.entries(prev)) next[id] = { ...row, played };
      return next;
    });
  }

  function fillPlusMinus(setter: React.Dispatch<React.SetStateAction<RowMap>>, diff: number) {
    setter((prev) => {
      const next: RowMap = {};
      for (const [id, row] of Object.entries(prev)) {
        next[id] = row.played ? { ...row, stats: { ...row.stats, PlusMinus: diff } } : row;
      }
      return next;
    });
  }

  const renderSide = (
    side: 'away' | 'home',
    team: Team,
    roster: RosterOption[],
    rows: RowMap,
    setter: React.Dispatch<React.SetStateAction<RowMap>>,
    margin: number,
  ) => (
    <section className={styles.panel}>
      <div className={tableStyles.teamHeader}>
        <h3 className={styles.row} style={{ margin: 0 }}>
          <TeamLogo team={team} size={24} /> {team.name}
        </h3>
        {roster.length > 0 && (
          <div className={tableStyles.miniActions}>
            <button type="button" className={tableStyles.miniBtn} onClick={() => setAllPlayed(setter, true)}>
              Check all
            </button>
            <button type="button" className={tableStyles.miniBtn} onClick={() => setAllPlayed(setter, false)}>
              Clear checks
            </button>
            <button type="button" className={tableStyles.miniBtn} onClick={() => fillPlusMinus(setter, margin)}>
              Set +/- to {margin > 0 ? `+${margin}` : margin}
            </button>
          </div>
        )}
      </div>

      {roster.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No players listed for the {team.shortName} yet. Type any Roblox username below to add them (signing not required).
        </p>
      ) : (
        <div className="table-wrap sticky-first">
          <table className={tableStyles.statTable}>
            <thead>
              <tr>
                <th title="Check if this player played in this game">Played</th>
                <th>Player</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} title={c.title}>
                    {c.label}
                  </th>
                ))}
                <th>PTS</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((p) => {
                const row = rows[p.playerId];
                const pts = points(row.stats);
                return (
                  <tr key={p.playerId} className={row.played ? undefined : tableStyles.dimRow}>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.played}
                        onChange={(e) =>
                          setter((prev) => ({
                            ...prev,
                            [p.playerId]: { ...prev[p.playerId], played: e.target.checked },
                          }))
                        }
                        aria-label={`${p.username} played`}
                      />
                    </td>
                    <td>{p.username}</td>
                    {COLUMNS.map((c) => (
                      <td key={c.key}>
                        <input
                          type="number"
                          min={c.signed ? undefined : 0}
                          value={row.stats[c.key]}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => updateStat(setter, p.playerId, c.key, e.target.value)}
                          aria-label={`${p.username} ${c.title}`}
                          className={tableStyles.numInput}
                        />
                      </td>
                    ))}
                    <td className={tableStyles.ptsCell}>{pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className={tableStyles.addBar}>
        <input
          type="text"
          list="stat-free-agents"
          value={addInput[side]}
          onChange={(e) => setAddInput((prev) => ({ ...prev, [side]: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddPlayer(side);
            }
          }}
          placeholder={`Add player to ${team.shortName} (Roblox username — signing not required)`}
          aria-label={`Add player to ${team.shortName}`}
          className={tableStyles.addInput}
        />
        <button
          type="button"
          className={styles.ghost}
          disabled={addingSide === side}
          onClick={() => handleAddPlayer(side)}
        >
          {addingSide === side ? 'Adding...' : `+ Add to ${team.shortName}`}
        </button>
        {addError[side] && (
          <span className="loss" role="alert" style={{ fontSize: '0.86rem' }}>
            {addError[side]}
          </span>
        )}
      </div>
    </section>
  );

  return (
    <form action={submit} className={styles.stack}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="entriesJson" value={JSON.stringify(entriesPayload)} />
      <datalist id="stat-free-agents">
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {state.errors && state.errors.length > 0 && (
        <div className={`${styles.notice} ${styles.error}`} role="alert">
          Could not save stats yet:
          <ul className={styles.errorList}>
            {state.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={tableStyles.scoreboard}>
        <div className={tableStyles.sideScore}>
          <span className={styles.row}>
            <TeamLogo team={away} size={28} />
            <span className={tableStyles.teamName}>{away.shortName}</span>
          </span>
          <span className={tableStyles.scoreNum}>{awayScore}</span>
        </div>
        <span className={tableStyles.vsLabel}>
          {awayScore === homeScore ? 'Tied' : awayScore > homeScore ? `${away.abbrev} leads` : `${home.abbrev} leads`}
        </span>
        <div className={tableStyles.sideScore}>
          <span className={styles.row}>
            <TeamLogo team={home} size={28} />
            <span className={tableStyles.teamName}>{home.shortName}</span>
          </span>
          <span className={tableStyles.scoreNum}>{homeScore}</span>
        </div>
      </div>

      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        Check <strong>Played</strong> or type any stat for players who took the floor (typing a shot made bumps its
        attempts automatically). Team scores update live, and unsigned players who put up stats are automatically signed
        to that team when saved.
      </p>

      {renderSide('away', away, awayList, awayRows, setAwayRows, awayScore - homeScore)}
      {renderSide('home', home, homeList, homeRows, setHomeRows, homeScore - awayScore)}

      <label className={styles.field}>
        Player of the game
        <select
          name="potgPlayerId"
          value={potgPlayerId}
          onChange={(e) => setPotgPlayerId(e.target.value)}
          className={styles.select}
        >
          <option value="auto">Automatic (top scorer on the winning team)</option>
          {activePlayers
            .sort((a, b) => b.pts - a.pts)
            .map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.username} ({p.pts} pts)
              </option>
            ))}
        </select>
      </label>

      <div className={styles.row}>
        <button type="submit" className={styles.button} disabled={saving}>
          {saving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
