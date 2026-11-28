import type { LanguageCode } from '@/domain/types';

import { en } from './locales/en';
import { es } from './locales/es';
import { pt } from './locales/pt';

/** Nome de cada idioma escrito nele mesmo ("Português", "English", "Español"). */
export const DICT_NAMES: Record<LanguageCode, string> = {
  pt: pt.languageName,
  en: en.languageName,
  es: es.languageName,
};
