import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { playerApi, teamApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { TeamDetail } from '../types/api';
import { confirmAction, showAlert } from '../utils/alerts';
import { extractApiError, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TeamDetails'>;

export const TeamDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { teamId } = route.params;
  const user = useAuthStore((s) => s.user);
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setTeam(await teamApi.get(teamId));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load team'));
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) return <LoadingState />;
  if (!team) return <ErrorBanner message={error || 'Team not found'} onRetry={load} />;

  const canManage =
    hasAnyRole(user?.roles, ['ROLE_ADMIN']) || team.managerUserId === user?.id;

  const setCaptain = async (playerId: number) => {
    try {
      const updated = await teamApi.assignLeadership(team.id, {
        captainPlayerId: playerId,
        viceCaptainPlayerId: team.viceCaptainPlayerId === playerId ? undefined : team.viceCaptainPlayerId,
      });
      setTeam(updated);
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const setViceCaptain = async (playerId: number) => {
    try {
      const updated = await teamApi.assignLeadership(team.id, {
        captainPlayerId: team.captainPlayerId === playerId ? undefined : team.captainPlayerId,
        viceCaptainPlayerId: playerId,
      });
      setTeam(updated);
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const removePlayer = (playerId: number, playerName: string) => {
    confirmAction(
      'Remove Player',
      `Remove ${playerName} from current squad? Historical match records will be preserved.`,
      async () => {
        try {
          await playerApi.removeFromTeam(playerId);
          await load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      }
    );
  };

  const handleDeleteTeam = () => {
    confirmAction(
      'Deactivate Team',
      `Deactivate ${team.name}? Historical matches and tournament records remain intact.`,
      async () => {
        try {
          await teamApi.delete(team.id);
          navigation.goBack();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      }
    );
  };

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>{team.name}</Text>
          <Badge label={team.shortName} color={Colors.electricBlue} />
        </View>
        <Text style={styles.meta}>City: {team.city}</Text>
        {team.homeGround ? <Text style={styles.meta}>Home Ground: {team.homeGround}</Text> : null}
        <Text style={styles.meta}>Manager: {team.managerName}</Text>
        <Text style={[styles.meta, { color: Colors.cricketGreen, fontWeight: '700', marginTop: 6 }]}>
          Registered Squad: {team.players.length} Players
        </Text>
      </Card>

      {canManage ? (
        <View style={styles.actionRow}>
          <Button
            title="+ Add Player"
            onPress={() => navigation.navigate('AddPlayer', { teamId: team.id })}
            variant="success"
            style={{ flex: 1 }}
          />
          <Button
            title="Deactivate"
            onPress={handleDeleteTeam}
            variant="danger"
            style={{ flex: 0.7 }}
          />
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Squad Roster</Text>
      {team.players.length === 0 ? (
        <EmptyState title="No players added yet" subtitle="Add players so they are automatically available in tournaments." />
      ) : (
        team.players.map((p) => (
          <Card key={p.id}>
            <TouchableOpacity onPress={() => navigation.navigate('PlayerProfile', { playerId: p.id })}>
              <View style={styles.rowBetween}>
                <Text style={styles.playerName}>
                  {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}
                  {p.fullName}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {p.captain ? <Badge label="C" color={Colors.warning} /> : null}
                  {p.viceCaptain ? <Badge label="VC" color={Colors.skyBlue} /> : null}
                  <Badge label={p.playerRole.replace('_', ' ')} color={Colors.cricketGreen} />
                </View>
              </View>
              <Text style={styles.meta}>
                {p.battingStyle.replace('_', ' ')} {p.bowlingStyle ? `• ${p.bowlingStyle}` : ''}
              </Text>
            </TouchableOpacity>

            {canManage ? (
              <View style={styles.playerActions}>
                <TouchableOpacity onPress={() => navigation.navigate('EditPlayer', { playerId: p.id, teamId: team.id })}>
                  <Text style={styles.actionLink}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setCaptain(p.id)}>
                  <Text style={styles.actionLink}>Set C</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setViceCaptain(p.id)}>
                  <Text style={styles.actionLink}>Set VC</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removePlayer(p.id, p.fullName)}>
                  <Text style={[styles.actionLink, { color: Colors.danger }]}>Remove</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800' },
  meta: { color: Colors.textMuted, fontSize: 13, marginTop: 3 },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 10 },
  playerName: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  playerActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionLink: { color: Colors.skyBlue, fontSize: 12, fontWeight: '700' },
});
