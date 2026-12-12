import AsyncStorage from '@react-native-async-storage/async-storage';
import { matchApi } from './endpoints';
import { MatchScorecard, RecordDeliveryPayload } from '../types/api';

const QUEUE_STORAGE_KEY = 'cricmate_offline_delivery_queue_v1';

export interface QueuedDelivery {
  id: string;
  matchId: number;
  inningsId: number;
  payload: RecordDeliveryPayload;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export function generateClientDeliveryId(): string {
  return `cm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getOfflineQueue(): Promise<QueuedDelivery[]> {
  const raw = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedDelivery[];
  } catch {
    return [];
  }
}

async function saveQueue(items: QueuedDelivery[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(items));
}

export async function enqueueDelivery(
  matchId: number,
  inningsId: number,
  payload: RecordDeliveryPayload
): Promise<QueuedDelivery[]> {
  const queue = await getOfflineQueue();
  const entry: QueuedDelivery = {
    id: payload.clientDeliveryId,
    matchId,
    inningsId,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  const updated = [...queue, entry];
  await saveQueue(updated);
  return updated;
}

export async function flushOfflineQueue(
  matchIdFilter?: number
): Promise<{ syncedCount: number; remaining: QueuedDelivery[]; latestScorecard?: MatchScorecard }> {
  const queue = await getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, remaining: [] };
  }

  const remaining: QueuedDelivery[] = [];
  let syncedCount = 0;
  let latestScorecard: MatchScorecard | undefined;

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    if (matchIdFilter && item.matchId !== matchIdFilter) {
      remaining.push(item);
      continue;
    }
    try {
      latestScorecard = await matchApi.recordDelivery(item.inningsId, item.payload);
      syncedCount++;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      // If server returned 4xx validation/domain conflict (not network failure), drop or keep flagged
      if (status && status >= 400 && status < 500) {
        item.lastError = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Rejected by server';
        item.attempts += 1;
        // Keep failed item flagged only if transient; for 400/409 drop so queue isn't permanently wedged
        continue;
      }
      // Network/5xx error: preserve order and stop flushing remaining items for safety
      item.attempts += 1;
      item.lastError = 'Network unavailable';
      remaining.push(item);
      for (let j = i + 1; j < queue.length; j++) {
        remaining.push(queue[j]);
      }
      break;
    }
  }

  await saveQueue(remaining);
  return { syncedCount, remaining, latestScorecard };
}

export async function clearOfflineQueue(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_STORAGE_KEY);
}
