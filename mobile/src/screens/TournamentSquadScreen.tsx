import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { SquadPlayer } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TournamentSquad'>;

export const TournamentSquadScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId, teamId, teamName } = route.params;
  const [squad, setSquad] = useState<SquadPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .getSquad(tournamentId, teamId)
      .then(setSquad)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId, teamId]);

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      <Text style={styles.title}>{teamName} — Tournament Squad ({squad.length})</Text>
      {squad.length === 0 ? (
        <EmptyState title="No eligible squad members" />
      ) : (
        squad.map((p) => (
          <TouchableOpacity
            key={p.squadId}
            onPress={() => navigation.navigate('PlayerProfile', { playerId: p.playerId })}
          >
            <Card>
              <View style={styles.row}>
                <Text style={styles.name}>
                  {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}
                  {p.playerName}
                </Text>
                <Badge label={p.playerRole.replace('_', ' ')} color={Colors.cricketGreen} />
              </View>
              <Text style={styles.meta}>
                {p.battingStyle.replace('_', ' ')} {p.bowlingStyle ? `• ${p.bowlingStyle}` : ''}
              </Text>
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 4 },
});
