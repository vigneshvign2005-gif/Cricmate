import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../theme/colors';
import { InningsScorecard } from '../types/api';

export const ScorecardTables: React.FC<{ innings: InningsScorecard }> = ({ innings }) => {
  return (
    <View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Batting — {innings.battingTeamName}</Text>
        <Text style={styles.sectionScore}>
          {innings.totalRuns}/{innings.totalWickets} ({innings.oversText} ov)
        </Text>
      </View>

      <View style={styles.table}>
        <View style={[styles.row, styles.headerRow]}>
          <Text style={[styles.cellName, styles.headerText]}>Batter</Text>
          <Text style={[styles.cellNum, styles.headerText]}>R</Text>
          <Text style={[styles.cellNum, styles.headerText]}>B</Text>
          <Text style={[styles.cellNum, styles.headerText]}>4s</Text>
          <Text style={[styles.cellNum, styles.headerText]}>6s</Text>
          <Text style={[styles.cellSr, styles.headerText]}>SR</Text>
        </View>
        {innings.battingTable.map((b) => (
          <View key={b.playerId} style={styles.row}>
            <View style={styles.cellName}>
              <Text style={styles.playerName}>
                {b.playerName}
                {b.striker ? ' *' : ''}
              </Text>
              <Text style={styles.dismissalText}>{b.dismissalSummary}</Text>
            </View>
            <Text style={[styles.cellNum, styles.valBold]}>{b.runs}</Text>
            <Text style={styles.cellNum}>{b.balls}</Text>
            <Text style={styles.cellNum}>{b.fours}</Text>
            <Text style={styles.cellNum}>{b.sixes}</Text>
            <Text style={styles.cellSr}>{b.strikeRate.toFixed(1)}</Text>
          </View>
        ))}
        <View style={styles.extrasRow}>
          <Text style={styles.extrasText}>
            Extras: {innings.extras.total} (wd {innings.extras.wides}, nb {innings.extras.noBalls}, b{' '}
            {innings.extras.byes}, lb {innings.extras.legByes}, pen {innings.extras.penaltyRuns})
          </Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 14, marginBottom: 8 }]}>
        Bowling — {innings.bowlingTeamName}
      </Text>
      <View style={styles.table}>
        <View style={[styles.row, styles.headerRow]}>
          <Text style={[styles.cellName, styles.headerText]}>Bowler</Text>
          <Text style={[styles.cellNum, styles.headerText]}>O</Text>
          <Text style={[styles.cellNum, styles.headerText]}>M</Text>
          <Text style={[styles.cellNum, styles.headerText]}>R</Text>
          <Text style={[styles.cellNum, styles.headerText]}>W</Text>
          <Text style={[styles.cellSr, styles.headerText]}>Econ</Text>
        </View>
        {innings.bowlingTable.map((bw) => (
          <View key={bw.playerId} style={styles.row}>
            <Text style={[styles.cellName, styles.playerName]}>
              {bw.playerName}
              {bw.currentBowler ? ' *' : ''}
            </Text>
            <Text style={styles.cellNum}>{bw.overs}</Text>
            <Text style={styles.cellNum}>{bw.maidens}</Text>
            <Text style={styles.cellNum}>{bw.runsConceded}</Text>
            <Text style={[styles.cellNum, styles.wicketVal]}>{bw.wickets}</Text>
            <Text style={styles.cellSr}>{bw.economy.toFixed(2)}</Text>
          </View>
        ))}
      </View>

      {innings.fallOfWickets.length > 0 ? (
        <View style={styles.subBox}>
          <Text style={styles.subTitle}>Fall of Wickets</Text>
          <Text style={styles.subText}>
            {innings.fallOfWickets
              .map((f) => `${f.wicketNumber}-${f.score} (${f.dismissedPlayerName}, ${f.overText})`)
              .join('  •  ')}
          </Text>
        </View>
      ) : null}

      {innings.partnerships.length > 0 ? (
        <View style={styles.subBox}>
          <Text style={styles.subTitle}>Partnerships</Text>
          {innings.partnerships.map((p) => (
            <Text key={p.wicketNumber} style={styles.subText}>
              Wkt {p.wicketNumber}: {p.batter1Name} ({p.batter1Runs}) & {p.batter2Name} ({p.batter2Runs}) —{' '}
              {p.totalRuns} runs ({p.totalBalls} balls){p.active ? ' *' : ''}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: { color: Colors.textPrimary, fontWeight: '700', fontSize: 15 },
  sectionScore: { color: Colors.cricketGreen, fontWeight: '800', fontSize: 15 },
  table: {
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerRow: { backgroundColor: Colors.bgElevated },
  headerText: { color: Colors.textMuted, fontWeight: '700', fontSize: 11 },
  cellName: { flex: 2.6, paddingRight: 4 },
  cellNum: { flex: 0.7, textAlign: 'right', color: Colors.textSecondary, fontSize: 12 },
  cellSr: { flex: 1.0, textAlign: 'right', color: Colors.textSecondary, fontSize: 12 },
  playerName: { color: Colors.textPrimary, fontWeight: '600', fontSize: 13 },
  dismissalText: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  valBold: { color: Colors.textPrimary, fontWeight: '700' },
  wicketVal: { color: Colors.cricketGreen, fontWeight: '800' },
  extrasRow: { padding: 10, backgroundColor: Colors.bgSecondary },
  extrasText: { color: Colors.textSecondary, fontSize: 12 },
  subBox: {
    marginTop: 12,
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  subTitle: { color: Colors.skyBlue, fontWeight: '700', fontSize: 13, marginBottom: 6 },
  subText: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18 },
});
