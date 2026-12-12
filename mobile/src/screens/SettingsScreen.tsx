import React, { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { Button, Card, InputField, ScreenContainer } from '../components/UI';
import { getApiBaseUrl, saveApiBaseUrl } from '../services/apiClient';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { Colors } from '../theme/colors';

export const SettingsScreen: React.FC = () => {
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const { pendingCount, syncing, syncNow, isOnline } = useOfflineSync();

  const handleSaveUrl = async () => {
    if (!apiUrl.startsWith('http')) {
      Alert.alert('Invalid URL', 'URL must start with http:// or https://');
      return;
    }
    await saveApiBaseUrl(apiUrl);
    Alert.alert('Saved', `Backend API URL set to ${apiUrl}`);
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.title}>Backend Connection</Text>
        <Text style={styles.caption}>
          Android Emulator default: http://10.0.2.2:8080/api{'\n'}
          Physical Device: http://YOUR_LAN_IP:8080/api
        </Text>
        <InputField label="API Base URL" value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" />
        <Button title="Save API URL" onPress={handleSaveUrl} />
      </Card>

      <Card>
        <Text style={styles.title}>Offline Scoring Queue</Text>
        <Text style={styles.caption}>
          Network Status: {isOnline ? 'Online' : 'Offline'}{'\n'}
          Pending Offline Deliveries: {pendingCount}
        </Text>
        <Button
          title="Synchronize Queued Deliveries Now"
          onPress={() => syncNow()}
          loading={syncing}
          variant="success"
        />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  caption: { color: Colors.textMuted, fontSize: 12, marginBottom: 12, lineHeight: 18 },
});
