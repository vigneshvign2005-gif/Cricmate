import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { RoleName } from '../types/api';
import { extractApiError, formatRoleLabel } from '../utils/formatters';
import { isNonEmpty, isValidEmail } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const SELECTABLE_ROLES: RoleName[] = [
  'ROLE_VIEWER',
  'ROLE_TEAM_MANAGER',
  'ROLE_ORGANIZER',
  'ROLE_SCORER',
];

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const register = useAuthStore((s) => s.register);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleName>('ROLE_TEAM_MANAGER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    setError(null);
    if (!isNonEmpty(fullName)) {
      setError('Full name is required');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Valid email is required');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        role,
      });
    } catch (err) {
      setError(extractApiError(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.title}>Create CricMate Account</Text>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField label="Full Name" value={fullName} onChangeText={setFullName} placeholder="MS Dhoni" />
        <InputField
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="you@example.com"
        />
        <InputField label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <InputField label="Password (min 6 chars)" value={password} onChangeText={setPassword} secureTextEntry />

        <Text style={styles.roleLabel}>Select Primary Role</Text>
        <View style={styles.roleGrid}>
          {SELECTABLE_ROLES.map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setRole(r)}
              style={[styles.roleChip, role === r && styles.roleChipActive]}
            >
              <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
                {formatRoleLabel(r)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button title="Create Account" onPress={handleRegister} loading={loading} variant="success" />
      </Card>

      <TouchableOpacity style={styles.backLink} onPress={() => navigation.goBack()}>
        <Text style={styles.backLinkText}>Already have an account? Sign In</Text>
      </TouchableOpacity>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800', marginBottom: 14 },
  roleLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  roleChip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.bgSecondary,
  },
  roleChipActive: { borderColor: Colors.cricketGreen, backgroundColor: '#22C55E22' },
  roleText: { color: Colors.textMuted, fontSize: 12, fontWeight: '700' },
  roleTextActive: { color: Colors.cricketGreen },
  backLink: { alignItems: 'center', marginTop: 12 },
  backLinkText: { color: Colors.skyBlue, fontWeight: '600' },
});
