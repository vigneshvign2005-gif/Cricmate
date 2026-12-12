const { Tournament, TournamentRegistration, Match, PointsTable } = require('../models');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { generateKnockoutSpecs, generateRoundRobinPairings } = require('../utils/fixtureGenerator');
const tournamentService = require('./tournamentService');
const standingsService = require('./standingsService');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function mapMatchSummary(m) {
  const t = m.tournament && m.tournament._id ? m.tournament : null;
  const h = m.homeTeam && m.homeTeam._id ? m.homeTeam : null;
  const a = m.awayTeam && m.awayTeam._id ? m.awayTeam : null;
  const w = m.winnerTeam && m.winnerTeam._id ? m.winnerTeam : null;
  const sc = m.scorer && m.scorer._id ? m.scorer : null;
  const potm = m.playerOfMatch && m.playerOfMatch._id ? m.playerOfMatch : null;

  return {
    id: m._id.toString(),
    tournamentId: t ? t._id.toString() : m.tournament ? m.tournament.toString() : null,
    tournamentName: t ? t.name : null,
    matchNumber: m.matchNumber,
    roundName: m.roundName,
    roundOrder: m.roundOrder,
    groupName: m.groupName || null,
    homeTeam: h ? { id: h._id.toString(), name: h.name, shortName: h.shortName, logoUrl: h.logoUrl || null } : null,
    awayTeam: a ? { id: a._id.toString(), name: a.name, shortName: a.shortName, logoUrl: a.logoUrl || null } : null,
    homeSourceMatchId: m.homeSourceMatch ? m.homeSourceMatch.toString() : null,
    awaySourceMatchId: m.awaySourceMatch ? m.awaySourceMatch.toString() : null,
    matchDate: m.matchDate,
    matchTime: m.matchTime,
    venue: m.venue,
    status: m.status,
    scorerUserId: sc ? sc._id.toString() : m.scorer ? m.scorer.toString() : null,
    scorerName: sc ? sc.fullName : null,
    tossWinnerTeamId: m.tossWinnerTeam ? m.tossWinnerTeam.toString() : null,
    tossDecision: m.tossDecision || null,
    winnerTeamId: w ? w._id.toString() : m.winnerTeam ? m.winnerTeam.toString() : null,
    winnerTeamName: w ? w.name : null,
    resultSummary: m.resultSummary || null,
    winMargin: m.winMargin ?? null,
    winType: m.winType || null,
    playerOfMatchId: potm ? potm._id.toString() : m.playerOfMatch ? m.playerOfMatch.toString() : null,
    playerOfMatchName: potm ? potm.fullName : null,
    oversPerInnings: m.oversPerInnings,
    wicketsPerInnings: m.wicketsPerInnings,
    targetRuns: m.targetRuns ?? null,
    superOver: Boolean(m.superOver),
    parentMatchId: m.parentMatch ? m.parentMatch.toString() : null,
  };
}

async function generateFixtures(user, tournamentId, body = {}) {
  const t = await Tournament.findById(tournamentId);
  if (!t) throw notFound('Tournament not found');
  tournamentService.verifyOrganizer(user, t);

  const existing = await Match.countDocuments({ tournament: tournamentId });
  if (existing > 0) {
    throw conflict('Fixtures have already been generated for this tournament');
  }

  const approved = await TournamentRegistration.find({
    tournament: tournamentId,
    registrationStatus: 'APPROVED',
  }).sort({ registeredAt: 1 });

  if (approved.length < 2) {
    throw badRequest('At least 2 APPROVED teams are required to generate fixtures');
  }

  const baseDate = body.startDate || t.startDate;
  const teamIds = approved.map((a) => a.team.toString());
  let matchNum = 1;
  let day = 0;

  if (t.format === 'SINGLE_ROUND_ROBIN' || t.format === 'DOUBLE_ROUND_ROBIN') {
    const pairs = generateRoundRobinPairings(teamIds, t.format === 'DOUBLE_ROUND_ROBIN');
    const docs = pairs.map(([h, a]) => {
      const mDate = addDays(baseDate, Math.floor(day / 2));
      const mTime = day % 2 === 0 ? '14:00:00' : '18:00:00';
      day++;
      return {
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: 'LEAGUE',
        roundOrder: 1,
        homeTeam: h,
        awayTeam: a,
        matchDate: mDate,
        matchTime: mTime,
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      };
    });
    await Match.insertMany(docs);
    await standingsService.recalculatePointsTable(tournamentId);
  } else if (t.format === 'SINGLE_ELIMINATION' || t.format === 'DOUBLE_ELIMINATION') {
    const specs = generateKnockoutSpecs(teamIds);
    const insertedDocs = [];
    for (const s of specs) {
      const mDate = addDays(baseDate, s.roundOrder * 2 + (s.bracketSlot - 1));
      const homeSrcId = s.homeSourceIdx !== null ? insertedDocs[s.homeSourceIdx]._id : null;
      const awaySrcId = s.awaySourceIdx !== null ? insertedDocs[s.awaySourceIdx]._id : null;
      const doc = await Match.create({
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: s.roundName,
        roundOrder: s.roundOrder,
        bracketSlot: s.bracketSlot,
        homeTeam: s.homeTeamId,
        awayTeam: s.awayTeamId,
        homeSourceMatch: homeSrcId,
        awaySourceMatch: awaySrcId,
        matchDate: mDate,
        matchTime: '15:00:00',
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      });
      insertedDocs.push(doc);
    }
  } else {
    const numGroups = Math.max(2, t.numGroups || 2);
    const groups = new Map();
    for (let i = 0; i < approved.length; i++) {
      const gName = approved[i].groupName || `Group ${String.fromCharCode(65 + (i % numGroups))}`;
      if (!approved[i].groupName) {
        approved[i].groupName = gName;
        await approved[i].save();
      }
      if (!groups.has(gName)) groups.set(gName, []);
      groups.get(gName).push(approved[i].team.toString());
    }

    for (const [gName, gTeams] of groups.entries()) {
      if (gTeams.length < 2) continue;
      const pairs = generateRoundRobinPairings(gTeams, false);
      for (const [h, a] of pairs) {
        await Match.create({
          tournament: t._id,
          matchNumber: matchNum++,
          roundName: 'GROUP_STAGE',
          roundOrder: 1,
          groupName: gName,
          homeTeam: h,
          awayTeam: a,
          matchDate: addDays(baseDate, Math.floor(day / 2)),
          matchTime: day % 2 === 0 ? '14:00:00' : '18:00:00',
          venue: t.venue,
          status: 'SCHEDULED',
          oversPerInnings: t.oversPerInnings,
          wicketsPerInnings: t.wicketsPerInnings,
        });
        day++;
      }
    }

    const totalQualify = groups.size * (t.qualifyPerGroup || 2);
    const koStart = addDays(baseDate, Math.max(3, Math.ceil(day / 2) + 1));
    if (totalQualify >= 4) {
      const sf1 = await Match.create({
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: 'SEMI_FINAL',
        roundOrder: 2,
        bracketSlot: 1,
        matchDate: koStart,
        matchTime: '15:00:00',
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      });
      const sf2 = await Match.create({
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: 'SEMI_FINAL',
        roundOrder: 2,
        bracketSlot: 2,
        matchDate: addDays(koStart, 1),
        matchTime: '15:00:00',
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      });
      await Match.create({
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: 'FINAL',
        roundOrder: 3,
        bracketSlot: 1,
        homeSourceMatch: sf1._id,
        awaySourceMatch: sf2._id,
        matchDate: addDays(koStart, 3),
        matchTime: '19:00:00',
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      });
    } else {
      await Match.create({
        tournament: t._id,
        matchNumber: matchNum++,
        roundName: 'FINAL',
        roundOrder: 2,
        bracketSlot: 1,
        matchDate: koStart,
        matchTime: '19:00:00',
        venue: t.venue,
        status: 'SCHEDULED',
        oversPerInnings: t.oversPerInnings,
        wicketsPerInnings: t.wicketsPerInnings,
      });
    }
    await standingsService.recalculatePointsTable(tournamentId);
  }

  t.status = 'ONGOING';
  await t.save();

  return listTournamentFixtures(tournamentId);
}

async function listTournamentFixtures(tournamentId) {
  const rows = await Match.find({ tournament: tournamentId })
    .populate('tournament', 'name')
    .populate('homeTeam', 'name shortName logoUrl')
    .populate('awayTeam', 'name shortName logoUrl')
    .populate('winnerTeam', 'name')
    .populate('scorer', 'fullName')
    .populate('playerOfMatch', 'fullName')
    .sort({ matchNumber: 1 })
    .lean();
  return rows.map(mapMatchSummary);
}

async function advanceKnockoutParticipants(completedMatch) {
  if (completedMatch.roundName === 'GROUP_STAGE') {
    const remainingGroup = await Match.countDocuments({
      tournament: completedMatch.tournament,
      roundName: 'GROUP_STAGE',
      status: { $nin: ['COMPLETED', 'TIED', 'NO_RESULT', 'CANCELLED'] },
    });
    if (remainingGroup > 0) return;

    const ptRows = await PointsTable.find({ tournament: completedMatch.tournament })
      .sort({ groupName: 1, points: -1, netRunRate: -1 })
      .lean();
    const byGroup = new Map();
    for (const r of ptRows) {
      const g = r.groupName || 'Standings';
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(r.team);
    }
    const groupTop = [...byGroup.values()];
    const qualifiers = ptRows.filter((r) => r.qualified).map((r) => r.team);

    const sfs = await Match.find({
      tournament: completedMatch.tournament,
      roundName: 'SEMI_FINAL',
    }).sort({ matchNumber: 1 });

    if (sfs.length === 2 && groupTop.length >= 2 && groupTop[0].length >= 2 && groupTop[1].length >= 2) {
      sfs[0].homeTeam = groupTop[0][0];
      sfs[0].awayTeam = groupTop[1][1];
      await sfs[0].save();
      sfs[1].homeTeam = groupTop[1][0];
      sfs[1].awayTeam = groupTop[0][1];
      await sfs[1].save();
    } else if (sfs.length === 0 && qualifiers.length >= 2) {
      const finalM = await Match.findOne({
        tournament: completedMatch.tournament,
        roundName: 'FINAL',
      });
      if (finalM && !finalM.homeTeam) {
        finalM.homeTeam = qualifiers[0];
        finalM.awayTeam = qualifiers[1];
        await finalM.save();
      }
    }
    return;
  }

  if (!completedMatch.winnerTeam) return;
  await Match.updateMany(
    { homeSourceMatch: completedMatch._id, homeTeam: null },
    { $set: { homeTeam: completedMatch.winnerTeam } }
  );
  await Match.updateMany(
    { awaySourceMatch: completedMatch._id, awayTeam: null },
    { $set: { awayTeam: completedMatch.winnerTeam } }
  );
}

async function rescheduleMatch(user, matchId, { matchDate, matchTime, venue }) {
  const m = await Match.findById(matchId);
  if (!m) throw notFound('Match not found');
  const t = await Tournament.findById(m.tournament).lean();
  tournamentService.verifyOrganizer(user, t);
  if (['COMPLETED', 'IN_PROGRESS'].includes(m.status)) {
    throw badRequest('Cannot reschedule an in-progress or completed match');
  }
  if (matchDate) m.matchDate = matchDate;
  if (matchTime) m.matchTime = matchTime;
  if (venue && venue.trim()) m.venue = venue.trim();
  await m.save();

  const all = await listTournamentFixtures(m.tournament.toString());
  return all.find((x) => x.id === matchId.toString());
}

async function createManualFixture(user, tournamentId, body) {
  const t = await Tournament.findById(tournamentId);
  if (!t) throw notFound('Tournament not found');
  tournamentService.verifyOrganizer(user, t);

  const { homeTeamId, awayTeamId, matchDate, matchTime, venue, roundName } = body;
  if (!homeTeamId || !awayTeamId) throw badRequest('Both teams are required');
  if (String(homeTeamId) === String(awayTeamId)) throw badRequest('A team cannot play against itself');

  const approved = await TournamentRegistration.find({
    tournament: tournamentId,
    registrationStatus: 'APPROVED',
    team: { $in: [homeTeamId, awayTeamId] },
  }).lean();
  if (approved.length < 2) {
    throw badRequest('Both teams must have APPROVED tournament registrations');
  }

  const last = await Match.findOne({ tournament: tournamentId }).sort({ matchNumber: -1 }).lean();
  const nextNum = last ? last.matchNumber + 1 : 1;

  const created = await Match.create({
    tournament: t._id,
    matchNumber: nextNum,
    roundName: roundName || 'LEAGUE',
    roundOrder: 1,
    homeTeam: homeTeamId,
    awayTeam: awayTeamId,
    matchDate: matchDate || t.startDate,
    matchTime: matchTime || '15:00:00',
    venue: (venue && venue.trim()) || t.venue,
    status: 'SCHEDULED',
    oversPerInnings: t.oversPerInnings,
    wicketsPerInnings: t.wicketsPerInnings,
  });

  if (['DRAFT', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED'].includes(t.status)) {
    t.status = 'ONGOING';
    await t.save();
  }

  await standingsService.recalculatePointsTable(tournamentId);
  const all = await listTournamentFixtures(tournamentId);
  return all.find((x) => x.id === created._id.toString());
}

async function deleteMatch(user, matchId) {
  const m = await Match.findById(matchId);
  if (!m) throw notFound('Match not found');
  const t = await Tournament.findById(m.tournament).lean();
  tournamentService.verifyOrganizer(user, t);
  if (!['SCHEDULED', 'LINEUP_SET', 'TOSS_DONE'].includes(m.status)) {
    throw badRequest('Cannot delete a match that is already in progress or completed');
  }
  await Match.deleteOne({ _id: m._id });
}

module.exports = {
  generateFixtures,
  listTournamentFixtures,
  mapMatchSummary,
  advanceKnockoutParticipants,
  rescheduleMatch,
  createManualFixture,
  deleteMatch,
};
