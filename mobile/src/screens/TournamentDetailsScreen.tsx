import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Badge, Button, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { Tournament } from '../types/api';
import { extractApiError, formatFormatLabel, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'TournamentDetails'>;

export const TournamentDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const user = useAuthStore((s) => s.user);
  const [t, setT] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setT(await tournamentApi.get(tournamentId));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load tournament'));
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) return <LoadingState />;
  if (!t) return <ErrorBanner message={error || 'Tournament not found'} onRetry={load} />;

  const isOrganizer =
    hasAnyRole(user?.roles, ['ROLE_ADMIN']) ||
    (hasAnyRole(user?.roles, ['ROLE_ORGANIZER']) && t.organizerUserId === user?.id);
  const canRegisterTeam = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER']);

  const handleGenerateFixtures = async () => {
    setActionBusy(true);
    try {
      const matches = await tournamentApi.generateFixtures(t.id);
      Alert.alert('Fixtures Generated', `${matches.length} fixtures created from approved teams.`);
      await load();
      navigation.navigate('FixtureList', { tournamentId: t.id });
    } catch (err) {
      Alert.alert('Cannot Generate Fixtures', extractApiError(err));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      <Card>
        <View style={styles.row}>
          <Text style={styles.title}>{t.name}</Text>
          <Badge label={t.status.replace('_', ' ')} color={Colors.cricketGreen} />
        </View>
        {t.description ? <Text style={styles.desc}>{t.description}</Text> : null}
        <Text style={styles.meta}>Format: {formatFormatLabel(t.format)}</Text>
        <Text style={styles.meta}>
          Overs: {t.oversPerInnings} • Max Teams: {t.maxTeams} • Squad: {t.minSquadSize}-{t.maxSquadSize}
        </Text>
        <Text style={styles.meta}>Venue: {t.venue}</Text>
        <Text style={styles.meta}>
          Dates: {t.startDate} to {t.endDate} (Reg Deadline: {t.registrationDeadline})
        </Text>
        <Text style={styles.meta}>
          Points: W {t.pointsWin} • T {t.pointsTie} • NR {t.pointsNoResult} • L {t.pointsLoss}
        </Text>
      </Card>

      {t.status === 'COMPLETED' && t.winnerTeamName ? (
        <Button
          title={`🏆 Winner Announcement: ${t.winnerTeamName}`}
          onPress={() => navigation.navigate('WinnerAnnouncement', { tournamentId: t.id })}
          variant="success"
          style={{ marginBottom: 10 }}
        />
      ) : null}

      <View style={styles.btnGrid}>
        {canRegisterTeam && t.status === 'REGISTRATION_OPEN' ? (
          <Button
            title="Register Team"
            onPress={() => navigation.navigate('RegisterTeam', { tournamentId: t.id })}
            variant="success"
            style={styles.gridBtn}
          />
        ) : null}
        <Button
          title="Registered Teams"
          onPress={() => navigation.navigate('RegisteredTeams', { tournamentId: t.id })}
          style={styles.gridBtn}
        />
        <Button
          title="Fixtures & Schedule"
          onPress={() => navigation.navigate('FixtureList', { tournamentId: t.id })}
          style={styles.gridBtn}
        />
        <Button
          title="Points Table"
          onPress={() => navigation.navigate('PointsTable', { tournamentId: t.id })}
          style={styles.gridBtn}
        />
        <Button
          title="Leaderboards"
          onPress={() => navigation.navigate('PlayerLeaderboard', { tournamentId: t.id })}
          style={styles.gridBtn}
        />
        <Button
          title="Semi-Finals"
          onPress={() => navigation.navigate('SemiFinal', { tournamentId: t.id })}
          variant="outline"
          style={styles.gridBtn}
        />
        <Button
          title="Final"
          onPress={() => navigation.navigate('Final', { tournamentId: t.id })}
          variant="outline"
          style={styles.gridBtn}
        />
        <Button
          title="Match History"
          onPress={() => navigation.navigate('MatchHistory', { tournamentId: t.id })}
          variant="outline"
          style={styles.gridBtn}
        />
      </View>

      {isOrganizer ? (
        <Card style={{ marginTop: 8 }}>
          <Text style={styles.orgTitle}>Organizer Controls</Text>
          {t.status === 'REGISTRATION_OPEN' ? (
            <Button
              title="Close Registrations"
              onPress={async () => {
                await tournamentApi.closeRegistration(t.id);
                load();
              }}
              variant="outline"
              style={{ marginBottom: 10 }}
            />
          ) : t.status === 'DRAFT' || t.status === 'REGISTRATION_CLOSED' ? (
            <Button
              title="Open Registrations"
              onPress={async () => {
                await tournamentApi.openRegistration(t.id);
                load();
              }}
              variant="outline"
              style={{ marginBottom: 10 }}
            />
          ) : null}
          <Button
            title="Generate Fixtures from Approved Teams"
            onPress={handleGenerateFixtures}
            loading={actionBusy}
            variant="success"
          />
        </Card>
      ) : null}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800', flex: 1, marginRight: 8 },
  desc: { color: Colors.textSecondary, fontSize: 13, marginBottom: 8 },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
  btnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridBtn: { width: '48%' },
  orgTitle: { color: Colors.skyBlue, fontWeight: '800', fontSize: 15, marginBottom: 10 },
});
