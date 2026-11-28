import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';

import { AuthProvider, useAuth } from '@/auth/auth-context';
import { DataProvider } from '@/db/data-provider';
import { toNavigationTheme, type AppTheme } from '@/theme';
import { ThemePreferenceProvider } from '@/theme/theme-preference';

SplashScreen.preventAutoHideAsync();

function RootNavigator({ theme }: { theme: AppTheme }) {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';

  // DataProvider esconde a splash quando a sessão e o banco local estão prontos.
  return (
    <DataProvider>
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
          <Stack.Screen name="categories" options={{ headerShown: true, title: 'Categorias' }} />
          <Stack.Screen name="category-form" options={{ headerShown: true, presentation: 'modal' }} />
          <Stack.Screen name="recurring" options={{ headerShown: true, title: 'Fixos do mês' }} />
          <Stack.Screen name="recurring-form" options={{ headerShown: true, presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </DataProvider>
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
