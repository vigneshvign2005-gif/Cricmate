const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    profileImageUrl: { type: String, default: null },
    jerseyNumber: { type: Number, default: null },
    dateOfBirth: { type: String, default: null },
    age: { type: Number, default: null },
    country: { type: String, default: null, trim: true },
    playerRole: {
      type: String,
      enum: ['BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER'],
      required: true,
    },
    battingStyle: { type: String, default: 'RIGHT_HANDED' },
    bowlingStyle: { type: String, default: 'NONE' },
    wicketkeeper: { type: Boolean, default: false },
    currentTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    teamHistory: [
      {
        team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
        jerseyNumber: Number,
        joinedAt: { type: Date, default: Date.now },
        leftAt: { type: Date, default: null },
        active: { type: Boolean, default: true },
      },
    ],
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: 'players' }
);

playerSchema.index(
  { currentTeam: 1, jerseyNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { active: true, currentTeam: { $type: 'objectId' }, jerseyNumber: { $type: 'number' } },
  }
);

module.exports = mongoose.model('Player', playerSchema);
