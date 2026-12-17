const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');
const { unauthorized, forbidden } = require('../utils/errors');

function extractToken(req) {
  if (req.cookies && req.cookies.cricmate_token) {
    return req.cookies.cricmate_token;
  }
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(unauthorized('Authentication token missing. Please log in.'));
    }
    const payload = jwt.verify(token, config.jwt.secret);
    if (payload.tv !== undefined) {
      const dbUser = await User.findById(payload.uid).select('tokenVersion active').lean();
      if (!dbUser || !dbUser.active || (dbUser.tokenVersion || 0) !== payload.tv) {
        return next(unauthorized('Session invalidated. Please log in again.'));
      }
    }
    req.user = {
      id: payload.uid,
      email: payload.email,
      fullName: payload.fullName,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(unauthorized('Session expired. Please log in again.'));
    }
    return next(unauthorized('Invalid authentication token.'));
  }
}

function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    req.user = {
      id: payload.uid,
      email: payload.email,
      fullName: payload.fullName,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
    };
  } catch {
    // Ignore invalid optional token
  }
  return next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    const has = allowedRoles.some((r) => req.user.roles.includes(r));
    if (!has) {
      return next(forbidden('You do not have permission to perform this action'));
    }
    return next();
  };
}

module.exports = { authenticate, optionalAuth, authorize, extractToken };
