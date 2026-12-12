import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Match } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

export const MatchHistoryScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'MatchHistory'>>();
  const tournamentId = route.params?.tournamentId;
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await matchApi.history({ tournamentId, page: 0, size: 40 });
      setMatches(res.content);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load match history'));
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {matches.length === 0 ? (
        <EmptyState title="No completed matches yet" subtitle="Completed matches and full scorecards appear here." />
      ) : (
        matches.map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => navigation.navigate('FullMatchScorecard', { matchId: m.id })}
          >
            <Card>
              <View style={styles.row}>
                <Text style={styles.meta}>
                  {m.tournamentName} • Match #{m.matchNumber}
                </Text>
                <Badge label={m.status.replace('_', ' ')} color={Colors.cricketGreen} />
              </View>
              <Text style={styles.teams}>
                {m.homeTeam?.name ?? 'Team A'} vs {m.awayTeam?.name ?? 'Team B'}
              </Text>
              {m.resultSummary ? <Text style={styles.result}>{m.resultSummary}</Text> : null}
              <Text style={styles.meta}>
                {m.matchDate || ''} • {m.venue}
              </Text>
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  teams: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  result: { color: Colors.cricketGreen, fontSize: 13, fontWeight: '700', marginBottom: 4 },
  meta: { color: Colors.textMuted, fontSize: 12 },
});
