import { useWindowDimensions } from 'react-native';

/**
 * Layout pela largura da tela:
 * - celular (< 768): barra de abas embaixo, uma coluna;
 * - tablet (768–1099): trilho lateral só com ícones;
 * - computador (>= 1100): menu lateral completo.
 * Telas com bastante espaço útil usam duas colunas.
 */
export const SIDEBAR_FULL = 248;
export const SIDEBAR_RAIL = 88;

export type NavMode = 'bottom' | 'rail' | 'sidebar';

export function navModeFor(width: number): NavMode {
  if (width >= 1100) return 'sidebar';
  if (width >= 768) return 'rail';
  return 'bottom';
}

export function useLayout() {
  const { width } = useWindowDimensions();
  const nav = navModeFor(width);
  const navWidth = nav === 'sidebar' ? SIDEBAR_FULL : nav === 'rail' ? SIDEBAR_RAIL : 0;
  const contentWidth = width - navWidth;
  return {
    nav,
    /** Tablet ou computador (navegação lateral). */
    wide: nav !== 'bottom',
    /** Espaço para duas colunas lado a lado. */
    twoColumns: contentWidth >= 900,
  };
}
