import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi, tournamentApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { Match, Tournament } from '../types/api';
import { extractApiError, formatRoleLabel, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

export const HomeDashboardScreen: React.FC = () => {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const unread = useAuthStore((s) => s.unreadNotifications);
  const [liveMatches, setLiveMatches] = useState<Match[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [mRes, tRes] = await Promise.all([
        matchApi.liveFeed(0, 10),
        tournamentApi.list({ page: 0, size: 5 }),
      ]);
      setLiveMatches(mRes.content);
      setTournaments(tRes.content);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <LoadingState message="Loading CricMate Dashboard..." />;

  const canManageTeam = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER']);
  const canCreateTournament = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER']);
  const isAdmin = hasAnyRole(user?.roles, ['ROLE_ADMIN']);

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        loadData();
      }}
    >
      <View style={styles.heroHeader}>
        <View>
          <Text style={styles.greeting}>Welcome, {user?.fullName}</Text>
          <Text style={styles.roleSub}>
            {user?.roles.map(formatRoleLabel).join(' • ')}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.notifPill}
          onPress={() => nav.navigate('Notifications')}
        >
          <Text style={styles.notifText}>Alerts{unread > 0 ? ` (${unread})` : ''}</Text>
        </TouchableOpacity>
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      <View style={styles.quickGrid}>
        {canManageTeam ? (
          <TouchableOpacity style={styles.quickTile} onPress={() => nav.navigate('CreateTeam')}>
            <Text style={styles.quickTitle}>+ Create Team</Text>
            <Text style={styles.quickSub}>Add club & squad</Text>
          </TouchableOpacity>
        ) : null}
        {canCreateTournament ? (
          <TouchableOpacity style={styles.quickTile} onPress={() => nav.navigate('CreateTournament')}>
            <Text style={styles.quickTitle}>+ New Tournament</Text>
            <Text style={styles.quickSub}>League or Knockout</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={styles.quickTile} onPress={() => nav.navigate('MatchHistory', {})}>
          <Text style={styles.quickTitle}>Match History</Text>
          <Text style={styles.quickSub}>Completed scorecards</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickTile} onPress={() => nav.navigate('UserProfile')}>
          <Text style={styles.quickTitle}>My Profile</Text>
          <Text style={styles.quickSub}>Account & settings</Text>
        </TouchableOpacity>
        {isAdmin ? (
          <TouchableOpacity style={styles.quickTile} onPress={() => nav.navigate('AdminUsers')}>
            <Text style={styles.quickTitle}>Admin Console</Text>
            <Text style={styles.quickSub}>Manage user roles</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>Live & Upcoming Matches</Text>
      {liveMatches.length === 0 ? (
        <EmptyState title="No active matches" subtitle="Generate fixtures inside a tournament to start scoring." />
      ) : (
        liveMatches.map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() =>
              m.status === 'IN_PROGRESS' || m.status === 'INNINGS_BREAK'
                ? nav.navigate('LiveScorecard', { matchId: m.id })
                : nav.navigate('FixtureDetails', { matchId: m.id })
            }
          >
            <Card>
              <View style={styles.rowBetween}>
                <Text style={styles.metaText}>
                  {m.tournamentName} • Match #{m.matchNumber}
                </Text>
                <Badge
                  label={m.status.replace('_', ' ')}
                  color={m.status === 'IN_PROGRESS' ? Colors.cricketGreen : Colors.electricBlue}
                />
              </View>
              <Text style={styles.matchTeams}>
                {m.homeTeam?.name ?? 'TBD'} vs {m.awayTeam?.name ?? 'TBD'}
              </Text>
              <Text style={styles.metaText}>
                {m.roundName} • {m.venue} {m.matchDate ? `• ${m.matchDate}` : ''}
              </Text>
            </Card>
          </TouchableOpacity>
        ))
      )}

      <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Active Tournaments</Text>
      {tournaments.map((t) => (
        <TouchableOpacity
          key={t.id}
          onPress={() => nav.navigate('TournamentDetails', { tournamentId: t.id })}
        >
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.matchTeams}>{t.name}</Text>
              <Badge label={t.status.replace('_', ' ')} color={Colors.skyBlue} />
            </View>
            <Text style={styles.metaText}>
              {t.format.replace(/_/g, ' ')} • {t.oversPerInnings} overs • {t.venue}
            </Text>
          </Card>
        </TouchableOpacity>
      ))}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greeting: { color: Colors.textPrimary, fontSize: 22, fontWeight: '800' },
  roleSub: { color: Colors.cricketGreen, fontSize: 12, fontWeight: '700', marginTop: 2 },
  notifPill: {
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.electricBlue,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  notifText: { color: Colors.skyBlue, fontSize: 12, fontWeight: '700' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  quickTile: {
    width: '48%',
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickTitle: { color: Colors.electricBlue, fontWeight: '800', fontSize: 14 },
  quickSub: { color: Colors.textMuted, fontSize: 12, marginTop: 4 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  matchTeams: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700', marginVertical: 4 },
  metaText: { color: Colors.textMuted, fontSize: 12 },
});
