const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/matchScoringController');

const router = express.Router();

router.get('/dashboard', authenticate, ctrl.dashboardSummary);

router.get('/registrations', authenticate, ctrl.listAllRegistrations);
router.post('/registrations', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_PLAYER'), ctrl.createRegistrationDirect);
router.put('/registrations/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.updateRegistrationDirect);
router.delete('/registrations/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_PLAYER'), ctrl.deleteRegistrationDirect);

router.get('/matches', authenticate, ctrl.listAllMatches);
router.post('/matches', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.createMatchDirect);
router.get('/matches/live', authenticate, ctrl.liveMatches);
router.get('/matches/history', authenticate, ctrl.matchHistory);
router.get('/matches/:id', authenticate, ctrl.getMatch);
router.put('/matches/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.updateMatchDirect);
router.get('/matches/:id/history', authenticate, ctrl.matchHistoryDetail);
router.post('/matches/:id/balls', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.recordBallByMatch);
router.post('/matches/:id/undo', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.undoByMatch);
router.put('/matches/:id/schedule', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.rescheduleMatch);
router.delete('/matches/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.deleteMatch);
router.post('/matches/:id/complete', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.completeMatch);

router.get('/matches/:id/eligible-players', authenticate, ctrl.eligiblePlayers);
router.post(
  '/matches/:id/playing-xi',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER', 'ROLE_TEAM_MANAGER'),
  [body('teams').isArray({ min: 1 }).withMessage('Teams lineup array is required')],
  validate,
  ctrl.savePlayingXi
);
router.post(
  '/matches/:id/toss',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'),
  [body('tossWinnerTeamId').notEmpty(), body('tossDecision').isIn(['BAT', 'BOWL'])],
  validate,
  ctrl.recordToss
);

router.post(
  '/matches/:id/innings',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'),
  [body('strikerId').notEmpty(), body('nonStrikerId').notEmpty(), body('bowlerId').notEmpty()],
  validate,
  ctrl.startInnings
);

router.put('/innings/:id/active-players', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.setActivePlayers);
router.post('/innings/:id/deliveries', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.recordDelivery);
router.post('/innings/:id/undo', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.undoDelivery);
router.post('/innings/:id/end', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'), ctrl.endInnings);
router.post(
  '/innings/:id/corrections',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER'),
  [body('deliveryId').notEmpty(), body('reason').trim().notEmpty()],
  validate,
  ctrl.correctDelivery
);

router.get('/matches/:id/scorecard', authenticate, ctrl.getScorecard);
router.get('/matches/:id/live', authenticate, ctrl.getScorecard);

router.get('/notifications', authenticate, ctrl.listNotifications);
router.put('/notifications/read-all', authenticate, ctrl.markAllNotificationsRead);
router.put('/notifications/:id/read', authenticate, ctrl.markNotificationRead);

module.exports = router;
