const { Tournament, TournamentRegistration, TournamentSquad, Match } = require('../models');
const { badRequest, forbidden, notFound } = require('../utils/errors');

function mapTournament(t, approvedTeamCount = null) {
  const org = t.organizer && t.organizer._id ? t.organizer : null;
  const win = t.winnerTeam && t.winnerTeam._id ? t.winnerTeam : null;
  const run = t.runnerUpTeam && t.runnerUpTeam._id ? t.runnerUpTeam : null;
  const pot = t.playerOfTournament && t.playerOfTournament._id ? t.playerOfTournament : null;

  return {
    id: t._id.toString(),
    name: t.name,
    logoUrl: t.logoUrl || null,
    description: t.description || null,
    format: t.format,
    matchFormat: t.matchFormat || 'T20',
    startDate: t.startDate,
    endDate: t.endDate,
    registrationDeadline: t.registrationDeadline,
    maxTeams: t.maxTeams,
    minSquadSize: t.minSquadSize,
    maxSquadSize: t.maxSquadSize,
    playingXiSize: t.playingXiSize,
    oversPerInnings: t.oversPerInnings,
    wicketsPerInnings: t.wicketsPerInnings,
    ballType: t.ballType,
    venue: t.venue,
    organizerUserId: org ? org._id.toString() : t.organizer ? t.organizer.toString() : null,
    organizerName: org ? org.fullName : null,
    status: t.status,
    approvedTeamCount: approvedTeamCount ?? 0,
    pointsWin: t.pointsWin,
    pointsTie: t.pointsTie,
    pointsNoResult: t.pointsNoResult,
    pointsLoss: t.pointsLoss,
    numGroups: t.numGroups,
    qualifyPerGroup: t.qualifyPerGroup,
    allowSuperOver: Boolean(t.allowSuperOver),
    allOutFullOversNrr: Boolean(t.allOutFullOversNrr ?? true),
    winnerTeamId: win ? win._id.toString() : t.winnerTeam ? t.winnerTeam.toString() : null,
    winnerTeamName: win ? win.name : null,
    runnerUpTeamId: run ? run._id.toString() : t.runnerUpTeam ? t.runnerUpTeam.toString() : null,
    runnerUpTeamName: run ? run.name : null,
    playerOfTournamentId: pot ? pot._id.toString() : t.playerOfTournament ? t.playerOfTournament.toString() : null,
    playerOfTournamentName: pot ? pot.fullName : null,
    awards: t.awards || [],
    createdAt: t.createdAt,
  };
}

function verifyOrganizer(user, tournament) {
  const orgId =
    tournament.organizer && tournament.organizer._id
      ? tournament.organizer._id.toString()
      : String(tournament.organizer);
  if (!user.roles.includes('ROLE_ADMIN') && orgId !== String(user.id)) {
    throw forbidden('Only the tournament organizer or admin can modify this tournament');
  }
}

async function createTournament(userId, body) {
  if (body.endDate < body.startDate) throw badRequest('End date cannot be before start date');
  const minSquad = body.minSquadSize ?? 11;
  const maxSquad = body.maxSquadSize ?? 18;
  const xiSize = body.playingXiSize ?? 11;
  const wickets = body.wicketsPerInnings ?? Math.max(1, xiSize - 1);
  if (minSquad > maxSquad) throw badRequest('Minimum squad size cannot exceed maximum squad size');

  const t = await Tournament.create({
    name: body.name.trim(),
    logoUrl: body.logoUrl || null,
    description: body.description || null,
    format: body.format,
    matchFormat: body.matchFormat || 'T20',
    startDate: body.startDate,
    endDate: body.endDate,
    registrationDeadline: body.registrationDeadline,
    maxTeams: body.maxTeams ?? 8,
    minSquadSize: minSquad,
    maxSquadSize: maxSquad,
    playingXiSize: xiSize,
    oversPerInnings: body.oversPerInnings ?? 20,
    wicketsPerInnings: wickets,
    ballType: body.ballType || 'LEATHER',
    venue: body.venue.trim(),
    organizer: userId,
    status: body.status || 'REGISTRATION_OPEN',
    pointsWin: body.pointsWin ?? 2,
    pointsTie: body.pointsTie ?? 1,
    pointsNoResult: body.pointsNoResult ?? 1,
    pointsLoss: body.pointsLoss ?? 0,
    numGroups: body.numGroups ?? 2,
    qualifyPerGroup: body.qualifyPerGroup ?? 2,
    allowSuperOver: body.allowSuperOver !== false,
  });

  return getTournament(t._id.toString());
}

async function listTournaments({ status, search }) {
  const filter = {};
  if (status) filter.status = status;
  if (search && search.trim()) {
    filter.name = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const rows = await Tournament.find(filter)
    .populate('organizer', 'fullName')
    .populate('winnerTeam', 'name')
    .populate('runnerUpTeam', 'name')
    .populate('playerOfTournament', 'fullName')
    .sort({ createdAt: -1 })
    .lean();

  const ids = rows.map((r) => r._id);
  const regCounts = await TournamentRegistration.aggregate([
    { $match: { tournament: { $in: ids }, registrationStatus: 'APPROVED' } },
    { $group: { _id: '$tournament', cnt: { $sum: 1 } } },
  ]);
  const cntMap = new Map(regCounts.map((c) => [c._id.toString(), c.cnt]));

  return rows.map((r) => mapTournament(r, cntMap.get(r._id.toString()) || 0));
}

async function getTournament(id) {
  const t = await Tournament.findById(id)
    .populate('organizer', 'fullName')
    .populate('winnerTeam', 'name')
    .populate('runnerUpTeam', 'name')
    .populate('playerOfTournament', 'fullName')
    .lean();
  if (!t) throw notFound('Tournament not found');

  const approvedCount = await TournamentRegistration.countDocuments({
    tournament: t._id,
    registrationStatus: 'APPROVED',
  });
  return mapTournament(t, approvedCount);
}

async function updateTournament(user, id, body) {
  const t = await Tournament.findById(id);
  if (!t) throw notFound('Tournament not found');
  verifyOrganizer(user, t);

  if (body.name && body.name.trim()) t.name = body.name.trim();
  if (body.description !== undefined) t.description = body.description;
  if (body.format) t.format = body.format;
  if (body.matchFormat) t.matchFormat = body.matchFormat;
  if (body.startDate) t.startDate = body.startDate;
  if (body.endDate) t.endDate = body.endDate;
  if (body.registrationDeadline) t.registrationDeadline = body.registrationDeadline;
  if (body.maxTeams !== undefined) t.maxTeams = Number(body.maxTeams);
  if (body.oversPerInnings !== undefined) t.oversPerInnings = Number(body.oversPerInnings);
  if (body.venue && body.venue.trim()) t.venue = body.venue.trim();
  if (body.status) t.status = body.status;

  await t.save();
  if (body.status === 'COMPLETED') {
    const standingsService = require('./standingsService');
    await standingsService.checkAndFinalizeTournament(id);
  }
  return getTournament(id);
}

async function deleteTournament(user, id) {
  const t = await Tournament.findById(id);
  if (!t) throw notFound('Tournament not found');
  verifyOrganizer(user, t);
  if (t.status !== 'DRAFT') throw badRequest('Only DRAFT tournaments can be deleted');

  await TournamentSquad.deleteMany({ tournament: t._id });
  await TournamentRegistration.deleteMany({ tournament: t._id });
  await Match.deleteMany({ tournament: t._id });
  await Tournament.deleteOne({ _id: t._id });
}

module.exports = {
  createTournament,
  listTournaments,
  getTournament,
  updateTournament,
  deleteTournament,
  verifyOrganizer,
};
