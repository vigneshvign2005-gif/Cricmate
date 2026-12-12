import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { playerApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { Player, PlayerCareerStats } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PlayerProfile'>;

export const PlayerProfileScreen: React.FC<Props> = ({ route }) => {
  const { playerId } = route.params;
  const [player, setPlayer] = useState<Player | null>(null);
  const [stats, setStats] = useState<PlayerCareerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([playerApi.get(playerId), playerApi.stats(playerId)])
      .then(([p, s]) => {
        setPlayer(p);
        setStats(s);
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [playerId]);

  if (loading) return <LoadingState />;
  if (!player) return <ErrorBanner message={error || 'Player not found'} />;

  return (
    <ScreenContainer>
      <Card>
        <View style={styles.row}>
          <Text style={styles.name}>
            {player.jerseyNumber ? `#${player.jerseyNumber} ` : ''}
            {player.fullName}
          </Text>
          <Badge label={player.playerRole.replace('_', ' ')} color={Colors.cricketGreen} />
        </View>
        <Text style={styles.meta}>Team: {player.currentTeamName || 'Unassigned'}</Text>
        <Text style={styles.meta}>Batting: {player.battingStyle.replace('_', ' ')}</Text>
        {player.bowlingStyle ? <Text style={styles.meta}>Bowling: {player.bowlingStyle}</Text> : null}
      </Card>

      {stats ? (
        <>
          <Card>
            <Text style={styles.section}>Career Batting Statistics</Text>
            <View style={styles.statGrid}>
              <StatBox label="Matches" value={String(stats.batting.matches)} />
              <StatBox label="Innings" value={String(stats.batting.innings)} />
              <StatBox label="Runs" value={String(stats.batting.runs)} />
              <StatBox
                label="HS"
                value={`${stats.batting.highestScore}${stats.batting.highestNotOut ? '*' : ''}`}
              />
              <StatBox label="Average" value={stats.batting.average.toFixed(2)} />
              <StatBox label="SR" value={stats.batting.strikeRate.toFixed(1)} />
              <StatBox label="50s / 100s" value={`${stats.batting.fifties}/${stats.batting.hundreds}`} />
              <StatBox label="4s / 6s" value={`${stats.batting.fours}/${stats.batting.sixes}`} />
            </View>
          </Card>

          <Card>
            <Text style={styles.section}>Career Bowling Statistics</Text>
            <View style={styles.statGrid}>
              <StatBox label="Overs" value={stats.bowling.overs} />
              <StatBox label="Wickets" value={String(stats.bowling.wickets)} />
              <StatBox label="Runs" value={String(stats.bowling.runsConceded)} />
              <StatBox label="Best" value={stats.bowling.bestBowling} />
              <StatBox label="Economy" value={stats.bowling.economy.toFixed(2)} />
              <StatBox label="Maidens" value={String(stats.bowling.maidens)} />
            </View>
          </Card>
        </>
      ) : null}
    </ScreenContainer>
  );
};

const StatBox: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.statBox}>
    <Text style={styles.statVal}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800' },
  meta: { color: Colors.textMuted, fontSize: 13, marginTop: 3 },
  section: { color: Colors.skyBlue, fontSize: 15, fontWeight: '800', marginBottom: 10 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: {
    width: '22%',
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
  },
  statVal: { color: Colors.textPrimary, fontWeight: '800', fontSize: 15 },
  statLabel: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
});
