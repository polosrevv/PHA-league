import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import PlayerAvatar from '@/components/PlayerAvatar';
import TeamLogo from '@/components/TeamLogo';
import { getGames, getPlayers, getRoster, getSeason, getSeasonStats, getTeams } from '@/data/repo';
import { compareStats } from '@/lib/compare';
import { fmtAvg, fmtPct } from '@/lib/format';
import { getAvatars } from '@/lib/roblox';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { perGame } from '@/lib/stats';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Compare players' };

// Compare two players' season averages. Players are picked by Roblox username (?a=...&b=...),
// so a comparison can be shared as a link.
export default async function ComparePage(props: PageProps<'/compare'>) {
  const query = await props.searchParams;
  const season = await getSeason();
  const [players, teams, games, stats, roster] = season
    ? await Promise.all([getPlayers(), getTeams(), getGames(season.id), getSeasonStats(season.id), getRoster(season.id)])
    : [await getPlayers(), await getTeams(), [], [], []];

  const regular = new Set(games.filter((g) => g.phase === 'regular').map((g) => g.id));
  const byPlayer = groupByPlayer(stats.filter((s) => regular.has(s.gameId)));
  const find = (name: unknown) =>
    typeof name === 'string' ? players.find((p) => p.username.toLowerCase() === name.trim().toLowerCase()) : undefined;
  const a = find(query.a);
  const b = find(query.b);
  const notFound = [query.a, query.b].filter((n, i) => typeof n === 'string' && n.trim() && ![a, b][i]) as string[];

  // Only players who have played can be picked from the list.
  const pickable = players.filter((p) => byPlayer.has(p.id)).sort((x, y) => x.username.localeCompare(y.username));
  const avatars = a && b ? await getAvatars([a.robloxUserId, b.robloxUserId], 'avatar') : new Map<number, string>();
  const side = (player: typeof a) => {
    if (!player) return null;
    const teamId = currentTeamId(roster, player.id);
    return { player, team: teamId ? teams.find((t) => t.id === teamId) : undefined, avg: perGame(byPlayer.get(player.id) ?? []) };
  };
  const left = side(a);
  const right = side(b);
  const rows = left && right ? compareStats(left.avg, right.avg) : [];

  return (
    <>
      <PageHeader title="Compare players" description="Pick two players to see their season averages side by side." />

      {/* A plain GET form: picking players just changes the address, so the result can be shared. */}
      <form className={styles.picker} method="get">
        <datalist id="player-names">
          {pickable.map((p) => (
            <option key={p.id} value={p.username} />
          ))}
        </datalist>
        <label>
          <span>First player</span>
          <input name="a" list="player-names" defaultValue={a?.username ?? (query.a as string) ?? ''} placeholder="Roblox username" required />
        </label>
        <label>
          <span>Second player</span>
          <input name="b" list="player-names" defaultValue={b?.username ?? (query.b as string) ?? ''} placeholder="Roblox username" required />
        </label>
        <button type="submit">Compare</button>
      </form>

      {notFound.length > 0 && (
        <p className={styles.error} role="alert">
          No player called {notFound.map((n) => `"${n}"`).join(' or ')}. Pick names from the list as you type.
        </p>
      )}

      {left && right && (
        <section className={styles.result} aria-label="Comparison">
          <div className={styles.players}>
            {[left, right].map(({ player, team, avg }, i) => (
              <Link key={player.id} href={`/players/${player.id}`} className={`${styles.player} ${i === 0 ? styles.left : styles.right}`}>
                <PlayerAvatar url={avatars.get(player.robloxUserId)} username={player.username} size={88} round={false} />
                <span className={styles.playerText}>
                  <span className={styles.swatch} aria-hidden />
                  <strong>{player.username}</strong>
                  <span className={styles.meta}>
                    {team && <TeamLogo team={team} size={18} />} {team?.name ?? 'Free agent'}, {avg.gp} games
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <table className={styles.table}>
            <caption className={styles.srOnly}>
              Per-game averages, {left.player.username} against {right.player.username}. The better value in each row is bold.
            </caption>
            <thead className={styles.srOnly}>
              <tr>
                <th>{left.player.username}</th>
                <th>Stat</th>
                <th>{right.player.username}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const fmt = (v: number | null) => (row.percent ? fmtPct(v) : v === null ? '—' : fmtAvg(v));
                // Each row's bars are scaled to the larger of the two values (percentages to 100).
                const max = row.percent ? 100 : Math.max(row.a ?? 0, row.b ?? 0, 0.1);
                const width = (v: number | null) => `${((v ?? 0) / max) * 100}%`;
                return (
                  <tr key={row.key}>
                    <td className={`${styles.valueCell} ${styles.left}`}>
                      <span className={row.better === 'a' ? styles.best : undefined}>{fmt(row.a)}</span>
                      <span className={styles.track}>
                        <span className={styles.bar} style={{ width: width(row.a) }} />
                      </span>
                    </td>
                    <th scope="row" className={styles.label}>
                      {row.label}
                      {row.lowerIsBetter && <small>fewer is better</small>}
                    </th>
                    <td className={`${styles.valueCell} ${styles.right}`}>
                      <span className={styles.track}>
                        <span className={styles.bar} style={{ width: width(row.b) }} />
                      </span>
                      <span className={row.better === 'b' ? styles.best : undefined}>{fmt(row.b)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted">Season {season?.number} regular-season averages. Bold marks the better number in each row.</p>
        </section>
      )}

      {!(left && right) && notFound.length === 0 && (
        <p className="empty card">Type two usernames above. Tip: open a player&apos;s page and use &quot;Compare&quot; to start with them.</p>
      )}
    </>
  );
}
