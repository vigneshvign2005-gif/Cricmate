const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    innings: { type: mongoose.Schema.Types.ObjectId, ref: 'Innings', required: true, index: true },
    sequenceNumber: { type: Number, required: true },
    overNumber: { type: Number, required: true },
    ballInOver: { type: Number, required: true },
    legalBallNumber: { type: Number, required: true },
    striker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    nonStriker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    bowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    batRuns: { type: Number, default: 0 },
    extraRuns: { type: Number, default: 0 },
    totalRuns: { type: Number, default: 0 },
    extraType: {
      type: String,
      enum: ['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY'],
      default: 'NONE',
    },
    secondaryExtraType: { type: String, default: 'NONE' },
    legalDelivery: { type: Boolean, default: true },
    isFour: { type: Boolean, default: false },
    isSix: { type: Boolean, default: false },
    isWicket: { type: Boolean, default: false },
    dismissalType: { type: String, default: null },
    dismissedPlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    fielder: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    bowlerCreditedWicket: { type: Boolean, default: false },
    nextBatter: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    commentary: { type: String, default: null },
    clientDeliveryId: { type: String, default: null },
    isDeleted: { type: Boolean, default: false, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'deliveries' }
);

deliverySchema.index({ innings: 1, sequenceNumber: 1 });
deliverySchema.index(
  { innings: 1, clientDeliveryId: 1 },
  { unique: true, partialFilterExpression: { clientDeliveryId: { $type: 'string' } } }
);

module.exports = mongoose.model('Delivery', deliverySchema);
