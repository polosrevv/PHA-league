import Link from 'next/link';
import type { LeagueId } from '@/config/league';
import { fmtPlusMinus } from '@/lib/format';
import { fgAttempted, fgMade, points, rebounds, sumLines } from '@/lib/stats';
import type { Player, PlayerGameStats, StatLine, Team } from '@/lib/types';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';

type Props = {
  lines: PlayerGameStats[];
  players: Map<string, Player>;
  avatars: Map<number, string>;
  team: Team;
  league: LeagueId;
};

// "made-attempted", e.g. "4-9".
const shots = (made: number, attempted: number) => `${made}-${attempted}`;

function Cells({ s, showPlusMinus }: { s: StatLine; showPlusMinus: boolean }) {
  return (
    <>
      <td><strong>{points(s)}</strong></td>
      <td>{rebounds(s)}</td>
      <td>{s.OffensiveRebounds}</td>
      <td>{s.DefensiveRebounds}</td>
      <td>{s.Assists}</td>
      <td>{s.Steals}</td>
      <td>{s.Blocks}</td>
      <td>{s.Turnovers}</td>
      <td>{s.Fouls}</td>
      <td>{shots(fgMade(s), fgAttempted(s))}</td>
      <td>{shots(s.ThreesMade, s.ThreesAttempted)}</td>
      <td>{shots(s.FreeThrowsMade, s.FreeThrowsAttempted)}</td>
      <td>{showPlusMinus ? fmtPlusMinus(s.PlusMinus) : ''}</td>
    </>
  );
}

export default function BoxScoreTable({ lines, players, avatars, team, league }: Props) {
  const sorted = [...lines].sort((a, b) => points(b.stats) - points(a.stats));
  return (
    <div className="table-wrap sticky-first">
      <table>
        <thead>
          <tr>
            <th className="left">
              <span className="cell-team">
                <TeamLogo team={team} size={22} />
                {team.shortName}
              </span>
            </th>
            <th>PTS</th><th>REB</th><th>ORB</th><th>DRB</th><th>AST</th><th>STL</th><th>BLK</th>
            <th>TO</th><th>PF</th><th>FG</th><th>3P</th><th>FT</th><th>+/−</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((line) => {
            const player = players.get(line.playerId);
            const username = player?.username ?? 'Unknown';
            return (
              <tr key={line.playerId}>
                <td className="left">
                  <span className="cell-team">
                    <PlayerAvatar url={player ? avatars.get(player.robloxUserId) : undefined} username={username} size={26} />
                    <Link href={`/${league}/players/${line.playerId}`}>{username}</Link>
                  </span>
                </td>
                <Cells s={line.stats} showPlusMinus />
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td className="left">Totals</td>
            <Cells s={sumLines(lines.map((l) => l.stats))} showPlusMinus={false} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
