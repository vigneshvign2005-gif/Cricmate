const { badRequest } = require('./errors');

const BOWLER_CREDITED_DISMISSALS = new Set(['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET']);

function isLegalDelivery(extraType) {
  return extraType === 'NONE' || extraType === 'BYE' || extraType === 'LEG_BYE';
}

function isBowlerCreditedWicket(dismissalType) {
  return BOWLER_CREDITED_DISMISSALS.has(dismissalType);
}

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function normalizeDeliveryRuns({ batRuns = 0, extraRuns = 0, extraType = 'NONE', secondaryExtraType = 'NONE' }) {
  const b = Number(batRuns) || 0;
  const e = Number(extraRuns) || 0;
  if (b < 0 || e < 0) throw badRequest('Runs cannot be negative');

  switch (extraType) {
    case 'NONE':
      if (e !== 0) throw badRequest('Extra runs must be 0 when extraType is NONE');
      return { batRuns: b, extraRuns: 0 };
    case 'WIDE':
      if (b !== 0) throw badRequest('Bat runs cannot be scored off a Wide');
      return { batRuns: 0, extraRuns: Math.max(1, e) };
    case 'NO_BALL':
      if ((secondaryExtraType === 'BYE' || secondaryExtraType === 'LEG_BYE') && b !== 0) {
        throw badRequest('Bat runs must be 0 when secondary extra is BYE or LEG_BYE');
      }
      return { batRuns: b, extraRuns: Math.max(1, e) };
    case 'BYE':
    case 'LEG_BYE':
    case 'PENALTY':
      if (b !== 0) throw badRequest(`Bat runs must be 0 for ${extraType}`);
      return { batRuns: 0, extraRuns: Math.max(1, e) };
    default:
      throw badRequest(`Unsupported extraType: ${extraType}`);
  }
}

const idKey = (v) => (v == null ? null : String(v));

function validateDismissalRules({ extraType, dismissalType, dismissedPlayerId, strikerId }) {
  if (!dismissalType) throw badRequest('Dismissal type is required when recording a wicket');
  if (extraType === 'WIDE' && ['BOWLED', 'CAUGHT', 'LBW'].includes(dismissalType)) {
    throw badRequest(`${dismissalType} cannot occur off a Wide delivery`);
  }
  if (
    extraType === 'NO_BALL' &&
    !['RUN_OUT', 'OBSTRUCTING_FIELD', 'HANDLED_BALL'].includes(dismissalType)
  ) {
    throw badRequest(`${dismissalType} cannot occur off a No Ball`);
  }
  if (
    ['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'].includes(dismissalType) &&
    idKey(dismissedPlayerId) !== idKey(strikerId)
  ) {
    throw badRequest(`${dismissalType} can only dismiss the striker`);
  }
}

function bowlerRunsConceded(d) {
  switch (d.extra_type) {
    case 'NONE':
      return d.bat_runs;
    case 'WIDE':
      return d.extra_runs;
    case 'NO_BALL':
      return d.bat_runs + (['BYE', 'LEG_BYE'].includes(d.secondary_extra_type) ? 1 : d.extra_runs);
    default:
      return 0;
  }
}

function runsForStrikeRotation(d) {
  switch (d.extra_type) {
    case 'NONE':
      return d.bat_runs;
    case 'BYE':
    case 'LEG_BYE':
      return d.extra_runs;
    case 'WIDE':
      return Math.max(0, d.extra_runs - 1);
    case 'NO_BALL':
      return (
        d.bat_runs +
        (['BYE', 'LEG_BYE'].includes(d.secondary_extra_type) ? Math.max(0, d.extra_runs - 1) : 0)
      );
    default:
      return 0;
  }
}

function formatDismissal(d, playerNames) {
  const getPlayerName = (id) =>
    playerNames.get(id) || playerNames.get(idKey(id)) || (typeof id === 'string' ? undefined : playerNames.get(Number(id)));
  const bowler = getPlayerName(d.bowler_id) || 'Bowler';
  const fielder = d.fielder_id ? getPlayerName(d.fielder_id) || 'Fielder' : 'Sub';
  switch (d.dismissal_type) {
    case 'BOWLED':
      return `b ${bowler}`;
    case 'CAUGHT':
      return `c ${fielder} b ${bowler}`;
    case 'LBW':
      return `lbw b ${bowler}`;
    case 'STUMPED':
      return `st ${fielder} b ${bowler}`;
    case 'RUN_OUT':
      return `run out (${fielder})`;
    case 'HIT_WICKET':
      return `hit wicket b ${bowler}`;
    case 'RETIRED_OUT':
      return 'retired out';
    case 'OBSTRUCTING_FIELD':
      return 'obstructing the field';
    case 'TIMED_OUT':
      return 'timed out';
    case 'HANDLED_BALL':
      return 'handled the ball';
    default:
      return 'out';
  }
}

function recomputeInningsState(deliveries, matchConfig, playerNames, defaults) {
  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let extrasTotal = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let penaltyRuns = 0;

  const batStats = new Map();
  const bowlStats = new Map();
  const fieldStats = new Map();
  const overTrackers = new Map();
  const wickets = [];
  const fallOfWickets = [];
  const partnerships = [];
  let currentPartnership = null;
  let nextBatPos = 1;

  let lastStriker = defaults.strikerId || null;
  let lastNonStriker = defaults.nonStrikerId || null;
  let lastBowler = defaults.bowlerId || null;

  const ensureStat = (map, playerId, teamId, batPos = null) => {
    const pid = idKey(playerId);
    if (!map.has(pid)) {
      map.set(pid, {
        playerId,
        teamId,
        runsScored: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissalSummary: null,
        battingPosition: batPos,
        oversBowledBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wicketsTaken: 0,
        widesBowled: 0,
        noBallsBowled: 0,
        catches: 0,
        stumpings: 0,
        runOuts: 0,
        fantasyPoints: 0,
      });
    }
    return map.get(pid);
  };

  const normalizedDeliveries = [];

  for (const raw of deliveries) {
    const d = { ...raw };
    const legal = isLegalDelivery(d.extra_type);
    d.is_legal_delivery = legal;
    if (legal) {
      legalBalls += 1;
      d.legal_ball_number = legalBalls;
      d.over_number = Math.floor((legalBalls - 1) / 6) + 1;
      d.ball_in_over = ((legalBalls - 1) % 6) + 1;
    } else {
      d.legal_ball_number = legalBalls;
      d.over_number = Math.floor(legalBalls / 6) + 1;
      d.ball_in_over = (legalBalls % 6) + 1;
    }

    totalRuns += d.total_runs;
    extrasTotal += d.extra_runs;
    if (d.extra_type === 'WIDE') wides += d.extra_runs;
    else if (d.extra_type === 'NO_BALL') {
      if (d.secondary_extra_type === 'BYE') {
        noBalls += 1;
        byes += Math.max(0, d.extra_runs - 1);
      } else if (d.secondary_extra_type === 'LEG_BYE') {
        noBalls += 1;
        legByes += Math.max(0, d.extra_runs - 1);
      } else {
        noBalls += d.extra_runs;
      }
    } else if (d.extra_type === 'BYE') byes += d.extra_runs;
    else if (d.extra_type === 'LEG_BYE') legByes += d.extra_runs;
    else if (d.extra_type === 'PENALTY') penaltyRuns += d.extra_runs;

    if (!batStats.has(idKey(d.striker_id))) {
      ensureStat(batStats, d.striker_id, matchConfig.battingTeamId, nextBatPos++);
    }
    if (!batStats.has(idKey(d.non_striker_id))) {
      ensureStat(batStats, d.non_striker_id, matchConfig.battingTeamId, nextBatPos++);
    }
    const sStat = batStats.get(idKey(d.striker_id));
    sStat.runsScored += d.bat_runs;
    if (d.extra_type !== 'WIDE' && d.extra_type !== 'PENALTY') {
      sStat.ballsFaced += 1;
    }
    if (d.is_four) sStat.fours += 1;
    if (d.is_six) sStat.sixes += 1;

    const bStat = ensureStat(bowlStats, d.bowler_id, matchConfig.bowlingTeamId);
    if (legal) bStat.oversBowledBalls += 1;
    const bRuns = bowlerRunsConceded(d);
    bStat.runsConceded += bRuns;
    if (d.extra_type === 'WIDE') bStat.widesBowled += 1;
    if (d.extra_type === 'NO_BALL') bStat.noBallsBowled += 1;

    const overKey = `${idKey(d.bowler_id)}:${d.over_number}`;
    const prevO = overTrackers.get(overKey) || { bowlerId: idKey(d.bowler_id), legalCount: 0, runs: 0 };
    overTrackers.set(overKey, {
      bowlerId: idKey(d.bowler_id),
      legalCount: prevO.legalCount + (legal ? 1 : 0),
      runs: prevO.runs + bRuns,
    });

    if (!currentPartnership || !currentPartnership.active) {
      currentPartnership = {
        wicketNumber: totalWickets + 1,
        batter1Id: d.striker_id,
        batter2Id: d.non_striker_id,
        batter1Runs: 0,
        batter1Balls: 0,
        batter2Runs: 0,
        batter2Balls: 0,
        extras: 0,
        totalRuns: 0,
        totalBalls: 0,
        active: true,
      };
      partnerships.push(currentPartnership);
    }
    if (idKey(d.striker_id) === idKey(currentPartnership.batter1Id)) {
      currentPartnership.batter1Runs += d.bat_runs;
      if (d.extra_type !== 'WIDE' && d.extra_type !== 'PENALTY') currentPartnership.batter1Balls += 1;
    } else if (idKey(d.striker_id) === idKey(currentPartnership.batter2Id)) {
      currentPartnership.batter2Runs += d.bat_runs;
      if (d.extra_type !== 'WIDE' && d.extra_type !== 'PENALTY') currentPartnership.batter2Balls += 1;
    }
    currentPartnership.extras += d.extra_runs;
    currentPartnership.totalRuns += d.total_runs;
    if (legal) currentPartnership.totalBalls += 1;

    const overText = formatOvers(legalBalls);
    if (d.is_wicket) {
      totalWickets += 1;
      const dismissedRaw = d.dismissed_player_id || d.striker_id;
      const dismissedId = idKey(dismissedRaw);
      const credited = isBowlerCreditedWicket(d.dismissal_type);
      d.bowler_credited_wicket = credited;
      if (credited) bStat.wicketsTaken += 1;
      if (d.fielder_id) {
        const fs = ensureStat(fieldStats, d.fielder_id, matchConfig.bowlingTeamId);
        if (d.dismissal_type === 'CAUGHT') fs.catches += 1;
        else if (d.dismissal_type === 'STUMPED') fs.stumpings += 1;
        else if (d.dismissal_type === 'RUN_OUT') fs.runOuts += 1;
      }
      const outBatter = batStats.get(dismissedId);
      if (outBatter) {
        outBatter.out = true;
        outBatter.dismissalSummary = formatDismissal(d, playerNames);
      }
      wickets.push({
        deliveryId: d.id,
        wicketNumber: totalWickets,
        dismissedPlayerId: dismissedRaw,
        bowlerId: d.bowler_id,
        fielderId: d.fielder_id || null,
        dismissalType: d.dismissal_type,
        bowlerCredited: credited,
        teamScoreAtWicket: totalRuns,
        overAtWicket: overText,
      });
      fallOfWickets.push({
        wicketNumber: totalWickets,
        score: totalRuns,
        overText,
        dismissedPlayerId: dismissedRaw,
        dismissedPlayerName: playerNames.get(dismissedRaw) || playerNames.get(dismissedId) || 'Batter',
        deliveryId: d.id,
      });
      currentPartnership.active = false;
    }

    let curS = d.striker_id;
    let curNS = d.non_striker_id;
    if (runsForStrikeRotation(d) % 2 === 1) {
      [curS, curNS] = [curNS, curS];
    }
    if (d.is_wicket) {
      const outId = idKey(d.dismissed_player_id || d.striker_id);
      if (outId === idKey(curS)) curS = null;
      else if (outId === idKey(curNS)) curNS = null;
    }
    if (legal && legalBalls % 6 === 0) {
      [curS, curNS] = [curNS, curS];
      lastBowler = null;
    } else {
      lastBowler = d.bowler_id;
    }
    lastStriker = curS;
    lastNonStriker = curNS;
    normalizedDeliveries.push(d);
  }

  for (const ot of overTrackers.values()) {
    if (ot.legalCount === 6 && ot.runs === 0 && bowlStats.has(ot.bowlerId)) {
      bowlStats.get(ot.bowlerId).maidens += 1;
    }
  }

  const mergedStats = new Map();
  for (const [pid, s] of batStats.entries()) mergedStats.set(pid, { ...s });
  for (const [pid, bs] of bowlStats.entries()) {
    if (!mergedStats.has(pid)) mergedStats.set(pid, { ...bs });
    else {
      const target = mergedStats.get(pid);
      target.oversBowledBalls = bs.oversBowledBalls;
      target.maidens = bs.maidens;
      target.runsConceded = bs.runsConceded;
      target.wicketsTaken = bs.wicketsTaken;
      target.widesBowled = bs.widesBowled;
      target.noBallsBowled = bs.noBallsBowled;
    }
  }
  for (const [pid, fs] of fieldStats.entries()) {
    if (!mergedStats.has(pid)) mergedStats.set(pid, { ...fs });
    else {
      const target = mergedStats.get(pid);
      target.catches = fs.catches;
      target.stumpings = fs.stumpings;
      target.runOuts = fs.runOuts;
    }
  }

  for (const s of mergedStats.values()) {
    s.fantasyPoints =
      s.runsScored +
      s.fours * 1 +
      s.sixes * 2 +
      (s.runsScored >= 50 ? 8 : 0) +
      (s.runsScored >= 100 ? 16 : 0) +
      s.wicketsTaken * 25 +
      s.maidens * 12 +
      s.catches * 8 +
      s.stumpings * 12 +
      s.runOuts * 10;
  }

  const maxBalls = matchConfig.oversPerInnings * 6;
  const maxWickets = matchConfig.wicketsPerInnings;
  const isAllOut = totalWickets >= maxWickets;
  const oversFinished = legalBalls >= maxBalls;
  const targetChased =
    matchConfig.inningsNumber === 2 &&
    matchConfig.targetRuns != null &&
    totalRuns >= matchConfig.targetRuns;
  const isCompleted = isAllOut || oversFinished || targetChased;

  return {
    totalRuns,
    totalWickets,
    legalBalls,
    oversCompletedText: formatOvers(legalBalls),
    extrasTotal,
    wides,
    noBalls,
    byes,
    legByes,
    penaltyRuns,
    isAllOut,
    isCompleted,
    nextStrikerId: isCompleted ? null : lastStriker,
    nextNonStrikerId: isCompleted ? null : lastNonStriker,
    nextBowlerId: isCompleted ? null : lastBowler,
    normalizedDeliveries,
    wickets,
    fallOfWickets,
    partnerships,
    playerStats: [...mergedStats.values()],
  };
}

function computeNetRunRate({ runsFor, ballsFaced, runsAgainst, ballsBowled }) {
  const forRate = ballsFaced > 0 ? (runsFor * 6) / ballsFaced : 0;
  const againstRate = ballsBowled > 0 ? (runsAgainst * 6) / ballsBowled : 0;
  return Math.round((forRate - againstRate) * 1000) / 1000;
}

module.exports = {
  isLegalDelivery,
  isBowlerCreditedWicket,
  formatOvers,
  normalizeDeliveryRuns,
  validateDismissalRules,
  recomputeInningsState,
  computeNetRunRate,
};
