const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, uppercase: true, trim: true },
    logoUrl: { type: String, default: null },
    city: { type: String, required: true, trim: true },
    homeGround: { type: String, default: null, trim: true },
    coachName: { type: String, default: null, trim: true },
    description: { type: String, default: null, trim: true },
    contactInfo: { type: String, default: null, trim: true },
    captainName: { type: String, default: null, trim: true },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    captainPlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    viceCaptainPlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    players: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: 'teams' }
);

teamSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Team', teamSchema);
