import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { ScorecardTables } from '../components/ScorecardTables';
import { matchApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { MatchScorecard, ScoreCorrection } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'FullMatchScorecard'>;

export const FullMatchScorecardScreen: React.FC<Props> = ({ route }) => {
  const { matchId } = route.params;
  const [scorecard, setScorecard] = useState<MatchScorecard | null>(null);
  const [corrections, setCorrections] = useState<ScoreCorrection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    matchApi
      .historyDetail(matchId)
      .then((res) => {
        setScorecard(res.scorecard);
        setCorrections(res.corrections);
      })
      .catch(() =>
        matchApi.getScorecard(matchId).then(setScorecard).catch((err) => setError(extractApiError(err)))
      )
      .finally(() => setLoading(false));
  }, [matchId]);

  if (loading) return <LoadingState />;
  if (!scorecard) return <ErrorBanner message={error || 'Scorecard not found'} />;

  return (
    <ScreenContainer>
      <Card>
        <View style={styles.row}>
          <Text style={styles.meta}>
            {scorecard.tournamentName} • Match #{scorecard.matchNumber}
          </Text>
          <Badge label={scorecard.status.replace('_', ' ')} color={Colors.cricketGreen} />
        </View>
        <Text style={styles.title}>
          {scorecard.homeTeamName} vs {scorecard.awayTeamName}
        </Text>
        <Text style={styles.meta}>{scorecard.venue}</Text>
        {scorecard.resultSummary ? <Text style={styles.result}>{scorecard.resultSummary}</Text> : null}
        {scorecard.playerOfMatchName ? (
          <Text style={styles.potm}>Player of the Match: {scorecard.playerOfMatchName}</Text>
        ) : null}
      </Card>

      {scorecard.innings.length === 0 ? (
        <EmptyState title="No innings recorded yet" />
      ) : (
        scorecard.innings.map((inn) => (
          <View key={inn.inningsId} style={{ marginBottom: 20 }}>
            <ScorecardTables innings={inn} />
          </View>
        ))
      )}

      {corrections.length > 0 ? (
        <Card>
          <Text style={styles.auditTitle}>Audited Score Corrections ({corrections.length})</Text>
          {corrections.map((c) => (
            <Text key={c.id} style={styles.auditRow}>
              • {c.actionType}: {c.reason} (by {c.correctedByName})
            </Text>
          ))}
        </Card>
      ) : null}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  meta: { color: Colors.textMuted, fontSize: 12 },
  result: { color: Colors.cricketGreen, fontSize: 15, fontWeight: '800', marginTop: 8 },
  potm: { color: Colors.warning, fontSize: 13, fontWeight: '700', marginTop: 4 },
  auditTitle: { color: Colors.skyBlue, fontWeight: '800', fontSize: 14, marginBottom: 6 },
  auditRow: { color: Colors.textSecondary, fontSize: 12, marginTop: 3 },
});
