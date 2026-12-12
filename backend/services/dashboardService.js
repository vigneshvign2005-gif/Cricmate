const { Team, Player, Tournament, Match, PointsTable, PlayerMatchStatistic } = require('../models');
const { mapMatchSummary } = require('./fixtureService');

async function getDashboardSummary() {
  const [
    totalTeams,
    totalPlayers,
    totalTournaments,
    totalMatches,
    liveMatchesCount,
    upcomingMatchesCount,
    completedMatchesCount,
    recentRaw,
    upcomingRaw,
    topPtRows,
    topStatRows,
    recentTournaments,
  ] = await Promise.all([
    Team.countDocuments({ active: true }),
    Player.countDocuments({ active: true }),
    Tournament.countDocuments({}),
    Match.countDocuments({}),
    Match.countDocuments({ status: { $in: ['IN_PROGRESS', 'INNINGS_BREAK'] } }),
    Match.countDocuments({ status: { $in: ['SCHEDULED', 'LINEUP_SET', 'TOSS_DONE'] } }),
    Match.countDocuments({ status: { $in: ['COMPLETED', 'TIED', 'NO_RESULT'] } }),
    Match.find({ status: { $in: ['COMPLETED', 'TIED', 'NO_RESULT'] } })
      .populate('tournament', 'name')
      .populate('homeTeam', 'name shortName logoUrl')
      .populate('awayTeam', 'name shortName logoUrl')
      .populate('winnerTeam', 'name')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
    Match.find({ status: { $in: ['IN_PROGRESS', 'INNINGS_BREAK', 'SCHEDULED', 'LINEUP_SET', 'TOSS_DONE'] } })
      .populate('tournament', 'name')
      .populate('homeTeam', 'name shortName logoUrl')
      .populate('awayTeam', 'name shortName logoUrl')
      .sort({ matchDate: 1, matchNumber: 1 })
      .limit(5)
      .lean(),
    PointsTable.find({})
      .populate('team', 'name shortName')
      .populate('tournament', 'name')
      .sort({ points: -1, netRunRate: -1 })
      .limit(5)
      .lean(),
    PlayerMatchStatistic.aggregate([
      {
        $group: {
          _id: '$player',
          runs: { $sum: '$runsScored' },
          wickets: { $sum: '$wicketsTaken' },
          fantasy: { $sum: '$fantasyPoints' },
        },
      },
      { $sort: { fantasy: -1, runs: -1 } },
      { $limit: 5 },
    ]),
    Tournament.find({}).sort({ updatedAt: -1 }).limit(5).select('name status format matchFormat startDate').lean(),
  ]);

  const playerIds = topStatRows.map((s) => s._id);
  const playerDocs = await Player.find({ _id: { $in: playerIds } }).populate('currentTeam', 'name').lean();
  const pMap = new Map(playerDocs.map((p) => [p._id.toString(), p]));

  return {
    counts: {
      totalTeams,
      totalPlayers,
      totalTournaments,
      totalMatches,
      liveMatchesCount,
      upcomingMatchesCount,
      completedMatchesCount,
    },
    recentMatches: recentRaw.map(mapMatchSummary),
    upcomingFixtures: upcomingRaw.map(mapMatchSummary),
    topTeams: topPtRows.map((r) => ({
      teamId: r.team?._id?.toString() || '',
      teamName: r.team?.name || 'Team',
      teamShortName: r.team?.shortName || 'TM',
      tournamentName: r.tournament?.name || '',
      played: r.played,
      won: r.won,
      points: r.points,
      netRunRate: Number(r.netRunRate || 0),
    })),
    topPlayers: topStatRows.map((s) => {
      const p = pMap.get(s._id.toString());
      return {
        playerId: s._id.toString(),
        playerName: p ? p.fullName : 'Player',
        teamName: p?.currentTeam?.name || 'Free Agent',
        runs: s.runs,
        wickets: s.wickets,
        fantasyPoints: Math.round(s.fantasy * 10) / 10,
      };
    }),
    recentTournaments: recentTournaments.map((t) => ({
      id: t._id.toString(),
      name: t.name,
      status: t.status,
      format: t.format,
      matchFormat: t.matchFormat || 'T20',
      startDate: t.startDate,
    })),
  };
}

module.exports = { getDashboardSummary };
