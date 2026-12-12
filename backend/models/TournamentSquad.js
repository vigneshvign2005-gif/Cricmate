const mongoose = require('mongoose');

const squadPlayerSchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    playerNameSnapshot: { type: String, required: true },
    playerRoleSnapshot: { type: String, required: true },
    battingStyleSnapshot: { type: String, default: 'RIGHT_HANDED' },
    bowlingStyleSnapshot: { type: String, default: null },
    jerseyNumberSnapshot: { type: Number, default: null },
    wicketkeeperSnapshot: { type: Boolean, default: false },
    eligible: { type: Boolean, default: true },
  },
  { _id: true }
);

const tournamentSquadSchema = new mongoose.Schema(
  {
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'TournamentRegistration', required: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    players: [squadPlayerSchema],
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
  },
  { timestamps: true, collection: 'tournamentSquads' }
);

tournamentSquadSchema.index({ tournament: 1, team: 1 }, { unique: true });

module.exports = mongoose.model('TournamentSquad', tournamentSquadSchema);
