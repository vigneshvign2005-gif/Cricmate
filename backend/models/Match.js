const mongoose = require('mongoose');

const matchPlayerSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    playerNameSnapshot: { type: String, required: true },
    playerRoleSnapshot: { type: String, required: true },
    battingStyleSnapshot: { type: String, default: 'RIGHT_HANDED' },
    bowlingStyleSnapshot: { type: String, default: null },
    playingXi: { type: Boolean, default: true },
    substitute: { type: Boolean, default: false },
    captain: { type: Boolean, default: false },
    wicketkeeper: { type: Boolean, default: false },
    battingOrder: { type: Number, default: 1 },
  },
  { _id: true }
);

const matchSchema = new mongoose.Schema(
  {
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    matchNumber: { type: Number, required: true },
    roundName: { type: String, default: 'LEAGUE' },
    roundOrder: { type: Number, default: 1 },
    bracketSlot: { type: Number, default: null },
    groupName: { type: String, default: null },
    homeTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    awayTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    homeSourceMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    awaySourceMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    matchDate: { type: String, required: true },
    matchTime: { type: String, default: '14:00:00' },
    venue: { type: String, required: true },
    status: {
      type: String,
      enum: ['SCHEDULED', 'LINEUP_SET', 'TOSS_DONE', 'IN_PROGRESS', 'INNINGS_BREAK', 'COMPLETED', 'TIED', 'NO_RESULT', 'CANCELLED'],
      default: 'SCHEDULED',
      index: true,
    },
    scorer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    tossWinnerTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    tossDecision: { type: String, enum: ['BAT', 'BOWL', null], default: null },
    winnerTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    winType: { type: String, default: null },
    winMargin: { type: Number, default: null },
    resultSummary: { type: String, default: null },
    playerOfMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    oversPerInnings: { type: Number, default: 20 },
    wicketsPerInnings: { type: Number, default: 10 },
    targetRuns: { type: Number, default: null },
    superOver: { type: Boolean, default: false },
    parentMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    lineup: [matchPlayerSchema],
  },
  { timestamps: true, collection: 'matches' }
);

matchSchema.index({ tournament: 1, matchNumber: 1 }, { unique: true });

module.exports = mongoose.model('Match', matchSchema);
