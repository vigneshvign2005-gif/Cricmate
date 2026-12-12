import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { BallType, TournamentFormat } from '../types/api';
import { extractApiError } from '../utils/formatters';
import { isNonEmpty, isValidDate } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateTournament'>;

const FORMATS: TournamentFormat[] = [
  'SINGLE_ROUND_ROBIN',
  'DOUBLE_ROUND_ROBIN',
  'SINGLE_ELIMINATION',
  'DOUBLE_ELIMINATION',
  'GROUP_STAGE_KNOCKOUT',
];
const BALL_TYPES: BallType[] = ['LEATHER', 'TENNIS', 'SYNTHETIC'];

export const CreateTournamentScreen: React.FC<Props> = ({ navigation }) => {
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('SINGLE_ROUND_ROBIN');
  const [ballType, setBallType] = useState<BallType>('LEATHER');
  const [venue, setVenue] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(nextMonth);
  const [deadline, setDeadline] = useState(nextWeek);
  const [maxTeams, setMaxTeams] = useState('8');
  const [overs, setOvers] = useState('20');
  const [minSquad, setMinSquad] = useState('11');
  const [maxSquad, setMaxSquad] = useState('18');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    if (!isNonEmpty(name) || !isNonEmpty(venue)) {
      setError('Tournament name and venue are required');
      return;
    }
    if (!isValidDate(startDate) || !isValidDate(endDate) || !isValidDate(deadline)) {
      setError('Dates must be in YYYY-MM-DD format');
      return;
    }
    setLoading(true);
    try {
      const created = await tournamentApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
        format,
        ballType,
        venue: venue.trim(),
        startDate,
        endDate,
        registrationDeadline: deadline,
        maxTeams: Number(maxTeams) || 8,
        oversPerInnings: Number(overs) || 20,
        minSquadSize: Number(minSquad) || 11,
        maxSquadSize: Number(maxSquad) || 18,
        playingXiSize: 11,
      });
      navigation.replace('TournamentDetails', { tournamentId: created.id });
    } catch (err) {
      setError(extractApiError(err, 'Failed to create tournament'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField
          label="Tournament Name"
          value={name}
          onChangeText={setName}
          placeholder="CricMate Premier League"
        />
        <InputField label="Venue" value={venue} onChangeText={setVenue} placeholder="MA Chidambaram Stadium" />
        <InputField label="Description" value={description} onChangeText={setDescription} multiline />

        <Text style={styles.label}>Tournament Format</Text>
        <View style={styles.chipRow}>
          {FORMATS.map((f) => (
            <TouchableOpacity
              key={f}
              onPress={() => setFormat(f)}
              style={[styles.chip, format === f && styles.chipActive]}
            >
              <Text style={styles.chipText}>{f.replace(/_/g, ' ')}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Ball Type</Text>
        <View style={styles.chipRow}>
          {BALL_TYPES.map((b) => (
            <TouchableOpacity
              key={b}
              onPress={() => setBallType(b)}
              style={[styles.chip, ballType === b && styles.chipActive]}
            >
              <Text style={styles.chipText}>{b}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <InputField label="Start Date" value={startDate} onChangeText={setStartDate} />
          </View>
          <View style={{ flex: 1 }}>
            <InputField label="End Date" value={endDate} onChangeText={setEndDate} />
          </View>
        </View>
        <InputField label="Registration Deadline" value={deadline} onChangeText={setDeadline} />

        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <InputField label="Max Teams" value={maxTeams} onChangeText={setMaxTeams} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <InputField label="Overs / Innings" value={overs} onChangeText={setOvers} keyboardType="number-pad" />
          </View>
        </View>
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <InputField label="Min Squad" value={minSquad} onChangeText={setMinSquad} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <InputField label="Max Squad" value={maxSquad} onChangeText={setMaxSquad} keyboardType="number-pad" />
          </View>
        </View>

        <Button title="Create Tournament" onPress={handleCreate} loading={loading} variant="success" />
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
  chipText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '700' },
  row2: { flexDirection: 'row', gap: 10 },
});
