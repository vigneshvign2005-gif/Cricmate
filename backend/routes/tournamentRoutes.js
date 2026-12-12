const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/tournamentController');

const router = express.Router();

router.post(
  '/',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'),
  [
    body('name').trim().notEmpty().withMessage('Tournament name is required'),
    body('format')
      .isIn([
        'SINGLE_ROUND_ROBIN',
        'DOUBLE_ROUND_ROBIN',
        'SINGLE_ELIMINATION',
        'DOUBLE_ELIMINATION',
        'GROUP_STAGE_KNOCKOUT',
      ])
      .withMessage('Valid tournament format required'),
    body('startDate').notEmpty(),
    body('endDate').notEmpty(),
    body('registrationDeadline').notEmpty(),
    body('venue').trim().notEmpty().withMessage('Venue is required'),
  ],
  validate,
  ctrl.createTournament
);

router.get('/', authenticate, ctrl.listTournaments);
router.get('/:id', authenticate, ctrl.getTournament);
router.put('/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.updateTournament);
router.delete('/:id', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.deleteDraftTournament);

router.get('/:id/registrations/eligible-preview', authenticate, ctrl.previewEligible);
router.post(
  '/:id/registrations',
  authenticate,
  authorize('ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_PLAYER'),
  [body('teamId').notEmpty().withMessage('teamId is required')],
  validate,
  ctrl.registerTeam
);
router.get('/:id/teams', authenticate, ctrl.listTeams);
router.post('/:id/registrations/:registrationId/approve', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.approveRegistration);
router.post('/:id/registrations/:registrationId/reject', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.rejectRegistration);

router.post('/:id/fixtures/generate', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.generateFixtures);
router.post('/:id/fixtures', authenticate, authorize('ROLE_ADMIN', 'ROLE_ORGANIZER'), ctrl.createFixture);
router.get('/:id/fixtures', authenticate, ctrl.listFixtures);
router.get('/:id/points-table', authenticate, ctrl.pointsTable);
router.get('/:id/leaderboard', authenticate, ctrl.leaderboard);

module.exports = router;
