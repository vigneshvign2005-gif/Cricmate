import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Match } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Final'>;

export const FinalScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [finals, setFinals] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .listFixtures(tournamentId)
      .then((all) => setFinals(all.filter((m) => m.roundName === 'FINAL')))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      {finals.length === 0 ? (
        <EmptyState title="No Final match scheduled" subtitle="Knockout or Group+Knockout formats schedule a Final." />
      ) : (
        finals.map((m) => (
          <Card key={m.id}>
            <TouchableOpacity onPress={() => navigation.navigate('FixtureDetails', { matchId: m.id })}>
              <View style={styles.row}>
                <Text style={styles.round}>CHAMPIONSHIP FINAL • Match #{m.matchNumber}</Text>
                <Badge label={m.status.replace('_', ' ')} color={Colors.warning} />
              </View>
              <Text style={styles.teams}>
                {m.homeTeam?.name ?? 'Semi-Final 1 Winner'} vs {m.awayTeam?.name ?? 'Semi-Final 2 Winner'}
              </Text>
              <Text style={styles.meta}>{m.venue}</Text>
              {m.resultSummary ? <Text style={styles.result}>{m.resultSummary}</Text> : null}
            </TouchableOpacity>

            {m.status === 'COMPLETED' ? (
              <Button
                title="Open Winner Announcement"
                onPress={() => navigation.navigate('WinnerAnnouncement', { tournamentId })}
                variant="success"
                style={{ marginTop: 12 }}
              />
            ) : null}
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  round: { color: Colors.warning, fontSize: 12, fontWeight: '800' },
  teams: { color: Colors.textPrimary, fontSize: 18, fontWeight: '900', marginVertical: 6 },
  meta: { color: Colors.textMuted, fontSize: 12 },
  result: { color: Colors.cricketGreen, fontSize: 14, fontWeight: '800', marginTop: 8 },
});
