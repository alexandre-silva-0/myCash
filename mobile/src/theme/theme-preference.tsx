import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { darkTheme, lightTheme, type AppTheme } from './index';

/** Tema escolhido nos Ajustes: seguir o sistema, claro ou escuro. Guardado no aparelho. */
export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'mycash.theme';

const storage = {
  get: () =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null)
      : SecureStore.getItemAsync(KEY),
  set: (v: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(KEY, v)) : SecureStore.setItemAsync(KEY, v),
};

interface ThemePreferenceValue {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  theme: AppTheme;
}

const Ctx = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({ children }: { children: (theme: AppTheme) => ReactNode }) {
  const scheme = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    storage
      .get()
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setPref(v);
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    storage.set(p).catch(() => {});
  }, []);

  const dark = preference === 'system' ? scheme === 'dark' : preference === 'dark';
  const theme = dark ? darkTheme : lightTheme;
  const value = useMemo(() => ({ preference, setPreference, theme }), [preference, setPreference, theme]);

  return <Ctx.Provider value={value}>{children(theme)}</Ctx.Provider>;
}

export function useThemePreference(): ThemePreferenceValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useThemePreference fora do ThemePreferenceProvider');
  return v;
}
