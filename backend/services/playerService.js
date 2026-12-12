const { Team, Player } = require('../models');
const { badRequest, conflict, notFound } = require('../utils/errors');
const teamService = require('./teamService');

async function addPlayer(user, teamId, body) {
  const team = await Team.findOne({ _id: teamId, active: true });
  if (!team) throw notFound('Active team not found');
  teamService.verifyTeamOwner(user, team);

  // Support attaching an existing player to this team
  if (body.existingPlayerId) {
    const existing = await Player.findById(body.existingPlayerId);
    if (!existing) throw notFound('Selected existing player not found');
    if (existing.currentTeam && existing.currentTeam.toString() === team._id.toString() && existing.active) {
      throw conflict(`${existing.fullName} is already a member of ${team.name}`);
    }
    const jerseyNum =
      body.jerseyNumber !== undefined && body.jerseyNumber !== ''
        ? Number(body.jerseyNumber)
        : existing.jerseyNumber;

    if (jerseyNum !== null && jerseyNum !== undefined) {
      const dup = await Player.findOne({
        currentTeam: team._id,
        jerseyNumber: jerseyNum,
        active: true,
        _id: { $ne: existing._id },
      }).lean();
      if (dup) throw conflict(`Jersey #${jerseyNum} is already assigned in this team`);
    }

    for (const h of existing.teamHistory || []) {
      if (h.active) {
        h.active = false;
        h.leftAt = new Date();
      }
    }
    existing.currentTeam = team._id;
    existing.jerseyNumber = jerseyNum ?? null;
    existing.active = true;
    existing.teamHistory.push({ team: team._id, jerseyNumber: jerseyNum ?? null, active: true });
    await existing.save();

    await Team.updateOne({ _id: team._id }, { $addToSet: { players: existing._id } });
    return teamService.mapPlayerRow(
      existing,
      team.name,
      team.captainPlayer ? team.captainPlayer.toString() : null,
      team.viceCaptainPlayer ? team.viceCaptainPlayer.toString() : null
    );
  }

  if (!body.fullName || !body.fullName.trim()) {
    throw badRequest('Player name is required');
  }

  if (body.jerseyNumber !== undefined && body.jerseyNumber !== null && body.jerseyNumber !== '') {
    const dup = await Player.findOne({
      currentTeam: team._id,
      jerseyNumber: Number(body.jerseyNumber),
      active: true,
    }).lean();
    if (dup) throw conflict(`Jersey #${body.jerseyNumber} is already assigned in this team`);
  }

  const isWk = Boolean(body.wicketkeeper) || body.playerRole === 'WICKETKEEPER';
  const player = await Player.create({
    fullName: body.fullName.trim(),
    profileImageUrl: body.profileImageUrl || null,
    jerseyNumber: body.jerseyNumber !== undefined && body.jerseyNumber !== '' ? Number(body.jerseyNumber) : null,
    dateOfBirth: body.dateOfBirth || null,
    age: body.age !== undefined && body.age !== '' && body.age !== null ? Number(body.age) : null,
    country: body.country ? body.country.trim() : null,
    playerRole: body.playerRole,
    battingStyle: body.battingStyle || 'RIGHT_HANDED',
    bowlingStyle: body.bowlingStyle || 'NONE',
    wicketkeeper: isWk,
    currentTeam: team._id,
    teamHistory: [
      {
        team: team._id,
        jerseyNumber: body.jerseyNumber !== undefined && body.jerseyNumber !== '' ? Number(body.jerseyNumber) : null,
        active: true,
      },
    ],
    active: true,
  });

  await Team.updateOne({ _id: team._id }, { $addToSet: { players: player._id } });

  return teamService.mapPlayerRow(
    player,
    team.name,
    team.captainPlayer ? team.captainPlayer.toString() : null,
    team.viceCaptainPlayer ? team.viceCaptainPlayer.toString() : null
  );
}

async function listAllPlayers({ search } = {}) {
  const filter = {};
  if (search && search.trim()) {
    filter.fullName = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  const rows = await Player.find(filter).populate('currentTeam', 'name').sort({ fullName: 1 }).limit(100).lean();
  return rows.map((p) => {
    const team = p.currentTeam && p.currentTeam._id ? p.currentTeam : null;
    return teamService.mapPlayerRow(p, team ? team.name : null);
  });
}

async function listTeamPlayers(teamId) {
  const team = await Team.findById(teamId).lean();
  if (!team) throw notFound('Team not found');

  const players = await Player.find({ currentTeam: team._id, active: true }).sort({ fullName: 1 }).lean();
  return players.map((p) =>
    teamService.mapPlayerRow(
      p,
      team.name,
      team.captainPlayer ? team.captainPlayer.toString() : null,
      team.viceCaptainPlayer ? team.viceCaptainPlayer.toString() : null
    )
  );
}

async function getPlayer(playerId) {
  const p = await Player.findById(playerId).populate('currentTeam', 'name captainPlayer viceCaptainPlayer').lean();
  if (!p) throw notFound('Player not found');
  const team = p.currentTeam && p.currentTeam._id ? p.currentTeam : null;
  return teamService.mapPlayerRow(
    p,
    team ? team.name : null,
    team && team.captainPlayer ? team.captainPlayer.toString() : null,
    team && team.viceCaptainPlayer ? team.viceCaptainPlayer.toString() : null
  );
}

async function updatePlayer(user, playerId, body) {
  const p = await Player.findById(playerId);
  if (!p) throw notFound('Player not found');

  if (p.currentTeam) {
    const team = await Team.findById(p.currentTeam);
    if (team) teamService.verifyTeamOwner(user, team);
    if (body.jerseyNumber !== undefined && body.jerseyNumber !== null && body.jerseyNumber !== '') {
      const dup = await Player.findOne({
        currentTeam: p.currentTeam,
        jerseyNumber: Number(body.jerseyNumber),
        active: true,
        _id: { $ne: p._id },
      }).lean();
      if (dup) throw conflict(`Jersey #${body.jerseyNumber} is already assigned in this team`);
    }
  }

  if (body.fullName && body.fullName.trim()) p.fullName = body.fullName.trim();
  if (body.profileImageUrl !== undefined) p.profileImageUrl = body.profileImageUrl || null;
  if (body.jerseyNumber !== undefined) {
    p.jerseyNumber = body.jerseyNumber !== '' && body.jerseyNumber !== null ? Number(body.jerseyNumber) : null;
  }
  if (body.age !== undefined) {
    p.age = body.age !== '' && body.age !== null ? Number(body.age) : null;
  }
  if (body.country !== undefined) p.country = body.country ? body.country.trim() : null;
  if (body.dateOfBirth !== undefined) p.dateOfBirth = body.dateOfBirth || null;
  if (body.playerRole) p.playerRole = body.playerRole;
  if (body.battingStyle) p.battingStyle = body.battingStyle;
  if (body.bowlingStyle !== undefined) p.bowlingStyle = body.bowlingStyle || 'NONE';
  p.wicketkeeper =
    body.wicketkeeper !== undefined ? Boolean(body.wicketkeeper) || p.playerRole === 'WICKETKEEPER' : p.wicketkeeper;

  await p.save();
  return getPlayer(p._id.toString());
}

async function removePlayer(user, playerId, expectedTeamId = null) {
  const p = await Player.findById(playerId);
  if (!p) throw notFound('Player not found');

  if (expectedTeamId && (!p.currentTeam || p.currentTeam.toString() !== String(expectedTeamId))) {
    throw badRequest('Player does not belong to the specified team');
  }

  if (p.currentTeam) {
    const team = await Team.findById(p.currentTeam);
    if (team) {
      teamService.verifyTeamOwner(user, team);
      team.players = team.players.filter((pid) => pid.toString() !== p._id.toString());
      if (team.captainPlayer && team.captainPlayer.toString() === p._id.toString()) team.captainPlayer = null;
      if (team.viceCaptainPlayer && team.viceCaptainPlayer.toString() === p._id.toString()) team.viceCaptainPlayer = null;
      await team.save();
    }
  }

  for (const h of p.teamHistory || []) {
    if (h.active) {
      h.active = false;
      h.leftAt = new Date();
    }
  }
  p.currentTeam = null;
  p.active = false;
  await p.save();
}

module.exports = {
  addPlayer,
  listAllPlayers,
  listTeamPlayers,
  getPlayer,
  updatePlayer,
  removePlayer,
};
