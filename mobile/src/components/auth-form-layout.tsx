import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/theme/use-app-theme';

export function AuthFormLayout({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  const theme = useAppTheme();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={[styles.logo, { backgroundColor: theme.finance.hero }]}>
              <View style={[styles.logoDot, { backgroundColor: theme.finance.heroAccent }]} />
              <MaterialCommunityIcons name="wallet-outline" size={34} color={theme.finance.onHero} />
            </View>
            <Text variant="headlineMedium" style={styles.title}>
              MyCash
            </Text>
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {subtitle}
            </Text>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12, maxWidth: 480, width: '100%', alignSelf: 'center' },
  header: { alignItems: 'center', gap: 6, marginBottom: 16 },
  logo: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 6, overflow: 'hidden' },
  logoDot: { position: 'absolute', width: 64, height: 64, borderRadius: 32, top: -28, right: -24, opacity: 0.7 },
  title: { fontWeight: '700' },
});
