import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { ScorecardTables } from '../components/ScorecardTables';
import { useLiveScorecard } from '../hooks/useLiveScorecard';
import { Colors } from '../theme/colors';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveScorecard'>;

export const LiveScorecardScreen: React.FC<Props> = ({ route, navigation }) => {
  const { matchId } = route.params;
  const { scorecard, loading, error, wsConnected, reload } = useLiveScorecard(matchId);

  if (loading) return <LoadingState message="Connecting to live scorecard..." />;
  if (!scorecard) return <ErrorBanner message={error || 'Scorecard unavailable'} onRetry={reload} />;

  const cur = scorecard.currentInnings;

  return (
    <ScreenContainer onRefresh={reload} refreshing={false}>
      {error ? <ErrorBanner message={error} onRetry={reload} /> : null}
      <Card>
        <View style={styles.row}>
          <Text style={styles.tourney}>
            {scorecard.tournamentName} • Match #{scorecard.matchNumber}
          </Text>
          <Badge
            label={wsConnected ? 'WS LIVE' : scorecard.status.replace('_', ' ')}
            color={wsConnected ? Colors.cricketGreen : Colors.electricBlue}
          />
        </View>
        <Text style={styles.teams}>
          {scorecard.homeTeamName} vs {scorecard.awayTeamName}
        </Text>

        {cur ? (
          <>
            <Text style={styles.scoreHero}>
              {cur.battingTeamShortName} {cur.totalRuns}/{cur.totalWickets}{' '}
              <Text style={styles.overs}>({cur.oversText} ov)</Text>
            </Text>
            <Text style={styles.meta}>
              CRR: {cur.runRate.toFixed(2)}
              {cur.requiredRunRate ? `  •  RRR: ${cur.requiredRunRate.toFixed(2)}` : ''}
              {cur.targetRuns ? `  •  Target: ${cur.targetRuns}` : ''}
            </Text>
            <Text style={styles.meta}>
              Striker: {cur.currentStrikerName || '-'} | Non-Striker: {cur.currentNonStrikerName || '-'}
            </Text>
            <Text style={styles.meta}>Bowler: {cur.currentBowlerName || '-'}</Text>
            {cur.lastBall ? (
              <Text style={styles.lastBall}>
                Last Ball: {cur.lastBall.label} ({cur.lastBall.totalRuns} runs)
              </Text>
            ) : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              {cur.recentDeliveries.slice(-12).map((d) => (
                <View key={d.id} style={styles.ball}>
                  <Text style={styles.ballText}>{d.label}</Text>
                </View>
              ))}
            </ScrollView>
          </>
        ) : (
          <Text style={styles.meta}>Match has not started yet.</Text>
        )}

        {scorecard.resultSummary ? <Text style={styles.result}>{scorecard.resultSummary}</Text> : null}
      </Card>

      {cur ? <ScorecardTables innings={cur} /> : null}

      <Button
        title="View Full Match Scorecard"
        onPress={() => navigation.navigate('FullMatchScorecard', { matchId })}
        variant="outline"
        style={{ marginTop: 14 }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  tourney: { color: Colors.skyBlue, fontSize: 12, fontWeight: '700' },
  teams: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800' },
  scoreHero: { color: Colors.textPrimary, fontSize: 32, fontWeight: '900', marginVertical: 6 },
  overs: { fontSize: 16, color: Colors.textSecondary },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
  lastBall: { color: Colors.cricketGreen, fontSize: 12, fontWeight: '700', marginTop: 4 },
  ball: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    paddingHorizontal: 5,
  },
  ballText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '800' },
  result: { color: Colors.cricketGreen, fontSize: 15, fontWeight: '800', marginTop: 8 },
});
