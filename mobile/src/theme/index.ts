import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  type Theme as NavTheme,
} from 'expo-router';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Paleta do MyCash: "papel e tinta" com cobalto.
 * Claro: fundo papel quente, cartões brancos, texto cor de tinta e o cartão de
 * saldo em tinta escura. Escuro: grafite neutro com o cartão de saldo em cobalto.
 * Verde para receitas, vermelho-tijolo para despesas, âmbar para pendências.
 * Contrastes de texto conferidos (WCAG AA, 4,5:1) contra superfície e fundo.
 */
export interface FinanceColors {
  income: string;
  incomeContainer: string;
  expense: string;
  expenseContainer: string;
  warning: string;
  warningContainer: string;
  /** Cartão de destaque (saldo), suas caixas internas e textos. */
  hero: string;
  heroAccent: string;
  heroBox: string;
  onHero: string;
  onHeroMuted: string;
  heroIncome: string;
  heroExpense: string;
  /** Cores dos gráficos (validadas para daltonismo: protan/deutan/tritan). */
  chart: { income: string; expense: string; fixed: string; installments: string };
}

const chart = { income: '#0D9488', expense: '#E11D48', fixed: '#3B5BDB', installments: '#EA580C' };

const lightFinance: FinanceColors = {
  income: '#0B7A50',
  incomeContainer: '#E0F2E8',
  expense: '#BF2F28',
  expenseContainer: '#FBE7E3',
  warning: '#A35C00',
  warningContainer: '#FBEFD9',
  hero: '#17171A',
  heroAccent: '#2346D8',
  heroBox: 'rgba(255,255,255,0.08)',
  onHero: '#FFFFFF',
  onHeroMuted: '#B9B5AC',
  heroIncome: '#5EE0A6',
  heroExpense: '#FF9A8F',
  chart,
};

const darkFinance: FinanceColors = {
  income: '#47D79A',
  incomeContainer: '#0F3A28',
  expense: '#FF8A7E',
  expenseContainer: '#4A1712',
  warning: '#F2B24A',
  warningContainer: '#3D2A08',
  hero: '#1F3AB8',
  heroAccent: '#3F63F2',
  heroBox: 'rgba(255,255,255,0.12)',
  onHero: '#FFFFFF',
  onHeroMuted: '#C9D3FF',
  heroIncome: '#7CF0BE',
  heroExpense: '#FFB4AB',
  chart,
};

export type AppTheme = MD3Theme & { finance: FinanceColors };

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#2346D8',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E4E9FF',
    onPrimaryContainer: '#0D1D6B',
    secondary: '#57524A',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#ECE7DC',
    onSecondaryContainer: '#2B2823',
    tertiary: '#0E7490',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#D5F1F7',
    onTertiaryContainer: '#083344',
    background: '#F4F1EA',
    onBackground: '#1B1A17',
    surface: '#FFFFFF',
    onSurface: '#1B1A17',
    surfaceVariant: '#EEEAE1',
    onSurfaceVariant: '#67635A',
    surfaceDisabled: 'rgba(27,26,23,0.12)',
    onSurfaceDisabled: 'rgba(27,26,23,0.38)',
    outline: '#A39E92',
    outlineVariant: '#E5E0D5',
    error: '#BF2F28',
    onError: '#FFFFFF',
    errorContainer: '#FBE7E3',
    onErrorContainer: '#5C120D',
    inverseSurface: '#2A2926',
    inverseOnSurface: '#F4F1EA',
    inversePrimary: '#93A8FF',
    backdrop: 'rgba(23,23,26,0.45)',
    elevation: {
      level0: 'transparent',
      level1: '#FFFFFF',
      level2: '#FCFBF8',
      level3: '#F9F7F3',
      level4: '#F7F5F0',
      level5: '#F5F3ED',
    },
  },
  finance: lightFinance,
};

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#93A8FF',
    onPrimary: '#0A1A66',
    primaryContainer: '#1F338F',
    onPrimaryContainer: '#DEE4FF',
    secondary: '#CFC9BD',
    onSecondary: '#2B2823',
    secondaryContainer: '#34322D',
    onSecondaryContainer: '#ECE7DC',
    tertiary: '#67D4EB',
    onTertiary: '#083344',
    tertiaryContainer: '#145466',
    onTertiaryContainer: '#D5F1F7',
    background: '#0E0F11',
    onBackground: '#ECEAE5',
    surface: '#17181B',
    onSurface: '#ECEAE5',
    surfaceVariant: '#222429',
    onSurfaceVariant: '#A29F98',
    surfaceDisabled: 'rgba(236,234,229,0.12)',
    onSurfaceDisabled: 'rgba(236,234,229,0.38)',
    outline: '#6C6A65',
    outlineVariant: '#2B2D32',
    error: '#FF8A7E',
    onError: '#4A1712',
    errorContainer: '#4A1712',
    onErrorContainer: '#FFDAD5',
    inverseSurface: '#ECEAE5',
    inverseOnSurface: '#1B1A17',
    inversePrimary: '#2346D8',
    backdrop: 'rgba(0,0,0,0.6)',
    elevation: {
      level0: 'transparent',
      level1: '#1A1B1F',
      level2: '#1E1F23',
      level3: '#222327',
      level4: '#24252A',
      level5: '#27282D',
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

/** Estilo de números de dinheiro: algarismos de mesma largura, para alinhar valores. */
export const moneyText = { fontVariant: ['tabular-nums' as const] };

/** Cores para categorias (seletor de cor). */
export const CATEGORY_COLORS = [
  '#3B5BDB', '#7048E8', '#D6336C', '#E03131', '#E8590C', '#F08C00',
  '#C9A227', '#66A80F', '#2F9E44', '#0C8599', '#1098AD', '#1C7ED6',
  '#5C6370', '#8D6E4E',
];

/** Ícones para categorias (MaterialCommunityIcons), em grupos. */
/** Grupos de ícones; o título de cada grupo vem das traduções (categories.iconGroups). */
export type IconGroupKey = 'home' | 'food' | 'transport' | 'health' | 'leisure' | 'family' | 'money';

export const CATEGORY_ICON_GROUPS: { key: IconGroupKey; icons: string[] }[] = [
  { key: 'home', icons: ['home-outline', 'home-city-outline', 'key-outline', 'sofa-outline', 'washing-machine', 'lightning-bolt-outline', 'water-outline', 'wifi', 'phone-outline', 'television-classic', 'tools'] },
  { key: 'food', icons: ['food', 'silverware-fork-knife', 'pizza', 'hamburger', 'coffee-outline', 'glass-mug-variant', 'cart-outline', 'basket-outline'] },
  { key: 'transport', icons: ['car-outline', 'car-wrench', 'gas-station-outline', 'parking', 'bus', 'train', 'taxi', 'motorbike', 'bike', 'airplane'] },
  { key: 'health', icons: ['heart-pulse', 'pill', 'medical-bag', 'hospital-box-outline', 'tooth-outline', 'glasses', 'spa-outline', 'lipstick', 'content-cut', 'dumbbell'] },
  { key: 'leisure', icons: ['gamepad-variant-outline', 'movie-open-outline', 'music-note', 'ticket-outline', 'party-popper', 'beach', 'camera-outline', 'palette-outline', 'shopping-outline', 'store-outline', 'tshirt-crew-outline', 'gift-outline', 'gift', 'cake-variant-outline'] },
  { key: 'family', icons: ['baby-face-outline', 'account-group-outline', 'paw', 'dog', 'cat', 'flower-outline', 'bed-outline', 'school-outline', 'book-open-variant', 'church-outline', 'hand-heart-outline'] },
  { key: 'money', icons: ['briefcase-outline', 'laptop', 'cellphone', 'cash-multiple', 'cash-plus', 'cash-refund', 'hand-coin-outline', 'piggy-bank-outline', 'bank-outline', 'credit-card-outline', 'chart-line', 'trending-up', 'shield-check-outline', 'file-document-outline', 'receipt-text-outline', 'dots-horizontal-circle-outline'] },
];

export const CATEGORY_ICONS = CATEGORY_ICON_GROUPS.flatMap((g) => g.icons);
