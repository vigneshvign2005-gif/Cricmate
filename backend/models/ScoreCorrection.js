const mongoose = require('mongoose');

const scoreCorrectionSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    innings: { type: mongoose.Schema.Types.ObjectId, ref: 'Innings', required: true },
    delivery: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery', default: null },
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actionType: { type: String, enum: ['UNDO', 'EDIT', 'DELETE'], required: true },
    reason: { type: String, required: true },
    previousValue: { type: String, default: null },
    newValue: { type: String, default: null },
  },
  { timestamps: true, collection: 'scoreCorrections' }
);

module.exports = mongoose.model('ScoreCorrection', scoreCorrectionSchema);
