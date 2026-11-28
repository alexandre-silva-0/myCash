import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  type Theme as NavTheme,
} from 'expo-router';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Paleta do MyCash: índigo/violeta como cor principal, verde-esmeralda para
 * receitas, rosa-coral para despesas e âmbar para alertas.
 */
export interface FinanceColors {
  income: string;
  incomeContainer: string;
  expense: string;
  expenseContainer: string;
  warning: string;
  /** Cartão de destaque (saldo) e seu texto. */
  hero: string;
  heroAccent: string;
  onHero: string;
  onHeroMuted: string;
}

const lightFinance: FinanceColors = {
  income: '#059669',
  incomeContainer: '#D1FAE5',
  expense: '#E11D48',
  expenseContainer: '#FFE4E6',
  warning: '#D97706',
  hero: '#4F46E5',
  heroAccent: '#7C3AED',
  onHero: '#FFFFFF',
  onHeroMuted: '#E0E7FF',
};

const darkFinance: FinanceColors = {
  income: '#34D399',
  incomeContainer: '#064E3B',
  expense: '#FB7185',
  expenseContainer: '#4C0519',
  warning: '#FBBF24',
  hero: '#4338CA',
  heroAccent: '#6D28D9',
  onHero: '#FFFFFF',
  onHeroMuted: '#C7D2FE',
};

export type AppTheme = MD3Theme & { finance: FinanceColors };

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4F46E5',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E0E7FF',
    onPrimaryContainer: '#1E1B4B',
    secondary: '#7C3AED',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#EDE9FE',
    onSecondaryContainer: '#2E1065',
    tertiary: '#0891B2',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#CFFAFE',
    onTertiaryContainer: '#083344',
    background: '#F4F5FB',
    onBackground: '#1A1B2E',
    surface: '#FFFFFF',
    onSurface: '#1A1B2E',
    surfaceVariant: '#E8E9F3',
    onSurfaceVariant: '#5B5D78',
    outline: '#8A8CA8',
    outlineVariant: '#DCDDEB',
    error: '#E11D48',
    errorContainer: '#FFE4E6',
    inverseSurface: '#2B2C42',
    inverseOnSurface: '#F1F1FA',
    inversePrimary: '#A5B4FC',
    elevation: {
      level0: 'transparent',
      level1: '#FFFFFF',
      level2: '#F7F7FD',
      level3: '#F1F2FB',
      level4: '#EEEFFA',
      level5: '#EAEBF8',
    },
  },
  finance: lightFinance,
};

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#A5B4FC',
    onPrimary: '#1E1B4B',
    primaryContainer: '#3730A3',
    onPrimaryContainer: '#E0E7FF',
    secondary: '#C4B5FD',
    onSecondary: '#2E1065',
    secondaryContainer: '#4C1D95',
    onSecondaryContainer: '#EDE9FE',
    tertiary: '#67E8F9',
    onTertiary: '#083344',
    tertiaryContainer: '#155E75',
    onTertiaryContainer: '#CFFAFE',
    background: '#0B0C18',
    onBackground: '#E8E8F5',
    surface: '#14152A',
    onSurface: '#E8E8F5',
    surfaceVariant: '#24253D',
    onSurfaceVariant: '#A9AAC8',
    outline: '#6E7092',
    outlineVariant: '#2C2E4A',
    error: '#FB7185',
    errorContainer: '#4C0519',
    inverseSurface: '#E8E8F5',
    inverseOnSurface: '#1A1B2E',
    inversePrimary: '#4F46E5',
    elevation: {
      level0: 'transparent',
      level1: '#15162C',
      level2: '#1A1B33',
      level3: '#1F2039',
      level4: '#21223C',
      level5: '#252641',
    },
  },
  finance: darkFinance,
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

/** Cores para categorias (seletor de cor). */
export const CATEGORY_COLORS = [
  '#6366F1', '#8B5CF6', '#EC4899', '#F43F5E', '#F97316', '#F59E0B',
  '#EAB308', '#84CC16', '#10B981', '#14B8A6', '#06B6D4', '#3B82F6',
  '#64748B', '#A16207',
];

/** Ícones para categorias (MaterialCommunityIcons). */
export const CATEGORY_ICONS = [
  'home-outline', 'food', 'cart-outline', 'car-outline', 'bus', 'gas-station-outline',
  'heart-pulse', 'pill', 'school-outline', 'book-open-variant', 'gamepad-variant-outline', 'movie-open-outline',
  'airplane', 'beach', 'gift-outline', 'tshirt-crew-outline', 'paw', 'baby-face-outline',
  'dumbbell', 'cellphone', 'wifi', 'lightning-bolt-outline', 'water-outline', 'television-classic',
  'credit-card-outline', 'bank-outline', 'cash-multiple', 'briefcase-outline', 'laptop', 'chart-line',
  'hand-coin-outline', 'piggy-bank-outline', 'tools', 'account-group-outline', 'dots-horizontal-circle-outline',
] as const;
