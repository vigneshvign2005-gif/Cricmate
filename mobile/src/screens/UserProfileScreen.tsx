import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { userApi } from '../services/endpoints';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { confirmAction, showAlert } from '../utils/alerts';
import { extractApiError, formatRoleLabel } from '../utils/formatters';
import { RootStackParamList } from '../navigation/types';

export const UserProfileScreen: React.FC = () => {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const logout = useAuthStore((s) => s.logout);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileImageUrl, setProfileImageUrl] = useState(user?.profileImageUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError('Full name is required');
      return;
    }
    setSaving(true);
    try {
      await userApi.updateMe({
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        profileImageUrl: profileImageUrl.trim() || undefined,
      });
      await refreshProfile();
      showAlert('Saved', 'Profile updated successfully');
    } catch (err) {
      setError(extractApiError(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.title}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.roles}>
          {user?.roles.map((r) => (
            <Badge key={r} label={formatRoleLabel(r)} color={Colors.cricketGreen} />
          ))}
        </View>
      </Card>

      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField label="Full Name" value={fullName} onChangeText={setFullName} />
        <InputField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <InputField
          label="Profile Image URL"
          value={profileImageUrl}
          onChangeText={setProfileImageUrl}
          autoCapitalize="none"
        />
        <Button title="Save Profile" onPress={handleSave} loading={saving} variant="success" />
      </Card>

      <Button
        title="App Settings & Server URL"
        onPress={() => nav.navigate('Settings')}
        variant="outline"
        style={{ marginBottom: 10 }}
      />
      <Button
        title="Logout"
        onPress={() => confirmAction('Logout', 'Sign out of CricMate?', () => logout())}
        variant="danger"
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800' },
  email: { color: Colors.textMuted, marginTop: 4, marginBottom: 10 },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
