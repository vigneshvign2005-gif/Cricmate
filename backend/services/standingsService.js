const {
  Tournament,
  TournamentRegistration,
  Match,
  Innings,
  PointsTable,
  PlayerMatchStatistic,
  Player,
  Team,
} = require('../models');
const { notFound } = require('../utils/errors');
const { computeNetRunRate, formatOvers } = require('../utils/cricketRules');

async function recalculatePointsTable(tournamentId) {
  const t = await Tournament.findById(tournamentId).lean();
  if (!t) throw notFound('Tournament not found');

  const approved = await TournamentRegistration.find({
    tournament: tournamentId,
    registrationStatus: 'APPROVED',
  })
    .sort({ registeredAt: 1 })
    .lean();

  const table = new Map();
  for (const tt of approved) {
    const tid = tt.team.toString();
    table.set(tid, {
      tournament: t._id,
      team: tt.team,
      groupName: tt.groupName || null,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      runsFor: 0,
      ballsFaced: 0,
      runsAgainst: 0,
      ballsBowled: 0,
      netRunRate: 0,
      qualified: false,
      position: 0,
    });
  }

  const matches = await Match.find({ tournament: tournamentId }).sort({ matchNumber: 1 }).lean();
  const matchIds = matches.map((m) => m._id);
  const allInnings = await Innings.find({ match: { $in: matchIds } }).sort({ inningsNumber: 1 }).lean();
  const inningsByMatch = new Map();
  for (const inn of allInnings) {
    const mid = inn.match.toString();
    if (!inningsByMatch.has(mid)) inningsByMatch.set(mid, []);
    inningsByMatch.get(mid).push(inn);
  }

  for (const m of matches) {
    if (m.superOver) continue;
    if (!['LEAGUE', 'GROUP_STAGE'].includes(m.roundName)) continue;
    if (!['COMPLETED', 'TIED', 'NO_RESULT'].includes(m.status)) continue;
    if (!m.homeTeam || !m.awayTeam) continue;

    const h = table.get(m.homeTeam.toString());
    const a = table.get(m.awayTeam.toString());
    if (!h || !a) continue;

    h.played += 1;
    a.played += 1;

    if (m.status === 'NO_RESULT' || m.winType === 'NO_RESULT') {
      h.noResult += 1;
      a.noResult += 1;
      h.points += t.pointsNoResult;
      a.points += t.pointsNoResult;
      continue;
    }

    if (m.status === 'TIED' || (!m.winnerTeam && m.winType === 'TIE')) {
      h.tied += 1;
      a.tied += 1;
      h.points += t.pointsTie;
      a.points += t.pointsTie;
    } else if (m.winnerTeam) {
      const winId = m.winnerTeam.toString();
      const win = winId === h.team.toString() ? h : a;
      const lose = winId === h.team.toString() ? a : h;
      win.won += 1;
      win.points += t.pointsWin;
      lose.lost += 1;
      lose.points += t.pointsLoss;
    }

    const matchInnings = inningsByMatch.get(m._id.toString()) || [];
    for (const inn of matchInnings) {
      const bat = table.get(inn.battingTeam.toString());
      const bowl = table.get(inn.bowlingTeam.toString());
      if (!bat || !bowl) continue;
      const effBalls =
        inn.allOut && (t.allOutFullOversNrr ?? true) ? m.oversPerInnings * 6 : inn.legalBalls;
      bat.runsFor += inn.totalRuns;
      bat.ballsFaced += effBalls;
      bowl.runsAgainst += inn.totalRuns;
      bowl.ballsBowled += effBalls;
    }
  }

  const byGroup = new Map();
  for (const row of table.values()) {
    row.netRunRate = computeNetRunRate(row);
    const g = row.groupName || 'Standings';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(row);
  }

  const qualifyLimit = t.format === 'GROUP_STAGE_KNOCKOUT' ? t.qualifyPerGroup : 4;
  for (const groupRows of byGroup.values()) {
    groupRows.sort((x, y) => y.points - x.points || y.netRunRate - x.netRunRate || y.won - x.won);
    groupRows.forEach((row, idx) => {
      row.position = idx + 1;
      row.qualified = idx < qualifyLimit && row.played > 0;
    });
  }

  await PointsTable.deleteMany({ tournament: t._id });
  const docs = [...table.values()];
  if (docs.length > 0) {
    await PointsTable.insertMany(docs);
  }
}

async function getPointsTable(tournamentId) {
  const t = await Tournament.findById(tournamentId).lean();
  if (!t) throw notFound('Tournament not found');
  await recalculatePointsTable(tournamentId);

  const rows = await PointsTable.find({ tournament: tournamentId })
    .populate('team', 'name shortName logoUrl')
    .sort({ groupName: 1, points: -1, netRunRate: -1, won: -1 })
    .lean();

  const grouped = new Map();
  for (const r of rows) {
    const team = r.team && r.team._id ? r.team : null;
    const g = r.groupName || 'Standings';
    if (!grouped.has(g)) grouped.set(g, []);
    grouped.get(g).push({
      teamId: team ? team._id.toString() : String(r.team),
      teamName: team ? team.name : 'Team',
      teamShortName: team ? team.shortName : 'TM',
      teamLogoUrl: team ? team.logoUrl : null,
      groupName: g,
      position: r.position,
      played: r.played,
      won: r.won,
      lost: r.lost,
      tied: r.tied,
      noResult: r.noResult,
      points: r.points,
      runsFor: r.runsFor,
      oversFaced: formatOvers(r.ballsFaced),
      runsAgainst: r.runsAgainst,
      oversBowled: formatOvers(r.ballsBowled),
      netRunRate: Number(r.netRunRate),
      qualified: Boolean(r.qualified),
    });
  }

  return {
    tournamentId: t._id.toString(),
    tournamentName: t.name,
    groups: [...grouped.entries()].map(([groupName, groupRows]) => ({
      groupName,
      rows: groupRows,
    })),
  };
}

async function checkAndFinalizeTournament(tournamentId) {
  const t = await Tournament.findById(tournamentId);
  if (!t) return;

  const matches = await Match.find({ tournament: tournamentId }).sort({ matchNumber: 1 }).lean();
  const pending = matches.filter((m) =>
    ['SCHEDULED', 'LINEUP_SET', 'TOSS_DONE', 'IN_PROGRESS', 'INNINGS_BREAK'].includes(m.status)
  );
  if (pending.length > 0) return;

  const finalMatch = matches.find((m) => m.roundName === 'FINAL' && m.winnerTeam);
  let winnerId = null;
  let runnerId = null;

  if (finalMatch) {
    winnerId = finalMatch.winnerTeam;
    runnerId =
      String(finalMatch.homeTeam) === String(winnerId) ? finalMatch.awayTeam : finalMatch.homeTeam;
  } else {
    const pts = await PointsTable.find({ tournament: tournamentId })
      .sort({ points: -1, netRunRate: -1 })
      .lean();
    if (pts.length > 0) winnerId = pts[0].team;
    if (pts.length > 1) runnerId = pts[1].team;
  }

  const statRows = await PlayerMatchStatistic.find({ tournament: tournamentId }).lean();
  const batAgg = new Map();
  const bowlAgg = new Map();
  const sixAgg = new Map();
  const fantAgg = new Map();

  for (const s of statRows) {
    const pid = s.player.toString();
    batAgg.set(pid, (batAgg.get(pid) || 0) + s.runsScored);
    bowlAgg.set(pid, (bowlAgg.get(pid) || 0) + s.wicketsTaken);
    sixAgg.set(pid, (sixAgg.get(pid) || 0) + s.sixes);
    fantAgg.set(pid, (fantAgg.get(pid) || 0) + Number(s.fantasyPoints || 0));
  }

  const topKey = (map) =>
    [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const potId = topKey(fantAgg);
  const bestBatId = topKey(batAgg);
  const bestBowlId = topKey(bowlAgg);
  const mostSixId = topKey(sixAgg);

  const playerIds = [potId, bestBatId, bestBowlId, mostSixId].filter(Boolean);
  const pDocs = await Player.find({ _id: { $in: playerIds } }).lean();
  const pNameMap = new Map(pDocs.map((p) => [p._id.toString(), p.fullName]));

  const winTeamDoc = winnerId ? await Team.findById(winnerId).lean() : null;
  const runTeamDoc = runnerId ? await Team.findById(runnerId).lean() : null;

  const awards = [];
  if (winnerId && winTeamDoc) {
    awards.push({
      awardType: 'CHAMPION',
      awardName: 'Tournament Champion',
      teamId: winnerId,
      teamName: winTeamDoc.name,
      metricValue: 'Winner',
    });
  }
  if (runnerId && runTeamDoc) {
    awards.push({
      awardType: 'RUNNER_UP',
      awardName: 'Runner-Up',
      teamId: runnerId,
      teamName: runTeamDoc.name,
      metricValue: 'Runner-up',
    });
  }
  if (potId) {
    awards.push({
      awardType: 'PLAYER_OF_TOURNAMENT',
      awardName: 'Player of the Tournament',
      playerId: potId,
      playerName: pNameMap.get(potId) || 'Player',
      metricValue: `${Math.round(fantAgg.get(potId))} pts`,
    });
  }
  if (bestBatId) {
    awards.push({
      awardType: 'BEST_BATSMAN',
      awardName: 'Most Runs',
      playerId: bestBatId,
      playerName: pNameMap.get(bestBatId) || 'Player',
      metricValue: `${batAgg.get(bestBatId)} runs`,
    });
  }
  if (bestBowlId) {
    awards.push({
      awardType: 'BEST_BOWLER',
      awardName: 'Most Wickets',
      playerId: bestBowlId,
      playerName: pNameMap.get(bestBowlId) || 'Player',
      metricValue: `${bowlAgg.get(bestBowlId)} wkts`,
    });
  }
  if (mostSixId && sixAgg.get(mostSixId) > 0) {
    awards.push({
      awardType: 'MOST_SIXES',
      awardName: 'Most Sixes',
      playerId: mostSixId,
      playerName: pNameMap.get(mostSixId) || 'Player',
      metricValue: `${sixAgg.get(mostSixId)} sixes`,
    });
  }

  t.status = 'COMPLETED';
  t.winnerTeam = winnerId || null;
  t.runnerUpTeam = runnerId || null;
  t.playerOfTournament = potId || null;
  t.awards = awards;
  await t.save();
}

module.exports = {
  recalculatePointsTable,
  getPointsTable,
  checkAndFinalizeTournament,
};
