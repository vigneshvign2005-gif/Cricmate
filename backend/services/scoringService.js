const {
  Match,
  Innings,
  Delivery,
  PlayerMatchStatistic,
  ScoreCorrection,
  Team,
} = require('../models');
const { badRequest, notFound } = require('../utils/errors');
const {
  normalizeDeliveryRuns,
  recomputeInningsState,
  validateDismissalRules,
} = require('../utils/cricketRules');
const { emitLiveScorecard } = require('../sockets/liveSocket');
const scorecardService = require('./scorecardService');
const standingsService = require('./standingsService');
const fixtureService = require('./fixtureService');

async function startInnings(user, matchId, { battingTeamId, strikerId, nonStrikerId, bowlerId }) {
  const match = await Match.findById(matchId);
  if (!match) throw notFound('Match not found');
  if (['CANCELLED', 'COMPLETED'].includes(match.status)) {
    throw badRequest('Cannot start innings on cancelled or completed match');
  }

  const homeId = match.homeTeam.toString();
  const awayId = match.awayTeam.toString();
  const homeXi = new Set(
    (match.lineup || [])
      .filter((p) => p.playingXi && p.team.toString() === homeId)
      .map((p) => p.player.toString())
  );
  const awayXi = new Set(
    (match.lineup || [])
      .filter((p) => p.playingXi && p.team.toString() === awayId)
      .map((p) => p.player.toString())
  );
  if (homeXi.size === 0 || awayXi.size === 0) {
    throw badRequest('Playing XI must be saved for both teams before starting');
  }

  const existingInn = await Innings.find({ match: match._id }).sort({ inningsNumber: 1 });
  let innNum = 1;
  let batTeamId;
  let bowlTeamId;
  let targetRuns = null;

  if (existingInn.length === 0) {
    if (match.tossWinnerTeam && match.tossDecision) {
      const tossId = match.tossWinnerTeam.toString();
      const other = tossId === homeId ? awayId : homeId;
      batTeamId = match.tossDecision === 'BAT' ? tossId : other;
    } else {
      batTeamId = String(battingTeamId || homeId);
    }
    bowlTeamId = batTeamId === homeId ? awayId : homeId;
  } else if (existingInn.length === 1) {
    if (!existingInn[0].completed) {
      throw badRequest('First innings must be completed before starting second innings');
    }
    innNum = 2;
    batTeamId = existingInn[0].bowlingTeam.toString();
    bowlTeamId = existingInn[0].battingTeam.toString();
    targetRuns = existingInn[0].totalRuns + 1;
    match.targetRuns = targetRuns;
  } else {
    throw badRequest('Both innings have already been started');
  }

  const batXi = batTeamId === homeId ? homeXi : awayXi;
  const bowlXi = bowlTeamId === homeId ? homeXi : awayXi;
  if (String(strikerId) === String(nonStrikerId)) {
    throw badRequest('Striker and non-striker must be different players');
  }
  if (!batXi.has(String(strikerId)) || !batXi.has(String(nonStrikerId))) {
    throw badRequest('Openers must belong to the batting Playing XI');
  }
  if (!bowlXi.has(String(bowlerId))) {
    throw badRequest('Bowler must belong to the bowling Playing XI');
  }

  await Innings.create({
    match: match._id,
    inningsNumber: innNum,
    battingTeam: batTeamId,
    bowlingTeam: bowlTeamId,
    targetRuns,
    currentStriker: strikerId,
    currentNonStriker: nonStrikerId,
    currentBowler: bowlerId,
  });

  match.status = 'IN_PROGRESS';
  await match.save();

  const scorecard = await scorecardService.getScorecard(matchId);
  emitLiveScorecard(matchId, scorecard);
  return scorecard;
}

async function setActivePlayers(inningsId, { strikerId, nonStrikerId, bowlerId }) {
  const inn = await Innings.findById(inningsId);
  if (!inn) throw notFound('Innings not found');
  if (inn.completed) throw badRequest('Innings is already completed');

  if (strikerId) inn.currentStriker = strikerId;
  if (nonStrikerId) inn.currentNonStriker = nonStrikerId;
  if (bowlerId) inn.currentBowler = bowlerId;
  await inn.save();

  const scorecard = await scorecardService.getScorecard(inn.match.toString());
  emitLiveScorecard(inn.match.toString(), scorecard);
  return scorecard;
}

async function persistRecomputedState(inn, match, state, overridePlayers = {}) {
  const batTeamId = inn.battingTeam.toString();
  const bowlTeamId = inn.bowlingTeam.toString();

  for (const nd of state.normalizedDeliveries) {
    await Delivery.updateOne(
      { _id: nd.id },
      {
        $set: {
          overNumber: nd.over_number,
          ballInOver: nd.ball_in_over,
          legalBallNumber: nd.legal_ball_number,
          legalDelivery: nd.is_legal_delivery,
          bowlerCreditedWicket: nd.bowler_credited_wicket,
        },
      }
    );
  }

  await PlayerMatchStatistic.deleteMany({ match: match._id, inningsNumber: inn.inningsNumber });
  if (state.playerStats.length > 0) {
    await PlayerMatchStatistic.insertMany(
      state.playerStats.map((s) => ({
        match: match._id,
        tournament: match.tournament,
        team: s.teamId,
        player: s.playerId,
        inningsNumber: inn.inningsNumber,
        runsScored: s.runsScored,
        ballsFaced: s.ballsFaced,
        fours: s.fours,
        sixes: s.sixes,
        out: s.out,
        dismissalSummary: s.dismissalSummary,
        battingPosition: s.battingPosition,
        oversBowledBalls: s.oversBowledBalls,
        maidens: s.maidens,
        runsConceded: s.runsConceded,
        wicketsTaken: s.wicketsTaken,
        widesBowled: s.widesBowled,
        noBallsBowled: s.noBallsBowled,
        catches: s.catches,
        stumpings: s.stumpings,
        runOuts: s.runOuts,
        fantasyPoints: s.fantasyPoints,
      }))
    );
  }

  inn.totalRuns = state.totalRuns;
  inn.totalWickets = state.totalWickets;
  inn.legalBalls = state.legalBalls;
  inn.oversCompletedText = state.oversCompletedText;
  inn.extrasTotal = state.extrasTotal;
  inn.wides = state.wides;
  inn.noBalls = state.noBalls;
  inn.byes = state.byes;
  inn.legByes = state.legByes;
  inn.penaltyRuns = state.penaltyRuns;
  inn.allOut = state.isAllOut;
  inn.completed = state.isCompleted;
  inn.currentStriker = overridePlayers.strikerId ?? state.nextStrikerId ?? null;
  inn.currentNonStriker = overridePlayers.nonStrikerId ?? state.nextNonStrikerId ?? null;
  inn.currentBowler = overridePlayers.bowlerId ?? state.nextBowlerId ?? null;
  inn.fallOfWickets = state.fallOfWickets.map((f) => ({
    wicketNumber: f.wicketNumber,
    score: f.score,
    overText: f.overText,
    dismissedPlayerId: f.dismissedPlayerId,
    dismissedPlayerName: f.dismissedPlayerName,
    deliveryId: f.deliveryId,
  }));
  inn.partnerships = state.partnerships.map((p) => ({
    wicketNumber: p.wicketNumber,
    batter1Id: p.batter1Id,
    batter1Runs: p.batter1Runs,
    batter1Balls: p.batter1Balls,
    batter2Id: p.batter2Id,
    batter2Runs: p.batter2Runs,
    batter2Balls: p.batter2Balls,
    extras: p.extras,
    totalRuns: p.totalRuns,
    totalBalls: p.totalBalls,
    active: p.active,
  }));
  await inn.save();

  if (state.isCompleted && inn.inningsNumber === 1) {
    match.status = 'INNINGS_BREAK';
    match.targetRuns = state.totalRuns + 1;
    await match.save();
  } else if (state.isCompleted && inn.inningsNumber === 2) {
    const inn1 = await Innings.findOne({ match: match._id, inningsNumber: 1 }).lean();
    if (inn1) {
      const batTeamDoc = await Team.findById(batTeamId).lean();
      const bowlTeamDoc = await Team.findById(bowlTeamId).lean();
      const batName = batTeamDoc ? batTeamDoc.name : 'Chasing Team';
      const bowlName = bowlTeamDoc ? bowlTeamDoc.name : 'Defending Team';

      let status = 'COMPLETED';
      let winnerId = null;
      let winType = null;
      let winMargin = null;
      let resultSummary = '';

      if (state.totalRuns > inn1.totalRuns) {
        winnerId = batTeamId;
        winType = 'WICKETS';
        winMargin = Math.max(1, match.wicketsPerInnings - state.totalWickets);
        resultSummary = `${batName} won by ${winMargin} wicket${winMargin === 1 ? '' : 's'}`;
      } else if (state.totalRuns < inn1.totalRuns) {
        winnerId = bowlTeamId;
        winType = 'RUNS';
        winMargin = inn1.totalRuns - state.totalRuns;
        resultSummary = `${bowlName} won by ${winMargin} run${winMargin === 1 ? '' : 's'}`;
      } else {
        status = 'TIED';
        winType = 'TIE';
        resultSummary = 'Match Tied';
      }

      const allStats = await PlayerMatchStatistic.find({ match: match._id }).lean();
      let potmId = null;
      let bestPts = -1;
      for (const s of allStats) {
        if (s.fantasyPoints > bestPts) {
          bestPts = s.fantasyPoints;
          potmId = s.player;
        }
      }

      match.status = status;
      match.winnerTeam = winnerId;
      match.winType = winType;
      match.winMargin = winMargin;
      match.resultSummary = resultSummary;
      match.playerOfMatch = potmId;
      await match.save();

      await standingsService.recalculatePointsTable(match.tournament.toString());
      await fixtureService.advanceKnockoutParticipants(match);
      await standingsService.checkAndFinalizeTournament(match.tournament.toString());
    }
  }
}

function toRuleDelivery(d) {
  return {
    id: d._id.toString(),
    striker_id: d.striker.toString(),
    non_striker_id: d.nonStriker.toString(),
    bowler_id: d.bowler.toString(),
    bat_runs: d.batRuns,
    extra_runs: d.extraRuns,
    total_runs: d.totalRuns,
    extra_type: d.extraType,
    secondary_extra_type: d.secondaryExtraType || 'NONE',
    is_four: Boolean(d.isFour),
    is_six: Boolean(d.isSix),
    is_wicket: Boolean(d.isWicket),
    dismissal_type: d.dismissalType,
    dismissed_player_id: d.dismissedPlayer ? d.dismissedPlayer.toString() : null,
    fielder_id: d.fielder ? d.fielder.toString() : null,
    next_batter_id: d.nextBatter ? d.nextBatter.toString() : null,
  };
}

async function runRecomputeForInnings(inn, match, overridePlayers = {}) {
  const nameMap = new Map(
    (match.lineup || []).map((p) => [p.player.toString(), p.playerNameSnapshot])
  );
  const delivs = await Delivery.find({ innings: inn._id, isDeleted: false })
    .sort({ sequenceNumber: 1 })
    .lean();

  const state = recomputeInningsState(
    delivs.map(toRuleDelivery),
    {
      inningsNumber: inn.inningsNumber,
      battingTeamId: inn.battingTeam.toString(),
      bowlingTeamId: inn.bowlingTeam.toString(),
      oversPerInnings: match.oversPerInnings,
      wicketsPerInnings: match.wicketsPerInnings,
      targetRuns: inn.targetRuns,
    },
    nameMap,
    {
      strikerId: inn.currentStriker ? inn.currentStriker.toString() : null,
      nonStrikerId: inn.currentNonStriker ? inn.currentNonStriker.toString() : null,
      bowlerId: inn.currentBowler ? inn.currentBowler.toString() : null,
    }
  );

  await persistRecomputedState(inn, match, state, overridePlayers);
}

async function recordDelivery(user, inningsId, body) {
  const inn = await Innings.findById(inningsId);
  if (!inn) throw notFound('Innings not found');
  if (inn.completed) throw badRequest('Innings is already completed');

  if (body.clientDeliveryId) {
    const dup = await Delivery.findOne({
      innings: inn._id,
      clientDeliveryId: body.clientDeliveryId,
    }).lean();
    if (dup) {
      return scorecardService.getScorecard(inn.match.toString());
    }
  }

  const match = await Match.findById(inn.match);
  const strikerId = String(body.strikerId || inn.currentStriker);
  const nonStrikerId = String(body.nonStrikerId || inn.currentNonStriker);
  const bowlerId = String(body.bowlerId || inn.currentBowler);
  if (!strikerId || !nonStrikerId || !bowlerId) {
    throw badRequest('Striker, non-striker, and bowler must be active before recording a delivery');
  }

  const extraType = body.extraType || 'NONE';
  const secondaryExtraType = body.secondaryExtraType || 'NONE';
  const norm = normalizeDeliveryRuns({
    batRuns: body.batRuns,
    extraRuns: body.extraRuns,
    extraType,
    secondaryExtraType,
  });

  if (body.wicket) {
    validateDismissalRules({
      extraType,
      dismissalType: body.dismissalType,
      dismissedPlayerId: body.dismissedPlayerId || strikerId,
      strikerId,
    });
  }

  const lastDeliv = await Delivery.findOne({ innings: inn._id }).sort({ sequenceNumber: -1 }).lean();
  const nextSeq = lastDeliv ? lastDeliv.sequenceNumber + 1 : 1;

  const totalRuns = norm.batRuns + norm.extraRuns;
  await Delivery.create({
    match: match._id,
    innings: inn._id,
    sequenceNumber: nextSeq,
    overNumber: 1,
    ballInOver: 1,
    legalBallNumber: inn.legalBalls,
    striker: strikerId,
    nonStriker: nonStrikerId,
    bowler: bowlerId,
    batRuns: norm.batRuns,
    extraRuns: norm.extraRuns,
    totalRuns,
    extraType,
    secondaryExtraType,
    legalDelivery: true,
    isFour: norm.batRuns === 4,
    isSix: norm.batRuns === 6,
    isWicket: Boolean(body.wicket),
    dismissalType: body.wicket ? body.dismissalType : null,
    dismissedPlayer: body.wicket ? body.dismissedPlayerId || strikerId : null,
    fielder: body.wicket && body.fielderId ? body.fielderId : null,
    bowlerCreditedWicket: false,
    nextBatter: body.wicket && body.nextBatterId ? body.nextBatterId : null,
    commentary: body.commentary || null,
    clientDeliveryId: body.clientDeliveryId || null,
    recordedBy: user.id,
  });

  await runRecomputeForInnings(inn, match, {
    bowlerId: body.nextBowlerId || undefined,
  });

  const scorecard = await scorecardService.getScorecard(match._id.toString());
  emitLiveScorecard(match._id.toString(), scorecard);
  return scorecard;
}

async function undoLastDelivery(user, inningsId, { reason }) {
  const inn = await Innings.findById(inningsId);
  if (!inn) throw notFound('Innings not found');
  const last = await Delivery.findOne({ innings: inn._id, isDeleted: false }).sort({ sequenceNumber: -1 });
  if (!last) throw badRequest('No deliveries left to undo');

  const match = await Match.findById(inn.match);
  last.isDeleted = true;
  await last.save();

  await ScoreCorrection.create({
    match: match._id,
    innings: inn._id,
    delivery: last._id,
    correctedBy: user.id,
    actionType: 'UNDO',
    reason: reason || 'Scorer undo',
    previousValue: `Seq=${last.sequenceNumber}, Runs=${last.totalRuns}`,
    newValue: 'DELETED',
  });

  if (['COMPLETED', 'TIED'].includes(match.status)) {
    match.status = 'IN_PROGRESS';
    match.winnerTeam = null;
    match.winType = null;
    match.winMargin = null;
    match.resultSummary = null;
    await match.save();
  }

  await runRecomputeForInnings(inn, match, {
    strikerId: last.striker.toString(),
    nonStrikerId: last.nonStriker.toString(),
    bowlerId: last.bowler.toString(),
  });

  const scorecard = await scorecardService.getScorecard(match._id.toString());
  emitLiveScorecard(match._id.toString(), scorecard);
  return scorecard;
}

async function correctDelivery(user, inningsId, body) {
  const inn = await Innings.findById(inningsId);
  if (!inn) throw notFound('Innings not found');
  const d = await Delivery.findOne({ _id: body.deliveryId, innings: inn._id, isDeleted: false });
  if (!d) throw notFound('Delivery not found');

  const match = await Match.findById(inn.match);
  const prev = `Runs=${d.totalRuns}, Extra=${d.extraType}, Wkt=${d.isWicket}`;

  if (body.deleteDelivery) {
    d.isDeleted = true;
    await d.save();
    await ScoreCorrection.create({
      match: match._id,
      innings: inn._id,
      delivery: d._id,
      correctedBy: user.id,
      actionType: 'DELETE',
      reason: body.reason,
      previousValue: prev,
      newValue: 'DELETED',
    });
  } else {
    const extraType = body.extraType || d.extraType;
    const secondary = body.secondaryExtraType || d.secondaryExtraType || 'NONE';
    const norm = normalizeDeliveryRuns({
      batRuns: body.batRuns ?? d.batRuns,
      extraRuns: body.extraRuns ?? d.extraRuns,
      extraType,
      secondaryExtraType: secondary,
    });
    const isWkt = body.wicket !== undefined ? Boolean(body.wicket) : Boolean(d.isWicket);
    const totalRuns = norm.batRuns + norm.extraRuns;

    d.batRuns = norm.batRuns;
    d.extraRuns = norm.extraRuns;
    d.totalRuns = totalRuns;
    d.extraType = extraType;
    d.secondaryExtraType = secondary;
    d.isFour = norm.batRuns === 4;
    d.isSix = norm.batRuns === 6;
    d.isWicket = isWkt;
    d.dismissalType = isWkt ? body.dismissalType || d.dismissalType : null;
    d.dismissedPlayer = isWkt ? body.dismissedPlayerId || d.dismissedPlayer || d.striker : null;
    d.fielder = isWkt ? body.fielderId || d.fielder : null;
    await d.save();

    await ScoreCorrection.create({
      match: match._id,
      innings: inn._id,
      delivery: d._id,
      correctedBy: user.id,
      actionType: 'EDIT',
      reason: body.reason,
      previousValue: prev,
      newValue: `Runs=${totalRuns}, Extra=${extraType}, Wkt=${isWkt}`,
    });
  }

  await runRecomputeForInnings(inn, match);
  const scorecard = await scorecardService.getScorecard(match._id.toString());
  emitLiveScorecard(match._id.toString(), scorecard);
  return scorecard;
}

async function endInnings(user, inningsId) {
  const inn = await Innings.findById(inningsId);
  if (!inn) throw notFound('Innings not found');
  if (inn.completed) return scorecardService.getScorecard(inn.match.toString());

  const match = await Match.findById(inn.match);
  inn.completed = true;
  inn.currentStriker = null;
  inn.currentNonStriker = null;
  inn.currentBowler = null;
  await inn.save();

  if (inn.inningsNumber === 1) {
    match.status = 'INNINGS_BREAK';
    match.targetRuns = inn.totalRuns + 1;
    await match.save();
  } else {
    await completeMatch(user, match._id.toString());
    return scorecardService.getScorecard(match._id.toString());
  }

  const scorecard = await scorecardService.getScorecard(match._id.toString());
  emitLiveScorecard(match._id.toString(), scorecard);
  return scorecard;
}

async function completeMatch(user, matchId) {
  const match = await Match.findById(matchId);
  if (!match) throw notFound('Match not found');
  if (['COMPLETED', 'TIED', 'NO_RESULT'].includes(match.status)) {
    return scorecardService.getScorecard(matchId);
  }

  const inningsList = await Innings.find({ match: match._id }).sort({ inningsNumber: 1 });
  for (const inn of inningsList) {
    if (!inn.completed) {
      inn.completed = true;
      await inn.save();
    }
  }

  if (inningsList.length === 2) {
    const inn1 = inningsList[0];
    const inn2 = inningsList[1];
    const batTeamDoc = await Team.findById(inn2.battingTeam).lean();
    const bowlTeamDoc = await Team.findById(inn2.bowlingTeam).lean();
    const batName = batTeamDoc ? batTeamDoc.name : 'Chasing Team';
    const bowlName = bowlTeamDoc ? bowlTeamDoc.name : 'Defending Team';

    if (inn2.totalRuns > inn1.totalRuns) {
      match.status = 'COMPLETED';
      match.winnerTeam = inn2.battingTeam;
      match.winType = 'WICKETS';
      match.winMargin = Math.max(1, match.wicketsPerInnings - inn2.totalWickets);
      match.resultSummary = `${batName} won by ${match.winMargin} wicket${match.winMargin === 1 ? '' : 's'}`;
    } else if (inn2.totalRuns < inn1.totalRuns) {
      match.status = 'COMPLETED';
      match.winnerTeam = inn2.bowlingTeam;
      match.winType = 'RUNS';
      match.winMargin = inn1.totalRuns - inn2.totalRuns;
      match.resultSummary = `${bowlName} won by ${match.winMargin} run${match.winMargin === 1 ? '' : 's'}`;
    } else {
      match.status = 'TIED';
      match.winType = 'TIE';
      match.resultSummary = 'Match Tied';
    }
  } else {
    match.status = 'NO_RESULT';
    match.winType = 'NO_RESULT';
    match.resultSummary = 'Match ended as No Result';
  }

  const allStats = await PlayerMatchStatistic.find({ match: match._id }).lean();
  let potmId = null;
  let bestPts = -1;
  for (const s of allStats) {
    if (s.fantasyPoints > bestPts) {
      bestPts = s.fantasyPoints;
      potmId = s.player;
    }
  }
  match.playerOfMatch = potmId;
  await match.save();

  await standingsService.recalculatePointsTable(match.tournament.toString());
  await fixtureService.advanceKnockoutParticipants(match);
  await standingsService.checkAndFinalizeTournament(match.tournament.toString());

  const scorecard = await scorecardService.getScorecard(match._id.toString());
  emitLiveScorecard(match._id.toString(), scorecard);
  return scorecard;
}

module.exports = {
  startInnings,
  setActivePlayers,
  recordDelivery,
  undoLastDelivery,
  correctDelivery,
  endInnings,
  completeMatch,
};
