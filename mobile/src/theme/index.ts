import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  type Theme as NavTheme,
} from 'expo-router';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/** Cores fixas de significado financeiro, iguais nos dois temas. */
export const finance = {
  income: '#16A34A',
  expense: '#DC2626',
  warning: '#F59E0B',
};

export type AppTheme = MD3Theme & { finance: typeof finance };

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: 3,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#0E9F6E',
    onPrimary: '#FFFFFF',
    primaryContainer: '#C9F2E1',
    onPrimaryContainer: '#002116',
    secondary: '#4C6359',
    secondaryContainer: '#CEE9DB',
    background: '#F7FAF9',
    surface: '#FFFFFF',
    surfaceVariant: '#DBE5DF',
    error: finance.expense,
    elevation: {
      level0: 'transparent',
      level1: '#F0F6F3',
      level2: '#EAF2EE',
      level3: '#E4EEE9',
      level4: '#E2EDE7',
      level5: '#DEEAE4',
    },
  },
  finance,
};

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: 3,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#4FD1A1',
    onPrimary: '#003828',
    primaryContainer: '#00513A',
    onPrimaryContainer: '#C9F2E1',
    secondary: '#B3CCBF',
    secondaryContainer: '#354B41',
    background: '#0F1514',
    surface: '#161E1C',
    surfaceVariant: '#3F4944',
    error: '#F87171',
    elevation: {
      level0: 'transparent',
      level1: '#18221F',
      level2: '#1C2724',
      level3: '#202C28',
      level4: '#212E2A',
      level5: '#24322D',
    },
  },
  finance,
};

export function toNavigationTheme(theme: AppTheme): NavTheme {
  const base = theme.dark ? NavDarkTheme : NavLightTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.onSurface,
      border: theme.colors.outlineVariant,
      notification: theme.colors.error,
    },
  };
}
