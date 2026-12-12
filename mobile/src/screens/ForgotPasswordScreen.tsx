import React, { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { authApi } from '../services/endpoints';
import { Colors } from '../theme/colors';
import { extractApiError } from '../utils/formatters';
import { isValidEmail } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async () => {
    setError(null);
    if (!isValidEmail(email)) {
      setError('Enter a valid email');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      if (res.resetToken) {
        setToken(res.resetToken);
      }
      Alert.alert('Reset Code Sent', res.message);
      setStep('reset');
    } catch (err) {
      setError(extractApiError(err, 'Failed to request password reset'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    if (!token.trim() || newPassword.length < 6) {
      setError('Reset code and new password (min 6 chars) are required');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword });
      Alert.alert('Success', 'Password reset completed. Please login.');
      navigation.navigate('Login');
    } catch (err) {
      setError(extractApiError(err, 'Password reset failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.title}>Reset Password</Text>
        {error ? <ErrorBanner message={error} /> : null}
        {step === 'request' ? (
          <>
            <InputField
              label="Account Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Button title="Send Reset Code" onPress={handleRequest} loading={loading} />
          </>
        ) : (
          <>
            <InputField label="Reset Code" value={token} onChangeText={setToken} />
            <InputField
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />
            <Button title="Update Password" onPress={handleReset} loading={loading} variant="success" />
          </>
        )}
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800', marginBottom: 14 },
});
