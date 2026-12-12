const {
  Tournament,
  Team,
  Player,
  TournamentRegistration,
  TournamentSquad,
  Notification,
} = require('../models');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const tournamentService = require('./tournamentService');

async function previewEligible(tournamentId, teamId) {
  const t = await tournamentService.getTournament(tournamentId);
  const team = await Team.findOne({ _id: teamId, active: true }).lean();
  if (!team) throw notFound('Active team not found');

  const players = await Player.find({ currentTeam: team._id, active: true }).sort({ fullName: 1 }).lean();
  return {
    tournamentId: t.id,
    tournamentName: t.name,
    minSquadSize: t.minSquadSize,
    maxSquadSize: t.maxSquadSize,
    teamId: team._id.toString(),
    teamName: team.name,
    existingTeamPlayers: players.map((p) => ({
      id: p._id.toString(),
      fullName: p.fullName,
      jerseyNumber: p.jerseyNumber,
      playerRole: p.playerRole,
      battingStyle: p.battingStyle,
      bowlingStyle: p.bowlingStyle,
      wicketkeeper: Boolean(p.wicketkeeper) || p.playerRole === 'WICKETKEEPER',
    })),
  };
}

async function registerTeam(user, tournamentId, { teamId, playerIds }) {
  const t = await Tournament.findById(tournamentId).lean();
  if (!t) throw notFound('Tournament not found');
  if (t.status !== 'REGISTRATION_OPEN') {
    throw badRequest('Registrations are not open for this tournament');
  }

  const team = await Team.findOne({ _id: teamId, active: true }).lean();
  if (!team) throw notFound('Active team not found');

  if (
    !user.roles.includes('ROLE_ADMIN') &&
    !user.roles.includes('ROLE_ORGANIZER') &&
    String(team.manager) !== String(user.id)
  ) {
    throw forbidden('Only the team manager, organizer, or admin can register this team');
  }

  const dup = await TournamentRegistration.findOne({ tournament: t._id, team: team._id }).lean();
  if (dup) throw conflict('Team is already registered for this tournament');

  const activePlayers = await Player.find({ currentTeam: team._id, active: true }).sort({ fullName: 1 }).lean();
  const byId = new Map(activePlayers.map((p) => [p._id.toString(), p]));

  let selected = activePlayers;
  if (Array.isArray(playerIds) && playerIds.length > 0) {
    const unique = [...new Set(playerIds.map(String))];
    selected = unique.map((pid) => {
      const p = byId.get(pid);
      if (!p) throw badRequest(`Player ID ${pid} is not an active player of ${team.name}`);
      return p;
    });
  }

  if (selected.length < t.minSquadSize) {
    throw badRequest(`Squad size (${selected.length}) is below minimum (${t.minSquadSize})`);
  }
  if (selected.length > t.maxSquadSize) {
    throw badRequest(`Squad size (${selected.length}) exceeds maximum (${t.maxSquadSize})`);
  }

  const reg = await TournamentRegistration.create({
    tournament: t._id,
    team: team._id,
    registrationStatus: 'PENDING',
    submittedBy: user.id,
  });

  await TournamentSquad.create({
    tournament: t._id,
    registration: reg._id,
    team: team._id,
    status: 'PENDING',
    players: selected.map((p) => ({
      player: p._id,
      playerNameSnapshot: p.fullName,
      playerRoleSnapshot: p.playerRole,
      battingStyleSnapshot: p.battingStyle || 'RIGHT_HANDED',
      bowlingStyleSnapshot: p.bowlingStyle || null,
      jerseyNumberSnapshot: p.jerseyNumber ?? null,
      wicketkeeperSnapshot: Boolean(p.wicketkeeper) || p.playerRole === 'WICKETKEEPER',
      eligible: true,
    })),
  });

  const all = await listTournamentTeams(tournamentId);
  return all.find((r) => r.registrationId === reg._id.toString());
}

async function listTournamentTeams(tournamentId, status = null) {
  const filter = { tournament: tournamentId };
  if (status) filter.registrationStatus = status;

  const regs = await TournamentRegistration.find(filter)
    .populate('team', 'name shortName logoUrl')
    .sort({ registeredAt: 1 })
    .lean();

  const squads = await TournamentSquad.find({ tournament: tournamentId }).lean();
  const squadMap = new Map(squads.map((s) => [s.team.toString(), s]));

  return regs.map((r) => {
    const team = r.team && r.team._id ? r.team : null;
    const teamIdStr = team ? team._id.toString() : String(r.team);
    const sq = squadMap.get(teamIdStr);
    return {
      registrationId: r._id.toString(),
      tournamentId: r.tournament.toString(),
      teamId: teamIdStr,
      teamName: team ? team.name : 'Team',
      teamShortName: team ? team.shortName : 'TM',
      teamLogoUrl: team ? team.logoUrl : null,
      registrationStatus: r.registrationStatus,
      groupName: r.groupName || null,
      registeredAt: r.registeredAt,
      squad: (sq ? sq.players : []).map((p) => ({
        squadId: p._id.toString(),
        playerId: p.player.toString(),
        playerName: p.playerNameSnapshot,
        playerRole: p.playerRoleSnapshot,
        battingStyle: p.battingStyleSnapshot,
        bowlingStyle: p.bowlingStyleSnapshot,
        jerseyNumber: p.jerseyNumberSnapshot,
        wicketkeeper: Boolean(p.wicketkeeperSnapshot),
        eligible: Boolean(p.eligible),
      })),
    };
  });
}

async function reviewRegistration(user, tournamentId, registrationId, approve, body = {}) {
  const t = await Tournament.findById(tournamentId).lean();
  if (!t) throw notFound('Tournament not found');
  tournamentService.verifyOrganizer(user, t);

  const reg = await TournamentRegistration.findOne({ _id: registrationId, tournament: tournamentId });
  if (!reg) throw notFound('Registration not found');

  if (approve) {
    if (reg.registrationStatus === 'APPROVED') throw conflict('Registration already approved');
    const approvedCount = await TournamentRegistration.countDocuments({
      tournament: tournamentId,
      registrationStatus: 'APPROVED',
    });
    if (approvedCount >= t.maxTeams) {
      throw badRequest(`Tournament max teams limit (${t.maxTeams}) reached`);
    }
  }

  const nextStatus = approve ? 'APPROVED' : 'REJECTED';
  reg.registrationStatus = nextStatus;
  reg.reviewedBy = user.id;
  reg.reviewNotes = body.reviewNotes || null;
  if (body.groupName) reg.groupName = body.groupName;
  reg.reviewedAt = new Date();
  await reg.save();

  await TournamentSquad.updateOne(
    { tournament: tournamentId, team: reg.team },
    { $set: { status: nextStatus, approvedBy: user.id } }
  );

  const team = await Team.findById(reg.team).lean();
  if (team) {
    await Notification.create({
      user: team.manager,
      title: approve ? 'Registration Approved' : 'Registration Rejected',
      message: `${team.name} registration for ${t.name} was ${nextStatus.toLowerCase()}.`,
      type: `REGISTRATION_${nextStatus}`,
      referenceType: 'TOURNAMENT',
      referenceId: tournamentId.toString(),
    });
  }

  const all = await listTournamentTeams(tournamentId);
  return all.find((r) => r.registrationId === registrationId.toString());
}

module.exports = {
  previewEligible,
  registerTeam,
  listTournamentTeams,
  reviewRegistration,
};
