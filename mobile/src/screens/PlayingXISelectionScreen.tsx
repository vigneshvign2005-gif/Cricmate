import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { EligiblePlayersResponse, SquadPlayer } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PlayingXISelection'>;

export const PlayingXISelectionScreen: React.FC<Props> = ({ route, navigation }) => {
  const { matchId } = route.params;
  const [data, setData] = useState<EligiblePlayersResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'away'>('home');
  const [homeXi, setHomeXi] = useState<number[]>([]);
  const [awayXi, setAwayXi] = useState<number[]>([]);
  const [homeCaptain, setHomeCaptain] = useState<number | undefined>();
  const [awayCaptain, setAwayCaptain] = useState<number | undefined>();
  const [homeWk, setHomeWk] = useState<number | undefined>();
  const [awayWk, setAwayWk] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    matchApi
      .eligiblePlayers(matchId)
      .then((res) => {
        setData(res);
        const hDefault = res.homeSquad.slice(0, res.playingXiSize).map((p) => p.playerId);
        const aDefault = res.awaySquad.slice(0, res.playingXiSize).map((p) => p.playerId);
        setHomeXi(hDefault);
        setAwayXi(aDefault);
        setHomeCaptain(hDefault[0]);
        setAwayCaptain(aDefault[0]);
        setHomeWk(res.homeSquad.find((p) => p.wicketkeeper && hDefault.includes(p.playerId))?.playerId || hDefault[0]);
        setAwayWk(res.awaySquad.find((p) => p.wicketkeeper && aDefault.includes(p.playerId))?.playerId || aDefault[0]);
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [matchId]);

  if (loading) return <LoadingState message="Loading tournament squads..." />;
  if (!data) return <ErrorBanner message={error || 'Unable to load squads'} />;

  const squad: SquadPlayer[] = activeTab === 'home' ? data.homeSquad : data.awaySquad;
  const selectedIds = activeTab === 'home' ? homeXi : awayXi;
  const setSelectedIds = activeTab === 'home' ? setHomeXi : setAwayXi;
  const captainId = activeTab === 'home' ? homeCaptain : awayCaptain;
  const setCaptainId = activeTab === 'home' ? setHomeCaptain : setAwayCaptain;
  const wkId = activeTab === 'home' ? homeWk : awayWk;
  const setWkId = activeTab === 'home' ? setHomeWk : setAwayWk;

  const togglePlayer = (pid: number) => {
    if (selectedIds.includes(pid)) {
      setSelectedIds(selectedIds.filter((id) => id !== pid));
    } else {
      if (selectedIds.length >= data.playingXiSize) {
        Alert.alert('Limit Reached', `Maximum Playing XI is ${data.playingXiSize} players.`);
        return;
      }
      setSelectedIds([...selectedIds, pid]);
    }
  };

  const handleSave = async () => {
    setError(null);
    if (homeXi.length < 2 || awayXi.length < 2) {
      setError('Both teams must have Playing XI selected');
      return;
    }
    setSaving(true);
    try {
      await matchApi.savePlayingXi(matchId, [
        {
          teamId: data.homeTeam.id,
          playingXiPlayerIds: homeXi,
          captainPlayerId: homeCaptain && homeXi.includes(homeCaptain) ? homeCaptain : homeXi[0],
          wicketkeeperPlayerId: homeWk && homeXi.includes(homeWk) ? homeWk : homeXi[0],
        },
        {
          teamId: data.awayTeam.id,
          playingXiPlayerIds: awayXi,
          captainPlayerId: awayCaptain && awayXi.includes(awayCaptain) ? awayCaptain : awayXi[0],
          wicketkeeperPlayerId: awayWk && awayXi.includes(awayWk) ? awayWk : awayXi[0],
        },
      ]);
      Alert.alert('Lineup Saved', 'Playing XI locked for both teams.');
      navigation.replace('TossSelection', { matchId });
    } catch (err) {
      setError(extractApiError(err, 'Failed to save Playing XI'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} /> : null}
      <View style={styles.tabRow}>
        <TouchableOpacity
          onPress={() => setActiveTab('home')}
          style={[styles.tab, activeTab === 'home' && styles.tabActive]}
        >
          <Text style={styles.tabText}>
            {data.homeTeam.shortName} ({homeXi.length}/{data.playingXiSize})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('away')}
          style={[styles.tab, activeTab === 'away' && styles.tabActive]}
        >
          <Text style={styles.tabText}>
            {data.awayTeam.shortName} ({awayXi.length}/{data.playingXiSize})
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.hint}>
        Eligible squad loaded from MySQL ({squad.length} players). Tap to select Playing XI.
      </Text>

      {squad.map((p) => {
        const isSelected = selectedIds.includes(p.playerId);
        return (
          <Card key={p.playerId} style={isSelected ? styles.selectedCard : undefined}>
            <TouchableOpacity onPress={() => togglePlayer(p.playerId)}>
              <View style={styles.rowBetween}>
                <Text style={styles.playerName}>
                  {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}
                  {p.playerName}
                </Text>
                <Badge
                  label={isSelected ? 'IN XI' : 'BENCH'}
                  color={isSelected ? Colors.cricketGreen : Colors.textMuted}
                />
              </View>
              <Text style={styles.meta}>{p.playerRole.replace('_', ' ')}</Text>
            </TouchableOpacity>

            {isSelected ? (
              <View style={styles.rolePickRow}>
                <TouchableOpacity
                  onPress={() => setCaptainId(p.playerId)}
                  style={[styles.miniPill, captainId === p.playerId && styles.miniPillActive]}
                >
                  <Text style={styles.miniText}>Captain</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setWkId(p.playerId)}
                  style={[styles.miniPill, wkId === p.playerId && styles.miniPillActive]}
                >
                  <Text style={styles.miniText}>Wicketkeeper</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </Card>
        );
      })}

      <Button title="Save Playing XI & Proceed to Toss" onPress={handleSave} loading={saving} variant="success" />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  tabActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  tabText: { color: Colors.textPrimary, fontWeight: '800', fontSize: 13 },
  hint: { color: Colors.textMuted, fontSize: 12, marginBottom: 10 },
  selectedCard: { borderColor: Colors.cricketGreen, borderWidth: 1.5 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  playerName: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  meta: { color: Colors.textMuted, fontSize: 12, marginTop: 3 },
  rolePickRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  miniPillActive: { borderColor: Colors.warning, backgroundColor: '#F59E0B22' },
  miniText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '700' },
});
