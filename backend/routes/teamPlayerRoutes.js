const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/teamPlayerController');

const router = express.Router();

router.post(
  '/teams',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'),
  [
    body('name').trim().notEmpty().withMessage('Team name is required'),
  ],
  validate,
  ctrl.createTeam
);

router.get('/teams', authenticate, ctrl.listTeams);
router.get('/teams/my', authenticate, ctrl.getMyTeam);
router.get('/teams/:id', authenticate, ctrl.getTeam);
router.put(
  '/teams/:id',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'),
  [body('name').trim().notEmpty().withMessage('Team name is required'), body('city').trim().notEmpty().withMessage('Team location is required')],
  validate,
  ctrl.updateTeam
);
router.delete('/teams/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'), ctrl.deleteTeam);

router.post(
  '/teams/:teamId/players',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'),
  ctrl.addPlayer
);

router.get('/teams/:teamId/players', authenticate, ctrl.listTeamPlayers);
router.delete(
  '/teams/:teamId/players/:playerId',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'),
  ctrl.removePlayerFromTeam
);

router.post('/players', authenticate, authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'), ctrl.addPlayerDirect);
router.get('/players', authenticate, ctrl.listAllPlayers);
router.get('/players/:id', authenticate, ctrl.getPlayer);
router.put('/players/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'), ctrl.updatePlayer);
router.delete('/players/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_PLAYER'), ctrl.removePlayer);
router.get('/players/:id/statistics', authenticate, ctrl.getPlayerStats);

module.exports = router;
