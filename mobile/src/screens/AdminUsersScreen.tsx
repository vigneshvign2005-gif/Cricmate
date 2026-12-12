import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Badge, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { userApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { RoleName, User } from '../types/api';
import { extractApiError, formatRoleLabel } from '../utils/formatters';

const ALL_ROLES: RoleName[] = ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_SCORER', 'ROLE_VIEWER'];

export const AdminUsersScreen: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await userApi.listUsers(0, 50);
      setUsers(res.content);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRole = async (u: User, role: RoleName) => {
    const has = u.roles.includes(role);
    const next = has ? u.roles.filter((r) => r !== role) : [...u.roles, role];
    if (next.length === 0) {
      Alert.alert('Validation', 'User must retain at least one role');
      return;
    }
    try {
      await userApi.assignRoles(u.id, next);
      await load();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    }
  };

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {users.map((u) => (
        <Card key={u.id}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.name}>{u.fullName}</Text>
              <Text style={styles.email}>{u.email}</Text>
            </View>
            <Badge label={u.active ? 'ACTIVE' : 'DISABLED'} color={u.active ? Colors.cricketGreen : Colors.danger} />
          </View>
          <View style={styles.roleRow}>
            {ALL_ROLES.map((r) => {
              const selected = u.roles.includes(r);
              return (
                <TouchableOpacity
                  key={r}
                  onPress={() => toggleRole(u, r)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {formatRoleLabel(r)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  name: { color: Colors.textPrimary, fontWeight: '700', fontSize: 15 },
  email: { color: Colors.textMuted, fontSize: 12 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: Colors.bgSecondary,
  },
  chipActive: { borderColor: Colors.electricBlue, backgroundColor: '#1E90FF22' },
  chipText: { color: Colors.textMuted, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: Colors.skyBlue },
});
