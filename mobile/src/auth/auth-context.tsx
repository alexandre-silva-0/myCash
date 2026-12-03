import * as Device from 'expo-device';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ApiError, apiRequest, type RequestOptions } from '@/api/client';
import { getCurrentLanguage } from '@/i18n/current';
import { setTourPending } from '@/tour/tour-storage';

import { clearSession, loadSession, saveSession } from './session-storage';
import type { AuthResponse, SessionTokens, User } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: User | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Requisição autenticada: renova o access token sozinha quando expira. */
  authRequest<T>(path: string, opts?: Omit<RequestOptions, 'token'>): Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const deviceName = () => [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'Android';

interface TokenState {
  access?: string;
  accessExpiresAt: number;
  refresh?: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const tokens = useRef<TokenState>({ accessExpiresAt: 0 });
  const refreshing = useRef<Promise<string> | null>(null);

  const setTokens = (s: SessionTokens) => {
    tokens.current = {
      access: s.accessToken,
      // renova 30s antes de expirar
      accessExpiresAt: Date.now() + (s.expiresIn - 30) * 1000,
      refresh: s.refreshToken,
    };
  };

  const signOutLocal = useCallback(async () => {
    tokens.current = { accessExpiresAt: 0 };
    await clearSession();
    await setTourPending(false);
    setUser(null);
    setStatus('signedOut');
  }, []);

  const applyAuth = useCallback(async (res: AuthResponse) => {
    setTokens(res);
    await saveSession({ user: res.user, refreshToken: res.refreshToken });
    setUser(res.user);
    setStatus('signedIn');
  }, []);

  /** Uma renovação por vez: chamadas simultâneas esperam a mesma promessa (o refresh token é rotativo). */
  const refreshAccess = useCallback((): Promise<string> => {
    refreshing.current ??= (async () => {
      try {
        const refreshToken = tokens.current.refresh;
        if (!refreshToken) throw new ApiError(401, 'Sessão expirada', 'REFRESH_INVALID');
        const s = await apiRequest<SessionTokens>('/auth/refresh', { method: 'POST', body: { refreshToken } });
        setTokens(s);
        const stored = await loadSession();
        if (stored) await saveSession({ ...stored, refreshToken: s.refreshToken });
        return s.accessToken;
      } catch (err) {
        if (err instanceof ApiError && err.code === 'REFRESH_INVALID') await signOutLocal();
        throw err;
      } finally {
        refreshing.current = null;
      }
    })();
    return refreshing.current;
  }, [signOutLocal]);

  const authRequest = useCallback(
    async <T,>(path: string, opts: Omit<RequestOptions, 'token'> = {}): Promise<T> => {
      const t = tokens.current;
      const token = t.access && t.accessExpiresAt > Date.now() ? t.access : await refreshAccess();
      try {
        return await apiRequest<T>(path, { ...opts, token });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && err.code === 'TOKEN_INVALID') {
          return apiRequest<T>(path, { ...opts, token: await refreshAccess() });
        }
        // Conta excluída em outro aparelho: encerra a sessão aqui também.
        if (err instanceof ApiError && err.code === 'ACCOUNT_DELETED') await signOutLocal();
        throw err;
      }
    },
    [refreshAccess, signOutLocal],
  );

  // Ao abrir: entra direto com a sessão salva (funciona offline) e renova em segundo plano.
  useEffect(() => {
    (async () => {
      const stored = await loadSession();
      if (!stored) {
        setStatus('signedOut');
        return;
      }
      tokens.current = { accessExpiresAt: 0, refresh: stored.refreshToken };
      setUser(stored.user);
      setStatus('signedIn');
      try {
        const { user: fresh } = await authRequest<{ user: User }>('/auth/me');
        setUser(fresh);
        await saveSession({ user: fresh, refreshToken: tokens.current.refresh! });
      } catch {
        // sem internet: segue com os dados locais; sessão inválida: refreshAccess já deslogou
      }
    })();
  }, [authRequest]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      authRequest,
      async signIn(email, password) {
        await applyAuth(
          await apiRequest<AuthResponse>('/auth/login', {
            method: 'POST',
            body: { email, password, deviceName: deviceName() },
          }),
        );
      },
      async signUp(name, email, password) {
        const res = await apiRequest<AuthResponse>('/auth/register', {
          method: 'POST',
          // language: as categorias padrão são criadas no idioma do app.
          body: { name, email, password, deviceName: deviceName(), language: getCurrentLanguage() },
        });
        // Conta nova: o tour de boas-vindas aparece no primeiro acesso.
        await setTourPending(true);
        await applyAuth(res);
      },
      async signOut() {
        const refreshToken = tokens.current.refresh;
        if (refreshToken) {
          await apiRequest('/auth/logout', { method: 'POST', body: { refreshToken }, timeoutMs: 5000 }).catch(() => {});
        }
        await signOutLocal();
      },
      async deleteAccount() {
        await authRequest('/auth/me', { method: 'DELETE' });
        await signOutLocal();
      },
    }),
    [status, user, authRequest, applyAuth, signOutLocal],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
