const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User, AuditLog, PasswordResetToken } = require('../models');
const emailService = require('../utils/emailService');
const { badRequest, conflict, forbidden, notFound, unauthorized } = require('../utils/errors');

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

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
      tv: user.tokenVersion || 0,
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

async function forgotPassword({ email, resetPath }) {
  const genericMsg = 'If an account exists for that email, a password reset link has been sent.';
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    return { message: genericMsg };
  }

  const matches = typeof User.find === 'function'
    ? await User.find({ email: normalizedEmail })
    : [await User.findOne({ email: normalizedEmail })].filter(Boolean);

  if (matches.length > 1) {
    console.warn(`[CricMate Auth] Ambiguous email lookup (${matches.length} accounts); skipping reset token issuance.`);
    return { message: genericMsg };
  }

  const user = matches[0] || null;
  if (!user || !user.active) {
    return { message: genericMsg };
  }

  await PasswordResetToken.updateMany(
    { userId: user._id, used: false },
    { $set: { used: true, usedAt: new Date() } }
  );

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiryMinutes = config.resetTokenExpiryMinutes || 15;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  await PasswordResetToken.create({
    userId: user._id,
    tokenHash,
    expiresAt,
    used: false,
  });

  const safePath = resetPath === '/player/reset-password' ? '/player/reset-password' : '/reset-password';
  const baseUrl = config.appBaseUrl.replace(/\/+$/, '');
  const resetUrl = `${baseUrl}${safePath}?token=${rawToken}`;

  await emailService.sendPasswordResetEmail(user.email, resetUrl);

  await AuditLog.create({
    actorUser: user._id,
    action: 'PASSWORD_RESET_REQUESTED',
    entityType: 'USER',
    entityId: user._id.toString(),
    details: 'Password reset link issued',
  });

  return { message: genericMsg };
}

async function validateResetToken(rawToken) {
  const tokenStr = String(rawToken || '').trim();
  if (!tokenStr) {
    throw badRequest('Invalid reset link.');
  }
  const tokenHash = hashResetToken(tokenStr);
  const record = await PasswordResetToken.findOne({ tokenHash }).lean();
  if (!record) {
    throw badRequest('Invalid reset link.');
  }
  if (record.used) {
    throw badRequest('Reset link has already been used.');
  }
  if (new Date(record.expiresAt) <= new Date()) {
    throw badRequest('Reset link has expired.');
  }
  return { valid: true };
}

async function resetPassword({ token, newPassword, confirmPassword }) {
  const pwd = String(newPassword || '');
  if (confirmPassword !== undefined && pwd !== String(confirmPassword)) {
    throw badRequest('New password and confirm password do not match.');
  }
  if (pwd.length < 8) {
    throw badRequest('Password must be at least 8 characters long.');
  }
  if (!/[A-Za-z]/.test(pwd) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) {
    throw badRequest('Password must include at least one letter and one number or special character.');
  }

  const tokenStr = String(token || '').trim();
  if (!tokenStr) {
    throw badRequest('Invalid reset link.');
  }

  const tokenHash = hashResetToken(tokenStr);
  const now = new Date();
  const record =
    typeof PasswordResetToken.findOneAndUpdate === 'function'
      ? await PasswordResetToken.findOneAndUpdate(
          { tokenHash, used: false, expiresAt: { $gt: now } },
          { $set: { used: true, usedAt: now } },
          { new: true }
        )
      : await PasswordResetToken.findOne({ tokenHash });

  if (!record) {
    const existing = await PasswordResetToken.findOne({ tokenHash }).lean();
    if (!existing) throw badRequest('Invalid reset link.');
    if (existing.used) throw badRequest('Reset link has already been used.');
    if (new Date(existing.expiresAt) <= now) throw badRequest('Reset link has expired.');
    throw badRequest('Invalid reset link.');
  }
  if (record.used && typeof PasswordResetToken.findOneAndUpdate !== 'function') {
    throw badRequest('Reset link has already been used.');
  }
  if (new Date(record.expiresAt) <= now) {
    throw badRequest('Reset link has expired.');
  }

  const user = await User.findById(record.userId);
  if (!user || !user.active) {
    throw badRequest('Invalid reset link.');
  }

  user.passwordHash = await bcrypt.hash(pwd, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.resetToken = null;
  user.resetTokenExpiresAt = null;
  await user.save();

  await PasswordResetToken.updateMany(
    { userId: user._id, used: false },
    { $set: { used: true, usedAt: now } }
  );

  await AuditLog.create({
    actorUser: user._id,
    action: 'PASSWORD_RESET_COMPLETED',
    entityType: 'USER',
    entityId: user._id.toString(),
    details: 'Password reset via email token',
  });

  return { message: 'Password Changed Successfully!' };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw unauthorized('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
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
  validateResetToken,
  resetPassword,
  changePassword,
};
