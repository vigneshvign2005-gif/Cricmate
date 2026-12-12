function generateRoundRobinPairings(teamIds, doubleRound = false) {
  const list = [...teamIds];
  if (list.length % 2 !== 0) list.push(null);
  const n = list.length;
  const rounds = n - 1;
  const half = n / 2;
  const pairs = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home !== null && away !== null) {
        pairs.push([home, away]);
      }
    }
    const last = list.pop();
    list.splice(1, 0, last);
  }

  if (doubleRound) {
    const firstLeg = [...pairs];
    for (const [h, a] of firstLeg) {
      pairs.push([a, h]);
    }
  }
  return pairs;
}

function knockoutRoundName(matchCountInRound) {
  if (matchCountInRound === 1) return 'FINAL';
  if (matchCountInRound === 2) return 'SEMI_FINAL';
  if (matchCountInRound === 4) return 'QUARTER_FINAL';
  if (matchCountInRound === 8) return 'ROUND_OF_16';
  return 'KNOCKOUT_ROUND';
}

function generateKnockoutSpecs(teamIds) {
  const n = teamIds.length;
  let bracketSize = 2;
  while (bracketSize < n) bracketSize *= 2;
  const totalRounds = Math.log2(bracketSize);

  const specs = [];
  let layer = [];
  const firstSlots = bracketSize / 2;
  const firstRoundName = knockoutRoundName(firstSlots);

  for (let i = 0; i < firstSlots; i++) {
    const seedA = i < n ? teamIds[i] : null;
    const opp = bracketSize - 1 - i;
    const seedB = opp < n ? teamIds[opp] : null;
    if (seedA !== null && seedB !== null) {
      const idx = specs.length;
      specs.push({
        roundName: firstRoundName,
        roundOrder: 1,
        bracketSlot: i + 1,
        homeTeamId: seedA,
        awayTeamId: seedB,
        homeSourceIdx: null,
        awaySourceIdx: null,
      });
      layer.push({ teamId: null, specIdx: idx });
    } else {
      layer.push({ teamId: seedA ?? seedB, specIdx: null });
    }
  }

  for (let r = 2; r <= totalRounds; r++) {
    const slots = layer.length / 2;
    const rName = knockoutRoundName(slots);
    const nextLayer = [];
    for (let i = 0; i < slots; i++) {
      const left = layer[i * 2];
      const right = layer[i * 2 + 1];
      const idx = specs.length;
      specs.push({
        roundName: rName,
        roundOrder: r,
        bracketSlot: i + 1,
        homeTeamId: left.teamId,
        awayTeamId: right.teamId,
        homeSourceIdx: left.specIdx,
        awaySourceIdx: right.specIdx,
      });
      nextLayer.push({ teamId: null, specIdx: idx });
    }
    layer = nextLayer;
  }

  return specs;
}

module.exports = {
  generateRoundRobinPairings,
  knockoutRoundName,
  generateKnockoutSpecs,
};
