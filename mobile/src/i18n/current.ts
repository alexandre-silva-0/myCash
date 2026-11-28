import type { LanguageCode } from '@/domain/types';

/**
 * Idioma atual fora do React: o cadastro e a sincronização enviam ao servidor
 * (para criar as categorias padrão no idioma de quem usa o app).
 */
let current: LanguageCode = 'pt';

export const getCurrentLanguage = () => current;
export const setCurrentLanguage = (lang: LanguageCode) => {
  current = lang;
};
