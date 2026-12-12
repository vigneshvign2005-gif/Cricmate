const mongoose = require('mongoose');

const tournamentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    logoUrl: { type: String, default: null },
    description: { type: String, default: null },
    format: {
      type: String,
      enum: [
        'SINGLE_ROUND_ROBIN',
        'DOUBLE_ROUND_ROBIN',
        'SINGLE_ELIMINATION',
        'DOUBLE_ELIMINATION',
        'GROUP_STAGE_KNOCKOUT',
      ],
      required: true,
    },
    matchFormat: {
      type: String,
      enum: ['T10', 'T20', 'ODI', 'TEST', 'CUSTOM'],
      default: 'T20',
    },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    registrationDeadline: { type: String, required: true },
    maxTeams: { type: Number, default: 8, min: 2 },
    minSquadSize: { type: Number, default: 11, min: 1 },
    maxSquadSize: { type: Number, default: 18, min: 1 },
    playingXiSize: { type: Number, default: 11, min: 2, max: 11 },
    oversPerInnings: { type: Number, default: 20, min: 1, max: 50 },
    wicketsPerInnings: { type: Number, default: 10, min: 1, max: 10 },
    ballType: { type: String, default: 'LEATHER' },
    venue: { type: String, required: true, trim: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['DRAFT', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'ONGOING', 'COMPLETED', 'CANCELLED'],
      default: 'REGISTRATION_OPEN',
      index: true,
    },
    pointsWin: { type: Number, default: 2 },
    pointsTie: { type: Number, default: 1 },
    pointsNoResult: { type: Number, default: 1 },
    pointsLoss: { type: Number, default: 0 },
    numGroups: { type: Number, default: 2 },
    qualifyPerGroup: { type: Number, default: 2 },
    allowSuperOver: { type: Boolean, default: true },
    allOutFullOversNrr: { type: Boolean, default: true },
    winnerTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    runnerUpTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    playerOfTournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    awards: [
      {
        awardType: String,
        awardName: String,
        teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
        teamName: String,
        playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
        playerName: String,
        metricValue: String,
      },
    ],
  },
  { timestamps: true, collection: 'tournaments' }
);

module.exports = mongoose.model('Tournament', tournamentSchema);
