import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Badge, Button, Card, ErrorBanner, InputField, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { Match } from '../types/api';
import { confirmAction, showAlert } from '../utils/alerts';
import { extractApiError, hasAnyRole } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'FixtureDetails'>;

export const FixtureDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { matchId } = route.params;
  const user = useAuthStore((s) => s.user);
  const [match, setMatch] = useState<Match | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const m = await matchApi.get(matchId);
      setMatch(m);
      setNewDate(m.matchDate || '');
      setNewTime(m.matchTime || '14:00:00');
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fixture'));
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) return <LoadingState />;
  if (!match) return <ErrorBanner message={error || 'Match not found'} onRetry={load} />;

  const canScore = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER']);
  const canSelectXi = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_SCORER', 'ROLE_TEAM_MANAGER']);
  const isOrganizer = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_ORGANIZER']);

  const handleReschedule = async () => {
    try {
      await matchApi.reschedule(match.id, { matchDate: newDate, matchTime: newTime });
      showAlert('Rescheduled', 'Match schedule updated');
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      <Card>
        <View style={styles.row}>
          <Text style={styles.meta}>
            {match.tournamentName} • Match #{match.matchNumber}
          </Text>
          <Badge label={match.status.replace('_', ' ')} color={Colors.electricBlue} />
        </View>
        <Text style={styles.title}>
          {match.homeTeam?.name ?? 'TBD'} vs {match.awayTeam?.name ?? 'TBD'}
        </Text>
        <Text style={styles.meta}>
          {match.roundName} • {match.oversPerInnings} Overs • {match.venue}
        </Text>
        <Text style={styles.meta}>
          Schedule: {match.matchDate || 'TBD'} {match.matchTime || ''}
        </Text>
        <Text style={styles.meta}>
          Playing XI Set: {match.homeLineup.length}/{match.playingXiSize} vs {match.awayLineup.length}/{match.playingXiSize}
        </Text>
        {match.resultSummary ? <Text style={styles.result}>{match.resultSummary}</Text> : null}
      </Card>

      {match.homeTeam && match.awayTeam ? (
        <View style={{ gap: 10 }}>
          {canSelectXi && (match.status === 'SCHEDULED' || match.status === 'LINEUP_SET') ? (
            <Button
              title="Select Playing XI"
              onPress={() => navigation.navigate('PlayingXISelection', { matchId: match.id })}
            />
          ) : null}

          {canScore && (match.status === 'LINEUP_SET' || match.status === 'TOSS_DONE') ? (
            <Button
              title="Record Toss & Start Match"
              onPress={() => navigation.navigate('TossSelection', { matchId: match.id })}
              variant="success"
            />
          ) : null}

          {canScore &&
          (match.status === 'TOSS_DONE' ||
            match.status === 'IN_PROGRESS' ||
            match.status === 'INNINGS_BREAK') ? (
            <Button
              title="Open Live Scoring Console"
              onPress={() => navigation.navigate('LiveScoring', { matchId: match.id })}
              variant="success"
            />
          ) : null}

          <Button
            title="View Live Scorecard"
            onPress={() => navigation.navigate('LiveScorecard', { matchId: match.id })}
            variant="outline"
          />

          <Button
            title="Full Match Scorecard"
            onPress={() => navigation.navigate('FullMatchScorecard', { matchId: match.id })}
            variant="outline"
          />
        </View>
      ) : (
        <Card>
          <Text style={styles.meta}>
            Participants will be populated automatically once previous-round knockout/group matches finish.
          </Text>
        </Card>
      )}

      {isOrganizer && match.status !== 'COMPLETED' && match.status !== 'IN_PROGRESS' ? (
        <Card style={{ marginTop: 14 }}>
          <Text style={styles.sectionTitle}>Organizer Schedule Controls</Text>
          <InputField label="Match Date (YYYY-MM-DD)" value={newDate} onChangeText={setNewDate} />
          <InputField label="Match Time (HH:MM:SS)" value={newTime} onChangeText={setNewTime} />
          <Button title="Reschedule Match" onPress={handleReschedule} style={{ marginBottom: 8 }} />
          <Button
            title="Cancel Match"
            variant="danger"
            onPress={() =>
              confirmAction('Cancel Match', 'Are you sure you want to cancel this match?', async () => {
                await matchApi.cancel(match.id);
                load();
              })
            }
          />
        </Card>
      ) : null}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { color: Colors.textPrimary, fontSize: 19, fontWeight: '800', marginBottom: 6 },
  meta: { color: Colors.textMuted, fontSize: 13, marginTop: 3 },
  result: { color: Colors.cricketGreen, fontSize: 14, fontWeight: '800', marginTop: 8 },
  sectionTitle: { color: Colors.skyBlue, fontWeight: '800', fontSize: 15, marginBottom: 10 },
});
