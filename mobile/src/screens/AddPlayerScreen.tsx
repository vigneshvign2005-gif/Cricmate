import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { playerApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { BattingStyle, PlayerRole } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { isNonEmpty } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddPlayer'>;

const ROLES: PlayerRole[] = ['BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER'];
const BAT_STYLES: BattingStyle[] = ['RIGHT_HANDED', 'LEFT_HANDED'];

export const AddPlayerScreen: React.FC<Props> = ({ route, navigation }) => {
  const { teamId } = route.params;
  const [fullName, setFullName] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('BATSMAN');
  const [battingStyle, setBattingStyle] = useState<BattingStyle>('RIGHT_HANDED');
  const [bowlingStyle, setBowlingStyle] = useState('');
  const [dob, setDob] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    if (!isNonEmpty(fullName)) {
      setError('Player name is required');
      return;
    }
    setLoading(true);
    try {
      await playerApi.addToTeam(teamId, {
        fullName: fullName.trim(),
        jerseyNumber: jerseyNumber ? Number(jerseyNumber) : undefined,
        dateOfBirth: dob.trim() || undefined,
        playerRole,
        battingStyle,
        bowlingStyle: bowlingStyle.trim() || undefined,
        wicketkeeper: playerRole === 'WICKETKEEPER',
      });
      navigation.goBack();
    } catch (err) {
      setError(extractApiError(err, 'Failed to add player'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField label="Player Full Name" value={fullName} onChangeText={setFullName} placeholder="Ruturaj Gaikwad" />
        <InputField
          label="Jersey Number"
          value={jerseyNumber}
          onChangeText={setJerseyNumber}
          keyboardType="number-pad"
          placeholder="31"
        />
        <InputField label="Date of Birth (YYYY-MM-DD, optional)" value={dob} onChangeText={setDob} placeholder="1997-01-31" />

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

        <InputField
          label="Bowling Style (optional)"
          value={bowlingStyle}
          onChangeText={setBowlingStyle}
          placeholder="Right-arm offbreak"
        />
        <Button title="Add Player to Squad" onPress={handleSave} loading={loading} variant="success" />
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
  chipActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  chipText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
});
