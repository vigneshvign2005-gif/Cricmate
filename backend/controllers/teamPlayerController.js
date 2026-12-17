const teamService = require('../services/teamService');
const playerService = require('../services/playerService');
const statisticsService = require('../services/statisticsService');

async function createTeam(req, res, next) {
  try {
    const team = await teamService.createTeam(req.user.id, req.body);
    res.status(201).json({ success: true, message: 'Team created successfully', data: team, team });
  } catch (err) {
    next(err);
  }
}

async function listTeams(req, res, next) {
  try {
    const teams = await teamService.listTeams({
      search: req.query.search,
      mine: req.query.mine === 'true',
      userId: req.user?.id,
    });
    res.json({ success: true, data: teams });
  } catch (err) {
    next(err);
  }
}

async function getMyTeam(req, res, next) {
  try {
    const teams = await teamService.listTeams({ mine: true, userId: req.user?.id });
    const primary = teams[0] ? await teamService.getTeamDetail(teams[0].id) : null;
    res.json({ success: true, data: primary, teams });
  } catch (err) {
    next(err);
  }
}

async function getTeam(req, res, next) {
  try {
    const team = await teamService.getTeamDetail(req.params.id);
    res.json({ success: true, data: team });
  } catch (err) {
    next(err);
  }
}

async function updateTeam(req, res, next) {
  try {
    const team = await teamService.updateTeam(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Team updated', data: team });
  } catch (err) {
    next(err);
  }
}

async function deleteTeam(req, res, next) {
  try {
    await teamService.deleteTeam(req.user, req.params.id);
    res.json({ success: true, message: 'Team deactivated', data: null });
  } catch (err) {
    next(err);
  }
}

async function addPlayer(req, res, next) {
  try {
    const player = await playerService.addPlayer(req.user, req.params.teamId, req.body);
    res.status(201).json({ success: true, message: 'Player added', data: player });
  } catch (err) {
    next(err);
  }
}

async function addPlayerDirect(req, res, next) {
  try {
    const teamId = req.body.teamId || req.params.teamId;
    if (!teamId) {
      return res.status(400).json({ success: false, code: 'BAD_REQUEST', message: 'teamId is required' });
    }
    const player = await playerService.addPlayer(req.user, teamId, req.body);
    res.status(201).json({ success: true, message: 'Player added', data: player });
  } catch (err) {
    next(err);
  }
}

async function listTeamPlayers(req, res, next) {
  try {
    const players = await playerService.listTeamPlayers(req.params.teamId);
    res.json({ success: true, data: players });
  } catch (err) {
    next(err);
  }
}

async function getPlayer(req, res, next) {
  try {
    const player = await playerService.getPlayer(req.params.id);
    res.json({ success: true, data: player });
  } catch (err) {
    next(err);
  }
}

async function updatePlayer(req, res, next) {
  try {
    const player = await playerService.updatePlayer(req.user, req.params.id, req.body);
    res.json({ success: true, message: 'Player updated', data: player });
  } catch (err) {
    next(err);
  }
}

async function removePlayer(req, res, next) {
  try {
    await playerService.removePlayer(req.user, req.params.id);
    res.json({ success: true, message: 'Player removed from active squad', data: null });
  } catch (err) {
    next(err);
  }
}

async function getPlayerStats(req, res, next) {
  try {
    const stats = await statisticsService.getPlayerCareerStats(req.params.id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
}

async function listAllPlayers(req, res, next) {
  try {
    const players = await playerService.listAllPlayers({ search: req.query.search });
    res.json({ success: true, data: players });
  } catch (err) {
    next(err);
  }
}

async function removePlayerFromTeam(req, res, next) {
  try {
    await playerService.removePlayer(req.user, req.params.playerId, req.params.teamId);
    res.json({ success: true, message: 'Player removed from team', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTeam,
  listTeams,
  getMyTeam,
  getTeam,
  updateTeam,
  deleteTeam,
  addPlayer,
  addPlayerDirect,
  listAllPlayers,
  listTeamPlayers,
  getPlayer,
  updatePlayer,
  removePlayer,
  removePlayerFromTeam,
  getPlayerStats,
};
