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
  /** Cores dos gráficos (validadas para daltonismo: protan/deutan/tritan). */
  chart: { income: string; expense: string; fixed: string; installments: string };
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
  chart: { income: '#0D9488', expense: '#E11D48', fixed: '#6366F1', installments: '#EA580C' },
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
  chart: { income: '#0D9488', expense: '#E11D48', fixed: '#6366F1', installments: '#EA580C' },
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

/** Ícones para categorias (MaterialCommunityIcons), em grupos. */
export const CATEGORY_ICON_GROUPS: { title: string; icons: string[] }[] = [
  { title: 'Casa e contas', icons: ['home-outline', 'home-city-outline', 'key-outline', 'sofa-outline', 'washing-machine', 'lightning-bolt-outline', 'water-outline', 'wifi', 'phone-outline', 'television-classic', 'tools'] },
  { title: 'Comida', icons: ['food', 'silverware-fork-knife', 'pizza', 'hamburger', 'coffee-outline', 'glass-mug-variant', 'cart-outline', 'basket-outline'] },
  { title: 'Transporte', icons: ['car-outline', 'car-wrench', 'gas-station-outline', 'parking', 'bus', 'train', 'taxi', 'motorbike', 'bike', 'airplane'] },
  { title: 'Saúde e cuidados', icons: ['heart-pulse', 'pill', 'medical-bag', 'hospital-box-outline', 'tooth-outline', 'glasses', 'spa-outline', 'lipstick', 'content-cut', 'dumbbell'] },
  { title: 'Lazer e compras', icons: ['gamepad-variant-outline', 'movie-open-outline', 'music-note', 'ticket-outline', 'party-popper', 'beach', 'camera-outline', 'palette-outline', 'shopping-outline', 'store-outline', 'tshirt-crew-outline', 'gift-outline', 'gift', 'cake-variant-outline'] },
  { title: 'Família e pets', icons: ['baby-face-outline', 'account-group-outline', 'paw', 'dog', 'cat', 'flower-outline', 'bed-outline', 'school-outline', 'book-open-variant', 'church-outline', 'hand-heart-outline'] },
  { title: 'Dinheiro e trabalho', icons: ['briefcase-outline', 'laptop', 'cellphone', 'cash-multiple', 'cash-plus', 'cash-refund', 'hand-coin-outline', 'piggy-bank-outline', 'bank-outline', 'credit-card-outline', 'chart-line', 'trending-up', 'shield-check-outline', 'file-document-outline', 'receipt-text-outline', 'dots-horizontal-circle-outline'] },
];

export const CATEGORY_ICONS = CATEGORY_ICON_GROUPS.flatMap((g) => g.icons);
