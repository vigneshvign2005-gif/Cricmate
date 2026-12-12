import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, EmptyState, ErrorBanner, InputField, LoadingState, ScreenContainer } from '../components/UI';
import { teamApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { TeamSummary } from '../types/api';
import { extractApiError, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

export const TeamListScreen: React.FC = () => {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [search, setSearch] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await teamApi.list({ search: search || undefined, mine: mineOnly, page: 0, size: 50 });
      setTeams(res.content);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load teams'));
    } finally {
      setLoading(false);
    }
  }, [search, mineOnly]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const canCreate = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER']);

  return (
    <ScreenContainer>
      {canCreate ? (
        <Button
          title="+ Create New Team"
          onPress={() => nav.navigate('CreateTeam')}
          variant="success"
          style={{ marginBottom: 12 }}
        />
      ) : null}

      <InputField
        label="Search Teams"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by team name..."
      />

      <View style={styles.filterRow}>
        <TouchableOpacity
          onPress={() => setMineOnly(false)}
          style={[styles.filterChip, !mineOnly && styles.filterActive]}
        >
          <Text style={styles.filterText}>All Teams</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMineOnly(true)}
          style={[styles.filterChip, mineOnly && styles.filterActive]}
        >
          <Text style={styles.filterText}>My Teams</Text>
        </TouchableOpacity>
      </View>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {loading ? (
        <LoadingState />
      ) : teams.length === 0 ? (
        <EmptyState title="No teams found" subtitle="Create a cricket team and register players." />
      ) : (
        teams.map((t) => (
          <TouchableOpacity
            key={t.id}
            onPress={() => nav.navigate('TeamDetails', { teamId: t.id })}
          >
            <Card>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.teamName}>{t.name}</Text>
                  <Text style={styles.meta}>
                    {t.city} {t.homeGround ? `• ${t.homeGround}` : ''}
                  </Text>
                  <Text style={styles.meta}>Manager: {t.managerName}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={t.shortName} color={Colors.electricBlue} />
                  <Text style={styles.countText}>{t.playerCount} Players</Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bgCard,
  },
  filterActive: { borderColor: Colors.electricBlue, backgroundColor: '#1E90FF22' },
  filterText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  teamName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
  countText: { color: Colors.cricketGreen, fontSize: 12, fontWeight: '700' },
});
