import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { DEFAULT_CURRENCY, getPreferences, savePreferences, type PreferenceChanges } from '@/domain/preferences';
import type { LanguageCode, Preferences } from '@/domain/types';
import { useLiveQuery } from '@/db/use-live-query';

import { setCurrentLanguage } from './current';
import { isCurrency, makeFormatters, type Formatters } from './format';
import { en } from './locales/en';
import { es } from './locales/es';
import { pt, type Dict } from './locales/pt';

export { CURRENCIES, currencyDigits, parseHours, type CurrencyCode } from './format';
export type { Dict } from './locales/pt';

export const LANGUAGES: LanguageCode[] = ['pt', 'en', 'es'];
const DICTS: Record<LanguageCode, Dict> = { pt, en, es };

const isLanguage = (v: unknown): v is LanguageCode => LANGUAGES.includes(v as LanguageCode);

/** Idioma do aparelho/navegador, se for um dos suportados; senão português. */
export function deviceLanguage(): LanguageCode {
  try {
    const code = getLocales()[0]?.languageCode;
    return isLanguage(code) ? code : 'pt';
  } catch {
    return 'pt';
  }
}

/** Último idioma usado, guardado no aparelho: vale nas telas de login antes de entrar. */
const KEY = 'mycash.language';
const storage = {
  get: () =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null) : SecureStore.getItemAsync(KEY),
  set: (v: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(KEY, v)) : SecureStore.setItemAsync(KEY, v),
};

export interface I18n {
  lang: LanguageCode;
  /** Textos do idioma atual. */
  s: Dict;
  /** Formatação de dinheiro e datas no idioma e moeda atuais. */
  f: Formatters;
}

interface PreferencesValue {
  prefs: Preferences | null;
  save: (changes: PreferenceChanges) => Promise<void>;
}

const I18nCtx = createContext<I18n | null>(null);
const PrefsCtx = createContext<PreferencesValue | null>(null);

/**
 * Preferências da conta + idioma e moeda para todas as telas. Fica dentro do
 * DataProvider: com sessão, lê as preferências do banco local (sincronizadas).
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const signedIn = status === 'signedIn' && !!user;
  const userId = user?.id ?? null;
  const [stored, setStored] = useState<LanguageCode | null>(null);

  useEffect(() => {
    storage
      .get()
      .then((v) => isLanguage(v) && setStored(v))
      .catch(() => {});
  }, []);

  const { data: prefs = null } = useLiveQuery(
    () => (signedIn ? getPreferences() : Promise.resolve(null)),
    [signedIn, userId],
    ['preferences'],
  );
  const activePrefs = signedIn ? prefs : null;

  const lang: LanguageCode = activePrefs?.language ?? stored ?? deviceLanguage();
  const currency = isCurrency(activePrefs?.currency) ? activePrefs.currency : DEFAULT_CURRENCY;

  useEffect(() => {
    setCurrentLanguage(lang);
  }, [lang]);

  const i18n = useMemo<I18n>(() => {
    const s = DICTS[lang];
    return { lang, s, f: makeFormatters(lang, currency, s) };
  }, [lang, currency]);

  const save = useCallback(
    async (changes: PreferenceChanges) => {
      if (!userId) return;
      if (changes.language) {
        setStored(changes.language);
        storage.set(changes.language).catch(() => {});
      }
      await savePreferences(userId, changes);
    },
    [userId],
  );

  const prefsValue = useMemo(() => ({ prefs: activePrefs, save }), [activePrefs, save]);

  return (
    <PrefsCtx.Provider value={prefsValue}>
      <I18nCtx.Provider value={i18n}>{children}</I18nCtx.Provider>
    </PrefsCtx.Provider>
  );
}

export function useI18n(): I18n {
  const v = useContext(I18nCtx);
  if (!v) throw new Error('useI18n fora do PreferencesProvider');
  return v;
}

export function usePreferences(): PreferencesValue {
  const v = useContext(PrefsCtx);
  if (!v) throw new Error('usePreferences fora do PreferencesProvider');
  return v;
}

/** Mensagem de erro da API no idioma atual (pelo código), com um texto padrão. */
export function errorText(err: unknown, s: Dict, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.isNetwork) return s.errors.network;
  const known = err.code ? (s.errors as Record<string, unknown>)[err.code] : undefined;
  if (typeof known === 'string') return known;
  return fallback;
}
