const { Match, Innings, Delivery, PlayerMatchStatistic } = require('../models');
const { notFound } = require('../utils/errors');

function formatBallLabel(d) {
  if (d.isWicket) return d.totalRuns > 0 ? `W+${d.totalRuns}` : 'W';
  if (d.extraType === 'WIDE') return d.extraRuns > 1 ? `Wd+${d.extraRuns - 1}` : 'Wd';
  if (d.extraType === 'NO_BALL') return d.totalRuns - 1 > 0 ? `Nb+${d.totalRuns - 1}` : 'Nb';
  if (d.extraType === 'BYE') return `B${d.extraRuns}`;
  if (d.extraType === 'LEG_BYE') return `LB${d.extraRuns}`;
  if (d.extraType === 'PENALTY') return `P${d.extraRuns}`;
  return d.batRuns === 0 ? '•' : String(d.batRuns);
}

async function getScorecard(matchId) {
  const m = await Match.findById(matchId)
    .populate('tournament', 'name')
    .populate('homeTeam', 'name shortName logoUrl')
    .populate('awayTeam', 'name shortName logoUrl')
    .populate('winnerTeam', 'name')
    .populate('playerOfMatch', 'fullName')
    .lean();
  if (!m) throw notFound('Match not found');

  const mPlayers = (m.lineup || []).slice().sort((a, b) => a.battingOrder - b.battingOrder);
  const nameMap = new Map(mPlayers.map((p) => [p.player.toString(), p.playerNameSnapshot]));

  const inningsRows = await Innings.find({ match: m._id }).sort({ inningsNumber: 1 }).lean();
  const inningsCards = [];

  for (const inn of inningsRows) {
    const batTeamId = inn.battingTeam.toString();
    const bowlTeamId = inn.bowlingTeam.toString();
    const homeTeam = m.homeTeam && m.homeTeam._id ? m.homeTeam : null;
    const awayTeam = m.awayTeam && m.awayTeam._id ? m.awayTeam : null;

    const batTeam =
      homeTeam && homeTeam._id.toString() === batTeamId
        ? { id: homeTeam._id.toString(), name: homeTeam.name, short: homeTeam.shortName, logo: homeTeam.logoUrl }
        : awayTeam
        ? { id: awayTeam._id.toString(), name: awayTeam.name, short: awayTeam.shortName, logo: awayTeam.logoUrl }
        : { id: batTeamId, name: 'Batting', short: 'BAT', logo: null };

    const bowlTeam =
      homeTeam && homeTeam._id.toString() === bowlTeamId
        ? { id: homeTeam._id.toString(), name: homeTeam.name }
        : awayTeam
        ? { id: awayTeam._id.toString(), name: awayTeam.name }
        : { id: bowlTeamId, name: 'Bowling' };

    const pms = await PlayerMatchStatistic.find({
      match: m._id,
      inningsNumber: inn.inningsNumber,
    }).lean();
    const pmsMap = new Map(pms.map((s) => [s.player.toString(), s]));

    const curS = inn.currentStriker ? inn.currentStriker.toString() : null;
    const curNS = inn.currentNonStriker ? inn.currentNonStriker.toString() : null;
    const curB = inn.currentBowler ? inn.currentBowler.toString() : null;

    const battingTable = mPlayers
      .filter((mp) => mp.team.toString() === batTeamId && Boolean(mp.playingXi))
      .map((mp) => {
        const pid = mp.player.toString();
        const s = pmsMap.get(pid);
        const runs = s ? s.runsScored : 0;
        const balls = s ? s.ballsFaced : 0;
        const isStriker = pid === curS;
        const isNonStriker = pid === curNS;
        const dismissal =
          s && s.dismissalSummary
            ? s.dismissalSummary
            : balls > 0 || isStriker || isNonStriker
            ? 'not out'
            : 'yet to bat';
        const sr = balls > 0 ? Math.round(((runs * 100) / balls) * 100) / 100 : 0;
        return {
          playerId: pid,
          playerName: mp.playerNameSnapshot,
          runs,
          balls,
          fours: s ? s.fours : 0,
          sixes: s ? s.sixes : 0,
          strikeRate: sr,
          out: Boolean(s && s.out),
          dismissalSummary: dismissal,
          striker: isStriker,
          nonStriker: isNonStriker,
          battingPosition: (s && s.battingPosition) || mp.battingOrder || 999,
        };
      })
      .sort((a, b) => a.battingPosition - b.battingPosition);

    const bowlingTable = pms
      .filter(
        (s) =>
          s.team.toString() === bowlTeamId &&
          (s.oversBowledBalls > 0 ||
            s.widesBowled > 0 ||
            s.noBallsBowled > 0 ||
            s.player.toString() === curB)
      )
      .map((s) => {
        const pid = s.player.toString();
        const balls = s.oversBowledBalls;
        const econ = balls > 0 ? Math.round(((s.runsConceded * 6) / balls) * 100) / 100 : 0;
        return {
          playerId: pid,
          playerName: nameMap.get(pid) || 'Bowler',
          overs: `${Math.floor(balls / 6)}.${balls % 6}`,
          maidens: s.maidens,
          runsConceded: s.runsConceded,
          wickets: s.wicketsTaken,
          economy: econ,
          wides: s.widesBowled,
          noBalls: s.noBallsBowled,
          currentBowler: pid === curB,
        };
      });

    const deliveries = await Delivery.find({ innings: inn._id, isDeleted: false })
      .sort({ sequenceNumber: 1 })
      .lean();

    const recent = deliveries.slice(-18).map((d) => ({
      id: d._id.toString(),
      sequenceNumber: d.sequenceNumber,
      overNumber: d.overNumber,
      ballInOver: d.ballInOver,
      label: formatBallLabel(d),
      totalRuns: d.totalRuns,
      wicket: Boolean(d.isWicket),
      commentary: d.commentary,
    }));

    const crr =
      inn.legalBalls > 0 ? Math.round(((inn.totalRuns * 6) / inn.legalBalls) * 100) / 100 : 0;
    let rrr = null;
    if (inn.targetRuns && !inn.completed) {
      const remBalls = m.oversPerInnings * 6 - inn.legalBalls;
      if (remBalls > 0) {
        rrr = Math.round(((Math.max(0, inn.targetRuns - inn.totalRuns) * 6) / remBalls) * 100) / 100;
      }
    }

    inningsCards.push({
      inningsId: inn._id.toString(),
      inningsNumber: inn.inningsNumber,
      battingTeamId: batTeamId,
      battingTeamName: batTeam.name,
      battingTeamShortName: batTeam.short,
      battingTeamLogoUrl: batTeam.logo,
      bowlingTeamId: bowlTeamId,
      bowlingTeamName: bowlTeam.name,
      totalRuns: inn.totalRuns,
      totalWickets: inn.totalWickets,
      legalBalls: inn.legalBalls,
      oversText: inn.oversCompletedText,
      runRate: crr,
      requiredRunRate: rrr,
      targetRuns: inn.targetRuns,
      completed: Boolean(inn.completed),
      allOut: Boolean(inn.allOut),
      currentStrikerId: curS,
      currentStrikerName: curS ? nameMap.get(curS) : null,
      currentNonStrikerId: curNS,
      currentNonStrikerName: curNS ? nameMap.get(curNS) : null,
      currentBowlerId: curB,
      currentBowlerName: curB ? nameMap.get(curB) : null,
      extras: {
        total: inn.extrasTotal,
        wides: inn.wides,
        noBalls: inn.noBalls,
        byes: inn.byes,
        legByes: inn.legByes,
        penaltyRuns: inn.penaltyRuns,
      },
      battingTable,
      bowlingTable,
      fallOfWickets: (inn.fallOfWickets || []).map((f) => ({
        wicketNumber: f.wicketNumber,
        score: f.score,
        overText: f.overText,
        dismissedPlayerId: f.dismissedPlayerId ? f.dismissedPlayerId.toString() : null,
        dismissedPlayerName: f.dismissedPlayerName,
      })),
      partnerships: (inn.partnerships || []).map((p) => ({
        wicketNumber: p.wicketNumber,
        batter1Id: p.batter1Id ? p.batter1Id.toString() : null,
        batter1Name: p.batter1Id ? nameMap.get(p.batter1Id.toString()) || 'Batter 1' : 'Batter 1',
        batter1Runs: p.batter1Runs,
        batter1Balls: p.batter1Balls,
        batter2Id: p.batter2Id ? p.batter2Id.toString() : null,
        batter2Name: p.batter2Id ? nameMap.get(p.batter2Id.toString()) || 'Batter 2' : 'Batter 2',
        batter2Runs: p.batter2Runs,
        batter2Balls: p.batter2Balls,
        extras: p.extras,
        totalRuns: p.totalRuns,
        totalBalls: p.totalBalls,
        active: Boolean(p.active),
      })),
      recentDeliveries: recent,
      lastBall: recent.length > 0 ? recent[recent.length - 1] : null,
    });
  }

  const currentInnings =
    inningsCards.find((i) => !i.completed) ||
    (inningsCards.length > 0 ? inningsCards[inningsCards.length - 1] : null);

  return {
    matchId: m._id.toString(),
    tournamentId: m.tournament ? m.tournament._id.toString() : null,
    tournamentName: m.tournament ? m.tournament.name : null,
    matchNumber: m.matchNumber,
    roundName: m.roundName,
    venue: m.venue,
    status: m.status,
    oversPerInnings: m.oversPerInnings,
    wicketsPerInnings: m.wicketsPerInnings,
    homeTeamId: m.homeTeam ? m.homeTeam._id.toString() : null,
    homeTeamName: m.homeTeam ? m.homeTeam.name : 'TBD',
    homeTeamShortName: m.homeTeam ? m.homeTeam.shortName : 'TBD',
    homeTeamLogoUrl: m.homeTeam ? m.homeTeam.logoUrl : null,
    awayTeamId: m.awayTeam ? m.awayTeam._id.toString() : null,
    awayTeamName: m.awayTeam ? m.awayTeam.name : 'TBD',
    awayTeamShortName: m.awayTeam ? m.awayTeam.shortName : 'TBD',
    awayTeamLogoUrl: m.awayTeam ? m.awayTeam.logoUrl : null,
    tossWinnerTeamId: m.tossWinnerTeam ? m.tossWinnerTeam.toString() : null,
    tossDecision: m.tossDecision || null,
    targetRuns: m.targetRuns ?? null,
    winnerTeamId: m.winnerTeam ? m.winnerTeam._id.toString() : null,
    winnerTeamName: m.winnerTeam ? m.winnerTeam.name : null,
    winType: m.winType || null,
    winMargin: m.winMargin ?? null,
    resultSummary: m.resultSummary || null,
    playerOfMatchId: m.playerOfMatch ? m.playerOfMatch._id.toString() : null,
    playerOfMatchName: m.playerOfMatch ? m.playerOfMatch.fullName : null,
    currentInnings,
    innings: inningsCards,
  };
}

module.exports = { getScorecard };
