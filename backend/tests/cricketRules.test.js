const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isLegalDelivery,
  isBowlerCreditedWicket,
  formatOvers,
  normalizeDeliveryRuns,
  validateDismissalRules,
  recomputeInningsState,
  computeNetRunRate,
} = require('../utils/cricketRules');
const {
  generateRoundRobinPairings,
  generateKnockoutSpecs,
} = require('../utils/fixtureGenerator');

describe('Cricket Scoring Rules & Computations', () => {
  it('classifies legal deliveries and bowler-credited wickets accurately', () => {
    assert.equal(isLegalDelivery('NONE'), true);
    assert.equal(isLegalDelivery('BYE'), true);
    assert.equal(isLegalDelivery('LEG_BYE'), true);
    assert.equal(isLegalDelivery('WIDE'), false);
    assert.equal(isLegalDelivery('NO_BALL'), false);
    assert.equal(isLegalDelivery('PENALTY'), false);

    assert.equal(isBowlerCreditedWicket('BOWLED'), true);
    assert.equal(isBowlerCreditedWicket('CAUGHT'), true);
    assert.equal(isBowlerCreditedWicket('LBW'), true);
    assert.equal(isBowlerCreditedWicket('STUMPED'), true);
    assert.equal(isBowlerCreditedWicket('HIT_WICKET'), true);
    assert.equal(isBowlerCreditedWicket('RUN_OUT'), false);
  });

  it('normalizes extra runs and rejects invalid bat/extra combinations', () => {
    assert.deepEqual(normalizeDeliveryRuns({ batRuns: 4, extraRuns: 0, extraType: 'NONE' }), {
      batRuns: 4,
      extraRuns: 0,
    });
    assert.deepEqual(normalizeDeliveryRuns({ batRuns: 0, extraRuns: 0, extraType: 'WIDE' }), {
      batRuns: 0,
      extraRuns: 1,
    });
    assert.deepEqual(normalizeDeliveryRuns({ batRuns: 4, extraRuns: 0, extraType: 'NO_BALL' }), {
      batRuns: 4,
      extraRuns: 1,
    });
    assert.throws(() => normalizeDeliveryRuns({ batRuns: 2, extraRuns: 1, extraType: 'WIDE' }));
    assert.throws(() => normalizeDeliveryRuns({ batRuns: 1, extraRuns: 1, extraType: 'BYE' }));
  });

  it('validates dismissal rules against delivery type and striker', () => {
    assert.throws(() =>
      validateDismissalRules({
        extraType: 'WIDE',
        dismissalType: 'BOWLED',
        dismissedPlayerId: 10,
        strikerId: 10,
      })
    );
    assert.throws(() =>
      validateDismissalRules({
        extraType: 'NO_BALL',
        dismissalType: 'CAUGHT',
        dismissedPlayerId: 10,
        strikerId: 10,
      })
    );
    assert.doesNotThrow(() =>
      validateDismissalRules({
        extraType: 'NO_BALL',
        dismissalType: 'RUN_OUT',
        dismissedPlayerId: 11,
        strikerId: 10,
      })
    );
    assert.throws(() =>
      validateDismissalRules({
        extraType: 'NONE',
        dismissalType: 'LBW',
        dismissedPlayerId: 11,
        strikerId: 10,
      })
    );
  });

  it('recomputes a multi-ball over with wide, no-ball, strike rotation, wicket, and over-end swap', () => {
    const names = new Map([
      [1, 'Batter One'],
      [2, 'Batter Two'],
      [3, 'Batter Three'],
      [20, 'Bowler Ace'],
      [21, 'Fielder'],
    ]);

    const deliveries = [
      { id: 1, striker_id: 1, non_striker_id: 2, bowler_id: 20, bat_runs: 1, extra_runs: 0, total_runs: 1, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: false },
      { id: 2, striker_id: 2, non_striker_id: 1, bowler_id: 20, bat_runs: 0, extra_runs: 1, total_runs: 1, extra_type: 'WIDE', secondary_extra_type: 'NONE', is_wicket: false },
      { id: 3, striker_id: 2, non_striker_id: 1, bowler_id: 20, bat_runs: 4, extra_runs: 1, total_runs: 5, extra_type: 'NO_BALL', secondary_extra_type: 'NONE', is_wicket: false, is_four: true },
      { id: 4, striker_id: 2, non_striker_id: 1, bowler_id: 20, bat_runs: 0, extra_runs: 0, total_runs: 0, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: true, dismissal_type: 'CAUGHT', dismissed_player_id: 2, fielder_id: 21, next_batter_id: 3 },
      { id: 5, striker_id: 3, non_striker_id: 1, bowler_id: 20, bat_runs: 0, extra_runs: 0, total_runs: 0, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: false },
      { id: 6, striker_id: 3, non_striker_id: 1, bowler_id: 20, bat_runs: 0, extra_runs: 0, total_runs: 0, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: false },
      { id: 7, striker_id: 3, non_striker_id: 1, bowler_id: 20, bat_runs: 0, extra_runs: 0, total_runs: 0, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: false },
      { id: 8, striker_id: 3, non_striker_id: 1, bowler_id: 20, bat_runs: 2, extra_runs: 0, total_runs: 2, extra_type: 'NONE', secondary_extra_type: 'NONE', is_wicket: false },
    ];

    const state = recomputeInningsState(
      deliveries,
      {
        inningsNumber: 1,
        battingTeamId: 100,
        bowlingTeamId: 200,
        oversPerInnings: 5,
        wicketsPerInnings: 10,
      },
      names,
      { strikerId: 1, nonStrikerId: 2, bowlerId: 20 }
    );

    assert.equal(state.totalRuns, 9); // 1 + 1wd + (4+1nb) + 0 + 0 + 0 + 0 + 2
    assert.equal(state.totalWickets, 1);
    assert.equal(state.legalBalls, 6);
    assert.equal(state.oversCompletedText, '1.0');
    assert.equal(state.wides, 1);
    assert.equal(state.noBalls, 1);
    assert.equal(state.extrasTotal, 2);
    // Ball 6 swapped ends after over finished: Batter One (1) rotates back on strike vs Batter Three (3)
    assert.equal(state.nextStrikerId, 1);
    assert.equal(state.nextNonStrikerId, 3);
    assert.equal(state.fallOfWickets.length, 1);
    assert.equal(state.fallOfWickets[0].score, 7);
    assert.equal(formatOvers(state.legalBalls), '1.0');
  });

  it('calculates Net Run Rate to 3 decimal places', () => {
    const nrr = computeNetRunRate({
      runsFor: 180,
      ballsFaced: 120,
      runsAgainst: 150,
      ballsBowled: 120,
    });
    assert.equal(nrr, 1.5);
  });
});

describe('Fixture Generators', () => {
  it('generates balanced round-robin and double-league pairings', () => {
    const single = generateRoundRobinPairings([1, 2, 3, 4], false);
    assert.equal(single.length, 6);
    const dbl = generateRoundRobinPairings([1, 2, 3], true);
    assert.equal(dbl.length, 6);
  });

  it('generates knockout brackets with source match links', () => {
    const specs4 = generateKnockoutSpecs([10, 20, 30, 40]);
    assert.equal(specs4.length, 3);
    assert.equal(specs4[0].roundName, 'SEMI_FINAL');
    assert.equal(specs4[1].roundName, 'SEMI_FINAL');
    assert.equal(specs4[2].roundName, 'FINAL');
    assert.equal(specs4[2].homeSourceIdx, 0);
    assert.equal(specs4[2].awaySourceIdx, 1);
  });
});
