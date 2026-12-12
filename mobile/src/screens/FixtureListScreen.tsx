import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Match } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'FixtureList'>;

export const FixtureListScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [fixtures, setFixtures] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setFixtures(await tournamentApi.listFixtures(tournamentId));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fixtures'));
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {fixtures.length === 0 ? (
        <EmptyState title="No fixtures scheduled" subtitle="Approve at least 2 teams and generate fixtures." />
      ) : (
        fixtures.map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => navigation.navigate('FixtureDetails', { matchId: m.id })}
          >
            <Card>
              <View style={styles.row}>
                <Text style={styles.round}>
                  Match #{m.matchNumber} • {m.roundName} {m.groupName ? `(${m.groupName})` : ''}
                </Text>
                <Badge
                  label={m.status.replace('_', ' ')}
                  color={
                    m.status === 'COMPLETED'
                      ? Colors.cricketGreen
                      : m.status === 'IN_PROGRESS'
                      ? Colors.warning
                      : Colors.electricBlue
                  }
                />
              </View>
              <Text style={styles.teams}>
                {m.homeTeam?.name ?? 'Winner TBD'} vs {m.awayTeam?.name ?? 'Winner TBD'}
              </Text>
              <Text style={styles.meta}>
                {m.matchDate || 'Date TBD'} {m.matchTime ? `at ${m.matchTime}` : ''} • {m.venue}
              </Text>
              {m.resultSummary ? <Text style={styles.result}>{m.resultSummary}</Text> : null}
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  round: { color: Colors.skyBlue, fontSize: 12, fontWeight: '700' },
  teams: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  meta: { color: Colors.textMuted, fontSize: 12 },
  result: { color: Colors.cricketGreen, fontSize: 13, fontWeight: '700', marginTop: 6 },
});
