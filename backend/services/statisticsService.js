const { Tournament, Match, Player, PlayerMatchStatistic } = require('../models');
const { notFound } = require('../utils/errors');

function aggregateRows(rows) {
  const byPlayer = new Map();
  for (const r of rows) {
    const pid = r.player && r.player._id ? r.player._id.toString() : String(r.player);
    const playerName = r.player && r.player.fullName ? r.player.fullName : 'Player';
    const teamName = r.team && r.team.name ? r.team.name : 'Team';

    if (!byPlayer.has(pid)) {
      byPlayer.set(pid, {
        playerId: pid,
        playerName,
        teamName,
        matchSet: new Set(),
        innings: 0,
        notOuts: 0,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        fifties: 0,
        hundreds: 0,
        highestScore: 0,
        highestNotOut: false,
        oversBowledBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        fantasyPoints: 0,
      });
    }
    const a = byPlayer.get(pid);
    a.matchSet.add(r.match.toString());
    a.fantasyPoints += Number(r.fantasyPoints || 0);

    if (r.ballsFaced > 0 || r.out || r.battingPosition) {
      a.innings += 1;
      if (!r.out) a.notOuts += 1;
      a.runs += r.runsScored;
      a.ballsFaced += r.ballsFaced;
      a.fours += r.fours;
      a.sixes += r.sixes;
      if (r.runsScored >= 100) a.hundreds += 1;
      else if (r.runsScored >= 50) a.fifties += 1;
      if (r.runsScored > a.highestScore) {
        a.highestScore = r.runsScored;
        a.highestNotOut = !r.out;
      }
    }

    a.oversBowledBalls += r.oversBowledBalls;
    a.maidens += r.maidens;
    a.runsConceded += r.runsConceded;
    a.wickets += r.wicketsTaken;
  }

  const batting = [];
  const bowling = [];
  const fantasy = [];

  for (const a of byPlayer.values()) {
    const dismissals = Math.max(0, a.innings - a.notOuts);
    const avg = dismissals > 0 ? Math.round((a.runs / dismissals) * 100) / 100 : a.runs;
    const sr = a.ballsFaced > 0 ? Math.round(((a.runs * 100) / a.ballsFaced) * 100) / 100 : 0;
    const econ =
      a.oversBowledBalls > 0
        ? Math.round(((a.runsConceded * 6) / a.oversBowledBalls) * 100) / 100
        : 0;
    const bAvg = a.wickets > 0 ? Math.round((a.runsConceded / a.wickets) * 100) / 100 : 0;

    batting.push({
      playerId: a.playerId,
      playerName: a.playerName,
      teamName: a.teamName,
      matches: a.matchSet.size,
      innings: a.innings,
      runs: a.runs,
      highestScore: a.highestScore,
      highestNotOut: a.highestNotOut,
      average: avg,
      strikeRate: sr,
      fifties: a.fifties,
      hundreds: a.hundreds,
      fours: a.fours,
      sixes: a.sixes,
    });

    bowling.push({
      playerId: a.playerId,
      playerName: a.playerName,
      teamName: a.teamName,
      matches: a.matchSet.size,
      overs: `${Math.floor(a.oversBowledBalls / 6)}.${a.oversBowledBalls % 6}`,
      maidens: a.maidens,
      runsConceded: a.runsConceded,
      wickets: a.wickets,
      economy: econ,
      average: bAvg,
    });

    fantasy.push({
      playerId: a.playerId,
      playerName: a.playerName,
      teamName: a.teamName,
      runs: a.runs,
      wickets: a.wickets,
      fantasyPoints: Math.round(a.fantasyPoints * 10) / 10,
    });
  }

  return { batting, bowling, fantasy };
}

async function getTournamentLeaderboard(tournamentId) {
  const t = await Tournament.findById(tournamentId).lean();
  if (!t) throw notFound('Tournament not found');

  const completedMatches = await Match.find({
    tournament: tournamentId,
    status: { $in: ['COMPLETED', 'TIED'] },
  })
    .select('_id')
    .lean();
  const matchIds = completedMatches.map((m) => m._id);

  const rows = await PlayerMatchStatistic.find({
    tournament: tournamentId,
    match: { $in: matchIds },
  })
    .populate('player', 'fullName')
    .populate('team', 'name')
    .lean();

  const agg = aggregateRows(rows);
  return {
    tournamentId: t._id.toString(),
    tournamentName: t.name,
    topRunScorers: [...agg.batting]
      .filter((b) => b.innings > 0)
      .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate)
      .slice(0, 20),
    topWicketTakers: [...agg.bowling]
      .filter((b) => b.wickets > 0 || b.overs !== '0.0')
      .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
      .slice(0, 20),
    bestStrikeRates: [...agg.batting]
      .filter((b) => b.runs > 0)
      .sort((a, b) => b.strikeRate - a.strikeRate)
      .slice(0, 20),
    bestEconomies: [...agg.bowling]
      .filter((b) => b.overs !== '0.0')
      .sort((a, b) => a.economy - b.economy)
      .slice(0, 20),
    mostSixes: [...agg.batting]
      .filter((b) => b.sixes > 0)
      .sort((a, b) => b.sixes - a.sixes || b.runs - a.runs)
      .slice(0, 20),
    mostFours: [...agg.batting]
      .filter((b) => b.fours > 0)
      .sort((a, b) => b.fours - a.fours || b.runs - a.runs)
      .slice(0, 20),
    playerOfTournamentStandings: [...agg.fantasy]
      .sort((a, b) => b.fantasyPoints - a.fantasyPoints)
      .slice(0, 20),
  };
}

async function getPlayerCareerStats(playerId) {
  const p = await Player.findById(playerId).lean();
  if (!p) throw notFound('Player not found');

  const completedMatches = await Match.find({
    status: { $in: ['COMPLETED', 'TIED'] },
  })
    .select('_id')
    .lean();
  const matchIds = completedMatches.map((m) => m._id);

  const rows = await PlayerMatchStatistic.find({
    player: playerId,
    match: { $in: matchIds },
  })
    .populate('player', 'fullName')
    .populate('team', 'name')
    .lean();

  const agg = aggregateRows(rows);
  return {
    playerId: p._id.toString(),
    playerName: p.fullName,
    batting: agg.batting[0] || {
      playerId: p._id.toString(),
      playerName: p.fullName,
      teamName: null,
      matches: 0,
      innings: 0,
      runs: 0,
      highestScore: 0,
      highestNotOut: false,
      average: 0,
      strikeRate: 0,
      fifties: 0,
      hundreds: 0,
      fours: 0,
      sixes: 0,
    },
    bowling: agg.bowling[0] || {
      playerId: p._id.toString(),
      playerName: p.fullName,
      teamName: null,
      matches: 0,
      overs: '0.0',
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      economy: 0,
      average: 0,
    },
  };
}

module.exports = { getTournamentLeaderboard, getPlayerCareerStats };
