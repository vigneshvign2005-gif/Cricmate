import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingState, ScreenContainer } from '../components/UI';
import { notificationApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { NotificationItem } from '../types/api';
import { extractApiError } from '../utils/formatters';

export const NotificationsScreen: React.FC = () => {
  const refreshUnreadCount = useAuthStore((s) => s.refreshUnreadCount);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await notificationApi.list(0, 40);
      setItems(res.content);
      await refreshUnreadCount();
    } catch (err) {
      setError(extractApiError(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await notificationApi.markRead(id);
    await load();
  };

  const markAll = async () => {
    await notificationApi.markAllRead();
    await load();
  };

  if (loading) return <LoadingState />;

  return (
    <ScreenContainer>
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {items.length > 0 ? (
        <Button title="Mark All as Read" onPress={markAll} variant="outline" style={{ marginBottom: 12 }} />
      ) : null}
      {items.length === 0 ? (
        <EmptyState title="No notifications yet" subtitle="Updates on registrations, fixtures, and results appear here." />
      ) : (
        items.map((n) => (
          <TouchableOpacity key={n.id} onPress={() => !n.read && markRead(n.id)}>
            <Card>
              <View style={styles.row}>
                <Text style={styles.title}>{n.title}</Text>
                {!n.read ? <Badge label="NEW" color={Colors.cricketGreen} /> : null}
              </View>
              <Text style={styles.msg}>{n.message}</Text>
              <Text style={styles.time}>{new Date(n.createdAt).toLocaleString()}</Text>
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { color: Colors.textPrimary, fontWeight: '700', fontSize: 15, flex: 1 },
  msg: { color: Colors.textSecondary, fontSize: 13, marginBottom: 6 },
  time: { color: Colors.textMuted, fontSize: 11 },
});
