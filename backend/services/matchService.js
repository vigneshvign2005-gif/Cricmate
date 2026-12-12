const { Match, Tournament, TournamentRegistration, TournamentSquad } = require('../models');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { mapMatchSummary } = require('./fixtureService');

async function getMatch(matchId) {
  const m = await Match.findById(matchId)
    .populate('tournament', 'name playingXiSize')
    .populate('homeTeam', 'name shortName logoUrl')
    .populate('awayTeam', 'name shortName logoUrl')
    .populate('winnerTeam', 'name')
    .populate('scorer', 'fullName')
    .populate('playerOfMatch', 'fullName')
    .lean();
  if (!m) throw notFound('Match not found');

  const mapMp = (mp) => ({
    id: mp._id.toString(),
    matchId: m._id.toString(),
    teamId: mp.team.toString(),
    playerId: mp.player.toString(),
    playerName: mp.playerNameSnapshot,
    playerRole: mp.playerRoleSnapshot,
    battingStyle: mp.battingStyleSnapshot,
    bowlingStyle: mp.bowlingStyleSnapshot,
    playingXi: Boolean(mp.playingXi),
    substitute: Boolean(mp.substitute),
    captain: Boolean(mp.captain),
    wicketkeeper: Boolean(mp.wicketkeeper),
    battingOrder: mp.battingOrder,
  });

  const homeId = m.homeTeam ? m.homeTeam._id.toString() : null;
  const awayId = m.awayTeam ? m.awayTeam._id.toString() : null;
  const lineup = (m.lineup || []).slice().sort((a, b) => a.battingOrder - b.battingOrder);

  return {
    ...mapMatchSummary(m),
    playingXiSize: m.tournament ? m.tournament.playingXiSize : 11,
    homeLineup: lineup.filter((p) => p.team.toString() === homeId).map(mapMp),
    awayLineup: lineup.filter((p) => p.team.toString() === awayId).map(mapMp),
  };
}

async function getEligiblePlayers(matchId) {
  const m = await getMatch(matchId);
  if (!m.homeTeam || !m.awayTeam) {
    throw badRequest('Match participants have not been determined yet');
  }

  const loadSquad = async (teamId) => {
    const sq = await TournamentSquad.findOne({ tournament: m.tournamentId, team: teamId }).lean();
    return (sq ? sq.players : [])
      .filter((p) => p.eligible)
      .sort((a, b) => a.playerNameSnapshot.localeCompare(b.playerNameSnapshot))
      .map((s) => ({
        squadId: s._id.toString(),
        playerId: s.player.toString(),
        playerName: s.playerNameSnapshot,
        playerRole: s.playerRoleSnapshot,
        battingStyle: s.battingStyleSnapshot,
        bowlingStyle: s.bowlingStyleSnapshot,
        jerseyNumber: s.jerseyNumberSnapshot,
        wicketkeeper: Boolean(s.wicketkeeperSnapshot),
        eligible: Boolean(s.eligible),
      }));
  };

  return {
    matchId: m.id,
    tournamentId: m.tournamentId,
    playingXiSize: m.playingXiSize,
    homeTeam: m.homeTeam,
    homeSquad: await loadSquad(m.homeTeam.id),
    awayTeam: m.awayTeam,
    awaySquad: await loadSquad(m.awayTeam.id),
  };
}

async function savePlayingXi(user, matchId, { teams }) {
  const mDoc = await Match.findById(matchId);
  if (!mDoc) throw notFound('Match not found');
  if (!mDoc.homeTeam || !mDoc.awayTeam) throw badRequest('Both teams must be assigned first');
  if (['IN_PROGRESS', 'INNINGS_BREAK', 'COMPLETED', 'TIED'].includes(mDoc.status)) {
    throw badRequest('Cannot modify Playing XI after match has started');
  }

  const canAct =
    user.roles.includes('ROLE_ADMIN') ||
    user.roles.includes('ROLE_ORGANIZER') ||
    user.roles.includes('ROLE_SCORER') ||
    user.roles.includes('ROLE_TEAM_MANAGER');
  if (!canAct) throw forbidden('Not authorized to select Playing XI');

  const t = await Tournament.findById(mDoc.tournament).lean();
  const playingXiSize = t ? t.playingXiSize : 11;
  const homeId = mDoc.homeTeam.toString();
  const awayId = mDoc.awayTeam.toString();

  const crossTeam = new Set();
  const lineupByTeam = new Map();

  for (const sub of teams) {
    const teamId = String(sub.teamId);
    if (teamId !== homeId && teamId !== awayId) {
      throw badRequest(`Team ${teamId} is not part of this match`);
    }

    const reg = await TournamentRegistration.findOne({
      tournament: mDoc.tournament,
      team: teamId,
    }).lean();
    if (!reg || reg.registrationStatus !== 'APPROVED') {
      throw badRequest('Only APPROVED tournament teams can submit Playing XI');
    }

    const sq = await TournamentSquad.findOne({ tournament: mDoc.tournament, team: teamId }).lean();
    const sqMap = new Map(
      (sq ? sq.players : []).filter((p) => p.eligible).map((s) => [s.player.toString(), s])
    );
    const xiIds = [...new Set((sub.playingXiPlayerIds || []).map(String))];

    if (xiIds.length > playingXiSize) {
      throw badRequest(`Playing XI cannot exceed ${playingXiSize} players`);
    }
    const minXi = Math.min(2, playingXiSize);
    if (xiIds.length < minXi) {
      throw badRequest(`Playing XI must include at least ${minXi} players`);
    }

    for (const pid of xiIds) {
      if (!sqMap.has(pid)) {
        throw badRequest(`Player ${pid} is not in the approved tournament squad for team ${teamId}`);
      }
      if (crossTeam.has(pid)) {
        throw conflict(`Player ${pid} cannot represent both teams in the same match`);
      }
      crossTeam.add(pid);
    }

    let order = 1;
    const entries = xiIds.map((pid) => {
      const sp = sqMap.get(pid);
      return {
        team: teamId,
        player: pid,
        playerNameSnapshot: sp.playerNameSnapshot,
        playerRoleSnapshot: sp.playerRoleSnapshot,
        battingStyleSnapshot: sp.battingStyleSnapshot,
        bowlingStyleSnapshot: sp.bowlingStyleSnapshot || null,
        playingXi: true,
        substitute: false,
        captain: String(sub.captainPlayerId) === pid,
        wicketkeeper: String(sub.wicketkeeperPlayerId) === pid || Boolean(sp.wicketkeeperSnapshot),
        battingOrder: order++,
      };
    });
    lineupByTeam.set(teamId, entries);
  }

  const retained = (mDoc.lineup || []).filter((mp) => !lineupByTeam.has(mp.team.toString()));
  for (const entries of lineupByTeam.values()) {
    retained.push(...entries);
  }
  mDoc.lineup = retained;

  const hCount = retained.filter((mp) => mp.team.toString() === homeId && mp.playingXi).length;
  const aCount = retained.filter((mp) => mp.team.toString() === awayId && mp.playingXi).length;
  if (hCount > 0 && aCount > 0 && mDoc.status === 'SCHEDULED') {
    mDoc.status = 'LINEUP_SET';
  }
  await mDoc.save();

  return getMatch(matchId);
}

async function recordToss(user, matchId, { tossWinnerTeamId, tossDecision }) {
  const m = await Match.findById(matchId);
  if (!m) throw notFound('Match not found');
  if (!m.homeTeam || !m.awayTeam) throw badRequest('Match teams are not assigned');
  const winId = String(tossWinnerTeamId);
  if (winId !== m.homeTeam.toString() && winId !== m.awayTeam.toString()) {
    throw badRequest('Toss winner must be one of the participating teams');
  }
  m.tossWinnerTeam = winId;
  m.tossDecision = tossDecision;
  if (['SCHEDULED', 'LINEUP_SET'].includes(m.status)) {
    m.status = 'TOSS_DONE';
  }
  await m.save();
  return getMatch(matchId);
}

module.exports = {
  getMatch,
  getEligiblePlayers,
  savePlayingXi,
  recordToss,
};
