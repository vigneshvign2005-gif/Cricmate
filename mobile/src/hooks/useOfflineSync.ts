import { useCallback, useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import {
  flushOfflineQueue,
  getOfflineQueue,
  QueuedDelivery,
} from '../services/offlineQueue';
import { MatchScorecard } from '../types/api';

export function useOfflineSync(
  matchId?: number,
  onSynced?: (scorecard?: MatchScorecard) => void
) {
  const [isOnline, setIsOnline] = useState(true);
  const [pendingItems, setPendingItems] = useState<QueuedDelivery[]>([]);
  const [syncing, setSyncing] = useState(false);

  const refreshQueue = useCallback(async () => {
    const items = await getOfflineQueue();
    setPendingItems(matchId ? items.filter((i) => i.matchId === matchId) : items);
  }, [matchId]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await flushOfflineQueue(matchId);
      await refreshQueue();
      if (result.syncedCount > 0 && onSynced) {
        onSynced(result.latestScorecard);
      }
      return result;
    } finally {
      setSyncing(false);
    }
  }, [matchId, onSynced, refreshQueue]);

  useEffect(() => {
    refreshQueue();
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      if (online) {
        syncNow();
      }
    });
    return () => unsub();
  }, [refreshQueue, syncNow]);

  return {
    isOnline,
    pendingCount: pendingItems.length,
    pendingItems,
    syncing,
    refreshQueue,
    syncNow,
  };
}
