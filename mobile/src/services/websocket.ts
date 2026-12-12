import { Client, IMessage } from '@stomp/stompjs';
import { getAccessToken, getWsBaseUrl } from './apiClient';
import { MatchScorecard } from '../types/api';

export interface LiveSubscription {
  disconnect: () => void;
}

export async function subscribeToLiveMatch(
  matchId: number,
  onScorecardUpdate: (scorecard: MatchScorecard) => void,
  onStatusChange?: (connected: boolean) => void
): Promise<LiveSubscription> {
  const token = await getAccessToken();
  const brokerURL = getWsBaseUrl();

  const client = new Client({
    brokerURL,
    connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    onConnect: () => {
      onStatusChange?.(true);
      client.subscribe(`/topic/matches/${matchId}/live`, (msg: IMessage) => {
        try {
          const parsed = JSON.parse(msg.body) as MatchScorecard;
          onScorecardUpdate(parsed);
        } catch {
          // Ignore malformed frame
        }
      });
    },
    onDisconnect: () => {
      onStatusChange?.(false);
    },
    onWebSocketClose: () => {
      onStatusChange?.(false);
    },
    onStompError: () => {
      onStatusChange?.(false);
    },
  });

  client.activate();

  return {
    disconnect: () => {
      client.deactivate();
    },
  };
}
