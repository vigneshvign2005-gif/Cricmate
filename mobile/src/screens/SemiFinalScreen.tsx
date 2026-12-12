import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Match } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SemiFinal'>;

export const SemiFinalScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .listFixtures(tournamentId)
      .then((all) => setMatches(all.filter((m) => m.roundName.includes('SEMI_FINAL'))))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      {matches.length === 0 ? (
        <EmptyState title="No Semi-Final fixtures" subtitle="Semi-Finals appear for knockout or multi-group tournaments." />
      ) : (
        matches.map((m) => (
          <TouchableOpacity key={m.id} onPress={() => navigation.navigate('FixtureDetails', { matchId: m.id })}>
            <Card>
              <View style={styles.row}>
                <Text style={styles.round}>Semi-Final • Match #{m.matchNumber}</Text>
                <Badge label={m.status.replace('_', ' ')} color={Colors.electricBlue} />
              </View>
              <Text style={styles.teams}>
                {m.homeTeam?.name ?? 'Qualifier TBD'} vs {m.awayTeam?.name ?? 'Qualifier TBD'}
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
  teams: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800' },
  result: { color: Colors.cricketGreen, fontSize: 13, fontWeight: '700', marginTop: 6 },
});
