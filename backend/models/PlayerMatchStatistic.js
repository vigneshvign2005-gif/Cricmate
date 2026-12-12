const mongoose = require('mongoose');

const playerMatchStatisticSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true, index: true },
    inningsNumber: { type: Number, required: true },
    runsScored: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    out: { type: Boolean, default: false },
    dismissalSummary: { type: String, default: null },
    battingPosition: { type: Number, default: null },
    oversBowledBalls: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wicketsTaken: { type: Number, default: 0 },
    widesBowled: { type: Number, default: 0 },
    noBallsBowled: { type: Number, default: 0 },
    catches: { type: Number, default: 0 },
    stumpings: { type: Number, default: 0 },
    runOuts: { type: Number, default: 0 },
    fantasyPoints: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'playerMatchStatistics' }
);

playerMatchStatisticSchema.index({ match: 1, inningsNumber: 1, player: 1 }, { unique: true });

module.exports = mongoose.model('PlayerMatchStatistic', playerMatchStatisticSchema);
