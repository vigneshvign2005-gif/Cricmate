import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { teamApi, tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { EligiblePreview, TeamSummary } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'RegisterTeam'>;

export const RegisterTeamScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [preview, setPreview] = useState<EligiblePreview | null>(null);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    teamApi
      .list({ mine: false, page: 0, size: 50 })
      .then((res) => setTeams(res.content))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectTeam = async (teamId: number) => {
    setSelectedTeamId(teamId);
    setError(null);
    try {
      const prev = await tournamentApi.eligiblePreview(tournamentId, teamId);
      setPreview(prev);
      // Automatically select all existing registered team players (up to maxSquadSize)
      setSelectedPlayerIds(prev.existingTeamPlayers.slice(0, prev.maxSquadSize).map((p) => p.id));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load team players'));
    }
  };

  const togglePlayer = (playerId: number) => {
    setSelectedPlayerIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const handleSubmit = async () => {
    if (!selectedTeamId || !preview) return;
    if (selectedPlayerIds.length < preview.minSquadSize || selectedPlayerIds.length > preview.maxSquadSize) {
      setError(`Select between ${preview.minSquadSize} and ${preview.maxSquadSize} players.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await tournamentApi.registerTeam(tournamentId, {
        teamId: selectedTeamId,
        playerIds: selectedPlayerIds,
      });
      Alert.alert(
        'Registration Submitted',
        `${preview.teamName} and ${selectedPlayerIds.length} existing players submitted for organizer approval.`
      );
      navigation.replace('RegisteredTeams', { tournamentId });
    } catch (err) {
      setError(extractApiError(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      <Text style={styles.sectionTitle}>1. Choose Your Registered Team</Text>
      {teams.length === 0 ? (
        <EmptyState title="No teams available" subtitle="Create a team and add players first." />
      ) : (
        teams.map((t) => (
          <TouchableOpacity key={t.id} onPress={() => handleSelectTeam(t.id)}>
            <Card style={selectedTeamId === t.id ? styles.selectedCard : undefined}>
              <View style={styles.row}>
                <Text style={styles.teamName}>{t.name}</Text>
                <Badge label={`${t.playerCount} Players`} color={Colors.cricketGreen} />
              </View>
              <Text style={styles.meta}>{t.city}</Text>
            </Card>
          </TouchableOpacity>
        ))
      )}

      {preview ? (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
            2. Confirm Tournament Squad ({selectedPlayerIds.length} / {preview.maxSquadSize})
          </Text>
          <Text style={styles.helperText}>
            Existing players loaded directly from MySQL (min {preview.minSquadSize} required).
          </Text>
          {preview.existingTeamPlayers.map((p) => {
            const active = selectedPlayerIds.includes(p.id);
            return (
              <TouchableOpacity key={p.id} onPress={() => togglePlayer(p.id)}>
                <Card style={active ? styles.selectedCard : undefined}>
                  <View style={styles.row}>
                    <Text style={styles.playerName}>
                      {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}
                      {p.fullName}
                    </Text>
                    <Badge
                      label={active ? 'SELECTED' : 'EXCLUDED'}
                      color={active ? Colors.cricketGreen : Colors.textMuted}
                    />
                  </View>
                  <Text style={styles.meta}>{p.playerRole.replace('_', ' ')}</Text>
                </Card>
              </TouchableOpacity>
            );
          })}
          <Button
            title={`Submit ${preview.teamName} (${selectedPlayerIds.length} Players)`}
            onPress={handleSubmit}
            loading={submitting}
            variant="success"
          />
        </>
      ) : null}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  sectionTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  helperText: { color: Colors.textMuted, fontSize: 12, marginBottom: 10 },
  selectedCard: { borderColor: Colors.cricketGreen, borderWidth: 1.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  teamName: { color: Colors.textPrimary, fontSize: 15, fontWeight: '800' },
  playerName: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
});
