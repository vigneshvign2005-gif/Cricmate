const { Match, ScoreCorrection } = require('../models');
const { mapMatchSummary } = require('./fixtureService');
const scorecardService = require('./scorecardService');

async function listLiveAndUpcoming() {
  const rows = await Match.find({
    status: { $in: ['IN_PROGRESS', 'INNINGS_BREAK', 'TOSS_DONE', 'LINEUP_SET', 'SCHEDULED'] },
  })
    .populate('tournament', 'name')
    .populate('homeTeam', 'name shortName logoUrl')
    .populate('awayTeam', 'name shortName logoUrl')
    .populate('winnerTeam', 'name')
    .populate('scorer', 'fullName')
    .populate('playerOfMatch', 'fullName')
    .sort({ updatedAt: -1 })
    .limit(30)
    .lean();
  return rows.map(mapMatchSummary);
}

async function listHistory(tournamentId = null) {
  const filter = { status: { $in: ['COMPLETED', 'TIED', 'NO_RESULT'] } };
  if (tournamentId) filter.tournament = tournamentId;

  const rows = await Match.find(filter)
    .populate('tournament', 'name')
    .populate('homeTeam', 'name shortName logoUrl')
    .populate('awayTeam', 'name shortName logoUrl')
    .populate('winnerTeam', 'name')
    .populate('scorer', 'fullName')
    .populate('playerOfMatch', 'fullName')
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean();
  return rows.map(mapMatchSummary);
}

async function getMatchHistoryDetail(matchId) {
  const scorecard = await scorecardService.getScorecard(matchId);
  const corrections = await ScoreCorrection.find({ match: matchId })
    .populate('correctedBy', 'fullName')
    .sort({ createdAt: -1 })
    .lean();

  return {
    scorecard,
    corrections: corrections.map((c) => ({
      id: c._id.toString(),
      actionType: c.actionType,
      reason: c.reason,
      correctedByName: c.correctedBy ? c.correctedBy.fullName : 'Official',
      createdAt: c.createdAt,
    })),
  };
}

module.exports = { listLiveAndUpcoming, listHistory, getMatchHistoryDetail };
