const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const authCtrl = require('../controllers/authController');

const router = express.Router();

const forgotPasswordBuckets = new Map();
function forgotPasswordRateLimit(req, res, next) {
  if (process.env.NODE_ENV === 'test') return next();
  const key = req.ip || req.headers['x-forwarded-for'] || 'global';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxRequests = 5;
  const timestamps = (forgotPasswordBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many password reset requests. Please try again in 15 minutes.',
    });
  }
  timestamps.push(now);
  forgotPasswordBuckets.set(key, timestamps);
  return next();
}

router.post(
  '/register',
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  authCtrl.register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  authCtrl.login
);

router.post('/logout', authCtrl.logout);
router.get('/me', authenticate, authCtrl.me);
router.put(
  '/me',
  authenticate,
  [body('fullName').trim().notEmpty().withMessage('Full name is required')],
  validate,
  authCtrl.updateMe
);
router.post(
  '/forgot-password',
  forgotPasswordRateLimit,
  [body('email').trim().isEmail().withMessage('Valid email is required')],
  validate,
  authCtrl.forgotPassword
);
router.get('/reset-password/validate', authCtrl.validateResetToken);
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
  ],
  validate,
  authCtrl.resetPassword
);
router.post(
  '/change-password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  ],
  validate,
  authCtrl.changePassword
);

module.exports = router;
