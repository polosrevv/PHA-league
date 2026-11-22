import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import Link from 'next/link';
import SeasonSelect from '@/components/SeasonSelect';
import { getGames, getPlayers, getRoster, getSeasonStats, getSeasons, getTeams } from '@/data/repo';
import { currentTeamId, groupByPlayer } from '@/lib/roster';
import { getAvatars } from '@/lib/roblox';
import { perGame } from '@/lib/stats';
import { resolveSeason } from '../resolve';
import PlayerTable, { type PlayerRow } from './PlayerTable';

export const metadata: Metadata = { title: 'Player Stats' };

export default async function PlayersPage(props: PageProps<'/players'>) {
  const { season, query } = await resolveSeason(props.searchParams);
  const phase = query.phase === 'playoffs' ? 'playoffs' : 'regular';
  const [players, teams, roster, games, stats, seasons] = await Promise.all([
    getPlayers(), getTeams(), getRoster(season.id), getGames(season.id), getSeasonStats(season.id), getSeasons(),
  ]);

  // Only count games from the chosen phase (regular season or playoffs).
  const phaseGameIds = new Set(games.filter((g) => g.phase === phase).map((g) => g.id));
  const byPlayer = groupByPlayer(stats.filter((s) => phaseGameIds.has(s.gameId)));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const withStats = players.filter((p) => byPlayer.has(p.id));
  const avatars = await getAvatars(withStats.map((p) => p.robloxUserId));

  const rows: PlayerRow[] = withStats.map((p) => {
    const teamId = currentTeamId(roster, p.id);
    const team = teamId ? teamById.get(teamId) : undefined;
    return {
      id: p.id,
      username: p.username,
      teamName: team?.name ?? 'Free agent',
      teamAbbrev: team?.abbrev ?? 'FA',
      teamLogo: team?.logoUrl ?? null,
      avatarUrl: avatars.get(p.robloxUserId) ?? null,
      ...perGame(byPlayer.get(p.id)!),
    };
  });

  const tab = (value: 'regular' | 'playoffs', label: string) => (
    <Link
      href={`/players?season=${season.number}&phase=${value}`}
      aria-current={phase === value ? 'page' : undefined}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader title="Player stats" description="Season averages for every player who has played. Click a column to sort." actions={<SeasonSelect seasons={seasons} current={season.number} />} />
      <div className="pill-tabs" style={{ marginBottom: 16 }}>
        {tab('regular', 'Regular season')}
        {tab('playoffs', 'Playoffs')}
      </div>
      {rows.length === 0 ? (
        <p className="empty card">No {phase === 'playoffs' ? 'playoff' : ''} games played yet.</p>
      ) : (
        <PlayerTable rows={rows} />
      )}
    </>
  );
}
