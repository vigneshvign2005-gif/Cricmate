import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, ErrorBanner, InputField, ScreenContainer } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { extractApiError } from '../utils/formatters';
import { isValidEmail } from '../utils/validators';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(extractApiError(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>CRIC<Text style={styles.brandAccent}>MATE</Text></Text>
        <Text style={styles.subtitle}>Sign in to score matches and manage tournaments</Text>
      </View>

      <Card>
        {error ? <ErrorBanner message={error} /> : null}
        <InputField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="you@example.com"
        />
        <InputField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Enter password"
        />
        <Button title="Sign In" onPress={handleLogin} loading={loading} variant="success" />

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => navigation.navigate('ForgotPassword')}
        >
          <Text style={styles.linkText}>Forgot Password?</Text>
        </TouchableOpacity>
      </Card>

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>New to CricMate?</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <Text style={styles.footerLink}> Create Account</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.serverLink}
        onPress={() => navigation.navigate('Settings')}
      >
        <Text style={styles.serverLinkText}>Configure Backend Server URL</Text>
      </TouchableOpacity>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { justifyContent: 'center', flexGrow: 1 },
  header: { alignItems: 'center', marginBottom: 24 },
  brand: { fontSize: 34, fontWeight: '900', color: Colors.textPrimary, letterSpacing: 1.5 },
  brandAccent: { color: Colors.cricketGreen },
  subtitle: { color: Colors.textMuted, fontSize: 13, marginTop: 6, textAlign: 'center' },
  linkBtn: { alignSelf: 'flex-end', marginTop: 12 },
  linkText: { color: Colors.skyBlue, fontWeight: '600', fontSize: 13 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  footerText: { color: Colors.textMuted },
  footerLink: { color: Colors.electricBlue, fontWeight: '700' },
  serverLink: { alignItems: 'center', marginTop: 16 },
  serverLinkText: { color: Colors.textMuted, fontSize: 12, textDecorationLine: 'underline' },
});
