import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';

export const ScreenContainer: React.FC<{
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  style?: ViewStyle;
}> = ({ children, scroll = true, refreshing = false, onRefresh, style }) => {
  if (!scroll) {
    return <SafeAreaView style={[styles.safe, style]}>{children}</SafeAreaView>;
  }
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, style]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.electricBlue}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
};

export const Card: React.FC<{ children: React.ReactNode; style?: ViewStyle }> = ({
  children,
  style,
}) => <View style={[styles.card, style]}>{children}</View>;

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'success' | 'danger' | 'outline';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}> = ({ title, onPress, variant = 'primary', loading, disabled, style }) => {
  const bg =
    variant === 'success'
      ? Colors.cricketGreen
      : variant === 'danger'
      ? Colors.danger
      : variant === 'outline'
      ? 'transparent'
      : Colors.electricBlue;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.button,
        { backgroundColor: bg },
        variant === 'outline' && styles.buttonOutline,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={Colors.textPrimary} />
      ) : (
        <Text style={styles.buttonText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

export const InputField: React.FC<
  TextInputProps & { label: string; error?: string }
> = ({ label, error, style, ...rest }) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      placeholderTextColor={Colors.textMuted}
      style={[styles.input, error ? styles.inputError : undefined, style]}
      {...rest}
    />
    {error ? <Text style={styles.errorText}>{error}</Text> : null}
  </View>
);

export const Badge: React.FC<{ label: string; color?: string }> = ({
  label,
  color = Colors.electricBlue,
}) => (
  <View style={[styles.badge, { borderColor: color, backgroundColor: `${color}22` }]}>
    <Text style={[styles.badgeText, { color }]}>{label}</Text>
  </View>
);

export const LoadingState: React.FC<{ message?: string }> = ({
  message = 'Loading...',
}) => (
  <View style={styles.centerState}>
    <ActivityIndicator size="large" color={Colors.electricBlue} />
    <Text style={styles.stateText}>{message}</Text>
  </View>
);

export const EmptyState: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => (
  <View style={styles.centerState}>
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle ? <Text style={styles.stateText}>{subtitle}</Text> : null}
  </View>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <View style={styles.errorBanner}>
    <Text style={styles.errorBannerText}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity onPress={onRetry}>
        <Text style={styles.retryLink}>Retry</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgPrimary },
  scrollContent: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  button: {
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOutline: {
    borderWidth: 1,
    borderColor: Colors.electricBlue,
  },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: Colors.textPrimary, fontWeight: '700', fontSize: 15 },
  inputGroup: { marginBottom: 14 },
  inputLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: Colors.bgSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontSize: 15,
  },
  inputError: { borderColor: Colors.danger },
  errorText: { color: Colors.danger, fontSize: 12, marginTop: 4 },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  centerState: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  stateText: { color: Colors.textMuted, fontSize: 13, marginTop: 8, textAlign: 'center' },
  errorBanner: {
    backgroundColor: '#EF444422',
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorBannerText: { color: '#FCA5A5', flex: 1, marginRight: 8, fontSize: 13 },
  retryLink: { color: Colors.skyBlue, fontWeight: '700' },
});
