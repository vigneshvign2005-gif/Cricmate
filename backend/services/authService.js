const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User, AuditLog } = require('../models');
const { badRequest, conflict, forbidden, notFound, unauthorized } = require('../utils/errors');

function safeUserRow(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || null,
    profileImageUrl: user.profileImageUrl || null,
    active: Boolean(user.active),
    roles: Array.isArray(user.roles) ? user.roles : ['ROLE_VIEWER'],
    createdAt: user.createdAt,
  };
}

function signAccessToken(user) {
  return jwt.sign(
    {
      uid: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

async function register({ fullName, email, password, phone, role }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const requestedRole = role || 'ROLE_VIEWER';
  if (requestedRole === 'ROLE_ADMIN') {
    throw forbidden('Cannot self-register with ADMIN role');
  }
  const allowedRoles = ['ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_SCORER', 'ROLE_PLAYER', 'ROLE_VIEWER'];
  if (!allowedRoles.includes(requestedRole)) {
    throw badRequest(`Invalid role: ${requestedRole}`);
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    phone: phone || null,
    roles: [requestedRole],
    active: true,
  });

  await AuditLog.create({
    actorUser: user._id,
    action: 'USER_REGISTERED',
    entityType: 'USER',
    entityId: user._id.toString(),
    details: `Role=${requestedRole}`,
  });

  const token = signAccessToken(user);
  return { token, accessToken: token, tokenType: 'Bearer', user: safeUserRow(user) };
}

async function login({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw unauthorized('Invalid email or password');
  }
  if (!user.active) {
    throw forbidden('This account has been deactivated');
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw unauthorized('Invalid email or password');
  }

  const token = signAccessToken(user);
  await AuditLog.create({
    actorUser: user._id,
    action: 'USER_LOGIN',
    entityType: 'USER',
    entityId: user._id.toString(),
    details: 'Logged in',
  });

  return { token, accessToken: token, tokenType: 'Bearer', user: safeUserRow(user) };
}

async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  return safeUserRow(user);
}

async function updateMe(userId, { fullName, phone, profileImageUrl }) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  if (fullName && fullName.trim()) user.fullName = fullName.trim();
  if (phone !== undefined) user.phone = phone || null;
  if (profileImageUrl !== undefined) user.profileImageUrl = profileImageUrl || null;
  await user.save();
  return safeUserRow(user);
}

async function forgotPassword({ email }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return { message: 'If that email exists, password reset instructions have been issued.' };
  }
  const resetToken = crypto.randomBytes(20).toString('hex');
  user.resetToken = resetToken;
  user.resetTokenExpiresAt = new Date(Date.now() + 3600000);
  await user.save();
  return {
    message: 'Password reset token issued.',
    resetToken: process.env.NODE_ENV === 'production' ? undefined : resetToken,
  };
}

async function resetPassword({ token, newPassword }) {
  const user = await User.findOne({
    resetToken: token,
    resetTokenExpiresAt: { $gt: new Date() },
  });
  if (!user) {
    throw badRequest('Invalid or expired password reset token');
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetToken = null;
  user.resetTokenExpiresAt = null;
  await user.save();
  return { message: 'Password reset completed successfully.' };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw unauthorized('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  await AuditLog.create({
    actorUser: user._id,
    action: 'PASSWORD_CHANGED',
    entityType: 'USER',
    entityId: user._id.toString(),
    details: 'Password updated by user',
  });
  return { message: 'Password updated successfully.' };
}

module.exports = {
  safeUserRow,
  register,
  login,
  getMe,
  updateMe,
  forgotPassword,
  resetPassword,
  changePassword,
};
