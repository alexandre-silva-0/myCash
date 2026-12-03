import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider, Portal } from 'react-native-paper';

import { AuthProvider, useAuth } from '@/auth/auth-context';
import { DataProvider } from '@/db/data-provider';
import { PreferencesProvider, useI18n } from '@/i18n';
import { toNavigationTheme, type AppTheme } from '@/theme';
import { ThemePreferenceProvider } from '@/theme/theme-preference';
import { TourProvider } from '@/tour/tour';

SplashScreen.preventAutoHideAsync();

function RootNavigator({ theme }: { theme: AppTheme }) {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';

  // DataProvider esconde a splash quando a sessão e o banco local estão prontos.
  // Portal.Host dentro das preferências: diálogos (Portal do Paper) enxergam idioma e moeda.
  return (
    <DataProvider>
      <PreferencesProvider>
        <Portal.Host>
          {/* O tour desenha por cima de todas as telas, inclusive as modais. */}
          <TourProvider>
            <AppStack theme={theme} signedIn={signedIn} />
          </TourProvider>
        </Portal.Host>
      </PreferencesProvider>
    </DataProvider>
  );
}

function AppStack({ theme, signedIn }: { theme: AppTheme; signedIn: boolean }) {
  const { s } = useI18n();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.onSurface,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="transaction-form" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="categories" options={{ headerShown: true, title: s.screens.categories }} />
        <Stack.Screen name="category-form" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="recurring" options={{ headerShown: true, title: s.screens.recurring }} />
        <Stack.Screen name="recurring-form" options={{ headerShown: true, presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      {(theme) => (
        <PaperProvider theme={theme}>
          <ThemeProvider value={toNavigationTheme(theme)}>
            <StatusBar style={theme.dark ? 'light' : 'dark'} />
            <AuthProvider>
              <RootNavigator theme={theme} />
            </AuthProvider>
          </ThemeProvider>
        </PaperProvider>
      )}
    </ThemePreferenceProvider>
  );
}
