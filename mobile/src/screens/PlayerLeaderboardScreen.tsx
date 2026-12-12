import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { TournamentLeaderboard } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PlayerLeaderboard'>;
type Category = 'runs' | 'wickets' | 'sixes' | 'sr' | 'econ' | 'mvp';

export const PlayerLeaderboardScreen: React.FC<Props> = ({ route, navigation }) => {
  const { tournamentId } = route.params;
  const [data, setData] = useState<TournamentLeaderboard | null>(null);
  const [cat, setCat] = useState<Category>('runs');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .leaderboard(tournamentId)
      .then(setData)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <LoadingState />;
  if (!data) return <ErrorBanner message={error || 'Leaderboard unavailable'} />;

  return (
    <ScreenContainer>
      <View style={styles.tabRow}>
        {[
          { key: 'runs', label: 'Runs' },
          { key: 'wickets', label: 'Wickets' },
          { key: 'sixes', label: 'Sixes' },
          { key: 'sr', label: 'Best SR' },
          { key: 'econ', label: 'Economy' },
          { key: 'mvp', label: 'MVP' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            onPress={() => setCat(t.key as Category)}
            style={[styles.tab, cat === t.key && styles.tabActive]}
          >
            <Text style={styles.tabText}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {cat === 'runs' || cat === 'sixes' || cat === 'sr' ? (
        (() => {
          const list =
            cat === 'runs'
              ? data.topRunScorers
              : cat === 'sixes'
              ? data.mostSixes
              : data.bestStrikeRates;
          if (list.length === 0) return <EmptyState title="No batting stats recorded yet" />;
          return list.map((b, idx) => (
            <TouchableOpacity
              key={b.playerId}
              onPress={() => navigation.navigate('PlayerProfile', { playerId: b.playerId })}
            >
              <Card>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.name}>
                      #{idx + 1} {b.playerName}
                    </Text>
                    <Text style={styles.meta}>
                      {b.teamName} • {b.innings} inn • SR {b.strikeRate.toFixed(1)}
                    </Text>
                  </View>
                  <Text style={styles.metric}>
                    {cat === 'runs'
                      ? `${b.runs} runs`
                      : cat === 'sixes'
                      ? `${b.sixes} sixes`
                      : `SR ${b.strikeRate.toFixed(1)}`}
                  </Text>
                </View>
              </Card>
            </TouchableOpacity>
          ));
        })()
      ) : cat === 'wickets' || cat === 'econ' ? (
        (() => {
          const list = cat === 'wickets' ? data.topWicketTakers : data.bestEconomies;
          if (list.length === 0) return <EmptyState title="No bowling stats recorded yet" />;
          return list.map((bw, idx) => (
            <TouchableOpacity
              key={bw.playerId}
              onPress={() => navigation.navigate('PlayerProfile', { playerId: bw.playerId })}
            >
              <Card>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.name}>
                      #{idx + 1} {bw.playerName}
                    </Text>
                    <Text style={styles.meta}>
                      {bw.teamName} • {bw.overs} ov • Econ {bw.economy.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={styles.metric}>
                    {cat === 'wickets' ? `${bw.wickets} wkts` : `Econ ${bw.economy.toFixed(2)}`}
                  </Text>
                </View>
              </Card>
            </TouchableOpacity>
          ));
        })()
      ) : data.playerOfTournamentStandings.length === 0 ? (
        <EmptyState title="No MVP points computed yet" />
      ) : (
        data.playerOfTournamentStandings.map((m, idx) => (
          <Card key={m.playerId}>
            <View style={styles.row}>
              <View>
                <Text style={styles.name}>
                  #{idx + 1} {m.playerName}
                </Text>
                <Text style={styles.meta}>
                  {m.teamName} • {m.runs} runs • {m.wickets} wkts
                </Text>
              </View>
              <Text style={styles.metric}>{m.fantasyPoints.toFixed(1)} pts</Text>
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tab: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  tabText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: Colors.textPrimary, fontWeight: '800', fontSize: 15 },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
  metric: { color: Colors.cricketGreen, fontSize: 15, fontWeight: '900' },
});
