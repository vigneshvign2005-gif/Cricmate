import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Button, Card, ErrorBanner, InputField, LoadingState, ScreenContainer } from '../components/UI';
import { matchApi } from '../services/endpoints';
import { enqueueDelivery, generateClientDeliveryId } from '../services/offlineQueue';
import { useLiveScorecard } from '../hooks/useLiveScorecard';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { Colors } from '../theme/colors';
import { DismissalType, ExtraType, Match, MatchPlayer, RecordDeliveryPayload } from '../types/api';
import { confirmAction, showAlert } from '../utils/alerts';
import { extractApiError } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveScoring'>;

const DISMISSALS: DismissalType[] = [
  'BOWLED',
  'CAUGHT',
  'LBW',
  'RUN_OUT',
  'STUMPED',
  'HIT_WICKET',
];

export const LiveScoringScreen: React.FC<Props> = ({ route, navigation }) => {
  const { matchId } = route.params;
  const [match, setMatch] = useState<Match | null>(null);
  const { scorecard, setScorecard, loading, error, reload } = useLiveScorecard(matchId);
  const { isOnline, pendingCount, syncing, syncNow, refreshQueue } = useOfflineSync(matchId, (sc) => {
    if (sc) setScorecard(sc);
    else reload();
  });

  // Start innings selector state
  const [strikerId, setStrikerId] = useState<number | undefined>();
  const [nonStrikerId, setNonStrikerId] = useState<number | undefined>();
  const [bowlerId, setBowlerId] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);

  // Modals for wicket / bowler / correction
  const [wicketModal, setWicketModal] = useState(false);
  const [dismissalType, setDismissalType] = useState<DismissalType>('CAUGHT');
  const [fielderId, setFielderId] = useState<number | undefined>();
  const [nextBatterId, setNextBatterId] = useState<number | undefined>();

  const [bowlerModal, setBowlerModal] = useState(false);
  const [extraModal, setExtraModal] = useState<ExtraType | null>(null);
  const [extraRunsInput, setExtraRunsInput] = useState('1');
  const [batRunsOnNb, setBatRunsOnNb] = useState('0');

  const loadMatch = useCallback(async () => {
    const m = await matchApi.get(matchId);
    setMatch(m);
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  if (loading || !match) return <LoadingState message="Loading Live Scoring Console..." />;

  const currentInnings = scorecard?.currentInnings;
  const needsInningsStart =
    !currentInnings || (currentInnings.completed && scorecard?.innings.length === 1);

  const getLineup = (teamId: number): MatchPlayer[] =>
    (teamId === match.homeTeam?.id ? match.homeLineup : match.awayLineup).filter((p) => p.playingXi);

  const determineNextBattingTeamId = (): number => {
    if (!currentInnings) {
      if (match.tossWinnerTeamId && match.tossDecision) {
        const other =
          match.tossWinnerTeamId === match.homeTeam?.id ? match.awayTeam!.id : match.homeTeam!.id;
        return match.tossDecision === 'BAT' ? match.tossWinnerTeamId : other;
      }
      return match.homeTeam!.id;
    }
    return currentInnings.bowlingTeamId;
  };

  const handleStartInnings = async () => {
    if (!strikerId || !nonStrikerId || !bowlerId) {
      Alert.alert('Select Players', 'Choose striker, non-striker, and opening bowler.');
      return;
    }
    if (strikerId === nonStrikerId) {
      Alert.alert('Invalid Selection', 'Striker and non-striker must be different.');
      return;
    }
    setBusy(true);
    try {
      const updated = await matchApi.startInnings(matchId, {
        strikerId,
        nonStrikerId,
        bowlerId,
      });
      setScorecard(updated);
      setStrikerId(undefined);
      setNonStrikerId(undefined);
      setBowlerId(undefined);
    } catch (err) {
      Alert.alert('Cannot Start Innings', extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const dispatchDelivery = async (partial: Omit<RecordDeliveryPayload, 'clientDeliveryId'>) => {
    if (!currentInnings) return;
    const payload: RecordDeliveryPayload = {
      ...partial,
      clientDeliveryId: generateClientDeliveryId(),
    };
    setBusy(true);
    try {
      const updated = await matchApi.recordDelivery(currentInnings.inningsId, payload);
      setScorecard(updated);
      const nextInn = updated.currentInnings;
      if (nextInn && !nextInn.completed && !nextInn.currentBowlerId) {
        setBowlerModal(true);
      }
    } catch (err: unknown) {
      const hasResponse = Boolean((err as { response?: unknown })?.response);
      if (!hasResponse) {
        // Network offline: persist delivery in AsyncStorage queue for automatic sync
        await enqueueDelivery(matchId, currentInnings.inningsId, payload);
        await refreshQueue();
        Alert.alert('Saved Offline', 'Delivery queued safely on device and will sync when online.');
      } else {
        Alert.alert('Scoring Error', extractApiError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = () => {
    if (!currentInnings) return;
    confirmAction('Undo Last Ball', 'Revert the last recorded delivery? This will be audited.', async () => {
      setBusy(true);
      try {
        const updated = await matchApi.undoLast(currentInnings.inningsId, 'Scorer undo');
        setScorecard(updated);
      } catch (err) {
        showAlert('Undo Failed', extractApiError(err));
      } finally {
        setBusy(false);
      }
    });
  };

  if (scorecard?.status === 'COMPLETED') {
    return (
      <ScreenContainer>
        <Card>
          <Text style={styles.heroResult}>{scorecard.resultSummary || 'Match Completed'}</Text>
          <Button
            title="View Full Scorecard"
            onPress={() => navigation.replace('FullMatchScorecard', { matchId })}
            variant="success"
            style={{ marginTop: 12 }}
          />
        </Card>
      </ScreenContainer>
    );
  }

  if (scorecard?.status === 'TIED') {
    return (
      <ScreenContainer>
        <Card>
          <Text style={styles.heroResult}>{scorecard.resultSummary || 'Match Tied!'}</Text>
          <Button
            title="Start Super Over"
            onPress={async () => {
              const so = await matchApi.startSuperOver(matchId);
              navigation.replace('LiveScoring', { matchId: so.matchId });
            }}
            variant="success"
            style={{ marginTop: 12 }}
          />
        </Card>
      </ScreenContainer>
    );
  }

  if (needsInningsStart) {
    const batTeamId = determineNextBattingTeamId();
    const bowlTeamId = batTeamId === match.homeTeam?.id ? match.awayTeam!.id : match.homeTeam!.id;
    const batPlayers = getLineup(batTeamId);
    const bowlPlayers = getLineup(bowlTeamId);

    return (
      <ScreenContainer>
        <Card>
          <Text style={styles.sectionTitle}>
            Start Innings {currentInnings ? 2 : 1}
          </Text>
          {scorecard?.targetRuns ? (
            <Text style={styles.targetBanner}>Target: {scorecard.targetRuns} runs</Text>
          ) : null}

          <Text style={styles.pickLabel}>Striker</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
            {batPlayers.map((p) => (
              <TouchableOpacity
                key={p.playerId}
                onPress={() => setStrikerId(p.playerId)}
                style={[styles.pChip, strikerId === p.playerId && styles.pChipActive]}
              >
                <Text style={styles.pChipText}>{p.playerName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.pickLabel}>Non-Striker</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
            {batPlayers.map((p) => (
              <TouchableOpacity
                key={p.playerId}
                onPress={() => setNonStrikerId(p.playerId)}
                style={[styles.pChip, nonStrikerId === p.playerId && styles.pChipActive]}
              >
                <Text style={styles.pChipText}>{p.playerName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.pickLabel}>Opening Bowler</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
            {bowlPlayers.map((p) => (
              <TouchableOpacity
                key={p.playerId}
                onPress={() => setBowlerId(p.playerId)}
                style={[styles.pChip, bowlerId === p.playerId && styles.pChipActive]}
              >
                <Text style={styles.pChipText}>{p.playerName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Button title="Start Play" onPress={handleStartInnings} loading={busy} variant="success" />
        </Card>
      </ScreenContainer>
    );
  }

  const inn = currentInnings!;
  const batLineup = getLineup(inn.battingTeamId);
  const bowlLineup = getLineup(inn.bowlingTeamId);
  const outIds = new Set(inn.battingTable.filter((b) => b.out).map((b) => b.playerId));
  const availableBatters = batLineup.filter(
    (p) => !outIds.has(p.playerId) && p.playerId !== inn.currentStrikerId && p.playerId !== inn.currentNonStrikerId
  );

  const needsStrikerOrNonStriker = !inn.currentStrikerId || !inn.currentNonStrikerId;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={reload} /> : null}

      <View style={styles.syncBar}>
        <Badge
          label={isOnline ? 'ONLINE • LIVE SYNC' : 'OFFLINE QUEUE MODE'}
          color={isOnline ? Colors.cricketGreen : Colors.warning}
        />
        {pendingCount > 0 ? (
          <TouchableOpacity onPress={() => syncNow()}>
            <Text style={styles.syncText}>
              {syncing ? 'Syncing...' : `Sync ${pendingCount} queued`}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Score Hero */}
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.teamHeading}>{inn.battingTeamName}</Text>
          <Text style={styles.crrText}>CRR {inn.runRate.toFixed(2)}</Text>
        </View>
        <Text style={styles.heroScore}>
          {inn.totalRuns}/{inn.totalWickets}{' '}
          <Text style={styles.heroOvers}>({inn.oversText} ov)</Text>
        </Text>
        {inn.targetRuns ? (
          <Text style={styles.targetBanner}>
            Target {inn.targetRuns} • Need {Math.max(0, inn.targetRuns - inn.totalRuns)} runs
            {inn.requiredRunRate ? ` • RRR ${inn.requiredRunRate.toFixed(2)}` : ''}
          </Text>
        ) : null}

        <View style={styles.creaseBox}>
          <Text style={styles.creaseText}>
            * {inn.currentStrikerName || 'Select Striker'}  |  {inn.currentNonStrikerName || 'Select Non-Striker'}
          </Text>
          <TouchableOpacity onPress={() => setBowlerModal(true)}>
            <Text style={styles.bowlerText}>
              Bowler: {inn.currentBowlerName || 'Tap to Select Bowler'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {inn.recentDeliveries.slice(-12).map((d) => (
            <View
              key={d.id}
              style={[
                styles.ballBubble,
                d.wicket && { backgroundColor: Colors.danger },
                (d.label === '4' || d.label === '6') && { backgroundColor: Colors.cricketGreenDark },
              ]}
            >
              <Text style={styles.ballBubbleText}>{d.label}</Text>
            </View>
          ))}
        </ScrollView>
      </Card>

      {needsStrikerOrNonStriker ? (
        <Card>
          <Text style={styles.sectionTitle}>Select Incoming Batter</Text>
          <View style={styles.gridWrap}>
            {availableBatters.map((p) => (
              <TouchableOpacity
                key={p.playerId}
                style={styles.pChip}
                onPress={async () => {
                  const updated = await matchApi.setActivePlayers(inn.inningsId, {
                    strikerId: !inn.currentStrikerId ? p.playerId : undefined,
                    nonStrikerId: !inn.currentNonStrikerId ? p.playerId : undefined,
                  });
                  setScorecard(updated);
                }}
              >
                <Text style={styles.pChipText}>{p.playerName}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>
      ) : null}

      {/* One-Hand Run Keypad */}
      <Card>
        <Text style={styles.padTitle}>Runs</Text>
        <View style={styles.runGrid}>
          {[0, 1, 2, 3, 4, 5, 6].map((r) => (
            <TouchableOpacity
              key={r}
              disabled={busy}
              onPress={() => dispatchDelivery({ batRuns: r, extraRuns: 0, extraType: 'NONE', wicket: false })}
              style={[
                styles.runBtn,
                (r === 4 || r === 6) && styles.boundaryBtn,
              ]}
            >
              <Text style={styles.runBtnText}>{r}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            disabled={busy}
            onPress={() => {
              setNextBatterId(availableBatters[0]?.playerId);
              setFielderId(bowlLineup[0]?.playerId);
              setWicketModal(true);
            }}
            style={[styles.runBtn, styles.wicketBtn]}
          >
            <Text style={styles.runBtnText}>OUT</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.padTitle, { marginTop: 12 }]}>Extras</Text>
        <View style={styles.extrasGrid}>
          {(['WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY'] as ExtraType[]).map((ex) => (
            <TouchableOpacity
              key={ex}
              disabled={busy}
              onPress={() => {
                setExtraRunsInput(ex === 'PENALTY' ? '5' : '1');
                setBatRunsOnNb('0');
                setExtraModal(ex);
              }}
              style={styles.extraBtn}
            >
              <Text style={styles.extraBtnText}>{ex.replace('_', ' ')}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.footerActions}>
          <Button title="Undo Last Ball" onPress={handleUndo} variant="danger" style={{ flex: 1 }} />
          <Button
            title="Live Card"
            onPress={() => navigation.navigate('LiveScorecard', { matchId })}
            variant="outline"
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {/* Wicket Modal */}
      <Modal visible={wicketModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Record Wicket</Text>
            <Text style={styles.pickLabel}>Dismissal Type</Text>
            <View style={styles.gridWrap}>
              {DISMISSALS.map((dt) => (
                <TouchableOpacity
                  key={dt}
                  onPress={() => setDismissalType(dt)}
                  style={[styles.pChip, dismissalType === dt && styles.pChipActive]}
                >
                  <Text style={styles.pChipText}>{dt.replace('_', ' ')}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {dismissalType === 'CAUGHT' || dismissalType === 'RUN_OUT' || dismissalType === 'STUMPED' ? (
              <>
                <Text style={styles.pickLabel}>Fielder / Keeper</Text>
                <ScrollView horizontal style={styles.hScroll}>
                  {bowlLineup.map((p) => (
                    <TouchableOpacity
                      key={p.playerId}
                      onPress={() => setFielderId(p.playerId)}
                      style={[styles.pChip, fielderId === p.playerId && styles.pChipActive]}
                    >
                      <Text style={styles.pChipText}>{p.playerName}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}

            {availableBatters.length > 0 ? (
              <>
                <Text style={styles.pickLabel}>Next Batter</Text>
                <ScrollView horizontal style={styles.hScroll}>
                  {availableBatters.map((p) => (
                    <TouchableOpacity
                      key={p.playerId}
                      onPress={() => setNextBatterId(p.playerId)}
                      style={[styles.pChip, nextBatterId === p.playerId && styles.pChipActive]}
                    >
                      <Text style={styles.pChipText}>{p.playerName}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}

            <View style={styles.footerActions}>
              <Button title="Cancel" onPress={() => setWicketModal(false)} variant="outline" style={{ flex: 1 }} />
              <Button
                title="Confirm Out"
                variant="danger"
                style={{ flex: 1 }}
                onPress={() => {
                  setWicketModal(false);
                  dispatchDelivery({
                    batRuns: 0,
                    extraRuns: 0,
                    extraType: 'NONE',
                    wicket: true,
                    dismissalType,
                    dismissedPlayerId: inn.currentStrikerId,
                    fielderId,
                    nextBatterId,
                  });
                }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Bowler Selection Modal */}
      <Modal visible={bowlerModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Bowler</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {bowlLineup.map((p) => (
                <TouchableOpacity
                  key={p.playerId}
                  style={styles.bowlerRow}
                  onPress={async () => {
                    try {
                      const updated = await matchApi.setActivePlayers(inn.inningsId, {
                        bowlerId: p.playerId,
                      });
                      setScorecard(updated);
                      setBowlerModal(false);
                    } catch (err) {
                      Alert.alert('Bowler Error', extractApiError(err));
                    }
                  }}
                >
                  <Text style={styles.pChipText}>{p.playerName}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Button title="Close" onPress={() => setBowlerModal(false)} variant="outline" style={{ marginTop: 10 }} />
          </View>
        </View>
      </Modal>

      {/* Extras Modal */}
      <Modal visible={Boolean(extraModal)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Record {extraModal?.replace('_', ' ')}</Text>
            <InputField
              label="Extra Runs"
              value={extraRunsInput}
              onChangeText={setExtraRunsInput}
              keyboardType="number-pad"
            />
            {extraModal === 'NO_BALL' ? (
              <InputField
                label="Bat Runs off No Ball"
                value={batRunsOnNb}
                onChangeText={setBatRunsOnNb}
                keyboardType="number-pad"
              />
            ) : null}
            <View style={styles.footerActions}>
              <Button title="Cancel" onPress={() => setExtraModal(null)} variant="outline" style={{ flex: 1 }} />
              <Button
                title="Save Extra"
                variant="success"
                style={{ flex: 1 }}
                onPress={() => {
                  const ex = extraModal!;
                  setExtraModal(null);
                  dispatchDelivery({
                    batRuns: ex === 'NO_BALL' ? Number(batRunsOnNb) || 0 : 0,
                    extraRuns: Math.max(1, Number(extraRunsInput) || 1),
                    extraType: ex,
                    wicket: false,
                  });
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  syncBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  syncText: { color: Colors.skyBlue, fontWeight: '700', fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  teamHeading: { color: Colors.skyBlue, fontWeight: '800', fontSize: 15 },
  crrText: { color: Colors.textMuted, fontSize: 12, fontWeight: '700' },
  heroScore: { color: Colors.textPrimary, fontSize: 38, fontWeight: '900', marginVertical: 4 },
  heroOvers: { fontSize: 18, color: Colors.textSecondary, fontWeight: '700' },
  targetBanner: { color: Colors.cricketGreen, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  heroResult: { color: Colors.cricketGreen, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  creaseBox: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.border },
  creaseText: { color: Colors.textPrimary, fontSize: 13, fontWeight: '700' },
  bowlerText: { color: Colors.skyBlue, fontSize: 13, fontWeight: '700', marginTop: 4 },
  ballBubble: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginRight: 6,
  },
  ballBubbleText: { color: Colors.textPrimary, fontWeight: '800', fontSize: 12 },
  padTitle: { color: Colors.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 8 },
  runGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  runBtn: {
    width: '23%',
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: Colors.bgElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  boundaryBtn: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  wicketBtn: { borderColor: Colors.danger, backgroundColor: '#EF444433' },
  runBtnText: { color: Colors.textPrimary, fontSize: 18, fontWeight: '900' },
  extrasGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  extraBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.bgSecondary,
    borderWidth: 1,
    borderColor: Colors.electricBlue,
  },
  extraBtnText: { color: Colors.skyBlue, fontSize: 12, fontWeight: '800' },
  footerActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 10 },
  pickLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 8 },
  hScroll: { marginBottom: 10 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.bgSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  pChipActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  pChipText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#000000AA',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.bgCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  modalTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800', marginBottom: 10 },
  bowlerRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
});
