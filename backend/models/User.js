const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: null },
    profileImageUrl: { type: String, default: null },
    roles: {
      type: [String],
      enum: ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_SCORER', 'ROLE_PLAYER', 'ROLE_VIEWER'],
      default: ['ROLE_VIEWER'],
    },
    active: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    resetToken: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users' }
);

module.exports = mongoose.model('User', userSchema);
