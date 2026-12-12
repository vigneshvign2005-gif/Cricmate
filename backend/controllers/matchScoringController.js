const matchService = require('../services/matchService');
const fixtureService = require('../services/fixtureService');
const scoringService = require('../services/scoringService');
const scorecardService = require('../services/scorecardService');
const historyService = require('../services/historyService');
const notificationService = require('../services/notificationService');
const dashboardService = require('../services/dashboardService');
const registrationService = require('../services/registrationService');
const { Match, Innings, TournamentRegistration, TournamentSquad } = require('../models');

async function dashboardSummary(req, res, next) {
  try {
    res.json({ success: true, data: await dashboardService.getDashboardSummary() });
  } catch (err) {
    next(err);
  }
}

async function listAllMatches(req, res, next) {
  try {
    const filter = {};
    if (req.query.tournamentId) filter.tournament = req.query.tournamentId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.teamId) filter.$or = [{ homeTeam: req.query.teamId }, { awayTeam: req.query.teamId }];
    const rows = await Match.find(filter)
      .populate('tournament', 'name')
      .populate('homeTeam', 'name shortName logoUrl')
      .populate('awayTeam', 'name shortName logoUrl')
      .populate('winnerTeam', 'name')
      .sort({ matchDate: -1, matchNumber: 1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: rows.map(fixtureService.mapMatchSummary) });
  } catch (err) {
    next(err);
  }
}

async function createMatchDirect(req, res, next) {
  try {
    const { tournamentId } = req.body;
    if (!tournamentId) return res.status(400).json({ success: false, message: 'tournamentId is required' });
    const created = await fixtureService.createManualFixture(req.user, tournamentId, req.body);
    res.status(201).json({ success: true, message: 'Match created', data: created });
  } catch (err) {
    next(err);
  }
}

async function updateMatchDirect(req, res, next) {
  try {
    const m = await Match.findById(req.params.id);
    if (!m) return res.status(404).json({ success: false, message: 'Match not found' });
    if (req.body.matchDate) m.matchDate = req.body.matchDate;
    if (req.body.matchTime) m.matchTime = req.body.matchTime;
    if (req.body.venue) m.venue = req.body.venue.trim();
    if (req.body.status) m.status = req.body.status;
    if (req.body.oversPerInnings) m.oversPerInnings = Number(req.body.oversPerInnings);
    await m.save();
    res.json({ success: true, message: 'Match updated', data: await matchService.getMatch(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function recordBallByMatch(req, res, next) {
  try {
    const inn = await Innings.findOne({ match: req.params.id, completed: false }).sort({ inningsNumber: -1 }).lean();
    if (!inn) return res.status(400).json({ success: false, message: 'No active innings for this match' });
    const sc = await scoringService.recordDelivery(req.user, inn._id.toString(), req.body);
    res.status(201).json({ success: true, message: 'Delivery recorded', data: sc });
  } catch (err) {
    next(err);
  }
}

async function undoByMatch(req, res, next) {
  try {
    const inn = await Innings.findOne({ match: req.params.id }).sort({ inningsNumber: -1 }).lean();
    if (!inn) return res.status(400).json({ success: false, message: 'No innings found for this match' });
    const sc = await scoringService.undoLastDelivery(req.user, inn._id.toString(), req.body || {});
    res.json({ success: true, message: 'Last delivery undone', data: sc });
  } catch (err) {
    next(err);
  }
}

async function listAllRegistrations(req, res, next) {
  try {
    const filter = {};
    if (req.query.tournamentId) filter.tournament = req.query.tournamentId;
    if (req.query.status) filter.registrationStatus = req.query.status;
    const regs = await TournamentRegistration.find(filter)
      .populate('tournament', 'name')
      .populate('team', 'name shortName')
      .sort({ registeredAt: -1 })
      .lean();
    res.json({
      success: true,
      data: regs.map((r) => ({
        registrationId: r._id.toString(),
        tournamentId: r.tournament?._id?.toString() || String(r.tournament),
        tournamentName: r.tournament?.name || 'Tournament',
        teamId: r.team?._id?.toString() || String(r.team),
        teamName: r.team?.name || 'Team',
        teamShortName: r.team?.shortName || 'TM',
        registrationStatus: r.registrationStatus,
        groupName: r.groupName || null,
        registeredAt: r.registeredAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createRegistrationDirect(req, res, next) {
  try {
    const { tournamentId } = req.body;
    if (!tournamentId) return res.status(400).json({ success: false, message: 'tournamentId is required' });
    const data = await registrationService.registerTeam(req.user, tournamentId, req.body);
    res.status(201).json({ success: true, message: 'Team registered', data });
  } catch (err) {
    next(err);
  }
}

async function updateRegistrationDirect(req, res, next) {
  try {
    const reg = await TournamentRegistration.findById(req.params.id).lean();
    if (!reg) return res.status(404).json({ success: false, message: 'Registration not found' });
    const approve = req.body.status === 'APPROVED' || req.body.approve === true;
    const data = await registrationService.reviewRegistration(
      req.user,
      reg.tournament.toString(),
      req.params.id,
      approve,
      req.body
    );
    res.json({ success: true, message: `Registration ${approve ? 'approved' : 'rejected'}`, data });
  } catch (err) {
    next(err);
  }
}

async function deleteRegistrationDirect(req, res, next) {
  try {
    const reg = await TournamentRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ success: false, message: 'Registration not found' });
    await TournamentSquad.deleteMany({ registration: reg._id });
    await TournamentRegistration.deleteOne({ _id: reg._id });
    res.json({ success: true, message: 'Registration removed', data: null });
  } catch (err) {
    next(err);
  }
}

async function liveMatches(req, res, next) {
  try {
    res.json({ success: true, data: await historyService.listLiveAndUpcoming() });
  } catch (err) {
    next(err);
  }
}

async function matchHistory(req, res, next) {
  try {
    const tId = req.query.tournamentId || null;
    res.json({ success: true, data: await historyService.listHistory(tId) });
  } catch (err) {
    next(err);
  }
}

async function matchHistoryDetail(req, res, next) {
  try {
    res.json({ success: true, data: await historyService.getMatchHistoryDetail(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function getMatch(req, res, next) {
  try {
    res.json({ success: true, data: await matchService.getMatch(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function rescheduleMatch(req, res, next) {
  try {
    const m = await fixtureService.rescheduleMatch(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Match rescheduled', data: m });
  } catch (err) {
    next(err);
  }
}

async function eligiblePlayers(req, res, next) {
  try {
    res.json({ success: true, data: await matchService.getEligiblePlayers(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function savePlayingXi(req, res, next) {
  try {
    const m = await matchService.savePlayingXi(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Playing XI saved', data: m });
  } catch (err) {
    next(err);
  }
}

async function recordToss(req, res, next) {
  try {
    const m = await matchService.recordToss(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Toss recorded', data: m });
  } catch (err) {
    next(err);
  }
}

async function startInnings(req, res, next) {
  try {
    const sc = await scoringService.startInnings(req.user, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Innings started', data: sc });
  } catch (err) {
    next(err);
  }
}

async function setActivePlayers(req, res, next) {
  try {
    const sc = await scoringService.setActivePlayers(req.params.id, req.body);
    res.json({ success: true, message: 'Active players updated', data: sc });
  } catch (err) {
    next(err);
  }
}

async function recordDelivery(req, res, next) {
  try {
    const sc = await scoringService.recordDelivery(req.user, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Delivery recorded', data: sc });
  } catch (err) {
    next(err);
  }
}

async function undoDelivery(req, res, next) {
  try {
    const sc = await scoringService.undoLastDelivery(req.user, req.params.id, req.body || {});
    res.json({ success: true, message: 'Last delivery undone', data: sc });
  } catch (err) {
    next(err);
  }
}

async function correctDelivery(req, res, next) {
  try {
    const sc = await scoringService.correctDelivery(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Score correction applied', data: sc });
  } catch (err) {
    next(err);
  }
}

async function endInnings(req, res, next) {
  try {
    const sc = await scoringService.endInnings(req.user, req.params.id);
    res.json({ success: true, message: 'Innings ended', data: sc });
  } catch (err) {
    next(err);
  }
}

async function completeMatch(req, res, next) {
  try {
    const sc = await scoringService.completeMatch(req.user, req.params.id);
    res.json({ success: true, message: 'Match completed', data: sc });
  } catch (err) {
    next(err);
  }
}

async function deleteMatch(req, res, next) {
  try {
    await fixtureService.deleteMatch(req.user, req.params.id);
    res.json({ success: true, message: 'Match deleted', data: null });
  } catch (err) {
    next(err);
  }
}

async function getScorecard(req, res, next) {
  try {
    res.json({ success: true, data: await scorecardService.getScorecard(req.params.id) });
  } catch (err) {
    next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    res.json({ success: true, data: await notificationService.listUserNotifications(req.user.id) });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    await notificationService.markRead(req.user.id, req.params.id);
    res.json({ success: true, message: 'Marked read', data: null });
  } catch (err) {
    next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await notificationService.markAllRead(req.user.id);
    res.json({ success: true, message: 'All marked read', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  dashboardSummary,
  listAllMatches,
  createMatchDirect,
  updateMatchDirect,
  recordBallByMatch,
  undoByMatch,
  listAllRegistrations,
  createRegistrationDirect,
  updateRegistrationDirect,
  deleteRegistrationDirect,
  liveMatches,
  matchHistory,
  matchHistoryDetail,
  getMatch,
  rescheduleMatch,
  eligiblePlayers,
  savePlayingXi,
  recordToss,
  startInnings,
  setActivePlayers,
  recordDelivery,
  undoDelivery,
  correctDelivery,
  endInnings,
  completeMatch,
  deleteMatch,
  getScorecard,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
