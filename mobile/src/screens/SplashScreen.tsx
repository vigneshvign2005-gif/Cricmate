import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../theme/colors';
import { useAuthStore } from '../store/useAuthStore';

export const SplashScreen: React.FC = () => {
  const bootstrap = useAuthStore((s) => s.bootstrap);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>CRIC<Text style={styles.logoAccent}>MATE</Text></Text>
      <Text style={styles.tagline}>Live Cricket Scoring & Tournament Management</Text>
      <ActivityIndicator size="large" color={Colors.electricBlue} style={{ marginTop: 28 }} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: { fontSize: 38, fontWeight: '900', color: Colors.textPrimary, letterSpacing: 2 },
  logoAccent: { color: Colors.cricketGreen },
  tagline: { color: Colors.textMuted, fontSize: 13, marginTop: 8 },
});
