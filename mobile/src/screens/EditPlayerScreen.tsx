import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, LoadingState, ScreenContainer } from '../components/UI';
import { playerApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { BattingStyle, PlayerRole } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'EditPlayer'>;

const ROLES: PlayerRole[] = ['BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER'];
const BAT_STYLES: BattingStyle[] = ['RIGHT_HANDED', 'LEFT_HANDED'];

export const EditPlayerScreen: React.FC<Props> = ({ route, navigation }) => {
  const { playerId } = route.params;
  const [fullName, setFullName] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('BATSMAN');
  const [battingStyle, setBattingStyle] = useState<BattingStyle>('RIGHT_HANDED');
  const [bowlingStyle, setBowlingStyle] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    playerApi
      .get(playerId)
      .then((p) => {
        setFullName(p.fullName);
        setJerseyNumber(p.jerseyNumber ? String(p.jerseyNumber) : '');
        setPlayerRole(p.playerRole);
        setBattingStyle(p.battingStyle);
        setBowlingStyle(p.bowlingStyle || '');
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [playerId]);

  const handleSave = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError('Player name is required');
      return;
    }
    setSaving(true);
    try {
      await playerApi.update(playerId, {
        fullName: fullName.trim(),
        jerseyNumber: jerseyNumber ? Number(jerseyNumber) : undefined,
        playerRole,
        battingStyle,
        bowlingStyle: bowlingStyle.trim() || undefined,
        wicketkeeper: playerRole === 'WICKETKEEPER',
      });
      navigation.goBack();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update player'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField label="Player Full Name" value={fullName} onChangeText={setFullName} />
        <InputField
          label="Jersey Number"
          value={jerseyNumber}
          onChangeText={setJerseyNumber}
          keyboardType="number-pad"
        />

        <Text style={styles.label}>Player Role</Text>
        <View style={styles.chipRow}>
          {ROLES.map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setPlayerRole(r)}
              style={[styles.chip, playerRole === r && styles.chipActive]}
            >
              <Text style={styles.chipText}>{r.replace('_', ' ')}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Batting Style</Text>
        <View style={styles.chipRow}>
          {BAT_STYLES.map((b) => (
            <TouchableOpacity
              key={b}
              onPress={() => setBattingStyle(b)}
              style={[styles.chip, battingStyle === b && styles.chipActive]}
            >
              <Text style={styles.chipText}>{b.replace('_', ' ')}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <InputField label="Bowling Style" value={bowlingStyle} onChangeText={setBowlingStyle} />
        <Button title="Save Changes" onPress={handleSave} loading={saving} variant="success" />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: Colors.bgSecondary,
  },
  chipActive: { borderColor: Colors.electricBlue, backgroundColor: '#1E90FF22' },
  chipText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
});
