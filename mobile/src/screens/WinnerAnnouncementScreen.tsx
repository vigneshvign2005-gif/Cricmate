import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Tournament } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'WinnerAnnouncement'>;

export const WinnerAnnouncementScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .get(tournamentId)
      .then(setTournament)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <LoadingState />;
  if (!tournament) return <ErrorBanner message={error || 'Tournament not found'} />;

  return (
    <ScreenContainer>
      <Card style={styles.heroCard}>
        <Text style={styles.trophy}>🏆 CHAMPIONS</Text>
        <Text style={styles.winnerName}>{tournament.winnerTeamName || 'Pending Final'}</Text>
        <Text style={styles.tourneyName}>{tournament.name}</Text>
        {tournament.runnerUpTeamName ? (
          <Text style={styles.runnerUp}>Runner-Up: {tournament.runnerUpTeamName}</Text>
        ) : null}
        {tournament.playerOfTournamentName ? (
          <Text style={styles.pot}>Player of the Tournament: {tournament.playerOfTournamentName}</Text>
        ) : null}
      </Card>

      <Text style={styles.sectionTitle}>Tournament Awards</Text>
      {tournament.awards.map((a) => (
        <Card key={a.id}>
          <View style={styles.row}>
            <Badge label={a.awardType.replace(/_/g, ' ')} color={Colors.warning} />
            {a.statValue ? <Text style={styles.stat}>{a.statValue}</Text> : null}
          </View>
          <Text style={styles.awardHolder}>{a.playerName || a.teamName}</Text>
          {a.notes ? <Text style={styles.notes}>{a.notes}</Text> : null}
        </Card>
      ))}

      <Button
        title="View Points Table"
        onPress={() => navigation.navigate('PointsTable', { tournamentId })}
        variant="outline"
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  heroCard: { alignItems: 'center', paddingVertical: 24, borderColor: Colors.cricketGreen, borderWidth: 1.5 },
  trophy: { color: Colors.warning, fontSize: 16, fontWeight: '900', letterSpacing: 1.5 },
  winnerName: { color: Colors.textPrimary, fontSize: 28, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  tourneyName: { color: Colors.skyBlue, fontSize: 14, fontWeight: '700', marginTop: 4 },
  runnerUp: { color: Colors.textSecondary, fontSize: 13, marginTop: 10 },
  pot: { color: Colors.cricketGreen, fontSize: 14, fontWeight: '800', marginTop: 6 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  stat: { color: Colors.cricketGreen, fontWeight: '800', fontSize: 13 },
  awardHolder: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  notes: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
});
