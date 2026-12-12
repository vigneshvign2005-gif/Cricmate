const { Team, Player, Match, AuditLog } = require('../models');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');

function mapTeamRow(t, playerCount = null, captainDoc = null) {
  const managerObj = t.manager && t.manager._id ? t.manager : null;
  const capObj = captainDoc || (t.captainPlayer && t.captainPlayer._id ? t.captainPlayer : null);
  const count = playerCount !== null ? playerCount : Array.isArray(t.players) ? t.players.length : 0;
  return {
    id: t._id.toString(),
    name: t.name,
    shortName: t.shortName,
    logoUrl: t.logoUrl || null,
    city: t.city,
    homeGround: t.homeGround || null,
    coachName: t.coachName || null,
    description: t.description || null,
    contactInfo: t.contactInfo || null,
    captainName: capObj ? capObj.fullName : t.captainName || null,
    captainPlayerId: capObj ? capObj._id.toString() : t.captainPlayer ? t.captainPlayer.toString() : null,
    viceCaptainPlayerId: t.viceCaptainPlayer ? t.viceCaptainPlayer.toString() : null,
    managerUserId: managerObj ? managerObj._id.toString() : t.manager ? t.manager.toString() : null,
    managerName: managerObj ? managerObj.fullName : null,
    playerCount: Number(count),
    active: Boolean(t.active),
    createdAt: t.createdAt,
  };
}

function mapPlayerRow(p, teamName = null, captainId = null, vcId = null) {
  const pid = p._id.toString();
  return {
    id: pid,
    fullName: p.fullName,
    profileImageUrl: p.profileImageUrl || null,
    jerseyNumber: p.jerseyNumber,
    dateOfBirth: p.dateOfBirth || null,
    age: p.age || null,
    country: p.country || null,
    playerRole: p.playerRole,
    battingStyle: p.battingStyle || 'RIGHT_HANDED',
    bowlingStyle: p.bowlingStyle || 'NONE',
    wicketkeeper: Boolean(p.wicketkeeper) || p.playerRole === 'WICKETKEEPER',
    currentTeamId: p.currentTeam ? p.currentTeam.toString() : null,
    currentTeamName: teamName,
    captain: captainId !== null && String(captainId) === pid,
    viceCaptain: vcId !== null && String(vcId) === pid,
    active: Boolean(p.active),
    createdAt: p.createdAt,
  };
}

function verifyTeamOwner(user, team) {
  const mgrId = team.manager && team.manager._id ? team.manager._id.toString() : String(team.manager);
  if (!user.roles.includes('ROLE_ADMIN') && mgrId !== String(user.id)) {
    throw forbidden('Only the team manager or admin can modify this team');
  }
}

async function createTeam(userId, { name, shortName, logoUrl, city, homeGround, coachName, description, contactInfo, captainName }) {
  const cleanName = name.trim();
  const derivedShort =
    shortName && shortName.trim()
      ? shortName.trim().toUpperCase()
      : cleanName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
          .toUpperCase() || 'TM';

  const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dup = await Team.findOne({ name: { $regex: new RegExp(`^${escaped}$`, 'i') }, active: true }).lean();
  if (dup) throw conflict(`Team "${cleanName}" already exists`);

  const team = await Team.create({
    name: cleanName,
    shortName: derivedShort,
    logoUrl: logoUrl || null,
    city: (city && city.trim()) || (homeGround && homeGround.trim()) || 'TBD',
    homeGround: homeGround || null,
    coachName: coachName || null,
    description: description || null,
    contactInfo: contactInfo || null,
    captainName: captainName || null,
    manager: userId,
    players: [],
    active: true,
  });

  await AuditLog.create({
    actorUser: userId,
    action: 'TEAM_CREATED',
    entityType: 'TEAM',
    entityId: team._id.toString(),
    details: `Name=${cleanName}`,
  });

  return getTeamDetail(team._id.toString());
}

async function listTeams({ search, mine, userId }) {
  const filter = { active: true };
  if (mine && userId) filter.manager = userId;
  if (search && search.trim()) {
    const q = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: q }, { shortName: q }, { city: q }, { captainName: q }];
  }

  const teams = await Team.find(filter)
    .populate('manager', 'fullName')
    .populate('captainPlayer', 'fullName')
    .sort({ createdAt: -1 })
    .lean();
  const teamIds = teams.map((t) => t._id);
  const counts = await Player.aggregate([
    { $match: { currentTeam: { $in: teamIds }, active: true } },
    { $group: { _id: '$currentTeam', cnt: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.cnt]));

  return teams.map((t) => mapTeamRow(t, countMap.get(t._id.toString()) || 0));
}

async function getTeamDetail(teamId) {
  const t = await Team.findOne({ _id: teamId, active: true })
    .populate('manager', 'fullName')
    .populate('captainPlayer', 'fullName')
    .lean();
  if (!t) throw notFound('Team not found');

  const players = await Player.find({ currentTeam: t._id, active: true }).sort({ fullName: 1 }).lean();
  const teamMatches = await Match.find({
    $or: [{ homeTeam: t._id }, { awayTeam: t._id }],
    status: { $in: ['COMPLETED', 'TIED', 'NO_RESULT'] },
  })
    .select('winnerTeam status')
    .lean();
  const matchesPlayed = teamMatches.length;
  const matchesWon = teamMatches.filter((m) => m.winnerTeam && m.winnerTeam.toString() === t._id.toString()).length;
  const matchesLost = teamMatches.filter(
    (m) => m.status === 'COMPLETED' && m.winnerTeam && m.winnerTeam.toString() !== t._id.toString()
  ).length;

  return {
    ...mapTeamRow(t, players.length),
    matchesPlayed,
    matchesWon,
    matchesLost,
    players: players.map((p) =>
      mapPlayerRow(
        p,
        t.name,
        t.captainPlayer ? t.captainPlayer._id.toString() : null,
        t.viceCaptainPlayer ? t.viceCaptainPlayer.toString() : null
      )
    ),
  };
}

async function updateTeam(user, teamId, body) {
  const t = await Team.findOne({ _id: teamId, active: true });
  if (!t) throw notFound('Team not found');
  verifyTeamOwner(user, t);

  if (body.name && body.name.trim()) t.name = body.name.trim();
  if (body.shortName && body.shortName.trim()) t.shortName = body.shortName.trim().toUpperCase();
  if (body.city && body.city.trim()) t.city = body.city.trim();
  if (body.homeGround !== undefined) t.homeGround = body.homeGround || null;
  if (body.coachName !== undefined) t.coachName = body.coachName || null;
  if (body.description !== undefined) t.description = body.description || null;
  if (body.contactInfo !== undefined) t.contactInfo = body.contactInfo || null;
  if (body.captainName !== undefined) t.captainName = body.captainName || null;
  if (body.logoUrl !== undefined) t.logoUrl = body.logoUrl || null;

  if (body.captainPlayerId !== undefined) {
    if (body.captainPlayerId) {
      const cap = await Player.findOne({ _id: body.captainPlayerId, currentTeam: t._id, active: true }).lean();
      if (!cap) throw badRequest('Captain must be an active player of this team');
      t.captainPlayer = cap._id;
      t.captainName = cap.fullName;
    } else {
      t.captainPlayer = null;
    }
  }

  if (body.viceCaptainPlayerId !== undefined) {
    if (body.viceCaptainPlayerId) {
      const vc = await Player.findOne({ _id: body.viceCaptainPlayerId, currentTeam: t._id, active: true }).lean();
      if (!vc) throw badRequest('Vice-captain must be an active player of this team');
      t.viceCaptainPlayer = vc._id;
    } else {
      t.viceCaptainPlayer = null;
    }
  }

  await t.save();
  return getTeamDetail(t._id.toString());
}

async function deleteTeam(user, teamId) {
  const t = await Team.findOne({ _id: teamId, active: true });
  if (!t) throw notFound('Team not found');
  verifyTeamOwner(user, t);

  t.active = false;
  await t.save();

  await AuditLog.create({
    actorUser: user.id,
    action: 'TEAM_DEACTIVATED',
    entityType: 'TEAM',
    entityId: t._id.toString(),
    details: 'Soft-deleted preserving match history',
  });
}

module.exports = {
  mapTeamRow,
  mapPlayerRow,
  verifyTeamOwner,
  createTeam,
  listTeams,
  getTeamDetail,
  updateTeam,
  deleteTeam,
};
