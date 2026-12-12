const mongoose = require('mongoose');

const fallOfWicketSchema = new mongoose.Schema(
  {
    wicketNumber: Number,
    score: Number,
    overText: String,
    dismissedPlayerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
    dismissedPlayerName: String,
    deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery' },
  },
  { _id: false }
);

const partnershipSchema = new mongoose.Schema(
  {
    wicketNumber: Number,
    batter1Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
    batter1Runs: { type: Number, default: 0 },
    batter1Balls: { type: Number, default: 0 },
    batter2Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
    batter2Runs: { type: Number, default: 0 },
    batter2Balls: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    totalRuns: { type: Number, default: 0 },
    totalBalls: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    inningsNumber: { type: Number, required: true },
    battingTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    bowlingTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    totalRuns: { type: Number, default: 0 },
    totalWickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    oversCompletedText: { type: String, default: '0.0' },
    extrasTotal: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    byes: { type: Number, default: 0 },
    legByes: { type: Number, default: 0 },
    penaltyRuns: { type: Number, default: 0 },
    targetRuns: { type: Number, default: null },
    completed: { type: Boolean, default: false },
    allOut: { type: Boolean, default: false },
    currentStriker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    currentNonStriker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    currentBowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    fallOfWickets: [fallOfWicketSchema],
    partnerships: [partnershipSchema],
  },
  { timestamps: true, collection: 'innings' }
);

inningsSchema.index({ match: 1, inningsNumber: 1 }, { unique: true });

module.exports = mongoose.model('Innings', inningsSchema);
