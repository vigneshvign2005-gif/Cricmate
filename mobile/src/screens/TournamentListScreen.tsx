import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, EmptyState, ErrorBanner, InputField, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { Tournament } from '../types/api';
import { extractApiError, formatFormatLabel, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

export const TournamentListScreen: React.FC = () => {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const [items, setItems] = useState<Tournament[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await tournamentApi.list({ search: search || undefined, page: 0, size: 50 });
      setItems(res.content);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load tournaments'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const canCreate = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER']);

  return (
    <ScreenContainer>
      {canCreate ? (
        <Button
          title="+ Create Tournament"
          onPress={() => nav.navigate('CreateTournament')}
          variant="success"
          style={{ marginBottom: 12 }}
        />
      ) : null}

      <InputField
        label="Search Tournaments"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by tournament name..."
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState title="No tournaments found" subtitle="Create a tournament to get started." />
      ) : (
        items.map((t) => (
          <TouchableOpacity
            key={t.id}
            onPress={() => nav.navigate('TournamentDetails', { tournamentId: t.id })}
          >
            <Card>
              <View style={styles.row}>
                <Text style={styles.name}>{t.name}</Text>
                <Badge
                  label={t.status.replace('_', ' ')}
                  color={t.status === 'COMPLETED' ? Colors.cricketGreen : Colors.skyBlue}
                />
              </View>
              <Text style={styles.meta}>
                {formatFormatLabel(t.format)} • {t.oversPerInnings} Overs • {t.ballType}
              </Text>
              <Text style={styles.meta}>
                {t.venue} • {t.startDate} to {t.endDate}
              </Text>
              {t.winnerTeamName ? (
                <Text style={styles.winner}>Champion: {t.winnerTeamName}</Text>
              ) : null}
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  name: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', flex: 1, marginRight: 8 },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
  winner: { color: Colors.cricketGreen, fontSize: 13, fontWeight: '800', marginTop: 6 },
});
