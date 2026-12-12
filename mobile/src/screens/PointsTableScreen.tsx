import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { tournamentApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { PointsTableResponse } from '../types/api';
import { extractApiError, formatNrr } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PointsTable'>;

export const PointsTableScreen: React.FC<Props> = ({ route }) => {
  const { tournamentId } = route.params;
  const [data, setData] = useState<PointsTableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tournamentApi
      .pointsTable(tournamentId)
      .then(setData)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <LoadingState />;
  if (!data) return <ErrorBanner message={error || 'Points table unavailable'} />;

  return (
    <ScreenContainer>
      <Text style={styles.title}>{data.tournamentName} — Standings</Text>
      {data.groups.length === 0 ? (
        <EmptyState title="No standings yet" subtitle="Approve teams and complete league/group matches." />
      ) : (
        data.groups.map((grp) => (
          <Card key={grp.groupName} style={{ padding: 0, overflow: 'hidden' }}>
            <Text style={styles.groupHeader}>{grp.groupName}</Text>
            <View style={[styles.row, styles.headRow]}>
              <Text style={[styles.cellTeam, styles.headText]}>Team</Text>
              <Text style={[styles.cellNum, styles.headText]}>P</Text>
              <Text style={[styles.cellNum, styles.headText]}>W</Text>
              <Text style={[styles.cellNum, styles.headText]}>L</Text>
              <Text style={[styles.cellNum, styles.headText]}>Pts</Text>
              <Text style={[styles.cellNrr, styles.headText]}>NRR</Text>
            </View>
            {grp.rows.map((r) => (
              <View key={r.teamId} style={styles.row}>
                <Text style={[styles.cellTeam, styles.teamText]}>
                  {r.position > 0 ? `${r.position}. ` : ''}
                  {r.teamShortName} {r.qualified ? '✓' : ''}
                </Text>
                <Text style={styles.cellNum}>{r.played}</Text>
                <Text style={styles.cellNum}>{r.won}</Text>
                <Text style={styles.cellNum}>{r.lost}</Text>
                <Text style={[styles.cellNum, styles.ptsText]}>{r.points}</Text>
                <Text style={styles.cellNrr}>{formatNrr(r.netRunRate)}</Text>
              </View>
            ))}
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  groupHeader: {
    color: Colors.skyBlue,
    fontWeight: '800',
    fontSize: 14,
    padding: 12,
    backgroundColor: Colors.bgElevated,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headRow: { backgroundColor: Colors.bgSecondary },
  headText: { color: Colors.textMuted, fontSize: 11, fontWeight: '700' },
  cellTeam: { flex: 2.2 },
  cellNum: { flex: 0.7, textAlign: 'right', color: Colors.textSecondary, fontSize: 12 },
  cellNrr: { flex: 1.3, textAlign: 'right', color: Colors.textSecondary, fontSize: 12 },
  teamText: { color: Colors.textPrimary, fontWeight: '700', fontSize: 13 },
  ptsText: { color: Colors.cricketGreen, fontWeight: '800' },
});
