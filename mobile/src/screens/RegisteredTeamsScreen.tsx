import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { TournamentTeamRegistration } from '../types/api';
import { extractApiError, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'RegisteredTeams'>;

export const RegisteredTeamsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const user = useAuthStore((s) => s.user);
  const [regs, setRegs] = useState<TournamentTeamRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setRegs(await tournamentApi.listTeams(tournamentId));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load registered teams'));
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const canReview = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER']);

  const handleApprove = async (regId: number) => {
    try {
      await tournamentApi.approveRegistration(tournamentId, regId);
      await load();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    }
  };

  const handleReject = async (regId: number) => {
    try {
      await tournamentApi.rejectRegistration(tournamentId, regId, 'Rejected by organizer');
      await load();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    }
  };

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {regs.length === 0 ? (
        <EmptyState title="No teams registered yet" subtitle="Team managers can register their teams here." />
      ) : (
        regs.map((r) => (
          <Card key={r.registrationId}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('TournamentSquad', {
                  tournamentId,
                  teamId: r.teamId,
                  teamName: r.teamName,
                })
              }
            >
              <View style={styles.row}>
                <Text style={styles.name}>{r.teamName}</Text>
                <Badge
                  label={r.status}
                  color={
                    r.status === 'APPROVED'
                      ? Colors.cricketGreen
                      : r.status === 'REJECTED'
                      ? Colors.danger
                      : Colors.warning
                  }
                />
              </View>
              <Text style={styles.meta}>
                {r.teamShortName} • {r.squadCount} Squad Players • Tap to view squad
              </Text>
              {r.groupName ? <Text style={styles.group}>Group: {r.groupName}</Text> : null}
            </TouchableOpacity>

            {canReview && r.status === 'PENDING' ? (
              <View style={styles.actions}>
                <Button
                  title="Approve"
                  onPress={() => handleApprove(r.registrationId)}
                  variant="success"
                  style={{ flex: 1 }}
                />
                <Button
                  title="Reject"
                  onPress={() => handleReject(r.registrationId)}
                  variant="danger"
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  name: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  meta: { color: Colors.textMuted, fontSize: 12 },
  group: { color: Colors.skyBlue, fontSize: 12, fontWeight: '700', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
