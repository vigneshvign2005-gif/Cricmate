import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearOfflineQueue,
  enqueueDelivery,
  flushOfflineQueue,
  generateClientDeliveryId,
  getOfflineQueue,
} from '../services/offlineQueue';
import { matchApi } from '../services/endpoints';

jest.mock('../services/endpoints', () => ({
  matchApi: {
    recordDelivery: jest.fn(),
  },
}));

describe('Offline Scoring Queue', () => {
  beforeEach(async () => {
    await clearOfflineQueue();
    jest.clearAllMocks();
  });

  it('queues deliveries persistently and flushes sequentially with idempotency IDs', async () => {
    const id1 = generateClientDeliveryId();
    const id2 = generateClientDeliveryId();
    expect(id1).not.toEqual(id2);

    await enqueueDelivery(10, 20, {
      batRuns: 4,
      extraRuns: 0,
      extraType: 'NONE',
      wicket: false,
      clientDeliveryId: id1,
    });
    await enqueueDelivery(10, 20, {
      batRuns: 6,
      extraRuns: 0,
      extraType: 'NONE',
      wicket: false,
      clientDeliveryId: id2,
    });

    const queued = await getOfflineQueue();
    expect(queued).toHaveLength(2);

    (matchApi.recordDelivery as jest.Mock).mockResolvedValue({ matchId: 10 });
    const res = await flushOfflineQueue(10);
    expect(res.syncedCount).toBe(2);
    expect(res.remaining).toHaveLength(0);
    expect(await AsyncStorage.getItem('cricmate_offline_delivery_queue_v1')).toBe('[]');
  });
});
