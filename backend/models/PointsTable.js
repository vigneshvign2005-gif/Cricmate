const mongoose = require('mongoose');

const pointsTableSchema = new mongoose.Schema(
  {
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    groupName: { type: String, default: null },
    position: { type: Number, default: 0 },
    played: { type: Number, default: 0 },
    won: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    tied: { type: Number, default: 0 },
    noResult: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    runsFor: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    runsAgainst: { type: Number, default: 0 },
    ballsBowled: { type: Number, default: 0 },
    netRunRate: { type: Number, default: 0 },
    qualified: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'pointsTables' }
);

pointsTableSchema.index({ tournament: 1, team: 1 }, { unique: true });

module.exports = mongoose.model('PointsTable', pointsTableSchema);
