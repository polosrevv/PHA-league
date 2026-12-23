// Clean starting league data: the 18 active PHA franchises in Season 1 (Week 1),
// with no sample players, games, stats, transactions, or news.
import type { LeagueData } from './fake/generate';
import { buildLeagueTeams, LEAGUE_TEAM_ABBREVS } from './nba';

export function createInitialLeague(): LeagueData {
  return {
    teams: buildLeagueTeams(LEAGUE_TEAM_ABBREVS),
    players: [],
    seasons: [
      {
        id: 's1',
        number: 1,
        status: 'regular',
        totalWeeks: 10,
        currentWeek: 1,
        championTeamId: null,
      },
    ],
    roster: [],
    games: [],
    stats: [],
    transactions: [],
    totw: [],
    news: [],
    awards: [],
    series: [],
    drafts: [],
    owners: [],
    admins: [],
    cards: [],
    tradeProposals: [],
    gameProposals: [],
    franchiseSettings: [],
    signOffers: [],
  };
}
