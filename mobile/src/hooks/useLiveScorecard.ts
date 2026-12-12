import { useCallback, useEffect, useState } from 'react';
import { matchApi } from '../services/endpoints';
import { LiveSubscription, subscribeToLiveMatch } from '../services/websocket';
import { MatchScorecard } from '../types/api';
import { extractApiError } from '../utils/formatters';

export function useLiveScorecard(matchId: number) {
  const [scorecard, setScorecard] = useState<MatchScorecard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const reload = useCallback(async () => {
    try {
      setError(null);
      const data = await matchApi.getLive(matchId);
      setScorecard(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load live scorecard'));
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    let active = true;
    let sub: LiveSubscription | null = null;

    reload();

    subscribeToLiveMatch(
      matchId,
      (updated) => {
        if (active) setScorecard(updated);
      },
      (connected) => {
        if (active) {
          setWsConnected(connected);
          if (connected) {
            // Re-fetch persisted state after reconnect so missed balls are recovered
            reload();
          }
        }
      }
    ).then((s) => {
      if (active) sub = s;
      else s.disconnect();
    });

    return () => {
      active = false;
      sub?.disconnect();
    };
  }, [matchId, reload]);

  return { scorecard, setScorecard, loading, error, wsConnected, reload };
}
