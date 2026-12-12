import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Match, TossDecision } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TossSelection'>;

export const TossSelectionScreen: React.FC<Props> = ({ route, navigation }) => {
  const { matchId } = route.params;
  const [match, setMatch] = useState<Match | null>(null);
  const [winnerTeamId, setWinnerTeamId] = useState<number | null>(null);
  const [decision, setDecision] = useState<TossDecision>('BAT');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    matchApi
      .get(matchId)
      .then((m) => {
        setMatch(m);
        setWinnerTeamId(m.tossWinnerTeamId || m.homeTeam?.id || null);
        if (m.tossDecision) setDecision(m.tossDecision);
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [matchId]);

  if (loading) return <LoadingState />;
  if (!match || !match.homeTeam || !match.awayTeam) {
    return <ErrorBanner message={error || 'Match details unavailable'} />;
  }

  const handleConfirm = async () => {
    if (!winnerTeamId) return;
    setSaving(true);
    setError(null);
    try {
      await matchApi.recordToss(matchId, {
        tossWinnerTeamId: winnerTeamId,
        tossDecision: decision,
      });
      navigation.replace('LiveScoring', { matchId });
    } catch (err) {
      setError(extractApiError(err, 'Failed to record toss'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      <Card>
        <Text style={styles.title}>Who won the toss?</Text>
        <View style={styles.row}>
          {[match.homeTeam, match.awayTeam].map((team) => (
            <TouchableOpacity
              key={team.id}
              onPress={() => setWinnerTeamId(team.id)}
              style={[styles.choice, winnerTeamId === team.id && styles.choiceActive]}
            >
              <Text style={styles.choiceText}>{team.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.title, { marginTop: 18 }]}>Elected to</Text>
        <View style={styles.row}>
          {(['BAT', 'BOWL'] as TossDecision[]).map((d) => (
            <TouchableOpacity
              key={d}
              onPress={() => setDecision(d)}
              style={[styles.choice, decision === d && styles.choiceActive]}
            >
              <Text style={styles.choiceText}>{d === 'BAT' ? 'Bat First' : 'Bowl First'}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Confirm Toss & Go to Scoring"
          onPress={handleConfirm}
          loading={saving}
          variant="success"
          style={{ marginTop: 18 }}
        />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: Colors.bgSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  choiceActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  choiceText: { color: Colors.textPrimary, fontWeight: '700', textAlign: 'center' },
});
