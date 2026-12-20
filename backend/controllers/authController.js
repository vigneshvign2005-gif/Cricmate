const config = require('../config/env');
const authService = require('../services/authService');

function setAuthCookie(res, token) {
  res.cookie('cricmate_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    setAuthCookie(res, result.token);
    res.status(201).json({ success: true, message: 'Account registered', data: result });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    setAuthCookie(res, result.token);
    res.json({ success: true, message: 'Login successful', data: result });
  } catch (err) {
    next(err);
  }
}

function clearAuthCookie(res) {
  res.clearCookie('cricmate_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
  });
}

async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ success: true, message: 'Logged out successfully', data: null });
}

async function me(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    const user = await authService.updateMe(req.user.id, req.body);
    res.json({ success: true, message: 'Profile updated', data: user });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const data = await authService.forgotPassword({ email: req.body.email, resetPath: req.body.resetPath });
    res.json({ success: true, message: data.message, data });
  } catch (err) {
    next(err);
  }
}

async function validateResetToken(req, res, next) {
  try {
    const data = await authService.validateResetToken(req.query.token);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const data = await authService.resetPassword(req.body);
    clearAuthCookie(res);
    res.json({ success: true, message: data.message, data: null });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const data = await authService.changePassword(req.user.id, req.body);
    res.json({ success: true, message: data.message, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  updateMe,
  forgotPassword,
  validateResetToken,
  resetPassword,
  changePassword,
};
