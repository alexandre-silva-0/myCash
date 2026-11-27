import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/auth/auth-context';
import { startSync, stopSync, syncNow, syncStore } from '@/sync/sync-manager';

import { deleteUserDatabase, getDb, openUserDatabase } from './database';
import * as repository from './repository';

/**
 * Abre o banco local do usuário logado e liga a sincronização.
 * Ao sair da conta, desliga a sincronização e apaga o banco local.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const { status, user, authRequest } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const previous = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const prev = previous.current;
      previous.current = userId;
      if (prev && prev !== userId) {
        await stopSync();
        await deleteUserDatabase(prev);
      }
      if (!userId) {
        setReadyFor(null);
        return;
      }
      await openUserDatabase(userId);
      if (cancelled) return;
      await startSync(authRequest);
      setReadyFor(userId);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, authRequest]);

  const ready = status !== 'loading' && (!userId || readyFor === userId);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return <>{children}</>;
}

// Atalhos de depuração no console (só em desenvolvimento): mycash.db(), mycash.repo, mycash.syncNow()
if (__DEV__) {
  (globalThis as Record<string, unknown>).mycash = { db: getDb, repo: repository, syncNow, sync: syncStore };
}
