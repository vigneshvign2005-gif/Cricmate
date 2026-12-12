const tournamentService = require('../services/tournamentService');
const registrationService = require('../services/registrationService');
const fixtureService = require('../services/fixtureService');
const standingsService = require('../services/standingsService');
const statisticsService = require('../services/statisticsService');

async function createTournament(req, res, next) {
  try {
    const t = await tournamentService.createTournament(req.user.id, req.body);
    res.status(201).json({ success: true, message: 'Tournament created', data: t });
  } catch (err) {
    next(err);
  }
}

async function listTournaments(req, res, next) {
  try {
    const items = await tournamentService.listTournaments({
      status: req.query.status,
      search: req.query.search,
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function getTournament(req, res, next) {
  try {
    const t = await tournamentService.getTournament(req.params.id);
    res.json({ success: true, data: t });
  } catch (err) {
    next(err);
  }
}

async function updateTournament(req, res, next) {
  try {
    const t = await tournamentService.updateTournament(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Tournament updated', data: t });
  } catch (err) {
    next(err);
  }
}

async function deleteDraftTournament(req, res, next) {
  try {
    await tournamentService.deleteTournament(req.user, req.params.id);
    res.json({ success: true, message: 'Draft tournament deleted', data: null });
  } catch (err) {
    next(err);
  }
}

async function previewEligible(req, res, next) {
  try {
    const data = await registrationService.previewEligible(req.params.id, req.query.teamId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function registerTeam(req, res, next) {
  try {
    const data = await registrationService.registerTeam(req.user, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Team registered', data });
  } catch (err) {
    next(err);
  }
}

async function listTeams(req, res, next) {
  try {
    const data = await registrationService.listTournamentTeams(req.params.id, req.query.status || null);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function approveRegistration(req, res, next) {
  try {
    const data = await registrationService.reviewRegistration(
      req.user,
      req.params.id,
      req.params.registrationId,
      true,
      req.body
    );
    res.json({ success: true, message: 'Registration approved', data });
  } catch (err) {
    next(err);
  }
}

async function rejectRegistration(req, res, next) {
  try {
    const data = await registrationService.reviewRegistration(
      req.user,
      req.params.id,
      req.params.registrationId,
      false,
      req.body
    );
    res.json({ success: true, message: 'Registration rejected', data });
  } catch (err) {
    next(err);
  }
}

async function generateFixtures(req, res, next) {
  try {
    const data = await fixtureService.generateFixtures(req.user, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Fixtures generated', data });
  } catch (err) {
    next(err);
  }
}

async function createFixture(req, res, next) {
  try {
    const data = await fixtureService.createManualFixture(req.user, req.params.id, req.body);
    res.status(201).json({ success: true, message: 'Fixture created', data });
  } catch (err) {
    next(err);
  }
}

async function listFixtures(req, res, next) {
  try {
    const data = await fixtureService.listTournamentFixtures(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function pointsTable(req, res, next) {
  try {
    const data = await standingsService.getPointsTable(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function leaderboard(req, res, next) {
  try {
    const data = await statisticsService.getTournamentLeaderboard(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTournament,
  listTournaments,
  getTournament,
  updateTournament,
  deleteDraftTournament,
  previewEligible,
  registerTeam,
  listTeams,
  approveRegistration,
  rejectRegistration,
  generateFixtures,
  createFixture,
  listFixtures,
  pointsTable,
  leaderboard,
};
